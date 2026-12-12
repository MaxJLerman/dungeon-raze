# Zones, game state and menus

## Zones (`06_game.js`, `03b_hub.js`)

- **Gates.** `GATES` (in `03b_hub.js`) lists every gate, `{ id, rank, name,
  live, two, big }`, in rank order and arch order within a rank, four a
  rank: 24, of which only `cave` and `sewer` (both E) are `live` and only
  `cave` is `two` (built for two) and `big`. `id` is the key in saves,
  records and the wire; `rank` is one of `GRADE_IDS`; `name` is what the
  gate's question and the dev menu show. `gateDef(id)` is the entry or
  `null` (an own-property lookup: `"__proto__"` is null), `rankGates(rank)`
  a rank's four in arch order. The entries are plain objects: a test may
  set one `live` and must put it back. `GRADE_IDS` and `GRADES` stay, as
  the ranks and their colours (`GRADES[r].name`, "E-rank gate", is only
  the label of an arch with no gate, as a test's list of arches can have;
  an arch's label is its gate's `name`, **Labels**).
- `G.zone` is `"hub"` for the hall, `"cave"` for every gate's run, the sewer
  included, or `"course"` for a world of blocks (`enterBlocks`, `height.md`).
  **Ask for the zone you mean:** not the hall is no longer a dungeon. `"course"`
  has no run and no run timer, records nothing and asks nothing on leaving, shows
  no minimap and no score, and has none of the hall's prompts or refills. It
  clears `G.gid` and `G.grade`, so Return to base there leads to the hall's own
  start, and `respawn` starts the same world over (the test world: the course the
  player was in, `courseReset`). `G.course` is the test world's own state
  (`{ at, rise, trap }`), `null` in every other world and cleared in `resetRun`
  (`height.md`). Its fight course makes its own enemies (`courseFoes`), with no
  `slot`, so they score nothing. `G.gid` says which gate (an id of
  `GATES`) and `G.grade` its rank (`newRun` builds `G.edef` from it and
  `turnLimit` reads it: `enemies.md`, **Ranks**); both are the gate last entered, set by
  `newRun` and not cleared in the hall or by `resetRun` (`toBase` and the
  co-op host read `G.gid` there). `G.gate` is something else: the exit gate
  over a dead boss (`openGate(at)`, at `G.world.boss` unless told; in the
  Grove the heart glade's middle, where the Pale Mother stood, `grove.md`).
  `G.world` holds whichever world is active, and nothing
  else is kept loaded.
- `enterHub(fromGate, coop = false)` builds the hall and puts the player at
  the start, or 3.5 m in front of the arch whose `gate` is `fromGate`
  (`portalFront(q, 3.5)`), facing the way the arch does: into its room, but
  only when that arch's rank mouth is open in this hall: a gate whose rank is
  sealed (the dev menu's Enter a gate before E is cleared) has its arch behind
  a sealed mouth, and the
  player is put at the start instead (t8). It uploads the hall's mesh after `resetRun`, with a book for
  every record appended (**The books**, below). With `coop` true it builds
  the co-op hall (`genHub(true)`) and
  does not end co-op: that is a co-op world swap (`coop.md`). `enterCave(gid, seed, big = false)` calls
  `newRun(seed, gid, big)` and says the gate's name and rank as the banner
  ("THE CAVE · E-RANK"); `seed` defaults to a random one.
  `newRun(seed, gid = "cave", big = false)` throws `unknown gate` for an id
  with no `gateDef`, records `G.gid` and `G.grade` (the rank), sets the air
  from `GATE_ENV[gid]` (the cave's when the gate has none), builds the world
  with `GATE_GEN[gid]` (`genWorld` when the gate has none: a gate not built
  yet gets the cave, as the dev menu shows), and hands it `big` only for a
  gate with `big`, so `big` builds the big cave (`world.md`) and any other
  gate ignores it; it turns the audio echo on for a world with `sewer: true`
  and starts the run, setting `G.run.gate` (the gate id), `G.run.rank` and
  `G.run.coop` after `resetRun` (`score.md`). It is what the cave and sewer
  tests call, with `"cave"` or `"sewer"`. `GATE_GEN` and `GATE_ENV` live in
  `06_game.js`, not beside `GATES`, because `ENV_SEWER` is declared there.
- `genHub()` returns every field `genWorld` returns, with empty arrays where a
  field has no meaning, plus `hub: true`, `portals` (the arches), `mouths`,
  `dummySpot`, and the
  library's `lectern`, `labels` and `losHigh` (below). Keep it
  that way: code that reads `G.world` has no checks for the hall. Only a world
  of blocks has `labels` too: readers use `G.world.labels || []`.
  `genHub(true)` is the co-op hall, built from `hubArches(true)` and
  `hubMouths(true)`; a test may pass a list of arches in place of the flag
  (the mouths are then the solo hall's).
- The hall and the cave share `fieldFns` and `meshSink` in `03_world.js`, so
  both collide and pack triangles the same way.
- The hall is centred on the origin with north at +Z. The player starts facing
  +Z, so E, at +X, is on their left.
- **Arches and mouths.** A portal is an arch, `{ x, z, yaw, rank, gate,
  open }`, listed in `hubArches()`: one for each gate, 24 in `GATES`' order,
  four in each rank's room (**The rank rooms**, below), `open` being
  `archOpen(gateDef(gate), coop)`. `world.portals` holds them, so the entry
  check, `drawPortal`, the labels and `enterHub`'s return point walk the
  arches with no other change. The position is a point on the floor
  `PORTAL_WALL` (1 m) in front of the wall the arch stands against and `yaw`
  faces into the room. The frame, its collision block, floor ring, glow,
  light, label and return point are all built from the entry. Its opening
  sits `PORTAL_IN` behind the position, and stepping within `PORTAL_R` of
  the opening of an open one asks before the trip (**A gate asks first**,
  below). A mouth, `{ x, z, yaw, rank, open }` from `hubMouths()`, is where
  a rank's corridor leaves the hall's north wall: six, in rank order, E at
  +X, each at `z` 16 facing into the hall (`yaw` PI), `open` being
  `rankOpen(rank, coop)`. `world.mouths` holds them. A mouth is built as a
  frame is, from its entry, but wider (`MOUTH` in `genHub`: the opening is
  the corridor, 3 m wide and 4 high, where an arch's (`ARCH`) is 2.4 by
  3.4): an open one is passable, the field carved through it by its
  corridor and only its two posts solid; a sealed one is bricked up, dark
  behind, and solid from its face 2 m back, as a sealed arch is. Both show
  their rank's letter (**Labels**). The trip is
  `startTrans` (in a co-op run `NET.onPortal`, `coop.md`), which fades out, swaps the world at full black and fades
  in. The transition is advanced by `update`, which does nothing else while
  `G.trans` is set, so `DF.sim` drives it in tests. `G.trans` is `{ t,
  swapped, gate }` (a gate id), or `{ t, swapped, swap }` for a transition that makes
  its own world (a co-op world swap, `coopTravel`): at full black
  `transUpdate` calls `swap()` in place of `enterCave(gate)`, and a `swap`
  that returns false has left the world for good (co-op ended), so the fade
  stops there with `G.trans` null and `G.fade` 0. `RM` (reduced motion) is
  a `let`; `DF.setRM(on)` sets it for a test.
- **A gate asks first.** The portal check at the end of `update` calls
  `gateAsk(q)` for the open gate the player stands in: `G.ask` is `{ gate,
  yaw }`, the portal's gate id and facing, and `G.state` is `"enter"`, whose screen the frame loop shows (core
  has no DOM, as with the win screen). The check does nothing while `G.ask`
  is set, and asks only while the state is `"play"`: in a co-op run
  `update` runs under a pause or a menu too, and there the question waits
  for play to come back. `gateAnswer(yes)` is the answer, and does nothing with none
  asked: it clears `G.ask`, puts an `"enter"` state back to `"play"`, and
  then yes is the trip (`startTrans(gate)`, or `NET.onPortal(gate)` in a
  co-op run) and no throws the player out of the arch, `startDodge(sin yaw,
  cos yaw, 1, true)`: a free dodge of the class's full distance the way the
  gate faces, whichever way they walked in, with their facing, their lock
  and `cam` left alone. The shortest dodge (3.8 m) is longer than the
  circle is deep, so it lands outside. No also sets `G.askOff`, which keeps
  every gate from asking until the player is outside all of them, where
  the check clears it. A co-op page that may not ask (`NET.asks()` false:
  a friend's, or the host's page with a trip asked for) goes to
  `NET.onPortal` as before, asked or not. The exit gate over a dead boss
  (`G.gate`) asks nothing. A test that walks into a gate answers with
  `DF.gateAnswer(true)`.
- `resetRun()` clears everything that must not cross a world swap. It
  clears `G.ask` and `G.askOff`, and an `"enter"`, `"abandon"` or
  `"ledger"` state goes back to `"play"`, so a world that goes under a
  gate's question, the leaving question or the ledger takes it with it.
  Add new
  per-run state there. It clears `G.blots`, the ink blots (`grove.md`;
  `respawn` clears them too), and `G.inBoss`, the flag for the player being
  inside the boss chamber, `G.chunks`, the crocodile's falling ceiling
  (`respawn` clears it too), `G.waves`, the Warden for two's aftershocks
  (`respawn` empties it too), `G.seal`, the Warden for two's seal
  (`coop.md`), `G.dark`, the dark of its last phase (back to `{ v: 0, to:
  0 }`, the lights full), and `G.edef`, the scaled enemy definitions of
  a co-op dungeon for two (`coop.md`), so every world starts with `EDEF`'s
  own; a co-op build sets it again after. It begins by recording the run
  being left when it was cleared (`runEnd`), then keeps it in `G.lastRun`
  and starts a fresh score and combo, `G.run` and `G.atkN` (`score.md`).
  Every way out of a dungeon passes here, so this is where a cleared run
  is written; the solo exit gate also calls `runEnd` as it sets `"win"`.
- `respawn()` puts the player at the checkpoint, clears the rock,
  `G.waves` and `G.chunks` (the same cave again), and with `G.seal` standing then lays
  the seal's ring again (`sealNow()`) and puts the player at its door spot
  (`sealDoor`) in place of the checkpoint: the seal outlives one player's
  death and not a wipe (`coop.md`).
- `R.env` (ambient and fog) is set per zone from `ENV_HUB`, `ENV_CAVE` and, for
  the sewer, `ENV_SEWER` (damp green-dark, thicker fog), through `GATE_ENV`.
  `setEnv` copies the preset.
- In the hall, focus and tool charges refill on their own, the minimap and the
  score are hidden and the run timer does not advance.
- Plaques. `hubPlaques()` lists `{ id, cls, x, z, yaw }` for the three plaques
  on the left wall (x = 14.85), and `genHub` returns them as `plaques` (the
  cave returns `[]`). `cls` is the class a plaque unlocks, `null` while sealed.
  `plaqueFront(q, d)` is a point `d` in front of one, `PLAQUE_Y` its height,
  and `plaqueAt()` the plaque the player is near and facing, or `null`. The
  glow is drawn as sprites each frame, because the hall mesh is built once
  and the glow brightens on unlock.
- **The hall's extent.** The hall itself is x from -15 to 15 and z from -17
  to 17, ceiling `TOP` 7. Its grid is `minX` -34, `minZ` -42, `W` 68, `H`
  92 (x -34 to 34, z -42 to 50): the hall, the library south of it and the
  six corridors and rooms north and to either side, 3 m spare all round.
  Its lists: six pillars, thirteen braziers (the hall's four, at x ±12 and
  z -5 and 3, the library's three, then one in each rank room, **The rank
  rooms' dressing**), and with nothing cleared 45 lights: the thirteen
  braziers' (radius 17 in the hall, 8 in the corridor, 10 in the room, a
  rank room's cut by `hubReach`), one per open arch (the cave's and the
  sewer's, each reaching `lr`, **An arch's light**), the cool wash over the
  mouths, the lectern's, the six rooms' crystals and the 22 sconces' (six
  in the rooms, sixteen in the corridors). A brazier's `lr` is its light's
  radius. 35 halos, one per brazier and sconce: in the hall a halo is
  drawn as a flame (sized by its `s`, 1.5 a brazier's and 0.8 a
  sconce's), so nothing else gets one. Every light carries `area`, the
  part of the hall it stands in (`areaAt`, below).
- **The rank rooms** (`hubRooms()` in `03b_hub.js`). For each rank, in
  `GRADE_IDS` order, `{ rank, path, room }`: `path` is its corridor's
  centreline from its mouth on the north wall (z = 17) to its room's door,
  straight legs with right-angled bends, and `room` is `[x0, z0, x1, z1]`.
  Corridors are `HUB_CW` 3 m wide under a ceiling of `HUB_CTOP` 4 (the
  mouths' and the doors' tops too); rooms are 12 by 13 m under `HUB_RTOP`
  5. The mouths stand 5 m apart (x = 12.5 - 5i), so each corridor's walls
  are 2 m from the next one's and every wall stands on a whole metre. The
  west three are the east three mirrored across x = 0:

  | Rank | Corridor (centreline) | Walk | Room | Door |
  | --- | --- | --- | --- | --- |
  | E | (12.5, 17) north to (12.5, 20.5), east to (19, 20.5) | 10 m | x 19 to 31, z 9 to 22 | west wall, z 19 to 22 |
  | D | (7.5, 17) north to (7.5, 30.5), east to (18, 30.5) | 24 m | x 18 to 30, z 29 to 42 | west wall, z 29 to 32 |
  | C | (2.5, 17) north to (2.5, 34) | 17 m | x 1 to 13, z 34 to 46 | south wall, x 1 to 4 |
  | B | (-2.5, 17) north to (-2.5, 34) | 17 m | x -13 to -1, z 34 to 46 | south wall, x -4 to -1 |
  | A | (-7.5, 17) north to (-7.5, 30.5), west to (-18, 30.5) | 24 m | x -30 to -18, z 29 to 42 | east wall, z 29 to 32 |
  | S | (-12.5, 17) north to (-12.5, 20.5), west to (-19, 20.5) | 10 m | x -31 to -19, z 9 to 22 | east wall, z 19 to 22 |

  No floor comes within 2 m of another rank's, the hall's or the library's
  (t35 checks every pair), so the field reads solid between them. Each room
  holds its rank's four arches (`hubArches`), in arch order: the far
  wall's two, 3 m either side of its middle, left then right as the player
  coming in at the door sees them, then the left wall's and the right
  wall's, each at its middle. So the cave and the sewer face the player
  coming into E's room, on its far (east) wall. Every arch has more than
  4 m of floor in front of it, so the No's dodge (3.8 m) lands on floor.
  The field is the hall's union of boxes with a box for each corridor leg
  (running half the width past a bend, and a metre into the hall and the
  room, so the boxes join) and one for each room. The plaques, the spawn
  and the library are where they were.
- **An arch's light.** An open arch has a light in its rank's colour
  `ARCH_LIGHT.out` (0.4 m) in front of it at `ARCH_LIGHT.y` 2. The
  renderer has no shadows, so a light lights every floor within its reach
  through any wall. So an arch's reach, `lr` on its entry
  (`archLightR(q)`), is `ARCH_LIGHT.r` (10 m) or, where its room stands
  near another floor, `ARCH_LIGHT.gap` (0.5 m) short of the nearest floor
  not its rank's (`hubFloors()`: every rank's corridor and room, the
  hall's and the library's), to a tenth of a metre down. A room's lights
  then reach only that room and its corridor whichever gates are live.
  The floors near: C's and B's rooms are 2 m apart, D's and A's corridors
  pass 2 m from C's and B's corridors and rooms, and E's and S's
  corridors 2 m from D's and A's. Each slot's `lr`, in arch order:

  | Rank | Far left | Far right | Left wall | Right wall |
  | --- | --- | --- | --- | --- |
  | E | cave 10 | sewer 10 | wood 9.5 | station 7.8 |
  | D | flats 10 | quarry 10 | grove 7.8 | monastery 10 |
  | C | rime 7.9 | hive 4.5 | warren 5.9 | canopy 2.9 |
  | B | marsh 4.5 | tidal 7.9 | foundry 2.9 | storm 5.9 |
  | A | fortress 10 | lantern 10 | giants 10 | mirror 7.8 |
  | S | spire 10 | nest 10 | isles 7.8 | deadgod 9.5 |

  The short ones no longer leave a room dark: every room has lights of its
  own (below). `hubReach(rank, x, z, cap)` is the rule for any light of a
  rank's: at most `cap`, and `ARCH_LIGHT.gap` short of the nearest floor
  not that rank's; `archLightR` is it with `ARCH_LIGHT.r` at the arch's
  light.
- **The rank rooms' dressing** (`DRESS`, `hubDressing()`,
  `hubRankRooms` in `03b_hub.js`). Every room and corridor is dressed the
  same in both halls and whatever the save (the co-op hall must build the
  solo hall's mesh but for what is open, t35). In each room, in its own
  axes (`roomFrame(r)`: the way in from the corridor's last leg, its
  right, its middle, `hf` half its length and `hr` half its width): one
  standing brazier on the middle line 1.3 m from the far wall, between the
  two far arches (solid to 0.8 m and drawn and lit as the hall's are); a
  crystal in the rank's colour hanging from the ceiling's middle, a stone
  rose and a glowing ring round it, with a light in the rank's colour at y
  4.2; a sconce in the middle of the wall with the door; and on the floor
  round the middle two rings in the rank's colour (r 0.7 to 0.82 and 2.2
  to 2.4, a faint glow). Each corridor has a sconce for every 6 m of each
  leg of 5 m or more, at even steps along it, on whichever wall its light
  reaches further from (the right as the player walks in on a tie): one in
  E's and S's, four in D's and A's, three in C's and B's. A sconce is a
  plate in the rank's trim on the wall, an arm and a bowl of fire 0.35 m
  out with its top at 2.6 (a halo, drawn as a small flame); its light
  stands 0.8 m out at y 2.2, so the wall behind it is not burnt white and
  a short reach still finds the floor. Every wall of a rank's corridor and
  room has the rank's colour in a band from 3.6 to 3.9 (`RANK_TRIM`,
  glowing a little, so a corridor reads with no light near), under the
  doors' tops so it runs unbroken from the mouth to the far wall. Every
  light is cut by `hubReach`: brazier at most 8, crystal 9, sconce 5:

  | Rank | Brazier | Crystal | Room's sconce | Corridor's sconces |
  | --- | --- | --- | --- | --- |
  | E | 8 | 9 | 4.3 | 3.7 |
  | D | 8 | 9 | 5 | 2.3, 3.6, 3.6, 4.3 |
  | C | 7.5 | 7.5 | 2.2 | 2.3, 2.3, 2.3 |
  | B | 7.5 | 7.5 | 2.2 | 2.3, 2.3, 2.3 |
  | A | 8 | 9 | 5 | 2.3, 3.6, 3.6, 4.3 |
  | S | 8 | 9 | 4.3 | 3.7 |

  A room so has three lights of its own and up to four arches': seven,
  with the player's lamp the eight the renderer draws. The renderer picks
  the lights of the part of the hall the player stands in first
  (`areaAt`, `rendering.md`), so in a room all seven are drawn and in a
  corridor all of its own. The places are the only ones a room has free:
  each arch's 4 m in front and its return view (6 m straight ahead from
  3.5 m out, t8), the door's way in, the 3 m round the middle that t35
  keeps open, and the camera's way behind a player facing the far wall
  (a brazier on the near wall's middle line pulled the camera in to 1.2 m
  and hid the side arches' names) all keep clear of them.
- **`areaAt(x, z)`** (`hubAreas()`) says which part of the hall a point is
  in: `"room E"` to `"room S"`, `"corridor E"` to `"corridor S"`, `"hall"`,
  `"library"` (its corridor and room), or `null`. A room's box is read
  first, so its door's line is the room's, as in `ceilAt`. `genHub` sets
  every light's `area` from it.
- **The library** (`LIB`, `hubShelves` in `03b_hub.js`) is behind the
  arrival point: a door in the middle of the south wall, a corridor and a
  room, part of both halls (solo and co-op build the same mesh). `LIB` holds
  its numbers: the door and the corridor are `door` 2 either side of x = 0,
  the corridor runs from the hall's wall (`hall`, z = -17) to the room
  (`room`, z = -27), 10 m, about two seconds at the slowest walk (the
  Tanker's 4.8); the room is x from -8 to 8 (`side`) and z from -27 to -39
  (`back`); the corridor's ceiling and both doors' tops are `doorTop` 4, the
  room's ceiling `ceil` 4.6. Walls stand on whole metres. The field is the
  greatest of three boxes' inside distances (the hall's; the corridor's,
  which runs a metre into each room, z from -16 to -28, so it joins them;
  the room's), less the frames, pillars, braziers, the door's two posts,
  the six sets of shelves, the lectern (a circle of `LIB.lectern.r` 0.5 at
  (0, -33)) and the table with its bench (`LIB.table`, x 3 to 5, z -31 to
  -29), all through `sdBox`, the rounded box the frames use. A set of
  shelves is solid from its face a metre back into the wall, as a frame is,
  so the field is below 0 through it. The field in the door's middle is 1
  (the corridor's box ends a metre into the hall), enough for every body.
- **Ceilings.** `ceilAt(x, z)` is `HUB_RTOP` 5 inside a rank's room (its
  box, edges included, so a room's door line is the room's), else 4 for z >
  17 (the corridors north of the hall's wall), 7 for z > -17, 4 for -27 < z
  <= -17 and 4.6 for z <= -27, and the drawn ceilings match it. The rooms of
  E and S reach south of z = 17, beside the hall, which is why the rooms
  are read first. A corridor's ceiling starts at the hall's wall and its
  floor at z = 18, where the hall's slabs end, as the library's do. For the
  library: the corridor's starts
  at the hall's wall (z = -17), not where the hall's floor slabs end (z =
  -18), or the first metre of the doorway would have no ceiling under the
  hall's. The corridor's and the room's floors start at z = -18. The camera
  keeps clear of every ceiling through `ceilAt` (`camUpdate`): a step from a
  high ceiling to a low one stops it on the high side, and the line from
  the player's head to it never passes over a lintel (t35).
- **The mesh.** `wallRun(ax, az, bx, bz, top, bot)` cuts the hall's four
  bands to `bot` and `top`, so the corridor's walls stop at 4 and the
  room's at 4.6 (the trim band cut short under its ceiling), and the wall
  over a door is a run from the door's top up (the hall's from 4 to 7, the
  room's from 4 to 4.6). The hall's south wall is two runs either side of
  the door and that one over it. On the hall's side the door has a stone
  surround: two posts 0.35 wide standing 0.2 out from the wall, in the
  field, and a lintel from 4 to 4.35 whose underside is drawn (`box(...,
  under)`). The room: six sets of timber shelves, two standing braziers at
  (±3, -35), the corridor's brazier at (1.4, -22) (it stands 0.6 from the
  corridor's middle, so the field there is 0.6), a rug (floor quads at y
  0.02, x -2 to 2, z -35 to -31, a border and a field side by side), the
  lectern and a table with a bench. The hall's north wall is a run either
  side of each mouth and one over it, from 4 to 7. The rank rooms' floors
  and ceilings are `slabs` over each corridor leg (drawn so the legs meet
  and nothing is drawn twice) and each room. Their walls are worked out,
  not listed: on the grid's one-metre cells, each the hall's, a rank's
  corridor's or room's, or nothing's, every edge of a corridor's or room's
  cell that meets nothing is a wall up to that cell's ceiling, and the edge
  where a corridor meets its room is the wall over the door, 4 to 5; the
  edges are joined into runs along each line and laid with `wallRun`, in
  the same order every time. A frame (`frame(q, qi, K)`) is drawn from its
  entry to `ARCH` or `MOUTH`: two posts, a lintel (a mouth's with its
  underside, seen from the way through), the keystone gem, the dark recess
  (behind every arch, behind a mouth only while sealed), the bricks of a
  sealed one (rows about 0.68 high, bricks 0.8 wide) and the half ring on
  the floor. The rank rooms' floors, walls and dressing are drawn by
  `hubRankRooms(K, plan, dress, g)` with the kit `hubKit(TOP)` (the mesh
  builders: `box`, `prism`, `floorRing`, `slabs`, `wallRun`, whose rows
  can be given, all writing to one `meshSink`) from `hubPlan()` (each
  room with its corridor's legs, `hubLegs`, for the field and as drawn).
  A rank's wall runs carry its rank in their key, so each is drawn in its
  rank's rows.
- **Nothing closes a gap that shows open.** The field is sampled once a
  metre and read between samples, so a gap narrower than two metres
  between two solid things reads as closed wherever both of its samples
  touch them, however wide it is drawn. The room's braziers stand 3 m in
  front of the back shelves (at z -36, 2 m out, the field 1 m behind
  them was 0.2 and a player walking along the shelves stopped dead at x
  -3.67, though the drawn gap was 1.3 m), and the table stands 2 m clear
  of S's shelves (at x 4 to 6 the 1 m behind it was closed). t35 walks
  along every wall of shelves, end to end, 0.7 m off their faces.
- **The shelves.** `hubShelves()` lists six `{ rank, x0, x1, z0, z1, fx,
  fz }`, one set a rank, in `GRADE_IDS` order: the footprint (x0 < x1, z0 < z1), 1 m deep,
  and the unit direction the face looks. Walking in (facing -Z, left at
  -X): E then D on the left wall (x -8 to -7; z -33 to -28, then -38 to
  -33), C then B on the back wall (z -39 to -38; x -7 to 0, then 0 to 7), A
  then S on the right wall (x 7 to 8; z -38 to -33, then -33 to -28). Side
  sets are 5 m long, back sets 7 m. `LIB.shelf` holds a set's make, for the
  books that stand on it: `deep` 1, `high` 3.4 (the uprights' top), an
  upright `post` 0.1 thick at each end and one in the middle (so a set of
  length L has two bays, each (L - 3 post) / 2 wide, between u = post and
  L/2 - post/2 and between L/2 + post/2 and L - post, u measured along the
  set from its x0 or z0 end), a back `back` 0.05 thick against the wall,
  and five boards whose top faces are at `boards` 0.12, 0.95, 1.75, 2.55 and
  3.32, each `board` 0.05 thick, running from the back to 0.02 short of the
  face. A dark board in a timber frame stands on the top at the front, its
  middle at `LIB.letterY` 3.85.
- **The books.** `hubBooks(runs)` (`03b_hub.js`) makes a book for every
  record in `runs`, oldest first as `runsAll()` gives them, whose `rank`
  has a set of shelves, whose `gate` is one of that rank's four
  (`rankGates(rank)`) and whose `cls` is a key of `CLASSES` (its own key:
  `constructor` or `__proto__` is not a class); any other record has no
  book and nothing throws (a record of a gate the game does not know, one
  with no rank, or a gate under the wrong rank). It is pure: it reads the records and writes
  nothing on them or anywhere else. It returns `{ pos, col, n }`, packed by
  `meshSink` as the hall's mesh is, 8 triangles a book (the spine, the two
  sides and the top: nothing sees the back or the underside). Its numbers
  are `LIB.book`; the shelves' own are read from `LIB.shelf`, never copied.
  A book is 0.17 to 0.27 m wide (`w`, `wVar`), 0.44 to 0.64 tall (`h`,
  `hVar`), 0.48 deep (`deep`) and stands 0.22 back from the set's face
  (`back`), on the board's top face. Its colour is its class's binding,
  `bookBinding(CLASSES[cls].col)`, times 0.8 to 1 (`dark` 0.2), the spine
  at that, the sides at 0.7 and the top at 0.82 of it, glow 0.
  **The binding** keeps the class's hue and deepens it: each channel's
  share of the strongest is raised to `LIB.book.sat` (2, so squared),
  which pulls the weaker channels down and saturates the colour, and the
  strongest is set to `LIB.book.bind` (0.55). Fighter's (1, 0.5, 0.18)
  becomes (0.55, 0.14, 0.02), Assassin's (0.3, 0.9, 1) (0.05, 0.45, 0.55).
  **Why:** the owner approved the mockup's deep, saturated bindings
  (`library-inside.html`, its `CLS`); the class colours are bright and
  pale, and as they are the books read as lavender, cyan, beige and pale
  green pastels, Tanker's and Fighter's nearly alike. Darkening alone did
  not help, since it keeps hue and saturation. `bookBinding` is pure and
  in the host copy's file, though only pages call it. Its width, height, darkening and the gap
  after it (`gap` 0.012 plus up to `gapVar` 0.02, and one gap in ten,
  `wideP`, 0.08 wider, `wide`) are hashes of the record's `at`, so a
  record's book is the same on every visit.
  **Where a book goes** is `place`, inside `hubBooks`: a record's set is
  its rank's and its board is its gate's index in `rankGates(rank)`, in
  `LIB.book.order`, indices into `LIB.shelf.boards`: the rank's first gate
  (the cave, for E) on 1.75 (eye level), its second (the sewer) on 2.55, its
  third on 0.95, its fourth on 0.12. A set of E's holds the cave's and the
  sewer's books on boards of their own. On a board the reader's left bay comes
  before the right, and in a bay the books go left to right, `end` 0.03 m
  clear of each upright. Left and right are the reader's own, facing the
  set: they look along (-fx, -fz), so their right is (fz, -fx), worked out
  from `hubShelves()`' facing, the same for all six. So E and D start at
  their door end (+z), A and S at their far end (-z), C and B at -x. A
  book too wide for the room left in its bay goes to the next bay; past the
  second the board is full. **A full board shows its newest records:**
  `hubBooks` first works out, for each board, the most records of its gate
  counted back from the newest that all fit when placed oldest first as
  above, and only those have a book (the older ones none; nothing spills
  onto another gate's board). So **a run just cleared is always on its
  board on arrival**, and once a board is full each new record shifts that
  board's books by one place (the oldest shown drops off the left end),
  which the store's pruning does too. A board's count depends on the widths
  of the records it shows: **t35's 64 records an hour apart show 18 on the
  cave's board (a side set, 5 m) and 26 on the rime hollow's (a back set,
  7 m)**; 200 show 17 and 24. The store keeps up to 64 of one gate
  (`RUNS_KEEP` 50 and a best for each of 14 keys: the nine classes alone
  and the five online classes for two, since a hidden class and the Healer
  play as another in co-op; `score.md`), so the ledger holds every record
  and the shelf the newest 17 to 19 (side) or 24 to 26 (back). The split
  of the shelves (a board a gate) is the design's, not tuned. A board's
  books depend only on its own gate's records.
  **Why the books are apart from the hall's mesh.** They depend on the
  store, which the co-op host does not have and which differs between the
  two pages, while `genHub`'s `pos` must be the same on all three
  (`coopWorldSum`, `coop.md`). So `G.world.pos` and `G.world.col` stay
  exactly what `genHub` returned, and only the upload carries the books:
  `enterHub` calls `resetRun()` and then `R.setWorld` with the hall's
  arrays and `hubBooks(runsAll())`'s appended (the hall's alone when there
  are none). After `resetRun`, because its `runEnd` writes the run being
  left: the run just cleared has its book on arrival, by Return to base,
  the win screen, the co-op trip back or the room ending alike. Every
  entry to the hall builds them again, the title's backdrop included; the
  hall is drawn whole, so `R.stats.tris` counts every book.
- **The lectern.** `world.lectern` is `{ x: 0, z: -33, yaw: 0 }`: it faces
  the door. A stone foot, a timber post, a top sloped toward the door (1.3
  at its back edge, 1.06 at its front) and the ledger's two pages on it
  with glow 1. A warm light hangs over it (`{ x: 0, y: 2.2, z: -33, i: 1.8,
  r: 9 }`, amber, no halo). It is not a plaque: `plaques` stays the three.
  **Reading it.** `lecternAt()` (`06_game.js`, beside `plaqueAt`) is the
  hall's `lectern` when `G.zone` is `"hub"`, the player is within 2.6 m of
  it and the camera faces it within 1.2 rad (the plaques' own numbers),
  else `null`. While the player is `free` and it holds, the HUD's prompt
  reads the key (as the plaques': the pad's button with a pad in use,
  `TAP` under touch, else the bound key's name) and `Read the ledger`, and
  Interact calls `ledgerOpen()`, which sets `G.state` to `"ledger"` from
  `"play"` only (in co-op `update` runs under every screen) and nothing
  else: the frame loop shows the screen, as for the gate's question. A
  plaque in reach takes the prompt and the press first (`playerUpdate`
  asks `plaqueAt` before `lecternAt`; the two are far apart). Under touch
  the prompt is tapped (`touch.md`). Solo the game stands still under the
  ledger; in co-op the world runs on and the other player plays on, each
  page reading its own store; the party's trip closes it (`coopTravel`'s
  swap shows play).
- **Labels.** `world.labels` lists `{ x, y, z, text, range, rank }`:
  `Library` over the door on the hall's side at (0, 4.5, -16.8), range 16,
  `rank: null`, then each set's letter (`E` to `S`, in `hubShelves` order)
  over its set at `LIB.letterY` 3.85, `LIB.letterOut` -0.01 out from its
  face (the dark board it is drawn over stands 0.02 behind the face, so the
  point is on that board: 0.3 out, the letters seen from the lectern sat on
  their boards' edges, and on the phone A was off its board), range 14, `rank` the set's rank,
  then each mouth's letter at (its x, 5.1, 16), over its lintel and above
  the point in front of it (a sealed mouth's floor behind that point is
  solid, and a label is seen over the floor beneath it), range 24, `rank`
  the mouth's rank, then each rank room's door's letter (the spec's "the
  rank's letter is on the room's door"): in the room, 0.3 m in from the wall
  over the door, at the door's middle and y 4.5 (on the strip between the
  corridor's ceiling, 4, and the room's, 5), range 16, `rank` the room's.
  `labelSeen`'s ceiling check keeps it from showing down the corridor, so
  it shows from inside its room only (t35 stands in each room facing the
  door; `hub_door_E` to `hub_door_S` in t9 are the views). 19 labels in all.
  The HUD (`08_hud.js`) has a pool of `HUD_LABELS` 16
  slots, filled each frame with the nearest labels on show, by distance
  from the player, the arches' names and these together; any more than 16
  are not shown (t35 stands everywhere in the hall, facing four ways, and
  never sees more). An arch's label, at (its x, 4.3, its z) over its
  lintel, is its gate's `name` (`GRADES[rank].name` for an arch with no
  gate); a sealed arch's is that and " · Sealed" or, with
  `HUB_OPT.sealedNames` false, "Sealed" alone, in the sealed style either
  way (`HUB_OPT` in `03b_hub.js`, true; it is there so the owner can
  compare the two, t9's `room_E_named` and `room_E_nameless`). It shows
  for an arch within 16 m that the player has in sight (`losHigh`) and is
  in view, so a room shows its own four and never a neighbour's through a
  wall. A world label
  shows when the player is within `range`, no wall stands between the floor
  beneath it and either the player or the eye (`losHigh`), and the line
  from the eye to it passes under every ceiling on the way (`labelSeen` in
  `08_hud.js`). The last keeps `Library` from showing from the corridor or
  the room: their floor is open to it along x = 0, but the wall over the
  door is in the way. The eye's sight keeps a letter from showing through
  the corridor's walls when the player has stepped into the room and the
  camera is still in the corridor. A letter takes the sealed style (grey,
  `.pl.letter.sealed`) when its rank's mouth (`G.world.mouths`) is sealed,
  and is cyan otherwise, drawn in the display face at 26 px over its board
  (`.pl.letter`, centred on its point, where a gate's name sits above its
  own).
- **`losHigh(ax, az, bx, bz)`** is the hall's line of sight at a label's
  height: `los` over a second field, `Fs`, that holds only the walls, the
  frames (the arches', a sealed mouth's block and an open one's posts) and
  the pillars. The table stands between the room's middle and
  S's letter, and the room's braziers between it and C's and B's, and none
  of them reaches a label; `w.los` over the walkable field counts them. Only
  the hall has it, and only the labels' check calls it.

## Game state and time (`06_game.js`, `09_main.js`)

- **Cleared gates.** `CLEARED` maps a class id to the gate ids its boss
  kills have cleared, saved as `c` in `dungeon-raze.v2`. `clearGate(gid,
  cls)` records one (true when new; false for a class not in `CLASSES` or
  an id with no `gateDef`), `gateCleared(gid)` is true if any class cleared
  it, `rankCleared(rank)` if any class cleared any gate of that rank, and
  `resetCleared()` empties it. A saved `c` that is not an object loads as
  nothing cleared. **Old saves carry over:** a save from before gates had
  ids holds grade letters, and on load `"E"` becomes `"cave"` and `"D"`
  `"sewer"`; anything else that is not a gate id is dropped. `kill` clears
  the gate being run (`G.gid`, `"cave"` when there is none) when a boss
  dies (`bossFell`), and says "A new gate has opened in the base." when
  that takes the next rank from closed to open (not in a co-op run, whose
  hall keeps every rank above E sealed). The line is said once, the first
  time an E gate is cleared, since D has a live gate.
- **Which gates are open.** A gate's `live` says its content is finished.
  `rankOpen(rank, coop = false)`: E is always open; a higher rank is open
  when it has a `live` gate and any gate of the rank below is cleared, by
  any class (`rankCleared`). `archOpen(def, coop = false)` is
  `rankOpen(def.rank, coop) && def.live && (!coop || def.two)`;
  `hubArches()` takes an arch's `open` from it and `hubMouths()` a mouth's
  from `rankOpen`. With `coop` (the co-op hall's) the
  save is not read: only gates built for two open, so E alone, with the
  cave, and a co-op host with no save and both pages build the same mesh
  whatever the pages' saves hold. **D opens.** Glowcap Grove is `live` (not
  `two`), so with an E gate cleared D's mouth opens and the Grove's arch with
  it (the other three of D, not built, stay sealed behind an open mouth); with
  nothing cleared, and in co-op always, D is sealed. C to S have no live gate,
  so they stay sealed. The Grove's clear is recorded as the cave's is
  (`bossFell`, `runEnd`): a book on D's board 2 of the library and a chip in
  the ledger (`t43`). A test that sets a gate `live` puts it back to the
  value it had before the step, not to `false` (t8, t35, t28, coop-host use
  `gateDef("grove")`, now live, to be sure of the state either way).

- A button style that outranks `.scr button:hover` and sets a background sets
  the text colour too, or the hover's dark text shows on it.
- `G` is the single state object. `G.state` is one of `title`, `play`,
  `pause`, `dead`, `win`, `enter`, `abandon`, `ledger`, `class`, `controls`, `howto`, `coop`, and `show(state)`
  switches screens. `MENUS` in `09_main.js` lists the screens that open on top
  of the title or pause screen and return to it; add a new one there and to
  `SCREENS`.
- **The gate's question** is the `enter` state (`#scr-enter`): the heading
  `#enterQ`, "Enter The Cave (E-rank)?", the gate's name and rank (`"Enter "
  + name + " (" + rank + "-rank)?"`), and no second line, and
  two buttons, `#btnEnter` "Enter" (with `data-padfirst`) and `#btnStay`
  "Stay out". It sits in the middle of the view (`#scr-enter` in the
  template), not at the left as the other screens do: the browser gives
  the mouse back where play took it, which is over Resume, Rise again or
  Enter the hall, and no answer may lie there (t8 holds the buttons clear
  of all three). Core opens it (`gateAsk` sets the state, above) and the frame
  loop shows it; the frame loop also puts the play screen back when the
  state is `"play"` again under it (an answer from `gateAnswer` alone, as a
  test gives, or a world that went). It is not one of `MENUS`. The HUD
  stays up under it, and solo the game stands still, as under pause.
  `enterAnswer(yes, lock)` is every answer from the screen: it does nothing
  off the screen or in its first `ENTER_GUARD` (350 ms, real time from
  `show("enter")`), so a click or press made before the screen appeared
  answers nothing, and a press inside the guard starts it again, so a run
  of attack clicks never answers; otherwise `gateAnswer(yes)` and then `play(lock)`.
  The buttons call it; on the keyboard Enter is Enter (or Stay out, when that
  button has the focus: the handler takes the key, so it must answer as
  the focused button would) and Esc is Stay out,
  and **Space answers nothing**, because Space is the dodge and a player
  dodging into a gate would answer by accident. A controller's A presses
  the focused button and B is Stay out (`controller.md`), and the touch
  Back gesture is Stay out (`touch.md`). A browser will not lock the mouse
  from an Esc press, so Esc passes `lock` false: `play(false)` leaves the
  mouse free and the next click on the canvas locks it, where asking would
  be refused and set `G.noLock` for good. `show` of any screen but
  `"enter"` clears `G.ask`, so a question that something else covered
  (a pause) is asked again when play is back and the player still stands
  in the arch.
- **The leaving question** is the `abandon` state (`#scr-abandon`): the
  heading `#abandonQ` "Abandon the run?", the line `#abandonSub` and two
  buttons, `#btnAbandon` "Abandon" and `#btnKeep` "Keep fighting" (with
  `data-padfirst`, so a stray A keeps the player in the run). Return to
  base and Exit to main menu on the pause and death screens (`#btnBase`,
  `#btnExit`, `#btnDeadBase`, `#btnDeadExit`) call `leaveAsk(act)`, `act`
  `"base"` or `"title"`: with `runAtStake()` false (the hall, a dungeon
  whose boss is dead, the dev menu's no-save switches, `score.md`) it calls
  `toBase()` or `toTitle()` at once; otherwise it remembers `act` and the
  state it was called from in `abandonFor`, sets the line (`Both of you go
  back and the score is not recorded.` for the host's page's Return to
  base with another player in the room, `coopLeads()` and `NET.mates`;
  else, the host alone in its room included, `Its score will not be
  recorded.`) and shows the screen. The win
  screen's two buttons ask nothing: that run is cleared and recorded. It
  is built in the gate's question's manner: `abandonAnswer(yes)` does
  nothing off the screen or within `ENTER_GUARD` of it opening
  (`abandonAt`, set by `show("abandon")`), and a press inside the guard
  starts the guard again; then yes does the remembered act and no shows
  the state it came from (the pause screen, or the death screen with the
  player still dead). On the keyboard Enter answers as the focused button
  (Keep fighting with none focused), Esc is Keep fighting and Space
  answers nothing; a controller's A presses the focused button and B is
  Keep fighting (`controller.md`); the touch Back gesture is Keep fighting
  and arms another entry (`touch.md`). The HUD stays up under it, solo the
  game stands still, and in co-op the world runs on under it (`coop.md`:
  a death under it keeps the question, and the party's trip closes it).
  It is centred across as the gate's question is, and sits in the upper
  half of the view (`padding-bottom: 50vh`): the four buttons that ask lie
  below the middle of their screens, and a second click on one must not
  land on an answer (t34 holds both answers clear of all four, with either
  line). It is in `SCREENS`, not in `MENUS`; core never opens it, and the
  frame loop puts the play screen back when a world swap has put the state
  back to `"play"` under it.
- **The ledger** is the `ledger` state (`#scr-ledger`, `08f_ledger.js`),
  the screen of saved runs (`score.md`). It follows the gate's question:
  core opens it by setting the state (`ledgerOpen`, from the lectern), the frame
  loop shows it and puts the play screen back when the state is `"play"`
  again under it, `resetRun` puts a `"ledger"` state back to `"play"` (a
  world that goes under it takes it with it) and `coopTravel`'s swap shows
  play. It is in `SCREENS`, not in `MENUS`. The HUD is hidden under it,
  and solo the game stands still. Its Back, Esc, a pad's B and the touch
  Back gesture all go to play (`ledgerClose`); Space does nothing. It has
  the gate's question's guard: for `ENTER_GUARD` after it opens nothing on
  it is taken and a press there starts the guard again (`score.md`), so
  the press, click or tap that opened it lands on nothing.
- **The main menu** is the `title` state (`#scr-title`): `#btnSolo` "Play
  solo", `#btnCoop` "Play online", How to play and Controls, and no class
  picker or blurb. It is centred, title over buttons, and its `.row` is a
  grid of two buttons to a row (`#scr-title .row` in the template); an odd
  last button, which is the dev build's `#btnDev`, sits alone in the middle
  beneath. Its `.sub` is empty and hidden, and only `boot()` shows it, to
  say the browser has no WebGL 2. Nothing else shows there but a co-op
  line: it carries no note about turning a phone, which the rotate screen
  says to a phone held upright (`touch.md`). **The sound button**
  (`#btnSound`) sits in its top right corner, inside the safe area and out
  of the flow (`position: absolute`), so the title and the four buttons do
  not move: a speaker in inline SVG and "Sound on", or the speaker struck
  through (class `off`) and "Sound off". The owner chose its size from
  three: 18 px body text, a speaker 1.25 em, padding 7 px by 14 px, 18 px
  from the top and 20 px from the right. It comes after the `.row` in the
  markup, so the screen still opens on Play solo, and a pad reaches it by
  pressing up from the top row. The pause screen's top right corner holds
  the minimap, so its sound button (`#btnSoundP`) is one of its `.row`
  instead, after Controls and before Return to base, in the row's own type
  with the same speaker. Both carry class `snd` (the speaker's rules) and a
  `.sndTxt` span. Sound is `OPT.sound`, saved under `o`, and `setSound(v)`
  in `09_main.js` is the one way it changes: it sets the option, calls
  `SFX.set`, saves and redraws both buttons (`soundShow`). The buttons, the
  mute key (in play) and a pad's mute binding all call `toggleSound()`. `boot()` hands the saved setting to `SFX.set` before
  audio can start, and `SFX.init` starts the volume from it, so a mute
  holds through the first click; it used to be undone there, and lost on
  reload. In a browser with no WebGL 2 `boot()` returns before any of this
  is wired, so it sets the button `hidden` there and the CSS takes it off
  the screen: a button that does nothing is not shown. Play solo opens the class screen with `openMenu("class",
  "solo")`; the pause screen's Change class calls `openMenu("class")` with
  no reason. `classFor` holds it (`"solo"`, or `null` from pause) and
  `classRender()` sets the screen from it: from Play solo the forward
  button `#btnPlay` shows ("Enter the hall", with `data-padfirst`) and the
  mid-run line `#classSub` is hidden; from pause it is the other way
  round. `classGo()` is the button's click: `play()`, after clearing a
  co-op line left on the main menu. Beside it, with the jump on, `#btnCourse`
  ("Test world") opens the test world the same way (`courseGo()`,
  `height.md`). Back from the class screen goes to
  where it was opened from: the main menu when Play solo opened it, the
  pause screen otherwise. With nothing focused, Enter or Space on the main
  menu does what Play solo does, and on the class screen Play solo opened
  it does what the forward button does. `#btnCoop`'s click is
  `playOnline()`: a page `coopCheck()` refuses (a file, another site's
  copy, no relay) is told why on the main menu and goes no further;
  otherwise it opens the room screen directly, `openMenu("coop")`. **An
  online start has no class screen:** the class is chosen on the room
  screen once a room is up (`coop.md`), and `openMenu("coop")` calls
  `renderPicker()` for the cards there. `renderPicker` fills every
  `.picker`; the room screen's (`#coopCls`), and every one during a co-op
  run, gets the classes co-op plays only (`classOnline`: not hidden). An
  address with `?room=CODE` opens the room screen at boot
  (`coopInvite`, `coop.md`). Open the class screen through `openMenu`,
  never `show("class")`, or `classFor` is stale. Two buttons copy the
  connection log out: `#pauseLog` on the pause screen in a co-op run and
  `#roomLog` on the room screen when a saved run exists (it copies the last
  three; `coop.md`, "The link log").
- **The line of class cards.** `.cards` is a grid of five to a row, so the
  six base classes are five and the Healer alone on a second row (it reads
  well and `.cards` was left as it was; the hidden classes then make rows
  of five and four). On a
  screen 420 px high or less (a phone on its side) the template makes it
  one line that scrolls sideways and reaches both edges of the screen,
  through `.scr`'s side padding, which `.scr` holds as `--side-l` and
  `--side-r`: five cards fit between the padding, so the sixth (the Healer, then the
  hidden ones) shows at the edge. `renderPicker` rebuilds the
  cards on every pick, so it keeps each line's `scrollLeft`, and
  `cardsReveal()` brings the chosen card into the line clear of the
  padding. `openMenu` calls it again after `show`, because a line on a
  hidden screen cannot be measured. A taller screen keeps the grid.
- **Return to base.** `toBase()` is `enterHub(G.gid)` then `play()`, from
  `#btnBase` (pause, hidden in the hall) and `#btnDeadBase` (death), which
  ask first through `leaveAsk("base")`, and `#btnAgain` (win), which does
  not. In a co-op run it asks the host to take the party to
  the hall (`coopBase()`) and then `play()`; a friend's page hides both
  buttons (`show`, `coopLeads()`, `coop.md`).
- **Exit to main menu.** `toTitle()` is `enterHub()` then `show("title")`:
  a fresh hall behind the menu. `#btnExit` (pause) and `#btnDeadExit`
  (death) call it through `leaveAsk("title")`, which asks first with a run
  at stake, and `#btnWinExit` (win) calls it directly. `enterHub` ends a co-op run for this
  page first, so a friend's exit leaves the host playing and a host's exit
  closes the room, and `resetRun` clears a portal fade in progress. It
  leaves fullscreen as it is.
- `update(dt)` advances the simulation. The frame loop scales `dt` for
  slow motion (`G.slowT`) and skips it for hit-stop (`G.hitstop`).
- Timings in the data tables are in seconds, so the game is frame-rate
  independent.

## Recipe: add a gate

1. Add its entry to `GATES` in `03b_hub.js`, in its rank's arch slot (four
   a rank; the roster's names fill them today, `live` false): `id` a short
   lowercase word, never changed once a save or record holds it.
2. Give it a generator in `GATE_GEN` in `06_game.js` (`genWorld` for the
   cave, `genSewer` for the sewer, `genGrove` for Glowcap Grove) and, if its
   air differs, an entry in `GATE_ENV`. A gate with neither gets the cave.
   The new generator must return the same shape as `genWorld` and
   `genHub`, including `waterAt`, `bodyAt`, `bodies`, `grates`,
   `wallTunnels`, `shafts`, `pieces`, `heart`, `stalks`, `props`,
   `blocks` and `floorAt` (`height.md`).
   Set `big` only for a gate whose generator takes `big` as its second
   argument.
3. Set `live` only when its enemies and boss are finished (the sewer went
   in once the crocodile was). `archOpen` then opens it once its rank is
   open (`rankOpen`: E always, a higher rank once any gate of the rank
   below is cleared, a boss kill saving that in `CLEARED`). Its arch is
   the one in its slot in its rank's room (`hubArches`); the frame, glow,
   light, trigger, label and return point all follow from that entry, and
   its rank's mouth opens with it.
   Set `two` only when it is built for two: then `COOP.GATES` holds it.
   Only an E-rank gate opens in the co-op hall today: `rankOpen(rank,
   true)` opens E alone, so a D gate given `two` stays sealed there until
   that rule changes (`coop.md`).
4. Give `EDEF` entries for its enemies, with `wade` where water matters, and
   point its spawn packs at them. Until then a live gate runs on the cave's
   types (the sewer has its own types throughout, the crocodile in the
   cavern).
5. Extend `frontend/tests/t8.mjs` and `frontend/tests/t22.mjs`: t8's "D opens with E cleared"
   step expects which mouths and arches are open with E cleared,
   "sealed arches and mouths are solid" walks into the sealed ones only,
   and t35's "a room's own lights are picked in it" checks that each of
   the 24 slots' lights, as it would be when open, reaches no other rank's
   floor, and t22's table and rank steps
   (`DF.GATES`, `rankOpen`, `archOpen`) say which gates are live. A test
   that sets a gate `live` puts it back to what it was.

## Tests

- Run `frontend/tests/t8.mjs` after any change to zones, portals, the hall or the
  dummy, and `frontend/tests/t9.mjs` to look at the hall. Both use the `hub` mode:
  `SCRIPT=$PWD/frontend/tests/t8.mjs node frontend/test.mjs hub`. t8 holds the gate's
  question: that a gate asks once, Enter, the throw for every class and
  for a player who walked in sideways, no second question until the player
  has left, a world swap under it, and the screen itself (its text, the
  guard and its restart, Space, Enter, Enter with a button focused, Esc
  with no mouse lock asked for, a controller's A and B, an exit under it,
  the buttons clear of where the mouse is freed, no question under
  another screen); run it as the smallest phone too for the Back
  gesture (`DEVICE=iphone-se`, where its "hall HUD" step fails on `main`
  as well). Look at `frontend/shots/t8-enter.png` and `frontend/shots/iphone-se-t8-enter.png`.
  Every walk into a gate starts in front of its arch and faces into it
  (`stand(q, d)`, `toGate`). t8 also holds the arches (24, in `GATES`'
  order) and the mouths (six, 5 m apart, E at +X), which are open (E's
  with nothing cleared, D's too once the cave is cleared, with only the Grove's
  arch in it), every sealed arch and mouth doing
  nothing and solid, every arch's No landing on floor (from the entry and
  played, for every open arch, Glowcap Grove's too), coming back from the
  cave and the sewer in front of each one's own arch looking into the
  room, the return view clear from every arch, the walk from the start
  through E's mouth and corridor to the cave's arch asking "Enter The Cave
  (E-rank)?", the room's own arch names and none of a neighbour's through
  its walls (`hall HUD`), the question's text for
  The Cave and for a D gate;
  t22 holds `GATES` (24, four a rank, which are live and built for two),
  the rank rule, an old save's `E` and `D` read as the cave and the sewer,
  and that `newRun` throws on an id that is not a gate.
  Its "hall screens" step leaves the cave with the boss alive by the pause
  and death screens' Return to base, so it answers the leaving question
  with Abandon once the guard is past.
  The cave scripts use `smoke`,
  which enters a cave after playing solo. Both modes press Play solo on the
  main menu and then Enter the hall on the class screen; `title` stays on
  the main menu.
- Run `frontend/tests/t35.mjs` after any change to the hall's shape or the library,
  in `hub` mode: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t35.mjs node frontend/test.mjs
  hub`. It checks the grid, `LIB`, the field (open in the corridor and the
  room, solid in the walls, the shelves, the lectern and the table),
  `ceilAt`, the 45 lights (each with its `area`) and 35 halos, `lectern`, the thirteen
  labels (each letter's point on its dark board's face, read from `LIB`,
  and each mouth's over it), the order and place of the shelves, that the
  spawn, dummy and plaques are as before, and the six mouths and 24 arches
  (only the cave's and the sewer's open); then the rank rooms' rules
  (`AREAS`, from `DF.hubRooms()`): each corridor 10 to 25 m, on whole
  metres, its door on its room's wall, open along its middle, its mouth
  open or solid, and no floor within 2 m of another rank's, the hall's or
  the library's; the corridor walked by the Tanker in 1.9 to
  2.4 s; a route from the spawn to the lectern walked to its end; walking
  into each set, the lectern and the table stopping short; walking along
  each wall of shelves 0.7 m off its face, both ways along the back, end
  to end past the braziers and the table with no stop and no push off
  the line; the solo and
  co-op halls the same mesh but where an arch or a mouth is open in one and
  sealed in the other (the sewer's arch with nothing cleared; with the cave
  cleared, the sewer's arch, D's mouth and Glowcap Grove's arch);
  the labels (the door
  from the arrival point and no letter in the hall facing south, each
  mouth's letter once from the hall's middle facing north, E's lit and the
  rest sealed, every letter
  and never the door in the room, the door not from the corridor, the
  letters behind the corridor's walls hidden from the room's door, sealed
  and open letters, the arches' names in E's room (The Cave and The
  Sewer, Hollow Wood and Drowned Station with " · Sealed", and with
  `HUB_OPT.sealedNames` false "Sealed", put back in a `finally`), the pool
  of 16 slots and never more on show from any point of the hall on a 2 m
  grid facing four ways, D's opening with it, a world with labels and no
  `losHigh` read with its `los`, none in a cave); the camera under the
  lintels through both doors at every pitch, always 0.3 m under the
  ceiling, with at most 11 views off the door's middle let stand closer
  than 0.3 m to a jamb; the camera under every ceiling walking from the
  start (or from behind a sealed mouth) down each corridor to each of its
  room's four arches, at a low and a high pitch; the co-op hall opening
  only the cave's arch and E's mouth whatever the save; the lights chosen at
  the arrival point with D open (the four braziers and the wash, every one
  of the hall's own) and in the library's room and corridor (their own);
  and in E's room, from its door and its middle facing five ways, both
  open arches' lights picked, each in E's colour and its arch's `lr`; and
  every one of the 24 slots' lights, as it would be when its gate is open,
  reaching no floor but its own rank's (read from `AREAS`, not from
  `hubFloors`, so the rule is checked against its own sum); and every
  rank's room and corridor lit by its own: with all four of a room's
  arches open, its seven lights (the brazier's and the sconce's amber, the
  crystal's and the arches' in its colour), a sconce on every corridor leg
  of 5 m or more, every one of the rank's lights reaching no other floor
  (`AREAS`), all seven picked from the door and the middle facing five
  ways and all of the corridor's from each leg's middle facing either way,
  every halo a flame with an amber light, the braziers solid, and the
  dressing's lights the same in the solo and co-op halls. Then the books: a record a book on its
  gate's set, above a board and below the next, between the uprights and
  of the sizes above; eye level first, the same arrays on two calls, a
  newer record moving no book, and left to right as the reader reads on the
  cave, the spire and the rime hollow (E's, S's and C's first gates, each
  starting at the end named above); the class's colour
  (bytes squared) within the darkening of its binding, for 40 books of
  every class (spread over E's four gates, since one board holds fewer);
  the least and the most darkened book of each class nearer
  its own binding than any other class's (in the bytes' square-root
  space); every binding more saturated than its class's colour (the
  spread between its strongest and weakest channel, over the strongest)
  and its strongest channel 0.45 to 0.6; the cave and the sewer on E's
  set on boards of their own (1.75 and 2.55, all four gates' boards and a
  record whose rank does not hold its gate with no book);
  64 records on a gate's board showing exactly its capacity (18 on the
  cave's, 26 on the rime hollow's), clear and in order, the same with one
  more record, and those books being the newest that many (the identical
  arrays of a store of just them, and each book's own size and colour in
  turn); then 65 cave records showing the same 18, the newest with its
  book, the oldest shown before with none and the rest shifted; the
  sewer's board the same with the cave's 200 records, or 65, beside it; a
  full cave board putting nothing on the sewer's; an unknown gate or class (and
  `constructor`, `__proto__`, `toString`) no book and no throw; the
  hall's `pos`, its length and `coopWorldSum` the same with 50 records as
  with none, and a frame drawing the hall's triangles and the books'; a
  record added and the hall entered again drawing one book's 8 more; and
  a run cleared in the cave 99 on its board on arrival, back by
  the pause screen's Return to base (asking nothing) and for two by the
  gate over the dead Warden (`DF.coopSolo`, skipped in a release build),
  read from the last `R.setWorld`. Every step that touches records drops
  them first, and the last leaves the store empty. Look at
  `frontend/shots/t35-books.png` (the cave with 23 records, the sewer with 6, from (0, -31)
  facing the left wall), `frontend/shots/t35-books-s.png` (the spire with a dozen, from
  (2, -30.5) facing it over the table), `frontend/shots/t35-books-classes.png`
  (two books of each of the nine classes in `CLASSES`' order, 18 books, on
  the cave's board, which holds 17 of them, from (-4, -30.5)
  over the player's head) and
  `frontend/shots/t35-books-none.png` (the first view with no records: bare
  shelves).
  Then the lectern: the prompt with the key's name at (0, -31) facing
  south and at the edge of its reach, none 3 m away, facing north, turned
  1.3 rad off, while not free, elsewhere in the hall or in a cave; the
  plaques still the three; Interact opening the ledger (the screen after
  a frame, the HUD hidden) and its Back, past the guard, play in the same
  spot; a plaque's prompt still `Inspect` and its press the close-up; a
  pad's button named and its A opening the ledger with nothing picked,
  and B closing it; under touch `TAP`, one line inside its box, and a
  real tap on it opening the ledger with nothing picked, pinned or
  filtered, with rows under the finger and with the empty ledger (in the
  box's middle, and high in it, over the empty ledger's Back on the
  smallest phone), and held 420 ms high in it, past the guard, with none
  and with 12, then a separate tap on a row picking it and one on Back
  closing it (`touch.md`); on the desktop page, Interact bound to the left
  button, a press held across the opening and let go over a row taking
  nothing, and a click after picking it; for two (`DF.coopSolo`, skipped in a release build)
  the ledger opened in the co-op hall with the other player there, the
  world running on under it in real frames, and the party's trip through
  the gate closing it at the swap, before any frame, the page in play in
  the cave; and three records three rows. Look at `frontend/shots/t35-lectern.png`
  and `frontend/shots/iphone-se-t35-lectern.png` (the prompt, from (0, -30.9)
  turned 0.4 rad off the lectern so the player's body does not hide it:
  the lectern and its pages right of the player, the prompt over the
  player's waist). Run it on the desktop page, as `DEVICE=iphone-se`, and
  `node frontend/tests/touch-all.mjs frontend/tests/t35.mjs hub`.
  Run `frontend/tests/t9.mjs` on the desktop page and
  as `DEVICE=iphone-se` and look at `hub_library_door`, `hub_corridor`,
  `hub_library` and `hub_lectern`, and at `hub_start` beside a copy from
  before a change to the hall's lights. For the rank rooms look at
  `hub_top` (the whole hall from above, north at the top and, as the player
  facing north sees it, E on the left; the ceilings and upper courses left
  out of what is drawn, the light raised and the fog off), `hub_mouths`
  (the six from the hall's middle), `hub_sealed`, `hub_portal` (the cave's
  and the sewer's arches), `hub_room_E` to `hub_room_S` (each room from its
  door), `hub_lit_E` to `hub_lit_S` (the same with all four of the room's
  arches open, from `enterHub(null, arches)`, to see every slot's light),
  `hub_way_E` to `hub_way_S` (each corridor from a third of the way along
  its longest leg), `room_E_named` and `room_E_nameless` (E's room from
  just inside its door turned to see all four arches' names, with
  `HUB_OPT.sealedNames` true and false: they differ only in the two sealed
  labels), `hub_return_E` and `hub_return_S`.
- Run `frontend/tests/t30.mjs` after any change to the main menu, the class screen's
  forward button or cards, or Exit to main menu, on the desktop page and on the
  smallest phone:
  `FILE=1 SCRIPT=$PWD/frontend/tests/t30.mjs node frontend/test.mjs title` and
  `FILE=1 DEVICE=iphone-se SCRIPT=$PWD/frontend/tests/t30.mjs node frontend/test.mjs title`
  (`FILE=1` opens the page from `file:`, which the test asserts; the harness
  serves over http by default). It
  checks the four buttons, their grid and the centring, the missing
  picker and blurb, the solo path through
  the class screen and the online path straight to the room screen, the
  class screen from pause (no forward button), Back, Esc and
  the touch Back gesture (a real one included), Enter on the menu, where the co-op line sits,
  that everything fits, the exits from the hall, a cave, the death and win
  screens, that a class picked after an exit is the one played, and an
  exit in the middle of a portal fade, that a co-op line does not outlive a
  solo start, and that Play online on a page that cannot play co-op says so
  on the main menu (the test page is a `file:`, so every step stands in
  `localhost` through `DF.coopLoc`), and that a class card, selected or
  not, stays readable under a real mouse (`__mouse(x, y)`, desktop only),
  and, with every hidden class open, that the cards are one line from
  edge to edge on a phone, that a real touch drags it, and that a picked
  card stays in sight (the grid, with nothing cut off, on a taller
  screen). Its exits from a cave and from death, and the exit before a
  class is picked, answer the leaving question with Abandon after the
  guard. `FILE=1 node frontend/tests/touch-all.mjs frontend/tests/t30.mjs title` runs it on
  every device.
  Look at `frontend/shots/t30-menu.png`, `frontend/shots/t30-class.png`,
  `frontend/shots/t30-class-all.png` (every class), `frontend/shots/t30-pause.png` (the
  pause screen's sound button, off) and the four
  `frontend/shots/iphone-se-t30-*.png`.
  `node frontend/tests/t30-nogl.mjs` opens the page in a browser with no WebGL 2 and
  checks the message, that both Play buttons are disabled and that the
  sound button is not shown. **Known problem, older than the sound
  button:** in that browser the page is blank. `boot()` sets the message
  and returns before anything calls `show("title")`, so `#scr-title` is
  never on screen and the message is never read. The test reads the text
  from the DOM and puts the menu up itself to check the sound button.
  Showing the menu there also needs How to play and Controls dealt with:
  their click handlers are wired after the return.
- `frontend/tests/t34.mjs` holds the leaving question (`score.md` says how to run
  it): asked by each of the four buttons in cave E 99 with the cave left as
  it was, Abandon and Keep fighting for each, nothing asked in the hall,
  over a dead boss or under god mode, the guard and its restart, Space,
  Enter, Esc, a controller's A and B, the touch Back gesture, the answers
  clear of the buttons that asked, and a world swap under it. Look at
  `frontend/shots/t34-abandon.png` and `frontend/shots/iphone-se-t34-abandon.png`.

## Known problems

- The gate's question is kept clear of where the mouse is freed only for
  the three buttons that start play. A lock taken by a click on the canvas
  (after Esc at the question, or a lock the browser dropped) frees the
  mouse wherever that click was, which can be the middle. The guard is all
  that covers that.
- The Space rule at the gate's question is tied to the key, not the
  action: a player who binds dodge or attack to Enter answers with it.
- A phone turned upright under the gate's question can be put into play
  under the rotate screen (Back, or a pad's B): `enterAnswer` does not
  refuse where `play()` would. Harmless in the hall.
- `frontend/tests/t8.mjs` as a phone fails "hall HUD" (`fadeOnTop`), on `main` too.
  The cause is not investigated; t8 was a desktop script until the gate's
  question.
- The leaving question's Space rule is tied to the key, as the gate's is.
- In the library's doors, a player pressed to a jamb and turned away from
  the door has the camera at its least distance (0.6 m), as at any wall,
  and it can stand on the jamb's corner (t35 counts 11 such views in its
  sweep, off the door's middle, and fails at a 12th). Only the walls' part
  is let pass there: the camera stays 0.3 m under the ceiling in every
  view, and it never looks from beyond a lintel.
- **The short lights near another rank's floor.** Every light of a
  rank's stops short of every floor not its rank's (`hubReach`), so near
  another floor it is short: the canopy's and the foundry's arches (C's
  and B's facing walls, 2 m apart) reach 2.9 m, C's and B's corridors'
  sconces 2.3 (each corridor is 2 m from a neighbour's on either side)
  and their rooms' sconces 2.2. Such a light lights little of the floor;
  its fire, the glowing trim and the player's lamp carry the corridor
  (`hub_way_C`, `hub_way_B`). The rooms no longer depend on their arches:
  the brazier and the crystal reach 7.5 m in C's and B's rooms, so one of
  the short arches open alone leaves its room lit (`hub_room_C`,
  `hub_lit_C`).
- **The hall has no coloured light of a gate.** The gates' lights are in
  the rooms with the arches, so the hall's own lights are the four
  braziers and the wash, all drawn at the arrival point. An open mouth
  shows its corridor's trim and first sconce (`hub_mouths`).
- **The HUD's label pool is 16.** The nearest 16 labels on show are drawn
  and any further one is not; nowhere in today's hall shows more (t35).
- The table, the lectern and the circle of each brazier are sampled on the
  field's one-metre grid: walking into the lectern's front the body's
  middle comes to 0.31 m from its circle at the closest (0.45 is the
  body's radius), so its edge is 0.36 m from the lectern's middle, just
  clear of the stone foot (0.34 m out) and the top (0.3 m). The shelves and
  the table stand on whole metres and stop it at 0.45.
- The table (x 3 to 5, z -31 to -29) stands 2 m in front of S's set,
  before the door end of its right bay (as the reader facing it reads, z
  -30.45 to -29). Until the review's fix wave it stood a metre out (x 4 to
  6), where the lowest board there (0.12) was behind the table top and
  the bench and only the tops of its books showed. Now, with S full and
  seen from (-1, -29.5), the books on that board show over the table top,
  the nearer ones partly behind it (one view, not a committed shot).
- A book keeps its place while the records before it on its board stay.
  Once the store holds more than it keeps (`RUNS_KEEP`, `score.md`) the
  oldest record that is not a best is dropped, and every later book on
  that board moves up into its room.
- In `t35-books-classes` the nine bindings read as nine colours: teal,
  burnt orange, khaki, violet, green, the Healer's blue, crimson, mustard
  and magenta (18 books: 17 fill the cave's board, and the oldest has no book, as a full board shows its newest). The
  nearest pair is Tanker's khaki and Sapper's mustard, whose own colours
  are both yellows (1, 0.85, 0.45 and 1, 0.92, 0.15); by the numbers the
  nearest two bindings are Enforcer's and Fighter's (0.19 apart in the
  bytes' space), a crimson and an orange that the shot still tells apart.
- The leaving question is kept clear of the four buttons that ask only on
  the screens the tests measure (the desktop page and the smallest phone):
  it sits above the middle and they below it, which holds while the pause
  screen's buttons stay below the middle on every device.
