[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Renga154/makefun-best-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Renga154/makefun-best-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# QUILLFLY: loop the light, catch the ink-moths

An original browser arcade game for the make.fun bounty `best-arcade-game-20261201-2000`. You are a firefly spirit over a midnight lotus pond, trailing a thread of light. Fly so the thread crosses itself: the loop it closes catches every ink-moth inside. Only your 6 px white core is a hitbox, and touching a moth or an ink orb costs a life.

- **Enemies:** Drifter (wanders), Darter (shows an aim line, then dashes), Spitter (charges, then fires a ring of 8 orbs), Snipper (cuts your thread, which resets the chain) and Bloater (takes 2 loops; the first cracks it into 3 Drifters). Every spawn and attack is telegraphed first.
- **Boss:** the Lantern Warden arrives every 5th wave, including wave 10. It has 6 shield petals, each stripped by a loop around it, and a final loop destroys it. Its sweep arms cut your thread, and it fires orb spirals and summons Drifters.
- **Scoring:** a loop pays (sum of values caught) × (number caught) × chain. A second catch within 2.4 s raises the chain, up to ×9. Grazing an orb within 30 px scores +15 × chain, and orbs inside a loop are cleared for +20 each. A loop catching 6 or more drops a Silk Spool (10 s of gold thread at 1.7× length). You get an extra life every 40,000 points, up to 5.

## Run it

The game is plain static files in `game/` (ES modules, no dependencies, no network). Browsers often block ES modules loaded over `file://`, so serving the folder is the reliable way to play:

```sh
node serve.ts            # Node 22; serves game/ on http://localhost:8080 (--port N to change)
```

You can also open `game/index.html` directly in a browser that allows module scripts from local files.

Building the submission dossier (from the make.fun starter) runs a preflight, then copies `game/` and `screenshots/` and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Input | Action |
|---|---|
| Mouse | The firefly chases the cursor (the natural way to draw loops) |
| WASD / arrow keys | Steer with the keyboard |
| Space / click | Start, or play again |
| P / Esc | Pause |
| R | Restart |
| M | Mute |
