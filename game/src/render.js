// Drawing only: the run's state and the current screen in, pixels out. The 1280x720 pond is scaled
// to fit the window (or drawn 1:1 in screenshot mode). Layers, back to front: the pond, the loop
// fills, the thread, orbs, moths, the Warden, the firefly, effects, the HUD strips, then whichever
// panel the screen needs (title, paused, game over). Every label is a word, at least 22 px, with a
// dark stroke so it survives being shrunk into a contact sheet.
import { BOSS, ENEMY, FIELD, FONT, LIVES, PALETTE, SCORE, WAVE } from './config.js';
import { bossArms } from './boss.js';
import { threadLimits } from './thread.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const W = FIELD.width;
const H = FIELD.height;

/** Lotus pads on the pond: fixed, so every frame (and every screenshot) has the same scenery. */
const PADS = [
  [92, 150, 58], [240, 600, 44], [470, 118, 36], [700, 618, 52], [905, 150, 40],
  [1180, 250, 62], [1110, 590, 46], [60, 430, 40], [610, 360, 30], [880, 420, 34],
];

const LOTUS = [[118, 140], [1196, 236], [716, 606]];

function pad7(value) {
  return String(Math.max(0, Math.floor(value))).padStart(7, '0');
}

function withCommas(value) {
  return Math.floor(value).toLocaleString('en-US');
}

export function createRenderer(canvas, options = {}) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    if (options.fixed) {
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      view.scale = 1;
      view.x = 0;
      view.y = 0;
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / W, canvas.height / H);
    view.x = (canvas.width - W * view.scale) / 2;
    view.y = (canvas.height - H * view.scale) / 2;
  }
  resize();
  if (!options.fixed) window.addEventListener('resize', resize);

  /** A window point (CSS pixels) in pond coordinates, for the mouse. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / (rect.width || 1);
    const sy = canvas.height / (rect.height || 1);
    return {
      x: ((clientX - rect.left) * sx - view.x) / view.scale,
      y: ((clientY - rect.top) * sy - view.y) / view.scale,
    };
  }

  // ---- text ----

  function label(text, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.outline;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // ---- the pond ----

  function drawPond(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, PALETTE.pondDeep);
    sky.addColorStop(0.55, PALETTE.pondMid);
    sky.addColorStop(1, PALETTE.pondDeep);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // The moon's reflection: a soft disc and a broken column of light below it.
    const mx = 980;
    const my = 190;
    const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 220);
    glow.addColorStop(0, 'rgba(232, 236, 255, 0.30)');
    glow.addColorStop(1, 'rgba(232, 236, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 220, my - 220, 440, 440);
    ctx.fillStyle = 'rgba(232, 236, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(mx, my, 46, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 210, 255, 0.16)';
    for (let i = 0; i < 9; i += 1) {
      const wobble = Math.sin(time * 1.3 + i) * 14;
      const w = 120 - i * 10;
      ctx.fillRect(mx - w / 2 + wobble, my + 70 + i * 34, w, 8);
    }

    // Ripple rings that slowly widen.
    ctx.strokeStyle = PALETTE.ripple;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const phase = (time * 0.12 + i / 6) % 1;
      const cx = ((i * 397) % 1100) + 90;
      const cy = ((i * 223) % 480) + 150;
      ctx.globalAlpha = 1 - phase;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 30 + phase * 120, 12 + phase * 46, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const [x, y, r] of PADS) {
      ctx.fillStyle = PALETTE.pad;
      ctx.strokeStyle = PALETTE.padEdge;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, 0.35, TAU - 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    for (const [x, y] of LOTUS) {
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * TAU - Math.PI / 2;
        ctx.fillStyle = k % 2 ? '#f6a6d8' : '#ffc7e8';
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 10, y + Math.sin(a) * 10, 13, 6, a, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fill();
    }
  }

  // ---- loops and thread ----

  function polygonPath(points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
  }

  function drawFills(state) {
    for (const f of state.fills) {
      const k = f.life / f.max;
      polygonPath(f.points);
      ctx.fillStyle = f.gold ? `rgba(255, 210, 61, ${0.42 * k})` : `rgba(125, 249, 255, ${0.38 * k})`;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = f.gold ? `rgba(255, 236, 160, ${k})` : `rgba(220, 255, 255, ${k})`;
      ctx.stroke();
    }
  }

  function drawThread(state) {
    const pts = state.thread;
    if (pts.length < 2) return;
    const gold = state.spool > 0;
    const { maxAge } = threadLimits(state);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Glow first, then the bright core; each segment fades with age.
    for (const [width, color, alpha] of [[14, gold ? PALETTE.threadGold : PALETTE.thread, 0.28], [5, gold ? '#fff2b0' : PALETTE.threadCore, 0.95]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      for (let i = 1; i < pts.length; i += 1) {
        const age = (state.time - pts[i].t) / maxAge;
        ctx.globalAlpha = alpha * Math.max(0.15, 1 - age);
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---- moths ----

  function outlined(fill) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.outline;
    ctx.stroke();
  }

  function drawDrifter(e) {
    const flap = 0.55 + 0.45 * Math.abs(Math.sin(e.spin));
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(Math.atan2(e.vy, e.vx) + Math.PI / 2);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * e.r * 0.75 * flap, -3, e.r * 0.8 * flap, e.r * 0.62, side * 0.5, 0, TAU);
      outlined(PALETTE.drifter);
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, e.r * 0.9, 0, 0, TAU);
    outlined('#2b2410');
    ctx.restore();
  }

  function drawDarter(e) {
    if (e.phase === 'aim') {
      ctx.save();
      ctx.setLineDash([16, 12]);
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255, 61, 203, 0.75)';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.heading) * 520, e.y + Math.sin(e.heading) * 520);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.heading);
    ctx.beginPath();
    ctx.moveTo(e.r * 1.5, 0);
    ctx.lineTo(-e.r, e.r);
    ctx.lineTo(-e.r * 0.4, 0);
    ctx.lineTo(-e.r, -e.r);
    ctx.closePath();
    outlined(PALETTE.darter);
    ctx.restore();
  }

  function drawSpitter(e) {
    if (e.phase === 'charge') {
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255, 138, 61, 0.8)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 10 + (e.timer / ENEMY.spitter.charge) * 16, 0, TAU);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.rect(e.x - e.r, e.y - e.r * 0.8, e.r * 2, e.r * 1.6);
    outlined(PALETTE.spitter);
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, e.r * 0.62, e.r * 0.42, 0, 0, TAU);
    outlined('#fff4e0');
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * 0.26, 0, TAU);
    ctx.fillStyle = '#241008';
    ctx.fill();
  }

  function drawSnipper(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.spin);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.rect(-e.r * 1.2, -4, e.r * 2.4, 8);
      outlined(PALETTE.snipper);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    outlined('#ffe0e0');
    ctx.restore();
  }

  function drawBloater(e) {
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU + e.spin * 0.2;
      const px = e.x + Math.cos(a) * e.r;
      const py = e.y + Math.sin(a) * e.r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    outlined(e.flash > 0 ? '#ffffff' : PALETTE.bloater);
    label(String(e.hp), e.x, e.y + 9, 26, '#0d2a08', 'center');
  }

  const DRAW_KIND = { drifter: drawDrifter, darter: drawDarter, spitter: drawSpitter, snipper: drawSnipper, bloater: drawBloater };

  function drawEnemies(state) {
    for (const e of state.enemies) {
      if (e.warn > 0) {
        const k = e.warn / WAVE.warn;
        ctx.save();
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 4;
        ctx.strokeStyle = PALETTE[e.kind];
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 8 + k * 34, 0, TAU);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 0.35;
        DRAW_KIND[e.kind](e);
        ctx.globalAlpha = 1;
        continue;
      }
      DRAW_KIND[e.kind](e);
    }
  }

  function drawOrbs(state) {
    for (const o of state.orbs) {
      ctx.beginPath();
      ctx.arc(o.x, o.y, 8, 0, TAU);
      outlined(PALETTE.orb);
      ctx.beginPath();
      ctx.arc(o.x - 2, o.y - 2, 3, 0, TAU);
      ctx.fillStyle = '#ffe6f8';
      ctx.fill();
    }
  }

  // ---- the Lantern Warden ----

  function drawBoss(state) {
    const b = state.boss;
    if (!b) return;
    ctx.globalAlpha = b.warn > 0 ? 0.4 : 1;
    // The ring where a loop can close, between the body and the arms.
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 210, 61, 0.45)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, BOSS.armInner - 6, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'round';
    for (const arm of bossArms(b)) {
      ctx.lineWidth = 16;
      ctx.strokeStyle = 'rgba(176, 140, 255, 0.35)';
      ctx.beginPath();
      ctx.moveTo(arm.ax, arm.ay);
      ctx.lineTo(arm.bx, arm.by);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#e4d8ff';
      ctx.stroke();
    }
    const halo = ctx.createRadialGradient(b.x, b.y, b.r * 0.3, b.x, b.y, b.r * 1.6);
    halo.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
    halo.addColorStop(1, 'rgba(176, 140, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.6, 0, TAU);
    ctx.fill();
    for (let k = 0; k < BOSS.shields; k += 1) {
      const a = (k / BOSS.shields) * TAU - Math.PI / 2 + b.clock * 0.4;
      ctx.beginPath();
      ctx.ellipse(b.x + Math.cos(a) * (b.r + 6), b.y + Math.sin(a) * (b.r + 6), 22, 11, a, 0, TAU);
      if (k < b.shields) outlined(PALETTE.bossShield);
      else {
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 210, 61, 0.35)';
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.8, 0, TAU);
    outlined(b.flash > 0 ? '#ffffff' : PALETTE.boss);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.38, 0, TAU);
    ctx.fillStyle = '#fff1c2';
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ---- the firefly ----

  function drawFirefly(x, y, scale, time, color = PALETTE.player) {
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(x, y, 20 * scale, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const flap = 0.6 + 0.4 * Math.abs(Math.sin(time * 18));
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 10 * scale, y - 4 * scale, 9 * scale * flap, 5 * scale, side * -0.5, 0, TAU);
      ctx.fillStyle = 'rgba(200, 255, 255, 0.85)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, 10 * scale, 0, TAU);
    outlined(color);
    ctx.beginPath();
    ctx.arc(x, y, 6 * scale, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function drawPlayer(state) {
    const p = state.player;
    if (!p.alive) return;
    if (p.grace > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    drawFirefly(p.x, p.y, 1, state.time, state.spool > 0 ? PALETTE.gold : PALETTE.player);
    ctx.globalAlpha = 1;
  }

  function drawPickup(state) {
    const s = state.pickup;
    if (!s) return;
    const bob = Math.sin(state.time * 5) * 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bob, 18, 0, TAU);
    outlined(PALETTE.gold);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff6cc';
    for (const dy of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y + bob + dy);
      ctx.lineTo(s.x + 12, s.y + bob + dy);
      ctx.stroke();
    }
    label('SPOOL', s.x, s.y + bob + 44, 22, PALETTE.gold, 'center');
  }

  // ---- effects ----

  function drawEffects(state) {
    for (const r of state.rings) {
      const k = r.life / r.max;
      ctx.globalAlpha = k;
      ctx.lineWidth = 6;
      ctx.strokeStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * (1.6 - 0.6 * k), 0, TAU);
      ctx.stroke();
    }
    for (const s of state.sparks) {
      ctx.globalAlpha = Math.min(1, (s.life / s.max) * 1.5);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    for (const p of state.popups) {
      ctx.globalAlpha = Math.min(1, (p.life / p.max) * 2);
      label(p.text, p.x, p.y, p.size, p.color, 'center');
      if (p.sub) label(p.sub, p.x, p.y + 30, 24, PALETTE.text, 'center');
    }
    ctx.globalAlpha = 1;
  }

  function drawKiller(state) {
    const k = state.killer;
    if (!k || state.freeze <= 0) return;
    ctx.lineWidth = 7;
    ctx.strokeStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(k.x, k.y, k.r + 18, 0, TAU);
    ctx.stroke();
    label(`CAUGHT BY ${k.label}`, Math.max(220, Math.min(W - 220, k.x)), Math.max(FIELD.top + 40, k.y - k.r - 30), 32, PALETTE.danger, 'center');
  }

  // ---- HUD ----

  function drawHud(state, best) {
    ctx.fillStyle = PALETTE.hudBar;
    ctx.fillRect(0, 0, W, FIELD.top);
    ctx.fillRect(0, FIELD.bottom, W, H - FIELD.bottom);

    label('SCORE', 20, 26, 22, PALETTE.muted);
    label(pad7(state.score), 20, 58, 36, PALETTE.text);
    const chainColor = state.chain > 1 ? PALETTE.gold : PALETTE.muted;
    label(`CHAIN x${state.chain}`, 210, 54, 30, chainColor);

    label('HI', W / 2 - 92, 50, 28, PALETTE.muted, 'right');
    label(pad7(Math.max(best, state.score)), W / 2 - 80, 50, 32, PALETTE.gold);

    label(`WAVE ${state.wave}`, W - 20, 48, 36, PALETTE.player, 'right');

    // Bottom left: lives as firefly icons.
    label('LIVES', 20, H - 16, 28, PALETTE.muted);
    for (let i = 0; i < LIVES.max; i += 1) {
      const x = 130 + i * 40;
      if (i < state.lives) drawFirefly(x, H - 26, 0.9, 0, PALETTE.player);
      else {
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(170, 179, 224, 0.35)';
        ctx.beginPath();
        ctx.arc(x, H - 26, 9, 0, TAU);
        ctx.stroke();
      }
    }

    // Bottom right: the thread gauge and the chain timer.
    const { maxLength } = threadLimits(state);
    const gauge = Math.min(1, state.threadLength / maxLength);
    const gx = W - 520;
    label(state.spool > 0 ? 'GOLD THREAD' : 'THREAD', gx - 12, H - 16, 26, state.spool > 0 ? PALETTE.gold : PALETTE.muted, 'right');
    ctx.fillStyle = 'rgba(125, 249, 255, 0.18)';
    ctx.fillRect(gx, H - 40, 200, 20);
    ctx.fillStyle = state.spool > 0 ? PALETTE.gold : PALETTE.thread;
    ctx.fillRect(gx, H - 40, 200 * gauge, 20);
    const cx = W - 220;
    label('CHAIN', cx - 12, H - 16, 26, PALETTE.muted, 'right');
    ctx.fillStyle = 'rgba(255, 210, 61, 0.18)';
    ctx.fillRect(cx, H - 40, 200, 20);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(cx, H - 40, 200 * (state.chainTimer / SCORE.chainWindow), 20);

    if (state.boss) {
      const b = state.boss;
      label('LANTERN WARDEN', W / 2, FIELD.top + 34, 28, PALETTE.boss, 'center');
      for (let k = 0; k < BOSS.shields + 1; k += 1) {
        const x = W / 2 - 3 * 34 + k * 34;
        const left = k < BOSS.shields ? k < b.shields : true;
        ctx.beginPath();
        ctx.ellipse(x, FIELD.top + 56, 13, 9, 0, 0, TAU);
        if (left) outlined(k < BOSS.shields ? PALETTE.bossShield : PALETTE.boss);
        else {
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255, 210, 61, 0.35)';
          ctx.stroke();
        }
      }
      label(`PETALS ${b.shields}/${BOSS.shields}`, W / 2 + 150, FIELD.top + 64, 24, PALETTE.bossShield);
    }

    if (state.cutFlash > 0) label('THREAD CUT! CHAIN LOST', W / 2, FIELD.bottom - 24, 30, PALETTE.snipper, 'center');

    if (state.banner) {
      const k = Math.min(1, state.banner.life / 0.4, (state.banner.max - state.banner.life) / 0.25 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, k));
      label(state.banner.text, W / 2, 250, 64, PALETTE.text, 'center');
      label(state.banner.sub, W / 2, 298, 30, PALETTE.gold, 'center');
      ctx.globalAlpha = 1;
    }
  }

  // ---- panels ----

  function dim(alpha) {
    ctx.fillStyle = `rgba(4, 4, 18, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 11, 36, 0.92)';
    ctx.strokeStyle = PALETTE.player;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    dim(0.45);
    label('HI', W / 2 - 12, 44, 26, PALETTE.muted, 'right');
    label(pad7(best), W / 2, 44, 28, PALETTE.gold);
    label('QUILLFLY', W / 2, 150, 112, PALETTE.player, 'center');
    label('Loop your light-thread. Catch the ink-moths.', W / 2, 200, 32, PALETTE.text, 'center');
    panel(190, 228, 900, 318);

    const rows = [
      ['MOVE', 'Mouse: the firefly chases the cursor.  Keys: WASD / arrows.'],
      ['LOOP', 'Cross your own thread to close a loop. Moths inside are caught.'],
      ['AVOID', 'Only the white core can be hit: moths and ink orbs cost a life.'],
    ];
    rows.forEach(([head, text], i) => {
      const y = 290 + i * 96;
      const ix = 250;
      if (i === 0) {
        drawFirefly(ix, y - 10, 1.4, state.time);
      } else if (i === 1) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = PALETTE.thread;
        ctx.beginPath();
        ctx.arc(ix, y - 10, 30, 0, TAU);
        ctx.stroke();
        drawDrifter({ x: ix, y: y - 10, vx: 1, vy: 0, r: 13, spin: 1 });
      } else {
        ctx.beginPath();
        ctx.arc(ix - 12, y - 10, 9, 0, TAU);
        outlined(PALETTE.orb);
        drawDarter({ x: ix + 14, y: y - 10, heading: Math.PI, r: 13, phase: 'rest' });
      }
      label(head, 310, y, 38, PALETTE.gold);
      label(text, 310, y + 34, 26, PALETTE.text, 'left', 'normal');
    });
    label('BIG LOOPS PAY: value x moths caught x chain (up to x9)', W / 2, 600, 32, PALETTE.gold, 'center');
    if (Math.floor(state.time * 2) % 2 === 0 || options.fixed) label('CLICK OR PRESS SPACE TO START', W / 2, 652, 36, PALETTE.text, 'center');
    label('P / Esc pause    R restart    M mute', W / 2, 698, 24, PALETTE.muted, 'center', 'normal');
  }

  function drawPaused() {
    dim(0.55);
    label('PAUSED', W / 2, H / 2 - 10, 88, PALETTE.text, 'center');
    label('Press P, Esc or click to resume', W / 2, H / 2 + 44, 30, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    dim(0.55);
    panel(300, 92, 680, 548);
    label('GAME OVER', W / 2, 180, 92, PALETTE.danger, 'center');
    label('FINAL SCORE', W / 2, 232, 32, PALETTE.muted, 'center');
    label(withCommas(state.score), W / 2, 316, 96, PALETTE.gold, 'center');
    if (state.score > 0 && state.score >= best) label('NEW HI SCORE!', W / 2, 360, 30, PALETTE.player, 'center');
    const rows = [
      ['WAVE REACHED', String(state.wave)],
      ['BEST LOOP', `+${withCommas(state.bestLoop)}`],
      ['MAX CHAIN', `x${state.maxChain}`],
      ['MOTHS CAUGHT', withCommas(state.caught)],
    ];
    rows.forEach(([k, v], i) => {
      const y = 408 + i * 40;
      label(k, W / 2 - 20, y, 30, PALETTE.muted, 'right');
      label(v, W / 2 + 20, y, 30, PALETTE.text);
    });
    if (state.cause) label(`CAUGHT BY ${state.cause}`, W / 2, 576, 32, PALETTE.danger, 'center');
    label('CLICK / SPACE: PLAY AGAIN     R: RESTART', W / 2, 620, 26, PALETTE.text, 'center');
  }

  /** Paint one frame. */
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04040f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    drawPond(state.time);
    if (screen === SCREEN_TITLE) {
      drawEffects(state);
      drawTitle(state, best);
      ctx.restore();
      return;
    }
    drawFills(state);
    drawThread(state);
    drawPickup(state);
    drawBoss(state);
    drawEnemies(state);
    drawOrbs(state);
    drawPlayer(state);
    drawEffects(state);
    drawKiller(state);
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw, toField, resize };
}
