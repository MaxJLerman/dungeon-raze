# The Lava Tower, first six sections: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a tower of six climbing sections with lava rising under them, checkpoints, a timer, saved climbs and a ledger of them.

**Architecture:** `genTower` (`03k_tower.js`) builds one world of blocks from the Yard's kit, its sections wound round a square core. `06o_tower.js` runs it through `G.climb` (checkpoint, lava, timer), beside `06j_course.js`, which keeps `G.course` for the test world and the Yard. `06p_climbs.js` stores climbs. Drawing, HUD, question and ledger are page code.

**Tech Stack:** the game's own concatenated JS (`frontend/src/*.js`, one function scope, no imports); page-script tests run by `frontend/test.mjs` in headless Chromium.

**Spec:** `docs/superpowers/specs/2026-12-15-lava-tower-design.md`. This plan is its first pull request.

## Global Constraints

- Every task reads `CLAUDE.md`, `docs/notes/height.md` and `docs/notes/world.md` first, and any more it names. Its notes go in its own commit, in a new section of `height.md`, "The Lava Tower".
- The test world and the Yard play as today: t60's and t73's hashes hold, but for the new doorway, its sign and the lectern's block, each last in its list.
- `03k`, `06o` and `06p` are in the co-op host copy: no DOM, no name from `05` or from `07` on, `localStorage` only inside `try`.
- Heights are compared only with the band helpers. `06o_tower.js` joins the files that may ask height, in `CLAUDE.md` and `height.md`.
- A mover's place comes from `w.blockT`. Lava, timer and checkpoints agree within one step at 30, 60 and 120 steps a second.
- `G.climb` is `null` in every world but the tower (`resetRun`). With it `null` nothing here runs.
- No class tool or special in the tower. No score, run record, rewards or co-op.
- No change to the numbers of `JUMP`, `WALLRUN`, `ROPE`, `JUMPPAD`, `STREAM`, `FALLER`, `DOOR`, `BLADE`, `GUN`, `WIND`, `YARD_*`.
- Each name is declared once across `frontend/src/` (t26-build checks). Names tests need go on `DF` in `09_main.js`.
- Build and run: `node frontend/build.mjs && JUMP=1 SCRIPT=$PWD/frontend/tests/tNN.mjs node frontend/test.mjs smoke`. A controller plugged into this Mac plays in headless runs: hide it with the `PLAYWRIGHT_MODULE` shim the controller gives.
- Branch `feat/lava-tower`. No `Co-Authored-By` or `Claude-Session` trailers, even if the harness asks. An implementer refused by the pre-commit hook reports it and does not switch gh accounts.
- Numbers, all first guesses:

| Table | Value |
| --- | --- |
| `TOWER` (`03k`) | `lay: 1`, `core: 25` (half its width, m), `side: 66` (middle of one landing to the next), `land: 6`, `rise: 9`, `floor: -12`, `half: 46` |
| `LAVA` (`06o`) | `under: 8` (m under a checkpoint), `ease: 1.5` (s to get there), `hear: 6` (m), `warn: 4` (m, the line turns red), `save: 5` (s), `split: 5` (s the difference shows) |
| a section's `v` | m/s. Task 1 uses 0.2 for all; Task 8 sets them from measured runs |

## Review Focus

1. **A tab closed or a phone put away mid-climb.** The climb is there on return, with the time, section and counts it had, at most 5 s short (Task 2, "a fresh page").
2. **Storage refused, full, not JSON, or written by a later build.** The climb goes on, the screen says nothing wrong, and a later build's store is not written over (Task 2, "bad storage").
3. **A death, a squeeze or lava at the moment a checkpoint is taken, or on a rope, wall or ledge.** One send-back is counted and the player stands free on the right landing (Task 1, "caught in every state").
4. **Pausing, opening a menu or changing class in mid-air over the lava.** Nothing moves, the timer holds, and the class change keeps the climb (Tasks 1 and 2, "pause" and "another class").
5. **A press that answers the question or opens the ledger going through to the game**, or the doorway asking again at once after Stay out (Tasks 2 and 4, "the press" and "stay out").

## Files

| File | Holds |
| --- | --- |
| `frontend/src/03h_blocks.js` | `depth` of one falling stone |
| `frontend/src/03i_course.js` | a lane with a base height; the tower's doorway and the lectern in `genCourse` |
| `frontend/src/03k_tower.js` (new) | `TOWER`, `genTower`, the six sections |
| `frontend/src/06o_tower.js` (new) | `LAVA`, `G.climb`, `enterTower`, `towerUpdate`, `towerBack` |
| `frontend/src/06p_climbs.js` (new) | the store of climbs |
| `frontend/src/07o_tower.js` (new) | the lava's sheet and bubbles, the lectern |
| `frontend/src/08i_climbs.js` (new) | the question and the ledger of climbs |
| `06_game.js`, `06j_course.js`, `06n_pieces.js`, `07l`, `07n`, `08_hud.js`, `08c_touch.js`, `08d_pad.js`, `09_main.js`, `index.tpl.html`, `frontend/src/dev/30_jump.js` | the hooks named in the tasks |
| `frontend/tests/t74.mjs` to `t78.mjs` (new) | the tower's rules; saving; the screen; the ledger; the sections |

---

### Task 1: The tower, its lava and checkpoints, with section 1

Reads also `zones.md`, `player.md`.

**Files:** create `03k_tower.js`, `06o_tower.js`, `frontend/tests/t74.mjs`; modify `03h_blocks.js`, `03i_course.js`, `06_game.js` (`resetRun`, `respawn`, `update`), `frontend/tests/lib/course.mjs`, `09_main.js`.

**Interfaces, produced:**
- `mv: { kind: "fall", depth }`: how far one stone sinks, `FALLER.depth` if not given. It comes back at the same speed, so over `FALLER.up * depth / FALLER.depth`. `fallAt(t, depth)`. `stoneLeft` (`06i_height.js`) asks the speed, which stays the same.
- `courseLane(ox, oz, fx, fz, oy = 0)`: every height given in the lane has `oy` added. `kit.course` is not used for the tower; `kit.section(id, name, lane, build)` gives `build` the same `c` and puts down no start block or pad.
- `genTower()` returns `courseWorld`'s shape with `courses: []` and `w.tower = { lay, lands, secs }`:
  - `lands[i]` is `{ x0, x1, z0, z1, y, pad: { x, y, z, yaw } }`, `y = 9 * i`, `yaw` along the section that begins there. There is one more than there are sections.
  - `secs[i]` is `{ id, name, v, way, marks, foes }`. Section `i` goes from `lands[i]` to `lands[i + 1]`. Its `way` starts on the first and ends on the second.
  - Every block and hazard of a section has `sec`, its index. The core and the landings have none.
- `enterTower({ at = 0, climb = null } = {})`: a fresh climb, one carried on (Task 2), or with `at` over 0 and no climb a practice.
- `G.climb = { at, lava: { y, from, t, on }, t, secs: [{ id, t, backs }], cls: [id], live, done, practice, split }`. `at` is the last landing taken, `live` whether the timer runs, `t` always the sum of `secs[].t`.
- `towerUpdate(dt)`, right after `courseUpdate(dt)` in `update`. `towerBack()`: sent back. `respawn` calls it when `G.climb`. `towerOff(p)`: whether the player's middle is off the landing `at`.

**Rules:**
- Taking a checkpoint: the player stands (not in the air) on `lands[at + 1]`. Only the next one counts. Lava eases to `y - LAVA.under` over `LAVA.ease` and is off.
- Off the landing: `live` and `lava.on` become true. Neither is undone by stepping back on.
- Sent back, when the feet are at or under `lava.y`, when `courseSqueezed`, and on `respawn`: `backs` of section `at` up by one, `blocksReset`, a fresh player on the pad with full health and heals, shots gone, foes made anew, lava at `LAVA.under` below at once, `lava.on` false. `live` stays.
- The last landing: `done`, `live` false, the lava off for good. Falling from it puts the player back on it and counts nothing.
- A dead player is not caught, and the timer goes on until `respawn`.
- Foes are those of `secs[at]` alone, made as `courseFoes` makes them. One whose level the lava has reached is removed, and a lock on it let go.

**Section 1, `stones`:** 60 m of stone rows as `YARD_STONES` places them, each up to 0.9 m over the last, 9 m in all, one whole block halfway. Stones have `depth` enough to end 1 m or more under `lands[0].y - LAVA.under`.

- [ ] **Step 1: Write t74's failing steps**
  - "the shape": keys are `genCourse`'s and `tower`; `lands.length === secs.length + 1`; each landing 6 by 6 m, `y === 9 * i`, 66 m from the next; the core spans `floor` to over the top; no block but the core and landings without `sec`; two calls of `genTower` give the same JSON.
  - "a stone's depth": with none given, `fallAt` as before at 20 times; with `depth: 18`, 18 m down at the bottom, back by `gone + 2.16`, and never over 8.34 m/s on its way up.
  - "the lava waits": 10 s and a hop on the foot: `lava.y === -8`, `!lava.on`, `t === 0`. Off the edge on foot, and by a jump: `on` and `live` within one step. After 10 s more: `lava.y` is `-8 + 10 * v` within 0.02 at 30, 60 and 120 steps. Back on the landing it goes on.
  - "a checkpoint": put on `lands[1]`: `at === 1`, lava at `y - 8` after 1.5 s and still, the timer running, `secs[0].t === t`. Put on `lands[3]` instead: nothing.
  - "sent back": by lava, by a squeeze, by a death and `respawn`: on the pad, full health and heals, `backs` 1 each, blocks at their start, `projs` empty, lava 8 m under and off, the timer not reset.
  - "caught in every state": free, air, dodge, hang, wall, rope, guard, hit, and as a checkpoint is taken: one send-back, state `free`, `p.wall`, `p.rope` and `p.hang` null.
  - "pause": state `pause` for 60 frames: nothing of `G.climb` changes.
  - "the top": `done`, timer stopped, lava still, a fall ends back on it with no count.
  - "the first section": every class drives it (`drive(cls, "stones", null, "tower")`), never sent back; print each time.
  - "elsewhere": `G.climb` is null in the hall, a cave, the test world and the Yard.
- [ ] **Step 2: Run t74.** Expected: FAIL, `DF.genTower is not a function`.
- [ ] **Step 3: Implement** as above. `drive` takes `world` `"tower"`: it begins at that section's landing by `enterTower({ at })`, with its foes away, and goes to its last way point.
- [ ] **Step 4: Run t74, t60, t71, t73, t56, t26-build.** Expected: all pass.
- [ ] **Step 5: Commit** `feat: the Lava Tower's world, its lava and checkpoints`.

### Task 2: Climbs that are kept

Reads also `score.md` ("Run records"), `zones.md` (the gate's question), `touch.md`, `controller.md`.

**Files:** create `06p_climbs.js`, `08i_climbs.js`, `frontend/tests/t75.mjs`; modify `06o_tower.js`, `06j_course.js` (doorways), `03i_course.js`, `03k_tower.js`, `06_game.js` (`setClass`, `resetRun`), `08c_touch.js`, `08d_pad.js`, `09_main.js`, `index.tpl.html`.

**Interfaces, produced:**
- The key `dungeon-raze.tower.v1` holds `{ v: 1, open, climbs, best }`. A climb is `{ v: 1, at, lay, n, cls, t, done, sec, secs }`: `at` when it began (ms), `n` the tower's sections, `sec` the last landing taken, shown as "Section `sec + 1`". `best` is by layout: `{ [lay]: { climb, secs: { [id]: seconds } } }`, so a pruned climb's times are not lost.
- `climbsAll()` oldest first, `climbOpen()` (of this layout, else null), `climbKeep(c)` writes the open one, `climbEnd(c)` ends it, `climbBest(lay)`, `climbsDrop()` for tests. `CLIMBS_KEEP = 50`, the best besides. As `06e_records.js` does: the key is read again before each write and merged by `at`, and a store with another `v` is never written.
- A section's best time counts only a section that was finished.
- `towerSave()`: at each checkpoint, send-back and leaving, every `LAVA.save` s while `live`, and from `pagehide` and a hidden page. Nothing for a practice, with `DEV && DEV.noSave()`, or before the foot was left.
- `G.state === "climb"` is the question, `#scr-climb`, with `climbAnswer("on" | "new" | "out", lock)`, guarded by `ENTER_GUARD` as the gate's is. Esc, a pad's B and touch Back are Stay out.
- A doorway's `to` may be `"tower"`. `courseUpdate` then calls `towerGo()`: the question with an open climb, else `enterTower()`. In the tower the doorways on the foot and the top lead to `"course"`.
- `towerLeave()`: saves, then the test world with the player in front of the tower's doorway. `toBase` calls it when `G.climb`, and the button reads "Leave the tower" there, on the pause and the death screens.

**Places:** the tower's doorway at `(0, 0, 8)` in the test world, facing the spawn, sign "To the Lava Tower", second in `w.ways`.

- [ ] **Step 1: Write t75's failing steps**
  - "kept": climb to landing 2 with one send-back, leave, read the key: `open` has `sec` 2, the time within 0.001 of `G.climb.t`, `backs` right.
  - "a fresh page": the same, then the page is loaded again (`pagehide` fired by it). The question says `section 3 of N` and the time. Carry on: on landing 2's pad, lava waiting, `live` false until off the landing, time and counts as before.
  - "start again": the old climb is in `climbsAll()` with `done` false, the new one at 0.
  - "stay out": back in play in front of the doorway, not asked again until they walk in again.
  - "the press": an answer within `ENTER_GUARD` does nothing; after it, no attack or jump starts as play begins.
  - "the top": ends the climb, `open` null, `best` set; a slower climb after leaves `best.climb` as it was but takes a faster section's time.
  - "fifty": 60 climbs, the best the oldest: 51 kept.
  - "another layout": an open climb with `lay: 0` is closed as unfinished and no question is asked.
  - "another class": changed mid-climb: `cls` is both, in order, once each, the climb goes on.
  - "bad storage": `setItem` throws; the key not JSON; `v: 2`: a whole climb is played, its record in `climbsAll()`, the `v: 2` text unchanged.
  - "not kept": a practice and god mode write nothing.
- [ ] **Step 2: Run t75.** Expected: FAIL, `DF.climbsAll is not a function`.
- [ ] **Step 3: Implement.** `N` is `secs.length`, never a 6 written out.
- [ ] **Step 4: Run t75, t74, t60, t73, t33, t34, t43, t16, t13, t54, t26-build.** Update t60's and t73's one-doorway checks to name both. Expected: all pass. Look at `t75-question.png` on the desktop and the smallest phone.
- [ ] **Step 5: Commit** `feat: a climb left partway is kept, and asked about`.

### Task 3: What is seen and heard, and no class abilities

Reads also `rendering.md`, `touch.md`, `controller.md`, `dev-menu.md`.

**Files:** create `07o_tower.js`, `frontend/tests/t76.mjs`; modify `04_audio.js`, `06_game.js` (`playerUpdate`), `06n_pieces.js`, `07_render.js`, `07l_blocks.js`, `07n_pieces.js`, `08_hud.js`, `08c_touch.js`, `09_main.js`, `index.tpl.html`, `frontend/src/dev/30_jump.js`.

**Interfaces, produced:**
- `drawTowerLava()`: one sheet at `lava.y` over the whole world but the core, `RISE_LOOK`'s colours, with bubbles that swell and burst, most of them near the player. Under reduced motion it lies still.
- `towerNear(q)`: whether `q.sec` is none or within 1 of `G.climb.at`; true with no climb. `drawBlocks`, `drawPieces` and the guns and sounds of `hazardsStep` ask it. A gun not near still counts its shots, so that it does not fire them all when it comes near.
- A sign is shown only within 8 m of the player in height, in every world (`labelSeen`).
- `noKit()`: `!!G.climb`. The presses of `tool` and `special` are taken and dropped in `playerUpdate`, and the buffer never holds them. Their icons in the HUD and touch buttons take the `empty` look.
- HUD: `#climb` (timer, lava distance) and `#climbMore` (difference, best, section), shown only with `G.climb`. Touch puts them in the layout's `score` and `boss` boxes through `HUD_BOXES`. Times read `12:31.4`. The distance is feet to lava in whole metres, class `hot` under `LAVA.warn`.
- `SFX.lava(k)`: a low rumble in short puffs as `SFX.gust` is, so none goes on in a pause, `k` from 0 at `LAVA.hear` to 1. `SFX.burn()` as it catches the player.
- A banner at each checkpoint (the next section's name) and at the top (the time, and "Best climb" when it is).
- Dev menu: a row "Lava Tower" and a button for each section, after the Yard's row.

- [ ] **Step 1: Write t76's failing steps**
  - "the screen": the five lines' texts at a set `G.climb`; the difference gone after 5 s; nothing of it outside the tower; score and boss bar hidden in it.
  - "no abilities": for every class, `tool`, `special` and both held for 2 s change no state, focus, tool count or world list; light, heavy, guard, dodge, heal and lock on work. Back in the Yard both work.
  - "only what is near": on the foot, a gun in section 4 makes no shot or sound; at landing 4 it fires its next at its time, one.
  - "signs": none from 36 m above or below.
  - "a pause": no sound is made in 60 paused frames.
  - "the dev row": a button starts a practice at its landing.
  - Shots: `t76-foot`, `t76-lava-near` (under 4 m), `t76-lava-far`, `t76-down` (looking down from landing 2).
- [ ] **Step 2: Run it.** Expected: FAIL, no `#climb`.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run t76, t13, t14, t15, t19, t17, t18, t35, t9, t11, t26, t26-build, t72, and t76 on every device (`node frontend/tests/touch-all.mjs`).** Expected: all pass. Read every shot: the lava must be told from the floor of a section at a glance, and no line of the HUD cut or under a button.
- [ ] **Step 5: Commit** `feat: the tower's lava, clock and sounds`.

### Task 4: The ledger of climbs

Reads also `score.md` ("The ledger"), `touch.md`, `controller.md`, `zones.md`.

**Files:** modify `03i_course.js`, `06_game.js` (`lecternAt`, the Interact branch, `ledgerOpen`), `07o_tower.js`, `08i_climbs.js`, `08_hud.js`, `08c_touch.js`, `08d_pad.js`, `09_main.js`, `index.tpl.html`; create `frontend/tests/t77.mjs`.

**Interfaces, produced:**
- `w.lectern` in the test world: `{ x: 2, z: 8.5, yaw, book: "climbs" }`, a block of its own, last in the list. `lecternAt()` works in any world with a lectern. With `book` it opens `G.state = "climbs"`, `#scr-climbs`, prompt "Read the climbs".
- `climbsRender(fresh)`, `climbsPick(i)`, `climbsClose(lock)`, with `ledgerGuard`'s rules for the first press and a held finger.
- A row: date, class or classes, time, "Finished", "Section 4" or "Open, section 4", "Best" on the best of its layout, and "of 6 sections" when its layout is not today's. The picked climb: a line for each section with its name, time, times sent back and best time. A section not reached has a dash.
- Stored text reaches the page only through `textContent`, and each number is checked before it is shown.

- [ ] **Step 1: Write t77's failing steps**
  - "opens": Interact at the lectern, a tap on the prompt and a pad's button; the hall's lectern still opens the run ledger.
  - "rows" and "one climb": from a made store of finished, unfinished, open, best, two-class and old-layout climbs, the exact texts in order.
  - "empty": "No climbs yet."
  - "a broken store": a climb with missing and wrong-typed fields, and a name of `<img>`: shown without it, no error, no element made.
  - "the press": as t34's for the ledger. "Back": button, Esc, pad B, touch Back.
  - Shots: `t77-list`, `t77-narrow` on the smallest phone.
- [ ] **Step 2: Run it.** Expected: FAIL, the prompt is empty at the lectern.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run t77, t34, t60, t73, t13, t16, t18, and t77 on every device.** Expected: all pass. Read the shots.
- [ ] **Step 5: Commit** `feat: the ledger of climbs`.

### Task 5: Sections 2 and 3, the corridor and the bobbing platforms

Reads also the spec's "The six sections".

**Files:** modify `03k_tower.js`, `frontend/tests/lib/course.mjs`; create `frontend/tests/t78.mjs`.

**Section 2, `corridor`:** one stretch of `YARD_RUSH`'s walls, bumps and hideouts with its slot and gate, a landing, ledges up 4.5 m, a stretch of its blades and arrows, ledges up 4.5 m. The stretches are level, as a stream cannot climb. The ledges' walls are 1.6 to 2.4 m.
**Section 3, `bob`:** five platforms 5 m long, `amp` 2.5 and `per` 6 as the Yard's, each opposite to the next, the middle of each higher than the last so that they gain 9 m with the first and last steps. Gaps are such that the slowest class crosses from high to low with 0.5 m to spare, measured.

If one does not fit in 60 m it has fewer parts, never smaller ones; say so in the notes.

- [ ] **Step 1: Write t78's failing steps**, each run over every section there is:
  - "every class": all nine, keys alone, foes away: never sent back, margin to the lava 5 s or more at `v`. Print each time.
  - "a landing is safe": stood at the middle and at each corner of every landing for 30 s of play: no hit, push, shove or shot.
  - "no way across": t73's question asked of every block: nothing of section `i + 1` or later, or of the core's top, is in reach from section `i` but by its landing.
  - "each can be lost": one who stands still anywhere off the landing is sent back in the end.
  - "seen first": from where each obstacle can first hit, it or its warning has been on screen for 0.4 s or more. The obstacle is in the view and no block is between.
- [ ] **Step 2: Run it.** Expected: section 1 passes, `corridor` is not found.
- [ ] **Step 3: Implement both.** The driver's `"dash"` and `laneZ` work along +x alone: make them follow the section's lane.
- [ ] **Step 4: Run t78, t74, t75, t73.** Expected: all pass. Shots `t78-corridor` and `t78-bob`, from the pad and from inside: read them.
- [ ] **Step 5: Commit** `feat: the tower's corridor and bobbing platforms`.

### Task 6: Sections 4 and 5, ropes and wall runs, and the bridge

**Files:** modify `03k_tower.js`, `frontend/tests/lib/course.mjs`, `t78.mjs`.

**Section 4, `ropes`:** a pad up 3.5 m, a row of three ropes 6 m apart, two runnable walls 5 m apart face to face over a pit, a pad up the rest to the landing. Sizes as courses 9 to 11. Each runnable face is one block, and no two touch.
**Section 5, `bridge`:** five planks as `YARD_SWAY`, each 0.3 m or more over the last, its gusts and cannons with their posts and butts; a block to rest on; three more planks with gusts alone; ledges to the landing. A gust and a ball never push the same way within 1 s.

- [ ] **Step 1: Add to t78**: "the bridge's times" (t73's check of gusts and balls, for this bridge) and "the runs" (every wall run's landing 2 m or more in, every class).
- [ ] **Step 2: Run it.** Expected: FAIL, `ropes` is not found.
- [ ] **Step 3: Implement both.** `"sway"` follows the lane as `"dash"` does.
- [ ] **Step 4: Run t78, t74, t73.** Expected: all pass. Shots of both: read them. A cannon's balls must meet their butt or the core, never another section.
- [ ] **Step 5: Commit** `feat: the tower's ropes and bridge`.

### Task 7: Section 6, the door maze and the spitter

Reads also `enemies.md`, `d-enemies.md`.

**Files:** modify `03k_tower.js`, `t78.mjs`.

**Section 6, `maze`:** a maze of `YARD_MAZE`'s rooms with a map of its own, so that nobody knows it from the Yard, two husks behind doors off the way, then ledges up 9 m with a spitter on a ledge beside them. Walls stand on whole metres of the map. The floor is at least a door's height thick. Every wrong turn leads back.

- [ ] **Step 1: Add to t78**
  - "the maze": every room but the husks' is reached through real doors; from every room the way out is reached without a husk's door; the way opens no husk's door.
  - "its foes": asleep until their door opens; the spitter fires at a player on the ledges and can be reached and killed with a light attack by the Tanker; none follows onto a landing; made anew when sent back, doors shut; gone once the lava is over them; no score.
  - "a death": to a husk: the death screen, `respawn`, landing 5, one send-back.
- [ ] **Step 2: Run it.** Expected: FAIL, `maze` is not found.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run t78, t74, t73, t64, t10, t24.** Expected: all pass. Shots from the pad, in a fork, and on the ledges under the spitter: read them.
- [ ] **Step 5: Commit** `feat: the tower's door maze`.

### Task 8: The whole, and the notes

- [ ] **Step 1: The lava's speeds.** From t78's times, `v = (8 + 9) / (k * the slowest class's time)`, `k` from 2 in section 1 evenly to 1.6 in section 6, then raised where needed so that each is faster than the one before. Round to 0.01. A t78 step holds both rules. Any class with under 5 s of margin at any moment is a section to change, not a rule to bend.
- [ ] **Step 2: A whole climb** in t78: the Tanker and the Ranger from the foot to the top by `drive`, section after section, without `enterTower` between: `done`, the time the sum of its sections, the record in the ledger, no send-back.
- [ ] **Step 3: The budget.** A step of the game 0.15 ms or less on average in every section on this Mac, 120 draw calls or fewer from every landing and from mid-section looking up, along and down. Print them. Over it: draw or ask less of what is far, never take an obstacle out.
- [ ] **Step 4: Notes.** `height.md` "The Lava Tower"; `CLAUDE.md` (table row with the new files and t74 to t78, the height files, where the project stands); `README.md`'s test table; `zones.md`, `score.md`, `touch.md`, `dev-menu.md` where they list states, stores, boxes or rows; `status.md`: this branch's record, the owner's verdict on the Yard and the moves ("tested and it feels good", 2026-12-15), what nobody has measured (a phone's frame rate, the sounds), and next: sections 7 to 18.
- [ ] **Step 5: Run everything the table lists for what changed:** t54, t56 to t78 with `JUMP=1`, t55 on every device, t6, t9 to t20, t22, t24, t26, t26-build, t30, t33 to t36, t43, t50. Compare any failure with `main` before calling it old (t42's "figures grow on screen only" is).
- [ ] **Step 6: Commit** `docs: the Lava Tower in the notes`.
