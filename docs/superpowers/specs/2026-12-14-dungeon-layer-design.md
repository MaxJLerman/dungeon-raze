# Dungeon layer: doors, locks and keys, room contents and floors, kept within each gate's profile

## Intent

The owner generated a dungeon on donjon's random dungeon generator
(`donjon.bin.sh/d20/dungeon/`) and asked whether ours could do what it does:
a full map with every room's contents, doors of several kinds (archway, door,
locked, trapped, secret, portcullis), stairs between floors, with monsters,
keys and loot placed through it. The ask comes with a limit: each gate keeps
only what suits its place. A dune-like gate has no locked doors and no upper
floor. A fortress can have all of it. The capability is shared; each gate's
profile constrains it.

This spec is that capability: a layer that runs after a gate's generator. It
reads the room graph the generator already made and adds doors, locks with
their keys, room contents and, later, floors. A profile per gate says which of
those it may use. Nothing is taken from donjon but the idea: no code, no text,
no tables, no monster stats (its stats are tabletop content under the Open
Game License and have no place here).

### What donjon does, read from the owner's file

The file was "The Forsaken Cyst of Nightmares 01": one level of 29 rooms on a
51 by 51 grid, in a round outline.

- Rooms of several shapes (rectangles, circles, hexagons, a diamond) joined by
  one-cell corridors, with loops and dead ends.
- Each connection has a kind. The legend has archway, portcullis, door,
  locked, trapped, secret, stairs up and stairs down. This one used archways
  only.
- Each room gets one entry from a table: a monster group, a trap, hidden
  treasure (often locked or trapped), a trick, flavour features, or empty.
  Each entry of a room also names what lies through it ("leads to room 6,
  inhabited by 13 rats").
- A wandering monster table, each entry with an activity (patrolling,
  fleeing, hunting).
- Corridor features: carvings, smells, a chute, a rolling rock trap.

What it does not do: guarantee that a key comes before its lock. Its locked
doors are dice checks to pick or break; "a bent key lies in room 18" is
flavour. A game cannot work that way, so the key placement here is the part
that goes beyond donjon.

## What the game already has

- **A room graph.** `planGraph(Rn, o)` (`frontend/src/03_world.js`) makes a
  jittered grid of rooms, a spanning tree and loop edges. `linkGraph` sets
  each room's `adj` and `depth` and returns `path`, the room ids from start to
  boss. The cave and the sewer both use them. The Grove has its own glades and
  links (`grove.md`).
- **Room kinds.** The sewer marks rooms `start`, `pool`, `brood`, `shrine` or
  `boss` and keeps at least `SEWER.spurs` dead ends and `SEWER.loopsMin`
  loops. The cave marks shrines. These are donjon's room contents in another
  form.
- **Spawns drawn after the layout.** The sewer draws its spawns last, from
  `Rn`, so they never move the layout. Its dressing already has its own stream
  (`rng((seed * 7919 + 17) >>> 0)`). Its pillars have one too. That is the
  pattern this layer follows.
- **Something to make a door from.** `world.addRock(ax, az, bx, bz, r)` writes
  a capsule of rock into the walkable field and `removeRock(id)` takes it out.
  Sight, routes, enemies, shots and the camera respect it with no code of
  their own. The Warden for two seals its chamber this way (`sealRing`,
  `coop.md`). `resetRun` clears every rock. So does `respawn`, which then lays the seal's
  ring again if it stands (`sealNow`, `zones.md`).
- **Interact.** The `interact` action (G, or the attack button on a pad) is
  read only where it has a use, before any other action. The plaques and the
  lectern use it (`input.md`).
- **Height.** Blocks, `floorAt` and the band helpers (`height.md`) exist, but
  they are for things to stand on inside one world, not for floors.

## Goals

- **A profile per gate.** A table `DUN_PROFILE`, keyed by gate id, says what
  the layer may add to that gate: the door kinds it may use, how many locks,
  whether keys may be carried by enemies, the room content table, traps,
  secrets and floors. A gate with no entry gets nothing, so the cave, the
  sewer and the Grove come out exactly as today until a profile is given.
- **Locks are abstract; each gate skins them.** A lock is a barrier plus the
  thing that opens it. A fortress draws it as an iron door and a key. Salt
  Flats, where a door makes no sense, could draw it as a wall of blown salt
  that drops when a totem is broken, or have none. The placement logic is the
  same for every skin, so a new gate picks a skin and inherits a solvable
  layout.
- **Every layout can be finished.** Every key is reachable before its lock,
  checked for every seed by a test, never assumed.
- **One stream of its own.** The layer draws from its own generator,
  `rng((seed * 15485863 + 29) >>> 0)` or similar, never from the generator's
  `Rn`. So adding a profile to a gate never moves its layout or its spawns,
  and t22's hashes of the layout hold. The layer's own output gets hashes of
  its own.
- **The same shape on every world.** Every world gains `doors: []` and
  `keys: []` (and `stairs: []` once floors exist), empty where the layer did
  not run, so readers need no zone check (`world.md`, "The shape a generator
  returns").

## Non-goals

- Loot. There is no loot system and ranks carry no rewards yet. Caches in
  this spec hold only things the game already has (see Room contents).
- Wandering monsters as donjon has them. They need a patrol state for
  enemies, which is its own project (Later).
- Co-op. The first gate to use the layer is solo. The wire carries no door or
  key state yet (Later).
- Rooms of new shapes. Each generator keeps drawing its rooms its own way.

## The design

### Where a door stands

A door belongs to an edge of the graph (a tunnel between two rooms) and
stands at one mouth of it: the mouth of the room of lower `depth`, so the
closed side faces the way the player comes. The mouth is the first point of
the tunnel's line outside the room (the sewer already finds this point for
its brood spots). The door is a capsule of rock across the tunnel there,
perpendicular to the tunnel's direction, as wide as the tunnel and thick
enough that no body can pass it (the seal ring's 1.4 m is the measure). Its
mesh is drawn over the rock.

Doors are only ever rock. That follows the rubble rule (`world.md`): a closed
door is a change to the field. No reader of the field gets a door check of its
own.

### Door kinds

| Kind | Closed until | Notes |
| --- | --- | --- |
| Archway | never closed | no rock, a frame only; today's tunnels are this |
| Door | the player interacts with it | opens for good; enemies on the far side cannot see through it until then |
| Locked | the player interacts while holding its key | the key is spent; the prompt names the key, its keys read from the bindings (`actKey`) |
| Portcullis | a lever elsewhere is pulled | the lever is placed like a key (below), so it is always reachable first |
| Secret | it takes a hit | looks like the tunnel's wall; a hint in the room (a draught, a mark) gives it away; it never blocks the path to the boss |
| Barred | opened from the far side only | a one-way shortcut back on a loop; the near side shows a bar |
| Trapped | (Later) a door that sets off a trap when opened | needs traps |

Enemies never open doors (my call). An enemy behind a closed door is out of
the fight until it opens, which routes and sight give for free. Doors stay
open once opened, through death and respawn, for the rest of the run (my
call: a respawn that shut every door would send the player back for keys).
`resetRun` clears them with the rest of the rocks. `respawn` clears every rock
too, so it must lay every door still shut again from the run's door state, as
it lays the seal again (`sealNow`). Without that a death would open every door.

A hit on a secret wall is not a hit on an enemy, so it does not go through
`hitEnemy`. It is read from the same attack shapes. The plan says where.

### Placing locks and keys

The layer works on the graph: `nodes`, `edges`, `path`, `depth`.

1. **Locks go only on bridges.** A bridge is an edge whose loss splits the
   graph. A lock on an edge that a loop goes round locks nothing. The bridges
   are found once (Tarjan's method, no random numbers).
2. **Path locks.** Up to the profile's `locks`, chosen among the bridges on
   `path`, spread along it (not two on neighbouring edges), never on the
   boss's own edge unless the profile asks for a boss key. In path order they
   are lock 1, 2 ... k.
3. **Keys.** Let `R(i)` be the rooms reachable from the start with locks i to
   k shut and locks before i open. Key i goes in a room of `R(i)` that is not
   in `R(i - 1)`, so each key sits in the part the last lock opened and the
   locks come in order. Among those rooms it prefers dead ends, then the
   deepest, never the start or a rest room. With a profile that allows it, a
   key is carried by the strongest enemy of a pack in that room and drops when
   it dies (it falls where the enemy stood. A fall into water or a pit
   brings it back to the nearest dry floor).
4. **Optional vaults.** Bridges off the path (into a dead-end branch) can
   take a lock whose key lies anywhere reachable before it. What is behind is
   a cache (Room contents), never something the run needs.
5. **Levers** for portcullises are placed by the same rule as keys.
6. **The check.** The layer ends by walking it: from the start, take every
   reachable key and lever, open what they open, repeat; the boss must be
   reached. A layout that fails is drawn again from the next draw of the
   layer's stream, as the big cave redraws its plan (`bigCaveGraph`). The test
   holds the most redraws any seed needed.

A key has a colour, so two locks open in the same part tell their keys apart.
Keys belong to the run. The HUD shows the keys held. The minimap shows
doors once seen (mirrored in X like everything on it).

### Room contents

Today each generator decides its rooms' kinds and packs. For a gate with a
profile, the layer adds to rooms the generator left plain (`kind: "room"`)
from the profile's table, by weight:

| Content | In the game |
| --- | --- |
| Pack | the generator's pack stays; nothing added |
| Cache | a chest, opened with `interact`, that does once what a rest point does (health, heals, tools). The only reward until loot exists |
| Feature | props from the gate's dressing set and a line of flavour on the HUD the first time the room is entered |
| Trap | (Later) a plate or a tripwire, damage through `hurtPlayer` |
| Empty | nothing |

A room already holding a key, lever or pack keeps them; a cache may sit in a
room with a pack (the reward for clearing it).

### The profile

A first draft, for the owner to correct. Locks are path locks; vaults are
optional ones.

| Gate | Doors | Locks (skin) | Vaults | Secrets | Floors |
| --- | --- | --- | --- | --- | --- |
| The cave | archway | none | none | none | 1 |
| The sewer (first slice) | archway, door, locked | 1 to 2 (grate and key) | 1 | later | 1 |
| Glowcap Grove | archway | none | none | none | 1 |
| Salt Flats | archway only | 0 to 1 (wall of blown salt, a totem) | none | buried caches | 1 |
| The Quarry | archway | 1 (rockfall, a lever) | none | no | down, 2 |
| Drowned Station | door, locked, barred | 1 to 2 (shutter, a fuse) | 1 | no | 1 |
| Crystal Warren | archway, secret | 1 (web, a torch) | 1 | yes | 1 |
| Tidal Temple | all but trapped | 2 (sealed gate, a seal) | 1 | yes | 2 |
| The Fortress | all | 2 to 3 (iron door, a key) | 2 | yes | 2 to 3 |
| Mirror Palace | all | 2 (mirror door, a shard) | 1 | yes | 1 |
| The Spire | portcullis, locked | 1 per floor | 1 per floor | some | many, going up |

The roster's twist "One-use key" (`2026-11-29-gate-rooms-design.md`, project
3) becomes a twist that turns on a boss key for one run in a gate whose
profile has locks.

### Floors (a later project of this spec)

A floor is its own world, not a level inside one world. The field is flat and
the renderer draws one cave; stacking floors in one world would fight both.
Blocks and height stay for things within a floor.

- A gate with floors calls its generator once per floor, with a seed made
  from the run's seed and the floor's number. The boss is on the last floor.
  Each floor but the last has its own boss room replaced by a stair (or a
  shaft, a rope, a lift: the gate's skin). Each floor but the first has
  its start room as the stair's foot.
- Taking a stair swaps `G.world` as entering a gate does, keeping the run:
  health, score and combo, keys, the class's state. Floors already seen are
  kept, so going back finds the dead still dead and the doors still open.
- Keys do not cross floors in the first version: each floor's locks are
  solved on that floor.
- Records note the floor reached.
- What resets on death (the floor or the run) is an open question.

## Rules this must keep

- The layer lives in a `03` file, so it is in the co-op host copy: no DOM, no
  `window`, nothing at top level that touches the screen. Its drawing lives in
  a `07` file.
- Seeded generators draw in a fixed order and t22 holds their hashes. The
  layer's own stream keeps them; the layer's output gets its own hashes in
  t22.
- Doors are rock and only rock. Readers of the field get no door checks.
- New per-run state (keys held, doors opened, caches taken) is cleared in
  `resetRun` and kept through `respawn`.
- `interact` is read only where the layer has something in reach, before any
  other action, as at a plaque.
- A new way of hitting (the secret wall) must not reach enemies; it is not an
  attack on them.
- With `DEV` and `NET` both `null`, a gate with no profile plays exactly as
  today.

## The first slice

The sewer, single player:

- `DUN_PROFILE.sewer` with archways, doors and locked doors, one or two path
  locks with keys as grates. One vault holding a cache.
- Doors, locked doors and keys drawn in the sewer's style; the prompt, the
  keys on the HUD, doors on the minimap.
- Keys lying in rooms only (no enemy carriers yet).
- The bridge finder, the key placement, the walk check and the redraw.
- Dev menu: open every door, show every key and lock on the minimap, show
  the graph with its bridges, draw the layer again.

The sewer is first because its tunnels are straight-walled, so a door at a
mouth looks right. It already has dead ends to hide keys in. The cave's
noisy tunnels would need a door that is a slab of rock.

## Later, in this order

1. Portcullis and lever, secret walls, barred doors.
2. Keys carried by enemies.
3. A second gate with a profile and a skin of its own (a roster gate as it is
   built, so the skin is designed with the place).
4. Floors.
5. Traps and trapped doors.
6. Wandering packs (a patrol state for enemies).
7. Doors and keys in co-op (the host owns them; the wire carries opens and
   pickups).

## Tests

- A new script (its number at plan time): over seeds 1 to 200 of every gate
  with a profile, every lock is on a bridge, no key is behind its own lock,
  the walk check reaches the boss, the redraw count stays within the number
  it holds. The layer's hashes for a few seeds hold.
- t22: the layouts of the cave, the sewer and the Grove keep their hashes.
- t23, t24 for the sewer's spawns and enemies, unchanged.
- Screenshots of each door kind shut and open, a key, the HUD with keys held,
  and the minimap with doors, on a phone too.
- t26-build: the host copy holds the layer and names nothing from `07`.

## Notes

The layer gets its own notes file, `docs/notes/dungeon.md` with a row in
`CLAUDE.md`'s table. `world.md` gains the new fields on every world.

## Open questions for the owner

1. Is the draft profile table right in spirit? Which gates should have locks
   at all?
2. What should a cache hold before loot exists: what a rest point gives (my
   suggestion), score, or nothing until loot?
3. Doors kept open through death (my call), or shut again?
4. On a gate with floors, does death send the player back to the floor's
   start or the run's?
5. Should a key's position be hinted (a glint on the minimap once its room is
   seen), or found by exploring only?
