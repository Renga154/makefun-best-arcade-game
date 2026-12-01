// The screenshot scenes behind ?shot=cover|boss|gameover|title. Each resets the world from the seed
// and steps the real rules at 1/60 s with an autopilot as the only input: it picks the thickest
// cluster of moths and circles it (that is how a player closes a loop), shoved aside by anything
// dangerous near the core. Jumping ahead uses only the world's own startWave path. Every scene
// stops on a condition, not a fixed time, with a cap so a bad seed still ends.
import { BOSS, FIELD, STEP } from './config.js';
import { EVENT_CATCH, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const CLUSTER_RADIUS = 150;
const RETARGET = 1.1;
/** How far a moth's body is felt as danger, and how hard danger shoves the circling target. */
const REACH = Number(globalThis.__pilotReach ?? 90);
const PUSH = Number(globalThis.__pilotPush ?? 260);

/** A push away from everything that could kill the core, as { x, y } (zero when the coast is clear). */
function dangerPush(state) {
  const p = state.player;
  let x = 0;
  let y = 0;
  const away = (tx, ty, reach) => {
    const dx = p.x - tx;
    const dy = p.y - ty;
    const d = Math.hypot(dx, dy) || 1;
    if (d > reach) return;
    const k = (reach - d) / reach;
    x += (dx / d) * k;
    y += (dy / d) * k;
  };
  for (const e of state.enemies) {
    if (e.warn > 0) continue;
    away(e.x, e.y, e.r + REACH);
    if (e.kind === 'darter' && (e.phase === 'aim' || e.phase === 'dash')) {
      // Step off the aim line: push sideways from the nearest point on it.
      const t = Math.max(0, Math.min(520, (p.x - e.x) * Math.cos(e.heading) + (p.y - e.y) * Math.sin(e.heading)));
      away(e.x + Math.cos(e.heading) * t, e.y + Math.sin(e.heading) * t, 60);
    }
  }
  for (const o of state.orbs) away(o.x, o.y, 64);
  if (state.boss) away(state.boss.x, state.boss.y, state.boss.r + 40);
  return { x, y };
}

/** The point to circle: the active moth with the most others within CLUSTER_RADIUS, and the orbit radius. */
function pickCluster(state) {
  const live = state.enemies.filter((e) => e.warn <= 0);
  if (live.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const a of live) {
    let n = 0;
    let sx = 0;
    let sy = 0;
    for (const b of live) {
      if (Math.hypot(a.x - b.x, a.y - b.y) < CLUSTER_RADIUS) {
        n += 1;
        sx += b.x;
        sy += b.y;
      }
    }
    const score = n * 1000 - Math.hypot(a.x - state.player.x, a.y - state.player.y);
    if (score > bestScore) {
      bestScore = score;
      best = { x: sx / n, y: sy / n, n };
    }
  }
  let spread = 0;
  for (const e of live) {
    const d = Math.hypot(e.x - best.x, e.y - best.y);
    if (d < CLUSTER_RADIUS) spread = Math.max(spread, d + e.r);
  }
  best.radius = Math.max(85, Math.min(175, spread + 48));
  return best;
}

/**
 * The autopilot. `memory` keeps its current target between steps. `careful` turns the danger push
 * on; `hunt` makes it circle moths (or the Warden), otherwise it only dodges.
 */
function createPilot() {
  const memory = { target: null, timer: 0 };
  return function pilot(state, { careful = true, hunt = true } = {}) {
    const p = state.player;
    const push = careful ? dangerPush(state) : { x: 0, y: 0 };
    const pushing = Math.hypot(push.x, push.y) > 0.01;
    memory.timer -= STEP;
    if (!hunt) {
      if (!pushing) return { mode: 'keys', dx: 0, dy: 0 };
      return { mode: 'mouse', x: p.x + push.x * 160, y: p.y + push.y * 160 };
    }
    let centre;
    if (state.boss && state.boss.warn <= 0) {
      centre = { x: state.boss.x, y: state.boss.y, radius: (BOSS.armInner + state.boss.r) / 2 + 6 };
    } else {
      if (memory.timer <= 0 || !memory.target) {
        memory.target = pickCluster(state);
        memory.timer = RETARGET;
      }
      centre = memory.target;
    }
    if (!centre) {
      return { mode: 'mouse', x: FIELD.width / 2 + push.x * 160, y: (FIELD.top + FIELD.bottom) / 2 + push.y * 160 };
    }
    const angle = Math.atan2(p.y - centre.y, p.x - centre.x);
    const lead = angle + 0.62;
    return {
      mode: 'mouse',
      x: centre.x + Math.cos(lead) * centre.radius + push.x * PUSH,
      y: centre.y + Math.sin(lead) * centre.radius + push.y * PUSH,
    };
  };
}

function info(world, extra) {
  const s = world.state;
  return { wave: s.wave, score: s.score, lives: s.lives, caught: s.caught, enemies: s.enemies.length, orbs: s.orbs.length, time: Math.round(s.time * 10) / 10, ...extra };
}

/** A run from wave 1 that plays (with care until `carelessFrom`) until game over or the cap. */
function playToGameOver(world, carelessFrom = 8, capSeconds = 1500) {
  world.reset();
  const pilot = createPilot();
  for (let i = 0; i < capSeconds / STEP; i += 1) {
    const careful = world.state.wave < carelessFrom;
    if (world.step(STEP, pilot(world.state, { careful }), false) & EVENT_OVER) return true;
  }
  return false;
}

/** Cover: wave 7 full of moths, the moment a loop closes around 5 or more. */
function stageCover(world) {
  world.reset();
  const pilot = createPilot();
  let reached = false;
  // Play waves 1-6 for real; if the pilot loses the run, take the startWave jump instead.
  for (let i = 0; i < 600 / STEP && !world.state.over; i += 1) {
    if (world.state.wave >= 7) {
      reached = true;
      break;
    }
    world.step(STEP, pilot(world.state), false);
  }
  if (!reached) {
    world.reset();
    world.startWave(7);
  }
  for (let i = 0; i < 240 / STEP; i += 1) {
    const s = world.state;
    const filled = s.toSpawn === 0 && s.enemies.every((e) => e.warn <= 0);
    const events = world.step(STEP, pilot(s, { hunt: filled }), false);
    if (world.state.over) break;
    if (filled && events & EVENT_CATCH && world.state.lastLoop.count >= 5) {
      // Let the sparks fly apart for a tenth of a second, the moment a player would see.
      for (let k = 0; k < 6; k += 1) world.step(STEP, pilot(world.state, { hunt: false }), false);
      return { screen: SCREEN_PLAY, best: Math.max(world.state.score, 0), info: info(world, { scene: 'cover', played: reached, loop: world.state.lastLoop }) };
    }
  }
  return { screen: SCREEN_PLAY, best: world.state.score, info: info(world, { scene: 'cover', played: reached, capped: true }) };
}

/** Boss: wave 10's Lantern Warden, just after a loop strips one of its petals. */
function stageBoss(world) {
  world.reset();
  world.startWave(10);
  const pilot = createPilot();
  for (let i = 0; i < 120 / STEP; i += 1) {
    world.step(STEP, pilot(world.state), false);
    const b = world.state.boss;
    if (!b || world.state.over) break;
    if (b.shields <= 3 && b.guard > BOSS.guard - 0.15) {
      return { screen: SCREEN_PLAY, best: world.state.score, info: info(world, { scene: 'boss', shields: b.shields }) };
    }
  }
  return { screen: SCREEN_PLAY, best: world.state.score, info: info(world, { scene: 'boss', capped: true }) };
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the hi score to show and
 * a short record of how the scene was reached.
 */
export function stageShot(name, world) {
  if (name === 'cover') return stageCover(world);
  if (name === 'boss') return stageBoss(world);
  if (name === 'gameover') {
    const over = playToGameOver(world);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, info: info(world, { scene: 'gameover', over, cause: world.state.cause }) };
  }
  // Title: the hi score shown is the one the gameover scene's run sets with the same seed.
  playToGameOver(world);
  const best = world.state.score;
  world.reset();
  for (let i = 0; i < 3 / STEP; i += 1) world.step(STEP, null, true);
  return { screen: SCREEN_TITLE, best, info: info(world, { scene: 'title', best }) };
}
