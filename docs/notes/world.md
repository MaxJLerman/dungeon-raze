# World, field, rock and water

## World (`genWorld` in `03_world.js`)

- A scalar field `F` is sampled on a one-unit grid. Positive means walkable,
  and the value approximates distance to the nearest wall.
- `world.fieldAt(x, z)` reads it with bilinear interpolation. This single
  function drives collision, line of sight, camera collision and spawn checks.
- `world.resolve(obj, radius)` pushes anything with `x` and `z` back inside the
  walkable area. `world.los(ax, az, bx, bz)` tests line of sight. The hall
  also has `losHigh`, the same test over a field of its walls, frames and
  pillars only, for its labels (`zones.md`); no other world has it.
  `losHigh` ignores rock: rock is written into the walkable field only,
  so rubble does not hide a label.
- **The shape a generator returns.** `genWorld`, `genHub`, `genSewer` and
  `genGrove` return the same fields, with empty arrays where one has no
  meaning, so that code reading `G.world` needs no zone check
  (`zones.md`). The hall adds three: `labels` (a world of blocks has them
  too), `lectern` and `losHigh`. Readers must guard them: `G.world.labels || []`,
  `G.world.lectern` checked before use (`lecternAt`), and
  `w.losHigh || w.los` (`labelSeen` in `08_hud.js`).
- **Two fields for height** are on every world: `blocks`, its solid boxes (`[]`
  but in a world of blocks), and `floorAt(x, z)`, the height of its floor (0 but
  there). `blockWorld` (`03h_blocks.js`) makes a world of blocks, of the same
  shape with `labels`, `spawnY` and `blockT` added. Every world also has
  `ropes`, `[]` but in a world of blocks given some (`blockWorld({ ropes })`,
  `{ x, y, z, len }` each: the top it hangs from and its length), for the rope
  swing (`height.md`, "Air moves"), and `hazards`, `[]` but in a world of blocks
  given some, what only hits or pushes the player (`height.md`, "Obstacle
  pieces"). Read all four only as
  `height.md` says. `levelOf(w, lv)` makes the ground at one height a field of
  its own, for an enemy on it, kept on `w` as `w.levels`; with no blocks it is
  `w` (`height.md`, "Enemies on their level").
- **Four fields the Grove brought** are on every world: `heart` (`null`
  but in the Grove, where it is the heart glade, `{ node, x, z, r }`),
  `stalks` (`[]` but in the Grove, its solid columns,
  `[{ x, z, r }]`), `props` (`[]` but in the Grove, its scenery,
  `[{ kind, x, z, r, h }]`, `grove.md`) and `sounds` (`null` but in the
  Grove, `"grove"`, which `groveSoundsUpdate` reads).
  `boss` may be `null` too (the hall): `update` then keeps `G.inBoss`
  false. The Grove's is its heart glade's node, the Pale Mother's chamber
  (`grove.md`).
- Walls come from marching squares on the same grid, so what you see matches
  what you collide with. Floor and ceiling are sheets over the same cells.
- `world.route(ax, az, bx, bz, rad)` finds a walkable route for a body of
  that radius by searching the same grid. It returns the points to walk to in
  order, not including the start, or `null` when there is none. It lives in
  `fieldFns`, so the hall has it too. `world.path` is something else: the
  list of chamber ids from the start to the boss.
- The ceiling height at a point is `world.ceilAt(x, z)`. It is not one
  number per world, nor a function of z alone: the hall's is 7 over the
  hall, 4 over the library's corridor and 4.6 over its room (`zones.md`),
  a step at each door, and the drawn ceilings match it. The camera (`camUpdate`) stops short of it, and
  the HUD hides a label whose line from the eye passes above it. Readers
  take it at the point they ask about and assume nothing about its shape.
- **The camera against the world** (`camUpdate`, `09_main.js`). It sits on
  a line back from a pivot at eye height, and `camReach(w, vx, vz, yaw,
  pitch, D, py)` says how far: the furthest of 32 samples with room for the
  camera (`CAM_ROOM`, 0.4 m from rock, the vault and the floor) that the
  line reaches without passing through any of them (`CAM_SIGHT`, 0.05 m),
  never under `CAM_MIN` (0.6 m). Only the camera's own spot needs the
  room. Until 2026-12-09 every sample had to have it, so a wall beside the
  pivot pulled the camera in to 0.6 m in one frame with nothing between
  it and the player: walking each route to the boss with the camera
  turning after the player, 27 times in caves 1 to 6 and 22 in sewers 2,
  5, 9 and 11. The pivot is `CAM_SHOULDER` (0.6 m) to the player's right
  when `camShoulder` says so: when that point has 0.5 m of room and its
  line reaches as far as the line from the player's centre. Otherwise it
  is the player's centre: a corner on the right cut the shoulder's line
  where the centre's ran clear, and that was every remaining dive.
  `cam.so` slides to the wanted offset (rate 10 in, 2.5 out). When the
  offset on its way would pull the camera in where the wanted one would
  not, it steps toward the wanted one at once, by the least of six steps
  that keeps the distance. The distance still drops at once when it
  must, as the player must not be hidden, and grows back at rate 5. On
  the same walks the camera now stays 4.02 m or more behind the player
  (it reached 0.6 m before). Turning a full circle on the spot every 4 m of the
  route, moves of over 1 m in a frame fell from 272 to 208 (caves) and
  299 to 222 (sewers); what is left is a wall really behind or between
  them. `frontend/tests/t22.mjs` places its culling views with `camShoulder` and
  `camReach`, so the two cannot drift apart.
- **The camera at a height** (the jump, `height.md`). `camReach` and
  `camShoulder` take `py`, the height the pivot's 1.62 m is over, and `camUpdate`
  gives them `cam.py`. `camFollow` moves that: to the feet's height on the
  ground, and in the air to the level they left until they are `CAM_UP` (1.5 m)
  over it or `CAM_DOWN` (0.3 m) under it, at rate 12 and never further behind than
  `CAM_LAG` (0.07) of the camera's distance, or a long fall takes the player off
  the screen. On a rope (`height.md`, "The rope") the level is where the feet
  hang straight down (`ropeRestY`), so a swing's rise is followed only past
  `CAM_UP`, as a jump's is. Nobody in the air: it is 0 and the camera is where it
  always was.
- **The camera among blocks.** With `G.world.blocks` empty none of this runs, and
  the camera is the same to the last bit. Three rules:
  - **It has a place to rest, worked out from where the pivot is now**
    (`camRest`). Blocks are walls there: it is `CAM_ROOM` (0.4 m)
    from every one, with a clear line to the eye (`camReach`, to the centimetre
    among blocks), but for the least distance below.
  - **It goes there at a capped speed** (`camEase`): the distance by `CAM_PULL`
    (25 m/s), the view's raise or lowering `cam.tilt` by `CAM_TURN` (2.5 rad/s, since the block is thinned out on the way; at 5.4 it swung further),
    the pivot's height by `CAM_RISE` (8 m/s) beyond the player's own
    (`camFollow`). So nothing can make it jump, and **nothing is foretold. Do not
    add a look ahead:** two rounds of one brought a new fault with each cure.
    Anything new that moves the camera here must be capped too.
  - **On its way it may pass behind or through a block, and that block is thinned
    out** (`rendering.md`, "Blocks"). `cam.thin` is how far, 0 to 1.
  - **No block brings it nearer to the player than `CAM_LEAST` (2.2 m).** The design's
    "may never dive at the player's back" comes before "blocks are walls". With one
    too tall to look over close behind, it rests in that block, or past a thin one,
    which is thinned out. So the 0.4 m and the clear line hold only where blocks leave
    it 2.2 m. Rock, the vault, the floor and the edge of the world still bring it in.
  - The pitch at rest is the player's own where no block cuts the distance, else the
    one, of that and every 0.05 rad from -0.3 to 1.3, with the most distance (2.2 m
    at least) less `CAM_OVER` (5.6 m) for a radian up or `CAM_UNDER` (2.4 m) for one
    down. So the view goes up over a low block behind, by about 0.6 rad at most, and down
    under a slab, and stays as it is before a tall wall. Scored without the least
    distance it flew up to look over a 6 m wall in a turn, and back down.
  - The pitch it rested at the frame before (`cam.aim`) counts for `CAM_STICK` (1.5 m)
    more. At 0.5 the view swung up and down beside a wall 2.2 to 3.5 m high as the
    player went to and fro, a swing every 4 s in random worlds. At 2 it stayed up in
    a slab over a player who looked down. Some swing is left (`height.md`).
  - The player's own look up or down is followed at once as far as the place allows
    (`cam.seen`), or a look down under a slab takes the camera up into it first.
  - The floor and rock still stop the camera at once, as they are not thinned out.
  - `cam.pitch` stays the player's own and `cam.tilt` is added. Every number is a
    first guess. What it costs and what it cannot do are in `height.md`.
- **Rock.** `world.addRock(ax, az, bx, bz, r)` writes a capsule of rock into
  the field and returns an id; `removeRock(id)` and `clearRocks()` take it
  out again. `fieldFns` keeps a copy of the base field on the first rock, and
  each point a rock covers (its box grown by `ROCK_PAD`) holds the least of
  the base and every live rock's distance, so overlapping rocks do not open
  each other. This is how the Sapper's rubble and the crocodile's fallen
  ceiling block movement, sight, routes, shots and the camera, and how the
  Warden for two's seal closes its chamber (24 capsules of radius 1.4 m on
  a circle of radius 12.5 m round `world.boss`, `sealRing`, `coop.md`;
  laid on big caves 1 to 40 it lets no body of 0.4 past 12.5 m and leaves
  room for one of 0.45 at 10 m on every heading). **Rubble is only ever a change to the field.** Never
  give a reader of the field a rubble check of its own.
  In the cave, `ceilAt` is worked out from the field, so the ceiling the
  camera collides with drops near rubble while the drawn ceiling stays put.
- Spawn packs are chosen by a chamber's distance from the start, from
  `CAVE_PACKS` (the big cave adds two to its own copy; the Grove takes
  their sizes for its placeholder spawns, `grove.md`).
- **Shared builders.** `planGraph(Rn, o)` makes the jittered grid of rooms, the
  spanning tree and the loop edges; `linkGraph(nodes, edges, start, boss)`
  sets adjacency and depth and returns the path; `marchWalls(F, minX, minZ, W,
H, seg)` runs marching squares and calls `seg` for each wall segment. `genWorld`
  and `genSewer` both call them. They consume `Rn` in a fixed order, so a seed
  gives the same cave as before the sewer. `frontend/tests/t22.mjs` holds hashes of
  caves 1, 7 and 99 and fails if `genWorld` changes.
- **Water.** A second layer on the field's grid, `Wt`, 0 dry to 1 water.
  `world.waterAt(x, z)` reads it bilinearly like `fieldAt`, and is 0 off the
  grid and in the cave and the hall. `world.bodyAt(x, z)` is the id of the
  connected body of water at the nearest grid point, or -1. `world.bodies` lists
  the bodies (`{ id, room, n, x, z }`: room id, grid points and a centre; empty in
  the cave and hall). `fieldFns(F, minX, minZ, W, H, Wt)`
  builds both. **Water blocks nothing.** It is not rock: collision, sight,
  routes, shots and the camera ignore it. **Read water only through `waterAt`
  and `bodyAt`.** Never test whether the world is the sewer to decide whether
  something is wet; `genWorld`, `genHub` and `genSewer` all return both
  functions, so no reader needs a zone check. `genSewer` also returns `F`,
  `Wt`, `bodyIds` and `pillars` (`{ x, z }`, each a pier's centre) for
  tests; game code does not read them.
- `world.grates` lists the grates and pipe mouths in tunnel walls
  (`{ x, z, yaw, kind }`, `kind` being `"grate"` or `"drain"`, for the drain grabber), `world.wallTunnels` the boss
  cavern's high wall outlets, and `world.shafts` its light shafts. All three
  are arrays on every world, empty in the cave and hall.
- **Pieces and `cut`.** Every world has `pieces`, `pieceGrid`, `pieceAt` and
  `cut`, a number of metres: how far a piece can see, which `visiblePieces`
  (`03e_sewerview.js`) reads from the world. The small cave and the hall
  have no pieces (`pieces: null`) and `cut: 0`; the sewer's is
  `SEWER.piece.fog / ENV_SEWER.fogD` and the big cave's
  `SEWER.piece.fog / ENV_CAVE.fogD` (71.5 m). `cutPieces(o)` in `03e` is the one
  routine that cuts a mesh into pieces. It takes
  `{ nodes, edges, F, W, H, minX, minZ, P, C, M, los }` and what makes it fit a
  world: `roomBox(n)` (`[x0, z0, x1, z1]` holding room `n`), `inRoom(n, x, z)`
  (above 0 where the point is in room `n`), `line(e)` (a tunnel's polyline of
  `{ x, z }`), `runs` (polyline segments to a piece), `reach` (how far from its
  polyline a tunnel's cells are looked for), `pad`, `sample`, `edge`, `cut`
  and `sees` (default true). It returns `{ pieces, pieceGrid, pieceAt, pos,
  col, mat }`. `M` may be `null`, and then `mat` is `null`. With `sees: false`
  no sight line is cast and every piece's `sees` is `[]`. It touches `R`
  nowhere, so the host copy can build pieces. The sewer calls it through
  `sewerPieces` (see `sewer.md`).

## The big cave (`genWorld(seed, true)`)

The cave for two players: 36 rooms on a 6 by 6 grid. `world.big` is `true`
on it and `false` on every other world (the small cave, the hall, the
sewer). Game code does not branch on it; it is for tests and the dev build.
Unlike the small cave it is drawn in pieces (below).

- **When it is built.** Only when a caller passes `big`; nothing reads
  `NET` to decide. A co-op cave built for two is the big cave: the host's
  `build` settles `S.n` first and calls `newRun(seed, gid, S.n === 2)`,
  and a page's `coopBuild` calls `enterCave(d.gate, seed, d.n === 2)` from
  the world description (`coop.md`, "A dungeon for two"). Tests build it
  with `DF.newRun(seed, "cave", true)`. The single-player game never passes
  it.

- **What differs.** Only these; every branch on `big` leaves the small cave
  drawing from `Rn` exactly as before (t22's hashes of caves 1, 7 and 99).
  The room options are `CAVE_PLAN` with `GX` and `GZ` 6, so rooms, spacing,
  jitter and the start's and Warden's radii are the small cave's. The order
  of the steps that draw from `Rn` is the small cave's too: layout, tunnels,
  dressing, crystals, packs, posts.
- **The redraw rule.** `bigCaveGraph(seed)` (on `DF`) plans draw `k` = 0, 1,
  2 ... from `rng(seed + k * 7919)` and keeps the first whose route (the
  `path` from `linkGraph`) holds at least 10 rooms, the start and the boss's
  counted. Diagonal tunnels can cut a 6 by 6 route to 8 rooms. Draw 8 is
  made with `diagP: 0`: with no diagonals a route has to cross 5 columns and
  5 rows one room at a time, so it holds at least 11 rooms and the loop
  always ends there. It returns `{ Rn, nodes, edges, start, boss, path }`,
  `linkGraph` applied, and `genWorld` carries on drawing from that `Rn`.
  A rejected draw's nodes are thrown away with it, so their `adj` and
  `depth` never reach the kept layout. Over seeds 1 to 200: 143 seeds took
  the first draw and the most was 6; routes of 10 rooms (136 seeds), 11
  (60) and 12 (4).
- **Dressing** is doubled with the area: 920 floor rocks in 18,000 tries,
  1,040 stalactites in 18,000, at most 116 crystals in 28,000. The 12.5 m
  spacing and the red within 40 m of the boss stay. Every one of seeds 1 to
  200 reaches 116 crystals.
- **Rest points.** The start; then route rooms 4, 7, 10 ... (`path[3]`,
  `path[6]` ...) while the index is at most `path.length - 4`; then
  `path[path.length - 2]`. No two are neighbours on the route, and a route
  of 10 to 12 rooms has four. They are built and marked as the small cave's
  shrines, so a rest room holds no pack.
- **Packs.** The small cave's six, then `brute, brute, spit, husk, husk` and
  `brute, brute, spit, spit, husk, husk`. `deepest` is the greatest `depth`
  of a node whose `kind` is still `"room"` once the rest rooms are marked
  (no boss room, no rest room). A room's index is
  `floor((depth - 1) / (deepest - 1) * 7)` (0 when `deepest` is 1) plus the
  small cave's `(Rn() * 2) | 0`, clamped to the table. So rooms at depth 1
  hold two husks or two husks and a spitter, and the deepest rooms a
  two-brute pack. Tunnel posts and the Warden are the small cave's. Over
  seeds 1 to 20 one player meets 119 to 152 spawns (Warden and 19 to 32
  tunnel posts counted), and the most common pack is in at most 42% of a
  cave's pack rooms (seed 7).
- `newRun(seed, gid, big)` hands `big` to the generator only for a gate
  with `big` in `GATES`, the cave alone today (`zones.md`); the sewer
  ignores it.
- **Pieces.** Drawn whole it is 179,663 to 210,583 triangles over seeds 1 to 200; the limit for any
  frame is the whole of cave 99 (81,835). So `genWorld` hands it to
  `cutPieces` with `CAVE_PIECE = { runs: 6, reach: 6, pad: 3, sample: 3,
  edge: 2, slack: 0.5 }`: each room's circle (`n.r - Math.hypot(x - n.x,
  z - n.z)` and the box round it), `e.pts` as a tunnel's line, `M: null`,
  and as `los` a sight line that marches as `world.los` does (0.8 m steps)
  but is blocked only where `fieldAt` is below `-CAVE_PIECE.slack`.
  `world.los` itself is unchanged. It returns the cutter's `pieces`,
  `pieceGrid`, `pieceAt`, `pos` and `col`; `mat` stays `null`. The small
  cave never reaches the cutter, so t22's hashes stand.
- **Why the slack.** With `world.los` as the sight line (walls where the
  field is below 0.05) a view could see past a corner that no pair of
  samples cleared: t31's sight step misses on seeds 5 and 13 (three views,
  a walkable point 42 to 43 m off in a piece not listed), and 11 views in
  118,824 over seeds 1 to 24 miss. Denser samples (`sample: 2`, `edge: 1`)
  cost four times the sight lines and did not cure it (the plan's trial).
  Counting walls half a metre thinner did: no miss in 118,824 views over
  seeds 1 to 24. It only lengthens the lists; the triangles stay well under
  the limit.
- **Measured** (headless Chromium on this machine unless said): 165 to 218
  pieces over seeds 1 to 200 (184 on seed 99). Over the sight step's 22,384 views on six seeds
  the worst listed 57,980 triangles and the average 28,275; the most a real
  frame drew along the route of seeds 1, 7 and 99 was 28,073. A build
  (`newRun(11, "cave", true)`) takes about 700 ms, nearly all of it the sight
  lines.
- **The co-op host skips the sight lines.** It passes
  `sees: !COOP_HEADLESS_HERE`, so in the host copy every piece's `sees` is
  `[]` and the build takes about 60 to 120 ms in Node. The host never draws, and
  `pos` is sorted the same either way, so the checksum agrees with the page.

## Tests

- Run `frontend/tests/t20.mjs` after any change to `fieldFns` rock or the Sapper's
  cave-in: `SCRIPT=$PWD/frontend/tests/t20.mjs node frontend/test.mjs smoke`. It checks rock
  on a hand-built corridor, then cave-ins in a tunnel of cave 99.
- Blocks, `floorAt` and the camera among blocks are held by the jump's scripts,
  run with `JUMP=1` (`height.md`, "Tests"): `t56` the blocks' functions and
  fields, `t59` the camera, `t60` the test world, `t64` a level's field.
- Run `frontend/tests/t5.mjs` after any change to cave generation and `frontend/tests/t6.mjs`
  after any change to classes or combat rules.
- Run `frontend/tests/t31.mjs` and `frontend/tests/t22.mjs` after any change to the big cave:
  `SCRIPT=$PWD/frontend/tests/t31.mjs node frontend/test.mjs smoke`. t31 checks 36 rooms all
  reachable, the route over 200 seeds, the rest rule, the packs, the tunnel
  guards, the crystals and that `big` is for a gate with `big` only (the sewer ignores it); then the pieces:
  every triangle in one piece, every walkable point in sight of a camera
  in a listed piece (seeds 1, 5, 7, 13, 42 and 99, about a minute), no
  view's list and no drawn frame over cave 99's whole count, a player
  moved across the cave drawn where they stand, the camera outside every
  piece, the build time (under 2 s, aim 800 ms) and a `GOLD` of the mesh,
  route, spawns and pieces of seeds 1, 7 and 99. t22's first step proves
  the small cave did not move. Look at `frontend/shots/t31-start.png`, `t31-room`,
  `t31-tunnel` and `t31-boss` beside `frontend/shots/t22-cave99.png`; `t31-map` and
  `t31-map-big` (the whole map seen; also as `iphone-se-t31-map` with
  `DEVICE=iphone-se`); `t31-far` (the longest clear view across a room into
  a tunnel: nothing may appear at the cut); and `t31-bend-1` to `-3` (round
  the sharpest bend clear of any room, across a piece's edge: no wall,
  floor or ceiling may be missing).
