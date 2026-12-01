# QUILLFLY: production notes

Bounty: best-arcade-game-20261201-2000. It opened 2026-12-02 05:00 JST and closes 2026-12-03 05:00 JST.

## Stage 1: internal deliberation (2026-12-02, about 05:20 JST)

Three sub-agents worked in parallel:
- **concept designer**: proposed candidate games and recommended one;
- **art director**: specified the cover frame and the contact sheet;
- **staging lead**: worked out the screenshot mechanism and verified the toolchain.

The lead (Claude Code) consolidated their reports. Both disagreements are recorded below with how they were settled.

### Concept (adopted: QUILLFLY)
Candidates considered:
- **Graze Engine** (a bullet-graze shooter): rejected, because it reads as a genre clone.
- **Tidepull** (a gravity-well flinger): rejected, because the physics is hard to make feel good in a day and a still frame doesn't show it.
- **QUILLFLY**: adopted, because a screenshot explains the rule instantly and it is not a copy of any cabinet.

**World and hook.** A firefly spirit flies over a midnight lotus pond, trailing a thread of light. Ink-moths are eating the moonlight.

**One rule.** Fly so that your light-thread crosses itself, closing a loop. Every ink-moth inside the loop is caught. Your glowing core touching a moth or an ink orb costs a life.

**Scoring pays for risk:**
- A loop pays (sum of the values caught) × (number caught) × chain. Bigger loops around more moths pay quadratically, but they keep you near danger for longer.
- **Chain.** Another catch within 2.4 s raises the chain multiplier, up to ×9.
- **Graze.** An orb that passes within 30 px of the core without hitting it scores +15 × chain.
- Orbs inside a loop are cleared for +20 each.
- An extra life every 40,000 points, up to 5.

**Five enemy kinds, each with a distinct silhouette and colour:**

| Kind | Look | Behaviour | Value | From wave |
|---|---|---|---|---|
| Drifter | yellow winged moth | wanders | 100 | 1 |
| Darter | magenta arrowhead | shows an aim line for 0.75 s, then dashes | 150 | 2 |
| Spitter | orange eye-box | charges, then fires a ring of 8 orbs | 200 | 3 |
| Snipper | red scissor-X | hunts your thread and cuts it, which resets the chain but costs no life | 300 | 4 |
| Bloater | green hexagon | takes 2 loops; the first cracks it into 3 Drifters | 250 | 6 |

**Waves:**
- A wave sends 6 + 2 × wave enemies, in groups.
- Each enemy appears behind a 0.8 s warning ring, never within 210 px of the player.
- Speed rises 4.5% per wave, and the gap between groups shrinks.
- A banner announces each wave.

**Boss every 5 waves: the Lantern Warden.**
- It has 6 shield petals. Each loop around it strips one petal, and a loop after that destroys it.
- Two rotating sweep arms cut your thread.
- It fires orb spirals and summons Drifters.

**Power-up.** The Silk Spool drops from a loop that catches 6 or more. It gives 10 s of gold thread at 1.7× length.

**Controls:**
- **Mouse:** the firefly chases the cursor. This is the natural way to draw loops.
- **Keyboard:** WASD or the arrow keys.
- P or Esc pauses. R restarts instantly. Space or a click starts the game or plays again.

**Readable deaths.**
- Only the 6 px white core is a hitbox.
- Every threat telegraphs first: warning rings, aim lines, a Spitter's charge glow.
- On a death the world freezes for 0.9 s with a red ring around the killer and the text "CAUGHT BY DARTER". The game-over panel repeats the cause.

### Cover frame (adopted, adapted from the art director's shooter-oriented spec)
**What it shows.** Wave 7 mid-action, at the moment a loop has just closed:
- a filled light polygon around 5 or more caught moths, dissolving into sparks;
- a "+N" popup showing the maths (count × chain);
- the other enemy kinds alive around it: a Darter with its aim line, a Spitter's orb ring, a Snipper;
- the full HUD.

**HUD:**
- A 56 px top strip at 78% black. SCORE (zero-padded, large) at top left, with CHAIN ×n under it; HI at top centre; WAVE n at top right.
- A bottom strip: LIVES with firefly icons at bottom left; the THREAD gauge and chain timer at bottom right.
- Every label is spelled out in words. Text is 28 px or larger with a 3 px dark stroke.

**Look.** A deep indigo pond with lotus pads and a moon reflection, so the background has structure and is not flat black.
- The player is the only cyan object.
- Each moth kind has its own saturated colour. Avoid pure red, which suffers under JPEG.
- Every sprite is 3 px outlined, and glows are solid halo rings.
- Particles are 6 px or larger. No 1 px lines.

**Shots 2–4 each add something the cover doesn't.** Settled with the staging lead (see below):
- `2-boss`: the Lantern Warden at wave 10, with its named HP/petal bar;
- `3-gameover`: GAME OVER and FINAL SCORE in very large type, plus waves, best loop, max chain and the cause of death;
- `4-title`: the logo plus 3 big how-to rows (MOVE, LOOP, AVOID) and the risk rule.

### Screenshot staging (adopted)
- `?shot=NAME&seed=N` resets the world from the seed and steps the **real rules** at 1/60 s, with an autopilot as the input.
- Jumping ahead uses only the game's own `startWave(n)` path, as a run would reach it.
- A shot stops on a condition, not a fixed time. The cover stops at the first loop of 5 or more catches after wave 7 has filled up, with a cap.
- All randomness goes through the seeded generator. Shot mode uses a fixed 1280×720 canvas at DPR 1, runs no rAF loop, and does no localStorage or audio.
- The capture script uses Python Playwright (`~/workspace/tools/pw-venv/bin/python -I`) and `node serve.ts --port`. It waits for `window.__shotReady`, takes JPEGs with quality stepped down until ≤256 KiB, then verifies dimensions and sizes and takes a second pass to check the hashes match.

### Disagreements and how they were settled
1. **Shooter vs. loop-catcher.** The cover spec assumed a shooter.
   - Kept from it: the HUD, palette and legibility rules.
   - Replaced: "bullets" became orbs plus loops. The judge needs "complete arcade game" to read instantly, and the score, lives, wave and orbs keep it reading as arcade.
2. **Cover: boss (staging lead) vs. wave-7 loop moment (art director).**
   - Adopted: the loop moment. It shows the core hook and all five enemy kinds at once.
   - The boss becomes shot 2.

## Build log
(see git history)
