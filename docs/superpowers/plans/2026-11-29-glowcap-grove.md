# Glowcap Grove (first branch) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Glowcap Grove, the first D gate (reached from the dev menu
only), and a per-rank difficulty table. The Grove has:
- its own level builder;
- props that fade near the camera;
- ink blots;
- five kinds of enemy.

**Architecture:**
- **The rank table.** `RANK_SCALE` in `06_game.js` gives each run an enemy
  table through `G.edef`, plus an attack limit and a plan and pack size.
- **The level.** `genGrove` in new `03f`/`03g` files is built from the
  cave's shared builders, cut into pieces as the sewer is. Props carry a new
  material byte that the lit shader dithers away between the camera and the
  player.
- **The blots.** Their state lives in a host-safe `06f` file and is drawn on
  a DOM canvas under the HUD (`08g`).
- **The enemies.** Each is an `EDEF` entry with `EBEH` hooks (`06g`),
  bodies (`05c`) and effects (`07d`).

**Tech Stack:** Plain JS concatenated into one scope (no modules, no
dependencies), own WebGL2 renderer, Playwright/Chromium tests through
`frontend/test.mjs`.

**Spec:** `docs/superpowers/specs/2026-11-29-glowcap-grove-design.md`. Its
parent is `docs/superpowers/specs/2026-11-29-gate-rooms-design.md`. A code
map from planning, with file:line references, is at
`/private/tmp/claude-502/-Users-maxlerman-Documents-Research--research-dungeon-raze/05fbbf8b-0ef7-455d-9043-dc6a4e35c5a2/scratchpad/grove-codemap.md`.
It is a guide; trust the code where they differ.

## Global Constraints

**The project's rules (CLAUDE.md):**
- **Build and notes.** Run `node frontend/build.mjs` after every source change. Notes
  go in the same commit as the code they describe. Read the notes file for
  every system you touch before editing it (the CLAUDE.md table).
- **Commits.** No `Co-Authored-By` or `Claude-Session` trailers.
- **One scope.** All `frontend/src/*.js` files share one scope, with no imports or
  exports. Declare each name once across `frontend/src/`.
- **The host copy.** Files matching `^0[1-6]` are also the co-op host copy:
  no DOM, no `window`, nothing at top level that touches the screen. The
  Grove's DOM drawing goes in `07`+ or `08`+ files.
- **Generators.** Every world generator returns the same shape (`world.md`).
  New fields are added to all of them, as empty values where they mean
  nothing. Seeded generators use `rng(seed)` only, never `Math.random`,
  and draw in a fixed order.
- **Hashes.** The cave's and the sewer's t22 hashes must not change. t22
  gains the Grove's.
- **Enemy rules.**
  - Damage to enemies goes through `hitEnemy`, to the player through
    `hurtPlayer`, and holds through `grabPlayer`.
  - Every enemy move goes through `eStep`.
  - Behaviour only one type has is a hook in `EBEH`, not a branch in
    `enemyUpdate`.
  - A new way of targeting skips falling, hidden or aloft enemies and
    respects `safe`. A new way of killing or moving an enemy respects the
    training dummy.
- **Run state.** New per-run state is cleared in `resetRun()`. Anything
  that must not outlive a death is also cleared in `respawn`: the blots and
  the snare.
- **Input.** Game code reads input only through `held(action)` and
  `hit(action)`.
- **Single player.** With `DEV` and `NET` both `null` the game is the plain
  single-player game.
- **No assets.** Everything is generated in code.

**What the design fixes:**
- **Unreachable for now.** The Grove's `GATES` entry stays `live: false`.
  D's corridor stays sealed, and a `--release` build cannot reach the
  Grove. A run there is never a clear and writes no record.
- **Names.** None from the D&D article: myconid, shrieker, gas spore,
  violet fungus and necrohulk stay out of the game. The working names are
  Spore Puffer, Root Crawler, Wailcap, Lurkcap, Overgrown Husk, Overgrown
  Brute and Overgrown Spitter.
- **D's rank table**, a first guess:
  - health ×1.25;
  - damage ×1.2;
  - wind-ups ×0.9;
  - 3 enemies may attack at once (E: 2);
  - packs ×1.2;
  - a 5 by 5 plan (E: 4 by 4).

  E is identity.
- **Blots:**
  - they cover at most 35 percent of the screen;
  - the centre is hit less than the edges;
  - at the cap a new blot refreshes the oldest;
  - they are cleared by death, by leaving and by `resetRun()`;
  - under reduced motion they do not drift.

  Blots are drawn over the world and under every HUD element and touch
  control.
- **See-through.** A prop between the camera and the player fades, so the
  player is never hidden by scenery.
- **Snare.** The crawler's snare is not a hold. The player cannot move,
  dodge or sprint, but can turn, attack and guard. It ends when a hit lands
  on the crawler, or after 2 s.
- **Cling.** An overgrown type's first killing blow leaves it on 1 health,
  once. The dummy never clings.
- **The exit.** It opens in the heart glade once every enemy there that can
  be hit (not `hidden`) is dead. It shows the win screen and records
  nothing.

## Review Focus

These are the five ways the spec implies this could fail that no task's main
tests exercise, most likely first. Each has a test added to the task that
owns it.

1. **A phone rotated or resized with blots on screen.** The blot canvas
   follows the new size and the blots keep their place as fractions of the
   screen (Task 4).
2. **A death, a class change or god mode while snared.** None of them
   leaves the player rooted, and god mode refuses a snare (Task 5).
3. **Pausing with blots on screen.** The blots hold under the pause screen
   and carry on after it, with no timer running while paused (Task 4).
4. **The camera itself inside a curtain or a tall cap.** It is still
   see-through, so the view is never a wall of root (Task 3).
5. **The rank table reaching the wrong place.** The hall, the training
   dummy, E gates and E co-op are untouched (Task 1).

---

### Task 1: The per-rank table

**Files:**
- Modify:
  - `frontend/src/06_game.js`: next to `G.edef`'s use in `newRun` (~2449), `takeToken`
    (~2782), and `G.grade`'s comment (~43);
  - `frontend/src/06c_coopwire.js` (`coopTwoDefs`, ~50);
  - `frontend/src/06d_coophost.js` (~404) and `frontend/src/07c_coopclient.js` (~523), the
    callers;
  - `frontend/src/09_main.js` (the `DF` literal, ~940);
  - `docs/notes/enemies.md` (a section "Ranks").
- Test: create `frontend/tests/t37.mjs` (smoke mode).

**Interfaces:**
- Produces:
  - `RANK_SCALE` (in `06_game.js`):
    `{ E: {hp:1, dmg:1, wind:1, turns:2, pack:1, plan:4}, D: {hp:1.25, dmg:1.2, wind:0.9, turns:3, pack:1.2, plan:5} }`.
  - `rankScale(rank) -> entry`: returns `RANK_SCALE[rank]`, or E's entry
    for a rank with none yet (comment: no gate of C to S is built).
  - `rankDefs(rank) -> object | null`: `null` when the entry is identity
    (E). Otherwise there is one entry per `EDEF` type: `Object.create(def)`
    with `hp = Math.round(def.hp * s.hp)` and a rebuilt `atks`, in which each
    attack is copied with `dmg = Math.round(dmg * s.dmg)` when it has a `dmg`,
    and `wind = wind * s.wind`. The dummy is the same object as
    `EDEF.dummy`. `EDEF` is never changed.
  - `coopTwoDefs(base = EDEF)`: scales `base`'s entries instead of `EDEF`'s.
    Both callers pass `G.edef || EDEF`, so the rank comes first, then two.
  - `turnLimit() -> number`: `NET && NET.two ? COOP_TWO.turns : rankScale(G.grade).turns`.
    `takeToken` uses it in place of the literal 2.
  - In `newRun`, after `resetRun()` and before `spawnEnemies()`:
    `G.edef = rankDefs(G.grade)`. `enterHub` leaves `G.edef` null.
  - DF exports: `RANK_SCALE, rankScale, rankDefs, coopTwoDefs, turnLimit, takeToken`.

- [ ] **Step 1: Write the failing test `frontend/tests/t37.mjs`.** Use the usual
  `step(name, body)` wrapper (`G.manual = true`), with these steps:

```js
// "E gates and the hall are untouched"
DF.newRun(5); const a = DF.G.edef === null && DF.turnLimit() === 2;
DF.newRun(5, "sewer"); const b = DF.G.edef === null && DF.turnLimit() === 2;
DF.enterHub(); const c = DF.G.edef === null;
return { pass: a && b && c && DF.rankDefs("E") === null };

// "D scales health, damage and wind-ups, and leaves EDEF alone"
const before = JSON.stringify(DF.EDEF);
const d = DF.rankDefs("D"), h = DF.EDEF.husk, s = h.atks.swipe;
return { pass: d.husk.hp === Math.round(h.hp * 1.25)
  && d.husk.atks.swipe.dmg === Math.round(s.dmg * 1.2)
  && Math.abs(d.husk.atks.swipe.wind - s.wind * 0.9) < 1e-9
  && d.husk.speed === h.speed && d.dummy === DF.EDEF.dummy
  && d.warden.hp === Math.round(DF.EDEF.warden.hp * 1.25)
  && JSON.stringify(DF.EDEF) === before };

// "a D run uses D's table, and keeps it through a death"
DF.newRun(5, "grove"); const t = DF.G.edef && DF.G.edef.husk.hp === Math.round(DF.EDEF.husk.hp * 1.25);
DF.respawn(); return { pass: t && DF.G.edef.husk.hp === Math.round(DF.EDEF.husk.hp * 1.25) && DF.turnLimit() === 3 };

// "three attack at once in D, two in E": put 5 aware husks round the player,
// sim 4 s, and record the most tokens held at once. D: === 3; E (newRun(5)): === 2.

// "co-op composes rank first, then two"
const two = DF.coopTwoDefs(), twoD = DF.coopTwoDefs(DF.rankDefs("D"));
return { pass: two.husk.hp === DF.coopTwoDefs(DF.EDEF).husk.hp && twoD.husk.hp > DF.rankDefs("D").husk.hp };

// "rankScale": D.plan 5, E.plan 4, rankScale("S") === RANK_SCALE.E.
```

- [ ] **Step 2: Run it and check it fails.**
  `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t37.mjs node frontend/test.mjs smoke`
  Expected: FAIL, because `rankDefs` is not defined.
- [ ] **Step 3: Implement the interfaces above.** `G.grade`'s comment now
  says it is the run's rank and that `turnLimit` reads it.
- [ ] **Step 4: Run t37, then the co-op and enemy tests.** Run t37, t10,
  t24 (smoke), `node frontend/tests/coop-host.mjs`, `node frontend/tests/coop-warden.mjs`,
  `node frontend/tests/coop-caves.mjs` and t27 (smoke). Expected: all pass.
- [ ] **Step 5: Write the notes.** In `enemies.md`, the "Ranks" section
  covers:
  - the table, its numbers as guesses;
  - `rankDefs`;
  - `turnLimit`;
  - the co-op order;
  - that a generator reads `pack` and `plan` from `rankScale`.

  In `zones.md`, one line where `G.grade` is described.
- [ ] **Step 6: Commit.** `git commit -m "feat: a per-rank table: D's
  enemies hit harder, wind up quicker and three attack at once"`

### Task 2: The Grove's layout (`genGrove`) and its exit

**Files:**
- Create:
  - `frontend/src/03f_grove.js`: `GROVE` and `genGrove`, the layout, field, stalks,
    shrines, placeholder spawns, a plain mesh and pieces;
  - `docs/notes/grove.md`.
- Modify:
  - `frontend/src/06_game.js`: `GATE_GEN.grove = genGrove`; `openGate`
    generalised; `heartUpdate`;
  - `frontend/src/09_main.js`: DF exports;
  - `frontend/src/03_world.js`, `frontend/src/03b_hub.js` and `frontend/src/03c_sewer.js`: the new
    shared fields;
  - `frontend/tests/t22.mjs`;
  - `CLAUDE.md`: a table row;
  - `README.md`: test table rows.
- Test: create `frontend/tests/t38.mjs` (smoke mode).

**Interfaces:**
- Consumes: `rankScale(gateDef("grove").rank)` from Task 1, read inside
  `genGrove` at call time; `planGraph`, `linkGraph`, `marchWalls`,
  `fieldFns`, `meshSink`, `cutPieces`, `visiblePieces`.
- Produces:
  - `genGrove(seed) -> world`, the shared shape (`world.md`) with
    `boss: null` (the map's trap 2: a `boss` would make `G.inBoss` silence
    the heart glade).
  - **New fields on every generator:**
    - `heart` (`null` except the Grove's, `{ node, x, z, r }`);
    - `stalks` (`[]` except the Grove's, `[{ x, z, r }]`);
    - `props` (`[]`, which Task 3 fills for the Grove).
  - **Grove-only fields:** `grove: true`, for tests only (nothing reads it
    to branch), plus `F` and `mat`.
  - **Nodes.** Grove nodes carry `kind`, one of `"start" | "glade" | "rest"
    | "heart"`, and `alcoves: [{ x, z, r }]`.
  - `GROVE`: the tuning constants. Plan spacing and jitter, tunnel radius,
    bends per tunnel (at least 2), alcoves per glade (1 to 3), stalks per
    glade, pieces (as `SEWER.piece`).
  - `openGate(at = G.world.boss)`: sets `G.gate = { x: at.x, z: at.z, t: 0 }`.
    The existing caller is unchanged.
  - `heartUpdate()`: runs each play step while `G.world.heart` is set and
    `!G.gate`. Once no enemy with `e.node === heart.node`, `!e.dead`,
    `!e.hidden` and `!e.def.dummy` remains, it calls
    `openGate(G.world.heart)`, says "The way out opens", and plays
    `SFX.shrine()`.
  - DF exports: `genGrove, GROVE, openGate`.
- **The layout rules:**
  - **Size.** `plan.GX = plan.GZ = rankScale(rank).plan` (5 by 5, so 25
    nodes).
  - **Glades.** Node 0 is the lit start. The last node in `path` is the
    heart.
  - **Rest points.** Glades at `path[3]`, `path[6]`, … (every third, not
    the heart) are rest glades with a shrine. `shrines[0]` is the start.
  - **Alcoves.** Every glade that is not the start or the heart has 1 to 3
    alcoves stamped into the field off its rim.
  - **Stalks.** They are written into `F` as holes, as the sewer's piers are,
    and kept clear of tunnels' mouths, shrines and spawns.
  - **Spawns (placeholder until Task 6).** Every glade that is not a rest
    glade or the start gets cave types (`husk`, `brute`, `spit`), with
    counts from the cave's pack sizes × `rankScale(rank).pack`, rounded.
    The heart gets the largest pack, at least 3. A comment says Task 6
    replaces them.
  - **The mesh.** Floor, walls (`marchWalls`), ceiling (`ceilAt`) and stalks,
    in placeholder moss colours. `mat` is filled; dressing is Task 3's.
  - **The draw streams.** Layout and spawns draw from `Rn = rng(seed)`.
    Anything Task 3 adds draws from a separate stream, as `03c`'s `Rd` does.

- [ ] **Step 1: Write the failing test `frontend/tests/t38.mjs`.** A
  `grove(name, body, seed = 5)` wrapper runs `DF.newRun(seed, "grove")`
  first. Steps:

```js
// "25 glades, every one reachable, path ends at the heart"
const w = DF.G.world, n = w.nodes;
const reach = n.every(o => w.route(w.spawn.x, w.spawn.z, o.x, o.z, 0.5) !== null);
const h = w.path[w.path.length - 1];
return { pass: n.length === 25 && reach && w.heart.node === h && n[h].kind === "heart" && w.boss === null };

// "tunnels twist more than the cave's": mean over edges of (length of pts polyline /
// straight distance a..b), for Groves 1, 7, 99 and caves 1, 7, 99 (DF.newRun(s)).
// pass: groveMean > caveMean + 0.05 and every Grove edge has pts.length >= 4.

// "glades have alcoves": every node with kind "glade" has 1 <= alcoves.length <= 3,
// and each alcove centre has fieldAt > 0.5.

// "stalks are solid": every stalk has fieldAt(s.x, s.z) < 0, w.los fails across
// its centre (from s.x - s.r - 1 to s.x + s.r + 1), and no spawn or shrine lies
// within s.r + 1 of it. Mean stalks per glade >= 2.

// "rest points every third glade": let want = 1 + count of k in 3, 6, 9, ...
// with k < path.length - 1. shrines.length === want; shrines[0].lit;
// every other shrine's node has kind "rest".

// "spawns stand on open floor and the heart holds the biggest pack":
// every spawn fieldAt > 0.6; the heart's count >= 3 and >= every other node's.

// "builds in under 2 s": performance.now() around DF.genGrove(11).
// "everything the camera can see is in a drawn piece": copy t22's step
// (seeds 2, 5, 9), pass: miss === 0.
// "no frame draws more than the whole of E cave 99": copy t22's async budget
// step (cap 81835 triangles) along the Grove's route.

// "the exit opens when the heart's visible pack is dead": mark one heart enemy
// hidden = true, DF.kill every other heart enemy, DF.sim(0.2):
// G.gate set at heart.x/z. Then put the player on the gate, DF.sim(1.5):
// G.state === "win", G.bossDead === false, and the stored record count is
// unchanged. Also: before any kill, sim(0.2) leaves G.gate null.

// "a Grove run is not a clear and the arch stays sealed":
// DF.archOpen(DF.gateDef("grove"), false) === false after the win above.
```

- [ ] **Step 2: Add the Grove's hashes to `frontend/tests/t22.mjs`.** Add a step
  "Grove layouts keep their hashes" in the form of the sewer's step. It runs
  `DF.genGrove(s)` for 1, 7 and 99 and records
  `[h(pos), h(col), h(mat), hs(JSON.stringify(spawns)), hs(JSON.stringify(pieces)) ^ h(pieceGrid), hs(JSON.stringify([lights, halos]))]`.
  Print `got` on the first run and paste it as `GOLD`, with a comment
  naming this task. The cave's and the sewer's `GOLD` must not change.
- [ ] **Step 3: Run t38 and check it fails.**
  `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t38.mjs node frontend/test.mjs smoke`
  Expected: FAIL, because `genGrove` is not defined.
- [ ] **Step 4: Implement `genGrove`, the new shared fields, `openGate(at)`,
  `heartUpdate`, `GATE_GEN.grove` and the DF exports.** Follow
  `genSewer`'s outline (code map 1.2). Rooms and tunnels are stamped into
  `F` with `max`, and stalks with `min`.
- [ ] **Step 5: Run the tests.** Run t38, t22, t31 (smoke), t8, t26 (hub)
  and `node frontend/tests/t26-build.mjs`. Expected: all pass. The cave's, the
  sewer's and the big cave's hashes are unchanged.
- [ ] **Step 6: Take screenshots and look at them.** Add steps to t38 for
  `grove_top` (from above), `grove_glade` and `grove_tunnel`. Look at each.
- [ ] **Step 7: Write the notes.**
  - `grove.md` covers the layout, its rules, the fields, the exit and the
    tests.
  - `world.md` gets the three new shared fields.
  - CLAUDE.md's table gets a row: "Glowcap Grove: its layout, dressing,
    blots and enemies (`03f`, `03g`, `05c`, `06f`, `06g`, `07d`, `08g`)",
    pointing to `grove.md`, `d-enemies.md` and `enemies.md`, with tests
    t22, t37, t38, t39 and t40.
  - The README's test table gets rows for t37 and t38.
- [ ] **Step 8: Commit.** `git commit -m "feat: Glowcap Grove's layout:
  25 glades, twisting root tunnels, alcoves, solid stalks, an exit in the
  heart glade"`

### Task 3: The Grove's look, the see-through props and its sound

**Files:**
- Create: `frontend/src/03g_grovedress.js` (`dressGrove`: glowing caps, tall caps,
  root curtains, hanging fungus, a few lights).
- Modify:
  - `frontend/src/03_world.js` (`MAT.PROP = 3`);
  - `frontend/src/02_gl.js`: the water test becomes `vMat > 1.5 && vMat < 2.5`;
    uniforms `uSeeA` and `uSeeB`; a dither discard for `vMat > 2.5`;
    `R.setSee(a, b)`; the `R.seeOff` test switch;
  - `frontend/src/07_render.js`: set the see-through segment each frame;
  - `frontend/src/06_game.js`: `ENV_GROVE`, `GATE_ENV.grove`, `groveSoundsUpdate`;
  - `frontend/src/04_audio.js`: `SFX.creak()`, `SFX.puff()`;
  - every generator (`sounds` field);
  - `frontend/tests/t22.mjs` (the Grove's `GOLD` only);
  - `docs/notes/rendering.md` and `docs/notes/grove.md`.
- Test: `frontend/tests/t38.mjs` (extend).

**Interfaces:**
- Consumes: Task 2's `genGrove` world, its separate dressing stream, and
  `world.props`.
- Produces:
  - **`world.props`** holds `[{ kind, x, z, r, h }]`, where `kind` is one
    of:
    - `"cap"`: glowing, the colour and glow lurkcaps copy;
    - `"tall"`: 2.5 to 4 m;
    - `"curtain"`: hangs from the ceiling to between 0.6 and 1 m above the
      floor;
    - `"hang"`.

    Every prop is mesh only, never in `F`, and all of it is written with
    `MAT.PROP`.
  - **`GROVE_GLOW`:** the cap palette, linear colours with glow from 0.6
    to 1, blue-green. Task 6's lurkcap reads it.
  - **The see-through rule** (`02_gl.js`). For a fragment with
    `vMat > 2.5`, take its distance to the segment from `uSeeA` (the camera)
    to `uSeeB` (the player at y 1.1), with the projection `t` between 0 and
    1. If that distance is under 1.1 m, discard 3 of each 4 pixels on a 2 by
    2 ordered dither of `gl_FragCoord`. `R.setSee(a, b)` sets the segment,
    and `render()` calls it each frame with `R.cam` and the player.
    `R.seeOff = true` turns the rule off, for tests.
  - **`ENV_GROVE`:** a first guess of
    `{ amb: [0.05, 0.08, 0.09], fog: [0.01, 0.03, 0.035], fogD: 0.036 }`.
    The Grove's cut uses it, as the sewer's uses `ENV_SEWER`.
  - **Sound.** Every generator returns `sounds` (`null`, or `"grove"` for
    the Grove). `groveSoundsUpdate(dt)` plays `SFX.creak()`, `SFX.drip()`
    and `SFX.puff()` at random intervals while `G.world.sounds === "grove"`,
    with rates in `GROVE.sound`.
  - DF exports: `GROVE_GLOW, ENV_GROVE`.

- [ ] **Step 1: Write the failing steps in t38.**

```js
// "props are scenery and plenty": props.length > 0; every prop's fieldAt(x, z) > 0;
// each glade (kind "glade" or "heart") has >= 3 "tall" and >= 2 "curtain" within its r;
// every "curtain" has a bottom between 0.6 and 1 m.

// "a curtain between the camera and the player lets the player show" (async;
// copy t32's R.end canvas copy). Pick a curtain, stand the player 2.5 m beyond
// it, and put the camera so that the boom passes through it. Render with the
// player and without (player moved 40 m away), with R.seeOff false and then true.
// diff = the share of pixels inside the player's projected box that differ by
// more than 24 in any channel. pass: diffOn > 0.3 && diffOff < 0.1.

// Review Focus 4, "the camera inside a prop is still see-through": the same test
// with the camera placed inside a "tall" cap's radius. pass: diffOn > 0.3.

// "every world says its sounds": the Grove "grove"; cave, sewer and hub null;
// typeof DF.SFX.creak === "function" && typeof DF.SFX.puff === "function".
```

- [ ] **Step 2: Run t38 and check the new steps fail.**
- [ ] **Step 3: Implement the interfaces above.** Then update only the
  Grove's `GOLD` in t22, with a comment naming this task.
- [ ] **Step 4: Run the tests.** Run t38, t22, t9, t11 and t35 (their own
  modes, as `rendering.md` says) and `node frontend/tests/t26-build.mjs`. Expected:
  all pass. Look at t9's and t11's shots of the cave, the sewer and the
  hall: the shader change must not alter them.
- [ ] **Step 5: Take screenshots and look at them.** Take `grove_glade`,
  `grove_tunnel`, `grove_heart`, `grove_curtain` (the see-through case), and
  `iphone-se-grove_glade` (`DEVICE=iphone-se`).
  - **The aim:** glades read by their glow, and the gaps are dark but not
    black.
  - **If not:** tune `GROVE_GLOW`, `ENV_GROVE` and the densities, then
    update the Grove's `GOLD`.
- [ ] **Step 6: Write the notes.**
  - `rendering.md`: `MAT.PROP`, the see-through rule and the water test.
  - `grove.md`: props, glow, light, sound.
- [ ] **Step 7: Commit.** `git commit -m "feat: the Grove's glowing caps,
  root curtains and sound, and props that fade between the camera and the
  player"`

### Task 4: Ink blots

**Files:**
- Create:
  - `frontend/src/06f_blots.js`: the state and rules, host safe;
  - `frontend/src/08g_blots.js`: the drawing, onto a DOM canvas.
- Modify:
  - `frontend/index.tpl.html`: `<canvas id="blots" class="vig">` after `#vigW` and
    before `#hud`;
  - `frontend/src/06_game.js`: `blotsUpdate` in the play step, clears in
    `resetRun` and `respawn`;
  - `frontend/src/08_hud.js` or `09_main.js`: call `drawBlots()` each frame and
    resize with the window;
  - `frontend/src/09_main.js`: DF exports;
  - `docs/notes/grove.md` (a section "Blots"), `docs/notes/touch.md` (a
    line on the layer);
  - `README.md`.
- Test: create `frontend/tests/t39.mjs` (smoke mode; also run with `DEVICE`).

**Interfaces:**
- Produces:
  - **`BLOT`:** `{ cap: 0.35, clear: 0.2, rMin: 0.09, rMax: 0.16, life: 4,
    fade: 1.5, drift: 0.02 }`, all guesses.
  - **`G.blots`:** `[{ x, y, r, t, seed }]`.
    - `x` and `y` are fractions of the screen's width and height, from 0
      to 1.
    - `r` is a fraction of the screen's shorter side.
    - `t` is the blot's age in seconds.
  - **`blotCover() -> number`:** the sum of `Math.PI * r * r`. On a
    landscape screen it is never less than the share truly covered, so
    holding it at or under `BLOT.cap` holds the cap.
  - **`blotPlayer(n) -> number`:** adds up to `n` blots and returns how many
    were added or refreshed.
    - **Placement.** Each blot's centre lies at least `BLOT.clear` (in
      shorter-side units) from the screen's centre, so the edges are hit
      more than the middle. `Math.random` is allowed here.
    - **At the cap.** A blot that would take `blotCover()` over `BLOT.cap`
      instead refreshes the oldest blot (`t = 0`, same place).
    - **When it does nothing:** in god mode, or when `G.state !== "play"`.
  - **`blotsUpdate(dt)`.** It ages each blot and drops it at `BLOT.life`.
    Unless `RM` is set, it drifts `y` down by `BLOT.drift * dt`. It runs
    only in the play step, so a pause holds blots. `RM` lives in
    `09_main.js`, so `06f` cannot read it at load time: pass it in, or read
    a `G` field the main file sets, the builder's choice. It must stay
    host safe.
  - **`drawBlots()`** (`08g`). It sizes `#blots` to `innerWidth ×
    devicePixelRatio` on every resize and draws each blot as a seeded
    irregular splat, dark green-black, opacity 0.92, fading over the last
    `BLOT.fade` s.
  - **Clearing.** `G.blots = []` in `resetRun()` and `respawn()`, so a
    death, a new run and the hall all clear them.
  - DF exports: `BLOT, blotPlayer, blotCover, blotsUpdate`.

- [ ] **Step 1: Write the failing test `frontend/tests/t39.mjs`.**

```js
// "the cap holds and the oldest is refreshed": DF.newRun(5, "grove"); DF.show("play");
// G.state = "play"; DF.blotPlayer(50); const n = G.blots.length;
// pass: DF.blotCover() <= 0.35 + 1e-9 && n > 0. Then DF.sim(1); const old = the blot with
// the largest t; DF.blotPlayer(1): G.blots.length === n && old.t === 0.

// "the middle is spared": every blot's hypot((x-0.5)*W/S, (y-0.5)*H/S) >= 0.2,
// with S = min(W, H), over 200 blots from 20 calls (clear between).

// "they fade out and are gone": blotPlayer(3); DF.sim(4.1): G.blots.length === 0.

// "a death, a new run and the hall clear them": blotPlayer(3); DF.respawn() -> 0;
// again, then DF.newRun(5, "grove") -> 0; again, then DF.enterHub() -> 0.

// "god mode and other states add none": G.state = "pause"; blotPlayer(3) === 0.

// "reduced motion holds them still": DF.setRM(true); blotPlayer(1); y0; DF.sim(1): y === y0;
// DF.setRM(false); DF.sim(1): y > y0. Restore RM in a finally.

// Review Focus 3, "a pause holds them" (async): blotPlayer(2) and record t;
// open the pause screen through its real path; wait 1000 ms of real frames
// (G.manual false), then t is unchanged. Resume, wait 500 ms, then t has grown.

// "the layer sits under the HUD and the controls": #blots's previous element
// sibling is #vigW and its next is #hud; computed position absolute, z-index auto,
// pointer-events none; #touch's z-index is 3.

// Review Focus 1, "a resize keeps them in place" (DEVICE runs only, else
// skip): blotPlayer(3); keep x/y; __viewport(h, w) then back; the canvas width
// === innerWidth * devicePixelRatio after each; x and y unchanged.

// Shots: "t39-blots" (desktop) and the same step on DEVICE runs, which name
// the device in the file.
```

- [ ] **Step 2: Run t39 and check it fails.**
  `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t39.mjs node frontend/test.mjs smoke`
  Expected: FAIL, because `blotPlayer` is not defined.
- [ ] **Step 3: Implement the interfaces above.**
- [ ] **Step 4: Run the tests.**
  - t39 on desktop, then
    `DEVICE=iphone-se SCRIPT=$PWD/frontend/tests/t39.mjs node frontend/test.mjs smoke` and
    `DEVICE=iphone-16-pro-max …`.
  - Then t13 and t19 with `DEVICE=iphone-se`, t30, t33 (smoke) and
    `node frontend/tests/t26-build.mjs`.

  Expected: all pass. Look at the three `t39-blots` shots: the HUD, the
  stick, the buttons and the pause button sit on top of any blot.
- [ ] **Step 5: Write the notes.** `grove.md` "Blots" covers the rules,
  numbers as guesses, the API and the tests. `touch.md` gets one line on the
  layer's place under `#touch`. The README gets a row for t39.
- [ ] **Step 6: Commit.** `git commit -m "feat: ink blots over the game
  view, under the HUD and the controls"`

### Task 5: The spore puffer, the root crawler and the snare

**Files:**
- Create:
  - `frontend/src/05c_grovebodies.js`: `EFIG` and `EPOSE` for `puffer` and `crawler`;
  - `frontend/src/06g_grovebeh.js`: the `EDEF` entries added as `EDEF.puffer = …`,
    `EBEH` hooks, `SPORE`, `ROOT`;
  - `frontend/src/07d_grovefx.js`: the spray puffs and the crawler's ripple, called
    beside `drawWakes()`.
- Modify:
  - `frontend/src/06_game.js`:
    - `rootPlayer`/`releaseRoot`, beside `grabPlayer`;
    - the root's effect on input, `startDodge`, movement and knockback
      (code map 5.2);
    - clears in `respawn`, `makePlayer`, `setClass` and `resetRun`;
    - `cloudsUpdate`: a cloud `kind`;
  - `frontend/src/07b_dfx.js`: `drawClouds` draws the `"spore"` kind;
  - `frontend/src/08_hud.js`: "ROOTED" in the buff line;
  - `frontend/src/09_main.js`: DF exports;
  - `frontend/src/dev/10_dev.js`: nothing; check `devGate("grove")` still works;
  - `docs/notes/d-enemies.md`, `docs/notes/player.md` (a section "Roots"),
    `CLAUDE.md` (a rule line), `docs/notes/grove.md`.
- Test: create `frontend/tests/t40.mjs` (smoke mode).

**Interfaces:**
- Consumes: `blotPlayer(n)` (Task 4); `G.edef` (Task 1).
- Produces:
  - **`puffer`** (`"Spore Puffer"`):
    - **Stats:** threat 1, hp 40, posture 30, speed 1.6, r 0.6, sight 14.
    - **Attack:** `spray`, `{ style: "cast", kind: "spray", wind: 0.9, act: 0.35, rec: 0.8, dmg: 6, reach: 4, arc: 0.6, trig: 4 }`.
    - **The swell.** `EPOSE` swells the body through the wind-up.
    - **The spray** (`act` hook): if the player is within `reach` and within
      `arc` radians of its facing, call `hurtPlayer(a.dmg, e, a)`. On
      `"hit"`, also `blotPlayer(2)`. A block, a parry or a dodge's
      invulnerability gives no blot.
    - **Its death** (`death` hook): push
      `{ kind: "spore", x, z, r: SPORE.r, t: 0, tick: 0 }` to `G.clouds`.
  - **`SPORE`:** `{ r: 1.2, life: 3, tick: 0.5 }`. A `"spore"` cloud does no
    damage to anyone. Each tick with the player inside, it calls
    `blotPlayer(1)`. A cloud with no `kind` is the bloater's, unchanged.
  - **`crawler`** (`"Root Crawler"`):
    - **Stats:** threat 1, hp 34, posture 30, speed 3.0, r 0.45, sight 12,
      `ambush: true` (it starts `hidden`).
    - **Moving.** Its `step` moves it under the floor through `eStep`
      toward a player in sight.
    - **The tell.** Within 1.2 m it holds still under the player for 0.7 s
      while `crawlerTell(e)` is true and the ripple is drawn.
    - **The snare.** Then it surfaces (`hidden = false`). If the player is
      still within 1.2 m and not invulnerable, it hits for 4 through
      `hurtPlayer` and calls `rootPlayer(e, ROOT.max)`. Otherwise it stays
      up for 1 s, hittable, then sinks.
    - **Breaking free.** Any hit that lands on it calls `releaseRoot()`.
    - **After a snare,** or when it lets go, it sinks again (hidden),
      waiting at least 4 s before the next snare.
  - **`ROOT`:** `{ max: 2 }`.
    - **`rootPlayer(e, t) -> bool`** refuses where `grabPlayer` refuses:
      god mode, not playing, invulnerable, dead, execute, blink, inspect,
      grapple, held. Otherwise it sets `p.root = t` and `p.rootBy = e`.
      `p.root` counts down. The root ends at 0, on `releaseRoot()`, or when
      `rootBy` dies.
    - **While `p.root > 0`:**
      - the input's move length is 0, so there is no walk, sprint or dash,
        but turning still follows the raw input;
      - `startDodge` refuses (unless `free`);
      - final movement and knockback are zeroed;
      - blink, grapple and tool dashes refuse;
      - attack and guard work.
  - `crawlerTell(e) -> bool`.
  - DF exports: `SPORE, ROOT, rootPlayer, releaseRoot, crawlerTell, cloudsUpdate`.

- [ ] **Step 1: Write the failing test `frontend/tests/t40.mjs`.** Use t23's
  `arenaOf(type, dist, name, body)` pattern on `DF.newRun(5, "grove")`,
  with `keep()` holding health and stamina. Steps:

```js
// puffer: "swells, then sprays a blot": alertE, sim until state "act"; the time
// spent in "wind" >= 0.8 s; after the act, p.hp < max && G.blots.length >= 1.
// "a guarded spray leaves no blot": hold BIND.guard; after the act G.blots.length === 0.
// "its death leaves a spore cloud that blots and hurts nobody": DF.kill(e);
// G.clouds[0].kind === "spore"; stand inside 1.1 s with a husk inside it too:
// G.blots.length >= 2, p.hp unchanged, husk hp unchanged.
// "a bloater's cloud still hurts": its cloud has no kind and the player loses hp inside.

// crawler: "hidden while it comes": e.hidden true while approaching; DF.hitEnemy(e, 10)
// leaves hp unchanged.
// "a ripple warns before the snare": crawlerTell(e) true for >= 0.6 s before p.root > 0.
// "rooted: no walking, no dodge, no sprint; turn, attack and guard work":
//   hold fwd 1 s -> moved < 0.05 m; tap dodge -> p.state !== "dodge";
//   hold sprint + fwd -> !p.sprint; hold right -> yaw changes;
//   tap light -> p.state === "attack"; hold guard -> p.state === "guard".
// "a hit on the crawler cuts you free": DF.hitEnemy(e, 5) -> p.root === 0.
// "it lets go after 2 s": no hits, sim(2.1) -> p.root === 0.
// "a dodge during the ripple dodges the snare": tap dodge at the tell -> p.root === 0
//   and e is hittable for about 1 s after.
// Review Focus 2: "a death, a class change and god mode never leave you rooted":
//   rooted, then DF.respawn() -> p.root === 0; rooted, DF.setClass("healer") -> 0;
//   DEV god mode on (if DEV) -> rootPlayer returns false. Restore in a finally.

// Shots: "t40-puffer-swell", "t40-puffer-spray", "t40-crawler-ripple", "t40-crawler-snare".
```

- [ ] **Step 2: Run t40 and check it fails.**
- [ ] **Step 3: Implement the interfaces above.**
- [ ] **Step 4: Run the tests.** Run t40, t6, t36 (smoke), t23 and t24
  (smoke; the bloater's cloud is unchanged), t33 (smoke) and
  `node frontend/tests/t26-build.mjs`. Expected: all pass. Look at the four shots.
- [ ] **Step 5: Write the notes.**
  - `d-enemies.md`: both types and the spore cloud.
  - `player.md` "Roots": the rule, what it blocks and the clears.
  - CLAUDE.md, under "Rules that hold everywhere": "and roots through
    `rootPlayer`", added to the `grabPlayer` line.
  - `grove.md`: a pointer.
  - The README: a row for t40.
- [ ] **Step 6: Commit.** `git commit -m "feat: the spore puffer and the
  root crawler's snare"`

### Task 6: The wailcap, the lurkcap, the overgrown types and the Grove's packs

**Files:**
- Modify:
  - `frontend/src/05c_grovebodies.js`: bodies for `wailcap`, `lurkcap`, `ohusk`,
    `obrute` and `ospit`;
  - `frontend/src/06g_grovebeh.js`: entries and hooks, `clingFloor`;
  - `frontend/src/07_render.js`: a hidden enemy with `def.disguise` is still drawn,
    with no eyes, wind glow, shadow or tag;
  - `frontend/src/07d_grovefx.js`: the wailcap's scream rings;
  - `frontend/src/03f_grove.js`: real packs;
  - `frontend/src/04_audio.js`: `SFX.wail()`;
  - `frontend/tests/t22.mjs` (the Grove's `GOLD`);
  - `docs/notes/d-enemies.md`, `docs/notes/grove.md`,
    `docs/notes/status.md`, `CLAUDE.md` ("Where the project stands"),
    `README.md`.
- Test: `frontend/tests/t40.mjs` (extend), `frontend/tests/t38.mjs` (packs).

**Interfaces:**
- Consumes: `GROVE_GLOW` (Task 3), `world.props` (Task 3), `alertE`,
  `hpFloor`.
- Produces:
  - **`wailcap`** (`"Wailcap"`):
    - **Stats:** threat 0, hp 20, posture 10, speed 0, r 0.5, sight 10,
      no `atks`.
    - **Never moves or attacks:** it never takes a token and never calls
      `eStep`.
    - **The wind-up.** Its `step`, once it has the player within `sight`
      with `w.los` (all round, no cone), starts a 1.0 s wind-up with a
      pulsing glow. Killing it in the wind-up stops the scream.
    - **The scream.** Then `SFX.wail()` and, for every `o` in `G.enemies`
      with `o.node === e.node`, not dead, not `def.ambush`, not `def.dummy`,
      not `def.boss` and not aware: `alertE(o, true, e)`.
    - **Again.** It screams again every 4 s while it still sees the player.
    - **Its look.** It glows violet-pink, unlike `GROVE_GLOW`.
  - **`lurkcap`** (`"Lurkcap"`):
    - **Stats:** threat 1, hp 45, posture 40, speed 0.6, r 0.55,
      `ambush: true`, `disguise: true`.
    - **Hidden:** it is drawn as a cap in `GROVE_GLOW` colours while
      hidden, and skipped by targeting, lock, `hitEnemy` and clouds as any
      hidden enemy is.
    - **The reveal.** With the player within 2.5 m it reveals and attacks
      with `lash`
      `{ style: "sweep", wind: 0.35, act: 0.12, rec: 0.6, dmg: 10, reach: 2.2, arc: 1.2, chain: 2 }`,
      which strikes twice.
    - **After.** It then fights revealed, barely moving.
  - **`ohusk`, `obrute` and `ospit`** ("Overgrown Husk", "Overgrown Brute",
    "Overgrown Spitter"): copies of `husk`, `brute` and `spit` with
    `cling: true`. `EBEH.<type>.hpFloor = clingFloor`.
  - **`clingFloor(e) -> number`.** If `e.hp <= 0 && !e.clung && !e.def.dummy`,
    it sets `e.clung = true` and `e.clingT = 1.5` and returns 1. Otherwise
    it returns `-Infinity`. While `e.clingT > 0` the body sags and glows.
  - **Packs in `genGrove`.**
    - Each fight glade (kind `"glade"` or `"heart"`) holds at least one
      special: `puffer`, `crawler`, `wailcap` or `lurkcap`.
    - At least a third of fight glades hold a wailcap.
    - Lurkcaps stand within 2 m of a `"cap"` prop.
    - The rest of each pack is overgrown types.
    - Counts are the cave's pack sizes × `rankScale(rank).pack`.
    - Some tunnel posts are crawlers.
    - The heart's pack has the highest threat sum (threat + 1 per enemy).

- [ ] **Step 1: Write the failing steps.**

```js
// t40 wailcap: "it winds up, then wakes its own glade only": a wailcap and a husk
// in node A, a husk in node B (set node fields); player in sight. After 0.9 s
// neither husk is aware; by 1.2 s A's husk is aware and B's is not; e.x/e.z unchanged
// after sim(5); e.token never true.
// "killed in the wind-up, it never screams": kill at 0.5 s; sim(2): A's husk not aware.
// "the dummy, a boss and an ambush type are not woken by it".

// t40 lurkcap: "hidden and untargetable until close": e.hidden; DF.hitEnemy(e, 10)
// leaves hp; the lock picker skips it. "within 2.5 m it reveals and lashes twice": count
// hurtPlayer landings (p.hp drops) === 2 in its first attack; then e.hidden === false.
// "drawn as a cap while hidden": e.def.disguise === true and, after one rendered
// frame, e.vis === true while e.hidden.

// t40 overgrown: "the first killing blow leaves it on 1, once": hitEnemy(e, 999) ->
// e.hp === 1 && e.clung; hitEnemy(e, 1) -> e.dead. "damage over time kills a clung
// one": a bloater cloud finishes it. "the dummy never clings": clingFloor({hp: -5,
// def: DF.EDEF.dummy}) === -Infinity. "a D overgrown husk has D's health":
// G.edef.ohusk.hp === Math.round(EDEF.ohusk.hp * 1.25).

// t38 packs: over Groves 1, 7 and 99, every fight glade has a special; wailcap
// glades >= ceil(fightGlades / 3); every lurkcap is within 2 m of a "cap" prop;
// the heart's threat sum >= every other glade's; mean spawns per fight glade >=
// 1.2 × the cave's mean over caves 1, 7 and 99; no spawn of husk/brute/spit remains.
```

- [ ] **Step 2: Run t40 and t38, and check the new steps fail.**
- [ ] **Step 3: Implement the interfaces above.** Then update only the
  Grove's `GOLD` in t22.
- [ ] **Step 4: Run the tests.** Run t40, t38, t22, t37 (smoke), t10, t11,
  t12 and t24 (their modes), and `node frontend/tests/t26-build.mjs`. Expected: all
  pass.
- [ ] **Step 5: Take screenshots and look at them.** Take
  `t40-wailcap-scream`, `t40-lurkcap-hidden` (a lurkcap among real caps:
  it must be hard to pick out), `t40-lurkcap-lash`, `t40-overgrown`,
  `t40-overgrown-cling`, and a `grove_heart` with its pack.
- [ ] **Step 6: Play it through.** Enter the Grove from the dev menu (t26
  pattern), walk the route to the heart with god mode, and kill the heart's
  pack. Expected: the exit opens and the win screen shows. Record what you
  saw in the report.
- [ ] **Step 7: Write the notes.**
  - `d-enemies.md`: the three new types and `clingFloor`.
  - `grove.md`: packs.
  - `status.md`: a `feat/glowcap-grove` branch record (what was built, the
    tests run, what nobody has seen by hand, and the next branch: the
    mother fungus and the bad trip, which opens D).
  - CLAUDE.md "Where the project stands": the Grove is built and reachable
    from the dev menu only, with its boss next.
  - The README: test rows.
- [ ] **Step 8: Commit.** `git commit -m "feat: the wailcap, the lurkcap,
  overgrown cave types and the Grove's packs"`
