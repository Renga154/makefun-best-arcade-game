// The Lantern Warden, every fifth wave. Six shield petals ring it; each loop closed around it
// strips one, and a loop after the last petal puts it out. Two sweep arms turn around it and cut
// any thread they cross, so a loop must close in the tight ring between its body and its arms.
// It spins out orb spirals and calls Drifters to its side.
import { BOSS, FIELD, WAVE } from './config.js';
import { clearThread, segmentsCross } from './thread.js';
import { createEnemy, fireOrb } from './enemies.js';
import { addPopup, addRing, burstSparks } from './effects.js';

/** A Warden for wave `wave`: later Wardens spin faster and spiral harder. */
export function createBoss(wave) {
  const tier = Math.max(1, Math.floor(wave / WAVE.bossEvery));
  return {
    x: FIELD.width / 2,
    y: (FIELD.top + FIELD.bottom) / 2,
    r: BOSS.radius,
    shields: BOSS.shields,
    tier,
    armAngle: 0,
    armSpin: BOSS.armSpin * (1 + 0.15 * (tier - 1)),
    clock: 0,
    spiralAngle: 0,
    spiralTimer: 0,
    phase: 'spiral',
    phaseTimer: 3.2,
    summonTimer: BOSS.summonEvery,
    guard: 1.2,
    flash: 0,
    warn: 1.2,
  };
}

/** The two sweep arms as segments [{ ax, ay, bx, by }]. */
export function bossArms(boss) {
  const arms = [];
  for (let k = 0; k < 2; k += 1) {
    const a = boss.armAngle + k * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    arms.push({ ax: boss.x + c * BOSS.armInner, ay: boss.y + s * BOSS.armInner, bx: boss.x + c * BOSS.armLength, by: boss.y + s * BOSS.armLength });
  }
  return arms;
}

/** Advance the Warden by dt. Returns true when an arm cut the thread. */
export function updateBoss(boss, state, rng, dt) {
  boss.flash = Math.max(0, boss.flash - dt);
  boss.guard = Math.max(0, boss.guard - dt);
  if (boss.warn > 0) {
    boss.warn -= dt;
    return false;
  }
  boss.clock += dt;
  // A slow figure-eight around the middle of the pond.
  boss.x = FIELD.width / 2 + Math.sin(boss.clock * 0.31) * 300;
  boss.y = (FIELD.top + FIELD.bottom) / 2 + Math.sin(boss.clock * 0.62) * 110;
  const rage = 1 + (BOSS.shields - boss.shields) * 0.08;
  boss.armAngle += boss.armSpin * rage * dt;

  boss.phaseTimer -= dt;
  if (boss.phase === 'spiral') {
    boss.spiralTimer -= dt;
    if (boss.spiralTimer <= 0) {
      boss.spiralTimer = BOSS.spiralEvery / (1 + 0.1 * boss.tier);
      boss.spiralAngle += 0.47;
      fireOrb(state, boss.x, boss.y, boss.spiralAngle, 150);
      if (boss.shields <= 3) fireOrb(state, boss.x, boss.y, boss.spiralAngle + Math.PI, 150);
    }
    if (boss.phaseTimer <= 0) {
      boss.phase = 'rest';
      boss.phaseTimer = 2.4;
    }
  } else if (boss.phaseTimer <= 0) {
    boss.phase = 'spiral';
    boss.phaseTimer = 3.2;
  }

  boss.summonTimer -= dt;
  if (boss.summonTimer <= 0) {
    boss.summonTimer = BOSS.summonEvery;
    for (let i = 0; i < 2; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      state.enemies.push(createEnemy('drifter', boss.x + Math.cos(a) * 170, boss.y + Math.sin(a) * 120, rng, 0.8));
    }
  }

  const pts = state.thread;
  for (const arm of bossArms(boss)) {
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const hit = segmentsCross(arm.ax, arm.ay, arm.bx, arm.by, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (hit) {
        clearThread(state);
        state.cuts += 1;
        state.chain = 1;
        state.chainTimer = 0;
        state.cutFlash = 0.5;
        burstSparks(state, rng, hit.x, hit.y, '#b08cff', 6, 160);
        return true;
      }
    }
  }
  return false;
}

/**
 * A loop closed around the Warden: strip a petal, or put it out when none is left. Returns the
 * points it pays (0 while it is guarded) and whether it fell.
 */
export function loopBoss(boss, state, rng, chain) {
  if (boss.guard > 0 || boss.warn > 0) return { points: 0, defeated: false };
  boss.flash = 0.4;
  if (boss.shields > 0) {
    boss.shields -= 1;
    boss.guard = BOSS.guard;
    burstSparks(state, rng, boss.x, boss.y - boss.r, '#ffd23d', 16, 260);
    addRing(state, boss.x, boss.y, boss.r + 30, '#ffd23d', 0.7);
    const points = BOSS.shieldValue * chain;
    addPopup(state, boss.x, boss.y - boss.r - 40, `PETAL +${points}`, '#ffd23d', 32);
    return { points, defeated: false };
  }
  burstSparks(state, rng, boss.x, boss.y, '#b08cff', 40, 380);
  burstSparks(state, rng, boss.x, boss.y, '#ffd23d', 30, 300);
  addRing(state, boss.x, boss.y, boss.r * 2.4, '#ffffff', 1.0);
  const points = BOSS.value * boss.tier * chain;
  addPopup(state, boss.x, boss.y - 30, `WARDEN OUT +${points}`, '#ffffff', 40);
  return { points, defeated: true };
}
