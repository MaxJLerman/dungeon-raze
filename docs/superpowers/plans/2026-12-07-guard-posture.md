# Guard Posture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the player's stamina with a guard posture bar that only
blocked hits fill, and make the dodge hold itself back with a short
invulnerable window, a recovery tail and a rewarded perfect dodge.

**Architecture:** Everything is in the single-scope game sources: the player
simulation in `frontend/src/06_game.js`, the HUD in `frontend/src/08_hud.js` and
`frontend/index.tpl.html`, the class card in `frontend/src/09_main.js`, the pad latch in
`frontend/src/08d_pad.js`, the host copy's proxy in `frontend/src/06d_coophost.js`, god mode in
`frontend/src/dev/10_dev.js`. Tunables go in two new tables, `POSTURE` and `DODGE`,
beside `HEALER` in `06_game.js`. Tests are the browser-driven scripts in
`frontend/tests/`.

**Tech Stack:** Plain JavaScript concatenated into one function scope,
`node frontend/build.mjs`, headless Chromium tests through `frontend/test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-07-guard-posture-design.md`. Read it
before any task.

## Global Constraints

- Read `CLAUDE.md` and `docs/notes/player.md` before editing; also
  `controller.md` (Task 2), `dev-menu.md` (Task 1), `coop.md` (Task 1).
- All `frontend/src/*.js` share one scope: declare each new name once. Before adding
  `POSTURE`, `DODGE`, `pdT`, `dFree`, grep `frontend/src/` to be sure they are free.
- All damage to the player goes through `hurtPlayer`; input is read with
  `held` and `hit` only.
- Per-run state is cleared in `resetRun()` and in `respawn`.
- The co-op wire (`06c`) does not change and `COOP_V` stays 8. The new state
  `dtail` is not added to `COOP_PS`; it travels as `free` (`coopIdx` gives 0).
- `node frontend/build.mjs` after every source change. Run tests as
  `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/<t>.mjs node frontend/test.mjs smoke` (some
  scripts use `hub` or `title`; each says so in its notes file).
- Numbers (all first guesses, from the spec): `maxPosture` = the class's old
  `stam`; a block adds `raw * c.blockMul`; a parry takes 20 off; drain waits
  0.9 s, then 38/s outside the guard and 12/s in it; the guard breaks at
  `maxPosture`; leaving `gbreak` sets posture to half of `maxPosture`; dodge
  `ifr` 0.15 and `tail` 0.15 for every class; `vstep` `ifr` 0.15; perfect
  dodge counter window 0.8 s, posture damage x2 on the first hit in it; the
  bar's warning at 75%.
- Commits: no `Co-Authored-By` or `Claude-Session` trailers.

## Review Focus

- **Tests that dodge and expect `free` straight after.** A pressed dodge now
  ends in `dtail` for 0.15 s. Scripts such as t40 and t41 tap dodge in
  loops; a failure there is the tail, not a bug in the enemy. Fix by waiting
  the tail out, never by shortening it. Pinned by the run in Task 5.
- **The Fortress buff and god mode never fill posture.** A Fortress block is
  a parry, and god mode adds nothing. Pinned in Task 1's t26 and t6 steps.
- **Holding guard after a guard break.** Leaving `gbreak` with guard held must
  raise the guard again at half posture, not loop into another break on the
  next frame. Pinned in Task 1's "guard break" step.
- **A light press during the tail must not lose the counter window.** A
  perfect dodge skips the tail, so the counter's first hit is usually the dash
  attack; it must get the doubled posture. Pinned in Task 4.
- **A dodge buffered in the tail fires once, not twice.** Pinned in Task 3.

---

### Task 1: Stamina out, guard posture in (simulation)

**Files:**
- Modify: `frontend/src/06_game.js` (`CLASSES`: class `stam` becomes `posture`, every
  dodge's `cost` goes; `MOVES`: every `stam` goes; `makePlayer`, `setClass`'s
  `Object.assign` near line 2295, `resetRun`, `respawn`; `hurtPlayer`'s parry
  and block; `startMove`, `startDodge`; `playerUpdate`'s `free` case, the
  attack recovery's guard check, `gbreak`, the refill at the end)
- Modify: `frontend/src/06d_coophost.js` (the `cls` event copies `maxPosture`, `posture`)
- Modify: `frontend/src/dev/10_dev.js:457` (god mode sets `p.posture = 0`)
- Modify: every test that names `stam`: t1, t2, t3, t4, t6, t8, t16, t23,
  t24, t25, t26, t27, t32, t33, t34, t36, t40, t41, t42
- Test: `frontend/tests/t6.mjs`

**Interfaces:**
- Produces: `p.posture` (0 to `p.maxPosture`), `p.maxPosture`,
  `p.postDelay` (seconds left before draining);
  `const POSTURE = { parry: 20, delay: 0.9, drainOut: 38, drainIn: 12, after: 0.5, warn: 0.75 }`
  in `06_game.js` beside `HEALER` (`after` is the share left on leaving
  `gbreak`, `warn` is read by the HUD in Task 2). `p.stam`, `p.maxStam`,
  `p.stamDelay` no longer exist anywhere.

- [ ] **Step 1: Write the failing steps in `frontend/tests/t6.mjs`**, using its `cls`
  and `tp` helpers, one `{ name, eval }` each:
  - `"nothing drains: chain, heavy, dodge, sprint"`: on the fighter, tap
    `light` three times, `heavy`, then hold `sprint` and `fwd` for 3 s; then
    tap `dodge`. Pass when `p.stam === undefined`, `p.posture === 0`, and
    the dodge started (`p.state` was `"dodge"` on some step).
  - `"a block fills posture, a parry empties it"`: on each of fighter,
    tanker and healer, `tp` to a brute at 2 m, `p.state = "guard"`,
    `p.guardT = 5`, `DF.hurtPlayer(20, e, {})`; pass when `p.posture`
    equals `20 * p.cls.blockMul` (within 1e-6). Then `p.guardT = 0`,
    another `DF.hurtPlayer(20, e, {})` returns `"parry"` and posture is
    `max(0, before - 20)`.
  - `"posture drains after the delay"`: set `p.posture = 60`,
    `p.postDelay = 0.9`, `p.state = "free"`; `DF.sim(0.85)` leaves 60;
    `DF.sim(0.5)` more leaves about `60 - 38 * 0.45` (within 2). Again with
    guard held (`DF.keys[DF.BIND.guard] = true`): the drop is about
    `12 * 0.45`.
  - `"a full bar breaks the guard"`: guard as above, `p.posture =
    p.maxPosture - 1`, block a hit of 20: `p.state === "gbreak"`. Hold guard
    and `DF.sim(1.1)`: `p.state === "guard"` and `p.posture` within 2 of
    `p.maxPosture * 0.5` (it drains at 12/s in guard after the delay, so
    allow for that) and never `"gbreak"` again during a further 0.3 s.
  - `"fortress never fills posture"`: tanker, `p.buff = "fortress"`, guard
    with `p.guardT = 5`, block 3 hits of 30: `p.posture === 0`.

- [ ] **Step 2: Run to see them fail.** `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t6.mjs node frontend/test.mjs smoke`. The new steps fail.

- [ ] **Step 3: Implement in `frontend/src/06_game.js`.**
  - Rename the class field `stam` to `posture` (values unchanged); drop
    every move's `stam` and every dodge's `cost`.
  - `makePlayer`, `setClass` and `respawn` set `posture: 0`, `maxPosture:
    c.posture`, `postDelay: 0`; `resetRun` clears `posture` and `postDelay`.
  - `startMove` and `startDodge` drop their stamina check and spend. Keep
    `free`: `startDodge` still uses it for the rooted check, and Task 3
    gives it meaning.
  - `hurtPlayer`: a parry does `p.posture = Math.max(0, p.posture -
    POSTURE.parry)` instead of adding stamina. A block does `p.posture +=
    raw * c.blockMul * take; p.postDelay = POSTURE.delay`, and breaks the
    guard when `p.posture >= p.maxPosture` (clamp to `maxPosture`).
  - `playerUpdate`: raising the guard and sprinting no longer read stamina;
    the sprint drain goes. `gbreak` on leaving sets `p.posture =
    p.maxPosture * POSTURE.after` and `p.postDelay = POSTURE.delay`. The
    refill at the end becomes the drain: while `postDelay > 0` count it
    down, else take `(p.state === "guard" ? POSTURE.drainIn :
    POSTURE.drainOut) * dt` off, floored at 0. Remove the `-15` floor.
  - Berserk loses its half-cost (it had no other stamina use).

- [ ] **Step 4: The rest of the code that named stamina.** `06d_coophost.js`
  `cls` event copies `maxPosture: n.maxPosture, posture: n.posture`.
  `frontend/src/dev/10_dev.js` god mode keeps `p.posture = 0`. Then `grep -rn
  "stam\b\|maxStam\|stamDelay" frontend/src/` (leaving out `stamp`) returns only
  `08_hud.js`, `08d_pad.js` and `09_main.js`, which Task 2 changes.

- [ ] **Step 5: Update the existing tests.** In each script listed above:
  `p.stam = p.maxStam` and `p.stam = 100` become `p.posture = 0`; a
  `stam` field read for a report becomes `posture`. Specific ones:
  - t16:179: drop `p.stam = 0; tick(); r.stam = ...` (Task 2 replaces it).
    t16:847: `p.stam = 1` becomes `p.posture = p.maxPosture - 1`.
  - t8:236-239: drop `p.stam = 40` and the `free` check (Task 3 adds a
    no-tail check here).
  - t24:357-361: drop the `low`/`kStam`/`tStam` stamina checks; the mash
    still must not dodge.
  - t26:207-210: set `p.posture = p.maxPosture` first, pass when god mode
    has made it 0. t26:239-246: the god block leaves `p.posture` unchanged.
  - t32:245-259 and t36:197-201: the block's cost is now the posture
    gained (`p.posture - before`), equal to `14 * cl.blockMul` and
    `40 * p.cls.blockMul` as before; in t36 set `p.postDelay = 0` where it
    set `stamDelay`.
  `grep -n "stam\b\|maxStam\|stamDelay" frontend/tests/*.mjs` returns nothing.

- [ ] **Step 6: Run.** t6 passes in full. Also t26 (`node frontend/build.mjs &&
  SCRIPT=$PWD/frontend/tests/t26.mjs node frontend/test.mjs smoke`), t32, t36, coop-host
  (`node frontend/tests/coop-host.mjs`). Each exits 0.

- [ ] **Step 7: Commit** `feat: guard posture in place of stamina`.

### Task 2: What the player sees

**Files:**
- Modify: `frontend/index.tpl.html:107-115, 2477` (the `.bar.st` rules and element)
- Modify: `frontend/src/08_hud.js:42, 111-112`
- Modify: `frontend/src/09_main.js:328-329`
- Modify: `frontend/src/08d_pad.js:565`
- Test: `frontend/tests/t6.mjs`, `frontend/tests/t16.mjs`

**Interfaces:**
- Consumes: `p.posture`, `p.maxPosture`, `POSTURE.warn` from Task 1.

- [ ] **Step 1: Write the failing steps.**
  - t16, in the sprint latch step at line 179: after `r.back`, `tick(600)`
    with the stick pushed and `r.long = DF.PAD.sprint === true && p.sprint
    === true` (sprint never runs out).
  - t6: `"posture bar"`: with `p.posture` 0, `document.getElementById("stBar")`
    has class `idle` (after one `DF.update`); at 50% it has neither `idle`
    nor `warn` and `#stF`'s width is `"50%"`; at 80% it has `warn`. Three
    steps with `shot: "t6-post0"`, `"t6-post50"`, `"t6-post80"` and
    `wait: 400`. The class card text (`DF` exposes the menu; read the
    `.kit .stat` text after opening the class picker, as t8 does) contains
    `"Guard "` and not `"Stamina"`.
- [ ] **Step 2: Run them to see them fail** (t6, t16 as above).
- [ ] **Step 3: Implement.**
  - `08_hud.js`: the bar's width is `sat(p.posture / p.maxPosture)`; toggle
    `idle` when `p.posture <= 0` and `warn` when `p.posture >=
    p.maxPosture * POSTURE.warn`; drop the `out` toggle.
  - `frontend/index.tpl.html`: `.bar.st i` is a bone or amber colour (your pick,
    from the palette in `:root`), `.bar.st.warn` has a blood outline,
    `.bar.st.idle` has `opacity: 0`, and `.bar.st` has an opacity
    transition of about 0.3 s. Remove `.bar.st.out`.
  - `09_main.js`: `"   Guard " + cur.posture`.
  - `08d_pad.js:565`: drop the `(p && p.stam <= 0)` condition.
- [ ] **Step 4: Run** t6 and t16; both pass. Look at
  `frontend/shots/t6-post0.png`, `t6-post50.png`, `t6-post80.png`. Then `DEVICE=iphone-se
  SCRIPT=$PWD/frontend/tests/t6.mjs node frontend/test.mjs smoke` and look at
  `frontend/shots/iphone-se-t6-post80.png`. Check t8 and t17 still pass.
- [ ] **Step 5: Commit** `feat: the posture bar, and the card says Guard`.

### Task 3: The dodge's window and tail

**Files:**
- Modify: `frontend/src/06_game.js` (`CLASSES` dodges, `MOVES.vstep`, `startDodge`,
  `doAct`, `playerUpdate`'s `dodge` case and a new `dtail` case,
  `hurtPlayer`'s perfect-dodge branch)
- Modify: `frontend/src/07k_rig.js` (`RIG_CLIPS.tanker.states.dtail`)
- Test: `frontend/tests/t6.mjs`, `frontend/tests/t8.mjs`

**Interfaces:**
- Produces: player state `"dtail"`; `p.dFree` (true when the dodge was not
  pressed by the player, set by `startDodge` from its `free` argument);
  each class's `dodge` is `{ dist, dur, ifr, tail }` (plus `warp` where it
  has it).

- [ ] **Step 1: Write the failing steps in t6.**
  - `"a dodge is safe for 0.15 s only"`: fighter, `tp` to a brute, tap
    `dodge`, `DF.sim(0.1)`: `DF.hurtPlayer(10, e, {})` is `"none"`; reset
    to a fresh dodge, `DF.sim(0.2)`: `DF.hurtPlayer(10, e, {})` is not
    `"none"` and `p.hp` dropped. Repeat for the class with `dodge.warp`.
  - `"a dodge ends in the tail"`: for every class, tap `dodge` and sim
    frame by frame: the state goes `dodge`, then `dtail` for 0.15 s (within
    one frame), then `free`. A `dodge` tapped during `dtail` starts a new
    dodge on the first frame after it (and only one: count the transitions
    into `"dodge"`, expect 2).
  - `"a light in the tail is the dash attack"`: tap `light` during
    `dtail`: `p.state === "attack"` and `p.move === p.cls.dash` that frame.
    Same for `heavy` giving `p.cls.heavy`.
  - `"vstep is safe for 0.15 s"`: `DF.MOVES.vstep.ifr === 0.15`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
  - Every class's `dodge` gets `ifr: 0.15, tail: 0.15`; `MOVES.vstep.ifr`
    becomes 0.15.
  - `startDodge` sets `p.dFree = !!free`.
  - The `dodge` case, at `k >= 1`: `p.dFree` or `p.pdUsed` goes to `free`,
    else `p.state = "dtail"`, `p.t = 0`. The late light cancel (`k > 0.72`)
    stays.
  - The `dtail` case: velocity damps to 0; a buffered `light` starts
    `c.dash`, a buffered `heavy` starts `c.heavy` (through `startMove`, with
    the Healer's counter handled as `doAct("light")` does); at `p.t >=
    c.dodge.tail` the state is `free`, leaving `p.buf` for the `free` case
    to start.
  - `hurtPlayer`'s perfect-dodge branch also requires `!p.dFree`.
  - `07k_rig.js`: `dtail: { clip: "idle" }` in the Tanker's `states`.
- [ ] **Step 4: Add the no-tail check to t8:236.** After
  `DF.gateAnswer(false)`, sim frame by frame for 1 s: `p.state` is never
  `"dtail"`. Add the same to a t6 step for the ranger's Leap Shot (`K('tool')`).
- [ ] **Step 5: Run** t6 and t8; both pass.
- [ ] **Step 6: Commit** `feat: the dodge is safe at its start and ends in a tail`.

### Task 4: The perfect dodge's counter

**Files:**
- Modify: `frontend/src/06_game.js` (`DODGE` table, `hurtPlayer`'s perfect-dodge
  branch, `hitEnemy`, `makePlayer`, `setClass`, `resetRun`, `respawn`)
- Test: `frontend/tests/t6.mjs`

**Interfaces:**
- Consumes: `p.dFree`, `p.pdUsed`, the `dtail` skip from Task 3.
- Produces: `const DODGE = { counterT: 0.8, counterMul: 2 }`; `p.pdT`
  (seconds left in the counter window).

- [ ] **Step 1: Write the failing steps in t6.**
  - `"a perfect dodge skips the tail"`: tap `dodge`, `DF.sim(0.05)`,
    `DF.hurtPlayer(10, e, {})` gives `"none"` and `p.pdUsed`; sim to the
    dodge's end: the state goes straight to `free`, never `dtail`;
    `p.pdT > 0`.
  - `"the counter doubles posture once"`: fighter beside an idle brute.
    Measure the brute's posture gain from one `light` with `p.pdT = 0`,
    then (posture reset, `e.postT` reset) with `p.pdT = 0.8`: the second
    gain is twice the first (within 1e-6), and `p.pdT === 0` after. A
    third light gives the plain gain.
  - `"the window runs out"`: `p.pdT = 0.8`, `DF.sim(0.9)`: `p.pdT === 0`.
  - `"a pressed-for-you dodge earns nothing"`: `startDodge` through the
    gate's answer or Leap Shot, hit inside its invulnerability: `p.pdUsed`
    stays false and `p.pdT === 0`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
  - The perfect-dodge branch sets `p.pdT = DODGE.counterT`.
  - `playerUpdate` counts `p.pdT` down to 0.
  - `hitEnemy`: when `p.pdT > 0` and the hit is the player's own (not
    `o.pre`, `o.ward`, `o.dot`), multiply `post` by `DODGE.counterMul`
    before `hitEnemy` passes it to `noticeHit` (which adds it to
    `e.posture`; a hit a hook refuses goes through `blockHit` and does not
    use the window), set `p.pdT = 0`, and throw sparks in `p.cls.col` at
    the enemy. Check how a co-op client's hit reaches the host (`coopHit`,
    `coop.md`) and that the doubled value is the one sent.
  - `pdT: 0` in `makePlayer`, `setClass`, `respawn`; cleared in
    `resetRun`.
- [ ] **Step 4: Run** t6; it passes.
- [ ] **Step 5: Commit** `feat: a perfect dodge opens a counter`.

### Task 5: Notes and the full run

**Files:**
- Modify: `docs/notes/player.md` (the guard posture, the dodge's window,
  tail and counter, the move recipe's field list without `stam`, the class
  recipe), `controller.md:130`, `dev-menu.md:187-191`, `coop.md:17, 1311`,
  `status.md` (the branch's record; the iPhone SE overlap line now applies
  only while the bar shows)

- [ ] **Step 1: Write the notes**, as the spec's "Notes to write" lists,
  with the numbers from the Global Constraints marked as first guesses.
- [ ] **Step 2: Run every script the change touches**, each with `node
  frontend/build.mjs` first: t1, t2, t3, t4, t6, t8, t16, t17, t18, t23, t24, t25,
  t26, t26-build, t27, t32, t33, t34, t36, t40, t41, t42, and the coop-\*
  scripts. Every one exits 0, apart from the flakes `status.md` already
  lists (check one against `main` before calling it a flake). Where a
  script fails because a dodge now ends in `dtail`, wait the tail out in
  the test.
- [ ] **Step 3: Commit** `docs: guard posture and the new dodge in the notes`.
