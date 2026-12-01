# Characters: figures as the simulation sees them

## The room server holds no figure

Today the co-op host copy builds a drawn figure for every enemy (`makeEnemyFig`)
and the simulation reads two values off it: its scale and its eye colour. Stage 0
of the character pipeline takes the figure off the host. These are what the room
weighs before anything changes (`node --expose-gc tools/host-bench.mjs`), main at 43a1e24:

```
solo, small cave, at start       | enemies 47 | build 77 ms | step ms mean 0.028 p50 0.024 p99 0.101 max 1.836 | to each: 1045 B/s
two, big cave, start + 5 rooms   | enemies 188 | build 122 ms | step ms mean 0.350 p50 0.327 p99 0.585 max 2.631 | to each: 6405 B/s and 6485 B/s
10 more big-cave rooms: heapUsed +446.2 MB (44.6 a room), arrayBuffers +131.1 MB (13.1 a room), rss +604 MB
```

## The scale and the eye colour

- Each `EDEF` entry has `sc` (the figure's scale) and `eye` (`[r, g, b]`, the
  colour of the spark a hit or a death throws). The simulation reads `e.def.sc`
  and `e.def.eye`, never `e.fig`. The figure builders keep their own values and
  `tests/t45.mjs` holds the two together, in `EDEF`, `rankDefs("D")` and
  `coopTwoDefs()`.
- The derived tables are `Object.create` on the entry and `overgrow` spreads it,
  so they inherit both fields. Do not set them there.

## A figure is built when it is first read

- `fig` on a player or an enemy is an accessor, not a field. `lazyFig(o, kind,
  id)` (`06_game.js`) defines it and returns `o`: `makePlayer` and `makeEnemy`
  return `lazyFig({ ... }, "player" | "enemy", id)`, and `setClass` and the two
  `cls` handlers (`06d_coophost.js`, `coopMateCls` in `07c_coopclient.js`) call
  it again on the object they changed, with the new class id. The getter builds
  `FIGS[kind](id)` on the first read and returns the same figure after; the
  setter replaces it. It is enumerable, so `{ ...e }` reads (and so builds) it.
- `FIGS` (`let FIGS = null;` in `02_gl.js`, so it is declared before any user)
  holds the builders. `05_figures.js` sets it as its last line, `{ player:
  makePlayerFig, enemy: makeEnemyFig }`. Where that file is not loaded `FIGS`
  stays `null` and `fig` reads `null`. Only `lazyFig` reads `FIGS`, and no file
  of `01` to `04` or `06` names a `05*` function: add a figure kind by adding a
  key to `FIGS`, not by naming a builder in the simulation.
- The simulation never reads `fig` (it reads `e.def.sc` and `e.def.eye`, above).
  A class change in a handler never reads `n.fig` off the throwaway player it
  made, which would build a figure the host has no use for.
- `tests/t45.mjs` checks the lazy build (none before the first read, one after,
  the same figure kept), a class change and a null `FIGS`.
