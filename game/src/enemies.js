// The five ink-moth kinds and the ink orbs they spit. Each kind has one behaviour, readable from
// its silhouette and always telegraphed: a Drifter wanders, a Darter aims (its line shows) then
// dashes, a Spitter glows then rings out orbs, a Snipper hunts the thread to cut it, a Bloater
// lumbers and takes two loops.
import { ENEMY, FIELD, ORB, SCORE, WAVE } from './config.js';
import { cutThreadAt, distanceToSegment } from './thread.js';
import { addRing, burstSparks } from './effects.js';

export const KINDS = ['drifter', 'darter', 'spitter', 'snipper', 'bloater'];

const EDGE = 24;

/** A new moth of `kind` behind its warning ring at (x, y). */
export function createEnemy(kind, x, y, rng, warn = WAVE.warn) {
  const spec = ENEMY[kind];
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    r: spec.radius,
    hp: spec.hp,
    value: spec.value,
    warn,
    heading: rng.range(0, Math.PI * 2),
    phase: 'rest',
    timer: rng.range(0.6, 1.6),
    spin: rng.range(0, Math.PI * 2),
    dashLeft: 0,
    cooldown: 0,
    flash: 0,
  };
}

/** Fire one ink orb from (x, y) along `angle`. */
export function fireOrb(state, x, y, angle, speed = ORB.speed) {
  state.orbs.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: ORB.life, grazed: false });
}

function keepInField(e) {
  if (e.x < EDGE + e.r) { e.x = EDGE + e.r; e.vx = Math.abs(e.vx); e.heading = Math.PI - e.heading; }
  if (e.x > FIELD.width - EDGE - e.r) { e.x = FIELD.width - EDGE - e.r; e.vx = -Math.abs(e.vx); e.heading = Math.PI - e.heading; }
  if (e.y < FIELD.top + EDGE + e.r) { e.y = FIELD.top + EDGE + e.r; e.vy = Math.abs(e.vy); e.heading = -e.heading; }
  if (e.y > FIELD.bottom - EDGE - e.r) { e.y = FIELD.bottom - EDGE - e.r; e.vy = -Math.abs(e.vy); e.heading = -e.heading; }
}

/** Wander along a slowly turning heading, leaning a little toward the firefly. */
function wander(e, state, rng, dt, speed, lean) {
  e.heading += rng.range(-2.2, 2.2) * dt;
  const toward = Math.atan2(state.player.y - e.y, state.player.x - e.x);
  const hx = Math.cos(e.heading) * (1 - lean) + Math.cos(toward) * lean;
  const hy = Math.sin(e.heading) * (1 - lean) + Math.sin(toward) * lean;
  const len = Math.hypot(hx, hy) || 1;
  e.vx += ((hx / len) * speed - e.vx) * Math.min(1, 3 * dt);
  e.vy += ((hy / len) * speed - e.vy) * Math.min(1, 3 * dt);
  e.x += e.vx * dt;
  e.y += e.vy * dt;
}

function updateDarter(e, state, rng, dt, scale) {
  const spec = ENEMY.darter;
  e.timer -= dt;
  if (e.phase === 'rest') {
    wander(e, state, rng, dt, 40 * scale, 0.1);
    if (e.timer <= 0) {
      e.phase = 'aim';
      e.timer = spec.aim;
      e.heading = Math.atan2(state.player.y - e.y, state.player.x - e.x);
    }
  } else if (e.phase === 'aim') {
    // Locked: the aim line on screen is exactly the path it will take.
    e.vx *= 0.85;
    e.vy *= 0.85;
    if (e.timer <= 0) {
      e.phase = 'dash';
      e.dashLeft = 520;
    }
  } else {
    const move = spec.speed * scale * dt;
    e.x += Math.cos(e.heading) * move;
    e.y += Math.sin(e.heading) * move;
    e.dashLeft -= move;
    const out = e.x < EDGE + e.r || e.x > FIELD.width - EDGE - e.r || e.y < FIELD.top + EDGE + e.r || e.y > FIELD.bottom - EDGE - e.r;
    if (e.dashLeft <= 0 || out) {
      e.phase = 'rest';
      e.timer = spec.rest / Math.sqrt(scale);
      e.vx = 0;
      e.vy = 0;
    }
  }
}

function updateSpitter(e, state, rng, dt, scale) {
  const spec = ENEMY.spitter;
  wander(e, state, rng, dt, spec.speed * scale, 0.15);
  e.timer -= dt;
  e.phase = e.timer < spec.charge ? 'charge' : 'rest';
  if (e.timer <= 0) {
    const turn = rng.range(0, Math.PI * 2);
    for (let i = 0; i < spec.orbs; i += 1) fireOrb(state, e.x, e.y, turn + (i * Math.PI * 2) / spec.orbs, 140 * Math.sqrt(scale));
    addRing(state, e.x, e.y, e.r + 6, '#ff8a3d', 0.35);
    e.timer = spec.fireEvery / Math.sqrt(scale);
  }
}

/** A Snipper heads for the middle of the thread; touching it cuts everything older. */
function updateSnipper(e, state, rng, dt, scale) {
  const spec = ENEMY.snipper;
  e.spin += dt * 9;
  e.cooldown = Math.max(0, e.cooldown - dt);
  const pts = state.thread;
  if (pts.length > 6 && e.cooldown === 0) {
    const target = pts[Math.floor(pts.length / 2)];
    const angle = Math.atan2(target.y - e.y, target.x - e.x);
    e.vx += (Math.cos(angle) * spec.speed * scale - e.vx) * Math.min(1, 4 * dt);
    e.vy += (Math.sin(angle) * spec.speed * scale - e.vy) * Math.min(1, 4 * dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    for (let i = pts.length - 2; i >= 0; i -= 1) {
      if (distanceToSegment(e.x, e.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) < e.r + 3) {
        cutThreadAt(state, i);
        state.cuts += 1;
        state.chain = 1;
        state.chainTimer = 0;
        state.cutFlash = 0.5;
        burstSparks(state, rng, e.x, e.y, '#ff4d5a', 8, 200);
        e.cooldown = 1.4;
        return true;
      }
    }
  } else {
    wander(e, state, rng, dt, spec.speed * 0.45 * scale, 0.05);
  }
  return false;
}

/** Advance one moth by dt. Returns true when it cut the thread this step. */
export function updateEnemy(e, state, rng, dt) {
  e.flash = Math.max(0, e.flash - dt);
  if (e.warn > 0) {
    e.warn -= dt;
    return false;
  }
  const scale = state.speedScale;
  let cut = false;
  if (e.kind === 'drifter') wander(e, state, rng, dt, ENEMY.drifter.speed * scale, 0.12);
  else if (e.kind === 'darter') updateDarter(e, state, rng, dt, scale);
  else if (e.kind === 'spitter') updateSpitter(e, state, rng, dt, scale);
  else if (e.kind === 'snipper') cut = updateSnipper(e, state, rng, dt, scale);
  else wander(e, state, rng, dt, ENEMY.bloater.speed * scale, 0.35);
  if (e.kind === 'drifter') e.spin += dt * 10;
  keepInField(e);
  return cut;
}

/**
 * Move the orbs; drop the spent ones. Returns the graze points earned this step: an orb passing
 * within the graze radius of the core pays once, scaled by the chain.
 */
export function updateOrbs(state, dt) {
  let grazes = 0;
  const p = state.player;
  for (const o of state.orbs) {
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    if (!o.grazed && p.alive && Math.hypot(o.x - p.x, o.y - p.y) < SCORE.grazeRadius + ORB.radius) {
      o.grazed = true;
      grazes += 1;
    }
  }
  state.orbs = state.orbs.filter((o) => o.life > 0 && o.x > -20 && o.x < FIELD.width + 20 && o.y > FIELD.top - 20 && o.y < FIELD.bottom + 20);
  return grazes;
}
