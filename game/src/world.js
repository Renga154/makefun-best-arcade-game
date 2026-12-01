// The run: one state object and the fixed step that advances it. Each step moves the firefly,
// lays its thread (closing loops), runs the moths, the Warden and the orbs, checks the core for
// hits, then lets the wave director spawn or move on. The step returns EVENT_* flags so the loop,
// the sound and the screen reader can react without reaching into the rules.
import { FIELD, LIVES, ORB, PLAYER, THREAD } from './config.js';
import { clearThread, layThread, trimThread } from './thread.js';
import { updateEnemy, updateOrbs } from './enemies.js';
import { updateBoss } from './boss.js';
import { startWave, updateWaves } from './waves.js';
import { addScore, payGrazes, resolveLoop, tickChain } from './scoring.js';
import { addPopup, addRing, burstSparks, updateEffects } from './effects.js';

export const EVENT_LOOP = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_GRAZE = 16;
export const EVENT_CUT = 32;
export const EVENT_EXTRA = 64;
export const EVENT_BOSS_DOWN = 128;
export const EVENT_SPOOL = 256;
export const EVENT_CATCH = 512;

const MARGIN = 14;
const WAVE_BREAK = 1.2;

/** A fresh run: wave 1, three lives, the firefly in the middle of the pond. */
function createState() {
  return {
    time: 0,
    score: 0,
    lives: LIVES.start,
    nextExtra: LIVES.extraEvery,
    wave: 0,
    speedScale: 1,
    toSpawn: 0,
    groupGap: 2,
    groupTimer: 0,
    waveClear: false,
    waveBreak: 0,
    banner: null,
    player: { x: FIELD.width / 2, y: (FIELD.top + FIELD.bottom) / 2, vx: 0, vy: 0, alive: true, grace: 1.2 },
    thread: [],
    threadLength: 0,
    enemies: [],
    orbs: [],
    boss: null,
    pickup: null,
    spool: 0,
    chain: 1,
    chainTimer: 0,
    sparks: [],
    popups: [],
    rings: [],
    fills: [],
    freeze: 0,
    killer: null,
    cause: '',
    over: false,
    cutFlash: 0,
    lastLoop: null,
    // The run's record, shown on the game-over panel.
    loops: 0,
    caught: 0,
    grazes: 0,
    cuts: 0,
    bestLoop: 0,
    maxChain: 1,
    wardens: 0,
  };
}

/** Move the firefly: toward the cursor (eased, capped) or along the held keys. */
function movePlayer(p, steering, dt) {
  let vx = 0;
  let vy = 0;
  if (steering && steering.mode === 'keys') {
    const len = Math.hypot(steering.dx, steering.dy);
    if (len > 0) {
      vx = (steering.dx / len) * PLAYER.speed;
      vy = (steering.dy / len) * PLAYER.speed;
    }
  } else if (steering) {
    vx = (steering.x - p.x) * PLAYER.mouseEase;
    vy = (steering.y - p.y) * PLAYER.mouseEase;
    const speed = Math.hypot(vx, vy);
    if (speed > PLAYER.mouseSpeed) {
      vx *= PLAYER.mouseSpeed / speed;
      vy *= PLAYER.mouseSpeed / speed;
    }
  }
  p.vx = vx;
  p.vy = vy;
  p.x = Math.max(MARGIN, Math.min(FIELD.width - MARGIN, p.x + vx * dt));
  p.y = Math.max(FIELD.top + MARGIN, Math.min(FIELD.bottom - MARGIN, p.y + vy * dt));
}

/** What touched the core, as { label, x, y, r }, or null. Only the 6 px core is a hitbox. */
function findHit(state) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.warn > 0) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) < PLAYER.coreRadius + e.r * 0.8) return { label: e.kind.toUpperCase(), x: e.x, y: e.y, r: e.r };
  }
  const b = state.boss;
  if (b && b.warn <= 0 && Math.hypot(b.x - p.x, b.y - p.y) < PLAYER.coreRadius + b.r * 0.85) return { label: 'LANTERN WARDEN', x: b.x, y: b.y, r: b.r };
  for (const o of state.orbs) {
    if (Math.hypot(o.x - p.x, o.y - p.y) < PLAYER.coreRadius + ORB.radius * 0.7) return { label: 'INK ORB', x: o.x, y: o.y, r: ORB.radius };
  }
  return null;
}

function killPlayer(state, rng, hit) {
  const p = state.player;
  state.lives -= 1;
  state.freeze = PLAYER.deathFreeze;
  state.killer = hit;
  state.cause = hit.label;
  p.alive = false;
  clearThread(state);
  state.chain = 1;
  state.chainTimer = 0;
  burstSparks(state, rng, p.x, p.y, '#3df5ff', 18, 300);
  addRing(state, p.x, p.y, 40, '#ffffff', 0.9);
}

/** Back after the freeze: a short grace, and the space around the firefly cleared. */
function respawn(state) {
  const p = state.player;
  p.alive = true;
  p.grace = PLAYER.respawnGrace;
  state.killer = null;
  state.orbs = state.orbs.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) > 200);
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < 170) {
      const a = d > 0 ? Math.atan2(e.y - p.y, e.x - p.x) : 0;
      e.x = Math.max(60, Math.min(FIELD.width - 60, p.x + Math.cos(a) * 170));
      e.y = Math.max(FIELD.top + 60, Math.min(FIELD.bottom - 60, p.y + Math.sin(a) * 170));
      if (e.phase === 'dash' || e.phase === 'aim') {
        e.phase = 'rest';
        e.timer = 1;
      }
    }
  }
}

/** Create the run's world around one seeded generator. */
export function createWorld(rng) {
  let state = createState();

  /** One fixed step of play. `attract` only animates (the title screen). */
  function step(dt, steering, attract) {
    let events = 0;
    state.time += dt;
    updateEffects(state, dt);
    state.cutFlash = Math.max(0, state.cutFlash - dt);
    if (attract || state.over) return 0;

    if (state.freeze > 0) {
      state.freeze -= dt;
      if (state.freeze > 0) return 0;
      if (state.lives <= 0) {
        state.over = true;
        return EVENT_OVER;
      }
      respawn(state);
    }

    const p = state.player;
    p.grace = Math.max(0, p.grace - dt);
    state.spool = Math.max(0, state.spool - dt);
    movePlayer(p, steering, dt);
    const polygon = layThread(state, p.x, p.y);
    if (polygon) {
      const result = resolveLoop(state, rng, polygon);
      events |= EVENT_LOOP;
      if (result.caught > 0) events |= EVENT_CATCH;
      if (result.extra) events |= EVENT_EXTRA;
      if (result.bossDown) {
        events |= EVENT_BOSS_DOWN;
        state.wardens += 1;
        for (const e of state.enemies) burstSparks(state, rng, e.x, e.y, '#ffe14d', 4, 160);
        state.enemies = [];
        state.orbs = [];
        state.boss = null;
      }
    }
    trimThread(state);

    for (const e of state.enemies) if (updateEnemy(e, state, rng, dt)) events |= EVENT_CUT;
    if (state.boss && updateBoss(state.boss, state, rng, dt)) events |= EVENT_CUT;
    const grazes = updateOrbs(state, dt);
    if (grazes > 0) {
      events |= EVENT_GRAZE;
      if (payGrazes(state, grazes)) events |= EVENT_EXTRA;
    }

    if (state.pickup) {
      state.pickup.life -= dt;
      if (Math.hypot(state.pickup.x - p.x, state.pickup.y - p.y) < 34) {
        state.spool = THREAD.spoolSeconds;
        addPopup(state, p.x, p.y - 40, 'SILK SPOOL: GOLD THREAD!', '#ffd23d', 28);
        state.pickup = null;
        events |= EVENT_SPOOL;
      } else if (state.pickup.life <= 0) state.pickup = null;
    }

    if (p.grace <= 0) {
      const hit = findHit(state);
      if (hit) {
        killPlayer(state, rng, hit);
        return events | EVENT_HIT;
      }
    }

    if (state.waveBreak > 0) {
      state.waveBreak -= dt;
      if (state.waveBreak <= 0) {
        startWave(state, state.wave + 1);
        events |= EVENT_WAVE;
      }
    } else if (updateWaves(state, rng, dt)) {
      const bonus = 1000 * state.wave;
      addPopup(state, FIELD.width / 2, FIELD.top + 140, `WAVE ${state.wave} CLEAR +${bonus}`, '#3df5ff', 36);
      if (addScore(state, bonus)) events |= EVENT_EXTRA;
      state.waveBreak = WAVE_BREAK;
    }
    tickChain(state, dt);
    return events;
  }

  return {
    get state() {
      return state;
    },
    /** A new run at wave 1. */
    reset() {
      state = createState();
      startWave(state, 1);
    },
    /** Jump the run to wave n through the same path a run takes between waves. */
    startWave(n) {
      startWave(state, n);
    },
    step,
  };
}
