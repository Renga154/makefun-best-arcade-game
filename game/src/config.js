// Every tuning number and colour of QUILLFLY in one place. The pond is a fixed 1280x720 logical
// field; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, top: 64, bottom: 664 };

/** The simulation's fixed step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  /** The hit core: only this white dot dies, the glow around it is free. */
  coreRadius: 6,
  glowRadius: 20,
  /** Keyboard speed, and the top speed when chasing the mouse cursor. */
  speed: 430,
  mouseSpeed: 620,
  /** How quickly the firefly closes on the cursor (fraction of the gap per second, as a rate). */
  mouseEase: 11,
  respawnGrace: 2.2,
  /** Seconds the world freezes on a death so the cause reads. */
  deathFreeze: 0.9,
};

export const THREAD = {
  /** A new point is laid every this many pixels travelled. */
  spacing: 7,
  /** Longest thread, in pixels of path; the oldest end is trimmed past it. */
  maxLength: 1250,
  /** A point older than this fades away, so standing still lets the thread shrink. */
  maxAge: 2.4,
  /** A crossing that encloses less than this area (px²) is a knot, not a loop. */
  minArea: 2200,
  /** Newest segments never tested against the head: they share its endpoints. */
  skipNewest: 3,
  spoolLengthScale: 1.7,
  spoolSeconds: 10,
};

export const LIVES = { start: 3, max: 5, extraEvery: 40000 };

export const SCORE = {
  /** Seconds after a catch in which the next loop raises the chain. */
  chainWindow: 2.4,
  chainMax: 9,
  /** Distance from the core at which an orb that misses counts as a graze. */
  grazeRadius: 30,
  grazePoints: 15,
  orbPoints: 20,
  /** A loop catching at least this many drops a Silk Spool. */
  spoolCatch: 6,
};

/**
 * The five ink-moth kinds. value is the base points a capture pays; radius is the body that kills
 * on touch; hp is how many loops it takes; unlock is the first wave it appears in.
 */
export const ENEMY = {
  drifter: { radius: 15, value: 100, hp: 1, speed: 70, unlock: 1, label: 'DRIFTER' },
  darter: { radius: 14, value: 150, hp: 1, speed: 640, aim: 0.75, rest: 1.6, unlock: 2, label: 'DARTER' },
  spitter: { radius: 20, value: 200, hp: 1, speed: 45, fireEvery: 3.2, charge: 0.6, orbs: 8, unlock: 3, label: 'SPITTER' },
  snipper: { radius: 15, value: 300, hp: 1, speed: 150, unlock: 4, label: 'SNIPPER' },
  bloater: { radius: 30, value: 250, hp: 2, speed: 38, unlock: 6, label: 'BLOATER' },
};

export const ORB = { radius: 8, speed: 150, life: 9 };

export const WAVE = {
  /** Enemies a wave sends: base + perWave * wave. */
  base: 6,
  perWave: 2,
  /** Seconds between spawn groups, shrinking toward min as waves climb. */
  groupGap: 2.6,
  groupGapMin: 1.1,
  /** Every enemy appears behind a warning ring for this long. */
  warn: 0.8,
  /** No enemy spawns closer than this to the player. */
  safeDistance: 210,
  /** Speed grows by this fraction each wave. */
  speedGrowth: 0.045,
  bannerSeconds: 2.2,
  bossEvery: 5,
};

export const BOSS = {
  radius: 64,
  shields: 6,
  /** Each sweep arm runs from armInner to armLength out from the lantern: the ring inside is where a loop can close. */
  armInner: 128,
  armLength: 280,
  /** Seconds the lantern is untouchable after a petal falls. */
  guard: 0.8,
  summonEvery: 6,
  armSpin: 0.7,
  spiralEvery: 0.16,
  value: 5000,
  shieldValue: 600,
};

export const PALETTE = {
  pondDeep: '#0a0b24',
  pondMid: '#141a44',
  ripple: 'rgba(120, 150, 255, 0.10)',
  pad: '#123a3a',
  padEdge: '#1d5a52',
  moon: '#e8ecff',
  thread: '#7df9ff',
  threadCore: '#ffffff',
  threadGold: '#ffd23d',
  player: '#3df5ff',
  drifter: '#ffe14d',
  darter: '#ff3dcb',
  spitter: '#ff8a3d',
  snipper: '#ff4d5a',
  bloater: '#7dff5a',
  orb: '#ff5ad2',
  boss: '#b08cff',
  bossShield: '#ffd23d',
  hudBar: 'rgba(4, 4, 18, 0.78)',
  text: '#f4f6ff',
  muted: '#aab3e0',
  gold: '#ffd23d',
  danger: '#ff5a3d',
  outline: '#05040f',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const MONO = '"Consolas", "DejaVu Sans Mono", "Menlo", monospace';

/** Where the hi score is kept between visits (this browser only). */
export const BEST_KEY = 'quillfly.best';
