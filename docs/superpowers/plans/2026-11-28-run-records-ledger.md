# Run records, the ledger and the leaving question Implementation Plan (stage 2 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every cleared run is saved with its breakdown, a ledger screen lists the runs and compares any two, and leaving a run whose boss is alive asks "are you sure?" first.

**Architecture:** `G.run` (stage 1) gains the counters a record needs, filled at the same choke points. A new core file `frontend/src/06e_records.js` turns `G.run` into a record and keeps the store under its own `localStorage` key; `runEnd()` is called at the top of `resetRun` and at the solo exit gate, so every way out of a dungeon passes through it. The ledger is a screen of its own in `frontend/src/08f_ledger.js`, opened by core setting `G.state = "ledger"` as the gate's question is. The leaving question is a second small screen in `09_main.js`.

**Tech Stack:** Plain JS concatenated by `frontend/build.mjs`, Playwright tests through `frontend/test.mjs`.

**Spec:** `docs/superpowers/specs/2026-11-28-score-combo-library-design.md` (stage 2). Built on `2026-11-28-score-combo.md`; `2026-11-28-library.md` follows.

**Branch:** `feat/run-records`, from `main` once stage 1 is merged.

## Global Constraints

- Read `docs/notes/score.md`, `zones.md`, `coop.md`, `controller.md`, `touch.md`, `input.md` and `dev-menu.md` before editing their systems. `node frontend/build.mjs` after every source change.
- Files `01` to `06` are the co-op host copy: no DOM, no name from a file of `07` on. `06e_records.js` is in it; `localStorage` is `undefined` there, so every read and write is inside `try`. Nothing in it runs when `NET && NET.host`.
- A name is declared once across `frontend/src/`. New names here: `RUNS_KEY`, `RUNS_KEEP`, `runsAll`, `runsKeep`, `runsAdd`, `runBestKey`, `runRecord`, `runEnd`, `runAtStake`, `LG`, `ledgerRender`, `ledgerPick`, `ledgerPin`, `ledgerFilter`, `ledgerClose`, `leaveAsk`, `abandonAnswer`, the states `"ledger"` and `"abandon"`.
- The store's key is exactly `dungeon-raze.runs.v1`. It never touches `dungeon-raze.v2`.
- **Only a cleared run is recorded.** Kept: the newest `RUNS_KEEP = 50`, plus the highest-scoring run of each gate, class and mode (solo, co-op) for good.
- Copy, exact. The leaving question: heading `Abandon the run?`, line `Its score will not be recorded.`, or for a co-op host's Return to base `Both of you go back and the score is not recorded.`, buttons `Abandon` and `Keep fighting`. The ledger: chips `ALL GATES` and `GATE E`; row tags `co-op`, `Best`, `Pinned`; section headings `Combo`, `Fighting`, `Kills by enemy`, `Boss · <name>`; buttons `COMPARE WITH THIS RUN`, `UNPIN`, `Back`; empty line `No runs recorded yet.` **The ledger has no title and no subheading.**
- New per-run state is cleared in `resetRun()`. A world that goes under either new screen takes the screen with it.
- The notes go in the same commit as the code. `frontend/tests/t34.mjs` gets a row in `README.md`. Never commit a plain plaque code. No Claude trailers in commits.

## Review Focus

- A store that is not JSON, is JSON of the wrong shape, or holds a record with an unknown class, an unknown enemy type or missing fields: the game loads, the ledger opens and shows what it can, nothing throws. (Task 2 and 3 tests.)
- Text from the store is never inserted as HTML: a record whose class is `<img onerror=…>` shows as text. (Task 3 test.)
- `runEnd` runs twice for one run (the win screen, then the world swap) and writes once; a run that ends in the same millisecond as another is still kept. (Task 2 test.)
- Storage that throws on write (full, or refused by the page's policy): the record is still in the ledger for the session and nothing throws. (Task 2 test.)
- In co-op a death under the leaving question does not swap it for the death screen, and a trip the host starts while a friend's question is up closes it. (Task 4 tests.)

---

### Task 1: What a run counts

**Files:**
- Modify: `frontend/src/06a_score.js` (`runFresh`, `scoreHit`, `scoreKill`, `scoreHurt`, `scoreUpdate`), `frontend/src/06_game.js` (`newRun`, the `PARRY` and `PERFECT DODGE` lines of `hurtPlayer`, `playerDie`, `kill`), `frontend/src/07c_coopclient.js` (the kill branch of `coopApply`), `docs/notes/score.md`
- Create: `frontend/tests/t34.mjs`

**Interfaces:**
- Produces, on `G.run`: `gate` (the grade, set by `newRun` after `resetRun`; `null` in the hall), `coop` (`!!NET` at the same moment), `kills` (`{ type: n }`), `landed` (distinct attacks that hit anything but the dummy), `dealt` (health taken off enemies, unrounded), `taken` (health the player lost, chip included), `parry`, `dodge`, `deaths`, `boss` (`{ type, secs, taken, deaths, tier }` or `null` until the fight starts), `saved` (false).
- The fight is on while `G.inBoss && !G.bossDead`. (The spec's intent was the moment the boss is first seen. `G.bossSeen` is set only in `alertE`, where the enemies think, which in co-op is the host; check before relying on it on a page. `G.inBoss` is worked out on every page from where the player stands, so the chamber is used.) `boss.type` is the type of the world's boss spawn; `secs` adds up in `scoreUpdate`; `taken` in `scoreHurt`; `deaths` in `playerDie`; `tier` is the highest tier held while it is on.
- A kill is counted in `kills` for every enemy but the dummy, paying or not: solo in `kill`, on a page where the host's event names this player.

- [ ] **Step 1: Failing tests in `frontend/tests/t34.mjs`** (`smoke` mode): "a run counts its fighting" (two attacks through three husks and one kill give `landed === 2`, `dealt` the health removed, `kills.husk === 1`; a hit on the dummy changes nothing); "it counts what the player suffers" (a blocked hit adds its chip to `taken` and an open hit its damage; a parry and a perfect dodge add to `parry` and `dodge`; a death to `deaths`); "the boss fight is timed while the player is in the chamber" (put in the chamber with the Warden alive, `DF.sim(3)` gives `boss.secs` within 0.1 of 3 and `boss.type === "warden"`; outside it stops; a hit taken inside adds to `boss.taken`, a death to `boss.deaths`); "the run knows its gate" (`gate === "E"` in a cave, `null` in the hall, `coop === false`).
- [ ] **Step 2: Run** `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t34.mjs node frontend/test.mjs smoke`. Expected: FAIL.
- [ ] **Step 3: Implement** to the interfaces above.
- [ ] **Step 4: Run** t34 and t33. Expected: PASS.
- [ ] **Step 5: Commit** `feat: a run counts what its record needs`.

### Task 2: The store

**Files:**
- Create: `frontend/src/06e_records.js`
- Modify: `frontend/src/06_game.js` (`resetRun`, the solo exit gate where `G.state = "win"` is set), `frontend/src/09_main.js` (`DF`), `docs/notes/score.md`, `docs/notes/dev-menu.md` (one more reader of `DEV.noSave()`), `README.md`
- Test: `frontend/tests/t34.mjs`

**Interfaces:**
- Consumes: `G.run` as Task 1 leaves it, `G.runT`, `G.deaths`, `G.bossDead`, `G.player.clsId`, `DEV.noSave()`.
- Produces:
  - A record: `{ v: 1, mode: "gate", at, gate, cls, coop, mate, secs, score, tier, long, broke, kills, landed, dealt, taken, parry, dodge, deaths, boss }`. `at` is `Date.now()`; `cls` the class id the run ended with; `mate` `{ cls, score }` or `null`; `tier` the highest reached (`G.run.best`); `dealt` and `taken` rounded to whole numbers; `boss` `{ type, secs, taken, deaths, tier }` with `secs` whole.
  - `runRecord()`: the record of the run in `G.run`.
  - `runBestKey(r)`: `r.gate + "|" + r.cls + "|" + (r.coop ? 2 : 1)`.
  - `runsKeep(list)`: pure. Returns the records to keep, oldest first: the newest `RUNS_KEEP` by `at`, and for each `runBestKey` its highest score (the older on a tie).
  - `runsAll()`: the kept records, oldest first, from a cache filled on first use from `localStorage[RUNS_KEY]` (`{ v: 1, runs: [...] }`). Anything unreadable, a missing key, a `v` that is not 1 or a `runs` that is not an array gives `[]`. Entries that are not objects with a numeric `at` and `score` and a string `gate` and `cls` are dropped.
  - `runsAdd(rec)`: adds to the cache, applies `runsKeep`, writes the key inside `try`. A failed write leaves the cache as it is.
  - `runEnd()`: does nothing unless `G.run.gate`, `G.bossDead`, `!G.run.saved`, `!(DEV && DEV.noSave())` and `!(NET && NET.host)`. Otherwise `runsAdd(runRecord())` and `G.run.saved = true`. Called first thing in `resetRun` and just before the solo exit gate sets `G.state = "win"`.
  - `runAtStake()`: `G.zone === "cave" && !G.bossDead && !(DEV && DEV.noSave()) && !(NET && NET.host)`. Used by Task 4.
  - On `DF`: `runsAll`, `runsKeep`, `runsAdd`, `runRecord`, `runEnd`, `runBestKey`, `runAtStake`, and `runsDrop()` (empties the cache and removes the key; tests only).

- [ ] **Step 1: Failing tests** (each begins with `DF.runsDrop()`):
  - "a cleared run is written on each way out": with the Warden killed by `DF.kill`, leaving by the exit gate, by `DF.toBase()`, by `DF.toTitle()` and by `DF.enterCave("E", 5)` each leave exactly one record with `gate: "E"`, the class id, `coop: false`, `v: 1`, `mode: "gate"` and the run's score.
  - "a run left with the boss alive writes nothing": the same four ways out, and the death screen's two, leave `runsAll().length === 0`.
  - "the win screen and the swap after it write once".
  - "nothing is written under the dev menu's switches" (skipped in a release build): with `DEV.god` on.
  - "the newest 50 and the bests are kept": 60 records of one key with rising `at` and the highest score on the 3rd leave 51, the 3rd among them; a higher score later lets the 3rd go at the next add; solo and co-op bests of one gate and class are both kept.
  - "a store that will not parse is an empty store": the key set to `not json`, to `[]`, to `{"v":2,"runs":[]}`, and to a `runs` holding `null`, a string and one good record give 0, 0, 0 and 1 records, with no page error.
  - "a write that fails keeps the record for the session": with `localStorage.setItem` replaced by a function that throws, `runsAdd` does not throw and `runsAll()` holds the record.
  - "two runs in one millisecond are both kept".
  - "the settings are untouched": `localStorage["dungeon-raze.v2"]` is byte for byte the same before and after an add and a drop.
  - In `frontend/tests/t28.mjs`: "a cleared run for two is recorded on the page" (with the Warden dead, the trip back to the hall leaves one record with `coop: true` and `mate` holding the bot's class and score; the room ending in the dungeon with the boss dead does the same; either with the boss alive leaves none).
- [ ] **Step 2: Run** t34. Expected: the new steps FAIL.
- [ ] **Step 3: Implement `06e_records.js`** and the two calls to `runEnd`.
- [ ] **Step 4: Run** t34, t8, t28, t30 (`title`), `node frontend/tests/t26-build.mjs`, `node frontend/tests/coop-host.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: cleared runs are recorded`.

### Task 3: The ledger screen

**Files:**
- Create: `frontend/src/08f_ledger.js`
- Modify: `frontend/index.tpl.html` (`#scr-ledger` and its CSS), `frontend/src/09_main.js` (`SCREENS`, `show`, the frame loop's sync of states core sets, the key handler, `DF`), `frontend/src/06_game.js` (`resetRun`: a `"ledger"` state goes back to `"play"`, as `"enter"` does), `frontend/src/08d_pad.js` (B), `frontend/src/08c_touch.js` (Back), `frontend/src/07c_coopclient.js` (`coopTravel`'s swap closes it), `docs/notes/score.md`, `docs/notes/zones.md`
- Test: `frontend/tests/t34.mjs`

**Interfaces:**
- Consumes: `runsAll()`, `runBestKey`, `CLASSES`, `EDEF`, `GRADE_IDS`, `play()`.
- Produces:
  - The state `"ledger"` and `#scr-ledger`. It is in `SCREENS`, not in `MENUS`. Core opens it by setting `G.state = "ledger"` (stage 3 does); the frame loop shows it, and puts the play screen back when the state is `"play"` again under it, exactly as for `"enter"`. The HUD is hidden under it.
  - `LG = { sel, pin, filter, one }`: the record on show, the pinned record or `null`, `"ALL"` or a grade, and whether a narrow screen is showing the run rather than the list. Reset each time the screen opens: newest record selected, no pin, `"ALL"`.
  - `ledgerRender()` (called by `show("ledger")`), `ledgerPick(i)` (index into `runsAll()`), `ledgerPin()` (pins the record on show, or unpins it), `ledgerFilter(g)`, `ledgerClose()` (`play()`).
  - Markup: `#lgChips`, `#lgList` (one `<button class="lg-row" data-i>` per record, newest first), `#lgRun` holding the header, `#lgCmp`, `#btnLedgerPin`, `#lgGrid`, and `#btnLedgerBack` (`data-back`). On a narrow screen `#btnLedgerList` ("Runs") returns from the run to the list.
  - A stat's better direction: higher for highest multiplier, longest combo, kills, parries, perfect dodges and the boss's best multiplier; lower for times the combo broke, attacks per kill, damage taken, deaths and the boss's time, damage taken and deaths; neither for attacks landed and damage dealt.

- [ ] **Step 1: Failing tests** (records made with `DF.runsAdd`, the screen opened with `DF.show("ledger")`):
  - "the ledger lists the runs, newest first": one row per record with the gate's letter, the class's name, `co-op` on a co-op one, the date, `Best` on each key's best, and the score with separators; no `h1` and no `.sub` on the screen.
  - "the chips filter by gate": `ALL GATES` plus one chip per gate that has a record; `GATE D` leaves only D's rows.
  - "a run's breakdown": the header (gate, class, date with the year, time as `m:ss`, `solo` or `co-op`, the score, the partner's under it), the four sections with every line of the spec, attacks per kill to one decimal, a bar per enemy type by its `EDEF` name, the boss by its name.
  - "pinning compares": after `ledgerPin()` the row is marked `Pinned` and the button reads `UNPIN`; another run shows a difference beside each number with `▲` or `▼`, the class `up` where it is better, `dn` where worse and neither for attacks landed and damage dealt; damage taken that fell is `▼` and `up`; equal numbers show `=`; the pinned run itself shows no differences; opening the screen again has no pin.
  - "an empty ledger says so": `No runs recorded yet.` and no row.
  - "a damaged record shows what it can": records with `cls: "nobody"`, a `kills` type `"ghost"`, no `boss`, and no `kills` at all render with the raw ids and without the missing parts, and no page error.
  - "stored text is shown as text": a record with `cls: "<img src=x onerror=window.__x=1>"` leaves `window.__x` undefined and shows the string.
  - "it closes back to play": `#btnLedgerBack`, Esc, a controller's B and the touch Back gesture each return to `"play"` in the hall; Space does nothing.
  - "a controller walks the list": D-pad down moves the focus row by row, A picks the focused row, and a list of 60 scrolls the focused row into view.
  - "a world swap under it closes it": `DF.enterHub()` with the screen up leaves `G.state === "play"` and the play screen showing.
  - On `DEVICE=iphone-se`: "one column at a time" (the list alone at first; a tap on a row shows the run and `Runs`; `Runs` returns; nothing reaches outside the screen and every button is at least 44 px tall).
  - Shots: `t34-ledger`, `t34-ledger-pinned`, `t34-ledger-empty`, and on the phone `iphone-se-t34-ledger-list` and `iphone-se-t34-ledger-run`.
- [ ] **Step 2: Run** t34, still in `smoke` mode (these steps call `DF.enterHub()` themselves). Expected: the new steps FAIL.
- [ ] **Step 3: Implement.** The look is the approved mockup, `.superpowers/brainstorm/3443-1795868513/content/ledger-hud.html` on the owner's machine: the list in a left column 420 px wide at 1280, the run to its right; rows with the gate's letter in a bordered square in `--vein`, the class at 18 px weight 600, the second line at 14 px `--dim`, the score at 22 px; the run's score at 50 px; section headings in `--display` at 19 px; stat lines at 17 px with the label `--dim`, the value weight 600 and the difference at 14 px (`up` `--moss`, `dn` `--blood`); a pinned row has a 3 px `--ember` left edge. Leave out the mockup's `Cleared` and `Abandoned` and its "Not reached.". Every stored string reaches the page through `textContent` or an escape. One column at a time under `(max-height: 420px), (max-width: 760px)`.
- [ ] **Step 4: Run** t34 on the desktop page and `DEVICE=iphone-se`, t8, t16, t17, t30. Expected: PASS. Look at the five shots.
- [ ] **Step 5: Commit** `feat: the ledger screen`.

### Task 4: Leaving a run asks first

**Files:**
- Modify: `frontend/index.tpl.html` (`#scr-abandon`, centred as `#scr-enter` is), `frontend/src/09_main.js` (`SCREENS`, `show`, the HUD's show list, `leaveAsk`, `abandonAnswer`, the clicks of `#btnBase`, `#btnExit`, `#btnDeadBase`, `#btnDeadExit`, the key handler, `DF`), `frontend/src/06_game.js` (the line in `update` that sets `G.state = "dead"` leaves `"abandon"` alone), `frontend/src/07c_coopclient.js` (`coopTravel`'s swap closes it), `frontend/src/08d_pad.js` (B), `frontend/src/08c_touch.js` (Back), `docs/notes/zones.md`, `docs/notes/coop.md`
- Test: `frontend/tests/t34.mjs`; changed: `frontend/tests/t8.mjs`, `frontend/tests/t30.mjs`, `frontend/tests/t28.mjs`, `frontend/tests/coop-e2e.mjs`

**Interfaces:**
- Consumes: `runAtStake()`, `toBase()`, `toTitle()`, `coopLeads()`, `ENTER_GUARD`.
- Produces:
  - The state `"abandon"` and `#scr-abandon`: `h1#abandonQ`, `p.sub#abandonSub`, and a `.row` with `#btnAbandon` and `#btnKeep` (`data-padfirst`). In `SCREENS`, not in `MENUS`. The HUD stays up under it.
  - `leaveAsk(act)`, `act` `"base"` or `"title"`: with `runAtStake()` false it calls `toBase()` or `toTitle()` at once. Otherwise it remembers `act` and the state it was called from (`"pause"` or `"dead"`), sets the line (`Both of you go back and the score is not recorded.` when `act === "base"` in a co-op run, else `Its score will not be recorded.`) and shows the screen. The four buttons call it; `#btnAgain` and `#btnWinExit` are unchanged.
  - `abandonAnswer(yes)`: does nothing off the screen or within `ENTER_GUARD` (350 ms) of it opening, and a press inside the guard starts the guard again. Yes does the remembered act. No shows the state it came from.
  - Keys: Enter answers as the focused button, and Keep fighting with none focused. Esc is Keep fighting. Space answers nothing. A controller's B and the touch Back gesture are Keep fighting, and Back re-arms.

- [ ] **Step 1: Failing tests** in `frontend/tests/t34.mjs`:
  - "leaving a run asks first": `#btnBase` and `#btnExit` from pause, and `#btnDeadBase` and `#btnDeadExit` from the death screen, in cave E 99 each show `Abandon the run?` over `Its score will not be recorded.` and leave the cave as it was.
  - "Abandon leaves and Keep fighting returns": after the guard, `#btnAbandon` does what the button did (the hall, or the main menu) and writes no record; `#btnKeep` shows the pause screen again, or the death screen with the player still dead.
  - "nothing is asked where nothing is lost": in the hall, and in a cave whose boss is dead, the buttons act at once.
  - "a press on its way does not answer": a click and Enter in the first 350 ms do nothing and restart the guard; Space never answers.
  - "every input answers": Esc, a controller's B and (on `DEVICE=iphone-se`) the Back gesture are Keep fighting; a controller's A on the focus it opens with is Keep fighting.
  - "the answers are clear of the buttons that asked": neither answer's box overlaps where `#btnBase`, `#btnExit`, `#btnDeadBase` or `#btnDeadExit` was.
  - "a world swap under it closes it".
  - Shot: `t34-abandon`, and `iphone-se-t34-abandon`.
  - t28 gains: "the host's question names both players" (`Both of you go back and the score is not recorded.`), "a death under the question keeps the question" (the player dies with it up: still `"abandon"` two seconds later), "the party's trip closes a friend's question".
- [ ] **Step 2: Run** t34 and t28. Expected: the new steps FAIL.
- [ ] **Step 3: Implement** to the interfaces above.
- [ ] **Step 4: The scripts that leave a run with its boss alive answer the question**, each after the guard, with `#btnAbandon`: t8 "hall screens" (both clicks), t30 "exit from a cave", "exit from death" and "the class picked after an exit is the one played", t28's Return to base step, and coop-e2e's two exits from cave E. t26's exit from the dev fight is not asked (`DEV.noSave()`); leave it.
- [ ] **Step 5: Run** t34 (desktop and `DEVICE=iphone-se`), t8 (desktop and `DEVICE=iphone-se`), t14 on `DEVICE=moto-g4`, t16, t17, t26, t28, t30 (desktop and `DEVICE=iphone-se`), `node frontend/tests/coop-e2e.mjs`. Expected: all pass as on `main` (t8 as a phone still fails "hall HUD" only).
- [ ] **Step 6: Update the notes**: `zones.md` (the two new states, the question, and remove the known problem that says leaving asks nothing), `coop.md` (the host's wording, the death override, the trip), `score.md` (records, the store, the ledger, how to run t34). **Commit** `feat: leaving a run asks first`.

### Task 5: The whole branch

- [ ] **Step 1: Run** every script named in `CLAUDE.md`'s table for zones, controller, touch, dev menu and co-op. Expected: as on `main`.
- [ ] **Step 2: Update `docs/notes/status.md`** with the branch's record (what was built; what nobody has seen by hand: the ledger with a real pad and on a real phone, the question's place under a real mouse; that the ledger can be opened only by tests until the library is built) and **commit** `docs: record of the run records branch`.
