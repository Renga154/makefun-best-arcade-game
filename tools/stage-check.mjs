// Runs every ?shot= scene in Node (no browser) and prints how each one was reached, so a seed
// can be checked quickly before taking the screenshots: node tools/stage-check.mjs [seed]
import { createRandom } from '../game/src/random.js';
import { createWorld } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';

const seed = Number.parseInt(process.argv[2] ?? '1', 10);
for (const name of ['cover', 'boss', 'gameover', 'title']) {
  const started = Date.now();
  const world = createWorld(createRandom(seed));
  const scene = stageShot(name, world);
  console.log(name, scene.screen, JSON.stringify(scene.info), `${Date.now() - started} ms`);
}
