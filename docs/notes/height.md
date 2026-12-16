# The jump and height (`frontend/src/06i_height.js`)

The design is `docs/superpowers/specs/2026-12-10-jump-and-height-design.md`,
project 1 of two (branch `feat/jump`). It is built: the switch, the keys, the
controller button, the Jump bar on a phone and the words that name them;
worlds that can hold solid blocks; the jump itself (the player has a height,
stands on blocks and falls); the ledge grab; all that is seen and heard of them
(the camera, the shadow, the poses and the sounds); the test world with its
courses (eight, and three since for the air moves) and the dev menu's steppers for the numbers; fights that know of
height both ways, with bodies solid in height ("Fights"); enemies that keep to
a level of their own among blocks and take cover from a player out of their
reach ("Enemies on their level"); and the classes' own moves among blocks and
over gaps ("Classes' moves"). Two more projects were built on it, each with a design
of its own: the air moves ("Air moves") and the obstacle pieces ("Obstacle pieces", "The
Obstacle Yard"). A third, built of both, is under way: "The Lava Tower".

It is in every build, the published page too, since `feat/jump-live`
(2026-12-12): the owner asked for it there to test it on a phone away from
home, as nobody else plays the page yet. The feel is still to be passed.
Project 2 (co-op with height, bosses retuned for a jump, the test world as a
training room for every player, with looks, signs and times) gets a design of
its own. **Every
number here is a first guess** until the owner's tuning line comes back.

- **Height is asked only through the functions of `03h_blocks.js`,
  `06i_height.js`, the air moves' files, `06k_airmove.js`, `06l_wallrun.js`
  and `06m_rope.js`, the obstacle pieces' `06n_pieces.js` and the tower's `06o_tower.js`** (`supportAt`, `roomAt`, `blockWalk`, `sees3`, `levelOf`,
  `atkReaches`, `blowReaches`, `blowOpen`, `swingOpen`, `shotMeets`, `burstReaches` and the rest, below).
  Each answers as the flat world did when there are no blocks and the jump is off.
  - Every comparison of two heights outside those files goes through a band
    helper of `06i`, never by hand: `sameLevel(a, b)` (two levels are one, within `BLOCK_EPS`, 1 mm),
    `bandMeets(lo, hi, bot, top)` (two bands of height meet, touching counts,
    within `BLOCK_EPS`; a point is a band with `lo` equal to `hi`), `bandGap(lo, hi, bot, top)`
    (how far apart the two are, 0 where they meet), and those
    built on them or alike (`atLevel`, `bodyIn`, `bodiesMeet`, `atkReaches`,
    `riftMeets`). A caller keeps no tolerance of its own, such as 0.05 m.
    Inside them a comparison by hand is allowed, as the ledge's in `06i` and
    the wall run's `wallCovers` are, with `BLOCK_EPS` as its only tolerance, so
    a change to the band or its tolerance is made in those files alone.
  - Outside `03h`, `06i`, `06j` and `06k` to `06o`, `w.blocks` is read only as a fast path for a
    world without blocks (`w.blocks.length`), to draw the blocks (`07l`, `07n`), to
    pick those near the camera (`camEase`) or for the door a spawn names (`makeEnemy`). In a world without blocks every level
    is the floor's, 0 in every world built, so the band helpers answer there as
    the old flat checks did.

## The switch

- The switch is core: `jumpSwitch` (`06i_height.js`), false until `boot()`
  (`09_main.js`) sets it, so the co-op host copy, which never boots, has it off.
  Only `setJump(on)` (`09_main.js`, on `DF`) changes it after that, and it
  calls `jumpBinds`, `loadOpt`, `renderControls`, `classRender` and
  `TOUCH.relayout`.
- `jumpBuild()` is `jumpSwitch`. It decides what the player is shown:
  the binds, the Controls screen, the class screen's Test world button and the
  touch layout. `jumpOn()` is `jumpBuild() && !NET`. It decides what the game
  does: the jump itself and every height check. Ask one of the two, never
  `jumpSwitch`.
- Every build opens with the jump on, release included. `?jump=0` in the
  address opens it off, and in a plain build the dev menu's Jump button
  (`#devJump`) turns it off and on. The setting is never saved.
- A player reaches the test world from the class screen that Play solo opens:
  `#btnCourse` ("Test world", beside Enter the hall, shown only with the jump)
  runs `courseGo()`, which is `enterCourse()` at the middle and `play()`.
  Return to base leaves it for the hall (`zones.md`). The hall has a doorway to it and one
  to the Lava Tower (`zones.md`, "The hall's doorways"). The dev menu's course
  buttons and steppers stay in plain builds only, so the published page plays
  the first guesses.
- **The tests play today's game.** `frontend/test.mjs`, `frontend/tests/t30-nogl.mjs`,
  `frontend/tests/coop-e2e.mjs` and `spike/page-join.mjs` open the page with `jump=0`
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

## The words

- **Only while the jump works (`jumpOn()`), and always by the bound key.** How
  to play has a Jump line (`#howJump`, filled by `howtoJump()` in `09_main.js`
  each time the screen opens): Jump's and Dodge's keys for the keyboard, "the
  Jump bar" and "the Dodge button" for touch, and the buttons of both pad
  families, shown by the same `lk-*` classes as the rest, then what a jump
  clears and how a ledge is caught. The hint line at the bottom of the play
  screen (`HUD.hint`) names Jump's key after Dodge's. With the jump off, or in
  a co-op run, neither names it and How to play is today's screen, so a release
  build shows what it always did. Dodge's key is always read from `BIND`, never
  written as Space or C.
- The Controls screen and the controller picture follow `jumpBuild()` ("The
  keys and the save"; `controller.md`). The class screen names no Dodge or Jump
  key.

## The Jump bar

- The layout asks `jumpBuild()` and the drawing asks `jumpOn()`, so in a co-op
  room the bar goes and the other buttons do not move. The rules of its place
  are in `touch.md`.
- A finger on it sets `keys["T:jump"]` and `taps["T:jump"]`, as any button's
  does, so game code reads it with `held("jump")` and `hit("jump")`.

## Blocks (`frontend/src/03h_blocks.js`)

- **Ask, never read the list yourself.** Support, room, a clear line and the rest
  are one function each, for the player, the camera, shots and enemies alike.
- Every world has `blocks`, empty but in a world of blocks, and `floorAt(x, z)`,
  the height of its floor, 0 but there. **Never assume it is 0.** With `blocks`
  empty each function gives the answer the world gave without it.
- A block is `{ x0, x1, y0, y1, z0, z1, mv, dx, dy, dz, run, pad, door }`, made by
  `makeBlocks([[x, y, z, w, h, d, mv?, more?], ...])`: `x, z` its middle, `y` its
  **top**. `more` is `{ run, pad, door }`, all optional: `run` names the faces a wall
  run may use, of `"x0 x1 z0 z1"` (as `"x0 z1"`), and becomes `{ x0, x1, z0, z1 }`
  of booleans, or `null` with none; `pad` true makes its top a jump pad (`b.pad`,
  false if not given); `door` is `"real"` or `"fake"` (`b.door`, `null` if neither; "Obstacle pieces"). The field, `los`, `route`, `resolve` and `ceilAt` know
  nothing of it.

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
| `levelOf(w, lv)` | the ground at the height `lv`, for the bodies on it: `{ fieldAt, resolve, los, route }` over a field of its own, and every other field of `w` through it; `w` itself with no blocks ("Enemies on their level") |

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
  `mv.lo` and `mv.hi`. With a `kind` it moves another way ("Obstacle pieces"). Every
  one that moves keeps `b.base`, `{ x0, y0, z0 }`, its place as given. `blocksStep(w, dt)` moves the clock `w.blockT` on and
  works each place out from it, never adding steps up, and sets `dx, dy, dz` to
  the last step's travel. **To start over call `blocksReset(w)`**, never set the
  clock yourself: it puts the clock at 0 and every block at its place for that,
  with `dx, dy, dz` 0, so nobody is carried by the jump back. `enterBlocks` does
  it, and so a respawn there. `blockSpeed(w, b, ax)` is how fast one goes along an
  axis now, along `"y"` too for one that sinks. A moving block is not in the world's mesh: `drawBlocks`
  (`07l_blocks.js`) draws each from a mesh of its own, made as the still ones are
  (`blockFaces`) and moved to where its clock puts it (`rendering.md`).

## The player's height (`frontend/src/06i_height.js`)

| On the player | Holds |
| --- | --- |
| `y`, `vy` | the feet's height and the speed up |
| `air` | off the ground, **in any state**: ask this, not the state `"air"` |
| `on` | the block stood on, or null |
| `coyT` | seconds left in which a jump still works after the ground went |
| `jumpT` | seconds a pressed jump still waits |
| `topY`, `leapt` | the highest since leaving the ground, and whether a jump left it |
| `topV` | the speed they left it at, which steering may not pass |
| `ride` | the speed of the block they left, `{ x, z }`, 0 for the floor |
| `noise` | seconds a landing is still heard (`enemyUpdate`) |
| `runMem` | the run the left thumb let go of, `{ x, z, t }`, over the ground and as the water slowed it |
| `rode` | how far a block has carried them in this step, `{ x, y, z }` |
| `hang` | the ledge held, in `"hang"` and `"climb"` alone, else null ("The ledge grab") |
| `stepY`, `landT`, `landK` | for drawing alone: see "What is seen and heard" |
| `ledgeOff`, `ledgeCD` | the ledge last let go of, as `hang` was, and the seconds until that one can be caught again |
| `wall`, `wallChain`, `rope`, `ropeOff`, `ropeCD` | the air moves' own ("Air moves"): `null`, `null`, `null`, `null` and 0 out of them |
| `padFx` | for drawing alone: the pad that last threw them, `{ x, y, z, t }`, `null` once `t` (`JUMPPAD.fxT`, 0.25 s) has run out in `lookStep` ("The jump pad") |
| `slide`, `slideStuck`, `sepY` | the enemy whose head they came down on and are sliding off, and the way off it that made no headway; the feet at the last `separate` ("Fights") |

- **Anything that puts the player somewhere calls `heightClear(p, y)`**, as
  `makePlayer`, `setClass`, `resetRun` and `respawn` do, or a flight or a block
  from the old place goes with them. `setClass` gives the height of what is
  straight below them, the others the world's `spawnY`. **`setClass` in a world of blocks leaves one
  who is off the ground where they are:** they let go of a ledge, a wall or a rope (`airMoveDrop`) and the
  flight goes on as it was, as what is below may be the lava. **A rift is another exception**
  (`riftBodies`): who goes through keeps their flight, so it does not call it and
  forgets by itself what must not go with them (`p.hazAt`, "Obstacle pieces").
- **Flat moves of the player go through `bodyMove` in `playerUpdate` and through
  `blockWalk` elsewhere** (a hold's pull, `separate`), never `p.x +=`. `bodyMove`
  splits the step so that no part goes over `PART` (0.25 m) on any axis, and each
  part moves flat and then falls (`fallStep`). With no blocks and the feet on the
  floor it is the two additions it replaced.
- **Gravity runs in every state** but those of `AFLOAT` (`blink`, `grapple`,
  `execute`, `hang`, `climb`, `wall`, `rope`). A branch of
  `playerUpdate` that returns early must call `fallStep` itself, as `dead`,
  `inspect` and `held` do. `free`, `guard`, `dodge` and `dtail` become `"air"`
  when the ground goes (`TO_AIR`); any other state runs on while the player falls,
  and an attack then moves them no more. `"air"` becomes `free` on landing.
- **In the air `doAct` refuses everything**, so a press stays in `p.buf` and
  fires on landing if it is still fresh. A new action must go through `doAct` or
  ask `p.air`. Guard is not buffered, as on the ground, but held it comes up on
  landing.
- **The jump.** `jumpPress` starts `p.jumpT`: `JUMP.early` in the air, `PRESS_T`
  (0.3 s, as other presses) on the ground. `tryJump` takes it from `free`,
  `dtail`, an attack's recovery, or the air while `coyT` runs. Of a jump and
  another press both waiting, the later one counts. A hit, a hold and opening a
  plaque or the ledger forget it, and a press during a hold or a close-up is
  dropped. One made while a hit holds the world still (`G.hitstop`) is kept, by
  `frame` in `09_main.js`.
- **Speed.** A jump keeps the speed the player has, slowed by water as their walk
  is, no more than `cls.run`, plus the block's own. So does a fall off an edge, so
  a dodge cannot beat a jump. **A knock (`kx`, `kz`) is held to it too:** off the
  ground `knockHold` cuts from the knock what would take flight and knock
  together past a sprint, over the block's own speed (`ride`). On the ground a
  knock is as it always was.
  Stick held, the flight bends at `JUMP.steer` up to the take-off speed or a
  walk, whichever is more. No stick, it goes on unchanged, but for a block flown
  into, which takes speed and never gives any.
- **`vx` and `vz` mean two things.** On the ground they are the speed before the
  water slows it, in the air the real speed. `launch` is given the slowed speed
  and `land` turns it back, so that water counts once in each of a row of hops.
- **A block's rise adds to a jump, its sinking takes nothing.** A jump's height
  is always the same at least: off a block going down, the player still gets
  their 1.3 m from where they left it.
- **The same at any frame rate:** height is worked out exactly (`y += vy dt -
  g dt² / 2`), and the flat speed of a step is the mean of before and after. Add
  no plain `v += a * dt; x += v * dt` to a flight.
- **A flight off a moving block begins where the block was before the step.**
  `rideStep` has by then carried the player for the whole step (`p.rode`), so
  `bodyMove` takes that off a flight that began in this step, the way up too, and
  `tryJump` takes the block's speed from the step's beginning. What is left of a
  step after the ground went inside it goes without the block's speed. Leave any
  of it out and a jump lands up to a step of the block's travel too far.
- **A lunge stays on the ground.** In `attack` the move ends where the ground at
  the player's level does (`bodyMove`'s `edge`). A lip of `JUMP.step` is no edge.
- **Lips.** Up to `JUMP.step` is walked over, up and down, if there is room over
  it. In the air a top that close over the feet pushes the body out little by
  little, from `JUMP.foot` to its radius, so that nobody leaving an edge is
  thrown off it. A body may be in such a block for one step as it falls past.
- **A gap narrower than the body** does not swallow it: `jamOn` finds the top
  beside it, and the player walks over it and lands on it.
- **Riding.** `update` calls `blocksStep` before `playerUpdate`, which begins with
  `rideStep`: the block stood on takes the player with it, and one that came up
  past falling feet catches them. This must come before support is asked for, as
  `supportAt` ignores a top over the feet.
- **A player crushed by a moving block** is pushed out, and stays finite, but may
  overlap it for some steps and then be thrown up to 1.8 m. In the test world and
  the Yard the squeeze rule ("The test world") acts first; in any other world of blocks nothing
  does.
- **Noise.** A landing from a jump, or from `JUMP.noise` (1 m) or more, is heard
  for `NOISE_T` (0.2 s) as a sprint is, 7.5 m from behind. `landed(p, drop)` is
  the one place for it, for the landing's sound and for its crouch.
- **Left thumb.** On a touch screen `runKeep` remembers the run for `JUMP.carry`
  after the stick is let go, for `tryJump` alone, on the ground and just past an
  edge alike: without a jump the player stops as ever. The time runs in every
  state, so a plaque or a hold outlasts it.
- The hall's gates do not ask their question of a player in the air.

## The ledge grab (`frontend/src/06i_height.js`)

- **The catch** is asked in each part of a flight (`bodyMove`, `ledgeCatch`), in
  the state `"air"` alone. `ledgeAt(p, ix, iz)` wants: a face of a block touched
  (within `LEDGE.near`), the player's middle no more than `JUMP.foot` past its
  ends; the stick within 60 degrees of straight into it; a rise no faster than
  `JUMP.grabV`; the top `JUMP.step` to `JUMP.reach` over the feet; and room
  (`ledgeTop`). It is asked at the height of the moment the face was met, and at
  the top of the flight if that comes later in the part. So the widest gap and
  the highest wall (2.9 m from a stand) are the same at any frame rate.
- **`ledgeTop(p, h)` is the one question of room**, for the catch and for every
  step of the hang and the climb: something to stand on 0.5 m in from the edge
  (`LEDGE.in_`), up to `JUMP.step` over or under it, and room all the way there.
  When the answer turns to no, the player lets go.
- **A lip is no bar** up to `JUMP.step` over the edge, wherever it lies: the climb
  goes in over the highest one on its way and ends where the feet rest. As in
  walking, the body may touch a lip beside it, never with its middle
  (`ledgeRoom`). A higher step the body would meet refuses. So does a block flush
  with the face on top of the one held, as there is no edge between the two.
- `p.hang` is `{ b, nx, nz, ox, oz, t, y, up, k }`: the block, the outward normal
  of the face, the place from the block's `x0` and `z0`, seconds held, how far the
  feet are under the top, what `y` was as the climb began, and how far in over the
  top the climb has come. **It says where the player is:** `hangPlace` alone puts
  them there, `hangRide` after the blocks' step and `hangUpdate` after the stick's,
  and only where there is room. `bodyMove`, `separate` and the rifts leave a
  player with `p.hang` alone. A new way to move one must do so too.
- **Hanging.** Caught high, the body slides down at `LEDGE.sag` (5 m/s, a first
  guess) until the feet are `JUMP.reach` under the top, or rest on what is under
  them. If they can stand there, it lets go and they do.
- **Climbing** takes `JUMP.climb`: straight up, then straight in, as a slanted way
  would go through the block. The end is `land`, silent, with no speed but the
  block's.
- **Choices.** Hanging: the stick within 60 degrees of the ledge, or Jump (also one
  pressed up to `JUMP.early` before the catch), climbs; the stick away, or Dodge,
  lets go. A dodge pressed before the catch is forgotten. Climbing: there is no
  choice. Every other press waits in the buffer, as in the air, since `p.air` is
  true in both states.
- **`hangDrop(p)` ends every hang** but a climb's end: at rest but for the block's
  speed, `p.ledgeCD` at `JUMP.letGo`, and `"hang"` or `"climb"` turned to `"air"`. `hurtPlayer` calls it, through
  `airMoveDrop` ("Air moves"), for a hit that throws the player (armour does not
  help; a `dot` hit throws nobody), and so do `grabPlayer`, `rootPlayer` and
  `playerDie`. Whatever else takes the state is caught by `rideStep` at the next
  step.
- **The time after letting go is for that ledge alone** (`ledgeSame`). Blocks that
  carry on its edge, face and top level and no gap between, are the same ledge, so
  sliding along a wall of tiles does not catch at once. Any other is caught.
- **A lift that rises under hanging feet takes them on its top:** `rideStep` asks
  `standRide` in the same step in which the hang ends.
- **For dungeon makers: a gap that must need the hands is 7.5 m or more.** The late
  jump is meant to forgive, so the fastest class can cover 7.4 m on its feet with a
  press 0.1 s after the edge (6.65 m with the press on the block), the tanker 6.1 m
  (5.5 m). With the hands they reach 8.3 and 6.9 m.
- `hangState(p, state)` plays the sounds of the catch and the climb.
- With the jump switched off no ledge is caught.

## Air moves (`frontend/src/06k_airmove.js`)

The design is `docs/superpowers/specs/2026-12-14-wall-run-ropes-and-lava-tower-design.md`,
project 1, "The hook list". `06k` is in the co-op host copy.

- **`AIRMOVES`** is the list of moves a flight can be caught by, each
  `{ state, catch(p, ix, iz, dt), ride(p), step(p, dt, ix, iz), drop(p), held(p) }`.
  The moves' own files push their entries; it is empty until they do, and then
  every world plays as it did. `held(p)` says whether the player is in that move
  (has its record on the player, `p.wall` or `p.rope`).
- **Catching.** In each part of a flight `bodyMove` asks the ledge first (only with
  the stick pushed), then `airMoveCatch(p, ix, iz, dt)`, which asks each entry's
  `catch` in the list's order, in the state `"air"` alone and only with `jumpOn()`.
  It is asked in every part of a flight, with no stick too, as a rope needs none.
  `dt` means what it does to `ledgeCatch`: the time into the part at which the
  catch is judged (how much of the part was made before something stopped it).
  A catch sets the state and the move's record and returns true, and the flight's
  step ends there.
- **Who places a player in a move.** The move's own hooks alone: `ride` after the
  blocks' step (`rideStep`, where a held move counts for `p.rode` as the hang does)
  and `step` in `playerUpdate`'s `"wall"` and `"rope"` cases (`airMoveStep`).
  **A state taken by anything else ends the move in one place:** `airMoveRide` calls
  the held entry's `drop` instead of its `ride` when `p.state` is not the entry's
  `state` (a close-up, a broken guard), as `hangRide` does for the hang, so no move
  need ask it itself. Its `drop` leaves a state that has already changed as it is.
  `bodyMove`, `separate` and the rifts leave a player in a move where they are, as
  they leave `p.hang`, and the states are in `AFLOAT`, so gravity leaves them too.
  A step in which the move lets go flies the rest of it at `p.vx, p.vz`, as the
  hang's does. A move's state with no move holding it falls (`"air"`), so nobody
  is left hanging.
- **`airMoveDrop(p)` is the one way out for a hit**: `hangDrop(p)`, then the `drop`
  of the move that holds the player, if one does. `hurtPlayer` (a hit that throws),
  `grabPlayer`, `rootPlayer` and `playerDie` call it where they called `hangDrop`.
  `hangDrop` stays for the hang's own use.
- **`heightClear`** forgets every move: `p.wall`, `p.wallChain`, `p.rope` and
  `p.ropeOff` null and `p.ropeCD` 0, so leaving a world, a class change, a new run
  and a respawn end them.
- `airMoveHeld(p)` is whether any move holds the player.
- **Ropes** are on every world, `w.ropes`, `[]` in every generator but a world of
  blocks given some (`blockWorld({ ropes })`): `{ x, y, z, len }`, the top each
  hangs from and its length. Read them, as `w.blocks`, only through the moves'
  functions, but for a fast path (`.length`) or to draw them.

## The wall run (`frontend/src/06l_wallrun.js`)

The design is the spec's "The wall run". The move is `AIRMOVES`' entry with `state:
"wall"`, in the co-op host copy. **Every number of `WALLRUN` is a first guess**: `t` 1 s,
`vy` 2 m/s up at the start, `g` 6 m/s² the curve's pull, `fallV` 9 m/s the fastest fall
caught, the stick into the wall between `aimLo` (cos 70°) and `aimHi` (cos 20°), `along`
1.5 m/s the least speed along the face a catch needs, `push` 6 m/s the kick away, `stepT` 0.25 s between footsteps, `first` 1 m of face the run must have
ahead of it (the spec's metre, a call rather than a guess).

- **Why `along` 1.5** (the owner's playtest, 2026-12-14: the run "doesn't always lock on").
  It was a walk (`cls.walk`, the spec's guess). The stick forward alone, the camera behind,
  a flight's speed along the face is the run's or the walk's times the cosine of the slant,
  so with it a walk was never caught at any slant and a sprint only from 25° to 45° off
  running along the wall, a third of the stick's 20° to 70°. At 1.5 m/s every class takes
  25° to 65° walking or sprinting (the slowest, the tanker walking at 70°, makes 1.64), so
  the stick's slant is the rule, as the spec means it. The run itself still goes at a walk
  or more. Measured with t68's `go` at 10° to 80° in 5° steps, jumped 0.2 to 3.5 m short:
  the take-off's distance never mattered, only the slant.
- **Why `fallV` 9 and `push` 6** (a ruling, 2026-12-14; first 6 and 4). A chain's next
  catch must be no higher than the last start, and a kick is a whole jump (`leapV()`, 7.4
  m/s up): it is back under the height it left only after 0.7 s, falling at 7.4 m/s. With
  `fallV` 6 no kick but one in a run's last 0.15 s could ever chain. At 9 m/s the flight may
  go on to 0.775 s, and at 6 m/s away that crosses to the next face. Measured (t68's way,
  the tanker, the stick along the kick so the flight is not steered, 60 steps a second):
  kicked at once, faces **4.3 to 5.5 m apart** (face to face) chain, wall after wall, each
  start lower; kicked at the run's end (1 m under its start), from 1.3 to 5.5 m. Past 5.5 m
  the fall is faster than 9 m/s when the face is met. A body that meets the next face too
  early (too high, or rising) is not caught then, but flies on along it, the stick into
  it, and is caught once it is under the chain's start and slow enough: that is what
  opens the window below 5.1 m.

- **Only marked faces.** `b.run[face]` (`"x0"` the face at `x0`, facing -x, and so on;
  `wallFace(nx, nz)` names one). No block of the first eight courses has one; `walls` and
  `ropes` have five ("The test world").
- **The catch** (`wallCatch`, asked by the seam in each part of a flight, after the
  ledge, at `met`, the moment the face was met; not at the flight's top as the ledge
  also is). With the stick pushed and, at that moment: rising no faster than
  `JUMP.grabV` (2 m/s), as the ledge asks (the spec's rule), and falling no faster than
  `WALLRUN.fallV`; the middle within `LEDGE.near` past touching a runnable face and
  between its ends; the block covering the body (`wallCovers`: `b.y0` at or under the
  feet, `b.y1` at or over the head, within `BLOCK_EPS`), and so over the run's first
  metre ahead (`wallFirst`, "The first metre" below); the stick's push into it
  (`ledgePush`) from `aimLo` to `aimHi`, so straight in is never a run; the flight going
  along the face, the way the stick points, at `WALLRUN.along` or more past the block's
  own speed; room there (`roomAt`); and with a chain, no higher than its last start and on
  no face of it (`wallSame`). Of several faces, the one pushed at most squarely. The run
  goes the way the stick points along the face at the flight's speed that way, held
  between `cls.walk` and `cls.run`. A catch zeroes `jumpT`, `coyT` and the knock,
  forgets a dodge waiting, adds the face to the chain and sets its `y`, and sounds
  `SFX.wallCatch`.
- **`p.wall` is `{ b, nx, nz, tx, tz, o, h0, t, s }`**: the block, the face's outward
  normal, the run's way along it (unit), the place along it from the block's lower
  corner on that axis, the feet's start height less the block's top (`p.y - b.y1`, so a
  moving block carries the run), seconds run, and the flat speed along the face.
  **It says where the player is:** `wallPlace` alone puts them `p.r` out from the face, `o`
  along it, with the feet at `b.y1 + h0 + vy t - g t² / 2`, worked out from the start
  (exact at any rate), and sets `vx`, `vz`, `vy` to the run's own for whatever reads them.
- **A step** (`wallStep`): Dodge lets go (and is spent), Jump (`p.jumpT > 0`) kicks, the
  stick let go or turned from the wall (push at or under 0) lets go, and `t` at
  `WALLRUN.t` lets go, in that order, so a Jump pressed as the stick swings to the next
  wall kicks. Else `t` goes on by `dt` (never past `WALLRUN.t`) and `o` by `s` times that,
  and the place is taken if it is on the face, covered and with room; if not, the run
  lets go where it was. A step that lets go or kicks is flown whole from the last place
  (`playerUpdate`'s `"wall"` case), as the hang's is. A footstep (`SFX.wallStep`) each
  `WALLRUN.stepT` of `t`.
- **Letting go** (`wallLetGo`, the entry's `drop`, and so `airMoveDrop`'s): `SFX.wallOff`,
  then the fall keeps the speed along the face and the block's own (`p.ride`), `vy` the
  curve's at `t`, `"wall"` turned to `"air"`. **The kick** (`wallKick`): the same with
  `WALLRUN.push` away from the face added, `p.vy = leapV()`, `leapt`, `jumpT` 0, the buffer
  forgotten, `SFX.jump`; `topV` is the flat speed, so steering may keep it.
- **Riding** (`wallRide`): after the blocks' step the record places the player on the
  block as it moved; with no room there it lets go. A face moving along itself carries
  the runner with it and `o` still grows by `s` a second.
- **The chain** `p.wallChain = { y, faces }` lasts until `land`, a ledge caught
  (`ledgeCatch`), a rope caught and `padLaunch` set it to `null` (and `heightClear`). So
  wall to wall never climbs, and a wall let go of is not caught again in the air.
  `wallSame(a, b)`: the same normal, the face's plane within `BLOCK_EPS`, and spans along
  it that overlap or touch, so the chain counts a wall of tiles as one wall it has run.
  **A run does not carry across tiles**: it ends at the end of its own block's face, and
  the next tile, being the same wall, is then refused. So a runnable face must be one
  block (Known problems).
- **The first metre** (`wallFirst`, the spec's "the face covers the whole body ... along
  the run's first metre"): the face must go on `WALLRUN.first` (1 m) from where it is
  met, the way the run goes, and the block must cover the body over it from the curve's
  lowest to its highest there (at the run's speed `s`, over `min(first / s, t)`; with the
  first guesses up to 0.33 m of rise). So no run starts on a low block, a thin post or
  the last metre of a face (t68 "near the end": met 1.2 m from the end it takes, 0.8 m
  never, either way along; a post 0.5 m wide never; a top 0.1 m over the head as it is
  met never, 0.4 m over it does).
- **Ledge first.** The seam asks the ledge before the run. With the first guesses the two
  never compete at one moment: a run needs the top 1.8 m (the body) or more over the
  feet, a ledge `JUMP.reach` (1.6 m) or less. The rise limit keeps a low runnable wall a
  ledge: a jump is still rising faster than `grabV` until about 1.2 m up, where the top of
  a 2.4 m wall no longer covers the body, so it is not run however close by the jump left
  (t68 "ledge first": from 1.5, 0.6, 0.3 and 0.1 m off, always the ledge).
- **Hits.** A hit that throws ends the run through `airMoveDrop` (`hurtPlayer`), as do a
  hold, a root and death; a `dot` hit leaves it going. `separate` leaves a runner where
  they are, so an enemy body cannot push them off the face.
- **Its look**: a band of `BLOCK_LOOK.run` (a light blue), glowing `runGlow`, along the
  middle third of each runnable face's height under the rim (`blockFaces`, which takes
  `run` from the block; `07l_blocks.js` passes it for a moving one). First guesses
  (`rendering.md`). Its pose is `wallPose` ("What is seen and heard").
- Test `t68`, below.

## The rope (`frontend/src/06m_rope.js`)

The design is the spec's "The rope swing". The move is `AIRMOVES`' entry with `state:
"rope"`, after the wall run's, in the co-op host copy. **Every number of `ROPE` is a first
guess**: `reach` 0.35 m past the body's radius, `hands` 2.1 m over the feet, `pump` 6 m/s²,
`maxA` 1.3 rad off straight down (under level, so nobody goes over the top), `hop` 3 m/s up on
a Jump, `letGo` 0.4 s, `dt` 1/240 s the swing's sub-step, `top` 0.5 m the nearest the
hands are taken to the rope's top. `ROPE_SLOW` (0.3 m/s) and
`ROPE_CREAK` (0.6 rad) are first guesses too.

- **A rope** is `{ x, y, z, len }` in `w.ropes` ("Air moves"): it hangs straight down from
  its top, and only `ropeAt` and the move read the list (or a drawing: `drawRopes`, `07m_moves.js`).
- **The catch** (`ropeCatch`, asked by the seam in each part of a flight, after the ledge
  and the wall run, at `met`, with or without the stick). With the jump on, in `"air"`, at
  that moment's height: the body's middle within `p.r + ROPE.reach` of the rope's line on
  the flat and the hands (`p.y + ROPE.hands`) between its end and `ROPE.top` under its top
  (`bandMeets`; hands at the top itself would have nothing to swing on and the player would
  hang there until Jump or Dodge, so a body there falls on and takes it 0.5 m down, t69 "the
  top"), and not `p.ropeOff` while `p.ropeCD` runs (`ropeAt`, which takes the nearest of several). The
  hands take the rope on its line at that height, so the body comes in to it on the flat,
  and only where there is room there (`ropeRoom`). The flight's velocity is the hands', less
  its part along the rope. A catch zeroes `jumpT`, `coyT` and the knock, forgets a dodge
  waiting, ends the wall run's chain (`p.wallChain = null`) and sounds `SFX.ropeCatch`.
- **`p.rope` is `{ r, d, x, y, z, vx, vy, vz, t, acc, a, up }`**: the rope, the hands'
  distance from its top, their place and velocity, seconds held, the time owed to the
  sub-steps, and the last angle and whether it was growing (for the creak). **It says where
  the player is:** `ropePlace` puts the feet `ROPE.hands` straight under the hands and gives
  the player the hands' velocity. `ropeRestY(p)` is the feet's height hanging straight down,
  `r.y - d - ROPE.hands`.
- **The swing** (`ropeStep`, then `ropeSwing` for each sub-step): fixed sub-steps of
  `ROPE.dt`, `n = round((acc + dt) / ROPE.dt)` of them, and `acc` keeps what is owed (under
  half a sub-step either way), so at 30, 60 and 120 steps a second it is 8, 4 and 2 a step,
  `acc` stays 0 and the swing is the same to the last bit (t69 "rates"); at another rate it
  is never more than 1/480 s behind or ahead. In each: gravity, then **the pump**: with `fx,
  fz` the flat velocity's way (the stick's when it is under `ROPE_SLOW`), the velocity gains
  `ROPE.pump * (ix * fx + iz * fz) * h` along `fx, fz`, so the stick along the swing adds
  speed and against it takes it off. Then the hands move by the velocity, are put back at `d`
  from the top, and the velocity's part along the rope is taken out. **The limit:** past
  `ROPE.maxA` the hands are put back at it, in the same upright plane, and the velocity's
  part away from straight down is taken out. **Blocks:** a sub-step whose body has no room
  is not taken and the velocity is set to 0: the swing loses its speed into what it met. The
  room is `ropeRoom`: the body **and the arms**, from the feet up to the hands
  (`ROPE.hands`, not `JUMP.body`), clear of blocks, walls and the ceiling, and the feet not
  under the floor (`roomAt` does not ask the floor). So neither the body nor the hands go
  into a slab.
- **Letting go.** Jump (`p.jumpT > 0`, a press made on the rope) leaps off: `"air"`, the
  hands' velocity and `ROPE.hop` more up, `leapt`, `jumpT` 0, the buffer forgotten,
  `SFX.jump`. Dodge (the buffer) lets go with the hands' velocity alone, `SFX.ropeOff`, as
  does the entry's `drop`, and so a hit that throws, a hold, a root and death
  (`airMoveDrop`). Both: `topV` the flat speed, so steering may keep it, `topY` the feet,
  `p.ride` zero, `p.ropeOff` the rope and `p.ropeCD` `ROPE.letGo`, which `playerUpdate`
  counts down beside `ledgeCD`. A step that lets go is flown whole from where the player was
  (`playerUpdate`'s `"rope"` case), as the wall run's is; that step swings nothing. Nothing
  else lets go: the stick may be let go of on a rope.
- **Riding** (`ropeRide`): ropes do not move; a moving block that has come into the body
  lets go.
- **The creak** (`SFX.ropeCreak`): at a peak of the swing (the angle grew, then shrank,
  within a sub-step) past `ROPE_CREAK`, at most once a step.
- **The camera** keeps `cam.lv` at `ropeRestY(p)` while the rope is held (`camFollow`), so
  it follows the swing on the flat, and its rise only past `CAM_UP`, as a jump's
  (`world.md`).
- **Its look and pose** are `drawRopes` and `ropePose` (`07m_moves.js`, "What is seen and heard").
- Test `t69`, below.

## The jump pad (`frontend/src/06k_airmove.js`)

A pad is a block with `b.pad` (`blockWorld`'s list, the eighth element `{ pad: true }`), not
a state, so a pad that moves is a pad that moves. **The table is `JUMPPAD`, not `PAD`**:
`PAD` is the gamepad's (`08d_pad.js`), and a name is declared once.

- **`JUMPPAD.h` is 4 m** over the pad's top (a first guess, three jumps). `padLaunch(p, b,
  vx, vz)` throws the player off `b`: up at `sqrt(2 * gravity() * JUMPPAD.h)` plus the
  block's own rise (`blockSpeed(w, b, "y")`, never less: a sinking pad still gives the
  full 4 m over the place it was left), `p.leapt`, `p.topY = p.y`, `coyT` and `jumpT`
  0, `p.wallChain = null`, `toAir`. `SFX.pad()` sounds and `p.padFx` is set, for the
  ring of light to be drawn.
- **Where it is asked**: in `land(p, s)` when `s.b.pad`, after the landing is made, and
  in `fallStep`'s ground branch when the footing found is a pad that is not `p.on`
  (walking onto one; standing on one asks nothing). A pad that rises under falling
  feet lands them through `standRide`, so it throws them too. Neither is asked in
  `"dead"`, `"held"`, `"execute"` or `"inspect"`, nor with `!jumpOn()`.
- **Flat speed is what the player arrived with, uncapped, and the pad's own (`p.ride`)**:
  it goes through `launch`, with `max` infinite, so a pad keeps the momentum of a
  flight, a kick-off or a rope, and `land` having taken the block's speed off, a
  moving pad neither loses nor doubles it. Water counts once, as in a jump (a
  landing's `p.vx` is before the water, a step's `vx` after). A player in `"dodge"` or
  `"dtail"` keeps at most `p.cls.run`, as a jump does: the burst is not momentum.
- **A flight like a jump's.** The rise is worked out exactly by `fallStep`, so the top is
  `0.5 + JUMPPAD.h` within 0.02 at 30, 60 and 120 steps a second. Under a low roof the
  flight stops at it (`fallStep`'s `roof`) and the player lands on the pad again and is
  thrown again, never inside the block.
- **Its look**: the middle of the top is `BLOCK_LOOK.pad` (a bright green) and glows
  (`padGlow`), inside the same bright rim as any top, so it stands out from a plain
  one. `blockFaces` takes `pad` from the block, and `07l_blocks.js` passes it for a
  moving one. First guesses (`rendering.md`).
- Test `t67`, below. A pad as high as 0.5 m is a wall to a walker (`JUMP.step`), so a
  test walks onto one from a lower step.

## What is seen and heard

- **Draw nothing of the player's at a fixed height.** `feetY(p)` (`06_game.js`) is
  the feet's height, 0 for a co-op partner, and what the simulation makes at the
  player (a ghost, sparks, a shot, a ring) adds it once and stays where it was
  made. `bodyY(p)` (`07_render.js`) is the height the figure is drawn at, and what
  is drawn round the body each frame (auras, the field, the lamp, the see-through
  centre) adds that.
- **What lies on the ground is at the level of what is under it.** `layY(x, z)` is
  that level where the player lays something: a Meteor, a cave-in, a hole, a rift.
  Thrown at the lock, a hole or a cave-in takes `aimLay(x, z)`, the same seen from
  the lock's level if that is higher, so one thrown at a foe up on a block opens up
  there. It is kept as `lv` on a shot, bomb, mine, cave-in, hole and pending blast,
  and as `y` on a rift, and blasts, mines, holes, cave-ins and rifts judge by it whom
  they reach ("Fights", "Classes' moves"). Enemies' own things are at their maker's
  `e.lv`: their shots, which climb, and their clouds ("Fights").
- Sparks bounce on what is under the spot they start from (`fl`).
- **Steps of the feet are smoothed, landings are not.** Where the feet go at once,
  up a lip, down off one or in over one at a climb's end, `feetStep` keeps how far
  that was in `p.stepY`, and the figure makes it up at rate `LAND.ease` (18). It is
  never more than `JUMP.step`. A landing from a fall is drawn exactly where the feet
  are. `lookStep` runs both timers; no rule of the game may read them.
- **The shadow** (`drawShadow`) lies on `supportAt` straight below the player, 0.12 m
  up. It is how a landing is judged, so in the air it keeps at least 0.4 of its
  strength and two thirds of its size, least at `SHADE_FAR` (8 m) up. From about
  2.5 m up it is under the edge of the screen at the usual pitch.
- **Poses** are for block figures (`airPose`, `landPose`, `ledgePose`), over the
  class's own arms. A leg has no knee, so a bend is the hips lowered with the legs
  apart (`bendKnees`): a deep landing looks like a lunge, and the legs come out
  through a robe's skirt. `landPose` plays only in `free` and `guard`; a move begun
  on landing hides it. `LAND.t` is the crouch, 0.12 s, deepest from `LAND.deep`, 6 m.
- **On a ledge the figure is drawn off its place:** flush to the wall and let down
  to the arms' length, as `p.y` is only `JUMP.reach` under the top. `f.ledge`
  holds how far, and `ledgeEase` takes it back: to the side in 0.15 s, and up by half of
  what the body falls. **A figure let go of never rises:** it is drawn 0.5 m under
  `p.y`, and easing that back by time lifted it before it fell. The hands are within
  0.08 m of the edge in every class. A weapon in the hand points back over the
  head.
- The take-off's crouch is told by the speed up, not by `p.t`: a hit in mid-jump
  begins the state `"air"` again.
- **The air moves' poses** (`07m_moves.js`, page code: no core file calls a name in it;
  `posePlayer` calls `wallPose` and `ropePose` on `"wall"` and `"rope"`). Each takes `f.ledge`
  away, as it would otherwise hold the figure under a ledge's clamp. First guesses
  (`WALLPOSE`, `ROPEPOSE`).
  - **`wallPose(f, p)`**: rolled `WALLPOSE.lean` (0.22 rad) out from the wall about the
    feet, and the body let in to it, toward the face, until its nearest point (the torso's
    bottom corner or a foot) is `flush` (0.06 m) off; the near arm (the wall's side, from the
    run's way and the face's normal) up and over so that its hand is `hand` (0.03 m) off the
    face (the roll is `f.root.r[2]`, which `poseBase` puts back to 0 each frame, so the
    figure is upright again once the run lets go); the far arm and the legs swinging
    against each other at `stride` (2.1 rad) a
    metre of the run's own speed (`wall.t * wall.s`, as the ground's walk is
    `speed * 2.1`), the cape back. It eases in over 0.12 s of the run, as the yaw
    settles. Measured every class, both sides: the near hand 0.03 m off the face, the
    nearest of the body 0.06 to 0.12, the head 0.29 m farther out than the feet (t59).
  - **`ropePose(f, p)`**: the figure faces along the swing's plane (`ropeYaw`: the end
    nearer to where the player already faces, eased in over the first 0.35 m the hands are
    off the rope's axis), both arms straight up in that plane, in to the rope's line over the shoulders, as
    on a ledge, so that a weapon in the hand points back over the head; the legs forward
    by `ROPEPOSE.swing` (0.5) of the rope's angle and trailing back at `trail` (0.04 rad per
    m/s) along the swing; the whole body turned about the hands by `tilt` (0.22) of that
    angle, at most 0.3 rad. **The root is set from the hands' place** (`p.x`, `bodyY(p) +
    ROPE.hands`, `p.z`), whatever the class's arm and leg lengths, so that both hands are on
    the rope's line, within 0.06 m (t59), and 0 m of the hands' height.
  - Both are for block figures. **The rigged Tanker is on its fallback in both** (a ruling,
    2026-12-14, as for a ledge: `RIG_FALLBACK.tanker.wall` and `.rope`, `characters.md`), so
    the rig draws the block figure's pose and its root. **Its hands are the rig's, not
    the block figure's, and are off**: measured (`FIGS=rigged`, t59) 0.23 to 0.25 m from the
    rope's line and 0.1 m under its height, and 0.23 m from the wall, where a block figure
    is 0.04 to 0.06 and 0.03 m. The rig's shoulders are narrower than the block's (the
    arms cross over the rope by 0.2 m), and the poses are worked out from the block's
    numbers. t59 allows the rigged Tanker 0.3 m. Fixing it means working the arms out from
    the rig's own shoulders and arms (Stage 2 of the characters).
- **Ropes** (`drawRopes`, called beside `drawBlocks`): each is a column of `ROPE_LOOK.w`
  (0.07 m) boxes, about 0.5 m long, from its top to its end, drawn at the rope's own `y`
  (the simulation made it there). Free, it hangs with a sway at rest (`sway` 0.05 of its
  length at the end, bent quadratically, from the clock alone, so everyone sees the same, for
  looks alone). Held, it is the straight line from the top to the hands and **bends there**:
  what is left hangs plumb from the hands, `tail` (0.3 m) out in front of the body, so that
  it does not pass through it (the spec says "bending at the hands"). The held shape is
  eased in and out by `ROPE_LOOK.in_` (12 a second) and `out` (3), by the game's clock, and
  kept in a `WeakMap` per rope. A vertex is always at the hands' distance.
- **The pad's flash** (`drawPadFx`): while `p.padFx` lasts (`JUMPPAD.fxT`, 0.25 s, core's,
  which `PADFX` does not repeat), two rings of light
  spreading over the pad's top at `padFx.y` (0.06 m over it, the height it was thrown
  from, never a fixed one) and a soft disc, fading.
- **How to play**'s Jump line (`howtoJump`) ends with one sentence naming wall runs, ropes
  and jump pads, with the jump on; with it off the line is empty and hidden as before. A wall
  run is told as jumping at the striped wall at a slant, the stick pushed into it and along it:
  a stick pushed along it alone reads nothing into it (`ledgePush` 0), so it is never caught
  and a run lets go.
- **The camera on a wall and a rope** needs nothing new (`world.md`; on a rope `camFollow` keeps
  `cam.lv` at `ropeRestY(p)`, "The rope"). t59 runs the rule of every case (`watch`, `smooth`) through a
  run on either side and swings of 1 and 0.4 rad at 30, 60 and 120 steps a second: the camera
  goes at most 0.03 m beyond the player's own move on a wall and 0.59 m on a swing, never turns
  the view, and the player is on screen in every frame.
- **The rigged Tanker** (`characters.md`, "Clips and moves") flies on `jump_start` then
  `jump_loop` and lands on `jump_land` over locomotion for 0.2 s, its root at `bodyY`
  (`p.y` in the air and landing) plus what `ledgeEase` draws the block figure off it
  (`f.ledge.dy`). Hanging and climbing it follows the block figure (`ledgePose`) on its
  fallback, as no pack has a hang or mantle clip (a ruling, 2026-12-11).
- **The camera** is in `world.md` ("The camera among blocks"). It keeps the
  take-off's level through a hop. What `camUpdate` costs on the owner's Mac,
  headless, with 400 blocks in a wide grid: 0.03 ms on average, running or still, at
  pitch 0.3 and 0.9, 0.1 at worst. With no blocks it is 0.003. Not measured on a
  phone.
- **Sounds:** `SFX.jump`, `SFX.land(drop)`, `SFX.catchLedge`, `SFX.climb`, `SFX.pad`,
  the wall run's `SFX.wallCatch`, `SFX.wallStep` and `SFX.wallOff`, and the rope's
  `SFX.ropeCatch`, `SFX.ropeCreak` and `SFX.ropeOff` (`04_audio.js`). A step down off a lip is silent; a jump always lands with one.

## Obstacle pieces

The design is `docs/superpowers/specs/2026-12-15-obstacle-pieces-design.md`. What can be
stood on is a block whose `mv` has a `kind`. Its place comes from the clock `w.blockT`,
as every mover's does, so it is the same at any frame rate and `blocksReset` starts it
over. Any world of blocks may place one: nothing here knows of a course.

- **`mvAt(mv, t)`** is where what moves by `mv` is: `{ d, dy, v, vy, turn }`, metres along
  `mv.ax` and up from the place given, the speed of each, and how many whole ways a
  stream has made. It asks `mv` alone, so it answers for what is no block too, a sway or
  a stream (one with no `deep` does not sink).
- **A stream**, `mv: { kind: "stream", ax: "x" | "z", len, v, v1, ph, sink }`, goes `len`
  metres (signed) from the place given and starts over there. `v1` is its speed where it
  starts (`v` if not given), `v` where it ends, both over 0, and between them the speed
  falls evenly with the metres gone. `ph` is how much of its way it has behind it at
  the clock's 0. `sink` (`STREAM.sink`, 1.5 m, a first guess) is the way over which it
  comes up out of the ground, and goes down into it. Keep `len` at twice `sink` or more.
  - `makeBlocks` adds `deep` (its height and 0.05 m, so that a sunk top is never level
    with the ground), `wide`, `high`, `turn`, `over` and `heard` to it.
  - **It looks like no other block**, wall or bump, in any world (`streamFaces`, `rendering.md`): dark plates with a pale rim and broad
    pale chevrons that point the way it goes, down its front and up its back.
  - **It is heard going by** (`streamWake`, `06n_pieces.js`): `SFX.rush()`, once in each turn (`mv.heard`), as a stream higher than the body comes within `RUSH` (2 m) of it,
    about 0.3 s before it is there. A bump makes none, one sound lasts 0.6 s, and starting over clears `heard`. Not yet judged by ear.
  - **In the step it starts over it has no travel** (`dx`, `dy`, `dz` 0, `mv.over` true,
    asked with `streamOver(b)`), so it carries and pushes nobody. Whatever follows a
    block by its place rather than its travel must ask `streamOver` and let go: the hang
    (`hangRide`) and the wall run (`wallRide`) do, or it takes the player to its start.
  - **A stream going down is a wall until it is gone**, however low (`blockWall`,
    `blockSinks`): as a lip to be walked over, the last 0.35 m of it went into the feet
    of the player it shoved. So nobody steps up onto one that is going down.
  - **It sets its rider down** on the ground it goes into (`setDown`, for one who stands
    on it and one climbing in over its top). With the feet on its top to the end they were up
    to 0.05 m inside the block that is the floor there, and a jump in that step fell through.
  - **The squeeze rule** judges it by the way it goes, never by its rise or fall. A lip is no
    wall to the rule, but a stream going down is one, however low (`courseSqueezed` asks `blockWall`). One whose
    push takes a body out past its side, as into an alcove, has not squeezed it.
  - **For dungeon makers.** A player shoved is moved by the push out of blocks, so a
    stream must go less than the body's radius (0.45 m) in the longest step. That is 0.025 s
    (`frame` splits any over 0.022), so 18 m/s would do it: **under 9 m/s** is a margin, chosen so that
    it holds at the 20 steps a second the tests also ask. The squeeze rule runs only with `G.course`, so in the test world and the Yard: in a world without it a
    player pinned by a stream is left in it, as by any moving block. A stream 4.5 m high
    comes up at 21 m/s, and a jump off its top then adds that: start it where nobody can
    stand. The ground it sinks into hides only as deep as it is: a 4.5 m wall under a
    floor 1 m thick shows below it.
- **What waits to be set off** (a falling stone, a door) has `b.began`, the clock when it
  was, or `null`. Its place is still worked out from the clock, from `blockT - began`
  (`blockClock`), so it is the same at any rate. `blocksReset` sets `began` to `null`, which
  puts stones up and doors shut. `blocksWake(w, p)` (`06n_pieces.js`), in `update` just
  before `blocksStep`, is the one thing that sets one off. Ask a place at another time
  with `mvAt(b.mv, seconds since began)`, never with the clock itself.
- **A falling stone**, `mv: { kind: "fall", depth }` (`FALLER`, first guesses), is set off by a player
  who stands on it (`p.on`) or hangs from it (`p.hang.b`), and by nothing else: not by one
  beside it, over it or running along its side. It holds for `shake` (0.5 s), falls at the
  player's own gravity to `depth` (5 m) under its place, and from `gone` (4 s) after its fall
  began comes up over `up` (0.6 s). One given a `depth` of its own sinks that far and comes back at the same speed (8.3 m/s), so over
  `up * depth / FALLER.depth` (`fallAt(t, depth)`); it must be down by `gone`, which it is to 170 m. Then `began` is `null`, so one who still stands on it sets it
  off again.
  - **The player goes down with it**, on their feet or hanging, and can jump off at any
    moment: a block going down takes nothing off a jump. A course's kill height must be
    within `depth` of the stone's top, or they stand there and are carried back up.
  - **On its way back it carries or passes whoever it meets** (`stoneLifts`). It comes up at
    8.3 m/s: up to 0.21 m in the game's longest step (0.025 s) and 0.42 m at the 20 a second
    the tests also ask, more than a lip. So it does not rest on the lip's rule: one whose feet it comes past is
    put on top, in the air or on the ground, and so is one at its side with no room to be
    pushed out to (`jamOn`). Anyone else at its side is pushed out. One who rises faster,
    as a jump off it does, is left alone (`stoneLeft`): without that its top, over their feet until
    their own step is made, threw them out of its side.
  - Where it goes into ground less than `depth` down it sets its rider down there (`setDown`).
  - **The squeeze rule** judges its fall as a lift's: one that comes down on a player who has no
    way out from under it starts them over. Without `G.course` nothing does, and they
    are pushed out from under it.
  - **For dungeon makers.** A jump off one on its way up adds its 8.3 m/s, so it goes about
    5.9 m up. Leave 1.8 m free over its place. Enemies' levels leave it out, so no enemy walks on one.
- **A door**, `mv: { kind: "door" }` (`DOOR`, first guesses), is set off by a player within `near` (3 m)
  of its footprint whose body meets its heights (`blockMeets`), so one on a floor above or
  on its top does not open it, **and who could see it** (`doorSeen`). It goes down evenly over `t` (0.5 s), its height and
  0.05 m, and stays there. **A fake** is a still block with `more.door` `"fake"`: it never
  moves, and rattles each time the player comes within `rattle` (1 m), by the same rule.
  - **`doorSeen(w, b, p)`**: a line from the player's eyes (`EYE_H`, 1.6 m over the feet, so it rises with a jump) to the side of the door they are on, at the eyes' height held to the
    door's, meets no block but the door itself. It is asked to the point of the door nearest to them and to the middle of that side, and one clear line is enough. So none opens or
    rattles through a wall or round a corner, and from in front, along its wall, over a low block and in a jump it does. Two doors face to face across a room 4 m square both open for
    one who stands in the middle, and one through an open doorway opens too, within `near`. It is asked after the distance, as it is the dear part (about 5 us a step for each shut door behind a wall near the player in the maze, on the owner's Mac).
    Rock is not asked, only blocks. A fake that has rattled does not ask again until they leave its 1 m.
  - **`doorShut(b)`** is true for a fake, and for a real door not set off. `levelMake` counts a
    shut real door as a wall, as it does any still block, a fake among them. Setting one off forgets
    the levels (`levelsStale`) and the routes being walked; `blocksReset` forgets the levels
    only if a door was open, and `doorReset(w, b, p)`, which shuts one door alone, if it was. Nothing else here may call it, as making a level again costs time.
  - **During the half second** it takes, a door is open to routes at once but still solid: an
    enemy whose way goes through waits against it (`separate`). Sight and shots ask the block
    where it is, so they pass over its top as it sinks. To the player it is a wall until it
    is gone, as a sinking stream is. Once down it is under the floor and is neither wall
    nor ledge to anyone.
  - **An enemy posted behind one**: a spawn's `door` is the door's index in `w.blocks`
    (`enemies.md`). A fake's index makes one that never wakes.
  - **For dungeon makers.** A sprint from `near` gets to a door about 0.2 s before it is
    down. Once down it is still a block, as deep in the ground as it was high, so leave no room under it.
- **Seen and heard** (`07n_pieces.js`, `rendering.md`). The shake and the glow are drawing alone:
  the block holds still until it falls. `SFX.crack()`, `SFX.door()` and `SFX.rattle()` are made in
  `blocksWake` as the player sets a piece off, so never from more than 3 m away.
- **Hazards** (`w.hazards`, `06n_pieces.js`) are what only hits or pushes: no blocks, so nothing
  stands on one, is stopped by it or sees it, and enemies are left alone. `[]` in every
  generator but `blockWorld({ hazards })`. `makeHazards` copies those given and fills in,
  once, what they leave out: `dmg` 0, the kind's own (`HAZARD_FILL`) and what `mvAt` needs
  of a bare `mv`.
  - `HAZARDS[kind]` is `{ reset(h), step(h, w, p, dt) }`. `hazardsStep(dt)` runs in `update` just
    before `projUpdate`, after the player's own step; `hazardsReset(w)` is called by `blocksReset`. They
    run on `w.blockT`, so **a world with hazards must have blocks**.
  - **Every hit goes through `hazardHit(h, p, px, pz)`**: `hurtPlayer` with the hazard's own `dmg` and
    `kb`, the push away from `(px, pz)`, and then `h.cd`, `DANGER.again` (0.8 s) in which that one
    cannot hit again. `"none"` (god mode, dead, a close-up) starts no `h.cd`, **but a hit met in a dodge's safe
    time does**: a blade takes up to 0.55 s to go by a body and a dodge is safe for 0.15 s, so
    without it the blade dodged perfectly then hit (the Tanker, 25 of 37 perfect dodges at 5 m/s).
  - **The player's way is asked too.** `p.hazAt` is where they were at the end of the last
    `hazardsStep`, and what lies between it and where they are now is met. **What puts the player somewhere
    must clear it**, or every blade on the line between is met: `heightClear` does, and `riftBodies` does it itself,
    as a rift keeps their flight and so does not call `heightClear`. What moves the player with neither (the
    seal's door, the crocodile's pushes, the dev menu's scenes) is only in worlds without blocks, so without hazards.
- **A blade**, `{ kind: "blade", x, y, z, r, wide, axle: "x" | "z", mv, dmg, kb }`, is a cylinder round a level
  axle `wide` long, its middle at `x, y, z` (`y` the floor's height for one half sunk). `mv` is a sway or a
  stream, or left out for one that stands still; a stream sinks `2 * r`. A roller is one with a long axle.
  `h.at` is its middle now.
  - It meets the body when its span comes within `p.r` of the player and its circle meets the
    rectangle `p.r` each way and `JUMP.body` high (`bladeGap`, 0). It is asked along the way the two went
    against each other in the step, in parts of `BLADE_PART` (0.25 m), so none is passed through at any rate.
    In a step in which its stream starts over it is asked only where it is.
  - **The push is the way it travels**, whichever side of it the player is on; one with no speed on the flat
    pushes off its axle to their side. A guard must face where it comes from.
  - `SFX.blade()` is made once each time it comes within `BLADE.near` (4 m) of the player.
    `DANGER.hear` (20 m) is for what is heard from further off.
  - **For dungeon makers.** Half sunk with `r` 0.7 it is jumped, also from a stand. Three rollers at
    4 m/s, measured for all nine classes over 63 moments each, 60 steps a second: no sprint jump clears them
    at 2.5 to 3 m apart, but **hops on the spot, one over each, do at 2.7 m or more** (each has 0.08 s to be
    timed in), and at 2.5 and 2.6 m nothing did. A wall run from 26 degrees off the wall passes over three
    3 m apart; from 45 degrees the Tanker's run comes down on one of them unless they kick off.
  - **A blade or a roller bars nobody's way by itself.** It does no damage, pushes once and then goes on through them during
    `DANGER.again`. On a whole floor of 14 m every class passed three rollers 2.6 m apart by sprinting on (5 to 7 s), with the guard
    up (8 s) or dodging (1 to 4 s). Where a roller must not be passed, take the floor away under it, for further than a jump goes.
- **When a gun fires and a gust begins**: each time the clock passes `(n + ph) * every`
  (`hazardRounds`), so a bigger `ph` is later. Nothing comes round for a time before the clock's 0 or at it:
  with `ph` 0 the first is at `every`. The warning runs up to that moment (`hazardWarn`, 0 to 1), so
  **`ph * every` must be at least the warning**, or the first after a start over has less of one.
- **A gun**, `{ kind: "gun", shot: "arrow" | "ball", x, y, z, yaw, every, ph, lv, dmg }` (`GUN`, first guesses), fires from
  its muzzle `(x, y, z)` along `yaw`. It counts its shots (`h.shots`), so each time passed is fired once at any step.
  - **A shot is the game's own**, in `G.projs`, flown and judged by `projUpdate`: `own: "e"`, `src: null`, `dmg` 0,
    `lv` the gun's level, and three fields of its own. `hr` is its reach on the flat (0.8 m for any other shot), `kb`
    its push, and `past` is set once it is dodged. Shots of the game's enemies have none and are as they were.
  - One with `hr` is asked all along its step (`shotNear`, in parts of `SHOT_PART`, 0.1 m), so it hits alike at any rate, **and only
    from where no block stands between it and the player** (`blockRay`, from the shot to their middle, at its height held within the
    body). Its reach is wider than the body (0.45 m), so without that a ball hits a player behind a wall up to 0.4 m thick. Other shots do not ask. One met in a dodge's safe
    time goes by for good: a ball takes 0.2 s to pass a player and a dodge is safe for 0.15 s.
  - Parried it is the player's, as any shot: 30 damage, back the way it came, as there is no shooter. Through a
    rift it is the player's too, but keeps its own `dmg`, so with 0 it only adds posture. Until then enemies are let be.
  - It is seen a step late at most, and moves in the step it is fired in, as `hazardsStep` comes before `projUpdate`.
  - **For dungeon makers.** Put the muzzle flush with a block's face or out of it, never inside, or each shot stops at once; the
    barrel runs back 1.35 m (a cannon) or 0.54 m (an arrow's gun) from it. A wall of any thickness
    shelters a player from it. `lv` must be the level of the ground it fires
    over: a player standing on that is met whatever the shot's height (`shotMeets`). An arrow 1 m up is jumped. A standing
    player is moved about 0.6 m by an arrow and 1.25 m by a ball. One that meets nothing flies `GUN.life` (4 s: 72 m, 36 m).
- **Wind**, `{ kind: "wind", x0, x1, y0, y1, z0, z1, dx, dz, v, every, ph }` (`WIND`, first guesses), blows in gusts toward `(dx, dz)`,
  which must be of length 1: `blow` (1.5 s), climbing to `v` over `ramp` (0.3 s) and falling over the last. `every` must be over
  `warn + blow` (2.5 s).
  - **`windPush(w, p, t0, t1)`** is how far it moves the player between two clocks, `[x, z]` in metres: the exact area
    (`windBlown`), so it is the same at any rate. `playerUpdate` asks it for the step the clock has just made. In the air all of it, 3 m a gust,
    and on the ground `ground` (0.5) of it, 1.5 m, as the player is at that step.
  - None outside the box (their middle on the flat, any of their body in height), rooted, or in a state of `AFLOAT`: a ledge, a
    wall run, a rope. God mode does not stop it, as it is no hit.
  - **It is a way, not a speed.** `bodyMove` takes it apart from the rest (`wx`, `wz`), so it meets blocks as any move does but is in no
    take-off speed (`p.topV`, `p.vx`), pad's throw or wall run, nor held by `knockHold`. The speed kept after flying into a block has it
    taken off. Whatever else comes to read how far `bodyMove` went must take it off too.
  - It moves a player off an edge, and they fall with no speed of their own.
- **Heard**: `hazardHeard`, within `DANGER.hear` (20 m, height counted) of the muzzle or the box. `SFX.arrow()`, `SFX.cannon()`, and
  `SFX.gust(k)`, one short puff every `WIND.puff` (0.15 s) from the warning to the gust's end, so that no sound goes on in a pause. Not
  yet judged by ear.
- The pieces are tested by `t70`, `t71` and `t72`, and played in the Obstacle Yard, which `t73` tests.

## A world of blocks

- `blockWorld({ half, floor, ceil, list, spawn, spawnYaw, labels, ropes, hazards })` (40, 0,
  30, none, the middle, 0, none, none, none) returns an open square world, `half` metres each way
  from the middle, with every field `genWorld` returns, and `labels`, `spawnY`
  and `blockT`. `spawn` is `{ x, z, y }`, and `y` becomes `spawnY`, 0 if not given
  whatever the floor's height. Labels are as the hall's (`zones.md`).
- The mesh (`BLOCK_LOOK`, first guesses): light tops, darker sides, a floor darker
  still in 2 m tiles. Every edge of a top has a bright rim 0.08 m wide on the top,
  and the same down the side, as a ledge over the player's head shows no top. Two
  level blocks side by side show a rim between them. Two tops must not share a
  place, nor a top lie level with the floor, or they flicker.
- `enterBlocks(w)` (`frontend/src/06j_course.js`) goes there: it ends a co-op run as
  `enterHub` does, starts the blocks' clock, and sets `G.zone` to `"course"`, the
  air (`ENV_COURSE`) and a fresh `resetRun`. What `"course"` means is in
  `zones.md`. The player starts at the height `spawnY`.
- **No boss may be put there:** `bossFell` needs a gate and a chamber. An enemy
  that should not score must have no `slot` (`scorePays`).

## The test world (`frontend/src/03i_course.js`, `frontend/src/06j_course.js`)

- `genCourse()` makes it, a `blockWorld` with its floor at -12 and `courses`, in the
  core sources and the co-op host copy. It draws nothing at random, so it is not in
  t22. `COURSE_SIZES` holds the design's sizes; every other number is a first guess
  (`COURSE_LOOK`, and the lengths in `genCourse`).
- **Layout.** A middle platform 20 m square at 0, the spawn on it facing +z. Each
  side has two lanes, 5 m either side of its middle, and a course runs out along
  each lane from a start block 4 m long, level with the middle and against it, with
  its pad 2 m in. In order round the middle: `steps` and `gaps` north, `sprint` and
  `ledges` east, `tower` and `movers` south, `rise` west at -z and `fight` west at
  +z. The moves' courses, `walls`, `ropes` and `pads`, are in the three corners left
  free (+x +z, +x -z and -x -z): each start block is against the middle's corner by 0.5 m
  of its side, and the course runs out along x on the side away from its neighbour's
  lane. **The way in** (`wayIn` in `genCourse`): two blocks level with the middle beside
  each of their starts, one along each side of the corner, 2 m of each into the empty
  edge of the neighbouring lanes and 1 m clear of their blocks, so that the course's
  floor meets the middle along 4 m, not a strip of 0.5 m. Those two are in no box of
  their own: the part in a neighbour's box counts as that course (a fall from it starts
  that one over, at its pad close by), the part beside the corner as the middle. The
  corner leaves no more room: the lanes' boxes beside it come to 1 m of it, or to it. **The ids and their order are
  fixed:** the tests drive every course from its `way`, and the three are 9 to 11,
  after the eight, whose blocks, pads, boxes and signs did not move (t60).
- A course is `{ id, name, pad: { x, y, z, yaw }, box, kill, way, marks }`, `rise`
  has `climbs`, and `fight` has `foes` and `trap` (in the Yard, `maze` has `foes` and all five `lava`). A course's `build` may return
  its own `box` (the fight's is wider than its lane, toward +z, where nothing
  lies). `courseOf(w, id)` and `courseAt(w, x, z)` (by `box`) find
  one. A course is built in its lane's own axes (`courseLane`: `u` out from the
  middle, `v` to the right), so its blocks and a mover's axis come out straight to
  the map's. What builds it, `courseKit()`, is shared with the Obstacle Yard, and
  `courseWorld` makes the world of it (below).
- **The doorway** to the Yard stands on the middle at `(0, 0, -8)`, 8 m behind the spawn
  (`w.ways`, "The Obstacle Yard"), and the one to the Lava Tower at `(0, 0, 8)`, 8 m in front of it
  and facing it, after it ("To the Lava Tower", "The Lava Tower"). They are drawn and are no block, so the test world's blocks,
  ropes, courses and other signs are as they were (t60 "the kit", by their hashes), and each sign is last in `w.labels`. The lectern's block (the Lava Tower's ledger of climbs, below) is last in `w.blocks`, and the hash of the blocks is over those before it.
- **`way`** is the line through it, `{ x, y, z, how, b }`: `how` is how to get to the
  point from the one before (`walk`, `sprint`, `jump`, `sprintjump`, `grab` or
  `wait`), `b` the index in `w.blocks` of what it stands on. A point on a moving
  block is where it is at the clock's 0: add the block's travel since. `wait` is:
  stand at the point before until this one, where its block has taken it, is within
  2.5 m on the flat and `JUMP.step` in height, then walk to it. The moves' `how`s,
  `wallrun`, `rope` and `pad`, are got to by the moves, and their point has `via`, what
  is used on the way in order, each `{ wall }` (an index in `w.blocks`, a runnable block),
  `{ rope }` (an index in `w.ropes`) or `{ pad }` (a pad block); `go(u, v, b, how,
  via)`. The point before is where the move starts from on foot.
- **`marks`** are the sizes, `{ kind, size, a, b, x, y, z }`: `kind` what is
  measured, a key of `COURSE_SIZES` or one of `ferry`, `lift`, `across` and `tread`,
  `a` and `b` the blocks before and after (a gap is between their faces, a step,
  wall or fight block `b`'s top over `a`'s, a drop the other way), `x, y, z` the
  middle of the edge or gap. Its sign is 1.2 m over that and 1 m to a side, the
  sides taken in turn so that signs in a row do not cover each other. A size a
  moving block takes the player over (the ferry, the lift, the jump between the two
  going side to side) also has the block (`by`) and its top speed, amp times 2π
  over its period (`speed`, m/s), which its sign ends with. The tower's mark is the
  rise of its first tread. The moves' marks have the kind `wallrun`, `rope` or `pad`,
  and a sign that names the move the size is for (the spec: a size on a sign means a
  jump from the ground unless it says so); their size is a gap, or with `of: "up"`
  (the first pad's) `b`'s top over `a`'s. Each course has its name on a sign 3.2 m over its pad,
  above the signs further on as seen from there. Signs use the world's `labels` and the HUD's
  slots.
- The courses: 1 `steps`, up 0.3 to 1.2 m and down 1, 3 and 6 m, to -7; 2 `gaps`;
  3 `sprint`, each gap with 7 m to run up on; 4 `ledges`, walls one on another to
  8.8 m, then the two gaps `hands` at that height; 5 `tower`, 21 treads round a
  column, each 0.6 m over the last, eight to a turn, so the way passes 4.8 m over
  itself, and the column's top at 13.2 m; 6 `movers`, a ferry over a 10.4 m gap
  (3.1 m/s at most), a lift up 5 m (2.6 m/s), and two platforms going side to side
  together (2.6 m/s) with a 2.5 m gap between them to jump; 7 `rise`, three climbs
  of four 1 m steps, each 3.2 m long, to a landing 5 m up. The fastest class's
  walking jump up 1 m lands about 3 m on, so 3.2 m leaves every class room to land;
  8 `fight` ("The fight", below); 9 to 11, below.
- **The moves' courses** are sized for the tanker with the moves' first guesses
  (`WALLRUN`, `ROPE`, `JUMPPAD`), and measured by driving every class through them at
  60 steps a second (t60; the moves themselves are checked the same at 30, 60 and 120 in
  t66 to t69, the courses are not driven at 30 or 120). Built in a lane's axes, a block's `run` names its
  faces in them too (`u0`, `u1`, `v0`, `v1`, the face at that end, facing out), and
  `courseLane`'s `block` turns them into the map's; `c.rope(u, v, y, len)` adds a rope, and
  `c.hazard(h)` a hazard ("The Obstacle Yard").
  **Every runnable face is one block, and no two runnable blocks touch**: on a wall of
  touching runnable tiles a run ends at a tile's end and `wallSame` refuses the next.
  - 9 `walls`: a runnable wall beside a 5.5 m gap; a pit of 8.5 m between two runnable
    walls 5 m apart face to face (in the 4.3 to 5.5 m a chain crosses), a run, a kick and a
    run; then a 6 m gap to a block 2.5 m up, beside a runnable wall whose run meets its
    face, where the ledge is caught. The walls are 6 m high and the gaps' blocks at 0.
    The first wall goes on 3 m over its landing block, and the second pair's last wall
    stands 1.5 m onto its landing block, so that a run is not cut at the gap's edge:
    **every wall run's landing is 2 m or more past the near edge of its block, for every
    class** (t60 "the wall runs' landings": 2.19 m for the tanker, the least, on the first,
    2.8 m on the second; 3.52 and 3.4 m for the ranger). The tanker catches the second wall
    0.23 m under the first run's start; the ledge is 0.97 to 1.31 m over the feet as it is
    caught (`JUMP.reach` 1.6).
    **The first gap is no longer one no jump crosses** (it was 7 m, with 0.5 m of landing
    room for the tanker). At 45 degrees (the driver's, and the plan's) the run carries the
    tanker about 7.6 m past the edge it jumped from: 2.5 m of flight to the wall and a
    second at 5.1 m/s, its flat speed along the face. Its sprint jump reaches 5 m on its
    feet and 6.9 m with its hands, so a gap with 2 m of landing room after the run is one
    its jump reaches with its hands: at 5.5 m the tanker's sprint jump catches the far edge
    by the hands, and the faster classes clear it on their feet, from its very edge to 0.7 m
    past it (measured, a sprint straight off the edge). A gap that no jump reaches even by the hands leaves the
    run under 1 m of room with the first guesses; a longer run (`WALLRUN.t`) or a shallower
    way in would change that.
  - 10 `ropes`: a rope over a gap of 8.5 m (past every jump: 8.3 m with the fastest
    class's hands), three in a row 6 m apart over 20 m, then one 1.5 m from a runnable
    wall and the run along it over 21 m to a block 5 m up. The ropes hang from 8 m, 6 m
    long, so that a jump's hands (2.1 to 3.4 m up) take them; the last from 10 m, 8 m
    long. That part turns toward -z, where the corner is empty, so that the course keeps
    inside the world's 66 m. A slab across the last rope's line leaves a slot of 1.2 m
    along the wall: a flight straight off the rope meets it and the run passes it, as the
    rope's flight alone would land about as far as the run. Every landing measured is
    2 m or more from the far edge of its block.
  - 11 `pads`: a pad level with the start, a block `JUMPPAD.h - 0.5` (3.5 m) high 0.5 m
    past it; a pad level with that block's top, then a gap of 5 m to a block 3 m up;
    then a pad up to a rope (its top 12 m over that block, 4.5 m long, its end 1.1 m
    over a jump's hands from there) and a swing over 8.3 m. **The second is not the
    brief's "gap no jump clears" at one level**, as none can be with `JUMPPAD.h` 4: the
    tanker sprinting onto a pad flies 8.9 m from its edge on its feet, 7.6 m past a pad
    1.2 m long, and the fastest class jumps 7.4 m, 8.3 m with its hands. So its far side
    is 3 m up, over every jump's reach (`JUMP.h` and `JUMP.reach`, 2.9 m): a walk onto the
    pad falls short and the tanker's sprint lands 0.6 m past the edge.
    **Its heights follow `JUMPPAD.h`**: `genCourse` reads it (the first block and the second
    pad are `JUMPPAD.h - 0.5` high, and the rest stand on them), so a stepped `JUMPPAD.h`
    ("Tuning") moves them too, from the next time the test world is entered (`enterCourse`
    makes it anew); the world already entered keeps the heights it was made with. The
    first mark's size and sign say the height it was made with.
- **`hands` are gaps** (the design: "gaps of 5.5 and 6 m caught by the hands"),
  between level tops. The tanker needs its hands for both; faster classes may land
  on their feet, as the design sizes gaps for the slowest class. No course has a
  gap meant for the hands of every class: that would take 7.5 m (the ledge grab).
- **`G.course`** is `{ at, rise, trap, came }` in the test world and the Yard and `null` in every other
  (`resetRun`). `at` is the course last stood in (by its `box`, asked only on the
  ground, so a fall keeps it), `null` on the middle. `trap` is the fight's (below),
  `null` elsewhere. `came` is the doorways' ("The Obstacle Yard"). `enterCourse(id = null, world = "course")` opens a fresh test world (or, with
  `"yard"`, the Yard: `COURSE_WORLDS`) at that course's pad, or the spawn.
- **Starting over.** `courseReset()` puts the moving blocks at their clock's 0
  (`blocksReset`), the rising floor at its start, and a fresh player (`makePlayer`,
  as a respawn there always made) at the pad of `at`, or the spawn: full health,
  nothing of the last go, nothing recorded, and the course's enemies made anew
  (`courseFoes`) and its trap's clock at 0. `courseUpdate` calls it when the feet are
  under the course's `kill` (`w.midKill`, -3, on the middle), when the rising floor
  touches them, or when they are squeezed; `respawn` calls it on a death there.
- **`courseUpdate(dt)` runs after the blocks' step and before the player's**
  (`update`), and does nothing with `G.course` null. Kill and the floor are judged on
  the place the last step left, so at most a step late.
- **The squeeze rule** (`courseSqueezed`) is asked before the player's step, as that
  step's push out of a block is what threw a body aside. A moving block that is a
  wall to the body (its top over `JUMP.step` above the feet, so a lift's top or a
  lip never is) and `SQUEEZE_IN` (0.01 m) into it is followed: from the side, the
  body must have room just past the block's face, else it is squeezed. Coming down
  on a body whose middle is outside its footprint (`blockFar` over 0), as on one
  waiting for the lift at the edge of the block before it, the body must have room
  at the nearest place clear of it (straight out from its edge, `p.r` from it),
  else it is squeezed; with room, the player's own step pushes them there, less
  than `p.r`. Coming down on a body whose middle is under it, a body in the air (in
  no state of `AFLOAT`) is put just under it, with no more upward speed than the
  block's, and one on the ground, or with ground in the way, is squeezed. The rule
  itself never moves a body sideways.
- **The rising floor.** `G.course.rise` is `{ y, v, on, i }`: its top, speed, whether
  it rises, and which climb it is under (`climbs[i]`: the footprint, `land` the
  landing before, `from`, `to`, `v`). It starts 3 m under the landing before the
  climb, rises at `COURSE_SIZES.rise[i]` from the first jump made on that landing
  or the climb, stops 0.5 m under the next landing, and resets a player in its
  footprint whose feet are at or under its top. Standing on a later landing gives
  that climb's floor, at its start. It is `null` off the `rise` course. It moves
  only in `update`, so a pause stops it with everything else.
- **Drawn** by `drawBlocks` and `drawRise` (`07l_blocks.js`): a hot top over dark red
  sides, 30 m deep, `MAT.BLOCK` and outward-wound as a block, glowing.
- Leaving a course is a fall off it, which puts the player at its pad on the middle.
  The courses' ends do not lead back.
- **The fight** (`fight`, 8): a pen 24 by 10 m at 0, past a gap of 1 m from its start
  so that its foes keep to it, with a block 1.3 m high and one 2.5 m high beside it
  (the way climbs both), and a second 1.3 m block deeper in. Its `marks` have the
  kind `fight` (`COURSE_SIZES.fight`, 1.3 and 2.5). `foes` are two husks (one up on
  the 2.5 m block), a brute and a spitter, as spawns with their level `lv`, each
  posted over 15 m from the pad, out of a husk's sight from it; `courseFoes(id)`
  makes them, with no `slot` (they pay no score), when the player walks into the
  course and at its every start, and takes them away when the player walks out.
  So every other course, and the frame test's scene at the tower, has none. `trap`
  is the spot `{ x, y, z }` where a slam comes down every `COURSE_TRAP.every` (4 s),
  warned `warn` (1 s) before by the Warden's red ring, `r` 2.5 m round and `dmg` 20
  (first guesses), judged by `hurtPlayer(dmg, null, { dmg, px, pz, lv, ground:
  0.4 })`, so a jump clears it and standing in it hurts. `G.course.trap` is `{ t,
  x, z, lv }`, its clock run by `trapStep` in `courseUpdate`. Its sign says "Slam
  every 4 s"; nothing else marks the spot between slams.
- The dev menu's row under Jump opens it: "Test world" and a button for each course
  (`devCourse(id, world)`, `dev-menu.md`), and the row under that the Yard.
- **Measured** on the owner's Mac, headless, a step of the game and the camera
  (`update` and `camUpdate`) walking each course's way: 0.02 to 0.05 ms on average,
  0.2 to 0.4 ms at worst (t60's last step prints it). `blocksLine`'s crack filling did not
  show: no line there crosses 30 joined blocks. Not measured on a phone.
- A rough driver (keys only, the camera turned to the next point, a jump at an edge
  or a face) took the tanker through every course in 4 to 22 s of play, with the
  player on screen in every frame, the camera never nearer the player than 2.2 m,
  and a block within 0.3 m of it for 0.03 s at most.
- **Every class through every course.** t60 drives all nine classes through all
  eleven courses on keys alone, with no class tool (its "every class" step), each in
  3.5 to 22 s (the moves' courses 5.7 to 19 s, `ropes` the longest, as a swing is
  pumped). On `fight` the driver takes its foes and its trap away first, as keys
  alone cannot fight: it proves the blocks can be climbed by every class; the foes
  and the trap are t64's. On `rise` it reports the margin of each climb: the least time, at the
  floor's speed, between the floor and the feet over it. At 0.5, 1 and 1.6 m/s it
  is 7.35, 3.35 and 1.72 s for the tanker, the least, and up to 7.47, 3.47 and
  1.97 s for the ranger. With 2 m steps the ranger ran past them and died on the
  last climb.

## The Obstacle Yard (`frontend/src/03j_yard.js`)

- **A second world of courses**, for the obstacle pieces, in every build. `genYard()` makes it as `genCourse` makes
  the test world, and everything said there of a course, its `way`, its signs, starting over and the squeeze holds here: the same
  code runs both (`06j_course.js`). `courseUpdate` and `courseReset` never ask which of the two it is.
- **Layout** (`YARD_LOOK`, first guesses). A middle platform 12 m wide along z from -40 to 40, its top at 0. The player starts at
  z -30, facing +z, with the doorway back 8 m behind them. The courses run toward +x, each in the lane `courseLane(6, z, 1, 0)`.
  `kill` is -3 and the floor -12, so a stone, which sinks 5 m, never leaves anyone riding it.

| Id | Sign | z |
| --- | --- | --- |
| `corridor` | 1 Rushing corridor | -30 |
| `stones` | 2 Falling stones | -14 |
| `bridge` | 3 Swaying bridge | 0 |
| `maze` | 4 Door maze | 16 |
| `bob` | 5 Bobbing platforms | 32 |

  **The ids and their order are fixed.** The -x side is kept for five more (a wall with a hole, a collapsing floor,
  blinking platforms, wrecking balls, crushers).
- **No course can be skipped from the one beside it** (t73 "no way across"). The lanes are 14 to 16 m apart, so without more a jump joins them: the hands get over a gap of 8.3 m on the
  level, and further down from a bobbing platform at its top. What keeps them apart:
  - **Fences** (`YARD_FENCE`, `yardFence`), still walls 8.6 m over the middle, from the middle to the far end of their lane, down into the lava: one on each side of `stones` and one between `maze` and `bob`. The hands get to
    8.1 m from a bobbing platform on its way up, and to 7.2 from a falling stone jumped from just as it is back (it comes up at 8.3 m/s, which a jump adds to itself).
  - The maze's two outer walls, which go from its pad on past its end. The one toward the bridge is 3.5 m high, as the hands get to 3.3 m from the bridge's cannon post, 0.4 m high.
  - The bridge's butts, 3.6 m high, over any hand from a plank (2.9 m) or a post.

  **A new course, or a new thing to stand on at the side of one, is asked the same:** what is in reach from it, with the hands and the speed of what moves, and round the ends of the walls too. The test asks it of every block. Class tools are left out, as in every test of the courses.
- **`courseKit()`** (`03i_course.js`) is what both worlds are built with: `{ list, labels, ropes, hazards, courses, add, course }`.
  `add(block)` puts down a block in the map's axes, the middle say; `course(id, name, lane, len, wide, kill, build)` makes a course,
  with its first block, pad and name sign, and calls `build(c, start)`. `courseWorld(kit, look, { spawn, spawnYaw, ways })` makes
  the world. It moves the points of a `way` that lie on a moving block to where the clock's 0 puts it, so a block
  may have any `ph`.
- **In a lane's axes everything is the lane's, and is turned into the map's** (t73 "the lane's axes", for all four ways a lane can run):
  - a mover's `ax` is `"u"`, `"v"` or `"y"`, with a sway's `amp` and a stream's `len` signed along it. A fall and a door have none.
  - `c.hazard(h)` returns its index. A blade or a gun is at `u, v` (and `y`); a blade's `axle` is `"u"` or `"v"` and its `mv` as a
    block's; a gun's `yaw` is 0 along `u`, and a quarter turn is toward **-v**, as a yaw turns to the left. Wind has its box as
    `u0, u1, v0, v1` (and `y0, y1`) and its way as `du, dv`.
  - A lane may lie at a height of its own, `courseLane(ox, oz, fx, fz, oy)`: every height given in it (a block's, a rope's, a sign's, a hazard's and a gun's `lv`) has `oy` added. The points of a `way`
    and the marks are the map's. Both worlds' courses lie at 0.
- **Doorways**: `w.ways`, `[{ x, y, z, yaw, to, text }]`, on both worlds. A player on the ground, at its level and within
  `COURSE_WAY.near` (1 m) of its middle, goes to the world `to` (a name of `COURSE_WORLDS`), to its spawn, at once (`wayUnder`, in `courseUpdate`).
  Going through makes a fresh world and a fresh player, as `enterCourse` does; the one to the tower (`to: "tower"`) is not a world of `COURSE_WORLDS`: `towerGo` asks about a climb kept or goes in ("The Lava Tower"). **Having arrived, no doorway takes the
  player until they have let the move go once** (`G.course.came`, set in `courseUpdate` as they go through, kept by `courseReset`, cleared in any state
  once `moveInput()` is nothing, whether keys, a controller's stick or touch). Each doorway is straight behind its world's spawn, so without it one who
  holds Back goes to and fro every 1.3 s. Letting go while in the doorway is enough to go through. A world opened from a menu starts with it
  clear. Arriving from the tower stands the player in front of its doorway (`towerLeave`), with `came` set. Still keep a doorway metres from every spawn and pad. `yaw` is the way its
  front looks. Its sign is 3.9 m over its foot.
- **Lava**: a course with `lava: true` (from its `build`) has a pool drawn at its `kill` over its `box`, with sides of rock down to the floor. It is a drawing alone: what
  starts the player over is `kill`. Keep the box's sides off the planes of the course's outer walls, or the two flicker.
- **1 `corridor`** (`YARD_RUSH`): 5 m wide between walls 5 m high (9 m along the first stretch), over lava. Three stretches, each with 3 m of landing after it that nothing reaches.
  - *Walls and bumps*: one stream of three, a wall 4.5 m high and two bumps of 0.8 m, 24 m toward the start at 7 down to 4 m/s, a turn of 4.48 s. Four hiding
    places, at most 6 m apart: a pit 2 m deep and 3 m long, then three alcoves on sides in turn, the first 0.8 m after the pit. A wall carries whoever stands in its way to the
    start, on their feet; on the pit's side it drops them into the pit, which is 3 m long so that they are under the wall in time.
  - **The slot and the gate.** The floor ends 2.8 m before the landing and the walls come up in that gap, as one that comes up (21 m/s) throws whoever stands there:
    over a whole floor it threw a player 20 m up, past the next stretch. The block over the slot, from 6.5 m up, stops one thrown at 4.7 m. They may then land on the wall, ride it
    and jump off its top, 5.8 m up, with their hands 1.6 m over that. So the side walls are 9 m high from the start to the landing: on walls of 5 m they could stand for good.
    Do the same for any tall stream that a player can get to the start of.
  - **Every leg can be run untouched**, by the bumps too. The Tanker's openings in a turn of 4.48 s, the longest of each leg: start to pit 0.5 s, pit to first alcove 0.6, then 1.25, 0.6 and, over the
    slot to the landing, 0.45. The other classes have as much to 0.05 s, but the Healer and the Sapper from the second alcove to the third, 0.5. **The way out of the pit is the one to keep**: the climb takes 0.75 s and the next block is 1.5 s behind the last, so
    with the first alcove 1 m or more after the pit there was an opening of 0.1 s at most. A bump is best jumped 0.2 s before it comes from a stand and 0.27 s at a sprint.
  - *Blades and arrows*, 10 m: a blade in each of three lanes, out of step, and an arrow gun across each end. Stood still on, it hits within 2.3 s. Left at the right
    moment it is crossed untouched (Tanker 12 of 20 moments, Ranger 17). **It cannot be failed**: who runs on through it is over in 3 s with 3 hits at most.
  - *Nowhere to hide*, 14 m: three rollers 2.6 m apart and a wall to run along. **The floor is out for 8 m of it**, 3 m from the landing, with two rails under the rollers that hold nobody: on
    a whole floor the rollers were passed without the wall (above). Dodging alone does not pass it now.
    The wall run passes for every class, at a slant and **with a jump off the wall before it ends**. Measured from 32 moments of a turn, sprinting from the landing's middle; how many came
    through, with the jump 0.55 / 0.7 / 0.85 / 0.95 s in, and with none (the run ends by itself at 1 s):

    | Degrees off the wall | Ranger | Most classes (Fighter) | Healer | Tanker |
    | --- | --- | --- | --- | --- |
    | 20 | 32 / 32 / 32 / 15, 7 | 32 / 32 / 32 / 16, 0 | 32 / 32 / 32 / 14, 0 | 26 / 32 / 32 / 14, 0 |
    | 23 | 32 / 32 / 32 / 16, 0 | 23 / 32 / 32 / 16, 0 | 18 / 32 / 32 / 15, 0 | 14 / 22 / 32 / 16, 0 |
    | 26 | 25 / 32 / 32 / 15, 0 | 13 / 23 / 32 / 16, 0 | 12 / 18 / 25 / 16, 0 | 10 / 13 / 20 / 9, 0 |
    | 35 | 10 / 13 / 20 / 8, 0 | 1 / 9 / 10 / 2, 0 | 0 / 7 / 10 / 2, 0 | 0 / 1 / 7 / 1, 0 |
    | 45 | 0 / 1 / 7 / 2, 0 | 0 / 0 / 0 / 0, 0 | 0 / 0 / 0 / 0, 0 | 0 / 0 / 0 / 0, 0 |

    So it is forgiving at 20 to 23 degrees, where the jump may come anywhere from 0.7 to 0.85 s (for the Tanker at 23, 0.85), and hard from 30 on. **Without the jump** only some runs at 20 degrees pass:
    the Ranger 7, the Assassin and the Enforcer 6, the Mage and the Riftwalker 4 of 32, the rest none.
  - From an alcove the camera shows a wall from 9 m off and more. From the pit a bump ahead can hide it.
- **2 `stones`** (`YARD_STONES`): seven rows of three stones 2.5 m square, then an end block. Gaps of 1.5, 1.5, 2, 2, 2.5, 2 and 2.5 m, then 2.
  Each row has at least one that holds, 2.5 m at most (slantwise too) from one that holds in the row before. The first row's middle one falls, so whoever walks
  straight on learns what the course is. A falling one differs from the rest by its `mv` alone: never give it a size, a height or a colour of its own.
  Stood still on it starts the course over 1.1 s later; one who jumps on at once may cross by any of them.
- **3 `bridge`** (`YARD_SWAY`, first guesses but for the sizes the design gives): five planks 3 m square, 1 m apart, each 1.2 m to each side in 5 s, 0.35 of a turn after the one before, so two
  neighbours are up to 2.14 m out of line and in line twice a turn. They are safe, so they look as any mover does. Everything comes round again every 10 s:

  | Seconds of each 10 | What |
  | --- | --- |
  | 2 to 3.5, warned from 1 | a gust toward +z |
  | 7 to 8.5, warned from 6 | a gust toward -z |
  | 0 and 5 | the cannon at -z fires over the middle of the second plank, toward +z |
  | 4.5 and 9.5 | the cannon at +z fires over the middle of the fourth, toward -z |

  - **A gust and a ball never push the same way within 1 s of each other** (1.05 s is the least, t73), as together they take who stands in the middle off. Keep it so when a time or the planks' number changes:
    a ball is over a plank from 0.1 to 1 s after its shot. A gun's `ph` must lie between its warning and 1: over 1 it fires a whole turn early too, with a short warning.
  - From the middle a gust alone takes them 1.55 m from the plank's middle at most and a ball 1.3 m, for every class and plank, and 1.7 m is the edge of `JUMP.foot`: 0.15 m to spare. **`WIND.v` may not be raised without looking at the bridge again.**
  - A ball reaches 1.35 m to each side of a plank's middle line, so who stands at its near or far edge is missed.
  - **Each cannon has a butt over the way from it**, 3.6 m high, so that nobody gets onto it: without one its balls would fly on for 36 m, over the stones' and the maze's lanes. The posts go down into the lava, so no block of them ends over it.
  - Left at every 0.1 s of the 10, at a walk and steering for the next plank's middle, four classes get across each gap at 85 of 100 moments or more; the rest are a ball met (about 5 moments each time one is fired) or the last of a
    gust and a plank going the other way. It is likely easy for who walks and waits, and hard for who sprints: a sprint jump goes 5 m and a plank is 3.
- **4 `maze`** (`YARD_MAZE`; built by `mazeRooms`, which the Lava Tower's section 6 uses too): fifteen rooms 3.6 m square inside (4 m from middle to middle), in all 20.4 m long and 12.4 m wide, walls 3.2 m high and 0.4 m thick (the two outer ones run on from the pad past the end, 30 m, and the one by the bridge is 3.5 m high), 16 real doors and 9 fakes, over lava. From above, the pad at the bottom,
  `=` a real door, `x` a fake, `h` a husk, the rest walls:

  ```
            end
       +--=--+--x--+-----+
       |  M  x  N  x  O h|
       +--=--+--=--+--=--+
       |  J  x  K  x  L  |
       +--=--+--=--+--=--+
       |  G  =  H  =  I  |
       +--x--+--x--+--=--+
       |  D  = E h x  F  |
       +--=--+--x--+--=--+
       |  A  =  B  =  C  |
       +-----+--=--+-----+
            pad       (-z at the left)
  ```

  - **The way** is B C F I H G J M: 8 rooms and 9 doors, 7 to 8 s for who knows it. Three forks, each with a wrong turn: at B, A and D (D is C and F seen in a mirror, but its one way on lets out the husk of E); at I,
    straight on into L, whose next door lets out the husk of O; at H, straight on into K and N, where the door in the far wall is a fake. Every room but the husks' has two doors or more, and those that open stay open,
    so every wrong turn is left the way it was come into.
  - **No door of a husk's opens for who keeps to the way**, so neither has to be fought. E's opens from D, and from the far half of A through the doorway between; O's from L alone. Husks may be posted (`enemies.md`).
  - **The walls stand on whole metres of the map.** A level's field has a point each metre, so a wall 0.4 m thick between two of them is no wall to an enemy's way (`levelMake`). A door is 1.8 m wide, as a husk asks for 0.75 m each side of a point in it.
  - A wall is out of reach: from the maze's floor a jump and the hands get to 2.9 m. The bridge and the bobbing platforms are near enough to jump from, so see "No course can be skipped" above before either is changed. The front stands 7 m out, so that its door is shut as seen from the pad.
  - Both kinds of door are one mesh for each way a door faces. No sign but the name stands in it. The end is as wide as the maze, so it does not tell which door leads out.
  - **Walked out of and back into, the maze has its husks made anew and their two doors shut again** (`courseFoes`, `doorReset`), as nothing else keeps a fresh one asleep. Every other door stays as it was and the clock goes on. A door the player stands in is left open.
  - **The camera.** Walked through in a line it stays behind at 3.3 m up, looking through the doorways, and the way is easy to see, on a desktop and on a phone. **Turned with a shut door or a wall at the player's back it goes up to 5.4 m and looks over
    the walls** (to 6.5 over the outer wall by the bridge), so that the maze is seen from above with the player behind the wall in the see-through ring, or it comes in to 2.3 m, as at times in room D. **Keep the outer walls no higher than they must be:** at 3.8 m it came in at two of nine places tried, as they are at one or none. Shut doors look alike from there and the next rooms' husks stay hidden, but the doors that are open show. The walls are in the range
    of 2.2 to 3.5 m that "Known problems" names. For the owner to judge.
- **5 `bob`** (`YARD_BOB`): three platforms 5 m long, 2.5 m up and down in 6 s, each opposite to the next, 7 m apart. At its lowest
  each is level with the start and the end, 3 m over the lava, so the first is walked onto and the last walked off as the test world's lift is. The first is there 1.5 s in.
  - Measured at 60 steps a second, each jump a sprint off the very edge. From the highest to the lowest the Tanker lands 0.66 m in (0.54 m if it leaves 0.1 m sooner). From the lowest to
    the highest no class gets there. From level with the one it stands on going down, or standing still, the Tanker does not, by its hands neither.
  - **From level on the way up it does**, 1.38 m in, though the design has it clear only from high to low: a block going up adds its speed (2.6 m/s at level) to a
    jump (`tryJump`), and by the time it lands the next one is down. By the clock, with the platform lowest at 1.5 s and highest at 4.5: on its feet
    from about 2.75 to 4.75 s, and by its hands from 2.25 to 5.5. No gap or height mends this, as the lift carries it further than the drop from the top does (8.3 m against 7.6), so
    only another rule for such jumps or a much slower platform would. It is for the owner to judge.
- **Every class** gets through all five on keys alone without starting over once (t73, the driver of the test world with `world` `"yard"`): `corridor` in 19.5 to 22.8 s, `stones` in 7.9
  to 9.2 s, `bridge` in about 16.4, `maze` in 7.2 to 8.3 (its foes taken away first, as on `fight`), `bob` in about 13.7. Its `how` `"sway"` (the bridge's) stands at the point before until the next plank is within 1 m across, no gust
  blows and no ball will cross that plank as they land, then jumps. Its `how` `"bob"` stands at the point before until the top stood on is 0.6 s from its furthest over the next (4 m of the Yard's 5), then sprints and jumps.
  `"dash"` (the corridor's) rehearses each leg from every 0.05 s of the stream's turn, waits in hiding for an opening, sprints to the next place and jumps what comes low, in a lane that runs any way and at any height. Nothing of the stream touches any class on the way.
- **What it costs.** On the owner's Mac, headless: a step of the game and the camera together (the tower's figure, "What the six cost", is the game's alone) 0.04 ms on average in `stones`, `bridge` and `bob`, 0.07 in `corridor` and 0.02 in `maze`, 0.4 at worst, as in the test world, **but for the step in which a door opens in the maze**:
  its level is made again, 3 ms and 8 the first time. (t73 prints about 0.45 for `maze`, as it starts the course over for each leg, so doors open far more often than in play.)
  Draws from a pad, with all five built: 44 at `corridor` (28 from inside it), 57 at `stones`, 73 at `bridge` (47 from out on it), **84 at `maze`** (47 to 76 facing out from its rooms, 90 at most), 51 at `bob`, 63 from the middle, and up to 3 fewer from run to run, where the test world has 17 to 22. Each falling stone is one draw, as
  each mover is, a pool one (under 1000 triangles), a doorway one, **a door one** (its frame in it; two while it goes down) and each husk of the maze 9, though walls hide it. The cave draws 50 to 120. Not measured on a phone.

## The Lava Tower (`frontend/src/03k_tower.js`, `frontend/src/06o_tower.js`, `frontend/src/07o_tower.js`)

The design is `docs/superpowers/specs/2026-12-15-lava-tower-design.md`. Its first pull request is built: the world, its lava and checkpoints, the
first six sections, the climbs that are kept, with the doorway into it and the question asked on coming back, what is seen and heard, the climb on the screen, and the ledger of climbs at a lectern in the test world.

- **The world.** `genTower()` makes a `courseWorld` with no courses and two doorways (below), and `w.tower` `{ lay, lands, secs }`. A core 50 m square stands from the floor to 9 m
  over the top landing. The sections run round it, the core on their right, one to a side and 9 m up each (`TOWER`, first guesses), so four are a turn and the fifth is 36 m over the first.
  - `lands[i]`, `{ x0, x1, z0, z1, y, pad }`, a landing 6 m square at `9 * i`, 66 m from the next, its `pad` looking along the section that begins there. One more than the sections.
  - `secs[i]`, `{ id, name, v, way, marks, foes }`, goes from `lands[i]` to `lands[i + 1]`; `v` is the lava's speed under it ("How fast the lava is", below).
  - **Every block, rope and hazard of a section has `sec`**, its index; the core and the landings have none.
  - `TOWER.lay` is raised with every change that makes times no longer comparable.
- **A section** is an entry of `TOWER_SECTIONS`, `{ id, name, v, build(c, from, to) }`, built by `kit.section` with a course's tools `c` and no start block or pad. `u` runs from 0 at the edge of the landing it leaves
  to 60 at the next, heights count from the first, and `from` and `to` are the landings' blocks. Its `way` must begin on the one and end on the other, and its own blocks must join them all the way.
  `build` may return `{ foes }`, spawns in the map's places and heights: `c.L.at(u, v)` and `c.L.oy + y`. `genTower(list)` and the second argument of `enterTower` take any number of sections, for tests.
  - **Nothing of a section may be got onto from the one before but by the landing** (t78 "no way across"), as who flies past a landing takes no checkpoint, and the one after it does not count either. A section ends at the landing's inner side,
    where the next one begins within a step of it, so each new section must be kept off by one of these:
    - *height*: its first piece more than 2.9 m (a jump and the hands) over the last of the one before, at its lowest (2 to 3);
    - *a wall* at the landing's inner corner, higher than any hand gets, for plain jumps (1 to 2).

    Neither is enough for one who is thrown: a stone that comes back adds its 8.3 m/s, 12 m on the level and 7.2 m up, hands and all, and the flight can be turned on the way. So **nothing that throws may be within such a jump of what it must not reach**, at either end of a section:
    keep the stones that fall away from a landing, with rows that hold or a whole block before it. A platform on its way up adds its 2.6.
    A jump pad takes the feet to 4 m over it and the hands 1.6 m over that, whatever speed the player comes at: its height alone can be trusted, so what comes after a landing that a pad throws onto begins higher than that (4 to 5).
  - **What the search covers.** Straight jumps (`past`), chained from block to block, round the corners of walls too, and 3,000 steered flights (`steered`) from each block that has something of a later section within the farthest jump, begun anywhere feet can stand on it: five directions, one after the other, half of them drawn and half the best one yet shaken (by a lot, a little or a hair, the way of leaving drawn again one time in five: without that it stayed with the first it had, 0.1 m farther off),
    leaving at once, at the edge or up to `JUMP.late` after it, half with Jump pressed again at each landing or hold (so off a rim), some with a dodge. As many again from each **pad, runnable face and rope** of the section (`throwers`) that throws a player: a pad come onto at up to the speed of a kick, a run caught anywhere along the face as high as anyone gets to it and kicked off at any moment, a rope let go of at any place of any swing up to `ROPE.maxA`. The same on every run. The climb is live in them, so a flight ends where `towerUpdate` takes the landing. It prints how near the nearest came, by the hands or the body's side, before any touch of the landing.
    **A near miss of less than 0.5 m fails**: it is a reason to change the layout, not to trust it, as a way nobody drew may be a little longer. What it does not cover: a class's own moves, being hit or pushed in the air (hazards are away), a stick that turns more than four times.
    **One rule for every landing: 0.5 m, in height as in distance.** What is up to 0.75 m too high for a jump or a throw is flown at all the same (`SLACK`), and the miss is the two added. Until then section 2 got no flight, as section 3's first platform was 0.1 m too high for the hands, and nobody was told that it was only 0.1.
    A section gets no steered flight only when nothing later is within that, which the line says ("no flights"): the last one, and 2 for the Tanker. The nearest, over the nine classes:

    | Past landing | Nearest at 60 steps a second | At 30 | By |
    | --- | --- | --- | --- |
    | 1 | 0.61 m (Ranger), 0.79 to 1.35 the others | 0.72 (Ranger), 0.90 to 1.44 | a jump late off the last row, over the landing's rim |
    | 2 | 0.72 m (Ranger, Assassin, Enforcer), 0.73 to 0.82 the others, no flight for the Tanker | 0.67 (the same three), 0.70 to 0.79 | a jump late off the corridor's last ledge, 0.6 of it height |
    | 3 | 1.76 m (Ranger), 1.81 to 2.73 the others | 1.71 (Ranger), 2.05 to 2.86 | a jump off the last platform, over the landing's rim |
    | 4 | 0.60 m, every class | 0.60 | the last pad's throw, all of it height |
    | 5 | 1.00 m, every class | 1.00 | a jump off the bridge's last ledges, over the landing's rim |

    **A game at 30 steps a second, as on a phone, is not the same game**: a step is twice as long, so feet get over something that moves before it has gone. t78 flies past each landing at the rate that comes nearer there (30 past 2, 60 past the rest) and at both with `RATES=both` (twenty minutes). Ask a new moving thing at both.

- **1 `stones`** (`TOWER_STONES`): eleven rows of the Yard's stones (`stoneRow`, shared) and one whole block near the middle, 1.5 to 2.5 m apart, each 0.5 to 0.8 m over the last. A stone that falls ends 1 m under the lava at its lowest, so who stays on it is caught (1.4 s from
  the first one). Every class gets through on keys alone in 13 to 15.3 s at a walk between jumps (t74). No stone of the last two rows falls.
  When those at the core's side did, behind a corner wall of 1.75 m, a flight from one as it came back, turned over the landing, got to the corridor (all nine classes, 5 to 23 of 24,000 steered flights or so). From the rows as they are none does. The nearest is the Ranger's jump from the last row, late off the edge: 0.6 m short (0.58 of 12,000 flights a block), the Assassin's 0.8.
- **2 `corridor`** (`TOWER_RUSH`): the first two stretches of the Yard's corridor at their own sizes, put down by the Yard's own builders (`rushWalls`, `rushBlades`, `rushParts` in `03j_yard.js`). No part had to be left out to fit. In metres from the landing:

  | From | To | What | Height |
  | --- | --- | --- | --- |
  | 0 | 4 | floor where the walls have come to their end: who is carried back stands here, never on the landing | 0 |
  | 4 | 29.5 | walls and bumps, their four hiding places, the slot and its gate | 0 |
  | 29.5 | 32.5 | a rest | 0 |
  | 32.5 | 36 | a ledge, a wall of 2.1 m up | 2.1 |
  | 36 | 39 | a rest, a wall of 2.4 m up | 4.5 |
  | 39 | 49 | blades and arrows | 4.5 |
  | 49 | 52 | a rest | 4.5 |
  | 53.5 | 58.5 | a ledge past a gap of 1.5 m | 6.6 |
  | 60 | | the landing, past another | 9 |

  - Its side walls are 9 m high from the landing to 32.5, as whoever rides a wall asks (the Yard's), and at the inner corner a wall as high goes back 2.75 m along the landing's edge (`fence`), which leaves 3.25 m of it open, where the way off the stones comes in. Each 0.25 m of it is as much more to the nearest miss.
    Without it a plain jump from the last row's middle stone, turned over the landing, gets to the corridor (the three asked, the Ranger, the Healer and the Tanker); at 2.25 m the Ranger was 0.1 m short, late off the edge.
  - Each obstacle is in sight 1.07 s or more before it hits one who comes along the way where it first can, and an arrow's gun 0.42 s (its flash and the flight). Further in it is less, as they come nearer to where it begins: 0.4 s or more up to 25 m for the walls and bumps and up to 45 m for the blades.
    **Past that, in the last 2.7 m before each begins (t78 allows 4), it comes up out of the floor on them sooner than 0.4 s**, as in the Yard, and t78 does not judge it there, nor in the mouth of a hiding place. Who is there has seen the turns before it go by.
  - Every class in 21.5 to 27.5 s over eight moments of its walls' turn (the slowest is the Tanker; 21.9 to 26.1 at t78's four).
- **3 `bob`** (`TOWER_BOB`): five of the Yard's platforms (5 m long, `amp` 2.5, `per` 6), each opposite to the next and its middle 1.175 m higher, at 3.6 to 8.3 m. Gaps 3.5 m, four of 6.4 and 5.9.
  - **From high to low the Tanker lands 0.54 m in or more** (0.66 off the very edge), 3.8 m down. Onto the first at its lowest, 1.1 m up, the Ranger alone lands on its feet, and only just, if the jump begins at that lowest moment; up to 0.7 s before it every class asked did. Else the hands get there; every class gets onto it for 2.5 s of its 6 (t78 asks each quarter second); onto the landing from the last at its highest, 0.56.
  - **The first is never under 1.1 m over its landing**, so that it is 0.6 m too high for the hands from the corridor's last ledge, 2.4 m under that landing. At 0.6 m it was 0.1, and the nearest flight 0.16 m off (the Ranger's, late off the ledge's edge, over the landing's corner as the platform was lowest).
    It was raised without moving the last one, which would have taken section 4 within 0.4 m of the Ranger: so `rise` went from 1.3 to 1.175. Keep both when either changes.
  - The gaps before the first and after the last are what is left of 60 m: a wider gap between two has to come from them.
  - Every class in 15.9 to 22.1 s by when they come to it (60 moments, 0.1 s apart; 15.9 to 21.2 at t78's four), as it is the platforms that set the pace.
  - Nothing of it gets to section 4 past landing 3: the nearest of the steered flights is the Ranger's, 1.76 m short.
- **4 `ropes`** (`TOWER_ROPES`): pieces of the test world's courses 9 to 11 at their own sizes (t78 "the runs" measures them beside those). In metres from the landing:

  | From | To | What | Height |
  | --- | --- | --- | --- |
  | 2 | 3.5 | a jump pad, past a gap of 2 m | 0 |
  | 4 | 11 | a block, 0.5 m under the pad's throw | 3.5 |
  | 15, 21, 27 | | three ropes, 6 m long from 8 m over the blocks | |
  | 31 | 37.5 | a block past the 20 m gap | 3.5 |
  | 37.5 | 41.5 | a ledge, 2 m up | 5.5 |
  | 40.5 | 48.5 | a wall to run along, on the core's side | to 11.5 |
  | 45.5 | 51.5 | the one facing it, 5 m off | to 11.5 |
  | 50 | 58 | a block past the 8.5 m gap | 5.5 |
  | 58 | 59.5 | a jump pad, 0.5 m before the landing | 5.5 |
  | 60 | | the landing | 9 |

  - Each runnable face is one block and no two touch. **Every run's landing is 2 m or more in** (the Tanker 2.78 m, the least; the Ranger 3.39) from a start at the ledge's outer side. Off the ropes every class lands 2.2 to 5.9 m in, and the ledge's wall stops who flies on.
  - **The block past a pad goes down past it**, and a pier stands under landing 4: who sprints over the pad meets that face and drops back onto the pad. With a thin block there they flew under it into the lava.
  - The wall at landing 3's inner corner (`fence`, 7 m high, from 1.25 m back along the landing's edge to 5.5 m on) keeps the first pad and block out of reach of the last bobbing platform. It leaves 4.75 m of the edge open, where the way off the platforms comes in. **It may go back no less:** at 0.75 m the Ranger is 0.25 m short, at 0.5 m or less it gets past.
  - Nothing in it moves, so a class's time is the same at any moment: 11.3 s for the Ranger to 15.6 for the Tanker. The design guessed 25 to 45 s a section.
  - Its heights follow `JUMPPAD.h`, as the course's do: with a stepped one ("Tuning") the last pad no longer fits its landing.
- **5 `bridge`** (`TOWER_SWAY`): the Yard's bridge, put down by the Yard's own builders (`swayPlanks`, `swayWind`, `swayGuns` in `03j_yard.js`), each plank 0.3 m over the last. In metres from the landing:

  | From | To | What | Height |
  | --- | --- | --- | --- |
  | 0 | 4 | a block to climb onto | 2.7 |
  | 5 | 24 | five planks, the cannons over the second and the fourth | 3 to 4.2 |
  | 25 | 30 | a block to rest on, which no gust or ball reaches | 4.5 |
  | 31 | 42 | three planks, gusts alone | 4.8 to 5.4 |
  | 43 | 47.5 | a ledge | 5.7 |
  | 49.5 | 53 | a ledge past a gap of 2 m | 6.5 |
  | 55 | 58.5 | another past 2 m more | 7.3 |
  | 60 | | the landing, past a gap of 1.5 m | 9 |

  - **The first block is 2.7 m up for a reason**: the last pad of 4 throws a player over landing 4, 5 m from here, with the hands 2.1 m over it at most. A jump from the landing gets to 2.9. Keep it between the two, 0.5 m or more over the first.
  - The gusts and shots come at the Yard's times, so a gust and a ball are 1.05 s apart here too, and everything said of that bridge holds: from a plank's middle a gust takes a player 1.55 m at most and a ball 1.28. Both bridges have their gusts at the same times.
  - The balls end at their butts, 3.6 m over their plank, one on the core's side and one on the open side, where nothing lies beyond it, and the posts go down under the lava.
  - Each cannon's muzzle or ball is in sight 0.5 s or more before it hits.
  - Every class in 21.4 to 27.3 s over the moments of its 10 s turn asked so far (the slowest is the Tanker; 21.9 to 26.1 at t78's four).
  - The last ledge is 1.7 m under landing 5, so a jump from it takes the hands 1.2 m over that landing: the wall at that landing's inner corner (section 6's `fence`) is what keeps it off section 6.
- **6 `maze`** (`TOWER_MAZE`): the Yard's kind of maze (`mazeRooms`, shared) behind a map of its own, then ledges under a spitter. In metres from the landing:

  | From | To | What | Height |
  | --- | --- | --- | --- |
  | 0 | 3.8 | a floor as wide as the landing, to the maze's front | 0 |
  | 3.8 | 28.2 | eighteen rooms of 4 m, three across and six deep | 0.3, walls to 5 |
  | 28.2 | 35.2 | the porch, as wide as the maze | 0.3 |
  | 36.7 | 58.5 | three ledges, 1.5 m apart | 2.5, 4.65, 6.8 |
  | 48 | 53 | the spitter's ledge, against the core | 5.5 |
  | 60 | | the landing, past a gap of 1.5 m | 9 |

  The maze as it lies, the way in at the bottom, the core on the right. `o` is a door that opens, `x` one that only rattles, `h` a husk, and the way is B A D E H G J K L O R:

      +-x-+---+-o-+
      | P o Q x R |      P Q R    Q: a husk
      +-o-+-x-+-o-+
      | M x N x O |      M N O
      +-o-+-o-+-o-+
      | J o K o L |      J K L
      +-o-+-x-+-x-+
      | G o H x I |      G H I    I: a husk
      +-x-+-o-+-o-+
      | D o E x F |      D E F
      +-o-+-x-+-o-+
      | A o B o C |      A B C
      +---+-o-+---+

  - **Twelve doors by the shortest way**, with the way in and the way out, of 19 that open and 11 that do not. Three forks, at B, J and K. The wrong turns are C and F, M and P, and N: three dead ends, of which F and P have a husk's door. To the end of one and back to the fork costs the Tanker 3.5 s at a walk from B or J and 1.8 from K, and the Ranger 2.1, 2 and 1.1 at a sprint.
    The first turn is to the other side than the Yard's. Nothing tells a husk's door from the rest, in the Yard or here. Every room but a husk's leads out again with no husk's door.
  - **No husk's door opens from any room of the way** (t78 stands in nine places of each, and jumps): a door opens within 3 m of who sees it, so a new map must keep both doors out of sight of the way.
  - **The floor is 0.3 m over the landing for a reason**: an enemy keeps to its level, so the landing is no ground of a husk's. At the landing's height it would be. It is low enough to walk up (`JUMP.step`).
  - **A husk asleep behind its shut door has no level made for it** (`dozing`, `06i_height.js`), in the Yard too, as each door that opens has the levels made again. It has it at the first step it is awake, moved or hit.
  - **The walls are 4.7 m over the floor, for the doors**, and every one ends at the same height. A door going down can be stood on and jumped from. Nobody stands on one higher than a jump from the floor takes the feet (`JUMP.h`, 1.3 m), so a jump from **one** door takes the hands to `2 * JUMP.h + JUMP.reach`, 4.2 m, and the walls are 0.5 m over that.
    The sum is for one door. From a first door onto a second, also on its way down, it could by the same sum give 5.5 m, which is over the walls. It is not ruled out, only not found: searches at 30 and 60 steps a second never reached a second door, and at 24 one was reached once (the way out's) with no hold on a wall.
    At 3.4 m, out of reach of every plain jump, they were climbed: a sprint from the pad, Jump 3.7 to 4 m before the front door, Jump again as the feet touched its top, 0.75 m up, and along the walls to the porch. It is easy at 30 steps a second and rare at 60, as a step at 30 is long enough to get over the top before it has gone from under the feet.
    At 4.2 m the worst found was 0.5 m short, with 0.2 possible by that sum. The Yard's walls are 3.2, so by the same sum they can be climbed; they were left, as nothing is won there by it. Raise these with `JUMP.h` or `JUMP.reach`; a door goes its own height and 0.05 m into the floor, which is 5 m thick.
    Nothing to stand on may be put near them: the porch is 7 m long so that the first ledge, from which the hands would reach, is too far off to jump back from.
  - **The ledges are 2.175 m apart in height**, so each is climbed by the hands and two at once are out of reach. The spitter's is 0.85 m over the second and a jump from it; the landing is 3.5 m over that, so it is no way up.
  - **The spitter** hits who stands on any of the three and is in the view 1.4 s or more before it first fires at who comes out at a walk. It looks half back along the way: looking straight back it never saw who was on the third. Its ledge is small, so it cannot keep its distance: each class kills it with light attacks in under 2 s once there, and with heavy ones alone in under 4.
    It does not reach landing 5 or the maze (the walls stop its shots), and as landing 6 is taken its shots in the air go with it (`towerFoes`).
  - Every class in 17.3 to 19.6 s without foes (the slowest is the Tanker). With its foes killed by light attacks (t78 "the maze with a fight"): 18.7 to 22 s with the spitter alone, from its own ledge on the way that is right, and 28.4 to 34.8 s with both husks too, so into both dead ends and back (nine classes, twelve goes each). A shot in the jump onto its ledge knocks the Tanker or the Fighter into the lava about three goes in ten, and seldom another.
  - With them there and none fought it can be passed too, but **it does not always fit**: the guard up on the middle of each ledge until a shot has just gone by takes 35 to 51 s, and at 0.28 m/s the lava is 0 to 5 s behind at the end of it. In 108 goes (nine classes, twelve each) 32 did not get through: the lava came to them as they waited on a ledge, or they fell. So the spitter is to be fought, or passed under fire. One who waits at a ledge's near edge with no guard is knocked off it.
- **How fast the lava is** (`v`, t78 "the lava's speeds"). Two rules, and t78 holds both: each section's is faster than the one before, and none is over `17 / (k * t)`, with `t` the slowest class's time, `k` from 2 in the first to 1.6 in the last, and 17 m the way up to the next landing (`LAVA.under + TOWER.rise`). **So a later section is never raised over its bound to pass an earlier one: the earlier ones are lowered.**
  A third rule sets the last: 5 s or more to the lava at every moment, for every class, also when all three foes of the maze are killed on the way. That allows 0.28 there, and the rest go down from it by 0.02.

  | Section | `v`, m/s | At most | Slowest class's time, s | Least time to the lava, s |
  | --- | --- | --- | --- | --- |
  | 1 `stones` | 0.18 | 0.55 | 15.3 | 46.3 |
  | 2 `corridor` | 0.20 | 0.32 | 27.5 | 21.9 |
  | 3 `bob` | 0.22 | 0.41 | 22.1 | 37.9 |
  | 4 `ropes` | 0.24 | 0.61 | 15.6 | 32.7 |
  | 5 `bridge` | 0.26 | 0.37 | 27.3 | 30.6 |
  | 6 `maze` | 0.28 | 0.48 | 22, the spitter killed | 18.0, or 5.4 with both husks killed too |

  - "At most" is worked out from the slowest time of every moment asked so far; t78 asks four, and its own bounds are a little higher. The last column is t78's.
  - The least time in the maze is at the far end of the porch, 0.3 m over the landing it left, where the Tanker has been 24.3 s with both husks killed. A longer way before the first climb of a section is what brings the lava near, not a long section.
  - **The lava is gentler than the design says**: it gets to the next landing in 61 to 94 s, 2.4 to 6.2 times the slowest clean run, not 2 to 1.6. With the speeds at 0.27 to 0.37 the first two rules hold and the third does not: by the same times a slow class that kills both husks on the way is caught, and the fastest has 2.6 s left.
- **The whole climb** (t78 "a whole climb": the driver from the foot to the top in one climb, the spitter killed and the husks asleep, nobody sent back): **2:01 for the Tanker, the slowest, and 1:47 for the Ranger, the fastest.** That is with the chances of one seed (6 in the maze). With 1 to 12 the Tanker had 2:00 to 2:01 and was never hit off; but begun at the maze alone it is shot into the lava with seed 1 (t78 "the maze with a fight"; "cost" goes by seed 2), so another moment or seed can put a send-back in a climb. Eighteen such sections come to 6:02 and 5:20, against the owner's ten minutes.
  The driver knows the way and stops for nothing, so a player is slower. If ten minutes is meant for a clean climb, the twelve sections to come must be longer: 40 s each on average for the slowest class, where these six are 20.
- **What the six cost** (t78 "cost", on the owner's Mac, headless): **a step of the game 0.02 to 0.04 ms on average in every section** (budget 0.15). The camera's step is the dearer beside walls: with it 0.15 in the corridor, 0.14 in the maze (0.16 with both husks fought) and 0.07 or less in the rest, 0.11 over all.
  Draws (budget 120): 95 at most from a landing, at landing 4, and 84 at most in the middle of a section, the bridge, looking up, along and down.
  Once a husk is awake each door that opens has its level made again: the worst step of a maze with all three fought was 3.9 ms. With both asleep it was 1.
- **`G.climb`** is `{ began, lay, at, lava: { y, from, t, on }, t, secs: [{ id, t, backs }], cls, live, done, practice, split, splitT, came }` in the tower and `null` in every other world (`resetRun`). `began` is when the climb began (ms; no two of a page begin in the same ms, `towerBegan`), its name in the store,
  `lay` its layout, `at` the last landing taken, `live` whether the timer runs, and
  `t` always the sum of `secs[].t`. With it `null` `towerUpdate` does nothing.
- **`enterTower({ at, climb, practice })`**: a fresh climb; one carried on (a copy of `climb`, which must be of `G.climb`'s shape, `climbLoad` makes one of a kept one; the lava waiting and the timer stopped until the landing is left); or a practice, never kept, with `practice` or an `at` over 0.
- **Coming in with the move held.** `G.climb.came` is set by `enterTower` (fresh, carried on or begun again) if a move is asked for then (`moveAsked`, beside `moveInput`), and `playerUpdate` takes no move until it has been let go once, in any state; else who walks in by the doorway walks off the foot into the lava 0.4 to 0.7 s later. Keys, touch stick and controller alike, as it asks `moveInput`.
  The question's screen lets go of the keys and the finger, but a key still down repeats as play goes on: in the tower a repeat turns no key on (`09_main.js`). A send-back clears it, so a move held through one is a move, and no other world has it (t75 "walking in").
- **`towerUpdate(dt)`** runs right after `courseUpdate`, so after the blocks' step and before the player's, and judges by where the last step left them:
  1. the player off the landing `at` (`towerOff`, on foot or in the air), their middle more than `JUMP.foot` (0.2 m) past an edge, where it no longer holds their feet: the timer and the lava start. So they do for who stands past the edge on what is against the landing and higher, a corner wall, whose top is no place to rest (t78 "each can be lost" found it). A hop on the spot starts nothing, and stepping back stops nothing;
  2. the timer, then the lava (`lavaStep`): first what is left of its ease (`LAVA.ease`, 1.5 s) to `LAVA.under` (8 m) under the landing, up or down, then up at `v`. So it is at the same height at any rate;
  3. the section's enemies whose level it has reached are gone, and a lock on one with them;
  4. the player is sent back (`towerBack`) if it is at their feet or they are squeezed (`courseSqueezed`);
  5. else they take the next landing if they stand on it (`towerOn`), whatever part of them is over it: the feet hold 0.2 m (`JUMP.foot`) outside an edge, and who comes down there with Jump pressed again is in the air at the next step (t74 "a landing's rim"). **A landing taken by its rim is a place to rest at once**: `towerOn` and `towerOff` ask one rectangle (`towerOver`), or the lava would start again under who came down there and walked in (t74 "a rim is a rest"). Only the next counts. The lava eases to its place and waits; the timer runs on.

  6. a doorway they stand in (`wayUnder`, as in the test world) takes them to the test world (`towerLeave`).

  The lava is asked before the checkpoint, so one it has reached is none. A dead player is not caught; the lava and the timer go on until `respawn`, which calls `towerBack`.
- **Sent back**: one `backs` more for the section, the world from its start with a fresh player on the pad (`blocksBegin`, which `courseReset` shares), the section's enemies made anew (`foesMake`), the lava at its place at once. `live` stays as it was.
- **The top**: taking the last landing sets `done` and stops the timer, and the lava does not rise again. A fall from it ends back on it and counts nothing.
- Enemies are those of the section begun at `at` alone, with no `slot`, as a course's are. They go as the next landing is taken.
- **The doorways.** The test world has one to the tower, at `(0, 0, 8)` facing the spawn, "To the Lava Tower", second in `w.ways` after the Yard's (its sign is last in `w.labels`, so t60's and t73's hashes of the lists hold). The tower has two to the test world ("To the test world"), on the foot and the top landing, `TOWER.door` (2.1 m) to the left of the way
  and looking into the landing: the player's way is down the middle, and the pad is out of the doorway's 1 m reach, so neither takes anyone who has not walked to it. Both work with the key of `wayUnder` and take a player who is not in the air. A tower doorway has no `came`: nobody arrives in one.
  `wayGo(way)` (the hall's doorways use it too) hands `way.to === "tower"` to `towerGo(way)`; a co-op page (`NET`) or any state but play does nothing there.
- **Leaving.** `towerLeave()`: the test world (`enterCourse`) with the player `COURSE_WAY.near + 2.5` m in front of the tower's doorway, looking away from it, and `G.course.came` set, so the doorway is quiet until the move is let go. The climb is kept as the world goes (below). **A tower entered from the hall** (`G.climb.hall`, set by `enterTower` from the zone it was called in and not kept with the climb) is left for the hall, in front of its doorway there, and the button keeps "Return to base"; the tower's own doorways lead to the test world either way, as their signs say. Otherwise `toBase` calls `towerLeave` when `G.climb` is set, and the pause and death screens' "Return to base" reads
  "Leave the tower" then (`show()` sets the text). Exit to main menu leaves by `enterHub`, which keeps it too.

### What is seen and heard, and no class abilities

- **The lava** (`07o_tower.js`, `TOWER_LOOK`, first guesses; how it is made is in `rendering.md`, "Lava and doorways") is one sheet at `lava.y`, so what is seen and what catches are the same height within the 0.02 m it is lifted.
- **Only what is near** is drawn, fires or is heard: `towerNear(q)` is whether `q.sec` is none or within 1 of `G.climb.at`, and always true with no climb. `drawBlocks`, `drawRopes`, `drawPieces` and `hazardsStep` ask it. A gun that is not near still counts its shots, or it would fire them all as it came near; a new kind of hazard that counts anything must do the same there.
  Blocks stay solid and their clock runs wherever the player is.
- **Sounds** (`04_audio.js`): `SFX.lava(k)` is one puff of the rumble, `k` from 0 at `LAVA.hear` (6 m) under the feet to 1 at them, made every `LAVA.puff` (0.25 s) of the blocks' clock (`lavaHeard`, from `towerUpdate`), so a pause makes none. `SFX.burn()` is the lava catching the player, not a squeeze.
- **No class abilities.** `noKit()` is `!!G.climb`. `playerUpdate` takes the presses of `tool` and `special` and drops them, so the buffer never holds one and none waits for the way out. Everything else a class has works. Their pips, the focus bar and the touch buttons take the `empty` look, nothing reads READY and the desktop's hint line leaves both out.
- **On the screen** (`climbHud` in `08_hud.js`, with `G.climb` only): `#climb` holds the timer (`12:31.4`) and the lava's distance under the feet in whole metres, floored, with the class `hot` under `LAVA.warn`; `#climbMore` holds the difference, the best and the section ("The top" once done). `climbClock(s, tenths)` (`06p_climbs.js`) writes every time.
  On the desktop the five are one column where the score is elsewhere (both boxes are `display: contents`, and `order` puts the lava last). Under touch they are two boxes (`touch.md`). Each line has a dark plate behind it, as the red and the amber were lost over bright lava.
- **`split`** is worked out as a landing is taken (`towerSplit`), before the climb is kept or ended, as it may be the best itself: the timer less the sum of the best climb's sections up to there, so under 0 is ahead. `splitT` counts `LAVA.split` (5 s) of play, then `split` is `null`. It is `null` with no best of this layout, and in a practice, whose timer may not have begun at the foot.
- **Banners** (`say`): the name of the section that begins at each landing; at the top the time, and "Best climb" if it is kept and quicker than the best that was.
- **A sign** is drawn only within 8 m of the player's height, in every world (`LABEL_UP`, `labelSeen`), as a section lies right over another.
- The death screen says "You wake at the last landing you reached." (`#deadTower`, `show()`).

### Climbs that are kept (`frontend/src/06p_climbs.js`)

- **The key** `dungeon-raze.tower.v1` holds `{ v: 1, open, climbs, best }`. A climb is `{ v: 1, at, lay, n, cls, t, done, sec, secs }`: `at` when it began (ms, its name), `lay` the layout, `n` the number of its sections, `cls` the classes it was played with while its timer ran, in order (the one it left the foot with first, then each one set after; `towerUpdate` adds it while `C.live`, so a class only looked at on the class screen is not in it), `t` its seconds, `done` whether it got to the top, `sec` the last landing taken (it is "Section `sec + 1`"; every section before it is finished),
  `secs` `[{ id, t, backs }]`. `open` is the climb left partway (one at most) or `null`, `climbs` the ended ones, oldest first, and `best` by layout `{ [lay]: { climb, secs: { [id]: seconds } } }`: the quickest climb of it that reached the top and the least time ever in each section that was finished (so a climb that has been pruned has not taken its times with it). A section counts for the best once the landing after it is taken, when the climb is kept or ended.
  `G.climb` has its own shape: `climbStored(C)` and `climbLoad(c)` are the one place that goes between.
- **The calls:** `climbsAll()` (the open one with the ended, oldest first, the store's own objects: change none), `climbOpen()` (of this layout, else `null`), `climbKeep(c)` (writes `c` as the open one), `climbEnd(c)` (ends it), `climbBest(lay)`, `climbStale()` (ends an open climb of another layout, as it stands) and `climbsDrop()` (tests). `CLIMBS_KEEP` is 50: the newest 50 ended climbs and each layout's best climb are kept, the open one besides.
- **As `06e_records.js` keeps runs.** Every write reads the key again and merges what this page has with it (`climbsMerge`), by a climb's `at`: an ended climb on either is ended; the same `at` twice is the better (done, else further on); an open climb that has been ended on either is not open; of the rest the newest is open and an older one is ended as it stands (another page began a newer); of one open on both the one further on (`climbPick`: a climb's `t` only grows) is kept, this page's if they are level, so a page that has waited does not write its old copy over a tab that carried the climb on, and the question reads the key as it is now. The bests merge by the least. A store that is not JSON or of the wrong shape is
  written over; one with another `v` (a later build's) is read as empty and **never written** (the climb is kept for the visit, as it is where storage is refused or full); every read and write is in `try`. A stored climb that is not usable (`climbOk`: every field in range, a time or count at most `CLIMB_MAX` (10 million), `secs.length === n`, ids that a table may be keyed by, `sec` under `n` unless `done`) is left out, not mended, so nothing built from one throws.
- **`towerSave()`** writes `G.climb` as the open one, from: each checkpoint (`towerTake`), each send-back and leaving or any other swap of world (`resetRun`, first thing, which is why leaving by Exit to main menu or the dev menu keeps it, and a send-back is a swap), every `LAVA.save` (5) seconds of the timer (when `floor(t / 5)` changes, so at the same moments at any rate), and when the page is hidden (`visibilitychange`) or closed (`pagehide`), the last two in `09_main.js`.
  So a page that goes away loses at most 5 s of the timer, and a closed one none. **Nothing is written** for a practice or a climb from a landing, on the co-op host, or for a climb god mode (`DEV.noSave()`) has touched: `towerUpdate` marks it `practice` the first step it is true, for good (the dev menu remembers a god-mode run by `G.run`, which a send-back replaces, so asking each time would forget it), and one kept before then is ended as it stands (unfinished, with what it had), not left to be carried on as if clean. Nor for a climb at the top (it was ended), or before the foot was left (`t` is 0). Reaching the top ends the climb (`towerEnd`): it leaves `open`, enters `climbs` and the best.
- **Two pages.** A page that has read the key keeps what it read; `climbsAll` and `climbOpen` read it again, `climbBest` does not (the screen will ask it every frame).

### The question (`frontend/src/08i_climbs.js`)

- **Walking into the tower's doorway** (`towerGo`) with an open climb asks (state `"climb"`, `G.askClimb` `{ c, yaw }`, `#scr-climb`, which the frame loop shows as the gate's question): "Your climb is at section 4 of 6, 12:31." (`climbFill`, the numbers of a stored climb, checked, by `textContent`) with Carry on, Start again and Stay out. With none it goes in at once. First the open climb is made safe to ask about: one of another layout
  (`climbStale`) or that cannot be carried on in the tower as it is made now (`towerCarry`: its layout, not done, the sections there are, by id and in order, so a climb made when the tower had others) is ended as it stands, unfinished, and nothing is asked.
- **`towerAnswer("on" | "new" | "out")`** (core) does it: on is `enterTower({ climb: climbLoad(c) })`, on the last landing taken, the lava waiting, the timer stopped until the landing is left (the class chosen now joins `cls` once the timer runs again); new ends the open climb (it stays in the ledger unfinished) and begins another; out is the gate's Stay out, `G.askOff` and a free dodge
  (`startDodge`) the way the doorway faces, which is longer than the doorway's reach. `courseUpdate` asks `G.askOff` of every doorway and clears it only once the player is out of the reach of all, so they are not asked again until they walk in again. Any other word answers nothing. `resetRun` clears `G.askClimb` and puts a `"climb"` state back to `"play"`; `show()` of any other screen clears `G.askClimb`.
- **`climbAnswer(choice, lock)`** (page) is every answer from the screen, guarded as the gate's (`ENTER_GUARD`, from `climbAt`, which `show("climb")` sets): nothing off the screen or inside the guard, and a press inside it starts it again; then `towerAnswer` and `play(lock)`, which clears the taps. Esc is Stay out and passes `lock` false, the arrows (up, down, left and right: its buttons lie in a row) move the focus, Enter presses the focused button (Carry on with none: it carries `data-padfirst`),
  Space (the dodge) answers nothing, its keyup too, which a browser may press a button by; a controller's B clicks Stay out, and the touch Back gesture is Stay out. The screen is centred as the gate's (`#scr-enter`), its buttons 44 px high, its sentence `h1.sm`.
- `show("climb")` is in `SCREENS` and shows the HUD. Core never touches the DOM for it.

### The ledger of climbs (`frontend/src/08i_climbs.js`, `#scr-climbs`)

- **The lectern.** The test world's, `w.lectern` `{ x: 2, z: 9.3, y: 0, yaw: π, book: "climbs" }`
  (`COURSE_LECTERN`, `03i_course.js`), stands on the middle platform beside the doorway to the tower
  (2 m to its right as seen from the spawn and 1.3 m behind it, clear of its frame and its reach)
  looking toward the spawn. It is a block of its own, 0.8 m square and 1 m high, the last of the
  world's list, so that t60's hash of the blocks holds over those before it, which t60 then checks
  apart; a bare block the lectern's desk and open book (`lecternMesh`, `07o_tower.js`,
  `LECTERN_LOOK`) are drawn on, as one of the world's `pieceDraws` (`part: "book"`). `courseWorld`
  takes `lectern` and every world made with it has the key (`null` in the Yard and the tower), so
  their shapes stay alike (t73). **It stands clear:** the straight walk from the spawn to each
  doorway and each course's pad, and from each doorway's arrival spot to each pad and each other
  doorway's arrival spot, passes at least a body's radius (0.4 m) from it, measured as the exact
  distance of a segment to its box (t77; the walks between two pads are not walks a player makes
  through the middle). It was at z 8.5 first, where the way from the tower's arrival spot (0, 4.5)
  to the gaps' pad (5, 12) went exactly through the corner (2.4, 8.1); x 2.5 would put that line
  through the block, and z 9.3 at x 2 clears it by 0.44 m, on
  the platform (its edge is z 10) and 0.3 m from the gaps course's box. The hall's own lectern is in
  the hall's mesh and has no `book`, so it is not drawn this way.
- **Reading it** is the hall's lectern's rule in any world that has one (`zones.md`, "The lectern"):
  `lecternAt()` is `world.lectern` when the player is within 2.6 m, the camera faces it within 1.2
  rad and, in a world with blocks, the player is at the level it stands on (`sameLevel(p.y, y)`, as
  at a doorway: three metres below the platform's edge there is no prompt), whatever the zone, and
  Interact there calls `ledgerOpen(book)`, which sets `G.state` to `"climbs"` for `book: "climbs"`
  (the run ledger's `"ledger"` for none), from play only. The prompt reads "Read the climbs" (`TAP
  Read the climbs` under touch, in the same box, one line). A jump pressed with Interact does not
  start.
- **The state** is `"climbs"`, in `SCREENS`, not in `MENUS`, as the run ledger's (`score.md`, "The
  ledger"), and `resetRun` puts it back to `"play"` with the others. `show("climbs")` calls
  `climbsRender(fresh)`; the HUD is hidden under it and solo the game stands still. Back, Esc (no
  lock asked), a pad's B and the touch Back gesture all go to `climbsClose`; Space does nothing and
  nor does its keyup (09_main.js: a browser may press a focused row by it, as it may press the
  question's buttons).
- **What it shares with the run ledger** (`08f_ledger.js`, which behaves as before): the guard
  (`ledgerAt`, `ledgerGuard`, 350 ms, restarted by a press inside it), the press gate
  (`ledgerGate(scr)`, which stops a pointer's click whose press did not begin on the screen, so a
  finger on the prompt held past the guard and let go over a row picks nothing), `lgWhen`, `lgEl`,
  `lgNamed`, and the focus given back after a redraw (`lgHeld`, `lgRefocus`). Only one of the two is
  up at a time, so they share the guard's two variables. The look is the ledger's: its CSS lists
  name both screens, and `#cbGrid` is a column of its own.
- **`CB`** is `{ sel, one, list, open }`: the `at` of the climb on show, whether a narrow screen
  shows the climb rather than the list, every climb on show oldest first as the key held **when the
  screen opened** (`climbsAll()`, which reads the key again; a row's `data-i` is its place in it,
  which `climbsPick(i)` takes) and the `at` of the open one (`climbOpen()`: the one that can be
  carried on, of today's layout, read when the screen opens). A fresh `climbsRender` shows the
  newest, with the list and the climb at their tops (nothing is left scrolled from the last opening,
  and the focus is not given back to the row that had it, which would scroll the list to it; the run
  ledger still does, a known older fault). Each climb is there once (`climbsList` asks `climbOk`
  again and drops a repeated `at`), and the best of a layout is in the list though it has fallen out
  of the newest 50 (the store keeps it, `climbsMerge`).
- **A row** is a button: the classes (`Tanker`, `Fighter, Mage` in the order they were played),
  under it the date (`28 Nov, 14:32`), where it got to (`Finished`, `Section 4`, the section it is
  in as the player counts it, `sec + 1`, or `Open, section 4` for the open one of today's layout; an
  open climb of another layout cannot be carried on and reads as the unfinished climb it is,
  `Section 3 · of 6 sections`), `Best` on the best climb **of its own layout**
  (`climbBest(c.lay).climb`: one layout's quicker time never unmarks another's) and `of 6 sections`
  where its layout is not today's (its `n`), each after a dot; on the right its time (`12:31`).
  Newest first, the newest picked.
- **One climb**, in `#cbKick` (the same words, and `of 6 sections`), `#cbCls`, `#cbMeta` (the date
  with its year, and `Best`) and `#cbTime` (with tenths), and `#cbGrid`: a head (`Section`, `Time`,
  `Sent back`, `Best`, its columns set in pixels so that they are as wide at the head's font size as
  at the lines', and t77 checks their right edges) and a line for each section: its name, its time,
  the times it was sent back and the best time ever for it **of its layout**
  (`climbBest(c.lay).secs[id]`). A section is reached once the climb is in it (`i <= sec`): the one
  it is in shows its time so far; a section after it has a dash for its time and its count, and a
  dash where there is no best. Times are `climbClock(t, true)`. **A name is the tower's own** where
  it knows the id (`TOWER_SECTIONS`), else `Section 3`, its number in that climb: an old layout's
  ids are never made into a name.
- **A narrow screen** (`(max-height: 420px), (max-width: 760px)`) shows the list, or with
  `#scr-climbs.one` the climb with `Climbs` (`#btnClimbsList`) to go back, the foot (Back) under
  either; the list and the climb each scroll in their own box (a climb of more sections than the
  screen holds scrolls with Back in view). With none kept it says `No climbs yet.` with Back under
  it in the middle.
- **Stored text reaches the page only through `textContent`** (`lgEl`), and every number was checked
  by the store (`climbOk`: a climb with a field missing, of the wrong type or over `CLIMB_MAX`, 10
  million seconds or counts, is damaged and dropped whole, and is asked again here; `climbTime`
  holds a best to the same, so no clock reads `Infinity:NaN`). A class that is not one the game has
  shows its id as stored (`lgNamed`), as the run ledger does; a section's id is never shown.
- **Input.** Mouse and touch: the rows and `Climbs`. Keyboard: Tab and Enter on a focused button,
  Esc closes. Controller: the focus starts on the picked row (`data-padfirst`), the D-pad walks the
  rows, A picks, B clicks Back (`08d_pad.js`, with `ledger`'s).

## Tuning (`frontend/src/dev/30_jump.js`)

- Seven numbers of `JUMP` have steppers on the dev screen, under the Yard's row:
  `h`, `air`, `steer`, `late`, `early`, `reach` and `climb`. They act at once (`gravity()`
  and `leapV()` read `JUMP` each step), are kept on the device under
  `dungeon-raze.jumptune` until "Reset the numbers", and a line of text lists all seven for
  the owner to send back (`dev-menu.md`, "Tuning"). The others (`step`, `fall`, `foot`, ...)
  are not offered: the courses' sizes were drawn against them.
- Seven numbers of the moves have steppers after them (`MOVE_TUNE`): `WALLRUN.t`,
  `WALLRUN.push`, `WALLRUN.fallV`, `ROPE.pump`, `ROPE.maxA`, `ROPE.hop` and `JUMPPAD.h`. They
  act at once too (each is read every step, none is copied when the page loads), are kept
  under `dungeon-raze.movetune`, are put back by the same "Reset the numbers", and the
  line to send back lists them after the jump's seven (`WALLRUN.t 1, ...`). Not offered:
  `ROPE.hands`, `reach`, `letGo` and `dt` (`dt` is the swing's sub-step, which makes it the
  same at every rate) and `WALLRUN.vy`, `g`, `aimLo`, `aimHi` and `stepT`. **A stepper can break a course** as the jump's
  can: `walls` is sized for `push` 6 and `fallV` 9 (a chain of walls 4.3 to 5.5 m apart), `ropes` for
  `ROPE.maxA` and `pump`, `pads` for `JUMPPAD.h` 4 (its blocks' heights follow `JUMPPAD.h`
  from the next entry to the test world, "The test world"). t68 and t69 read the tables as they
  find them, so run t60 to t69 with the numbers reset.
- Only the dev file lays the values over `JUMP`; core code reads `JUMP` and nothing else.
  A release build has no tuning and plays the first guesses, and in a co-op run the jump
  is off.
- **Changing a number can break a course.** The courses are sized for the slowest class
  with the first guesses (`h` 1.3, `air` 0.7, `reach` 1.6). t60's and t61's drivers run
  with whatever `JUMP` holds, so run them with the numbers reset (a fresh browser has).
- **`frontend/tests/lib/course.mjs`** holds what t60 and t61 share on top of `jstep`: the page
  helpers (`course(id)`, `atPad`, `snap`, `until`, ...) and `drive(cls, id, each)`, the
  driver that plays a class through a course on keys alone (the camera turned to the next
  point, the stick, sprint, a jump at an edge or before a higher block, `wait` points) and
  puts the class back to the tanker when it is done. `each()` runs after every step. t61
  steps the camera there and reads `cam.cd` and `onScreen()` (`lib/jump.mjs`).
- **The driver's moves** (`moves(q)`, for a point with `via`), each a first guess at how a
  player plays them, with nothing but the stick, sprint and Jump. **A wall:** a sprint at
  45 degrees to its face, along it toward the point, a jump 2.5 m short of the face or at
  the edge, and the stick held so on the wall; with more to come, a kick at once (the step
  after the catch, as the stick must stay into the wall until the kick is made) and the
  stick at what comes next. **A rope:** a sprint at it and a jump at the edge or 3 m short;
  hanging, the stick along the swing, toward what comes next or away as the swing goes, so
  that it pumps both ways, and Jump once the swing toward it passes 0.9 rad; toward a wall
  only with the hands going along it at the class's walk, as the run's catch asks, so
  that it pumps a whole swing first (from a sprint's catch the first pass of 0.9 rad is
  far under a walk). **A pad:** a sprint onto it. In the air the stick is at what comes
  next: 45 degrees into a wall, a rope's line, then the point, where a ledge on the way is
  caught and climbed. It fails at once on landing with something still to use.
- **The camera on the way** (t61): the tanker through all eleven courses (the fight's foes and trap taken away) and the other eight
  classes through `sprint`, `ledges` and `movers`, each within 90 s of play, the camera never
  within 1.5 m of the player (`cam.cd`: 5.6 m on the flat, 2.2 m, `CAM_LEAST`, at the tower
  and beside the tall walls of `walls` and `ropes`, 4 m on `pads`) and the player in view in
  every step.

## Fights (`frontend/src/06i_height.js`)

- **On one level, nothing changes.** With the jump off, or the player on the ground
  at the attacker's level (`atLevel`), every hit is judged on the flat as ever. Only
  in the air, or on another level, are heights compared.
- **An enemy's level is `e.lv`**, its floor, set by `makeEnemy` ("Enemies on their
  level"). `e.y` stays its lift above that: its own leap (the Warden's, the siren's,
  the crocodile's) counts as the level it leapt from.
- **`atkReaches(e, atk)`** is asked first in `hurtPlayer`, `grabPlayer` and
  `rootPlayer`, before the invulnerability check, so a hit that passes under gives
  no perfect dodge, focus or score, and breaks no combo. `hurtPlayer` returns
  `"none"` for it, so a grab that follows a hit is not tried. A grab or root asks it
  of `e.atk`. The attack's band runs from `lv` up `atk.ground` for a ground attack,
  else up the attacker's `top` (`JUMP.body` for a type with none, never "reaches
  nothing") and 0.2 m, and must meet `[p.y, p.y + JUMP.body]`
  (touching counts). With no attacker, `atk.lv` is the level and `atk.r` the reach
  up and down, every height if not given. A holder always reaches the one it holds.
- **Ground attacks** (`ground`, first guesses as the design gives them): 0.4 m on the
  Warden's `slam` and its aftershock (`WARDEN2.wave`), the brute's `crush` (and so
  the overgrown brute's), the crocodile's `rear`, the eel's shock (`EEL.ground`), the
  Pale Mother's `lanes` and `swallow`; 0.8 m on the crocodile's `tail` and her
  `sweep`. A rank's copies and the Warden for two keep them. Every other attack
  covers the attacker's height: a husk (1.9 m) still hits a player at the top of a
  jump, and the shins of one on a 1.3 m block, not one on a 2.5 m block; a brute
  (2.8 m) reaches higher.
- **Things with no attacker:** the aftershock (`waveStart(x, z, o, lv)`) and her lanes
  run along the floor; a cloud, a bloater's poison or a puffer's spores, keeps the
  level it was made on (`lv`) and reaches its `r` up and down, its damage and its
  blots alike; a sticky bomb
  reaches its thrower within `STICKY.r` up and down of its `lv`; the crocodile's
  falling ceiling reaches every height (`r: Infinity`).
- **An enemy's shot** (`shoot`) belongs to its shooter's level (`lv`) and starts at
  `lv` plus its mouth's height. It climbs `sl` metres a second (`shotClimb`) to the
  player's middle as they were when it was fired, and `sl` is 0 at a player on the
  ground at its level, so such a shot flies level as ever. **`shotMeets(pr, lv, top)`**:
  a body whose feet are at the shot's level is met as on the flat; any other only
  where the shot's height is between its feet and its head. So a bolt fired at a
  standing player passes under one who jumps (feet over 1.19 m for the spitter), and
  the Warden's volley, 2.69 m up, still meets a standing player. A block in the way,
  or the floor, stops an enemy's shot (`blockRay` from the step's start, asked only in
  a world of blocks). A parried one that climbed goes back toward its mouth.
- **The player's blows** (`blowReaches(e, lo, hi)`) cover from 0.3 m under the feet
  to 2.2 m over them, and land where that band meets the enemy's body, from `e.lv`
  up its `top` (touching counts). On one level, as on the flat. It judges the melee
  loop, Blink's strike (judged where it lands, on its target's level: "Classes'
  moves"), the melee aim (`aimYaw`), the cut's tear (`swingArcs`) and `nearestStaggered`, so the
  Execute prompt and an execution only take a target a blow could land on; a light
  at a staggered enemy out of reach is a plain swing.
- **Blocks stop blows, both ways**, in every world that has them: a wall, a shut door, a fake.
  `blowOpen(e)` is whether none is in the way of the player's blow at `e`, `swingOpen(e)` of `e`'s at
  the player. Each is true, unasked, in a world without blocks, so the cave and the rest ask what
  they always did (the melee loop still asks `w.los` first in both).
  - **It asks more than sight does** (`blowPasses`): from the eyes or the middle of the one who strikes
    to the middle or the head of the other, straight at it or 0.9 of its radius (`BLOW_SIDE`) to either side. One clear line
    of the twelve is enough. With `inSight` and `eSees` alone, one line to the middle, a body half out from a corner was
    missed, a husk did not hit over a 1.5 m block and a brute (2.8 m), whose eyes are in a slab 2.1 m up, hit nobody under it.
  - At one standing higher than the striker's eyes the blow starts as high as its feet, so the ledge it is on
    is no shield. A low block shields nobody who could see over it: a husk is hit over 1.5 m
    and, but from close by, not over 1.7 m; a rat behind 1.3 m is safe, and cannot bite.
  - Who asks: the melee loop (every class's lights, heavy and dash, the Rush and the Riftwalker's cuts), `aimYaw`, the cut's tear and
    `nearestStaggered` ask `blowOpen`; an enemy's plain swing (an attack with no `kind`) asks `swingOpen`. The Sapper's heavy goes off
    1.9 m ahead, so `blastAhead` keeps it short of a block higher than the eyes. Blink's strike asks by its
    choice of target and place ("Classes' moves"). The puffer's spray and the siren's grab ask `los` of their level. The Warden's charge and slam ask
    nothing, as no boss may be put in a world of blocks, nor does the root crawler's snare, which reaches 1.2 m from its middle: less than two bodies and a wall 0.4 m thick.
  - **A new blow, either way, asks one of the two.**
- **The player's shots** (`fire`) climb `sl` metres a second (`aimSlope(yaw, speed,
  from)`) to the middle of their target: the lock, else the enemy in sight nearest
  the line within `AIM.cone` (0.4 rad, a volley's outer arrows) and `AIM.far` (36 m).
  `sl` is 0 with no target or one on the player's level, so such a shot flies level
  as ever. An enemy is hit only where `shotMeets` says. **Every shot** stops at a
  block (`blockRay` from the step's start) and, with the jump on, at the floor in
  every world (`shotStops`), the player's own and a parried one too; one of the
  player's that bursts or sticks does so there, on the level under it
  (`supportAt`). A shot that bursts or sticks on an enemy does so on that enemy's
  level. One that ends its flight or meets a wall does so on the level under where
  it stops with the jump on (`stopLv`; so an orb that runs out in the air bursts on
  the floor under it), and on the level it was fired on with the jump off.
- **Bursts** (`explode(x, z, r, dmg, post, c, lv = G.player.y)`), the Sapper's mines
  and wires, sticky bombs, Starfall and `G.pending`, and clouds to enemies, keep the
  level they were made on and reach `r` up and down as they do sideways
  (`burstReaches(e, lv, r)`: the band `[lv - r, lv + r]` meets the body, the same
  band as a cloud's to the player). A block between the burst's middle (`lv` + 0.8)
  and the middle of a body shields it, as a wall does (`burstSees`, `sees3`). A mine
  goes off for a body within `MINE.trig` up and down of its level that its blast would
  reach (`burstSees`), so never through a wall; a wire for one
  between its two mines' levels. No wire joins two mines with a block between, nor does one's
  blast set off the other (`minesOpen`). Starfall goes off on its target's level.
- **The lock** (`pickLock`) takes a target at any height, at today's ranges, if it is
  in view (`inSight`: `sees3` from the eyes, `EYE_H` 1.6 m over the feet, to the
  middle or the head of the body), and holds it as before, whatever the height. The
  ranged aim (`aimRanged`) takes only what is in view too.
- **Bodies are solid in height** (`separate`). Two bodies push apart only where their
  heights meet (`bodyIn`, `bodiesMeet`): so a jump stops at a husk and goes over a
  rat (0.9 m), and an enemy on a block and one under it do not push. A lunge is
  stopped only by a body it meets. **A player who comes down on an enemy's head
  slides off it**: one whose feet were over its top at the last `separate`
  (`p.sepY`) is moved out at `BODY_SLIDE` (6 m/s, a first guess, 0.1 m a step) straight
  out from its middle (the way they face away from if right over it), alone, in the
  air and on the ground, until clear (`p.slide`). If the spot just clear of it that
  way has no room (a wall, the world's edge, a block), the nearest of sixteen ways
  that has is taken (`slideWay`); a way that made no headway in a step is passed
  over after (`p.slideStuck`); with no way out it is the push of the flat. The
  enemy does not move and is never stood on. `heightClear` forgets the slide. A slide is not the push of the
  flat and does not use the squeeze rule or `blockPush`: it moves the player with
  `blockWalk`, as the push of the flat does.

## Enemies on their level (`frontend/src/03h_blocks.js`, `frontend/src/06i_height.js`)

- **`e.lv`** is set by `makeEnemy`: the spawn's `lv`, else the highest top under its
  spot (`supportAt` from `Infinity`), and 0 in a world with no blocks. Readers still
  write `e.lv || 0`, as stand-ins in tests may have none.
- **An enemy keeps to its level.** `eWorld(e)` is `levelOf(G.world, e.lv)`: the ground
  there as a field of its own (`fieldFns` over `w`'s grid of 1 m), holding the
  distance inside the tops at `lv` (and the floor, where it is at `lv`) less every
  still block whose top is over `lv` and that reaches into `lv` to `lv + JUMP.body`,
  and no more than `w`'s own field; true to `LEVEL_OUT` (6 m) outside, so a body
  pushed off is pulled back. The edges are worked out as segments (each side of a top
  or wall, cut where others cross it, kept where ground meets not ground), then
  measured at each point of the grid. Made on first asking and kept on the world
  (`w.levels`, made again when the list of blocks changes length); moving blocks are
  left out, but a shut door is a wall ("Obstacle pieces"). **With no blocks it is `w` itself**, so every existing world is as it was.
- `enemyUpdate`'s `w` is `eWorld(e)`: what it walks on, a charge's stop, a slam's
  landing spot, its yank and its kick, and its type's hooks' `c.w`. `setRoute` asks
  the level's `route`, and `separate` resolves each enemy against its level, and
  then, in a world of blocks, pushes it out of its blocks exactly (`blockPush`):
  the field, on a grid of 1 m, makes a block's outer corner up to 0.15 m too far.
  In a world of blocks an enemy hunting with its level's line to the player blocked
  routes round, as the boss does (planned at most twice a second).
- **A grapple's yank keeps it on its level.** A light grapple aims its pull at
  `levelReach(e, x, z)`: the furthest point toward the Enforcer, on the straight line,
  where the level's field is at least `e.r`, so a husk on a block comes to its edge
  and no further (the point it was aimed at with no blocks). The backstop, in
  `separate` after the push onto its level (`levelKeep`): an enemy on its level's
  ground is remembered there (`e.onX`, `e.onZ`, its spawn at first), and one whose
  level's field is at `-LEVEL_OUT` or below, where nothing pulls it back, goes back
  to that spot. Before this a yank from 9 m dragged a husk 6 m off a 2.5 m block to
  hang there, and from 13.5 m left it floating 11 m out (t64, "a yank keeps its
  level").
- **What it sees is in three dimensions.** `eSees(e)` is `sees3` from its eyes (`lv +
  e.y + E_EYE` (0.85) of its `top`) to the player's chest (`CHEST_H`, 1.3 m), both
  first guesses; `w.los` alone with no blocks. `canSee`, the sight wake-up and the
  ranged chase (whether to close in and whether to shoot) ask it, so a husk sees over
  a 1.3 m block and a spitter on the floor shoots at a player on a ledge.
- **`canReach(e)`**: its swing's band meets the player's body (`atkReaches(e, {})`),
  and the player stands within its longest `reach` of ground it can stand on
  (`eWorld(e).fieldAt(p) >= e.r - reach`). So a husk reaches a player on a 3 m wide
  1.3 m block from its foot, not one in the middle of a 6 m wide one.
- **Cover: no sniping from a ledge** (`COVER = { after: 3, stay: 8, look: 14 }`, the
  design's 3 and 8). In a world of blocks, an enemy that is not a boss, the dummy, a
  ranged type or bound (`coverable`) counts `e.nrT`, the seconds it has been hunting
  (`aware`) while it could not reach the player, not while the player is in the air;
  it is 0 the moment it can. At `COVER.after`, from `chase`, `search` or an attack's
  wind-up or recovery (`COVER_FROM`), it goes to the state `"cover"` (`coverTick`,
  before the state switch). `coverSpot(e)` takes, of the grid points of its level
  within `COVER.look` that a body its size (`e.r + 0.25`, as a route needs) can walk to
  from where it is, the nearest the player's eyes cannot see (`eyesSee`, as
  `inSight`), or with none the one furthest from the player (`seen` true).
  `coverUpdate` walks there by `walkRoute`, and so `eStep`, and faces the player once
  there. Every `COVER_ASK` (0.5 s), stretched by 0 to 3 quarters by its place in
  `G.enemies` (index mod 4) so foes that hid together search in different steps, it
  asks again: a hidden spot the player now sees,
  or, with nowhere to hide, a player who has moved `COVER_MOVED` (2 m), gives a new
  spot. It goes back to `chase` the moment it can reach the player, and gives up
  (`giveUp`, home) after `COVER.stay`, or when `huntOver`. Hit on its way, it flinches
  to `chase` and, still out of reach, straight back to cover. `giveUp` sets `nrT` to
  0, so one woken on its way home (hit, or seeing the player) hunts `COVER.after`
  afresh before it hides again. While the player stays out of reach and in view, one
  that gave up wakes again on its way home, hunts 3 s and hides again.
- **Only with the jump on.** `coverable` asks `jumpOn()`, as every height check does:
  with it off (or in co-op) blocks are a world's dressing and nobody hides. Today no
  world has blocks with the jump off.
- `"cover"` is not in co-op's list of states (`COOP_ES`): co-op has no blocks, so no
  enemy there takes cover.
- **Drawn on its level.** The render adds `e.lv` to the root after every pose
  (`poseEnemy`, and so `EPOSE`'s and the stand-in crowd's), so the eyes and wind-up
  glows, read from its nodes, follow; its shadow, wading, stagger glow and ring, the
  lock's ring and a boss's light add it too, as do its bar and name on the HUD
  (`08_hud.js`).
- **Measured** on the owner's Mac, headless (t64's "cost" step): `levelOf` builds the
  test world's levels 0, 1.3 and 2.5 in about 4 ms together, each 75 kB of field (139
  by 139 points of 4 bytes; a route's buffers, about 310 kB, come on the first route
  asked). A step of the game in the fight with its four foes hunting a player on the
  2.5 m block, two or three of them in cover, is 0.024 ms on average and 3.6 ms at
  worst (a step that also routes). One `coverSpot` there takes 0.06 ms. With nowhere
  to hide, a search tries every point within `COVER.look` (up to 841, each an
  `eyesSee`), and a player who keeps moving makes it again every `COVER_ASK`: on a
  room wider than `look`, seen whole from a thin pillar, one search took 0.23 to
  0.28 ms (more under load), so four asking in one step would take about 1 ms. Foes
  that hid together would ask together, so the asks are staggered (above): after the
  first, four such foes search in four different steps. The search itself is left uncapped. Not measured
  on a phone.

## Classes' moves (`frontend/src/06i_height.js`, `frontend/src/06_game.js`)

- **In a world without blocks every move is as it was**, with the jump on or off:
  each rule below asks `w.blocks.length` first (t65, "on the flat").
- **Slides stop at an edge**, as a lunge does, and at a block; they never refuse for
  an edge, and their charge or hit is spent as ever.
  - Rush is an attack, so its lunge already did (`bodyMove`'s `edge`).
  - Leap Shot's spring back: `useTool` sets `p.dEdge` after `startDodge`, and
    `bodyMove` stops at the edge for every step of that dodge, and for
    `LEAP_EDGE_T` (0.3 s) after it, while the speed it leaves runs out in `free`.
    However the dodge ends (its end, a light that cancels it, a hit), the window
    after it is `LEAP_EDGE_T` at most, and it ends at once when the player steers
    (`il > 0`), so a walk off an edge straight after it goes. No other dodge stops:
    one off an edge is a fall, as the design says.
  - An execution's step in, or the Enforcer's step back: `groundReach(p, x, z)`,
    the furthest point on the straight line, in parts of `PART`, clear of blocks (a
    lip of `JUMP.step` is no bar) and with footing at the player's level. The
    `execute` state moves along that line, so the point must be on it.
- **Placings end on ground with room to stand** (`standAt`) and go through no block
  (`bodyPasses`: lines a lip's height, a body's middle and just under the head over
  the feet). With nowhere to end they refuse and spend nothing. The end is
  `standHere(p, y)`: `heightClear` at `y`, and `p.on` from what is under.
  - **Blink with no target** scans along the stick, 0.5 to 7.5 m in steps of 0.5,
    and keeps the last spot to stand on at the player's level: a gap is passed over,
    a wall (the field) or a block in the way ends the scan. Under 2 m it refuses,
    as ever. So it crosses a 5 m gap to ground at the same level, and stops at the
    near edge if the far side is lower or higher.
  - **Blink to a target** takes one in view only (`inSight`). A locked target out of
    view is refused ("Not in sight"), focus unspent; one picked is in view already.
    Of its five spots behind the target, the first that is ground of the
    target's level with room, reached from the target with no block between
    (`besideClear`). It ends at that level (`p.by`), so its strike lands on a target
    the player could not reach from where they stood. A locked target with no such
    spot is refused ("No room there"), focus unspent; one only picked for being in
    front is passed over for a blink with no target, as every target with no spot is
    without blocks.
  - **Grapple to a heavy target** (`reelTo(e, a, gap)`): from `gap` short of it
    toward the player, nearer in steps of 0.1 m until the two bodies would touch, the
    first spot of its level to stand on whose way is clear (`reelClear`). The way goes
    straight up first if the end is higher, across at the higher of the two heights,
    and down at the end, all with room for the body and under the ceiling
    (`colClear`). `reelStep` moves the player along it by time, over the 0.3 s of the
    reel (`p.g0` where it began, `p.gx`, `p.gy`, `p.gz` the end). With no spot,
    "No room there" and nothing spent. The target must be in view (`inSight`), a
    light one too, whose yank stops at the edge of its level (`levelReach`, "Enemies
    on their level").
  - **Rifts.** The tool's scan is Blink's, from `RIFT.near` to `RIFT.far` along the
    camera, and the end is opened at the player's level (its `y`). A body crosses an
    end only where its heights meet the tear (`riftMeets`: `RIFT.tall` over the end's
    level, with the jump on) and comes out of the other end that much higher or lower
    (`riftDy`). The player keeps standing or flying as they went in and needs room at
    the far end (`roomAt`), else the end is air to them; with no ground there they
    fall. An enemy crosses only between two ends on its own level (`sameLevel`), onto its ground
    there; else the end is air to it. A shot keeps its height over the end's level.
- **Drop.** A hole is on a level (`h.lv`) and takes only the bodies on it (`sameLevel`). Where they
  land (`dropSpot`: the far end of a pair, on its `y`, or the spot, on the hole's
  level) becomes their level: `dropEnemy` sets `e.lv`, puts the spot on that level's
  ground (its `resolve`, then `blockPush`) and remembers it for `levelKeep`. The body
  falls from the lowest of the ceiling, the underside of a block over the spot
  (`blockUnder`) and `DROP.high` (18 m, a first guess) over that level, less 0.6 m,
  and at least 0.5 m. Every cave's ceiling is under `DROP.high` (the sewer's top is
  16 m), so caves fall as before. The landing's impact
  reaches `DROP.impact.r` up and down from it (`burstReaches`). An execution's body is
  dropped the same way.
- **The Sapper's execution** kicks the body only as far as the ground of its level
  goes (`eWorld(e).fieldAt`), and the blast goes off on that level. Among blocks a
  kicked body is pushed out of blocks exactly and kept on its level (`levelKeep`), as
  `separate` keeps the living.
- **Cave-in.** It comes down on a level, `c.lv`. Its rock stands in the field at
  every height (rubble is only ever a change to the field), so among blocks the ridge
  must lie on its own ground: it also stops where it would come within
  `CAVEIN.thick` of its level's edge or of a block on it, with nothing `into` that.
  It hits, staggers and pushes out only bodies that reach from its level to the roof
  (`bodyIn(e, c.lv, c.ceil)`, the player alike by `bandMeets`), and blows only mines
  from its level to the roof (`bandMeets`). An enemy pushed out goes to the other side of the ridge if its own side has
  no ground of its level; the player is moved by `blockWalk` and falls if pushed off
  a block. The rock coming and going forgets the world's levels (`levelsStale`), so
  each is made again when next asked, rubble included, and enemies on a level walk
  round it; `resetRun` and `respawn` forget them as they clear the rock. Making a
  level again costs about 1.4 ms (Task 11's measure, three in 4.1 ms).
- **Seen, not only on the flat.** The guardian (`wardSees`), Grapple's target and
  Starfall's pick without a lock ask `inSight`: past blocks as past walls.

## Tests

- `JUMP=1 SCRIPT=$PWD/frontend/tests/t54.mjs node frontend/test.mjs title`: the tables on and off,
  old saves, there and back, a save that reads right without the jump, old pad
  sets, the Controls screen, How to play's Jump line and the hint line (on, off,
  rebound and in co-op) and the dev button. Look at
  `frontend/shots/jump-controls-pad.png` and `frontend/shots/jump-howto.png`.
- `JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t55.mjs`: the Jump bar with real
  touches on every device (`touch.md`).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t56.mjs node frontend/test.mjs smoke`: every function of the
  blocks, moving blocks, the fields of every world, the mesh, and the `"course"`
  zone in and out. Look at `frontend/shots/blocks.png` and `frontend/shots/blocks-up.png`: tops
  must stand out from sides and from the floor beyond them.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t57.mjs node frontend/test.mjs smoke`: the jump. Its last step
  plays seeded fights with the jump off and on and asks for the same numbers in
  every step: **a fight without a jump must not change by it.** It also holds one
  fight's hash, `GOLD`, worked out on cf8bfa7, the build before the jump. Only a
  change that means to change fights (an enemy's numbers, a new draw from
  `Math.random`) may replace it, and says so in its commit.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t58.mjs node frontend/test.mjs smoke`: the ledge grab. Its
  invariant: a hanging or climbing player always has room where they are, but for
  a lip beside them going in (`clear`), also in random play among moving blocks.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t59.mjs node frontend/test.mjs smoke`: what is seen and heard.
  "drawn at height" plays every class's moves at 0 and on a block 5 m up, logs
  every call of the renderer and wants each 5 m higher: **a new effect drawn at a
  fixed height fails it.** A node drawn on a parent matrix (the rigged Tanker's gear on the rig's
  sockets, `R.drawNode(gear, rim, socket.m)`) is at its local place through that matrix, so the log
  reads `height(node, pm)`, not `p[1]`, which is 0 there. The camera's steps share `watch` and `smooth`: no frame
  moves the camera over 1 m beyond the player's own move or turns the view over
  0.1 rad, and the player is never off it, also when they back off a ledge with a
  wall at the back. The view's swings beside a wall are counted against bounds a
  little over what is reached (Known problems). Where blocks leave it its least distance (`roomy`) it is within 0.3 m of
  one for 0.3 s on end at most, and never once all has been still for 0.5 s. They ask it under slabs, off ledges, from a start close
  by, backing up to a low block, catching a ledge with a platform behind, under a
  slab that moves, turning, and in tidy random worlds. **No step holds an allowance:
  do not write one in.** The player is on the screen in every frame of them all.
  "drawn at height: the moves" does the same for a wall run, a swing and a pad's
  launch on a slab 5 m up (the rope is drawn at its own top, the pad's ring on its
  own top), and wants the ring seen at all. "The camera through a wall run and a
  swing" runs `watch`/`smooth` through a run on either side and swings of 1 and 0.4
  rad at 30, 60 and 120 steps a second, the player on screen in every frame. "The poses
  on a wall" and "on a rope" measure them in every class: the hand and the body from the
  face ("upright after a wall run": the roll back to 0 once the run lets go, in the air
  and on the ground, either side), the hands from the rope's drawn segments (`segs`: the boxes of
  `ROPE_LOOK.w`), the feet toward the swing. "The rope is drawn", "the pad's flash" and
  "How to play names the moves" (the Jump line names wall runs, ropes and jump pads with
  the jump on and none with it off, and tells the wall run's slant: "at a slant", "into it
  and along it") are the rest.
  Look at `frontend/shots/t59-<class>.png` (each pose from behind
  in the game's view, and under it from the side), `t59-wall-<class>.png` and
  `t59-rope-<class>.png` (a run from behind, from the open side and from above; a swing from
  behind, from the side and at rest), `t59-pad.png` (the ring just after a launch), `t59-camera.png` (the shadow and
  the camera) and `t59-cave.png`. Run it with `FIGS=rigged` too.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t60.mjs node frontend/test.mjs smoke`: the test world. The
  sizes measured on the blocks against `COURSE_SIZES` and signed within 2 m, the
  ways on their blocks, the boxes apart, the tower's climb and crossings, a fall
  off each course (and the middle) back at its pad within 0.1 s, a death, a reset
  of the movers and the floor, the rising floor's start, rate, touch, stop and
  three speeds, every pad walked to from the middle with no jump, a pause on a
  ferry and a lift, the squeeze (under the lift, in the air under it, pinned from
  the side and pushed along, and waiting at the edge of the block before the lift
  as it comes down: kept, and moved under `p.r`), a jump off a mover 1.4 m longer,
  the movers' and the tower's sizes and speeds on their signs, the fight's blocks of
  1.3 and 2.5 m, the moves' sizes against signs that name the move, what makes each move
  the way (the pads' blocks and the pad's rope out of every jump's reach, the ledge 2.5 m
  up, the slab's slot, each runnable face a block of its own touching no other), the moves'
  courses at the middle's corners, their floor there meeting its sides along 3 m or more
  (4 m: the start and the way in) and 1 m clear of the eight's blocks, every wall run's
  landing in `walls` 2 m or more past its block's near edge for every class ("the wall
  runs' landings"), the eight courses as they were (a hash of their
  blocks, courses and signs, none runnable or a pad), every class through every course
  with `rise`'s margins (the fight's foes and trap taken away), and the frame cost.
  Look at `frontend/shots/t60-<course>.png`, `t60-movers-moving.png` and
  `t60-rise-floor.png`: every top edge must stand out from its side and from the
  floor beyond it; on `t60-walls`, `-ropes` and `-pads`, from the pad, a wall's blue band,
  the first rope and the green top of the first pad.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t61.mjs node frontend/test.mjs smoke`: the tuning and the run through
  the courses. "The slowest class gets round" and "and the others" are the driver of
  `lib/course.mjs` with the camera watched (Tuning, above). "Tuning": `h` up one step
  raises the next jump's top by 0.05 within 0.02, each of the seven moves by its step both
  ways, a kept tuning is read again by `devTuneLoad`, bad kept data is ignored, the
  reset brings back 1.3 and keeps nothing, the buttons work. Look at `frontend/shots/t61-tune.png`.
  `t26` has a step for the frame test's `course` scene, and `t26-build` that a release
  build has no trace of the tuning.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t62.mjs node frontend/test.mjs smoke`: enemies' attacks and
  height. In cave 99, the real Warden's slam hurts a player standing and passes under
  one who jumps at its landing, and so does the brute's crush; the aftershock, the
  crocodile's tail (0.9 m clear, 0.5 m hit), its rear and its falling ceiling, and the
  eel's shock in a sewer pool, each both ways; a real husk's swipe and a brute's sweep
  land at the top of a jump; a husk beside a 1.3 m block hits a player on it, beside a
  2.5 m one does not; the spitter's real shot is jumped, one at a player on a 2.5 m
  block climbs and hits, and a wall between stops it; a cleared slam gains nothing,
  not even inside a dodge's invulnerability (the same on the ground is a perfect
  dodge); a spore cloud blots a player standing in it and not one 1.5 m over it,
  and a bloater's poison the same, and a type with no `top` reaches as a standing
  body; a hold takes a jumping player, who falls and lands once let go, and a ground
  hold passes under; with the switch off a player held 1.3 m up is hurt; and every
  `ground` is kept by a rank. Look at `frontend/shots/t62-swing.png` (a husk's swing at a player
  in the air) and `t62-bolt.png` (a spit climbing to a player on a block).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t63.mjs node frontend/test.mjs smoke`: the player's attacks and
  height, enemies placed on blocks with `e.lv` set by hand and held still. The
  fighter's chain hits a husk on its block and one on a 1.3 m block from the floor,
  not one on a 2.5 m block, and `blowReaches`' band to the centimetre; the ranger's
  arrow, locked or not, climbs to a husk on a 2.5 m block and comes down to one on
  the floor from it, a slab between stops it, and `aimSlope`'s number; on the flat a
  level arrow hits a rat, a piercing one three husks, and t6's fight of every class,
  seeded, is the same with the jump off and on; Nova and the orb on a 2.5 m block
  hit a husk on it and not one standing under it 4 m below their middle, Nova on a
  7.5 m block misses one on the floor whose head is 5.6 m down and hits one 3.5 m
  down, a mine is not set off by a husk on a block over it; the lock takes a husk on
  a 6 m block in view, not one behind a slab, and holds through a climb; a
  staggered husk 2.5 m up has no prompt and a light swings; a jump stops at a husk
  and goes over a rat, a player dropped on a brute's head (right over its middle or
  0.2 m off, a husk, the dummy, a brute against a block's face and against the
  world's edge) is clear within 0.5 s, no step over 0.15 m, never up or back, the
  body not moved, and bodies 2.5 m apart do not push. With no blocks, a shot fired
  down from the air stops at the floor, and an orb that runs out in the air bursts
  on the floor under it. Look at `frontend/shots/t63-shot.png` (an arrow on its way to a
  husk on a 2.5 m block; the husk is drawn on the floor, inside the block, until
  enemies have levels) and `t63-lock.png` (the player on the wall they climbed,
  still locked).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t64.mjs node frontend/test.mjs smoke`: enemies on their level and
  the fight. A level's field (inside 2, a block on it -1, 4 m and 40 m out -4 and -6,
  kept on the world, the world itself with no blocks); `makeEnemy`'s `lv`; a husk
  reaches a player behind a 4 m block 2.5 and 1.3 m high and its body is never in it;
  a husk and a brute on a 2.5 m block, chased round, struck by every class's heavy and
  a burst, never leave it; a husk that sees the ranger on a 2.5 m block takes cover
  after 3 s (within 0.2), is out of sight within 6 s of it, goes home after 8 s,
  comes back to the chase within 0.2 s of the player landing beside it, and hit on
  its way to cover takes cover again within 1 s, and woken on its way home hides
  again only after 3 s more; a husk on a 2.5 m block grappled from 9 m and from
  13.5 m comes to the block's edge and is never off it, and one put where its level
  is flat goes back; with nowhere to hide it goes to the furthest point; a spitter stays and shoots; in cave 99 no enemy takes cover in a
  minute; the trap warns at 3 s, hurts one standing at 4 s and not one at the top of
  a jump; the fight's four foes at their posts at full health on entering, after a
  fall and on walking in, and none on the tower; a husk on a 5 m block drawn there;
  the cost (reported, with one search where there is nowhere to hide). Look at
  `frontend/shots/t64-fight.png`: from the 2.5 m block, the husk beside the player, and the
  brute, a husk and the spitter on the floor beyond, the last two tagged.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t65.mjs node frontend/test.mjs smoke`: the classes' moves among
  blocks. Rush, Leap Shot and the Enforcer's execution step aimed over an edge 2 m off
  end on the block, charge or hit spent; Blink, Rush, Leap Shot, Grapple (behind a
  3 m wall, and behind a 1 m one it is seen over) and a rift's far end stop short of a
  0.5 m wall 3 m off; Blink crosses a 5 m gap, stops at the near edge when the far
  side is 2 m lower, and refuses under 2 m; the Assassin blinks to, and the Enforcer
  grapples to, a brute on a 2.5 m block and stand on it (the blink's strike lands),
  and with no room by it both refuse with focus unspent, as a Blink locked on a brute
  behind a wall does; Leap Shot's edge window ends 0.4 s after the dodge however it
  ended (its end, a light, a hit) and at once on steering, so a walk off goes; rift ends at 0 and 1.3 across
  a 6 m gap carry the player both ways at each end's height, a husk only between ends
  on its level; a Drop lands a husk back on its block, or at a pair's far end on the
  floor's level, where it stays, falling from `DROP.high`, a slab's underside or a low
  ceiling, whichever is lowest, with every cave's highest ceiling (seeds of each) at or
  under `DROP.high`, its impact hurting a husk beside it on the floor and
  not one up on a block, and a hole on a block takes nobody from the floor; the
  Sapper's kick and its blast stay on the block; a cave-in on a block keeps its ridge
  there, buries and moves only the husks up there, onto the block; the guardian and
  Starfall take nothing behind a block; and on the flat, seeded, t6's fight of every
  class, an execution by each, a Blink, the rifts with a crossing and a Drop, a
  cave-in and a kick, the guardian, a grapple and Starfall are the same with the jump
  off and on.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t66.mjs node frontend/test.mjs smoke`: the seam for air
  moves. `ropes` empty in the cave, the sewer, the Grove, the hall and a world of
  blocks, and kept when given; the blocks' `run` and `pad`; `heightClear`, a class
  change, the test world and a respawn forgetting the moves' fields; the hang let go
  through `airMoveDrop`; and, with a stand-in move in place of the real ones for the
  step alone, its `catch` asked in the air with no stick, `step` and `ride` each step
  while nothing else moves the player, a held move counted in `p.rode`, the step
  that lets go flown at the move's speed, a hit and `airMoveDrop` calling its `drop`,
  and nothing asked with the jump off.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t67.mjs node frontend/test.mjs smoke`: the jump pad,
  each at 30, 60 and 120 steps a second. The top of the throw at 0.5 m + `JUMPPAD.h`
  within 0.02, from a walk onto it, for three classes; a sprint jump from a block
  leaving at the speed it landed with, and an arrival at 1.5 times a run kept whole; a
  dodge onto it (the burst well over a run) leaving at no more than `cls.run`; dead
  and held players staying on it, and the close-ups refusing it; a rising pad adding
  its rise to the throw and a sinking one giving the full height from where it was left;
  a slab 2.5 m over it stopping the flight with the body never in a block and the
  player thrown again; the jump off doing nothing; and the look, the pad's mesh bytes
  differing and glowing more than a plain block's (shot `t67-pad.png`, a pad beside a
  plain top).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t68.mjs node frontend/test.mjs smoke`: the wall run,
  each at 30, 60 and 120 steps a second where it says. "a run": the tanker sprint-jumping
  at 45° at a 20 m wall runs it, the feet on the curve each step (within 0.01), letting go
  at `t = WALLRUN.t` having gone `s * WALLRUN.t` (within 0.05), and lands free; straight
  in, or an unmarked wall, no run; "at a slant": the stick forward alone, jumped at the
  wall 1 m short of it at 25°, 35°, 45°, 55° and 65°, walking and sprinting, every class
  takes it at a walk or more; a 2.4 m wall is a ledge, never a run, jumped at from 1.5,
  0.6, 0.3 or 0.1 m off; "near the end": a face met 1.2 m from its end taken, 0.8 m from it
  never, either way along, a runnable post 0.5 m wide never, and a top that covers the body
  but not the curve's rise over the first metre never at once; a body rising faster than
  `grabV` refused at every ask, the first
  slower ask taken; a fall faster than `fallV` is not caught, a slower one is; the kick's
  speed and `vy === leapV()`; two rows of walls 5.3 m apart, the tanker kicking at once off
  each: 7 or 8 catches, each on the next block and no higher than the last, landing under the
  first, and the rule itself; a wall let go
  of not caught again, though low and slow enough, and the next one caught, and
  `wallSame`; the stick let go, turned away or along, and Dodge each letting go at once;
  a state taken by a broken guard ending the run at the next step; a wall moving along
  its face and one moving away carrying the run at its place with room every step; a
  real husk's swipe ending it and the player landing free, a `dot` hit leaving it, and a
  husk kept overlapping a runner not moving them; every class running the 20 m wall; the
  stripe in the mesh (shot `t68-stripe.png`: the right-hand block's near face and inner
  side carry the band); and nothing with the jump off.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t69.mjs node frontend/test.mjs smoke`: the rope, each
  at 30, 60 and 120 steps a second where it says. "catch": a jump at the rope from 3 m
  catches, walking under it and a jump 1 m to its side do not, the hands on its line at
  their height with no speed along it, a jump and a dodge waiting and the chain forgotten,
  and hands under its end not taken; "the top": hands at the top or 0.3 m under it not
  taken, 0.6 m under it taken, and a body let fall from the top taking it 0.5 to 0.6 m down
  and swinging with the stick; "pump": the stick with the swing raises each peak (0.55,
  1.08, 1.3 rad) up to `ROPE.maxA` and never past it, a creak at each peak past 0.6 rad,
  against it a 1 rad swing is under 0.2 rad in 4 s, and the camera's level is
  `ropeRestY`; "rates": a catch at 1/30 s and the stick decided each 1/30 s give the same
  hands to the last bit after 3 s; "release": Jump at the bottom of a 1 rad swing on a 6 m
  hold leaves at the hands' flat speed (10.7 m/s) with `ROPE.hop` more up and lands 6.4 m
  on, past a sprint jump's 5 m; "same rope": after Dodge the rope is caught again exactly
  `ROPE.letGo` later, not before; "swing into blocks": a wall beside the rope and a slab
  over the swing, the stick at random for 6 s, both met, and every step the body has room
  and neither it nor the hands are in a block; "a hit" that throws ends the swing and the
  player lands free, a `dot` hit leaves it; "pause": 2 s on the pause screen moves nothing,
  and the swing goes on as one never paused; "every class" catches from a run and jump; and
  nothing with the jump off.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t70.mjs node frontend/test.mjs smoke`: streams, at 20, 30,
  60 and 120 steps a second. "place": after 3 s of steps a stream is where `mvAt` says, its
  speeds are the slopes of its place; "turn": no travel in the step it starts over, its top
  under its floor on both sides of that moment; "shoved": a wall 4.5 m high filling a
  corridor takes a player who stands, hugs a side, runs or sprints at it to its near end,
  with `roomAt` true after every step and never behind its front; "squeezed": with a block
  1 m behind them they start over, with none they do not; "ridden": a bump carries its rider
  with no slip and sets them on the floor; "let go at the end": hanging, climbing, a wall run and a
  jump in each of a bump's last steps, nobody taken to its start or under the floor;
  "alcove" and "pit": one inside is not touched, one in the alcove's mouth is pushed in, and the
  pit is climbed out of; "pause"; and "sway as it was": the test world's four movers where the
  sway's formula puts them, to the last bit. Shots `t70-wall.png` (it fills the corridor) and
  `t70-sink.png` (half down, nothing of it through the floor).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t71.mjs node frontend/test.mjs smoke`: falling stones and
  doors, at 20, 30, 60 and 120 steps a second. "stone's clock": its place against the
  formula written out again; "on a stone": a jump at 0.4 s and at 0.7 s, staying on it down
  and up, hanging from it; "between two that hold": the same in a shaft; "on its way back": it
  comes up through a floor 4 m down under, beside and, with a wall close by, jammed against a
  player, and past one in the air; "under one that falls": the squeeze rule; "walked past":
  beside it and over it; "door" and "fake"; "a clear line": fourteen places for a player to stand by a door and a fake, through walls, round corners and in front, in a jump, under a lintel, over a low wall, and a husk kept asleep
  by a wall; "blows and doors": each class's lights and heavy, the aim, an execution, each swing of a husk and a brute, a mine, a wire and a chain,
  through a wall 0.4 and 0.3 m thick, a shut door and a fake, none, and all with the way open; "blows past blocks": the same blows where a block stands by and not
  between (over a low one, up and down a ledge, a step, half out from a corner, pressed close, under a slab), all; "behind a door": a husk posted behind one sleeps
  through a sprint, a landing, a fight and a neighbour's call, its route goes round, and it wakes and
  comes through once the door opens; "starts over", with the level's field; and "pause". Its
  `stuck()` is the invariant: never in a block by more than a lip, nor under the floor.
  Shots `t71-stones.png` (the left one set off) and `t71-doors.png` (a real and a fake, alike).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t72.mjs node frontend/test.mjs smoke`: hazards, at 20,
  30, 60 and 120 steps a second. "shapes": `hazards` in every world; "blade moves": where `mvAt` says;
  "blade hits": as its edge reaches the body, the knock along its travel; "blade met at speed": a thin one
  at 30 to 180 m/s, 1.5 m a step at every rate, and a sprint at it, which close by more in a step than both are
  wide (1.14 m), from 40 starts over one step's closing: it fails if `bladeStep` asks only where a step ends;
  "through a rift": a blade between the two ends is not met by going in at one and out at the other; "blade misses": a jump, 0.05 m outside
  its span, under one and over one; "once"; "every state": hanging, a wall run and a rope end in a fall, a
  dodge begun at 15 moments is perfect or a hit and never both, parry, block, from behind, dead and god mode;
  "enemies are let be"; "roller": sprint jumps at three rollers, and the wall run over them; "heard";
  "starts over"; "pause"; and "drawn": a blade's matrix is a turn about its middle, and every other
  mesh of `drawMesh` is only moved. Shot `t72-blades.png` (a blade and a roller by a plain block: red-hot
  teeth, with their light on the floor).
  Guns: "gun's clock": one shot for each time, with odd steps and more than one time in a step too; "gun's flash"; "shots":
  the knock, 0.03 m inside and outside its reach from 12 starts over half a step, a block in the way, a muzzle flush with one, under a jump; "shots and
  walls": ten shots a case, none through a wall of 0.2 or 0.4 m at the player's back or along their side, and all with the wall
  gone, over a low one, past a wall's end and skimming the block they stand on; "shots
  parried": past a husk, then back into it; "shots in every state": off a ledge, block, from behind, 14 dodges each,
  dead and god mode. Wind: "gust": against the gust's area written out again, at each step; "gust's warning"; "gust and jump":
  a jump across, with and against it, its landing worked out from the last step in the air (a flight of a whole number of steps ends
  in either of two by a rounding), off an edge, and along a wall; "gust holds off": a ledge, a wall run and a rope
  as in still air to the last digit, each side of the box, rooted; "no edge creep": off an edge, at the rim, at a wall, in a corner, at the
  world's edge. Both: starting over, a pause, heard. Shots `t72-cannon.png` (a lit muzzle, a ball and an arrow in the air) and `t72-gust.png`
  (faint streaks across the player's way).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t73.mjs node frontend/test.mjs smoke`: the Obstacle Yard. "the lane's
  axes": one of every piece in a lane that runs each of the four ways, played for 2.5 s and the same seen from each; "the Yard": its shape, the
  lanes, the boxes apart, the ways on their blocks, the sizes signed, the doorways of both worlds clear of pads and spawns (the test world has two, the Yard's first); "doorways": there and
  back with the key held, not in the air nor from a block over it; "doorways with the way back held": Back held for 5 s changes world once, from either side, by keys, touch
  and a faked controller, and again only once let go; "walls and bumps": no room beside a wall, each hiding place held by each class for two turns, who stands still carried to the
  start, no lift out of the slot and no way up for one who rides the wall; "a way between": each leg sprinted by the Tanker from every 0.05 s of a turn (`#` there untouched, `b` touched by a wall or a bump, `x` started over);
  "blades and arrows"; "nowhere to hide": for each class hops and sprint jumps at three rollers on a whole floor, then nine ways through the stretch without the wall, and the wall run; "stones": a way by those that hold, those that fall alike but for `mv`,
  and each stood still on; "no way across" (about 45 s): for every class and course, a search of what a sprint jump gets onto from every block that is low or moves, and from what that leads to, at 6 or 8 moments of a mover's turn, from its edge or a step before it, round the walls' ends too; "bridge": its sizes, each gust's and shot's warning, the time between a ball and a gust the same way, where the balls end, and a gust alone and a ball alone from the middle of every plank for every class (the Tanker at 30, 60 and 120
  steps a second); "maze, ways": a search of its rooms read from the blocks, the forks, no way round it, and its way sprinted with both husks asleep; "maze, foes": each asleep until its door opens, then through doors after the player on its own floor; "maze, blows": each class against the husk in E from B through the fake, and that husk against a player in H, shut and with the fakes gone; "maze, back again": out to the middle and in, the husks' doors shut and no other; "maze, looks": a real door and a
  fake asked of the renderer alike; "bob": the jumps above; "every class"; "cost", printed (with what a frame draws, beside the test world); and "the dev menu". **YARD in
  `lib/course.mjs` is the ids of the courses as built**: add each there. Shots `t73-yard.png`, `t73-corridor.png`, `t73-corridor-alcove.png`
  (a wall seen as it comes), `t73-corridor-front.png` (one from the front at 8 m), `t73-corridor-run.png` (the rollers under the run), `t73-stones.png`, `t73-bridge.png`, `t73-bridge-gust.png`, `t73-maze.png`, `t73-maze-room.png`, `t73-maze-fork.png`, `t73-lava.png`, `t73-bob.png`
  (lava at a glance, every stone clear of it and none that falls told from one that holds) and `t73-doorway.png` (a way through, not a door of `t71-doors.png`).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t74.mjs node frontend/test.mjs smoke`: the Lava Tower. "the shape", for the real tower and for 1, 4, 6 and 18 sections; "a lane with a height": every piece in a lane at 0 and at 9 m;
  "a stone's depth"; "the lava waits", "a checkpoint" and "a landing's rim" (a hop off it at once takes the landing; hanging from its edge, or going by over or under it, does not) and "a rim is a rest" (who comes down on it, walks in and stands has the lava waiting; off the rim on foot, with a jump or a dodge, hanging and dropping each start it) at 30, 60 and 120 steps a second; "sent back" by the lava, a squeeze and a death; "caught in every state": free, air, dodge, guard, hit, a ledge, a wall run and a rope, each come by as in play,
  and as a checkpoint is taken; "its enemies"; "pause"; "the top"; "how it is begun"; "another class in the air": over the lava, from a ledge, a wall and a rope, in a class's move, dead, and over a gap of the test world; "the first section": every class by the driver with `world` `"tower"`, its times printed; and "elsewhere". Its towers of several sections are the first one over and over (`listOf`).
  Shots `t74-stones.png` and `t74-tower.png`.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t75.mjs node frontend/test.mjs smoke` (and `DEVICE=<id>`, which adds the Back gesture and the fit on that screen): the climbs that are kept and the question. "kept" (a climb to landing 2 with a send-back, left, read from the key; written at each checkpoint and send-back to the digit; nothing before the foot is left); "every five seconds" at 30, 60 and 120 steps a second; "a hidden page and a closed one";
  "a fresh page, before" and "a fresh page" (**the page is loaded again between them**, the harness's `reload: true` step, which plays the start again and leaves `sessionStorage` as it was: pagehide kept it to the digit, the question says `section 3 of N` and the time, carry on stands them on landing 2 with the lava waiting and the timer stopped); "start again"; "stay out" and "from every side"; "the press" (the guard, its restart, no attack or jump as play begins, the keys of the screen);
  "the pad"; "the Back gesture"; "the question fits" (every box inside the view, apart, 44 px, no scrolling); "the question goes with its world"; "the top" (best climb and the best of each section: a slower climb takes only a quicker section's time); "fifty"; "another layout and a climb that cannot be carried on"; "a damaged store" (20 ways to a broken open climb and six to a broken store, never a throw); "another class" (the class it left the foot with, one added while the timer runs, not one looked at); "storage that fails" (refused to write, to read, not JSON, written by
  a later build, which is left as it was); "not kept" (god mode on for a while and off again taints the climb, and ends one kept before it); "two pages" (this page ahead of the key and behind it); "the doorways"; "out by a doorway"; "walking in" (the move held by the keys and a controller on each of the three ways in, and by the touch stick by the doorway, as the question lets go of a finger); and "the pause and the death screens". **The tower grows to six sections by the end of its branch**, so a step that needs more puts copies of the first at the end of `DF.TOWER_SECTIONS` for its length (`wide(n)`), and the next step takes them off (`N0`); no step writes a count of sections out.
  Shot `t75-question.png` (and `<device>-t75-question.png`): look at it on the desktop and on `pixel-5`, the shortest phone, and `moto-g4`, the narrowest.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t76.mjs node frontend/test.mjs smoke` (and every device: `JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t76.mjs`): the tower as it is seen and heard. "the screen" (the five lines' texts, their colours, none of it elsewhere); "the difference" at 30, 60 and 120 steps a second, with none to show, in a practice, and the banners at the top;
  "no abilities" (every class: the tool, the ability and both, pressed and held for 2 s, change nothing, all else works, and both work again in the Yard); "dimmed"; "only what is near" (a gun of section 4 put beside a player on the foot is silent, and fires one at its time once they are at landing 4; a rope of it put there is not drawn); "signs" (the camera stays where it sees the sign and only the player's height changes); "the lava's sounds"; "a pause" (60 frames of the page);
  "still" (no bubble under reduced motion); "no room taken" (the longest texts inside the screen, apart, and under no button); "the sign and the lines" (at each landing all five lines are shown and the section's sign is clear of them); "a fallen player"; and "the dev row". Each shot also checks the frame is 120 draws or fewer.
  Shots `t76-foot.png`, `t76-lava-near.png`, `t76-lava-far.png` and `t76-down.png`: lava told from a section's floor at a glance, near from far, and every line readable. Look at `iphone-se-` and `moto-g4-` too. Enter the tower at a landing (`{ at }`) to look from it: a player moved up by hand leaves the camera behind.
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t77.mjs node frontend/test.mjs smoke` (and every device: `JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t77.mjs`): the ledger of climbs. "the lectern" (where it is and its block, last; clear of every course, doorway and walk); "opens" (Interact at it, the prompt in every edge case and at the wrong level, a tap on the prompt, a pad's button, the hall's lectern still the run ledger's);
  "the columns line up" (the section table's heads over its numbers); "an open climb of another layout" (it reads as unfinished, not open);
  "rows" (a made store of finished, unfinished, open, best, two-class and old-layout climbs, the exact texts in order, each once, Best of each layout, a best that fell out of the newest 50 shown once); "one climb" (the lines of each kind of climb with times, counts and bests, a dash where it was not reached, an old layout's sections by name or number); "empty"; "a broken store" (missing and wrong-typed fields, a class and a section named `<img>`: shown as text, no element, no error);
  "the press" (the guard and the held finger, as t34's, with the page's clock held and moved by hand so that the guard's restart is checked the same on every device); "back"; "by the pad and the keys"; and "it fits and scrolls" (no button under 44 px under touch, nothing past the sides, a list of sixty and a climb of eighty sections scroll with Back in view, and opened again it is at the newest climb with nothing left scrolled). **The tower grows to six sections by the end of its branch**: a step that needs more puts down copies of the first (`wide(n)`) and takes them off; none writes a count.
  Shots `t77-lectern.png` (the lectern's desk and book beside the doorway, the prompt over it), `t77-list.png` (the list with a climb picked) and `t77-narrow.png` (one climb, a dash for the section not reached): look at them on the desktop, on `pixel-5` (the shortest phone) and on `moto-g4` (the narrowest).
- `JUMP=1 SCRIPT=$PWD/frontend/tests/t78.mjs node frontend/test.mjs smoke` (**all of it takes about 15 minutes**: run it in the background. **`SECTION=<id>` before it asks one section alone**, `stones`, `corridor`, `bob`, `ropes`, `bridge` or `maze`, one to two minutes each for `bob`, `ropes` and `bridge`, two to three for `maze`, five for `stones` and eight for `corridor` with other tests running beside it: not the whole climbs nor "asked rightly", so run it whole before a commit): the tower's sections, each step over every one there is. "the sections": those built are **`TOWER` in `lib/course.mjs`: add each there**; "every class" (a step for each): the driver through every section from four moments of what moves (0, 2.5, 4.25 and 6.75 s, spread over the bridge's 10 s turn and the 5 and 6 s ones alike), its times, the slowest (what a section's `v` is bounded by) and its least margin to the lava (5 s or more) printed, never sent back; "the maze with a fight": each class through it with the spitter killed by light attacks, and with both husks too, three goes each with the game's chances drawn from a seed, two of which must get there, and 5 s or more to the lava; "the lava's speeds": each faster than the last and none over its bound, worked out from the times of the two steps before; "a whole climb" (Tanker and Ranger): foot to top in one climb that is kept, no send-back, the timer the sum of its sections and of the steps played, and its record in the ledger;
  "a landing is safe": stood at the middle and the corners of each for 30 s; "each can be lost": stood still on every block, each 3 m of it, whether one gets there or not, until the lava comes; "no way across" (a step for each class): a search as t73's, from all that is the way or moves in a section to all of a later one, round the corners of the walls near the landing too, then the steered flights ("The Lava Tower", what the search covers), and first "asked rightly", on a tower whose
  second section is as wide as the first, which must be got to, and on the first two sections as they once were, where the steered flights must find the way for three classes, by a stone that comes back and, with the landing counted only under the player's middle as it once was, by its rim, on the tower with section 3's first platform 0.6 m over its landing as it once was, which nobody gets to but whose nearest miss must come out under 0.5 m, and on towers where only a wall run's kick, only a rope or only the last pad's throw gets past, which must be found with the throwers and not without; "seen first": for each stream, blade and gun every metre of the way where it can hit, and how long before each hit it was in the view with no block between, the first place and the least printed (a stone that falls is left out: it shakes for 0.5 s under the feet); "the corridor": its obstacles measured beside the Yard's; "the bobbing platforms": the Tanker's jumps and every class onto the first one; "the runs": section 4's sizes beside the courses', its faces and pads, and where each class lands off the ropes and off the walls; "the bridge's times": t73's check of gusts and balls for section 5's two bridges, where each ball ends, and the blocks between that nothing moves anyone on; "the maze": its walls, doors, forks and dead ends read from the blocks alone, every way back, no husk's door opened from the way, the way walked by every class, what a wrong turn costs, and the lava coming up in every room with its distance right; "over the maze": the steered flights at its walls from all that keeps still, and flights off each door as it opens (`offDoors`), by every class at 30 and 60 steps a second, asked rightly over walls of 3.4 m, which must be climbed; "the maze's foes": asleep till their door opens, never on a landing, anew with the doors shut after a send-back or a climb carried on, gone under the lava, no score, no level made while they sleep, each class killing one with light attacks and with heavy ones; "the spitter": what it hits and what it must not, in the view before it fires, killed by every class with light attacks and with heavy ones, and the section got through with every foe there and none fought, by each class in one of five goes; "a death in the maze"; and "cost": 120 draws at most from each landing, eight ways round, and from three places of each section, four ways round, each looking up, along and down, and a step of the game 0.15 ms or less on average in each section as the Tanker goes through it (printed with the camera's too, the two under 0.3).
  Shots `t78-corridor.png` (the way in plain from the pad, a wall seen coming), `t78-corridor-in.png`, `t78-corridor-blades.png`, `t78-corridor-ledges.png`, `t78-bob.png` (five that climb to the landing) and `t78-bob-in.png` (the next one low, with room to land), `t78-ropes.png` (the pad before the block it throws onto), `t78-ropes-up.png` (the ropes in line, the block past them), `t78-ropes-walls.png` (both walls' blue bands, the block past them), `t78-ropes-end.png` (the last pad, the landing over it),
  `t78-bridge.png` (the block to climb, a cannon to each side), `t78-bridge-up.png` (the planks, a muzzle that flashes), `t78-bridge-gust.png`, `t78-bridge-rest.png` (the second bridge) and `t78-bridge-end.png` (three ledges to the landing),
  `t78-maze.png` (the front and its door from the pad, the wall at the corner), `t78-maze-fork.png` (a fork: a door to each way), `t78-maze-wrong.png` (the first wrong turn), `t78-maze-out.png` (from the porch: the ledges, the landing and the spitter) and `t78-maze-ledges.png` (the spitter about to fire).
- `FIGS=rigged JUMP=1 SCRIPT=$PWD/frontend/tests/t50.mjs node frontend/test.mjs hub`: the rigged Tanker's
  jump among its other steps (`characters.md`, "Clips and moves"): the air and the landing
  on clips with the root at `p.y`, hanging and climbing on the fallback with the hands at
  the edge and the root where the block figure is drawn. `t50-sheet` with `JUMP=1` takes
  their shots.
- `frontend/tests/lib/jump.mjs` is the set-up the jump's scripts share: `jstep`, whose
  body has `world(list, opts)`, `at`, `tap`, `down`, `up`, `run`, `near`, `all` and `onScreen`.
  `frontend/tests/lib/course.mjs` adds the test world's helpers and the driver, for t60, t61, t73, t74, t75, t76 and t78.
- `SCRIPT=$PWD/frontend/tests/t26.mjs node frontend/test.mjs hub`, the step "the moves'
  numbers have steppers": a stepper for each of the seven (a minus, a plus and the number),
  a step and a click changing the table at once by its own step, a reload (`devTuneLoad`)
  keeping it under `dungeon-raze.movetune` and the jump's own under `jumptune`, the line
  listing the moves after `climb` with a moved one starred, a range kept and bad kept data
  ignored, and "Reset the numbers" putting back the moves with the jump's and keeping nothing.
- `node frontend/tests/t26-build.mjs` opens the release page with a save a jump build
  wrote: as it is, with the jump on and that save's keys; with `jump=0`, with no
  jump showing and Dodge on Space. It also checks that only the plain build has
  the jump's menu and tuning, the moves' too.
- t55's step "no bar in co-op" needs a plain build, as it fakes the co-op run
  with the dev file's `coopSolo`. Its other steps pass on a release build.

## Known problems

- `blockPush` gives up at the first pass that would take the middle across
  another block: 253 of 30,392 overlapped starts were left inside a block.
- `blockWalk` does not shorten a refused step, so a body stops up to 0.41 m short
  of a block in a tight spot (0.25 m parts).
- `blockWalk` asks only blocks, so a gap between a block and a cave wall is not
  held shut (no world has one).
- `blocksLine` costs about 0.5 ms a line along 30 or more joined blocks.
- The camera costs 1.2 to 1.7 ms with 400 blocks all near the lens. What the
  see-through discard costs on a phone is not measured.
- Since the camera's tuning (`CAM_STICK`, `CAM_TURN`, `CAM_LAG`) the lens is inside
  a block for more frames in all; the longest stretch is still 30 frames.
- `shotMeets` does not ask `p.air`: a player whose feet are still within `BLOCK_EPS`
  of the level a shot was fired on, as at the take-off of a jump, is hit as on the
  flat.
- `rigFlight` holds the take-off crouch while `vy` is over `leapV()`, as `airPose`
  does.
- `devTune(key, 0)` steps the number up, as `devTune(key, 1)` does.
- The dev menu builds a whole test world (`genCourse()`) and a whole Yard (`genYard()`) when it loads, only to read
  the courses' names.
- The course `rise` ends 0.6 m from the edge of the world.
- With the jump off in a world of blocks, the player's shots no longer stop at the
  floor (none can reach it there).
- Latent, as no world has them: `respawn` stands the player at the world's `spawnY`,
  not on what is under the checkpoint; an enemy spawned under a slab with no `lv`
  of its own is put on the slab's top (`supportAt(w, x, z, Infinity)`).
- t59's 4 m case of the swing step cannot see a swing: it counted none on every
  version of the camera it was run on.
- A rider lifted into a still block above is not counted as squeezed:
  `courseSqueezed` skips blocks going up, as they carry the feet. No course has a
  still block over a lift's way.
- About 1 in 450 runs through tidy random blocks kept the camera within 0.3 m of a
  block for 0.37 s, over the 0.3 s, along a 4.6 m one the player moved past. Accepted
  as it is. With the least distance (`CAM_LEAST`) the camera may rest in such a place.
- **The view still swings up and down by a wall 2.2 to 3.5 m high.** About 0.5 to
  2.5 m from one there is a line: on one side the view looks over the wall, on the
  other it stays level at 2.2 m in it. Crossing that line turns the view by 0.5 to
  0.65 rad, and the distance goes from 5.6 to 2.2 m. `CAM_STICK` widens the line and
  `CAM_TURN` slows the turn. Left: in random worlds a swing of 0.2 rad or more about
  every 8 s (7.4 a minute), 10 a minute locked on and circling, 14 to 16 moving about
  by a 2.2 to 3 m wall. Going 0.5 m to and fro, it swings over and over in 29 of 153
  places beside a 2.2 m wall, 5 by a 2.6 m one. t59 counts these. Backing up to such
  a block, the view goes up to look over it, then comes back down and in.
- With a wall about 1 m thick or less at the player's back, the camera is past it and
  a fine mesh of the thinned wall covers most of the screen while they stand there.
- A world's edge or rock behind the player stops the camera at once, by any distance.
- The outer edge of a world of blocks is the end of its floor, with no wall drawn.
- A light grapple yanks a target on another level, but only to the edge of its own
  level ("Enemies on their level").
- Blink, the rifts and the reel ask lines of the body's middle (`bodyPasses`) or a
  column at each step (`colClear`): a block beside the way, within the body's radius
  of Blink's line, does not stop it, as long as the end has room.
- A cave-in thrown within `CAVEIN.thick` of an edge, across the throw, still hangs
  over it, and its rock stands there at every height.
- **The shield of a block is not everywhere.** Nova's burst spares a husk under a
  slab (`burstSees`), but a cloud against enemies (`cloudsUpdate`) and an enemy's
  burst or cloud against the player ask no line, so a bloater bursting on a slab
  hurts a player under it, and a sticky bomb its thrower behind a wall of blocks.
- A shot of the player's starts 0.7 m ahead of them (`fire`), so flush with a wall of blocks
  thinner than 0.25 m it starts behind it. No world has one so thin.
- **Levels are coarse and fixed.** A level's walls are the blocks reaching into
  `lv` to `lv + JUMP.body` (1.8 m), so a brute (2.8 m) walks under a slab 2 m over its
  level. Its field is made once, so rubble (the Sapper's cave-in) written into the
  world's field later is not in it. A floor of two heights is taken as flat (asked at
  the grid's middle); no world has one.
- **`canReach` does not ask whether the ground connects.** It asks only whether the
  player stands within reach of ground of the enemy's level, not whether that ground
  is the ground the enemy stands on. A player on a block beside another of the same
  height, or by a wall the enemy cannot get round, counts as reachable: the enemy
  waits at the edge of its own ground, hunting, and never takes cover.
- An enemy that cannot reach the player still winds up and swings at one over it,
  until it takes cover. The cover spot is a grid point: by a block or a wall a body
  may stand closer and be hidden where no grid point is.
- Effects of D types and bosses drawn in `07b` to `07f` (a siren's song, the Pale
  Mother's) and the boss's slam rings (`G.rings` without `y`) know nothing of `e.lv`;
  none of them is ever put in a world of blocks.
- With a layout in use and a custom set remembered, a save made while the jump is
  off drops the jump's button from the remembered set. It comes back on Cross or
  A, or unbound if the set uses that.
- With the jump on, Dodge on B and Interact on Space with nothing else on G
  reads as the plaques release's pair at the next load, as it does without the
  jump, and Interact goes back to G.
- With Jump unbound (a pad set from before the layouts that uses Cross), How to
  play's line and the hint line call its key "Unbound", as the Controls screen
  does.
- **A jump pad throws only a player who comes onto it by a step or a landing**
  (`fallStep` asks `s.b !== p.on`). Blink and Grapple put the player on the ground with
  `standHere`, which sets `p.on` to what is under them, so one put on a pad by them stands
  on it and is not thrown. One who spawns there, comes back to life there, changes class
  there or comes out of a rift onto it is thrown at the next step: `heightClear` (spawn,
  respawn, `setClass`) and a rift sets `p.on` to `null` or to the block it went in from,
  so the pad is walked onto. No world has a pad where any of these puts a player.
- **A runnable face must be one block.** A wall of touching runnable tiles ends a run at
  the end of a tile (`wallPlace` asks the run's own block), and `wallSame` takes the next
  tile for the same wall, so it is not caught in that chain either: the run stops there.
  The test world's runnable faces are each one block, none touching another (t60).
