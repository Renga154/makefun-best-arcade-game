// Sweeps seeds for the screenshot scenes and prints a compact line per seed, so the shots can use
// a seed where the cover is a real played run to wave 7: node tools/seed-sweep.mjs [from] [to] [reach] [push]
const [from = '1', to = '20', reach, push] = process.argv.slice(2);
if (reach) globalThis.__pilotReach = reach;
if (push) globalThis.__pilotPush = push;
const { createRandom } = await import('../game/src/random.js');
const { createWorld } = await import('../game/src/world.js');
const { stageShot } = await import('../game/src/shots.js');

for (let seed = Number(from); seed <= Number(to); seed += 1) {
  const row = [`seed ${seed}`];
  for (const name of ['cover', 'boss', 'gameover']) {
    const scene = stageShot(name, createWorld(createRandom(seed)));
    const i = scene.info;
    if (name === 'cover') row.push(`cover played=${i.played} capped=${!!i.capped} lives=${i.lives} score=${i.score} n=${i.loop ? i.loop.count : '-'} chain=${i.loop ? i.loop.chain : '-'} enemies=${i.enemies}`);
    if (name === 'boss') row.push(`boss shields=${i.shields ?? '-'} lives=${i.lives}`);
    if (name === 'gameover') row.push(`over wave=${i.wave} score=${i.score} cause=${i.cause}`);
  }
  console.log(row.join(' | '));
}
