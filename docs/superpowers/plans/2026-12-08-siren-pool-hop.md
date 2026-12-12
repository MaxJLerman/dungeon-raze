# The siren changes pools: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a sewer siren leaps to a close pool of her room and swims under to a far one to reach a player out of her reach, and while idle patrols the pools of her room by swimming.

**Architecture:** everything lives in her hook, `EBEH.siren` (`frontend/src/06b_ebeh.js`): a move routine kept on `e.hop` and run from her `step` hook in a state of her own, `"hop"`, which the shared switch has no case for. Her own foot hook relaxes the water rule only while a move or a stranding lasts, so every motion still goes through `eStep`. Poses go in `poseSiren` (`frontend/src/05b_dbodies.js`) and the surfacing bubbles in `frontend/src/07b_dfx.js`.

**Tech Stack:** the game's own concatenated JS (`frontend/src/*.js`, one scope, no imports); tests are page scripts run by `frontend/test.mjs` in headless Chromium.

**Spec:** `docs/superpowers/specs/2026-12-08-siren-pool-hop-design.md`

## Global Constraints

- Read before editing: `docs/notes/d-enemies.md`, `docs/notes/enemies.md`, `docs/notes/sewer.md`, `docs/notes/world.md` (water), and `docs/notes/rendering.md` for Task 4.
- Every move of an enemy goes through `eStep`; water is read only through `waterAt` and `bodyAt`.
- Behaviour only the siren has is a hook in `EBEH.siren`, not a branch in `enemyUpdate`.
- `frontend/src/06b_ebeh.js` is in the co-op host copy: nothing in it may name anything from `05` or `07` files. `node frontend/tests/t26-build.mjs` checks it.
- Declare each name once across `frontend/src/`. New names the tests need go on `DF` in `frontend/src/09_main.js` (beside `waterFoot`).
- Spawns and the sewer generator do not change (t22's hashes must hold).
- Enemy behaviour randomness uses `Math.random`, as the rest of `06b` does.
- `node frontend/build.mjs` after every source change; tests run on `frontend/dist/`.
- Commits: on branch `feat/siren-pool-hop`, no `Co-Authored-By` or `Claude-Session` trailers. Notes changes go in the same commit as the code they describe.
- All numbers go in `SIREN` (`frontend/src/06_game.js:1548`), with the existing ones kept:
  `hopCD: 4, hopGain: 2, leapGap: 3.2, crouch: 0.4, air: 0.7, leapH: 1.2, sink: 0.6, swim: 4, tell: 1, rise: 0.5, calm: 1, strand: 2.5, crawl: 1, patrol: [10, 20], look: 0.5`.

## Review Focus

1. **The existing siren steps of t24 must still test what they tested.** With a player pinned 8 m up the bank, a working hop would carry her off to another pool mid-step. `SIRENSET`'s `setUp` pins `e.hopCD = 99; e.patrolT = 99` (Task 1), and every old siren step must still pass unchanged otherwise.
2. **Death mid-leap.** Killed in the air she must not hang there: `EBEH.siren.death` puts `e.y = 0` and clears `e.hidden` (Task 2's test).
3. **A wake-up during a patrol swim.** `alertE` sets `aware` but leaves state `"hop"` alone; the swim finishes and she comes up into `"chase"`, never `"alert"` while hidden (Task 3's test).
4. **A crowded line.** A pier, pillar or wall near the line between pools: a target is chosen only when the line is clear for her body (`sirenClear`), so `eStep` is never refused mid-air (Task 1's test).
5. **A hit while hidden.** Nothing may damage, lock or stagger her while she is under (`e.hidden`); a blast at her spot does nothing (Task 1's test).

---

### Task 1: The hunt moves (leap and swim) and their rules

**Files:**
- Modify: `frontend/src/06_game.js:1548` (`SIREN`)
- Modify: `frontend/src/06b_ebeh.js:294-398` (`EBEH.siren` and new helpers after `sirenDrag`)
- Modify: `frontend/src/09_main.js` (DF exports)
- Test: `frontend/tests/t24.mjs` (siren section, after "the player can walk against the song")
- Notes: `docs/notes/d-enemies.md` (the siren paragraph)

**Interfaces:**
- Produces (all in `06b_ebeh.js`, all on `DF`):
  - `sirenFoot(e, x, z) -> bool`: `fieldAt(x, z) >= e.r` while `e.hop` or `e.strand`, else `waterFoot(e, x, z)`. Becomes `EBEH.siren.foot`.
  - `sirenPts(e, id) -> [{x, z}]`: the footing points of body `id` on the world's 0.5 m lattice (`waterAt >= 0.5`, `fieldAt >= e.r`, `bodyAt === id`), scanned within 25 m of `w.bodies[id]`'s `x, z`, cached on `e.pts[id]`.
  - `sirenRoom(e) -> [id]`: the other bodies with `room` equal to her current body's `room` (none when that is -1).
  - `sirenClear(w, ax, az, bx, bz, r) -> bool`: `w.los` and every 0.25 m sample along the line has `fieldAt >= r`.
  - `sirenGap(w, ax, az, bx, bz) -> number`: metres of the line where `waterAt < 0.5`, sampled every 0.1 m.
  - `sirenPick(e, c) -> {to, lx, lz, tx, tz, how} | null`: the hunt choice (algorithm in Step 3).
  - `sirenGo(e, m)`: starts move `m`: `e.hop = { ...m, from: e.body, ph: "go", t: 0 }`, `e.state = "hop"`, `e.token = false`, `e.plan = null`.
  - `sirenTell(e) -> bool`: true while `e.hop.ph === "under"` and the swim has at most `SIREN.tell` s left.
  - Also put the existing `sirenTrig` and `giveUp` on `DF` (the tests use them).
  - On `e`: `hop`, `hopCD`, `hopLook`, `pts`, and the phases `"go" | "crouch" | "air" | "sink" | "under" | "rise"`.

- [ ] **Step 1: Write the failing tests**

Add a set-up `HOPSET` beside `SIRENSET`, for `pool(..., "fighter", "siren")` steps. It uses the room of `big` (the step's body). `B` is the other body of that room with the smallest `DF.sirenGap` between the nearest points of the two bodies (`near`), `F` the one with the largest. A step fails with `why` when the room lacks the body it needs. Make `pool`'s seed a parameter (`seed = 5`). If seed 5 has no room with a gap over `SIREN.leapGap`, the swim steps search seeds 1 to 40 for one and fail with `why: "no far pool"` if none has one. `far(Bd)` finds a dry, open point the player can stand on, with a clear line to `Bd`: more than `DF.sirenTrig(e, A.lunge) + 0.5` from every point of `big`, and at least `SIREN.hopGain + 0.5` nearer to `Bd`'s nearest point than to `big`'s.

Steps (names, then what each must assert):

```js
pool("out of her reach, she leaps to the close pool", HOPSET + `...`)
// player pinned at far(B), e awake in chase at the deep point of big, hopCD 0.
// within 6 s: e.hop.how === "leap" seen, max e.y >= 0.8, e.hidden never true,
// ends with e.state !== "hop", w.bodyAt(e.x, e.z) === B.id, e.body === B.id,
// DF.waterFoot(e, e.x, e.z), Math.hypot(e.hx - e.x, e.hz - e.z) < 1
pool("out of her reach, she swims under to a far pool", HOPSET + `...`)
// player at far(F), sirenGap of the chosen line > SIREN.leapGap.
// within 10 s: how === "swim", e.hidden seen, e.y stays 0,
// DF.sirenTell(e) true for >= SIREN.tell - 0.1 s (count steps) before hidden ends,
// ends in F (bodyAt and e.body), and no "wind" state within SIREN.calm s of surfacing
pool("in her reach she does not move", SIRENSET + `...`)
// setUp(3.5) then e.hopCD = 0: 4 s pinned, e.hop never set, e.body unchanged
pool("she does not move again for SIREN.hopCD", HOPSET + `...`)
// after the leap ends, player pinned at far(big's other side): no new e.hop for SIREN.hopCD - 0.2 s
pool("a line too tight for her body is never chosen", HOPSET + `...`)
// w.addRock across the middle of the leap line (as "rock between her and the player stops
// the lunge" does), then: DF.sirenPick returns null or a move whose line DF.sirenClear passes; w.clearRocks() in finally
pool("under the floor she cannot be hit", HOPSET + `...`)
// during ph "under": DF.hitEnemy(e, 50, 50, { src: "aoe", fx: e.x, fz: e.z }) leaves e.hp and e.state unchanged
```

In `SIRENSET`'s `setUp`, add `e.hopCD = 99; e.patrolT = 99;` after `e.grabCD = 0;`.

- [ ] **Step 2: Run them to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: the six new steps FAIL (`DF.sirenTell` / `DF.sirenPick` undefined, or no hop seen); every old step passes.

- [ ] **Step 3: Implement**

`SIREN` gets the numbers from Global Constraints. `EBEH.siren.foot` becomes `sirenFoot`.

`sirenPick(e, c)`, run from the chase hook at most every `SIREN.look` s (`e.hopLook`):
1. Do nothing unless `!e.grabbing`, `!(e.hopCD > 0)`, `!(e.lost > 0)`, and `EBEH.siren.canAttack(e, c)` holds.
2. `own` is the least distance from the player to `sirenPts(e, e.body)`. Return null if `own <= sirenTrig(e, e.def.atks.lunge)`.
3. For each `id` of `sirenRoom(e)`, find `T`: its point nearest the player but no nearer than `e.r + p.r + 0.4`. Keep the body when `dist(T, p) <= own - SIREN.hopGain`.
4. For each kept body, `L` is her body's point nearest `T`. Drop the body unless `sirenClear(w, L, T, e.r)`.
5. Of what is left, take the one with `T` nearest the player. `how` is `"leap"` when `sirenGap(L, T) <= SIREN.leapGap`, else `"swim"`.

The move, in `step` before the grab code. While `e.hop` is set and `e.state === "hop"`, it returns true each step:
- `go`: turn to face `T`, `eStep` toward `L` at `e.def.speed`. Within 0.3 m it goes to `crouch` or `sink`. After 4 s it abandons the move (`sirenEnd`).
- `crouch` (`SIREN.crouch`), then `air` (`SIREN.air`). In the air, `e.y = 4 * SIREN.leapH * k * (1 - k)` and each step `eStep` toward `T` at `remaining / max(dt, timeLeft) / wadeMul(w.waterAt(e.x, e.z), wadeOf(e.def))`. When the air time ends, `e.y = 0` and she lands.
- `sink` (`SIREN.sink`, still shown and hittable), then `under`: `e.hidden = true`, and `eStep` toward `T` at `SIREN.swim` divided by the same wade factor. `e.hop.left` is the seconds left at that speed. At `T`, `rise` (`SIREN.rise`, shown again).
- `sirenEnd(e)` on landing, at the end of `rise`, or on abandoning: set `e.body` to the body she is in when a footing check of it passes (else keep `from`), and `e.okx, e.okz, e.hx, e.hz = e.x, e.z`. Also `e.hyaw = e.yaw`, `e.goal = null`, `e.hop = null`, `e.hidden = false`, `e.y = 0`, `e.hopCD = SIREN.hopCD`, `e.state = e.aware ? "chase" : "idle"`, and after a swim `e.cd = Math.max(e.cd, SIREN.calm)`.
- If `e.hop` is set but `e.state` is no longer `"hop"` (a flinch or a stagger in a phase other than `air`): `sirenEnd` without changing the state it was put in. Task 2 handles `air`.

`step` counts `e.hopCD` down. The chase hook calls `sirenPick` first and, on a move, `sirenGo` and returns true.

- [ ] **Step 4: Run the tests to see them pass**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: every step passes, the old siren steps included.

- [ ] **Step 5: Update the notes and commit**

Add to the siren paragraph of `d-enemies.md`: the trigger, leap or swim, `sirenClear`, the `"hop"` state, `sirenFoot`, the post moving on arrival, and `HOPSET`. Do the same in its t24 test list.

```bash
git add frontend/src/06_game.js frontend/src/06b_ebeh.js frontend/src/09_main.js frontend/tests/t24.mjs docs/notes/d-enemies.md
git commit -m "feat: the siren leaps or swims to a pool nearer the player"
```

### Task 2: Stranded by a hit in the air, and death in the air

**Files:**
- Modify: `frontend/src/06b_ebeh.js` (`EBEH.siren.step`, new `EBEH.siren.death`)
- Test: `frontend/tests/t24.mjs`
- Notes: `docs/notes/d-enemies.md`

**Interfaces:**
- Consumes: Task 1's `e.hop`, `sirenEnd`, `sirenPts`, `sirenFoot`.
- Produces: `e.strand` (true from the knock-down until she is back in water), and the phase `"crawl"`.

- [ ] **Step 1: Write the failing tests**

```js
pool("a heavy hit in the air strands her on the floor, open, then she crawls back", HOPSET + `...`)
// start the leap as in Task 1; at the first step with e.hop.ph === "air" and e.y > 0.3:
// DF.hitEnemy(e, 1, 999, { heavy: true }). Next step: e.y === 0, e.strand, e.state === "stagger",
// e.dur === SIREN.strand, w.waterAt(e.x, e.z) < 0.5. Within SIREN.strand + 6 s: e.strand false,
// w.waterAt(e.x, e.z) >= 0.5, e.body is big.id or B.id, DF.waterFoot(e, e.x, e.z)
pool("a stranded siren can be executed", HOPSET + `...`)
// stranded as above, the player stood 1.5 m from her facing her: DF.nearestStaggered() === e
pool("killed in the air she falls to the floor", HOPSET + `...`)
// in "air", DF.hitEnemy(e, 9999, 0, {}); after 0.1 s: e.dead, e.y === 0, !e.hidden
```

- [ ] **Step 2: Run them to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: the three new steps FAIL.

- [ ] **Step 3: Implement**

In `step`, if `e.hop` is set, its phase is `air`, and `e.state` is `"hit"` or `"stagger"`: set `e.y = 0` and `e.strand = true`, call `stagger(e)`, set `e.dur = SIREN.strand`, and set `e.hop.ph = "crawl"`. While `e.strand` is set and the state is no longer `"stagger"`, the hook makes `e.state = "hop"` and crawls. It runs `eStep` at `SIREN.crawl` toward the nearest point of `sirenPts` of `hop.from` or `hop.to`. Within 0.3 m it clears `e.strand` and calls `sirenEnd`. A flinch while crawling interrupts the crawl, and the crawl resumes after the flinch. `death(e)`: `e.y = 0; e.hidden = false; e.strand = false`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: every step passes.

- [ ] **Step 5: Update the notes and commit**

```bash
git add frontend/src/06b_ebeh.js frontend/tests/t24.mjs docs/notes/d-enemies.md
git commit -m "feat: a siren knocked out of her leap is stranded and crawls back"
```

### Task 3: The patrol

**Files:**
- Modify: `frontend/src/06b_ebeh.js` (`EBEH.siren.step`, new `sirenPatrol(e, c)`)
- Test: `frontend/tests/t24.mjs`
- Notes: `docs/notes/d-enemies.md`

**Interfaces:**
- Consumes: Task 1's `sirenRoom`, `sirenPts`, `sirenClear`, `sirenGo`, `sirenEnd`.
- Produces: `e.patrolT` (seconds to the next patrol swim), and `sirenPatrol(e, c) -> move | null` on `DF`.

- [ ] **Step 1: Write the failing tests**

```js
pool("idle, she patrols by swimming to another pool of her room", HOPSET + `...`)
// e idle, unaware; player on dry floor within 75 m with no line to her (behind a wall) so sight cannot wake her;
// e.patrolT = 0.1. Within 10 s: a move with how === "swim" seen and never "leap", ends with e.body !== big.id,
// that body's room === big's room, e.state === "idle", Math.hypot(e.hx - e.x, e.hz - e.z) < 1,
// and the point she surfaced at has waterAt >= 0.5 at 1 m in 8 directions
pool("the patrol waits SIREN.patrol between swims", HOPSET + `...`)
// after one patrol ends, e.patrolT is within [SIREN.patrol[0], SIREN.patrol[1]]
pool("a wake-up mid-swim finishes the swim and comes up hunting", HOPSET + `...`)
// in ph "under": DF.alertE(e, true). Never e.state === "alert" while e.hidden; after the swim e.state === "chase"
pool("when a hunt ends she stays in the pool she is in", HOPSET + `...`)
// after a hunt leap to B: DF.giveUp(e), sim 4 s with the player far: e.body === B.id, e.state === "idle"
pool("one pool alone: no patrol", HOPSET + `...`)
// a room's bodies stubbed down to one (sirenRoom returns []), patrolT 0.1, 3 s: e.hop never set
```

- [ ] **Step 2: Run them to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: the five new steps FAIL.

- [ ] **Step 3: Implement**

In `step`, when `e.state === "idle"` and there is no `e.hop`: if `e.patrolT === undefined`, draw it from `SIREN.patrol`. Count it down. At 0, call `sirenPatrol`. It takes a random body of `sirenRoom(e)` that has a deep point (`waterAt >= 0.5` 1 m away in 8 directions, among `sirenPts`) with `sirenClear` from `L`, her own nearest point. `T` is that body's deep point nearest the body's `x, z`. It returns `{ how: "swim", ... }`. Start it with `sirenGo`, and draw `patrolT` again in `sirenEnd` (after every move).

- [ ] **Step 4: Run the tests to see them pass**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: every step passes.

- [ ] **Step 5: Update the notes and commit**

```bash
git add frontend/src/06b_ebeh.js frontend/src/09_main.js frontend/tests/t24.mjs docs/notes/d-enemies.md
git commit -m "feat: an idle siren patrols the pools of her room"
```

### Task 4: How it looks: poses and the surfacing bubbles

**Files:**
- Modify: `frontend/src/05b_dbodies.js` (`poseSiren`, cases for `"hop"` by `e.hop.ph`, and the stranded stagger)
- Modify: `frontend/src/07b_dfx.js` (new `drawSirenTell()` after `drawSongs`)
- Modify: `frontend/src/07_render.js:1345` (call it after `drawSongs()`)
- Test: `frontend/tests/t24.mjs` (three screenshot steps)
- Notes: `docs/notes/d-enemies.md`, `docs/notes/rendering.md` if it lists the effects

**Interfaces:**
- Consumes: `e.hop` (`ph`, `t`, `tx`, `tz`, `how`), `e.y`, `e.strand`, `sirenTell(e)`, `SIREN`.

- [ ] **Step 1: Write the screenshot steps**

Add three steps, each `{ ...pool(...), wait: 400, shot: "t24-siren-<name>" }`, with the camera set by `SHOT()`:
- `t24-siren-leap`: the leap held at `air`, `k ≈ 0.5`.
- `t24-siren-strand`: stranded, 0.5 s into the stagger.
- `t24-siren-surface`: 0.5 s into the tell, where she will come up.

Each asserts only that its phase was reached.

- [ ] **Step 2: Implement**

`poseSiren`:
- `go`: as now.
- `crouch`: sinking low with her arms drawn back.
- `air`: body level, arms forward, the tail trailing straight behind (no climb to the surface).
- `sink`: the `dead` case's sinking, without the fall back.
- `rise`: the `wind` case's rising.
- Stranded (`e.strand`): her hips on the floor, not under it. The tail lies on the floor (`centre` the floor's height, not `WL`), and she flops.

`drawSirenTell()`: for each siren with `sirenTell(e)`, bubbles boil and a ring widens at `hop.tx, hop.tz` on the water, quickening toward the rise. Model it on the rising branch of `drawWakes`. Don't gate it on `e.vis` (she is hidden).

- [ ] **Step 3: Look at the screenshots**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
Expected: every step passes. Open `frontend/shots/t24-siren-leap.png`, `frontend/shots/t24-siren-strand.png` and `frontend/shots/t24-siren-surface.png`:
- The leap shows her clear above the dry floor.
- The stranded siren lies on the floor, not sunk into it.
- The bubbles sit on the water where she will rise.
Fix and repeat until all three look right.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/05b_dbodies.js frontend/src/07b_dfx.js frontend/src/07_render.js frontend/tests/t24.mjs docs/notes/d-enemies.md docs/notes/rendering.md
git commit -m "feat: the siren's leap, strand and surfacing are drawn"
```

### Task 5: The whole set of checks

**Files:**
- Modify: `TODO` (line 55, `[]` to `[x]`)
- Modify: `docs/notes/status.md` (one line in the current branch's record)

- [ ] **Step 1: Run every test the notes name for these systems**

Run each, after `node frontend/build.mjs`:
- `SCRIPT=$PWD/frontend/tests/t22.mjs node frontend/test.mjs smoke`
- `SCRIPT=$PWD/frontend/tests/t23.mjs node frontend/test.mjs smoke`
- `SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`
- `SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs smoke`
- `node frontend/tests/t26-build.mjs`

Expected: all pass. t22's hashes are unchanged, and t26-build finds no page name in the host copy.

- [ ] **Step 2: Commit**

```bash
git add TODO docs/notes/status.md
git commit -m "docs: the siren follows the player between pools"
```
