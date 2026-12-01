// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. QUILLFLY
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the run's randomness. ?shot=cover|boss|gameover|title (with &seed=N) stages that
// scene with the real rules instead of running the loop, paints it on a fixed 1280x720 canvas and
// sets window.__shotReady for the screenshot script. Shot mode touches no storage and no audio.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOSS_DOWN, EVENT_CATCH, EVENT_CUT, EVENT_EXTRA, EVENT_GRAZE, EVENT_HIT, EVENT_OVER, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the hi score then lasts this visit only.
  }
}

/** Stage a screenshot scene: no loop, no input, no storage, no sound. */
function runShot(name) {
  const world = createWorld(createRandom(seed));
  const renderer = createRenderer(canvas, { fixed: true });
  const scene = stageShot(name, world);
  window.__shotInfo = scene.info;
  renderer.draw(world.state, scene.screen, scene.best);
  requestAnimationFrame(() => {
    renderer.draw(world.state, scene.screen, scene.best);
    window.__shotReady = true;
  });
}

function runGame() {
  const world = createWorld(createRandom(seed));
  const renderer = createRenderer(canvas);
  const input = createInput(canvas, renderer.toField);
  const sound = createSound();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Wave 1. ${LIVES.start} lives. Fly in a loop around the moths.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.over();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Wave ${world.state.wave}. Caught by ${world.state.cause.toLowerCase()}.`);
  }

  function setPaused(paused) {
    screen = paused ? SCREEN_PAUSED : SCREEN_PLAY;
    announce(paused ? 'Paused.' : 'Playing.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions === 0) return;
    sound.unlock();
    if (actions & ACTION_MUTE) announce(sound.toggleMute() ? 'Sound off.' : 'Sound on.');
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) setPaused(true);
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) setPaused(false);
  }

  function react(events) {
    const s = world.state;
    if (events & EVENT_CATCH) sound.loop(s.lastLoop ? s.lastLoop.count : 1);
    if (events & EVENT_GRAZE) sound.graze();
    if (events & EVENT_CUT) sound.cut();
    if (events & (EVENT_BOSS_DOWN | EVENT_EXTRA)) sound.big();
    if (events & EVENT_WAVE) {
      sound.wave();
      announce(s.banner ? `${s.banner.text}. ${s.banner.sub}.` : `Wave ${s.wave}.`);
    }
    if (events & EVENT_HIT) {
      sound.hit();
      announce(`Caught by ${s.cause.toLowerCase()}. ${s.lives === 1 ? '1 life' : `${s.lives} lives`} left.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) world.step(STEP, null, true);
        else react(world.step(STEP, input.steering(), false));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the moths play on unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) setPaused(true);
  });

  announce('QUILLFLY. Click or press Space to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
