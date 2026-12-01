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
