// Seeded randomness for the whole game: one generator per run, so a seed replays the same waves,
// spawns and sparks. The screenshot scenes depend on this to land on the same frame every time.

/** A mulberry32 generator: fast, small, and good enough for spawn positions and particles. */
export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** A float in [0, 1). */
    next,
    /** A float in [min, max). */
    range(min, max) {
      return min + (max - min) * next();
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return min + Math.floor((max - min + 1) * next());
    },
    /** One element of a non-empty array. */
    pick(list) {
      return list[Math.floor(list.length * next())];
    },
    /** -1 or 1. */
    sign() {
      return next() < 0.5 ? -1 : 1;
    },
  };
}
