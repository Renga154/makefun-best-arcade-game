// The wave director: what each wave sends, when, and where. A wave sends 6 + 2 x wave moths in
// groups, each behind a warning ring and never near the firefly; every fifth wave is the Lantern
// Warden instead. Speed and group pace climb a little every wave, so the escalation reads.
import { ENEMY, FIELD, WAVE } from './config.js';
import { KINDS, createEnemy } from './enemies.js';
import { createBoss } from './boss.js';

/** Banner lines for the wave that first brings each kind. */
const NEW_KIND_HINT = {
  2: 'NEW: DARTER - dodge its aim line',
  3: 'NEW: SPITTER - it glows, then rings out orbs',
  4: 'NEW: SNIPPER - it cuts your thread',
  6: 'NEW: BLOATER - loop it twice',
};

/** Relative odds of each kind once unlocked: plain Drifters stay the bulk. */
const WEIGHT = { drifter: 5, darter: 2, spitter: 1.6, snipper: 1.1, bloater: 1.2 };

export function isBossWave(wave) {
  return wave % WAVE.bossEvery === 0;
}

/** Begin wave `n`: set its quota, pace and banner. The same path a run takes between waves. */
export function startWave(state, n) {
  state.wave = n;
  state.speedScale = 1 + WAVE.speedGrowth * (n - 1);
  state.toSpawn = isBossWave(n) ? 0 : WAVE.base + WAVE.perWave * n;
  state.groupGap = Math.max(WAVE.groupGapMin, WAVE.groupGap - 0.13 * (n - 1));
  state.groupTimer = 1.4;
  state.waveClear = false;
  state.boss = isBossWave(n) ? createBoss(n) : null;
  state.banner = {
    text: isBossWave(n) ? `WAVE ${n}: LANTERN WARDEN` : `WAVE ${n}`,
    sub: isBossWave(n) ? 'Loop it 7 times - its arms cut your thread' : NEW_KIND_HINT[n] ?? `${state.toSpawn} ink-moths, ${Math.round(state.speedScale * 100)}% speed`,
    life: WAVE.bannerSeconds,
    max: WAVE.bannerSeconds,
  };
}

/** One kind for wave n, weighted among those unlocked by then. */
export function pickKind(wave, rng) {
  const open = KINDS.filter((k) => ENEMY[k].unlock <= wave);
  let total = 0;
  for (const k of open) total += WEIGHT[k];
  let roll = rng.range(0, total);
  for (const k of open) {
    roll -= WEIGHT[k];
    if (roll <= 0) return k;
  }
  return open[open.length - 1];
}

/** A spawn point inside the pond and at least the safe distance from the firefly. */
function spawnPoint(state, rng) {
  let best = null;
  let bestDist = -1;
  for (let tries = 0; tries < 14; tries += 1) {
    const x = rng.range(70, FIELD.width - 70);
    const y = rng.range(FIELD.top + 60, FIELD.bottom - 60);
    const d = Math.hypot(x - state.player.x, y - state.player.y);
    if (d >= WAVE.safeDistance) return { x, y };
    if (d > bestDist) {
      bestDist = d;
      best = { x, y };
    }
  }
  return best;
}

/** How many moths a group brings in wave n. */
function groupSize(wave) {
  return Math.min(6, 2 + Math.floor(wave / 2));
}

/**
 * Spawn the next group when its time comes; report when the wave is over (quota sent and the pond
 * empty, or the Warden out). Returns true on the step the wave is cleared.
 */
export function updateWaves(state, rng, dt) {
  if (state.banner) {
    state.banner.life -= dt;
    if (state.banner.life <= 0) state.banner = null;
  }
  if (state.toSpawn > 0) {
    state.groupTimer -= dt;
    const crowded = state.enemies.length >= 12 + state.wave;
    if (state.groupTimer <= 0 && !crowded) {
      state.groupTimer = state.groupGap;
      const count = Math.min(state.toSpawn, groupSize(state.wave));
      for (let i = 0; i < count; i += 1) {
        const at = spawnPoint(state, rng);
        state.enemies.push(createEnemy(pickKind(state.wave, rng), at.x, at.y, rng));
      }
      state.toSpawn -= count;
    }
    return false;
  }
  if (state.boss) return false;
  if (state.enemies.length === 0 && !state.waveClear) {
    state.waveClear = true;
    return true;
  }
  return false;
}
