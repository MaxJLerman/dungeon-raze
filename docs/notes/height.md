# The jump and height (`src/06i_height.js`)

The design is `docs/superpowers/specs/2026-12-10-jump-and-height-design.md`.
So far there is the switch, the keys, the controller button, the Jump bar on a
phone, and worlds that can hold solid blocks. Pressing Jump does nothing yet,
the player has no height, and nothing but the functions below knows of a block:
the player walks through them.

## The switch

- The jump is in the owner's own builds only. Core never turns it on: it reads
  `DEV.jump`, which `setJump(on)` in `src/dev/30_jump.js` sets, so a release
  build, where `DEV` is `null`, cannot have it.
- `jumpBuild()` is `!!(DEV && DEV.jump)`. It decides what the player is shown:
  the binds, the Controls screen and the touch layout. `jumpOn()` is
  `jumpBuild() && !NET`. It decides what the game does: the jump itself and every
  height check. Ask one of the two, never `DEV.jump`.
- A plain build opens with the jump on. `?jump=0` in the address opens it off,
  and the dev menu's Jump button (`#devJump`) turns it off and on. The setting
  is never saved.
- **The tests play today's game.** `test.mjs`, `tests/t30-nogl.mjs`,
  `tests/coop-e2e.mjs` and `spike/page-join.mjs` open the page with `jump=0`
  unless `JUMP` is set in the environment. A new script that opens a plain build
  itself must do the same. `JUMP=1` is for the jump's own scripts.
- `JUMP` holds every number, each a first guess. Gravity is `8h/air²` and the
  take-off speed `4h/air`.

## The keys and the save

- `jumpBinds(on)` (`06_game.js`) changes `DEFAULT_BINDS`, `ACTIONS`,
  `DEFAULT_PAD` and `PAD_LAYOUTS` in place. On: Jump is Space, Dodge is C, and
  Jump is Cross or A in both layouts. Off: today's tables, with no `jump` key in
  any of them, nor in `BIND` or `PAD_BIND`.
- `setJump` then calls `loadOpt`, so what a player sees after a switch is what a
  reload would give. A binding must be saved as it is made (`setBind` and
  `setPadBind` do) or a switch loses it.
- **`b` in the save is always the keys without the jump,** so a release build
  reads its own. While the jump is on, `b.dodge` is the key Dodge has without
  it (`JUMP_SAVE.dodge`), `b` has no `jump`, and `j: { dodge, jump }` holds the
  two keys with it. Every other key is shared by both. If another action has
  been put on Dodge's old key, `b.dodge` is the key Dodge has with the jump, which
  nothing else holds (`jumpOffDodge`).
- `j` is kept by a save made while the jump is off, as is the jump's controller
  button in `p`, unless another action has taken that button. A save that never
  had a jump gets neither, so a release build writes what it always did. Reset
  to defaults forgets both.
- `jumpKeys` binds the two. With no sound `j`, Dodge on Space wants C, a Dodge
  anywhere else stays, and Jump wants Space. A key another action holds stays that
  action's, and the one that wanted it takes the first free of C, X, Z and B, then
  of the default keys. No action is left without a key and no two share one.
- The older moves in `loadOpt` (the plaques release's B and Space, the pad sets
  from before the layouts) run first, unchanged. A pad set that uses Cross keeps
  it, and Jump loads unbound.

## The Jump bar

- The layout asks `jumpBuild()` and the drawing asks `jumpOn()`, so in a co-op
  room the bar goes and the other buttons do not move. The rules of its place
  are in `touch.md`.
- A finger on it sets `keys["T:jump"]` and `taps["T:jump"]`, as any button's
  does, so game code reads it with `held("jump")` and `hit("jump")`.

## Blocks (`src/03h_blocks.js`)

- **Ask, never read the list yourself.** Support, room, a clear line and the rest
  are one function each, for the player, the camera, shots and enemies alike.
- Every world has `blocks`, empty but in a world of blocks, and `floorAt(x, z)`,
  the height of its floor, 0 but there. **Never assume it is 0.** With `blocks`
  empty each function gives the answer the world gave without it.
- A block is `{ x0, x1, y0, y1, z0, z1, mv, dx, dy, dz }`, made by
  `makeBlocks([[x, y, z, w, h, d, mv?], ...])`: `x, z` its middle, `y` its
  **top**. The field, `los`, `route`, `resolve` and `ceilAt` know nothing of it.

| Function | Answer |
| --- | --- |
| `supportAt(w, x, z, y, pad)` | `{ y, b }`: the highest top at or under `y` whose footprint, `pad` (`JUMP.foot`) wider on every side, holds the point; else the floor, `b` null. Of level tops, the one the point is over or nearest to. A top under the floor is none |
| `roomAt(w, x, z, y, r, h)` | a body fits there: clear of blocks, walls and the ceiling. It does not ask what is under it |
| `standAt(w, x, z, y, r)` | something to stand on within 0.05 m of `y`, and room for the player on it |
| `blockPush(w, o, r, y, h, skip)` | moves `o.x, o.z` out of the blocks met from `y` to `y + h`, but those topped at or under `y + skip`; returns the one it was furthest into, or null. For a body that is already in a block |
| `blockWalk(w, o, dx, dz, r, y, h, skip)` | one flat part of a move and the push out of what it meets; returns the block touched, or null. **This is how a body moves** |
| `blockUnder(w, x, z, y, r)` | the lowest underside at or above `y` over the body, or `Infinity`. The ceiling is not asked |
| `blockRay(w, ax, ay, az, bx, by, bz)` | how far along the line the first block stands, 0 to 1; 1 is none. 0 from inside one |
| `sees3(w, ax, ay, az, bx, by, bz)` | `w.los` on the flat and no block between |
| `blockGap(w, x, y, z)` | metres to the nearest block, less than 0 inside one, or `Infinity` |

- **Touching is not meeting.** Heights and gaps within `BLOCK_EPS`, 1 mm, count
  as touching. So `supportAt` finds a top up to 1 mm over `y` (feet resting on it
  always find it again after rounding), a gap of just 1.8 m has room for 1.8 m,
  and a body pushed flush with a side has room there.
- **A line that only touches is not stopped**, on any face: it may start or end
  on one, run along one, or run up to 1 mm inside one. It is stopped once it is
  deeper, so `blockRay` gives the place 1 mm in. Blocks that share a face (no
  more than 1 mm apart) have no crack there for a line, nor where the edges of
  three or four meet: `blocksLine` fills what the 1 mm leaves open. Two that
  share only an edge are open along it.
- **Move a body with `blockWalk`, never by a push alone.** Pushes let a body creep
  into a gap narrower than itself a little each step, until its middle is past
  the mouth. `blockWalk` refuses that: a step that began clear of blocks ends
  clear, or goes along one axis alone (the longer first), or is not taken. Lips
  within `skip` are no obstacle to it. Keep a part under `r` long. A body that
  began without room, as when a moving block came over it, is not held to this,
  so that it can get out. It asks blocks only: call `w.resolve` after it, which
  knows nothing of blocks, so a gap between a block and a cave wall is not kept
  shut.
- **`blockPush` always ends.** Each of at most `BLOCK_PASSES` (100) passes leaves
  the block the body is furthest into, so the list's order does not matter and
  the seams of a wall made of several blocks do not catch. No pass takes the
  middle into or through another block, however thin: the pushing stops there, and
  the body may be left without room, so ask `roomAt` after it.
- How well both do, measured in Node on the host copy: 857,420 random steps of
  0.05 to 0.25 m, each from a spot with room, among 6, 14 or 24 random blocks of
  0.1 to 2 m in an 8 m square. No `blockWalk` ended without room or went through
  a block. `blockPush` alone ended without room once, 1.8 mm short. The slowest
  push took under 1 ms.
- **Moving blocks.** `mv` is `{ ax: "x" | "y" | "z", amp, per, ph }`: the block
  lies `amp * sin(TAU * (t / per + ph))` from its middle place, which is kept in
  `mv.lo` and `mv.hi`. `blocksStep(w, dt)` moves the clock `w.blockT` on and
  works each place out from it, never adding steps up, and sets `dx, dy, dz` to
  the last step's travel. **To start over call `blocksReset(w)`**, never set the
  clock yourself: it puts the clock at 0 and every block at its place for that,
  with `dx, dy, dz` 0, so nobody is carried by the jump back. `enterBlocks` does
  it, and so a respawn there. **`update` does not call
  `blocksStep` yet**, and a moving block is not drawn: it is not in the mesh.

## A world of blocks

- `blockWorld({ half, floor, ceil, list, spawn, spawnYaw, labels })` (40, 0, 30,
  none, the middle, 0, none) returns an open square world, `half` metres each way
  from the middle, with every field `genWorld` returns, and `labels`, `spawnY`
  and `blockT`. `spawn` is `{ x, z, y }`, and `y` becomes `spawnY`, 0 if not given
  whatever the floor's height. Labels are as the hall's (`zones.md`).
- The mesh (`BLOCK_LOOK`, first guesses): light tops, darker sides, a floor darker
  still in 2 m tiles. Every edge of a top has a bright rim 0.08 m wide on the top,
  and the same down the side, as a ledge over the player's head shows no top. Two
  level blocks side by side show a rim between them. Two tops must not share a
  place, nor a top lie level with the floor, or they flicker.
- `enterBlocks(w)` (`src/06j_course.js`) goes there: it ends a co-op run as
  `enterHub` does, starts the blocks' clock, and sets `G.zone` to `"course"`, the
  air (`ENV_COURSE`) and a fresh `resetRun`. What `"course"` means is in
  `zones.md`. It does not give the player the height `spawnY` yet.
- **No boss may be put there:** `bossFell` needs a gate and a chamber. An enemy
  that should not score must have no `slot` (`scorePays`).

## Known problems

- The outer edge of a world of blocks is the end of its floor, with no wall drawn.

- With a layout in use and a custom set remembered, a save made while the jump is
  off drops the jump's button from the remembered set. It comes back on Cross or
  A, or unbound if the set uses that.
- With the jump on, Dodge on B and Interact on Space with nothing else on G
  reads as the plaques release's pair at the next load, as it does without the
  jump, and Interact goes back to G.

## Tests

- `JUMP=1 SCRIPT=$PWD/tests/t54.mjs node test.mjs title`: the tables on and off,
  old saves, there and back, a save that reads right without the jump, old pad
  sets, the Controls screen and the dev button. Look at
  `shots/jump-controls-pad.png`.
- `JUMP=1 node tests/touch-all.mjs tests/t55.mjs`: the Jump bar with real
  touches on every device (`touch.md`).
- `JUMP=1 SCRIPT=$PWD/tests/t56.mjs node test.mjs smoke`: every function of the
  blocks, moving blocks, the fields of every world, the mesh, and the `"course"`
  zone in and out. Look at `shots/blocks.png` and `shots/blocks-up.png`: tops
  must stand out from sides and from the floor beyond them.
- `tests/lib/jump.mjs` is the set-up the jump's scripts share: `jstep`, whose
  body has `world(list, opts)`, `at`, `tap`, `down`, `up`, `run` and `near`.
- `node tests/t26-build.mjs` opens the release page with a save a jump build
  wrote and checks that no jump shows and that Dodge is on Space.
