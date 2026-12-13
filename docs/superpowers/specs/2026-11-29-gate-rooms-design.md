# Gate rooms: several gates per rank, twists and a roster

## Intent

> The rank rooms of this design were taken out on 2026-12-13: the hall has six
> portals again, and each asks which gate of its rank to enter
> (`docs/superpowers/specs/2026-12-13-rank-portals-design.md`).

Today each rank has one gate: E is the cave, D is the sewer, C to S are
sealed. The owner wants variety within a rank, so a rank holds several gates,
each a different place with its own scenery, enemies and boss. The six frames
on the hall's north wall become six corridors, each leading to a room for its
rank with that rank's gates inside as arches. The cave and the sewer both
become E gates.

The owner also asked for the Solo Leveling gate lore to be explored so the
gates seen there can be categorised and new ones invented with completely
different scenery and enemies. That catalogue is
`reports/Solo Leveling lore reference/15_gate_catalogue.md` (58 entries, from
the research on disk). The project rule holds: names, characters and
signature moves from the series are not used. The lore gives kinds of
places and, above all, kinds of twists; every gate here is original.

## What this design covers, and in what order it is built

This is several projects. The design settles all of them; each is built,
reviewed and merged to `main` on its own (owner's choice). Project 1 goes
to `main` before any D gate exists, so D's corridor stays sealed and a
Warden kill opens nothing until project 2 lands; the owner accepted that.

1. **The rank rooms** (built first): corridors and rooms in the hall, gates
   as things of their own instead of a grade letter, the sewer moved to E,
   records, clears and the library by gate, co-op and the dev menu along.
2. **The first new gate**: Glowcap Grove, a D gate (owner confirmed; see
   **Order of the roster**).
3. **The twist layer**: rules that can come up on any gate.
4. **The rest of the roster**, one gate per project, in parallel where the
   lanes allow.

## Goals

- A rank is a room of gates. The player walks down a rank's corridor, sees
  that rank's arches and picks one.
- A gate is an identity of its own: id, name, rank, generator, air, whether
  it is built, whether it is built for two. Code that today asks "which
  grade" asks "which gate" where it means the place, and "which rank" where
  it means the rank.
- The cave and the sewer are E gates. Their numbers do not change.
- A rank's corridor opens once **any one gate** of the rank below has had
  its boss killed (by any class, as today), and only while the rank has at
  least one built gate. E is always open. (Owner's choice: A.)
- Records, bests, the ledger and the library tell gates apart.
- Twists are a separate layer that can come up on any gate. (Owner's
  choice: B.)
- A roster of 22 new gates, four arches per rank with the cave and the
  sewer filling two of E's. The owner kept the whole draft.

## Non-goals

- Difficulty or rewards per rank. Ranks still carry none (backlog item 2).
  Moving the sewer to E changes none of its numbers.
- Building any roster gate in project 1.
- The sewer for two. It stays single-player; in the co-op hall its arch is
  sealed, as D is sealed in co-op today.
- A gate harder than its rank (the lore's misread rank) until ranks have
  difficulty.

## Anti-goals

- Anything that reads as the series: no names of its gates, monsters,
  bosses, places or people, no copied set pieces.
- A hall that feels like a menu. The rooms are walked, as the library is.
- Losing a player's progress: a save that has E or D cleared, and every
  kept record, must carry over (see **Carrying old saves over**).

## Constraints (from CLAUDE.md and the notes)

- All `frontend/src/*.js` share one scope; declare a name once. `node frontend/build.mjs`
  after every change. The files `^0[1-6]` are also the co-op host copy: no
  DOM there.
- Every world generator returns the same shape (`world.md`). The hall
  keeps every field `genWorld` returns. Seeded generators draw in a fixed
  order and t22 holds hashes.
- Walls of the hall stand on whole metres (the field is sampled once a
  metre), as the library's do.
- New per-run state is cleared in `resetRun()`.
- With `DEV` and `NET` null the game is the plain single-player game.
- Everything is built from primitives in code: no images, models or data
  loaded from other sites.
- `G.gate` already exists (the exit gate over a dead boss). The new gate
  identity must not take that name.

## Approaches considered for the rooms

1. **One hall world holding the hall, the six corridors and the six rooms**,
   in one field and one mesh, as the library already is. Walking is
   continuous, the co-op hall stays one world that host and pages build
   alike, and nothing new is needed on the wire for the rooms. It costs a
   larger hall grid and more triangles. **Chosen** (my call; the owner
   handed over how it is built).
2. **Each rank room a world of its own**, reached by a fade at the end of
   its corridor. The hall stays small, but every room trip is a load
   break, the co-op wire needs a new world kind, and return points get a
   second layer.
3. **Keep the six frames and pick the gate from a list at the frame.**
   Cheapest, but it is not what the owner asked for: they asked for
   corridors to rooms.

For twists, the owner chose B, a separate layer, over A (a twist built into
each gate) and C (no twists for now).

## Project 1: the rank rooms

### Gates as things of their own

A table `GATES` (its name is the builder's), one entry per gate, in arch
order within its rank:

- `id`: a short lowercase word, the key in saves and records (`"cave"`,
  `"sewer"`, then the roster's ids).
- `rank`: one of `GRADE_IDS`.
- `name`: what the arch, the gate's question and the ledger show.
- `gen`, `env`: the generator and the air, replacing `WORLD_GEN` and
  `ENV_GRADE`. The cave keeps `genWorld` and `ENV_CAVE`, the sewer
  `genSewer` and `ENV_SEWER`.
- `live`: built and enterable (replacing `LIVE_GRADES`).
- `two`: built for two, so open in the co-op hall. Only the cave for now.
- `big`: `newRun` hands `big` to the generator only for a gate that has a
  version for two (the cave); today that test is `grade === "E"`.

Each rank has four arch slots. A rank with fewer gates in the table shows
the rest as sealed arches, so a new gate only fills a slot. The 22 roster
gates go into the table as entries with `live` false from project 1 on,
so their arches show their names sealed. The builder may instead leave
unbuilt slots nameless; the owner should see both in a screenshot and
pick.

`G.grade` stays and means the rank. The gate being run gets its own field
on `G` (not `G.gate`). `newRun(seed, gate, big)` and `enterCave` take a
gate id; everything that used the grade to pick a generator, air or the
big cave uses the gate.

### The hall

- The six frames on the north wall become six corridor mouths, in the same
  places (`hubPortals` x positions, E at +X), each in a frame with the
  rank's colour and letter as today.
- A sealed rank's mouth is closed as a sealed frame is today: solid, dark,
  its letter shown. An open rank's mouth is passable.
- Each corridor leads to its rank's room. The six rooms do not fit side by
  side behind 4.6 m spaced mouths, so corridors turn. The layout is the
  builder's, within these rules: axis-aligned walls on whole metres; a
  corridor at least as long as the library's (10 m, about two seconds at
  the slowest walk); no room shares a wall with another's floor space; the
  library and the plaques are untouched; the co-op hall builds the same
  mesh. A top-down screenshot of the layout goes to the owner before the
  rooms are dressed.
- A rank room holds its four arches against its walls, each built like
  today's portal (frame, collision, floor ring, glow, light, label, return
  point) from one entry, as `hubPortals()` entries are. A label shows the
  gate's name; the rank's letter is on the room's door.
- Stepping into an open arch asks first, as a gate does today (`gateAsk`):
  the question names the gate and its rank. No throws the player out of
  the arch, as today.
- Leaving a run comes back to the hall in front of that gate's arch, in
  its rank room, looking into the room.
- The minimap stays hidden in the hall. Focus and tools refill in the
  rooms too.

### Clears and opening

- The save's `"c"` becomes class id to **gate ids**. `clearGrade` becomes
  a clear of a gate; a rank is cleared when any class has cleared any of
  its gates.
- A rank's corridor is open when the rank is E, or when the rank below is
  cleared and the rank has a `live` gate. With the sewer moved, D has no
  live gate, so D's corridor is sealed until the first D gate is built.
- Within an open rank, an arch is open when its gate is `live` (and, in
  the co-op hall, `two`).

### Records, the ledger and the library

- A record's `gate` becomes the gate id, and it gains `rank`. A best is
  kept per gate, class and mode as now (`runBestKey` already keys on
  `gate`).
- The ledger names the gate and its rank.
- The library keeps its six sets of shelves, one per rank. Within a set,
  each gate has its own board, in arch order, eye level first as today.
  (This changes what was said in the conversation, a shelf per gate: 24
  sets do not fit the room. The builder may propose another split.)

### Carrying old saves over

- In `"c"`, `"E"` becomes `"cave"` and `"D"` becomes `"sewer"`, on load.
  Any other grade letter is dropped, as unknown values are today.
- A kept record with `gate` `"E"` is the cave's and `"D"` the sewer's,
  read as such, with `rank` filled in. Whether the store is rewritten or
  read through a mapping is the builder's call; the bests must come out
  the same.

### Co-op

- The co-op hall is the same hall. Its open arches are the gates with
  `two` true in an open rank, whatever the save holds, so host and pages
  build one mesh (only E opens in co-op today, and that stays).
- `COOP.GRADES` becomes the list of gate ids a room may travel to
  (`["cave"]`). Travel and the world message carry the gate id. The wire
  version (`COOP_V`) goes up.

### Dev menu

- The dev menu's gate and boss jumps list gates, by rank. Only `frontend/src/dev/`
  changes for this.

### Tests

The plan pins them. At least: t8 (open and sealed, by rank and by arch),
t22 (a gate that is not live, the shapes and hashes), t30 and t35 (the
hall's screenshots and the rooms), t34 and t33 (records and their
carrying over), coop-host, coop-wire and the co-op travel tests the plan
names, t26-build.
Screenshots of every room and the hall from above.

## Project 3: the twist layer

A twist is a rule laid over one run of a gate. Most runs have none.

- **Rolled on entry, rarely.** At most one twist per run, rolled when the
  player steps through, from the twists the gate allows. The chance is low
  (owner's choice): a first guess of 1 run in 10, tuned after play, so a
  twist stays a surprise.
- **Switched by hand in the dev menu.** With the dev menu available, a
  twist can be turned on or off during a run already going, not only
  rolled at entry (owner's ask). So every twist's hooks must start and
  stop cleanly at any moment of a run: turning one off puts back what it
  changed (a sealed pause button opens again, waves stop, a red gate's
  light goes back), and turning one on mid-run starts it from where the
  run is. The menu lists the twists that have this; the rule of one twist
  per run binds the roll, not the dev menu. As for the rest of the dev
  menu, the list and its switches live in `frontend/src/dev/` only, and core
  offers the on and off calls they use.
- **Seen or not.** A few twists show on the arch before entry (in the
  lore a red gate is red from outside): the arch's glow changes while
  that twist is rolled for it. The rest are found inside. A twist that
  shows is rolled when the room is entered, not at the arch.
- **Written once.** A twist is an entry with hooks into the run (on
  entering, on a room, on the boss's death, each step), so every twist
  works in every gate. A gate lists the twists that suit it (the roster
  says which); a twist that does not suit a place is never rolled there.
- **Recorded.** A run's record names its twist (project 1 adds the field,
  `twist: null`, so the record's shape is set once). A twist may pay a
  score bonus; the number is a guess for the twist project. Bests stay per
  gate, class and mode, so a twisted run competes with plain ones (my
  call); the twist project sets its bonus knowing that.
- **Co-op later.** Twists are single-player first. In co-op the host
  would roll.

The lore's twists, from the catalogue, and when each can come:

| Twist | In the game | When |
| --- | --- | --- |
| Sealed (trap gate) | the pause screen's Return to base is off until the boss is dead (my call: the death screen keeps it and Exit to main menu always works, so a player is never trapped in the page) | first set |
| Hidden boss | once the boss dies, the gate's own boss comes again, stronger by a scaling table, as `G.edef` scales enemies for two (my call: one generic rule; a gate's own project may give it a second boss of its own instead) | first set |
| Waves | rooms fill in waves instead of standing packs | first set |
| Red gate | shows red on the arch; sealed, colder light, harsher packs | first set, shown on the arch |
| Break | take too long and the gate's enemies spill into the rank room | later |
| Hostile climate | the place's hazard (cold, heat, storm) grows through the run | later |
| One-use key | the boss's door needs a key carried from elsewhere in the gate | later |
| Rule card | a posted rule (no dodging, no blocking) that punishes breaking it | later |
| Misread rank | harder than its rank | once ranks have difficulty |

## The roster

Four arches per rank. Working titles; none is from the series. "Plays
differently" is the place's own rule, always there; twists come on top.
"Open sky" marks a gate with no ceiling, which needs shared renderer work
(a sky and a far view) that the first such gate builds for the rest.

**E: small and plain, beasts**

| Gate | Scenery | Enemies | Boss | Plays differently | Suits |
| --- | --- | --- | --- | --- | --- |
| The cave (built) | cave rooms and tunnels | the E types | the Warden | the plain gate | all first-set twists |
| The sewer (built) | sewer, water, pillars | rats, drowned, brood mother, bloater, eel, siren, grabber | Old Sluicejaw | water slows and hides | waves, sealed, hidden boss |
| Hollow Wood | a forest at night under a low canopy | wolves, thorn crawlers | a great stag | trees block sight; packs circle | waves, hidden boss |
| Drowned Station | an underground station, flooded platforms and tracks | rats, eels in the tracks | a beast that lives in the tunnels | the tracks are water; trains of light pass | sealed, waves |

**D: plain, one big brute**

| Gate | Scenery | Enemies | Boss | Plays differently | Suits |
| --- | --- | --- | --- | --- | --- |
| Salt Flats (open sky) | white salt crust under a pale sky | crawlers that burrow | a burrowing worm | sinkholes open under the player | hidden boss, climate |
| The Quarry (open sky) | an open pit in terraces | stone creatures | a quarry giant | falling rock from the terraces | waves, break |
| Glowcap Grove | a glowing mushroom forest underground | spore puffers, root crawlers | a mother fungus | spore clouds that blind | sealed, waves |
| The Monastery (open sky) | a ruined monastery on a mountain | wind spirits, ruined guardians | an abbot statue | wind pushes; cliff edges | climate, rule card |

**C: caves with an animal boss in its den**

| Gate | Scenery | Enemies | Boss | Plays differently | Suits |
| --- | --- | --- | --- | --- | --- |
| Rime Hollow | a glacier cave | frost brutes, ice wraiths | a beast frozen in the wall | slippery ice; cold | climate, sealed |
| The Wax Hive | a hive of wax tunnels | insect workers, larvae | the hive's queen | walls of wax that can be cut | waves, hidden boss |
| Crystal Warren | a crystal cavern | spiders | a spider on a crystal hoard | webs that hold; crystals that light | sealed, one-use key |
| Canopy Walk (open sky) | a jungle on walkways between trees | climbers, gliders | a great ape | falls between walkways | waves, break |

**B: wild places, rarely shown**

| Gate | Scenery | Enemies | Boss | Plays differently | Suits |
| --- | --- | --- | --- | --- | --- |
| Stilt Marsh (open sky) | a rain marsh with houses on stilts | marsh folk, leeches | the marsh's elder | rain, deep water between stilts | climate, waves |
| Tidal Temple | a temple drowned by tides | tide crawlers, temple guards | the drowned priest | the tide rises and falls | sealed, one-use key |
| The Foundry | a foundry of furnaces and machines | iron workers, sparks | the forge master | furnaces flare; belts move | break, rule card |
| Storm Valley (open sky) | a valley under a storm | storm beasts | a beast that rides the lightning | lightning strikes where it is called | climate, hidden boss |

**A: armies with a boss that speaks**

| Gate | Scenery | Enemies | Boss | Plays differently | Suits |
| --- | --- | --- | --- | --- | --- |
| The Fortress | a fortress held by an army | soldiers in ranks, archers, captains | a warlord who speaks | an army in formations; walls and gates | sealed, waves, rule card |
| Lantern Street | a haunted city street at night | faceless spirits | a spirit that wears the street | lanterns are safe ground | hidden boss, rule card |
| Giants' Rest | a graveyard of giants | bone crawlers, a waking giant | a giant risen whole | huge bones are walls and bridges | break, waves |
| Mirror Palace | a palace of mirrors | reflections of the player | the palace's queen | mirrors that copy and mislead | rule card, one-use key |

**S: huge, emergency scale**

| Gate | Scenery | Enemies | Boss | Plays differently | Suits |
| --- | --- | --- | --- | --- | --- |
| The Spire | a tower of many floors | each floor's own | the tower's master | floors in order; rests between | rule card, one-use key |
| The Great Nest | a vast nest | swarms, guards | a queen with a hidden mate | thousands in waves | waves, hidden boss, break |
| Sky Isles (open sky) | islands floating in the sky | winged hunters | a sky serpent | gaps between islands; wind bridges | climate, break |
| Dead God's World (open sky) | the ruins of a dead god's world | the god's remnants | the god's last guard | the ground shifts with its heartbeat | all |

Every enemy, boss and rule above is a first idea for that gate's own
project to design properly with the owner.

## Order of the roster

The first step is the owner's choice; the rest is my proposal, the owner's
to change:

1. **A D gate first.** Moving the sewer leaves D empty, so a player's
   progress stops at E until one exists. **Glowcap Grove** is the cheapest
   D gate: it keeps a ceiling and builds on the cave's tech (crystal glow
   is already in the renderer).
2. The twist layer, so every later gate is built knowing its hooks.
3. Then by lanes in parallel: a second E gate, the first open-sky gate
   (which builds the sky for the others), then up the ranks.

## Left to the builder

- The hall's layout within the rules above, shown to the owner from above.
- Names in code (`GATES`, the field on `G`), as long as `G.gate` stays the
  exit gate.
- How the library's boards are split per gate, if the board per gate does
  not fit.
- Whether old records are rewritten or read through a mapping.
