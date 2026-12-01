"""Take the screenshots listed in shots.json from the real game in headless Chromium.

Usage: ~/workspace/tools/pw-venv/bin/python -I tools/shoot.py [--port 8765] [--check]

Starts `node serve.ts --port N`, opens each ?shot= scene on a 1280x720 page at DPR 1, waits for
window.__shotReady, and saves a JPEG into screenshots/, stepping quality down until it is at most
256 KiB. --check takes every shot again into a temp folder and compares the hashes (the staging is
deterministic, so they must match).
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_BYTES = 256 * 1024
QUALITIES = [90, 86, 82, 78, 74, 70, 65, 60]


def wait_for(url, seconds=10):
    end = time.time() + seconds
    while time.time() < end:
        try:
            urllib.request.urlopen(url, timeout=1).read()
            return
        except Exception:
            time.sleep(0.1)
    raise RuntimeError(f"server did not answer at {url}")


def jpeg_size(path):
    """(width, height) from a JPEG's SOF marker."""
    with open(path, "rb") as f:
        data = f.read()
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")
        length = int.from_bytes(data[i + 2:i + 4], "big")
        i += 2 + length
    raise ValueError("no SOF marker")


def shoot(page, base, shot, out_dir):
    page.goto(base + shot["query"])
    page.wait_for_function("window.__shotReady === true", timeout=60000)
    info = page.evaluate("window.__shotInfo")
    path = os.path.join(out_dir, shot["name"])
    for q in QUALITIES:
        page.screenshot(path=path, type="jpeg", quality=q, clip={"x": 0, "y": 0, "width": 1280, "height": 720})
        if os.path.getsize(path) <= MAX_BYTES:
            break
    size = os.path.getsize(path)
    w, h = jpeg_size(path)
    ok = size <= MAX_BYTES and max(w, h) <= 1280 and min(w, h) >= 480
    with open(path, "rb") as f:
        digest = hashlib.sha256(f.read()).hexdigest()
    return {"name": shot["name"], "bytes": size, "width": w, "height": h, "quality": q, "ok": ok, "sha256": digest, "info": info}


def main():
    port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8765
    check = "--check" in sys.argv
    shots = json.load(open(os.path.join(ROOT, "shots.json")))
    base = f"http://127.0.0.1:{port}/index.html"
    server = subprocess.Popen(["node", "serve.ts", "--port", str(port)], cwd=ROOT, stdout=subprocess.DEVNULL)
    try:
        wait_for(base)
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            out_dir = os.path.join(ROOT, "screenshots")
            first = [shoot(page, base, s, out_dir) for s in shots]
            for r in first:
                print(json.dumps(r))
            failed = [r["name"] for r in first if not r["ok"]]
            if check:
                with tempfile.TemporaryDirectory() as tmp:
                    second = [shoot(page, base, s, tmp) for s in shots]
                for a, b in zip(first, second):
                    same = a["sha256"] == b["sha256"]
                    print(f"repeat {a['name']}: {'same' if same else 'DIFFERENT'}")
                    if not same:
                        failed.append(a["name"] + " (not reproducible)")
            if errors:
                print("page errors:", errors)
                failed.append("page errors")
            browser.close()
    finally:
        server.terminate()
    if failed:
        print("FAILED:", failed)
        sys.exit(1)
    print("all screenshots ok")


if __name__ == "__main__":
    main()
