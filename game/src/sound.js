// Small synthesized cues, no audio files: a rising chime for a loop (higher with more caught),
// a tick for a graze, a thud for a hit, a buzz for a cut thread, a fanfare for a wave or a fallen
// Warden. The audio context starts on the first click or key, as browsers require; M mutes.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    ctx = new Audio();
    return ctx;
  }

  function tone(freq, start, length, type = 'sine', volume = 0.12, slide = 0) {
    if (muted || !ctx) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + length);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  return {
    /** Call from a user gesture so the browser lets sound play. */
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    loop(caught) {
      const base = 440 + Math.min(8, caught) * 60;
      tone(base, 0, 0.18, 'triangle', 0.14);
      tone(base * 1.5, 0.07, 0.22, 'triangle', 0.12);
      if (caught >= 5) tone(base * 2, 0.14, 0.3, 'triangle', 0.1);
    },
    graze() {
      tone(1800, 0, 0.04, 'square', 0.03);
    },
    hit() {
      tone(180, 0, 0.5, 'sawtooth', 0.16, -140);
    },
    cut() {
      tone(320, 0, 0.16, 'square', 0.06, -200);
    },
    wave() {
      tone(523, 0, 0.14, 'triangle', 0.1);
      tone(784, 0.12, 0.24, 'triangle', 0.1);
    },
    big() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.3, 'triangle', 0.12));
    },
    over() {
      [392, 330, 262].forEach((f, i) => tone(f, i * 0.18, 0.35, 'sine', 0.14));
    },
  };
}
