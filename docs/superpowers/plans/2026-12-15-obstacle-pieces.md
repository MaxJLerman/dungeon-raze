# The obstacle pieces, first five (and the Obstacle Yard): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** streams, falling stones, doors, blades, guns and wind as parts any world of blocks can place, and an Obstacle Yard with the five courses the owner asked for.

**Architecture:** what can be stood on is a block: `mv` gains a `kind` (`stream`, `fall`, `door`), its place worked out from the world's clock in `03h_blocks.js`. What only hits or pushes is a hazard: an entry in `w.hazards`, stepped by its kind's entry in `HAZARDS` (`06n_pieces.js`) and drawn by `07n_pieces.js`. The Yard (`03j_yard.js`) is a second world made with the test world's own course builder and run by `06j_course.js`'s rules.

**Tech Stack:** the game's own concatenated JS (`frontend/src/*.js`, one function scope, no imports); page-script tests run by `frontend/test.mjs` in headless Chromium.

**Spec:** `docs/superpowers/specs/2026-12-15-obstacle-pieces-design.md`. This plan is its first pull request. The five extras (wall with a hole, collapse, blink, wrecking balls, crushers) get their own plan after the owner has played these.

## Global Constraints

- Every task reads `docs/notes/height.md` and `docs/notes/world.md` first, and any more it names.
- A world with no `mv.kind`, no door and no hazard plays exactly as today: t22's hashes, t57's `GOLD`, and `JSON.stringify(genCourse())`'s blocks, ropes, courses and labels do not change.
- A place comes from the clock `w.blockT` and is never added up. The same at 30, 60 and 120 steps a second.
- Heights are compared only with the band helpers (`sameLevel`, `bandMeets`, `blockMeets`, ...). `06n_pieces.js` joins the files that may ask height, in `CLAUDE.md` and `height.md`.
- All damage goes through `hurtPlayer`. Every hazard here has `dmg` 0.
- `03j` and `06n` are in the co-op host copy: no DOM, no name from `05` or from `07` on. Nothing in `03h` or `06n` may name the Yard or a course.
- Hazards do nothing to enemies. A world with hazards always has blocks, as `blocksStep` runs their clock.
- Declare each name once across `frontend/src/`. Names tests need go on `DF` in `frontend/src/09_main.js`.
- Build and run: `node frontend/build.mjs && JUMP=1 SCRIPT=$PWD/frontend/tests/tNN.mjs node frontend/test.mjs smoke`.
- Branch `feat/obstacle-pieces`. No `Co-Authored-By` or `Claude-Session` trailers. Each task's notes go in its own commit, in a new section of `height.md`, "Obstacle pieces".
- The pre-commit hook needs gh's active account to be MaxJLerman. An implementer who meets its refusal reports it and does not switch accounts.
- Numbers, all first guesses:

| Table | Value |
| --- | --- |
| `STREAM` (`03h`) | `sink: 1.5` (m of the way over which it comes up, and goes down) |
| `STONE` is taken by `03b`; use `FALLER` (`03h`) | `shake: 0.5`, `gone: 4` (s from its fall to its return), `up: 0.6` (s to rise), `depth: 5` (m) |
| `DOOR` (`03h`) | `near: 3` (m), `t: 0.5` (s), `rattle: 1` (m) |
| `HAZARD` is taken by `06` (a colour); use `DANGER` (`06n`) | `again: 0.8` (s before the same one hits again), `hear: 20` (m) |
| `BLADE` (`06n`) | `kb: 9`, `near: 4` (m from the player at which it is heard, once each time it comes) |
| `GUN` (`06n`) | `arrow: { v: 18, kb: 6, warn: 0.4, r: 0.5 }`, `ball: { v: 9, kb: 12, warn: 0.8, r: 0.9 }`, `life: 4` (s a shot flies that meets nothing) |
| `WIND` (`06n`) | `v: 2.5` (m/s), `every: 5`, `warn: 1`, `blow: 1.5`, `ramp: 0.3` (s), `ground: 0.5`, `puff: 0.15` (s between the puffs its sound is made of) |

## Review Focus

1. **Shoved into a corner, a pit or a wall by a stream.** The player is moved out of the way, or starts over. Never left inside a block or pushed through one (Task 1, "shoved").
2. **Standing on, or hanging from, a stone as it goes, and under it as it returns.** They can jump off until it is gone, and a returning stone carries or passes them, never traps them (Task 2, "on a stone").
3. **Death, starting over or leaving mid-danger.** Stones are up, doors shut, shots gone, gusts at their start (Tasks 2 to 4, "starts over").
4. **Hit while hanging, on a wall run, on a rope, dodging, guarding or in god mode.** Each ends as any attack's hit does. God mode takes no push (Task 3, "every state").
5. **Pausing in front of a wall or in a gust.** Nothing moves, and no sound goes on (Tasks 1 and 4, "pause").

## Files

| File | Holds |
| --- | --- |
| `frontend/src/03h_blocks.js` | `mv.kind`, `mvAt`, `doorShut`, `FALLER`, `DOOR`, `STREAM`; `hazards` in `blockWorld` |
| `frontend/src/03i_course.js` | `courseKit`, taken out of `genCourse`; the doorway to the Yard |
| `frontend/src/03j_yard.js` (new) | `genYard` |
| `frontend/src/06n_pieces.js` (new) | `blocksWake`, `HAZARDS`, blades, guns, wind |
| `frontend/src/06j_course.js` | `enterCourse` for either world, doorways, the squeeze for streams |
| `frontend/src/07l_blocks.js` | movers drawn from their base place |
| `frontend/src/07n_pieces.js` (new) | hazards, shaking stones, doorways and lava pools drawn |
| `frontend/tests/t70.mjs` to `t73.mjs` (new) | streams; stones and doors; hazards; the Yard |

---

### Task 1: Streams

Notes: `rendering.md` ("Blocks").

**Files:**
- Modify: `frontend/src/03h_blocks.js`, `frontend/src/06j_course.js` (`courseSqueezed`), `frontend/src/07l_blocks.js`, `frontend/src/09_main.js`, `docs/notes/height.md`
- Create: `frontend/tests/t70.mjs`

**Interfaces:**
- Produces:
  - `makeBlocks`' `mv` may be `{ kind: "stream", ax: "x" | "z", len, v, v1 = v, ph = 0, sink = STREAM.sink }`. `len` is signed metres from the place given. `v1` is its speed where it starts, `v` where it ends, both positive. `b.mv` also keeps `deep`, the block's height and 0.05 m more, so that a sunk top is never level with the floor. A door goes down as far.
  - Every moving block keeps `b.base = { x0, y0, z0 }`, its place as given. `b.mv.lo` and `hi` stay for the sway.
  - `mvAt(mv, t) -> { d, dy, v, vy, turn }`: metres along `ax`, metres down (0 or less), the speed of each, and how many whole ways it has made. It also serves hazards.
  - `blockSpeed(w, b, ax, t)` answers for a stream along `ax` and along `"y"`.

With `L = |len|`, `k = (v1 - v) / L` and `T = k ? ln(v1 / v) / k : L / v`:
`q = t / T + ph`, `turn = floor(q)`, `age = T * (q - turn)`, `s = k ? v1 / k * (1 - exp(-k * age)) : v * age`, speed `v1 * exp(-k * age)`. `dy = -deep * (1 - s / sink)` while `s < sink`, `-deep * (1 - (L - s) / sink)` while `L - s < sink`, else 0.

- [ ] **Step 1: Write the failing test** `t70.mjs`:
  - "place": for `len: -24, v: 4, v1: 7` at 30, 60 and 120 steps, `b.x0` after 3 s agrees within 1e-9 and equals `base.x0 + mvAt(b.mv, 3).d`. `blockSpeed` matches a numeric slope within 0.01, along `x` and `y`.
  - "turn": in the step where `turn` changes, `b.dx`, `b.dy` and `b.dz` are 0, and `b.y1` is at or under its floor just before and just after.
  - "shoved": a 4.5 m wall filling a 5 m corridor takes a still player to the near end. Every step `DF.roomAt` holds after the player's move, and they end on their feet on the landing, with the block gone under. The same running at it. At 30, 60 and 120.
  - "squeezed": in the test world's rules, the same wall with a block 1 m behind the player starts them over.
  - "ridden": standing on a 0.8 m bump carries the player and sets them down on the floor at its end, never under it.
  - "alcove": a player in an alcove 2 m wide and 1.4 m deep is not touched as the wall passes.
  - "pit": one in a pit 2 m deep is not touched, and can climb out after.
  - "pause": with `DF.show("pause")` nothing moves over 1 s of frames.
  - "sway as it was": the ferry, the lift and the two side-to-side platforms of `genCourse()` are at the same `x0, y0, z0` at `t` = 0, 1.3 and 7.7 as the old formula gives, exactly.
  - Screenshots: `t70-wall.png` (coming, from 8 m), `t70-sink.png` (half down).
- [ ] **Step 2: Run t70.** Expected: FAIL on "place".
- [ ] **Step 3: Implement** `mvAt` and the stream in `03h`. The sway keeps its own formula, unchanged.
- [ ] **Step 4:** Make `courseSqueezed` and `blockDraws`/`drawBlocks` read `b.base` and the block's `d` values, not `mv.lo`. A stream is judged along `mv.ax`.
- [ ] **Step 5: Run** t70, t56, t57, t58, t60, t61, t68. Expected: all pass. Look at both screenshots.
- [ ] **Step 6: Notes and commit** "feat: blocks that stream one way".

### Task 2: Falling stones and doors

Notes: `enemies.md`, `rendering.md`.

**Files:**
- Create: `frontend/src/06n_pieces.js`, `frontend/src/07n_pieces.js`, `frontend/tests/t71.mjs`
- Modify: `frontend/src/03h_blocks.js`, `frontend/src/06_game.js` (`update`, `makeEnemy`, `alertE`), `frontend/src/07_render.js`, `frontend/src/04_audio.js`, `frontend/src/09_main.js`, `docs/notes/height.md`, `docs/notes/enemies.md`

**Interfaces:**
- Consumes: `b.base` (Task 1).
- Produces:
  - `mv: { kind: "fall" }` and `mv: { kind: "door" }`. Each such block has `b.began`, the clock when it was set off, or `null`. `blocksReset` sets it `null`.
  - `more.door`: `"real"` (the block also has `mv.kind` `"door"`) or `"fake"` (a still block). `b.door` is that or `null`. Both are drawn the same.
  - `doorShut(b) -> bool`: a fake, or a real one not set off.
  - `blocksWake(w, p)`: in `update`, just before `blocksStep`. Sets off a fall block the player stands on (`p.on`) or hangs from (`p.hang.b`), and a door whose footprint is within `DOOR.near` and whose heights meet the body's. Opening a door calls `levelsStale(w)`.
  - `levelMake` counts a shut door as a still wall.
  - A spawn may have `door`, an index in `w.blocks`. `makeEnemy` keeps the block as `e.door`. `alertE` returns at once while `e.door && doorShut(e.door)`.
  - `SFX.crack()`, `SFX.door()`, `SFX.rattle()`.

A fall block, `u` seconds after `began`: still until `shake`, then down `min(depth, gravity() * (u - shake)² / 2)`, then from `shake + gone` up evenly over `up`, then `began = null`.

- [ ] **Step 1: Write the failing test** `t71.mjs`:
  - "stone's clock": stood on, its top is level until 0.5 s, gone by 1.5 s, and back level at 5.1 s (each within a step), at 30, 60 and 120.
  - "on a stone": a Jump at 0.4 s and one at 0.7 s both leave it with `p.vy > 0`. With no Jump the player falls below and is never inside a block. Hanging from its edge sets it off and goes down with it.
  - "walked past": a player beside it, or jumping over it, does not set it off.
  - "door": opens at 3 m and not at 3.2 m, is under the floor 0.5 s later, and stays open after the player leaves. A player 4 m above it does not open it.
  - "fake": never opens, and rattles once for each approach.
  - "behind a door": a husk posted with `door` 4 m behind one stays `aware === false` while the player sprints, lands and fights another husk beside the door, and wakes once it opens. Its route goes round a shut door, and through it once open.
  - "starts over": after `DF.blocksReset(w)`, stones are up and doors shut, and the level's field is made again.
  - Screenshots: `t71-stones.png` (one shaking beside one still), `t71-doors.png` (a real and a fake, which must look the same).
- [ ] **Step 2: Run t71.** Expected: FAIL on "stone's clock".
- [ ] **Step 3: Implement** the two kinds in `03h`, `blocksWake` in `06n`, and the two enemy hooks.
- [ ] **Step 4: Draw and sound them.** The shake and the glow are for drawing alone: the block itself does not move. A door has a frame and a handle.
- [ ] **Step 5: Run** t71, t70, t56, t60, t64, t10, t12. Expected: all pass. Look at the screenshots.
- [ ] **Step 6: Notes and commit** "feat: falling stones and doors".

### Task 3: The hazard list and blades

Notes: `player.md`, `sewer.md` and `grove.md` (each world's shape), `rendering.md`.

**Files:**
- Modify: `frontend/src/06n_pieces.js`, `frontend/src/07n_pieces.js`, `frontend/src/02_gl.js` (`drawMesh`), `frontend/src/03_world.js`, `frontend/src/03b_hub.js`, `frontend/src/03c_sewer.js`, `frontend/src/03f_grove.js`, `frontend/src/03h_blocks.js`, `frontend/src/06_game.js` (`update`), `frontend/src/04_audio.js`, `frontend/src/09_main.js`, `docs/notes/height.md`, `docs/notes/world.md`
- Create: `frontend/tests/t72.mjs`

**Interfaces:**
- Consumes: `mvAt` (Task 1).
- Produces:
  - Every world has `hazards`, `[]` in every generator but `blockWorld({ hazards })`.
  - `HAZARDS[kind] = { reset(h), step(h, w, p, dt) }`.
  - `hazardsStep(dt)`: in `update`, just before `projUpdate`, with a fast path for none. `hazardsReset(w)`: called by `blocksReset`.
  - `hazardHit(h, p, px, pz) -> string`: `hurtPlayer(h.dmg || 0, null, { px, pz, kb: h.kb })`, and starts `h.cd = DANGER.again` unless the answer is `"none"` and no dodge was safe (a blade dodged is used up, or it hits before it has gone by). Does nothing while `h.cd > 0`.
  - `{ kind: "blade", x, y, z, r, wide, axle: "x" | "z", mv, dmg, kb }`: a cylinder of radius `r` round a level axle `wide` long, at its middle, moved by `mv` (a sway or a stream, `deep` being `2 * r`). `h.at` is its middle now.
  - `R.drawMesh(m, x, y, z, spin)`: `spin`, optional, `{ ax: "x" | "z", a }`, turns it about its own middle.
  - `SFX.blade()`.

A blade meets the body when its span along the axle comes within `p.r` of the player and its circle meets the rectangle `p.r` each way and `p.y` to `p.y + JUMP.body`. It is asked along the way the two moved against each other in the step, in parts of 0.25 m at most, and not across a turn. The push is away from behind the blade, so along its travel.

- [ ] **Step 1: Write the failing test** `t72.mjs`:
  - "shapes": the cave, the sewer, the Grove, the hall and `blockWorld({})` all have `hazards` as an empty array.
  - "blade hits": a blade of `r` 0.7 half in the floor, streaming at 5 m/s, hits a standing player at 30, 60 and 120. `p.hp` is unchanged, `p.state` is `"hit"`, and the knock points along its travel.
  - "blade misses": a jump as it comes clears it. A player 0.05 m outside its span is not touched.
  - "once": a still blade touching the player hits no more than once in 0.8 s.
  - "every state": hanging, on a wall and on a rope are thrown off into `"air"`. A dodge passes through and is a perfect dodge. A guard from the front gives `"block"` or `"parry"`. A player dead or in god mode is not moved.
  - "roller": three rollers of `r` 0.7, 3 m apart, at 4 m/s: a sprint jump by the assassin, the Ranger and the Tanker is hit by one, whatever moment it starts at (every 1/20 s over one gap). A wall run on a wall beside them passes all three for the Tanker.
  - "starts over" and "pause" as in Tasks 1 and 2.
  - Screenshot `t72-blades.png`: a blade and a roller, spinning, clearly dangerous beside a plain block.
- [ ] **Step 2: Run t72.** Expected: FAIL on "shapes".
- [ ] **Step 3: Implement** the list, the seam and the blade. If "roller" shows a jump that clears three, set them further apart and change the spacing in this plan's corridor to match.
- [ ] **Step 4: Run** t72, t71, t22, t31, t6, t26-build. Expected: all pass, hashes unchanged.
- [ ] **Step 5: Notes and commit** "feat: hazards, and blades".

### Task 4: Guns and wind

Notes: `player.md`, `enemies.md` (shots).

**Files:**
- Modify: `frontend/src/06n_pieces.js`, `frontend/src/07n_pieces.js`, `frontend/src/06_game.js` (`playerUpdate`, `projUpdate`), `frontend/src/06i_height.js` (`bodyMove`), `frontend/src/07_render.js` (a cannonball), `frontend/src/04_audio.js`, `docs/notes/height.md`, `frontend/tests/t72.mjs`

**Interfaces:**
- Produces:
  - `{ kind: "gun", shot: "arrow" | "ball", x, y, z, yaw, every, ph, lv, dmg }`. Fires when the clock passes each `(n + ph) * every`, into `G.projs` with `own: "e"`, `src: null`, `lv`, `kb` and `hr`, and `kind` `"arrow"` or `"ball"`. `gunWarn(h, t) -> 0..1`, how far into its flash, for drawing.
  - `projUpdate` uses `pr.hr ?? 0.8` as the flat reach and passes `kb: pr.kb` to `hurtPlayer`. With neither, as today. A shot with `hr` that was dodged goes by for good (`pr.past`), as a blade does, and it hits only from where no block is between it and the player.
  - `{ kind: "wind", x0, x1, y0, y1, z0, z1, dx, dz, v, every, ph }`, `dx, dz` a unit way. `windPush(w, p, t0, t1) -> [x, z]`, the metres pushed between two clocks: the exact integral of a gust that climbs over `ramp`, holds, and falls over `ramp`, within `blow`. Times `WIND.ground` on the ground. `[0, 0]` outside the box, or on a ledge, a wall or a rope. `windWarn(h, t) -> 0..1` for drawing and sound.
  - `playerUpdate` adds the push to the body's move beside the knock. Like the knock, it is never taken into a flight's own speed (`bodyMove`'s `vx, vz`, the speed kept after meeting a block), nor held by `knockHold`.
  - `SFX.arrow()`, `SFX.cannon()`, `SFX.gust()`.

- [ ] **Step 1: Add the failing steps** to `t72.mjs`:
  - "gun's clock": over 10 s with `every: 2, ph: 0.25`, five shots, at the same clocks within a step at 30, 60 and 120.
  - "shots": an arrow and a ball each knock a standing player along their flight with `p.hp` unchanged, the ball further. A block stops both. An arrow at 1 m passes under a jump's top. A parry sends it back.
  - "gust": over one gust a standing player is moved `WIND.ground * v * (blow - ramp)` within 0.02 m at 30, 60 and 120. In the air for the whole gust, `v * (blow - ramp)`.
  - "gust and jump": a jump taken in a gust lands, within 0.02 m, its still-air distance plus the push. `p.topV` is as in still air.
  - "gust holds off": hanging, on a wall and on a rope, the player is not moved. Outside the box, none.
  - "no edge creep": pushed off an edge, the player falls. Pushed at a wall, they end with room.
  - "starts over" and "pause": no shots left, and the gust and the guns at their start.
  - Screenshots: `t72-cannon.png` (flash and ball), `t72-gust.png` (streaks in the warning).
- [ ] **Step 2: Run t72.** Expected: FAIL on "gun's clock".
- [ ] **Step 3: Implement** both kinds and the two hooks.
- [ ] **Step 4: Run** t72, t57, t58, t62, t63, t10, t6, t28. Expected: all pass, `GOLD` unchanged.
- [ ] **Step 5: Notes and commit** "feat: guns and wind".

### Task 5: The Obstacle Yard, with the stones and the bobbing platforms

Notes: `zones.md`, `dev-menu.md`.

**Files:**
- Create: `frontend/src/03j_yard.js`, `frontend/tests/t73.mjs`
- Modify: `frontend/src/03i_course.js`, `frontend/src/06j_course.js`, `frontend/src/07n_pieces.js`, `frontend/src/dev/30_jump.js`, `frontend/src/09_main.js`, `frontend/tests/lib/course.mjs`, `frontend/tests/t60.mjs`, `docs/notes/height.md`, `docs/notes/dev-menu.md`, `docs/notes/zones.md`

**Interfaces:**
- Consumes: Tasks 1 to 4.
- Produces:
  - `courseKit() -> { list, labels, ropes, hazards, courses, add, course }`, taken from inside `genCourse` with no change to what it makes. The builder `c` gains `c.hazard(entry)`, whose `u, v` (and wind's box and way) are turned into the map's, and returns its index.
  - `genYard()`, and `COURSE_WORLDS = { course: genCourse, yard: genYard }`. `enterCourse(id = null, world = "course")`.
  - `w.ways = [{ x, y, z, yaw, to, text }]` on both worlds. Within 1 m of one and on the ground, `courseUpdate` calls `enterCourse(null, to)`. In the test world it is at `(0, 0, -8)`, in the Yard at the middle's end.
  - A course may have `lava: true`: a pool drawn at its `kill` over its `box`.
  - `YARD_LOOK = { half: 76, floor: -12, ceil: 40, kill: -3, mid: 6 }`: a middle platform 12 m wide along z from -40 to 40. The courses run toward +x from `courseLane(6, z, 1, 0)`: `corridor` z -30, `stones` -14, `bridge` 0, `maze` 16, `bob` 32. The -x side stays empty for the extras.
  - The ids and their order are fixed: `corridor`, `stones`, `bridge`, `maze`, `bob`. The names on signs are "1 Rushing corridor", "2 Falling stones", "3 Swaying bridge", "4 Door maze", "5 Bobbing platforms". This task builds `stones` and `bob`.
  - The driver: `drive(cls, id, each, world)`, and a new `how`, `"bob"`: stand at the point before until this platform's top is 4 m or more over the next one's, then a sprint jump from the run-up. It may start a Yard course over 3 times, and returns `resets`.

- [ ] **Step 1: Write the failing test** `t73.mjs`, and one step in t60:
  - t60 "the kit": the blocks, ropes, courses and labels of `genCourse()` hash the same as before this task. Take the hash from the commit before, and leave out the new doorway's label.
  - "the Yard": its shape has every field of `blockWorld`. Every way's point is on its block. No two boxes meet. No pad is in a doorway's reach.
  - "doorways": walking from the spawn through one leads to the Yard's spawn, and the Yard's leads back. Neither sends the player straight back again.
  - "stones": each row has a stone that holds, reachable by a jump from one that holds in the row before (gap at most 2.5 m). Falling ones carry no difference in `b` but `mv` and in looks none. Standing still on one starts the course over.
  - "bob": for every class, a jump from lowest to highest fails. For the Tanker, one from highest to lowest lands 0.5 m or more in, and one from level fails, hands included.
  - "every class": all nine through `stones` and `bob`, `ok` and `resets` 0.
  - "cost": a step of the game in each course, mean and worst, printed.
  - Screenshots: one of each course from its pad, and `t73-doorway.png`.
- [ ] **Step 2: Run t73.** Expected: FAIL, `genYard` undefined.
- [ ] **Step 3: Take out `courseKit`** and run t60 and t61. Expected: pass with no other change.
- [ ] **Step 4: Build** the Yard, the doorways, the pools, the two courses and the dev menu's row. Size `bob` as the spec says: three platforms 5 m long, 2.5 m each way, period 6 s, neighbours opposite, gaps of 7 m. (The target rises about 1.2 m during the flight, so the Tanker drops about 3.8 m and reaches about 7.9 m.)
- [ ] **Step 5: Run** t73, t60, t61, t26, t26-build, t54, t30. Expected: all pass. Look at the screenshots.
- [ ] **Step 6: Notes and commit** "feat: the Obstacle Yard, falling stones and bobbing platforms".

### Task 6: The rushing corridor

**Files:**
- Modify: `frontend/src/03j_yard.js`, `frontend/tests/lib/course.mjs`, `frontend/tests/t73.mjs`, `docs/notes/height.md`

**Interfaces:**
- Produces: the course `corridor`, 5 m wide between walls 5 m high, 9 m along stretch 1 (one who rides the wall gets 5.8 m up). From its start block: stretch 1 (24 m), a landing (3 m), stretch 2 (10 m), a landing (3 m), stretch 3 (14 m), an end block. The last 2.8 m before the first landing are a slot in the floor, in which the walls come up, with a block over it from 6.5 m up: a wall coming up throws whoever stands on it 20 m up. Its floor is 6 m thick, so a sunk wall does not show beneath. The driver's `how` `"dash"`: the point is a hiding place or a landing. Wait at the one before until no full-height wall can reach the way there before the player does, then sprint, jumping bumps.

- [ ] **Step 1: Write the failing steps** in `t73.mjs`:
  - "walls and bumps": a full-height wall leaves no room beside or over it outside a hiding place. Each hiding place holds every class untouched for two whole turns. They are 6 m apart at most. A player who stands still in the middle is carried to the start of the stretch, on their feet.
  - "a way between": for the Tanker, from each hiding place there is a moment in each turn when a sprint reaches the next untouched, with 0.3 s to spare. Untouched is by the bumps too.
  - "blades and arrows": standing still anywhere in the stretch is hit within 6 s. No arrow or blade reaches a landing.
  - "nowhere to hide": for every class no jump passes the rollers, a hop on the spot and a sprint jump both asked, nor does sprinting on, guarding or dodging, and the wall run does.
  - "every class": all nine, `ok`, `resets` at most 3.
  - Screenshots from the pad, from an alcove with a wall passing, and on the wall run.
- [ ] **Step 2: Run t73.** Expected: FAIL, no course `corridor`.
- [ ] **Step 3: Build it.** Stretch 1: one stream, `len: -24, v: 4, v1: 7`, three blocks evenly spaced in `ph`: wall, bump, bump. A turn is 4.5 s. (With two walls a turn, the next one reaches a hiding place 0.74 s after the last left the one before it, and a sprint over 6 m takes 0.83 s.) A wall is 4.5 m high, a bump 0.8 m, both 1 m thick. Alcoves 2 m wide and 1.4 m deep, on sides in turn, and one pit 2 m deep and 3 m long in their place, with the first alcove 0.8 m after it. Stretch 2: blades of `r` 0.7 in three lanes, out of step, and two arrow guns across. Stretch 3: rollers of `r` 0.7 in threes, 2.6 m apart (at 2.7 m and more, hops on the spot pass them), at 4 m/s, the floor out under them from 3 to 11 m (a hit only pushes, so on a whole floor who runs on, guards or dodges passes), and a wall with its face runnable, one block long.
- [ ] **Step 4: Run** t73, t70, t72. Expected: all pass. Look at the screenshots: the camera must show a wall coming while the player is in an alcove. If it does not, report it as a finding and do not change the camera.
- [ ] **Step 5: Notes and commit** "feat: the rushing corridor".

### Task 7: The swaying bridge and the door maze

Notes: `enemies.md`.

**Files:**
- Modify: `frontend/src/03j_yard.js`, `frontend/src/06j_course.js` (`courseFoes` in the Yard), `frontend/tests/lib/course.mjs`, `frontend/tests/t73.mjs`, `docs/notes/height.md`

**Interfaces:**
- Produces: the courses `bridge` and `maze`. The driver's `how` `"sway"`: wait until the next plank is within 1 m across and no gust is blowing, then jump. The driver takes the maze's foes away first, as on `fight`.

- [ ] **Step 1: Write the failing steps** in `t73.mjs`:
  - "bridge": five planks 3 m square, gaps of 1 m, 1.2 m to each side, no two neighbours in step. Every gust and every cannon shot has its warning. A gust alone does not move a player off a plank they stand in the middle of. A cannonball that hits at the middle leaves them on it. No cannonball reaches the start or the end block.
  - "maze, ways": a search over its rooms, through real doors alone, finds the end. Every room can be left without a fall. The way to the end can be walked without entering either enemy's room.
  - "maze, foes": two foes, each `aware === false` until its own door opens, and neither leaves its level.
  - "maze, looks": a real and a fake door are drawn from the same mesh.
  - "every class": all nine through both, `ok`, `resets` at most 3.
  - Screenshots from each pad, and inside the maze.
- [ ] **Step 2: Run t73.** Expected: FAIL, no course `bridge`.
- [ ] **Step 3: Build both.** Bridge: gusts across it, in turn from each side, and one cannon on each side on a post. Maze: 13 m wide and 20 m long, walls 3.2 m high and 0.4 m thick, rooms about 4 m square, two husks.
- [ ] **Step 4: Run** t73, t71, t64, t60. Expected: all pass. Look at the screenshots.
- [ ] **Step 5: Notes and commit** "feat: the swaying bridge and the door maze".

### Task 8: The whole, and the notes

**Files:**
- Modify: `CLAUDE.md`, `README.md` (the test table), `docs/notes/status.md`, `docs/notes/height.md`, `docs/notes/rendering.md`, `docs/notes/world.md`, `frontend/tests/t26-build.mjs`

- [ ] **Step 1:** `CLAUDE.md`: the jump's row gains `03j`, `06n`, `07n` and t70 to t73. The height rule names `06n_pieces.js`. "Where the project stands" gains the Yard in two lines. Testing says "t54 to t73".
- [ ] **Step 2:** `status.md`: what was built, every ruling, and what waits on the owner: play the five courses on keyboard, controller and phone, and say of each whether it is fair, too hard or too easy.
- [ ] **Step 3: Run** t22, t26, t26-build, t31, t9, t11, t35, t6, t10, t12, t20, t21, t24, t28, t33, t36, t54 to t73 with `JUMP=1`, `node frontend/tests/touch-all.mjs` on t55, and t59 with `FIGS=rigged`. Expected: all pass. Report any that does not, with its output.
- [ ] **Step 4: Commit** "docs: the obstacle pieces and the Yard".
