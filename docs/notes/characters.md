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

After the host copy leaves the figure files out (`^0[1-46]`, `build.mjs`) and `fig`
is `null` there, the same bench on the same machine (feat/figures-off-host, three
runs):

```
solo, small cave, at start       | enemies 47 | build 82 ms | step ms mean 0.029 p50 0.024 p99 0.109 max 2.094 | to each: 1045 B/s
two, big cave, start + 5 rooms   | enemies 188 | build 128 ms | step ms mean 0.359 p50 0.332 p99 0.651 max 2.482 | to each: 6170 B/s and 6484 B/s
10 more big-cave rooms: heapUsed +416.8 MB (41.7 a room), arrayBuffers +131.1 MB (13.1 a room), rss +555 MB
```

The other two runs gave solo p50 0.024 and 0.024 ms, two p50 0.334 and 0.346 ms, and
41.7 MB of heap a room each.

- Memory: a room is 2.9 MB of heap lighter (44.6 to 41.7 MB) and the host copy
  is 102 KiB of source smaller. Nearly all of that is the figure a room no
  longer builds; the wire is as it was.
- Step time: the same as before (p50 0.024 and 0.33 ms, against 0.024 and 0.327).

## The scale and the eye colour

- Each `EDEF` entry has `sc` (the figure's scale) and `eye` (`[r, g, b]`, the
  colour of the spark a hit or a death throws). The simulation reads `e.def.sc`
  and `e.def.eye`, never `e.fig`. The figure builders keep their own values and
  `tests/t45.mjs` holds the two together, in `EDEF`, `rankDefs("D")` and
  `coopTwoDefs()`.
- The derived tables are `Object.create` on the entry and `overgrow` spreads it,
  so they inherit both fields. Do not set them there.

## `fig` and `figFor`

- `fig` on a player or an enemy is an ordinary data property, set where the
  object literal is made: `makePlayer`, `setClass` and `makeEnemy` (`06_game.js`)
  write `fig: figFor("player", id)` or `fig: figFor("enemy", type)`. The two
  `cls` handlers (`06d_coophost.js`, `coopMateCls` in `07c_coopclient.js`)
  copy `n.fig` off the fresh `makePlayer(...)` they made.
- `figFor(kind, id)` is `FIGS ? FIGS[kind](id) : null`. `FIGS` (`let FIGS = null;`
  in `02_gl.js`, so it is declared before any user) holds the builders, `{ player:
  makePlayerFig, enemy: makeEnemyFig }`, and `05_figures.js` sets it as its last
  line. Where that file is not loaded (the co-op host copy) `FIGS` stays `null`,
  so `figFor` and every `fig` there are `null`. **Only `figFor` reads `FIGS`**, and no
  file of `01` to `04` or `06` names a `05*` function: add a figure kind by adding
  a key to `FIGS`, not by naming a builder in the simulation.
- The simulation never reads `fig` (it reads `e.def.sc` and `e.def.eye`, above).
  Only the drawing code does, and that runs only on a page.
- `tests/t45.mjs` checks that an enemy is made with its figure and built once
  and the property is plain data, a class change and a null `FIGS`.

## Why `fig` is not an accessor

A first version made `fig` a getter built on the first read (`lazyFig`, an
`Object.defineProperty` per object). It gave every enemy and player its own
hidden class and made the host step about three times slower (solo p50 0.024 to
0.073 ms, two 0.327 to 1.145 ms), on the page as well. The host builds no figure
without it, so do not try it again.

## The phone baseline

Stage 1 changes what a figure costs to draw, so the phone's frame times are taken
before it. The dev menu's frame test (`dev-menu.md`) does it: three scenes of
30 s each after 3 s to settle (the hall, the small cave and the big cave, each
cave from seed 99 with the player on the route node with the most enemies near
it), about 100 s in all.

To run it:

1. `node build.mjs && npm run dev`, on a machine on the same network as the phone.
2. Open `http://<this machine's address>:8000` on the phone (a private address,
   which `devHost` accepts), in landscape.
3. Dev menu, Frame test. Keep the screen on and the tab in front for the whole
   run: a hidden tab gets no frames and its row says so.
4. Copy the table and the pixel ratio, canvas size and build under it.

A build that holds the screen's refresh reads one refresh period (16.7 ms at
60 Hz) for every frame, so spare capacity does not show: a median at the refresh
period means "at least this fast", not "just this fast". Read the 95th
percentile and the triangles to see how near the limit it is.

Fill in (one row a scene, on the phone, before Stage 1):

| Scene | Median ms | 95th percentile ms | Triangles | Enemies | Phone | Date |
| --- | --- | --- | --- | --- | --- | --- |
| hall | | | | | | |
| cave | | | | | | |
| big | | | | | | |
