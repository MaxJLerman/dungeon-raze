# Gate rooms (project 1: the rank rooms) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn each rank from one gate into a room of four arches, reached by a corridor from the hall, with gates as things of their own (id, name, rank) and the sewer moved to E.

**Architecture:** A table `GATES` in `03b_hub.js` names every gate; `06_game.js` maps gate ids to generators and air. `G.grade` becomes the rank and a new `G.gid` holds the gate. Clears, records, the ledger, the library, co-op and the dev menu key on gate ids, and old saves and records are carried over on load. The hall world (`genHub`) grows six corridors and six rank rooms in its one field and mesh, as the library is built.

**Tech Stack:** Plain JavaScript in one concatenated scope, own WebGL renderer, headless Chromium tests through `frontend/test.mjs`, Node tests for the co-op host copy.

**Spec:** `docs/superpowers/specs/2026-11-29-gate-rooms-design.md`, section "Project 1: the rank rooms". Lines from the code map are on `feat/gate-rooms` at `7c82108`; a full map of every grade use is in the controller's scratchpad as `gate-rooms-codemap.md` and can be handed to an implementer.

## Global Constraints

- All `frontend/src/*.js` share one scope; declare a name once across `frontend/src/`. `node frontend/build.mjs` after every source change.
- Files matching `^0[1-6]` are also the co-op host copy: no DOM, no `window`. `GATES` and every function the host calls live in those files. `node frontend/tests/t26-build.mjs` must pass.
- `G.gate` stays the exit gate over a dead boss. The gate being run is `G.gid`.
- Every world generator returns the same shape; the hall keeps every field `genWorld` returns. The generators' draw order does not change: t22's hashes stay.
- Walls in the hall stand on whole metres; no gap that shows open is under 2 m (the field is sampled once a metre).
- New per-run state is cleared in `resetRun()`. `G.gid`, like `G.grade` today, is the gate last entered and is not cleared there.
- With `DEV` and `NET` null the game is the plain single-player game. Nothing outside `frontend/src/dev/` names anything declared in `frontend/src/dev/`.
- The cave and the sewer keep every number. Ranks carry no difficulty.
- Each rank has four arch slots. A rank's corridor opens when the rank is E, or the rank below is cleared (any class, any gate of it) and the rank has a `live` gate. An arch is open when its rank is open and its gate is `live`. In the co-op hall a rank or arch is open only through gates with `two` true, whatever the save holds.
- Old saves: in `"c"`, `"E"` becomes `"cave"` and `"D"` becomes `"sewer"`; any other value that is not a gate id is dropped. Old records with `gate` `"E"` or `"D"` are read as the cave's or the sewer's, with `rank` filled in.
- Notes go in the same commit as the code they describe (CLAUDE.md, "Keeping the notes").
- No names, monsters or places from Solo Leveling. Gate names are the roster's working titles below.
- Commits carry no `Co-Authored-By` or `Claude-Session` trailers.

## Review Focus

1. Coming back from a gate (exit gate, Return to base, death with no checkpoint, co-op travel back) puts the player in front of **that gate's arch in its room**, not in the hall or at another arch. Tested in Task 3.
2. Saying No at any open arch throws the player onto free floor of that room, outside the trigger, for all 24 arch positions. Tested in Task 3.
3. A page whose save has the sewer or the cave cleared builds the same co-op hall as the host, which has no save. Tested in Task 1 and again in Task 3 for the new geometry.
4. A store holding old `"E"` and `"D"` records, then one new record added, holds no duplicates, and its bests come out the same as before. Tested in Task 2.
5. The camera stays under the ceiling in every corridor and room (the ceiling is no longer a function of z alone). Tested in Task 3.

## The gates

The table, in rank order and arch order within a rank. Only `cave` and `sewer` are `live`; only `cave` has `two` and `big`.

| rank | id | name |
| --- | --- | --- |
| E | `cave` | The Cave |
| E | `sewer` | The Sewer |
| E | `wood` | Hollow Wood |
| E | `station` | Drowned Station |
| D | `flats` | Salt Flats |
| D | `quarry` | The Quarry |
| D | `grove` | Glowcap Grove |
| D | `monastery` | The Monastery |
| C | `rime` | Rime Hollow |
| C | `hive` | The Wax Hive |
| C | `warren` | Crystal Warren |
| C | `canopy` | Canopy Walk |
| B | `marsh` | Stilt Marsh |
| B | `tidal` | Tidal Temple |
| B | `foundry` | The Foundry |
| B | `storm` | Storm Valley |
| A | `fortress` | The Fortress |
| A | `lantern` | Lantern Street |
| A | `giants` | Giants' Rest |
| A | `mirror` | Mirror Palace |
| S | `spire` | The Spire |
| S | `nest` | The Great Nest |
| S | `isles` | Sky Isles |
| S | `deadgod` | Dead God's World |

---

### Task 1: Gates as things of their own

The hall keeps its six frames in this task. Each frame stands for its rank, and walking in enters the rank's **first live gate** (E: the cave; D has none, so its frame is sealed). Task 3 replaces the frames with corridors and rooms.

Co-op is in this task, because `newRun` stops taking grade letters: the host would otherwise build no world until it sends gate ids. **Every test this task's renames break is updated in this task**, including the record and book literals in t33, t34 and t35 where a real run now records `"cave"`; Task 2 adds the new behaviour of records. Between Task 1 and Task 2 a fresh run's record gets no book in the library (its gate matches no shelf letter): that is expected and Task 2 ends it.

**Files:**
- Modify: `frontend/src/03b_hub.js` (`GATES`, lookups, `rankOpen`, `hubPortals` entries)
- Modify: `frontend/src/06_game.js` (`WORLD_GEN`/`ENV_GRADE` → `GATE_GEN`/`GATE_ENV`, `G.gid`, `newRun`, `enterCave`, `enterHub`, `startTrans`, `G.trans`, `gateAsk`, `gateAnswer`, `transUpdate`, the hall's portal check, `bossFell`, `CLEARED` and the save)
- Modify: `frontend/src/09_main.js` (`toBase`, the `enterQ` text, the `DF` list)
- Modify: `frontend/src/07_render.js` (`drawPortal` colour), `frontend/src/08_hud.js` (portal label text)
- Modify: `frontend/src/dev/10_dev.js` (gate and boss jumps)
- Modify: `frontend/src/06c_coopwire.js` (`COOP_V` 6 → 7, `COOP.GRADES` → `COOP.GATES`), `frontend/src/06d_coophost.js` (`describe`, `build`, `start`, `gate`, `travel`, the Worker start message, test exports), `frontend/src/07c_coopclient.js` (`coopWorldOk`, `coopBuild`, `coopPortal`), `frontend/src/dev/20_lagdial.js` (`host.start` with `gate`)
- Modify: `frontend/test.mjs` (smoke enters `"cave"`)
- Test: `frontend/tests/t8.mjs`, `frontend/tests/t22.mjs`, `frontend/tests/t23.mjs`, `frontend/tests/t24.mjs`, `frontend/tests/t25.mjs`, `frontend/tests/t26.mjs`, `frontend/tests/t31.mjs`, `frontend/tests/t36.mjs`, `frontend/tests/t18.mjs`, `frontend/tests/t30.mjs`, `frontend/tests/t33.mjs`, `frontend/tests/t34.mjs`, `frontend/tests/t35.mjs`, `frontend/tests/t27.mjs`, `frontend/tests/t28.mjs`, `frontend/tests/t29.mjs`, `frontend/tests/coop-host.mjs`, `frontend/tests/coop-wire.mjs`, `frontend/tests/coop-caves.mjs`, `frontend/tests/coop-healer.mjs`, `frontend/tests/coop-warden.mjs`, `frontend/tests/coop-e2e.mjs`
- Notes: `docs/notes/zones.md` (zones, the gate's question, clears, the recipe "open another portal" rewritten as "add a gate"), `docs/notes/world.md` (`big` is for a gate with `big`), `docs/notes/sewer.md` and `docs/notes/crocodile.md` (the sewer is an E gate, through the E frame), `docs/notes/dev-menu.md`, `docs/notes/coop.md` (travel, the world message, `COOP_V` 7 and its history line, the co-op hall's open gates, "co-op is the cave")

**Interfaces:**
- Produces, in `03b_hub.js`:
  - `GATES`: array of `{ id, rank, name, live, two, big }` in the order of the table above.
  - `gateDef(id) -> entry | null` (an own-property lookup; `"__proto__"` gives null).
  - `rankGates(rank) -> entry[]`, that rank's four, in arch order.
  - `rankOpen(rank, coop = false) -> boolean`, by the rule in Global Constraints.
  - `archOpen(def, coop = false) -> boolean`: `rankOpen(def.rank, coop) && def.live && (!coop || def.two)`.
  - `GRADE_IDS` and `GRADES` stay, as the ranks and their colours. `LIVE_GRADES` and `portalOpen` are removed.
  - `hubPortals(coop)` entries become `{ x, z, yaw, rank, gate, open }`: `gate` is the rank's first gate that `archOpen` allows, or the rank's first gate when none is open; `open` is `archOpen(gateDef(gate), coop)`.
- Produces, in `06_game.js`:
  - `GATE_GEN = { cave: genWorld, sewer: genSewer }`, `GATE_ENV = { sewer: ENV_SEWER }`; a gate with no entry gets `genWorld` and `ENV_CAVE`, as C to S do today. (They live in `06`, not `03b`, because `ENV_SEWER` is a `const` declared in `06`.)
  - `G.gid`: the gate last entered, `null` at start, set in `newRun`.
  - `newRun(seed, gid = "cave", big = false)`: throws `Error("unknown gate " + gid)` for an id with no `gateDef`; sets `G.grade = def.rank`, `G.gid = gid`, `G.run.gate = gid`, `G.run.rank = def.rank`; passes `big` to the generator only when `def.big`.
  - `enterCave(gid, seed, big)`, banner `def.name.toUpperCase() + " · " + def.rank + "-RANK"`.
  - `enterHub(fromGate = null, coop = false)`: finds the return portal by `o.gate === fromGate`.
  - `startTrans(gid, cut)`, `G.trans = { t, swapped, gate }`, `G.ask = { gate, yaw }`; `NET.onPortal(gid)`.
  - `clearGate(gid, cls) -> boolean` (true when new; rejects a class not in `CLASSES` or an id with no `gateDef`), `gateCleared(gid) -> boolean`, `rankCleared(rank) -> boolean`, `resetCleared()`. `CLEARED` maps class id to gate ids. `clearGrade` and `gradeCleared` are removed.
  - `bossFell` clears `G.gid || "cave"` and says "A new gate has opened in the base." when the next rank goes from closed to open.
- Produces, in `09_main.js`: `toBase()` is `enterHub(G.gid)`. The question reads `"Enter " + def.name + " (" + def.rank + "-rank)?"`. `DF` exports `GATES, gateDef, rankGates, rankOpen, archOpen, clearGate, gateCleared, rankCleared` in place of the removed names.
- `runFresh()` in `06a_score.js` gains `rank: null` beside `gate: null`.
- Produces, for co-op:
  - `COOP.GATES`: the ids of gates with `live && two` (`["cave"]`), derived from `GATES`.
  - The world description carries `gate` in place of `grade` (`null` in the hall); `from` is the gate id the party came back from (`G.gid`).
  - `["travel", gid, seed]`; the host refuses a gid not in `COOP.GATES`.
  - `host.start({ hub, seed, gate = "cave", two })`; the Worker start message reads `o.gate`. The host's test exports give `clearGate` in place of `clearGrade`.
  - `coopWorldOk(d)` accepts a cave only with `COOP.GATES.includes(d.gate)`; `coopBuild` enters `d.gate` and returns to the hall in front of `d.from`.

- [ ] **Step 1: Write the failing tests**

In `frontend/tests/t22.mjs`, replace the steps on D's opening and the save with:

```js
step("gates are a table of 24, four a rank", `const G = DF.GATES;
  return { pass: G.length === 24 && DF.GRADE_IDS.every(r => DF.rankGates(r).length === 4)
    && G.filter(g => g.live).map(g => g.id).join() === "cave,sewer"
    && G.filter(g => g.two).map(g => g.id).join() === "cave"
    && DF.gateDef("sewer").rank === "E" && DF.gateDef("__proto__") === null };`);
step("D stays sealed with E cleared while D has no live gate", `DF.resetCleared();
  const before = DF.rankOpen("D"); DF.clearGate("cave", "fighter");
  const after = DF.rankOpen("D"); DF.resetCleared();
  return { pass: DF.rankOpen("E") && !before && !after };`);
step("any one gate of the rank below opens the next", `DF.resetCleared();
  const d = DF.gateDef("grove"); d.live = true;
  const shut = DF.rankOpen("D"); DF.clearGate("sewer", "fighter");
  const open = DF.rankOpen("D") && DF.archOpen(d) && !DF.archOpen(DF.gateDef("flats"));
  d.live = false; DF.resetCleared();
  return { pass: !shut && open };`);
step("an old save's E and D become the cave and the sewer", `localStorage.setItem("dungeon-raze.v2",
  JSON.stringify({ c: { fighter: ["E", "D", "C", 7, "cave"] } })); DF.resetCleared(); DF.loadOpt();
  const c = JSON.stringify(DF.CLEARED.fighter); DF.resetCleared();
  return { pass: c === '["cave","sewer"]', c };`);
step("entering the sewer builds it with its air and echo", `DF.newRun(5, "sewer");
  return { pass: DF.G.grade === "E" && DF.G.gid === "sewer" && DF.G.world.sewer === true && DF.G.run.gate === "sewer" && DF.G.run.rank === "E" };`);
step("an unknown gate throws", `try { DF.newRun(5, "D"); return { pass: false }; } catch (e) { return { pass: /unknown gate/.test(e.message) }; }`);
```

Keep the existing `__proto__`/`constructor` save step, with `"cave"` and `"sewer"` in place of `"E"` and `"D"`. Keep the hash steps unchanged except `newRun(seed, "D")` → `newRun(seed, "sewer")`.

In `frontend/tests/t31.mjs`, "big is for grade E only" becomes "big is for a gate with big only": `DF.newRun(5, "sewer", true)` builds the sewer and ignores `big`.

In `frontend/tests/t8.mjs`: `G.grade === "E"` checks become `G.gid === "cave" && G.grade === "E"`; "D opens once E is cleared" becomes "D stays sealed with E cleared" (open string `"100000"` before and after `DF.clearGate("cave", "fighter")`); the question step expects `"Enter The Cave (E-rank)?"` for E's frame, and the step that read `"Enter gate D?"` sets `DF.gateDef("grove").live = true` and clears the cave first, then expects `"Enter Glowcap Grove (D-rank)?"` and puts `live` back.

In `frontend/tests/coop-host.mjs`: every `start({ seed, grade: "E" })` → `{ seed, gate: "cave" }`; `j.grade` → `j.gate === "cave"`; travel `"E"` → `"cave"`, the refused cases `"D"` and `"Z"` → `"sewer"` (a live gate not built for two) and `"Z"`; `from === "cave"`. Add:

```js
check("a page's save never opens a co-op arch", () => {
  h.clearGate("sewer", "fighter"); h.clearGate("cave", "fighter");
  const ps = h.genHub(true).portals.map(q => [q.gate, q.open]);
  return JSON.stringify(ps.filter(p => p[1])) === '[["cave",true]]';
});
```

In `frontend/tests/coop-wire.mjs` and `frontend/tests/t29.mjs`: `COOP_V` 7 in the hand-built join, `grade` → `gate` in the world event's key list and in the refused worlds. In `t27` and `t28`: `portals.find(o => o.gate === "cave")`, `mateAsk("travel", "cave", 99)`, recorded `rec.gate === "cave"`, `gateCleared("cave")`.

- [ ] **Step 2: Run them to verify they fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t22.mjs node frontend/test.mjs smoke`
Expected: FAIL on "gates are a table of 24" (`DF.GATES` undefined).

- [ ] **Step 3: Implement the table and the gate-keyed run**

Write the Interfaces above. Every `newRun(.., "D")` and `"E"` in `frontend/src/` and the listed tests becomes `"sewer"` and `"cave"`; `clearGrade("E", ..)` becomes `clearGate("cave", ..)`; `gradeCleared("E")` becomes `gateCleared("cave")` or `rankCleared("E")` by meaning. In `frontend/src/dev/10_dev.js`: `devGate(gid)`, `devBoss(gid, seed)`, `DEV_BOSSES = [["cave", "The Warden"], ["sewer", "Old Sluicejaw"]]`, the "Enter a gate" row lists all 24 gates by rank with their names (a gate that is not live gets the cave, as C to S do today), `devBigCave` enters `"cave"`. In `frontend/test.mjs` smoke enters `"cave"`.

- [ ] **Step 4: Run the tests to verify they pass**

Run each: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/<t>.mjs node frontend/test.mjs <mode>` for t22, t23, t24, t25, t27, t28, t31, t33, t34, t36 (`smoke`), t8, t18, t26, t35 (`hub`), t29, t30 (`title`); then `node frontend/tests/t26-build.mjs`, `node frontend/tests/coop-wire.mjs`, `node frontend/tests/coop-host.mjs`, `node frontend/tests/coop-caves.mjs`, `node frontend/tests/coop-healer.mjs`, `node frontend/tests/coop-warden.mjs`, and coop-e2e and coop-relay as `docs/notes/coop.md` says to run them.
Expected: all PASS. t14's two Pixel 9 steps are known failures and not run here. coop-warden's "sealed with nobody to fight it stays" fails about 1 run in 2 to 8 on `main` too; rerun it once before treating it as a failure.

- [ ] **Step 5: Commit**

```bash
git add -A src tests frontend/test.mjs docs/notes
git commit -m "feat: gates as things of their own, the sewer an E gate, co-op by gate id"
```

---

### Task 2: Records, the ledger and the library by gate

**Files:**
- Modify: `frontend/src/06e_records.js` (`runRecord`, `runsDisk`, a new `runMigrate`)
- Modify: `frontend/src/08f_ledger.js` (chips, rows, detail, compare line)
- Modify: `frontend/src/03b_hub.js` (`hubShelves` keyed by rank, `hubBooks` a board per gate)
- Modify: `frontend/src/08_hud.js` (the shelf letters' sealed check reads `rank`)
- Test: `frontend/tests/t33.mjs`, `frontend/tests/t34.mjs`, `frontend/tests/t35.mjs`
- Notes: `docs/notes/score.md` (records, the ledger), `docs/notes/zones.md` (the books)

**Interfaces:**
- Consumes: `gateDef`, `rankGates`, `GATES` (Task 1); `G.run.gate`, `G.run.rank`.
- Produces:
  - A record gains `rank` (from `G.run.rank`) and `twist: null`. `v` stays 1.
  - `runMigrate(r) -> r`: a record with `gate` `"E"` gets `gate: "cave"`, `"D"` gets `"sewer"`; any record with a known gate and no `rank` gets `rank: gateDef(gate).rank`; one with no `twist` gets `twist: null`. Called on every record inside `runsDisk`, so the cache and the disk agree and `runsAdd`'s merge by equality sees no new records.
  - `gateName(id) -> string`: `gateDef(id)`'s name, or the id itself when unknown (in `06e`, host-safe).
  - `hubShelves()` entries carry `rank` in place of `grade`. In `hubBooks`, a record's set is `hubShelves` by `rec.rank`, and its board is its gate's index in `rankGates(rank)`, mapped to boards in the fill order today (index 0 → eye level 1.75, 1 → 2.55, 2 → 0.95, 3 → 0.12). A board that is full takes no more.
  - Ledger: chips are one per gate present in the records, ordered as in `GATES` (unknown ids after, alphabetically), labelled with `gateName`, and `ALL GATES`. `.lg-g` shows the record's rank letter (`"?"` when it has none). The detail reads `gateName(gate) + " · " + rank + "-rank"`; the compare line `"Gate " + gateName(gate)`. An unknown gate `"Q"` shows as `Q`.

- [ ] **Step 1: Write the failing tests**

In `frontend/tests/t34.mjs`, the record literals take `gate: "cave"` and `"sewer"` with `rank`; add:

```js
step("old E and D records read as the cave and the sewer", `localStorage.setItem("dungeon-raze.runs.v1", JSON.stringify({ v: 1, runs: [
  { v: 1, mode: "gate", at: 1, gate: "E", cls: "fighter", score: 10, secs: 60 },
  { v: 1, mode: "gate", at: 2, gate: "D", cls: "fighter", score: 20, secs: 60 }] }));
  DF.runsReset && DF.runsReset(); const a = DF.runsAll();
  return { pass: a.length === 2 && a[0].gate === "cave" && a[0].rank === "E" && a[1].gate === "sewer" && a[1].rank === "E" && a[0].twist === null };`);
step("adding to a carried-over store makes no duplicates", `const before = DF.runsBest(DF.runsAll()).map(r => DF.runBestKey(r)).sort().join();
  DF.runsAdd({ v: 1, mode: "gate", at: 3, gate: "cave", rank: "E", twist: null, cls: "ranger", score: 5, secs: 60 });
  const a = DF.runsAll(); const after = DF.runsBest(a.filter(r => r.cls === "fighter")).map(r => DF.runBestKey(r)).sort().join();
  return { pass: a.length === 3 && before === after && after === "cave|fighter|1,sewer|fighter|1" };`);
```

Use the store-reset helper the file already uses between steps (replace `DF.runsReset` with it). The chips step expects chips `ALL GATES, The Cave, The Sewer` and `LG.filter === "sewer"` filtering to the sewer's rows with `.lg-g` text `E`. The damaged-record step keeps `gate: "Q"` and expects `Q` in the chip and the detail.

In `frontend/tests/t35.mjs`, the books steps use `rec("cave", ..)` and `rec("sewer", ..)`; add "the cave and the sewer share E's set on boards of their own": a cave book's `y` sits on board 1.75 and a sewer book's on 2.55, both inside E's set footprint. `many("E", 64)` becomes `many("cave", 64)`.

In `frontend/tests/t33.mjs`, "a new world starts clean" expects `G.run.gate === "cave"` and `G.run.rank === "E"` in the cave.

- [ ] **Step 2: Run to verify they fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t34.mjs node frontend/test.mjs smoke`
Expected: FAIL on "old E and D records read as the cave and the sewer".

- [ ] **Step 3: Implement the Interfaces above.**

- [ ] **Step 4: Run to verify they pass**

Run t33, t34 (`smoke`) and t35 (`hub`).
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A src tests docs/notes
git commit -m "feat: records, the ledger and the library tell gates apart"
```

---

### Task 3: Corridors, rank rooms and arches

**Files:**
- Modify: `frontend/src/03b_hub.js` (`hubMouths`, `hubArches`, `genHub`'s grid, field, ceiling, mesh, lights, labels)
- Modify: `frontend/src/06_game.js` (`enterHub`'s return point, if it reads anything but `portals`)
- Test: `frontend/tests/t8.mjs`, `frontend/tests/t35.mjs`, `frontend/tests/t12.mjs`, `frontend/tests/t18.mjs`, `frontend/tests/t9.mjs` (shots)
- Notes: `docs/notes/zones.md` (the hall's extent, the rooms, `ceilAt`, the arches, a known problem for anything left), `docs/notes/rendering.md` (the hall's lights), `docs/notes/world.md` (the hall's `ceilAt`)

**Interfaces:**
- Consumes: `GATES`, `rankGates`, `rankOpen`, `archOpen`, `GRADES` (Task 1).
- Produces:
  - `hubMouths(coop = false) -> [{ x, z, yaw, rank, open }]`, six, in rank order, E at +X, on the north wall. `open` is `rankOpen(rank, coop)`.
  - `hubArches(coop = false) -> [{ x, z, yaw, rank, gate, open }]`, 24, in `GATES` order, each in its rank's room, `yaw` facing into the room. `open` is `archOpen(gateDef(gate), coop)`.
  - `genHub(coop)` returns `portals: hubArches(coop)` and a new `mouths` field. A test may still pass an array of arches in place of `coop`. Everything that walks `G.world.portals` (the entry check, `drawPortal`, the labels, `enterHub`'s return point) then works on arches with no other change.
  - World labels for the six rank letters on the mouths carry `rank`; the shelf letters carry `rank`.

**The layout is the implementer's call, within these rules:**

- The mouths sit on the hall's north wall (z = 17) in rank order, E at +X. They may move off today's x positions (`11.5 - i * 4.6`) so corridor walls stand on whole metres; a 3 m corridor on 5 m spacing (`x = 12.5 - i * 5`) does.
- A sealed mouth is solid and dark with its letter, as a sealed frame is today. An open mouth is passable: carve the field there, do not subtract a frame block.
- Each corridor runs at least 10 m (the library's) and at most 25 m from mouth to room door. No corridor's or room's floor touches another's. Axis-aligned walls on whole metres, every passage at least 2 m wide. The library, the plaques (+X wall, x 14.85) and the hall's spawn are untouched.
- Each room holds its four arches against its walls, each built from its entry as a portal frame is today (frame, collision, floor ring, glow, light, label, return point `portalFront(q, 3.5)`). Each arch keeps at least 4 m of clear floor in front of it, so the No dodge (3.8 m) lands on floor.
- The ceiling becomes a function of x and z: hall 7, corridors and doors 4, rooms 4.6 or higher. `labelSeen`, the camera and every other `ceilAt` reader then work unchanged.
- Grow `minX`, `minZ`, `W`, `H` to hold everything; the field outside stays solid.
- The renderer lights at most 8 per frame (`buildLights`, ranked by `dist - radius` in the hall). Only open arches get a light, as today. A room's lights reach only that room, so standing in a room picks its own.
- The co-op hall builds the same mesh as the solo hall, except where an arch or mouth is open in one and sealed in the other.

- [ ] **Step 1: Write the failing tests**

In `frontend/tests/t35.mjs`, replace the six-portal assertions in "the library is in the hall's world" with:

```js
const w = DF.genHub(), m = w.mouths, a = w.portals;
const ok = m.length === 6 && m.map(q => q.rank).join("") === "EDCBAS" && m.every(q => q.z >= 16 && q.z <= 18)
  && m[0].x > m[5].x && a.length === 24 && a.map(q => q.gate).join() === DF.GATES.map(g => g.id).join()
  && a.filter(q => q.open).map(q => q.gate).join() === "cave,sewer";
```

Add, in t35 or t8 (`hub`):

```js
step("every arch's No lands on floor outside it", `const w = DF.genHub(), out = [];
  for (const q of w.portals) { const f = DF.portalFront(q, 4);
    if (!(w.fieldAt(f.x, f.z) > 0.5)) out.push(q.gate); }
  return { pass: out.length === 0, out };`);
step("every open arch's No, played, lands outside its trigger", `/* for each open arch: stand in it,
  DF.gateAnswer(false) after the ask, DF.sim until the dodge ends; the player is more than PORTAL_R
  from portalFront(q, -PORTAL_IN) and on floor (fieldAt > 0) */`);
step("coming back from a gate lands at its arch", `const res = [];
  for (const g of ["cave", "sewer"]) { DF.newRun(5, g); DF.enterHub(DF.G.gid);
    const q = DF.G.world.portals.find(o => o.gate === g), f = DF.portalFront(q, 3.5), p = DF.G.player;
    res.push(Math.hypot(p.x - f.x, p.z - f.z) < 0.01); }
  return { pass: res.every(Boolean), res };`);
step("the camera stays under every ceiling", `/* walk the player down each open corridor into its room,
  DF.sim stepping, and at every step check DF.G.cam.y < DF.G.world.ceilAt(DF.G.cam.x, DF.G.cam.z) */`);
step("a room's own lights are picked in it", `/* stand in the E room facing its arches; the lights
  buildLights picks include both open arches' */`);
step("both halls are the same shape but for open and sealed", `/* solo pos vs genHub(true) pos: every
  differing triangle lies inside a mouth or arch that is open in one and sealed in the other */`);
```

The steps written as comments are for the implementer to write out in the file's own style, with the assertion each comment names. In the field, positive is walkable floor. Add "the co-op hall's arches ignore the save, in the rooms too": with the cave and the sewer cleared, `genHub(true)`'s open arches are only the cave's, and its open mouths only E's.

In `frontend/tests/t8.mjs`, `toGate` walks into an arch from its own front (`portalFront(q, 3)` facing `q.yaw + PI`), not from `z - 3`. "sealed frames do nothing" walks into every sealed arch and every sealed mouth. "frames are solid" holds for sealed mouths and arches. "a moved portal takes its frame with it" passes a literal arch `{ x: 14, z: 0, yaw: -PI / 2, rank: "E", gate: "cave", open: true }`. "return view is clear" loops over every arch's gate. Add "the walk from the hall into the E room": from spawn, `DF.sim` walking to E's mouth, down the corridor, to the cave's arch, then the question asks `"Enter The Cave (E-rank)?"`.

In `frontend/tests/t18.mjs`, plaques stay more than 4 m from every mouth and arch. In `frontend/tests/t9.mjs`, move its shots to the new places and add `hub_top.png`, a top-down shot of the whole hall (camera high above the middle, looking down), and one shot inside each rank room.

- [ ] **Step 2: Run to verify they fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t35.mjs node frontend/test.mjs hub`
Expected: FAIL (`w.mouths` undefined).

- [ ] **Step 3: Implement the layout and the Interfaces above.**

- [ ] **Step 4: Run to verify they pass, and look at the shots**

Run t8, t18, t35 (`hub`), t12 (`smoke`), t9 (`title` then hub, as its notes say), t26-build, then t8 with `DEVICE=iphone-se`. Open `hub_top.png` and every room's shot.
Expected: PASS; the shots show six corridors, six rooms, four arches in each, the cave's and the sewer's lit.

- [ ] **Step 5: Commit**

```bash
git add -A src tests docs/notes
git commit -m "feat: corridors to a room of four arches per rank"
```

- [ ] **Step 6: Owner checkpoint**

The spec asks for the owner to see the layout from above before the rooms are dressed. The controller shows the owner `hub_top.png` and the room shots, and waits for their word before Task 4.

---

### Task 4: Arch names, labels and the rooms' dressing

**Files:**
- Modify: `frontend/src/08_hud.js` (label slots), `frontend/src/03b_hub.js` (room dressing, `HUB_OPT`)
- Modify: `frontend/src/09_main.js` (`DF` exports `HUB_OPT`)
- Test: `frontend/tests/t35.mjs`, `frontend/tests/t9.mjs`
- Notes: `docs/notes/zones.md` (labels), `docs/notes/rendering.md` if the dressing adds lights or halos

**Interfaces:**
- Consumes: `hubArches`, `hubMouths`, world labels with `rank` (Task 3); `gateDef` (Task 1).
- Produces:
  - `HUB_OPT = { sealedNames: true }` in `03b_hub.js`: with it true a sealed arch's label reads `name + " · Sealed"`; false, `"Sealed"`. It exists so the owner can compare both (spec, "Gates as things of their own").
  - HUD label slots: a fixed pool of 16 (`HUD_LABELS = 16`), filled each frame with the nearest visible labels: arches within 16 m and world labels within their own range, by distance. An arch's label is `name` (open) or as `HUB_OPT` says (sealed). A rank letter's label is sealed when its mouth is.
  - Each room is dressed as the hall is (braziers or the like, the rank's colour in its trim), its lights inside the 8-light budget with Task 3's rule.

- [ ] **Step 1: Write the failing tests**

In `frontend/tests/t35.mjs`, "the labels show where they should" becomes: standing in the E room facing its arches, the shown labels include `The Cave`, `The Sewer`, `Hollow Wood · Sealed`, `Drowned Station · Sealed`, and no more than 16 labels are shown anywhere in the hall (sample a grid of standing points). With `DF.HUB_OPT.sealedNames = false`, the sealed ones read `Sealed`. In `frontend/tests/t9.mjs`, add `room_E_named.png` and `room_E_nameless.png` (the same view, `sealedNames` true then false), and a shot of each dressed room.

- [ ] **Step 2: Run to verify they fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t35.mjs node frontend/test.mjs hub`
Expected: FAIL on the label step.

- [ ] **Step 3: Implement the Interfaces above.**

- [ ] **Step 4: Run to verify they pass, and look at the shots**

Run t35 (`hub`), t9, t8 (`hub`), t26-build. Open `room_E_named.png`, `room_E_nameless.png` and every room's shot.
Expected: PASS; labels legible, rooms lit.

- [ ] **Step 5: Commit**

```bash
git add -A src tests docs/notes
git commit -m "feat: arch names, labels and the rank rooms dressed"
```

---

### Task 5: The project's records and the full run

**Files:**
- Modify: `docs/notes/status.md` (a record for `feat/gate-rooms`; backlog: the roster's next gate is Glowcap Grove, then the twist layer)
- Modify: `CLAUDE.md` ("Where the project stands": the hall's rank rooms, the sewer an E gate, D sealed until Glowcap Grove; the table's row for the hall names the rooms; the Decisions list gains the gate rooms with the spec's path)
- Modify: `README.md` (the test table's lines for t8, t22, t34, t35 and the co-op scripts where their checks changed)

- [ ] **Step 1: Write the records** as the Files above say. In status.md, list the known gaps any task left, the two screenshots the owner should compare (`room_E_named.png`, `room_E_nameless.png`), and the test flakes seen.

- [ ] **Step 2: Run every test the tasks touched**

Run: `node frontend/build.mjs`, then t8, t18, t26, t35 (`hub`); t12, t22, t23, t24, t25, t27, t28, t31, t33, t34, t36 (`smoke`); t9, t29, t30 (`title`); `node frontend/tests/t26-build.mjs`; every `node frontend/tests/coop-*.mjs` as `coop.md` says.
Expected: all PASS but the known flakes (coop-warden's seal step, t14's Pixel 9 steps, t25's "rubble never traps it"), each rerun once.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md README.md docs/notes/status.md
git commit -m "docs: the gate rooms in the project's records"
```
