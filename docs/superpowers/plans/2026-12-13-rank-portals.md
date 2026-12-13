# Rank Portals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The hall's rank rooms give way to six portals on its north wall, one per rank, and stepping into one opens a scrollable menu of the rank's dungeons, Random and Stay out.

**Architecture:** A portal becomes `{ x, z, yaw, rank, open }` with no gate. The question (`G.ask`) carries a rank; the dungeon is chosen when it is answered: a gate id from the menu, or a random open gate (`gatePick`). The menu is the existing HTML screen `scr-enter`, grown into a list. `HUB_OPT.pick` switches the list off and leaves the old two-button question, whose Enter goes to the random pick.

**Tech Stack:** Plain JS concatenated into one scope (`frontend/src/*.js`), HTML/CSS template `frontend/index.tpl.html`, Playwright test harness `frontend/test.mjs`, Node tests for co-op.

**Spec:** `docs/superpowers/specs/2026-12-13-rank-portals-design.md`

## Global Constraints

- Read `CLAUDE.md` and, before each task, the notes files it names (`docs/notes/zones.md` always; others per task). Update the notes in the same commit as the code.
- `frontend/src/03b_hub.js` and `frontend/src/06_game.js` are in the co-op host copy: no DOM, no `window` there.
- Core never names anything declared in `frontend/src/dev/`; the dev menu may set core values.
- Declare a name once across `frontend/src/`.
- `node frontend/build.mjs` after every source change; tests run against `frontend/dist/`.
- Random uses `Math.random`, never a world's seeded draws; t22's hashes must not change.
- No new gates in `GATES`. Tests add gates only for the length of a test and put both `GATES` and `GATE_BY_ID` back.
- Commits end with no Claude trailers (owner's rule). Branch: `feat/rank-portals` (already made, holds the spec).
- The old hall to port from: `git show a68d3d3:src/03b_hub.js` (the commit before the rank rooms; quote the path with `"a68d3d3:src/..."` in zsh). Since then the hall's file gained only the rooms and these return fields: `heart`, `stalks`, `props`, `sounds`, `blocks`, `floorAt`; keep those.

## Review Focus

1. **A drag that ends on a row.** A mouse drag of more than `ENTER_DRAG` pixels that is let go over an open row must pick nothing. Test: Task 2, "a mouse drag scrolls and picks nothing".
2. **A test or a stale page answering with a gate of another rank, or a sealed one.** `gateAnswer("grove")` at E's question, or `gateAnswer("wood")`, must leave the question open and start no trip. Test: Task 1, "a gate of another rank or a sealed one is refused".
3. **Returning from a gate whose rank's portal is sealed in this hall** (dev menu's Enter a gate into D before E is cleared) must land at the start, not in front of a bricked portal. Test: Task 1, "return from a gate behind a sealed portal lands at the spawn" (t8's existing step, reworded).
4. **The co-op friend's page.** Stepping into E sends `NET.onPortal("cave")` and gets the host's refusal, as today; it must not throw on a missing `gate`. Test: Task 1, t28's "only the host opens a gate" step kept green with the new ask shape.
5. **A phone in landscape with a long list.** Random and Stay out stay in view and the list scrolls by finger. Test: Task 3, "a long list scrolls by finger and keeps its buttons in view" on every device.

---

### Task 1: A portal stands for a rank

The hall is rebuilt with six frames; the question asks by rank and goes to a random open gate. At the end of this task the question is still the old two-button screen ("Enter E-rank gate?"), which is exactly the switch-off mode of Task 2.

Notes to read: `zones.md`, `rendering.md` (the hall's lights and labels), `world.md` (the hall's shape), `coop.md` (the portal check and `onPortal`), `hidden-classes.md` (plaques sit in the hall).

**Files:**
- Modify: `frontend/src/03b_hub.js`, `frontend/src/06_game.js`, `frontend/src/08_hud.js`, `frontend/src/09_main.js` (title text and `DF` exports only)
- Test: `frontend/tests/t8.mjs`, `t9.mjs`, `t18.mjs`, `t25.mjs`, `t26.mjs`, `t27.mjs`, `t28.mjs`, `t29.mjs`, `t35.mjs`, `t43.mjs`, `coop-host.mjs`, `coop-e2e.mjs`
- Notes: `docs/notes/zones.md`, `rendering.md`, `world.md`, `coop.md`

**Interfaces:**
- Produces, in `03b_hub.js`:
  - `hubPortals(coop = false)` → six `{ x, z, yaw, rank, open }` in `GRADE_IDS` order, `x = 11.5 - i * 4.6`, `z = 16`, `yaw = PI`, `open = rankOpen(rank, coop)`.
  - `gatePick(rank, coop = false)` → a gate id chosen uniformly from `rankGates(rank).filter((g) => archOpen(g, coop))`, or `null` when none.
  - `HUB_OPT = { pick: true }` (`sealedNames` removed; Task 2 reads `pick`).
  - `genHub(coop = false)`: `coop` may be a list of portals for a test, as before the rooms. Returns no `mouths` and no `areaAt`.
- Produces, in `06_game.js`:
  - `G.ask = { rank, yaw }` (was `{ gate, yaw }`).
  - `gateAnswer(choice)`: `choice` is a gate id (string), `true` (Random) or `false` (Stay out). A string that is not of `G.ask.rank` or not `archOpen(def, !!NET)` does nothing at all (the question stays). `true` uses `gatePick(rank, !!NET)`, and does nothing if that is `null`.
  - `enterHub(fromGate, coop)`: the return point is the portal whose `rank` is `gateDef(fromGate).rank`, when it is open.
- Removed: `hubRooms`, `hubMouths`, `hubFloors`, `hubReach`, `archLightR`, `hubAreas`, `roomFrame`, `hubArches`, `DRESS`, `hubDressing`, `hubLegs`, `hubPlan`, `hubRankRooms`, `RANK_TRIM`, `HUB_CW`, `HUB_CTOP`, `HUB_RTOP`, `ARCH_LIGHT` unless the port still uses it, and their `DF` exports.

- [ ] **Step 1: Rewrite t8's hall steps to the six portals (failing)**

In `frontend/tests/t8.mjs`, step "hub world": drop `mouths` from `arrays`; replace `arches`, `ranks` and `open` with:

```js
portals: P.length === 6 && P.map((q) => q.rank).join("") === "EDCBAS" && P.every((q, i) => Math.abs(q.x - (11.5 - i * 4.6)) < 1e-9 && q.z === 16 && q.yaw === Math.PI && !("gate" in q)),
open: P.map((q) => +q.open).join("") === "100000",
noRooms: !("mouths" in w) && typeof DF.hubArches === "undefined" && typeof DF.hubRooms === "undefined",
```

Add the steps:
- "gatePick picks only open gates": 400 draws of `DF.gatePick("E")` are all in `{cave, sewer}` and both are seen; `DF.gatePick("E", true)` is `"cave"` 50 times out of 50; `DF.gatePick("C")` is `null`.
- "the question asks by rank": walk into E's portal (`toGate(P[0])`): `G.ask.rank === "E"`, `!("gate" in G.ask)`, `G.state === "enter"`.
- "a picked gate goes there": at E's question `DF.gateAnswer("sewer")` → `G.trans.gate === "sewer"`.
- "a gate of another rank or a sealed one is refused": at E's question `DF.gateAnswer("grove")`, then `DF.gateAnswer("wood")`, then `DF.gateAnswer("nope")`: each time `G.ask` is still set, `G.state === "enter"` and `!G.trans`; then `DF.gateAnswer(true)` → `["cave", "sewer"].includes(G.trans.gate)`.

Rewrite the steps that read `mouths` or `q.gate`: "sealed arches and mouths do nothing" and "are solid" become "sealed portals do nothing" and "sealed portals are solid" (D to S's frames); "D opens with E cleared…" checks `P[1].open` after a clear, solo; "return from a gate behind a sealed mouth" becomes "behind a sealed portal" (enter `"grove"` with E not cleared, `toBase()` lands at `w.spawn`); "coming back from a gate lands at its arch" checks the cave and the sewer land 3.5 m in front of E's portal and the Grove (D cleared open) in front of D's; "the walk from the hall into the E room" is deleted. Every step that answers and needs one dungeon passes its id (`DF.gateAnswer("cave")`), not `true`.

- [ ] **Step 2: Run t8 and see the new steps fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t8.mjs node frontend/test.mjs hub`
Expected: FAIL on "hub world" (`portals`, `noRooms`) and the new steps (`DF.gatePick` is not a function).

- [ ] **Step 3: Port the hall in `frontend/src/03b_hub.js`**

Take `genHub`'s grid (`minX -18`, `W 36`, `H 62`), north wall, `ceilAt`, frames, lights and labels from `a68d3d3`, and keep today's plaques, library, books, `LIB`, `losHigh` and the return fields listed under Global Constraints. One kind of frame (`ARCH`); a sealed one bricked up and solid 2 m back, as today. Labels: the library's door and the shelves' letters only. Add `hubPortals`, `gatePick`; set `HUB_OPT = { pick: true }`; delete the rooms' code.

- [ ] **Step 4: Ask and answer by rank in `frontend/src/06_game.js`**

`gateAsk(q)` sets `{ rank: q.rank, yaw: q.yaw }`. `gateAnswer(choice)` as in Interfaces; the trip is `NET ? NET.onPortal(gid) : startTrans(gid)`. In the portal check (end of `update`, now `else if (NET && !NET.asks()) NET.onPortal(at.gate)`) send `gatePick(at.rank, true)` and nothing when it is `null`. `enterHub`'s return point as in Interfaces (drop the `mouths` check: the portal's own `open`).

- [ ] **Step 5: Labels in `frontend/src/08_hud.js`**

A portal's label is `GRADES[q.rank].name`, plus `" · Sealed"` when sealed (as at `a68d3d3`). A shelf letter (`l.rank`) is sealed while `G.world.portals.find((q) => q.rank === l.rank)` is not open.

- [ ] **Step 6: Title and exports in `frontend/src/09_main.js`**

`show("enter")` sets `enterQ` to `"Enter " + GRADES[G.ask.rank].name + "?"`. In `DF`, export `hubPortals`, `gatePick`, `GATE_BY_ID`; drop the removed names.

- [ ] **Step 7: Run t8 to pass**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t8.mjs node frontend/test.mjs hub`
Expected: every step passes.

- [ ] **Step 8: Bring the other tests to the six portals**

Mechanical changes, each file:
- `portals.find((q) => q.gate === "cave")` (or `"sewer"`) → `portals.find((q) => q.rank === "E")`; `q.gate === "grove"` → `q.rank === "D"`; `mouths[1]` → `portals[1]`.
- An answer that needs one dungeon passes its id: t25:446 `DF.gateAnswer("sewer")`, t26:185 `"cave"`, t28's `portal(gate)` helper walks into `portal`'s rank and answers with `gate`. Co-op answers may stay `true` (only the Cave is open for two).
- t28:919-921: `G.ask.rank === "E"` and `enterQ` reads `"Enter E-rank gate?"`.
- coop-host:1329-1369: six portals, `open` `[1,0,0,0,0,0]` in co-op and for a save that cleared E; t18:61 `w.portals.length === 6`, the plaques clear of every portal by 4 m; t29:517 E open, the rest sealed; t43:88 D's portal open after a clear.
- t35: delete the rank rooms' steps (`AREAS`, `hubRooms`, door letters, mouth letters, arch light reaches); keep the library's; the labels count is 7 (door and six shelves).
- t9: delete `hub_room_*`, `room_E_named`, `room_E_nameless`, `hub_mouths`; add `hub_portals`, the six frames from the middle of the hall (camera at the start, facing +Z), and `hub_portals_open`, the same with E cleared (D lit).

- [ ] **Step 9: Run every touched test**

Run each: `node frontend/build.mjs`, then `SCRIPT=$PWD/frontend/tests/<t>.mjs node frontend/test.mjs hub` for t8, t9, t18, t35, t43; `smoke` for t25, t26, t27, t28; `FILE=1 … smoke` for t29; `node frontend/tests/coop-host.mjs`; `node frontend/tests/coop-e2e.mjs`; and t22 (`smoke`).
Expected: all pass; t22's hashes unchanged. Look at `hub_portals` and `hub_portals_open`: six frames evenly along the wall, E at +X (on the left), D lit only in the second.

- [ ] **Step 10: Notes and commit**

`zones.md`: rewrite **Gates** (no arch per gate), **Arches and mouths** (now **Portals**), **The rank rooms** (removed), **Labels**, **A gate asks first** (`G.ask` by rank, `gateAnswer(choice)`, `gatePick`), the recipe **add a gate** (no arch to place), and its tests list. `rendering.md`: the arch light and rank-room dressing sections go. `world.md`: the hall's grid. `coop.md`: the portal check sends `gatePick(rank, true)`.

```bash
git add frontend/src frontend/tests docs/notes
git commit -m "feat: six rank portals on the hall's wall, the question asks by rank"
```

---

### Task 2: The dungeon menu

Notes to read: `zones.md` (**A gate asks first**), `input.md`, `rendering.md` (screens), `touch.md` (screens on a phone).

**Files:**
- Modify: `frontend/index.tpl.html` (markup and CSS of `scr-enter`), `frontend/src/09_main.js`, `frontend/test.mjs` (add `__wheel`)
- Test: `frontend/tests/t8.mjs`, `frontend/tests/t9.mjs`
- Notes: `docs/notes/zones.md`, `docs/notes/input.md`

**Interfaces:**
- Consumes: `G.ask.rank`, `gateAnswer(choice)`, `gatePick`, `HUB_OPT.pick`, `rankGates`, `archOpen` (Task 1).
- Produces:
  - Markup in `scr-enter`: `h1#enterQ`, `div#enterList` (the scroller) holding one `button.gaterow[data-gate=<id>]` per gate of the rank, a sealed one `disabled` with a `span.sealed` reading `Sealed`; then a row of `#btnRandom`, `#btnEnter`, `#btnStay`.
  - `enterAnswer(choice, lock)`: `choice` as `gateAnswer`'s.
  - `ENTER_DRAG = 6` (px): a mouse drag on `#enterList` past it scrolls, and the click that ends it is swallowed.
  - `__wheel(x, y, dy)` in the harness (desktop only): moves the mouse there and turns the wheel.

- [ ] **Step 1: Write the failing menu steps in t8 (`astep`)**

Add a helper in t8, `withGates(rank, n, body)`: pushes `n` gates `{ id: "t" + i, rank, name: "Test Gate " + i, live: true, two: false, big: false }` after the rank's last in `DF.GATES` and into `DF.GATE_BY_ID`, runs `body`, and removes them in `finally`.

- "the menu lists the rank's gates": at E's question, `enterQ` is `"E-rank gate"`; the rows' `data-gate` read `cave,sewer,wood,station`; `disabled` is `[false,false,true,true]`; the two sealed rows contain `Sealed`; `#btnRandom` and `#btnStay` shown, `#btnEnter` hidden; `document.activeElement` is the Cave's row.
- "a row goes to its gate": after `ready()`, `__click` on the Sewer row's centre → `G.trans.gate === "sewer"`.
- "a sealed row does nothing": `__click` on Hollow Wood's row → still `"enter"`, `!G.trans`.
- "Random goes to an open gate": `__click` on `#btnRandom` → `["cave", "sewer"].includes(G.trans.gate)`.
- "keys: arrows move, Enter picks, Escape stays out": `__key("ArrowDown")` moves focus to the Sewer row; `ArrowDown` again goes to `#btnRandom` (sealed rows skipped); `ArrowUp` back to the Sewer; `__key("Enter")` → `G.trans.gate === "sewer"`. In a second walk-in, `Escape` → Stay out (thrown out, `G.askOff`).
- "the list scrolls with the wheel": `withGates("E", 6, …)`: `list.scrollHeight > list.clientHeight`; the last row is below the list's bottom edge; `__wheel` over the list with `dy 300` → `list.scrollTop > 0`; `#btnRandom` and `#btnStay` are inside the viewport before and after.
- "a mouse drag scrolls and picks nothing": `withGates("E", 6, …)`: `__mouseDown` on the Cave's row, `__mouse` 120 px up in steps, `__mouseUp` there (over an open row): `list.scrollTop > 0`, still `"enter"`, `!G.trans`. Then a plain `__click` on a row still picks.
- "with the switch off the question is two buttons": `DF.HUB_OPT.pick = false` (put back in `finally`): `enterQ` is `"Enter E-rank gate?"`, `#enterList` and `#btnRandom` hidden, `#btnEnter` shown and focused; `__key("Enter")` → `G.trans.gate` in `{cave, sewer}`.

Update the existing asteps that name `btnEnter` ("a controller: A enters from the first focus", "Enter answers by the button that has the focus", "the answers are clear of where the mouse is freed") to the menu: A picks the focused first row (the Cave); the guard and "Space does not answer" are unchanged.

- [ ] **Step 2: Add `__wheel` to `frontend/test.mjs` and run t8 to see the new steps fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t8.mjs node frontend/test.mjs hub`
Expected: FAIL on the new steps (no `#enterList`).

- [ ] **Step 3: Build the menu**

Template: the markup in Interfaces; `#enterList` scrolls (`overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain`), its height a whole number of rows and a half, capped so the title and the button row fit on the smallest device of `frontend/tests/devices.mjs` in landscape; a sealed row greyed. `09_main.js`: `show("enter")` fills the list from `rankGates(G.ask.rank)` with `archOpen(def, !!NET)`, sets the title and the visible buttons by `HUB_OPT.pick`, starts the guard, puts the focus on the first open row (or `#btnEnter`) and the list's `scrollTop` at 0. Row clicks call `enterAnswer(id)`, `#btnRandom` and `#btnEnter` `enterAnswer(true)`, `#btnStay` `enterAnswer(false)`. Keys at the question: `Enter` clicks `document.activeElement` when it is an enabled button of `scr-enter`; `ArrowUp`/`ArrowDown` move the keyboard focus through the enabled buttons in document order, scrolling the focused row into view (`block: "nearest"`); `Escape` is Stay out. The pad keeps its own focus (Task 3). Mouse drag on `#enterList` (pointerType `"mouse"` only; touch scrolls natively) per `ENTER_DRAG`.

- [ ] **Step 4: Run t8 to pass**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t8.mjs node frontend/test.mjs hub`
Expected: all steps pass.

- [ ] **Step 5: Screenshots in t9**

Add `enter_menu` (E's question in the hall) and `enter_menu_long` (`withGates`-style six extra E gates, list scrolled half way), and `enter_question` (`HUB_OPT.pick = false`). Run t9 in `hub` mode and look at them: the list reads as scrollable (a part row shows), sealed rows are grey, the buttons below it.

- [ ] **Step 6: Notes and commit**

`zones.md`: **A gate asks first** describes the menu, the guard, the drag rule, the keys, `HUB_OPT.pick`. `input.md`: the keys at the question.

```bash
git add frontend/index.tpl.html frontend/src/09_main.js frontend/test.mjs frontend/tests/t8.mjs frontend/tests/t9.mjs docs/notes
git commit -m "feat: the gate's question is a menu of the rank's dungeons, Random and Stay out"
```

---

### Task 3: The menu by controller and by touch

Notes to read: `controller.md`, `touch.md`.

**Files:**
- Modify (only if the tests show the need): `frontend/src/08d_pad.js`, `frontend/src/08c_touch.js`, `frontend/index.tpl.html`
- Test: `frontend/tests/t16.mjs`, `frontend/tests/t14.mjs`
- Notes: `docs/notes/controller.md`, `docs/notes/touch.md`

**Interfaces:**
- Consumes: the menu's markup and `enterAnswer` (Task 2). `PAD.focusables()` already skips `disabled` buttons, and `PAD.setFocus` already scrolls the focus into view (`block: "nearest"`).

- [ ] **Step 1: Write the failing controller step in t16**

"the gate's menu by controller": in the hall with six extra E gates (the same `withGates` helper, copied into t16), walk into E: focus on the Cave's row; d-pad down 3 times → focus on `t0`'s row (sealed rows skipped) and that row is inside `#enterList`'s visible box; keep pressing down until the focus is `#btnRandom`; A → a trip to `cave` or `sewer`. A second walk-in: B → Stay out.

- [ ] **Step 2: Write the failing touch step in t14**

"a long list scrolls by finger and keeps its buttons in view": with six extra E gates, at E's question, a `__touch` drag up over `#enterList` (start, 6 moves of 20 px, end) → `scrollTop > 0`, still `"enter"`, `!G.trans`, `#btnRandom` and `#btnStay` inside the viewport; then a tap on the Sewer row → `G.trans.gate === "sewer"`. The touch Back gesture at the question stays out (already covered in t8; keep).

- [ ] **Step 3: Run both and fix what fails**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t16.mjs node frontend/test.mjs hub` and `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`
Expected first: whatever fails shows what the pad or touch code needs (likely nothing, or the list's height on the smallest landscape phone). Fix in the files listed, then rerun to pass on every device.

- [ ] **Step 4: Run the rest of the touch and controller set**

Run: t13 (`title`), t15 and t19 with `touch-all.mjs`, t17 with `DEVICE=oneplus-13`. Expected: pass. Look at t15's hall shots on two phones: the six frames and their labels read.

- [ ] **Step 5: Notes and commit**

`controller.md` and `touch.md`: the gate's menu, how it scrolls and that Back/B are Stay out.

```bash
git add frontend/src frontend/index.tpl.html frontend/tests/t14.mjs frontend/tests/t16.mjs docs/notes
git commit -m "feat: the gate's menu by controller and by touch"
```

---

### Task 4: The switch in the dev menu

Notes to read: `dev-menu.md`.

**Files:**
- Modify: `frontend/src/dev/10_dev.js`
- Test: `frontend/tests/t26.mjs`, `frontend/tests/t26-build.mjs` (run only)
- Notes: `docs/notes/dev-menu.md`

**Interfaces:**
- Consumes: `HUB_OPT.pick` (Task 1), read by `show("enter")` (Task 2).
- Produces: `devPick(on = !HUB_OPT.pick)` and a button `#devPick` beside `#devCrowd`, labelled `Gate menu: on` / `Gate menu: off (random)`, built as `devCrowd` is. Not saved.

- [ ] **Step 1: Write the failing step in t26**

"the gate menu switch": `#devPick` reads `Gate menu: on`; click it → `DF.HUB_OPT.pick === false` and the label reads `Gate menu: off (random)`; walk into E → `#enterList` hidden, `#btnEnter` shown; click again → back on. Put `pick` back in `finally`.

- [ ] **Step 2: Run it to fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t26.mjs node frontend/test.mjs smoke`
Expected: FAIL, no `#devPick`.

- [ ] **Step 3: Add `devPick` and its button in `frontend/src/dev/10_dev.js`**

- [ ] **Step 4: Run t26 and t26-build to pass**

Run: the command above, then `node frontend/tests/t26-build.mjs`.
Expected: pass; the release build has no `#devPick`.

- [ ] **Step 5: Notes and commit**

```bash
git add frontend/src/dev/10_dev.js frontend/tests/t26.mjs docs/notes/dev-menu.md
git commit -m "feat: a dev switch for the gate menu"
```

---

### Task 5: The whole set, the status docs and the PR

**Files:**
- Modify: `README.md` (test table rows for t8, t9, t35 and any test whose line names arches, mouths or rooms), `docs/notes/status.md` (this branch's record), `CLAUDE.md` ("Built:" paragraph: "the hall with six portals, E to S, each asking which of its rank's dungeons to enter" in place of the corridors and rooms; the zones row's "Hall, its corridors and rank rooms" becomes "Hall, its portals and the gate's menu"), `docs/superpowers/specs/2026-11-29-gate-rooms-design.md` (one line under its Intent: its rank rooms were replaced by `2026-12-13-rank-portals-design.md`).

- [ ] **Step 1: Run every script the zones row names, and the co-op and touch ones**

Run: t8, t9, t22, t30, t34, t35, t43 (`hub`/`smoke`/`title` as the README says), t13 to t19, t25 to t29, coop-host, coop-e2e, t26-build.
Expected: all pass. Fix any failure before going on; do not mark this step done on a failure.

- [ ] **Step 2: Update the docs listed above and commit**

```bash
git add README.md CLAUDE.md docs/notes/status.md docs/superpowers/specs/2026-11-29-gate-rooms-design.md
git commit -m "docs: the hall's six portals and the gate's menu in the status docs"
```

- [ ] **Step 3: Push and open the PR**

Follow the memory rules: switch `gh` to `MaxJLerman`, minimal PR text with no em dashes, and print the compare URL in full in a code block.
