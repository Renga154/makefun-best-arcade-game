// Short-lived things that only show what happened: sparks, score popups, dissolving loop fills
// and flash rings. They never touch the rules; they live in the run state so a staged screenshot
// shows them exactly as play would.

/** Burst `count` sparks from (x, y). Sparks are at least 6 px so they survive a shrunk screenshot. */
export function burstSparks(state, rng, x, y, color, count, speed = 220) {
  for (let i = 0; i < count; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const v = rng.range(speed * 0.35, speed);
    const life = rng.range(0.45, 0.9);
    state.sparks.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life, max: life, size: rng.range(6, 10), color });
  }
}

/** A floating score line, with an optional second line explaining the maths. */
export function addPopup(state, x, y, text, color, size = 34, sub = '') {
  state.popups.push({ x, y, text, sub, color, size, life: 1.6, max: 1.6 });
}

/** A ring that grows and fades: a catch, a petal falling, a death marker. */
export function addRing(state, x, y, radius, color, life = 0.6) {
  state.rings.push({ x, y, radius, color, life, max: life });
}

/** The light that fills a closed loop and dissolves. */
export function addLoopFill(state, polygon, gold) {
  state.fills.push({ points: polygon.map((p) => ({ x: p.x, y: p.y })), gold, life: 0.9, max: 0.9 });
}

/** Age and move every effect, dropping the finished ones. */
export function updateEffects(state, dt) {
  for (const s of state.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 1 - 2.2 * dt;
    s.vy *= 1 - 2.2 * dt;
    s.life -= dt;
  }
  for (const p of state.popups) {
    p.y -= 34 * dt;
    p.life -= dt;
  }
  for (const r of state.rings) r.life -= dt;
  for (const f of state.fills) f.life -= dt;
  state.sparks = state.sparks.filter((s) => s.life > 0);
  state.popups = state.popups.filter((p) => p.life > 0);
  state.rings = state.rings.filter((r) => r.life > 0);
  state.fills = state.fills.filter((f) => f.life > 0);
}
