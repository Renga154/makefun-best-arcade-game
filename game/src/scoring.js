// Every rule that pays: a closed loop (sum of values x count x chain), the chain window, grazes,
// orbs cleared inside a loop, the Silk Spool drop and the extra life every 40,000 points.
import { ENEMY, LIVES, PALETTE, SCORE } from './config.js';
import { pointInPolygon, polygonArea, polygonCentre } from './thread.js';
import { createEnemy } from './enemies.js';
import { loopBoss } from './boss.js';
import { addLoopFill, addPopup, addRing, burstSparks } from './effects.js';

/** Add points, granting an extra life at each threshold crossed. Returns true when a life was granted. */
export function addScore(state, points) {
  state.score += points;
  let extra = false;
  while (state.score >= state.nextExtra) {
    state.nextExtra += LIVES.extraEvery;
    if (state.lives < LIVES.max) {
      state.lives += 1;
      extra = true;
    }
  }
  if (extra) addPopup(state, state.player.x, state.player.y - 50, 'EXTRA LIFE!', '#3df5ff', 30);
  return extra;
}

/** Grazes earned this step: +15 each, times the chain. */
export function payGrazes(state, count) {
  if (count === 0) return false;
  const points = SCORE.grazePoints * state.chain * count;
  state.grazes += count;
  addPopup(state, state.player.x + 26, state.player.y - 22, `GRAZE +${points}`, '#ff9ae6', 22);
  return addScore(state, points);
}

/** A Bloater's first loop cracks it into three Drifters. */
function crackBloater(state, rng, e) {
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3 + rng.range(-0.3, 0.3);
    const d = createEnemy('drifter', e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, rng, 0);
    d.vx = Math.cos(a) * 160;
    d.vy = Math.sin(a) * 160;
    d.heading = a;
    state.enemies.push(d);
  }
  burstSparks(state, rng, e.x, e.y, '#7dff5a', 12, 240);
}

/**
 * Resolve a closed loop: catch every active moth inside it, clear the orbs inside, strike the
 * Warden if it is inside, and pay. Returns { caught, points, extra, bossDown }.
 */
export function resolveLoop(state, rng, polygon) {
  const gold = state.spool > 0;
  addLoopFill(state, polygon, gold);
  const caught = [];
  const cracked = [];
  for (const e of state.enemies) {
    if (e.warn > 0 || !pointInPolygon(e.x, e.y, polygon)) continue;
    if (e.hp > 1) cracked.push(e);
    else caught.push(e);
  }
  let orbs = 0;
  state.orbs = state.orbs.filter((o) => {
    if (!pointInPolygon(o.x, o.y, polygon)) return true;
    orbs += 1;
    burstSparks(state, rng, o.x, o.y, '#ff5ad2', 2, 140);
    return false;
  });
  const bossInside = state.boss && state.boss.warn <= 0 && pointInPolygon(state.boss.x, state.boss.y, polygon);
  const hitSomething = caught.length + cracked.length > 0 || bossInside;
  const centre = polygonCentre(polygon);

  if (hitSomething) {
    state.chain = state.chainTimer > 0 ? Math.min(SCORE.chainMax, state.chain + 1) : 1;
    state.chainTimer = SCORE.chainWindow;
    state.maxChain = Math.max(state.maxChain, state.chain);
  }

  let points = orbs * SCORE.orbPoints;
  if (caught.length > 0) {
    let sum = 0;
    for (const e of caught) {
      sum += e.value;
      burstSparks(state, rng, e.x, e.y, colorOf(e.kind), 10, 260);
      addRing(state, e.x, e.y, e.r + 10, colorOf(e.kind), 0.5);
    }
    const catchPoints = sum * caught.length * state.chain;
    points += catchPoints;
    state.caught += caught.length;
    state.bestLoop = Math.max(state.bestLoop, catchPoints);
    state.lastLoop = { count: caught.length, points: catchPoints, chain: state.chain, time: state.time };
    addPopup(state, centre.x, centre.y, `+${catchPoints.toLocaleString('en-US')}`, gold ? '#ffd23d' : '#ffffff', 26 + Math.min(30, caught.length * 5), `${caught.length} CAUGHT x CHAIN ${state.chain}`);
  }
  for (const e of cracked) {
    e.hp -= 1;
    e.flash = 0.4;
    crackBloater(state, rng, e);
    points += ENEMY.bloater.value * state.chain;
  }
  let bossDown = false;
  if (bossInside) {
    const hit = loopBoss(state.boss, state, rng, state.chain);
    points += hit.points;
    bossDown = hit.defeated;
  }
  if (orbs > 0 && caught.length === 0) addPopup(state, centre.x, centre.y, `${orbs} ORBS +${orbs * SCORE.orbPoints}`, '#ff9ae6', 24);
  state.enemies = state.enemies.filter((e) => !caught.includes(e));
  state.loops += 1;

  if (caught.length >= SCORE.spoolCatch && !state.pickup) {
    state.pickup = { x: centre.x, y: centre.y, life: 8 };
  }
  const extra = addScore(state, points);
  return { caught: caught.length, points, extra, bossDown, area: polygonArea(polygon) };
}

/** Each kind's colour, for sparks and rings. */
export function colorOf(kind) {
  return PALETTE[kind];
}

/** Count down the chain window; when it runs out the chain drops back to 1. */
export function tickChain(state, dt) {
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) {
      state.chainTimer = 0;
      state.chain = 1;
    }
  }
}
