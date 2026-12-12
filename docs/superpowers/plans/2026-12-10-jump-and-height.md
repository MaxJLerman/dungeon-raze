# Jump, height and the test world: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the owner's own builds gain a jump with a ledge grab, a world of solid blocks with real height, fights that respect height, and a test world of eight courses opened from the dev menu.

**Architecture:** a world gains a list of axis-aligned boxes (`w.blocks`, empty in every existing world) and a base floor height (`w.floorAt`, 0 in every existing world), asked through a few functions in `frontend/src/03h_blocks.js`. The player gains a height `p.y` and a vertical step that runs in every state (`frontend/src/06i_height.js`); an enemy gains a floor level `e.lv`, and its old `e.y` stays the lift above that level. One switch, `jumpOn()`, sits inside each height check, so with it off every check gives today's answer.

**Tech Stack:** the game's own concatenated JS (`frontend/src/*.js`, one function scope, no imports); tests are page scripts run by `frontend/test.mjs` in headless Chromium.

**Spec:** `docs/superpowers/specs/2026-12-10-jump-and-height-design.md`

## Global Constraints

- The published game must not change: in a `--release` build there is no Jump action, bind, button or label, Space dodges, and the touch layout is today's.
- `jumpBuild()` is `!!(DEV && DEV.jump)`: binds, Controls screen, layout. `jumpOn()` is `jumpBuild() && !NET`: the jump itself and every height check. Core names nothing else of `frontend/src/dev/`.
- With `w.blocks` empty and the jump never pressed, every world plays exactly as today: t22's hashes and t31's `GOLD` do not move. `COOP_V` stays 8.
- `03h`, `03i`, `06i` and `06j` are in the co-op host copy: no DOM, and no name from `05` or from `07` on unless it is on t26-build's `HOST_MAY_NAME`.
- Numbers, all in `JUMP` (`06i`): `h: 1.3, air: 0.7, steer: 10, late: 0.1, early: 0.1, step: 0.35, reach: 1.6, climb: 0.45, fall: 25, foot: 0.2, carry: 0.25, noise: 1, letGo: 0.3, grabV: 2, body: 1.8`. Gravity is `8h/air²`, take-off speed `4h/air`.
- Read before editing, as `CLAUDE.md`'s table says for each system; each task names its notes files.
- Declare each name once across `frontend/src/`. Names the tests need go on `DF` in `frontend/src/09_main.js` (dev names on `DF` in their dev file).
- `node frontend/build.mjs` after every source change; tests run on `frontend/dist/`.
- All damage goes through `hitEnemy` and `hurtPlayer`, every enemy move through `eStep`, all touch positions through `touchLayout`.
- Commits on `feat/jump`, with no `Co-Authored-By` or `Claude-Session` trailers. Notes go in the same commit as the code; the new file is `docs/notes/height.md`.
- Run a script with the jump on as `JUMP=1 SCRIPT=$PWD/frontend/tests/tNN.mjs node frontend/test.mjs <mode>` (Task 1 adds `JUMP`). Without it the harness plays today's game, so every old test stays as it is.

## Review Focus

1. **Space held down.** One press is one jump; key repeat and a held button never bounce the player (Task 4's test).
2. **Leaving a world in mid-air.** Return to base, a class change or the test world opened during a jump: the player stands on the new floor with no leftover fall, hang or platform (Task 4's test).
3. **Dying off the ground.** Killed in mid-air or hanging, the body falls to what is below and gets up clean (Task 5's test).
4. **Grabbed in mid-air.** A seize that catches a jumping player lets go of one who falls and lands, never one left floating (Task 9's test).
5. **Pausing on a moving platform.** Platforms, the rising floor and the player stop together and go on together, with nobody thrown off or sunk in (Task 7's test).

## Files

| File | Holds |
| --- | --- |
| `frontend/src/03h_blocks.js` (new) | blocks and every question about them; `blockWorld`, a world made only of blocks |
| `frontend/src/03i_course.js` (new) | `genCourse`, the eight courses |
| `frontend/src/06i_height.js` (new) | `JUMP`, the switch, the player's vertical movement, ledges, the height checks of fights, enemy levels and cover |
| `frontend/src/06j_course.js` (new) | entering the test world, its resets, rising floor and slam trap |
| `frontend/src/07l_blocks.js` (new) | drawing moving blocks, the rising floor and the trap's warning |
| `frontend/src/dev/30_jump.js` (new) | the switch's default, the dev rows: jump on or off, Test world, tuning |
| `frontend/tests/lib/jump.mjs` (new) | `jstep`, the shared set-up of the new tests |

---

### Task 1: The switch, the keys and the controller button

Notes: `input.md`, `controller.md`, `dev-menu.md`.

**Files:**
- Create: `frontend/src/06i_height.js`, `frontend/src/dev/30_jump.js`, `frontend/tests/t54.mjs`, `docs/notes/height.md`
- Modify: `frontend/src/06_game.js:121-190` (tables), `:337-355` (`saveOpt`), `:356` (`loadOpt`); `frontend/src/08d_pad.js:79`; `frontend/test.mjs:129`; `frontend/tests/t26-build.mjs`; `CLAUDE.md` (a table row for `height.md`)

**Interfaces:**
- Produces:
  - `JUMP` (the numbers above), `jumpBuild() -> bool`, `jumpOn() -> bool` in `06i`.
  - `jumpBinds(on)` in `06_game.js`: on adds `jump: "Space"` and sets `dodge: "KeyC"` in `DEFAULT_BINDS`, adds `["jump", "Jump"]` after `dodge` in `ACTIONS`, and `jump: "P:0"` in both `PAD_LAYOUTS` (so in `DEFAULT_PAD`); off takes all of that out and puts `dodge: "Space"` back, leaving no `jump` key in `BIND` or `PAD_BIND`. Changes the tables in place.
  - `setJump(on)` in `frontend/src/dev/30_jump.js`, on `DF`: sets `DEV.jump`, calls `jumpBinds(on)`, `loadOpt()`, `renderControls()`, `TOUCH.relayout()` and `devRender()`.
  - The save: while on, `b.dodge` keeps the key dodge has with the jump off, and `j: { dodge, jump }` holds the keys with it on.

- [ ] **Step 1: The harness flag.** `frontend/test.mjs` adds `jump=0` to the page's query unless `process.env.JUMP` is set, for both the http address and the `FILE=1` one; so do the scripts that open the page themselves (`frontend/tests/coop-caves.mjs`, `frontend/tests/coop-e2e.mjs`, `frontend/tests/t30-nogl.mjs`, and any other that serves a plain build). `frontend/src/dev/30_jump.js` calls `setJump(new URLSearchParams(location.search).get("jump") !== "0")` inside its `devHost(location)` check, after `10_dev.js` has made `DEV`. Run `t16`, `t17` and `t18`; expected: all passed.
- [ ] **Step 2: Write the failing test** `frontend/tests/t54.mjs` (mode `title`), steps:
  - "defaults": `DEFAULT_BINDS.jump === "Space"`, `DEFAULT_BINDS.dodge === "KeyC"`, `DEFAULT_PAD.jump === "P:0"`, `PAD_LAYOUTS.face.jump === "P:0"`.
  - "an old save": with a save `{ b, o, pv: 2, p }` and no `j`, loading gives `[dodge, jump]`:

    | Saved | Gives |
    | --- | --- |
    | `dodge: "Space"` | `["KeyC", "Space"]` |
    | `dodge: "KeyB"` | `["KeyB", "Space"]` |
    | `dodge: "Space", heavy: "KeyC"` | `["KeyX", "Space"]` |
    | `dodge: "KeyB", heavy: "Space"` | `["KeyB", "KeyC"]` |
    | `dodge: "Space", heavy: "KeyC", tool: "KeyX"` | `["KeyZ", "Space"]` |

  - "there and back": rebind jump to `KeyX`, `setJump(false)` gives `BIND.dodge === "Space"` and `!("jump" in BIND)`; `setJump(true)` gives `BIND.jump === "KeyX"` and `BIND.dodge === "KeyC"`.
  - "an old custom pad set": a `pv: 2` save with `interact: "P:0"` loads `PAD_BIND.jump === null` and keeps Interact.
  - "the screens": with the pad drawing open, the `P:0` label is `A Jump` with the jump on and `A Jump (not built yet)` with it off; `#binds` has a `[data-act="jump"]` row only with it on.
- [ ] **Step 3: Run** `JUMP=1 SCRIPT=$PWD/frontend/tests/t54.mjs node frontend/test.mjs title`; expected: FAIL, no `jump` in the tables.
- [ ] **Step 4: Implement** the interfaces. In `loadOpt`, after the plaques-release fix: with no sound `j`, a dodge on Space wants KeyC, any other dodge stays, jump wants Space, and a wanted key held by another action falls to the first free of `KeyC, KeyX, KeyZ, KeyB`.
- [ ] **Step 5: Guard the release build.** In `t26-build.mjs` load the release page with a save written by a jump build and check `DF.BIND.dodge === "Space"`, no `jump` in `DF.ACTIONS` (put `ACTIONS` on `DF`), `DF.jumpBuild() === false`, and no text "Jump" in the bindings list.
- [ ] **Step 6: Run** t54 (with `JUMP=1`), then t16, t17, t18 and `node frontend/tests/t26-build.mjs`; expected: all passed.
- [ ] **Step 7: Commit** `feat: a switch for the jump, with its keys and pad button`.

### Task 2: The Jump bar on a phone

Notes: `touch.md`.

**Files:**
- Modify: `frontend/src/08b_touchlayout.js` (`layoutAt`, `touchLayout`, `layoutProblems`), `frontend/src/08c_touch.js` (`LOOK`, `draw`, `classify`, `relayout`)
- Test: `frontend/tests/t13.mjs` (new steps), `frontend/tests/t55.mjs` (new, on devices)

**Interfaces:**
- Consumes: `jumpBuild()`, `jumpOn()`.
- Produces:
  - `touchLayout(W, H, insets, { size, notch, jump })`; with `jump` true, `L.jump = { x, y, w, h }` (its box, top-left), else `L.jump = null` and every other number as today.
  - `barContains(q, x, y) -> bool`: the long flat hexagon in box `q`, its points `0.29 * q.h` in from each end.
  - Fingers on it set `keys["T:jump"]` and `taps["T:jump"]`.

- [ ] **Step 1: Write the failing tests.** In `t13.mjs`, called with `jump: true` and compared with the same call without:
  - "the jump bar" at 905 by 412: `L.jump` is within 1 px of `{ x: 416, y: 358, w: 297, h: 46 }`; every button is 7 px (within 1) higher than without and otherwise unmoved.
  - "the bar's rules" on every size of the sweep: `h === 46`; `y === special bottom + g`; `x + w === dodge left - g`; `x === max(move.x1 + g, 0.46 W)`; `w >= 88`; `layoutProblems(L)` empty; at sizes 0.8, 1 and 1.2 (tried over all 982 shapes while planning: none fails, the narrowest bar is 89.9 px at 667 by 500, size 1.2).
  - "problems catches the bar": a bar moved over Dodge, over the stick area, and past the bottom each give a problem naming `jump`.
  - "without it": `touchLayout(..., { size, notch })` deep-equals the result with `jump: false`, and `L.jump === null`.
- [ ] **Step 2: Run** `SCRIPT=$PWD/frontend/tests/t13.mjs node frontend/test.mjs title`; expected: the new steps FAIL, the old pass.
- [ ] **Step 3: Implement.** The cluster's lift is worked out from the unlifted layout: `bm = H - ins.b - dodge bottom`, `lift = max(0, special bottom + g + 46 + bm - (H - ins.b))`, taken off `A.y`. The prompt's spots and the plaque card must clear the bar as they clear buttons.
- [ ] **Step 4: Run t13**; expected: all passed.
- [ ] **Step 5: Write `frontend/tests/t55.mjs`** (smoke, devices): a real touch in the middle of the bar, and one 3 px inside its left point, set `DF.taps["T:jump"]`; one just outside a slanted corner does not; a left-hand finger on the stick and a right-hand one on the bar are both owned at once; with `NET` stubbed non-null the bar is not drawn and takes no finger (`update` compares `jumpOn()` with what was drawn, as it does the plaque's D-pad); screenshot `jump-bar`.
- [ ] **Step 6: Implement** the drawing (label JUMP, colour `255,236,130`, idle opacity as the rest) and `classify`.
- [ ] **Step 7: Run** `JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t55.mjs` and, without `JUMP`, `frontend/tests/t14.mjs` the same way; expected: every device passes. Look at `frontend/shots/oneplus-13-jump-bar.png` and `frontend/shots/pixel-5-jump-bar.png`: it must match option B of the owner's mockup.
- [ ] **Step 8: Commit** `feat: a wide Jump bar under the touch buttons`.

### Task 3: Blocks and a world made of them

Notes: `world.md`, `zones.md`.

**Files:**
- Create: `frontend/src/03h_blocks.js`, `frontend/src/06j_course.js`, `frontend/tests/lib/jump.mjs`, `frontend/tests/t56.mjs`
- Modify: the returned object of `genWorld` (`03_world.js:1069`), `genHub` (`03b_hub.js:1340`), `genSewer` (`03c_sewer.js:1548`), `genGrove` (`03f_grove.js`): add `blocks: []` and `floorAt: () => 0`; `frontend/src/08_hud.js:307,413` (map and score show only when `G.zone === "cave"`)

**Interfaces:**
- Produces, in `03h` (a block is `{ x0, x1, y0, y1, z0, z1, mv, dx, dy, dz }`; `mv` is `null` or `{ ax: "x" | "y" | "z", amp, per, ph }`, its offset `amp * sin(TAU * (t / per + ph))`; `dx, dy, dz` is its last step's travel):
  - `makeBlocks([[x, y, z, w, h, d, mv?], ...]) -> blocks`: `x, z` the middle, `y` the **top**.
  - `supportAt(w, x, z, y, pad = JUMP.foot) -> { y, b }`: the highest top at or under `y` whose footprint grown by `pad` holds the point, else `{ y: w.floorAt(x, z), b: null }`.
  - `roomAt(w, x, z, y, r, h) -> bool`: no block meets that upright cylinder, `fieldAt >= r`, and `ceilAt >= y + h`.
  - `standAt(w, x, z, y, r) -> bool`: support within 0.05 m of `y`, and `roomAt(..., JUMP.body)`.
  - `blockPush(w, o, r, y, h, skip)`: pushes `o.x, o.z` out of blocks that meet `[y, y + h]`, ignoring tops at or under `y + skip`; returns the block touched or `null`.
  - `blockWalk(w, o, dx, dz, r, y, h, skip)`: one flat part-step with its push, returning the block touched or `null`. A step that began with room and would end without it is not taken: it slides along one axis if that has room, else stays. This is how a body moves; `blockPush` alone is for one already overlapped.
  - `blockUnder(w, x, z, y, r) -> number`: the lowest underside above `y` over the body, else `Infinity`.
  - `blockRay(w, ax, ay, az, bx, by, bz) -> number`: 0 to 1 along the line to the first block, or 1.
  - `sees3(w, ax, ay, az, bx, by, bz) -> bool`: `w.los` on the flat and `blockRay === 1`.
  - `blockGap(w, x, y, z) -> number`: signed distance to the nearest block, or `Infinity`.
  - `blocksStep(w, dt)`: advances `w.blockT` and the moving blocks. `blocksReset(w)`: the clock back to 0, nobody carried.
  - `blockWorld({ half, floor, ceil, list, spawn, spawnYaw, labels }) -> world`: an open square world of the full shape, its mesh in `pos` and `col` (static blocks only; tops lighter than sides, with a bright rim 0.08 m wide on every top edge).
- Produces, in `06j`: `enterBlocks(w)`: ends a co-op run as `enterHub` does, sets `G.zone = "course"`, the air, the mesh, `resetRun()`, the player and the camera. It records no run.
- Produces, in `frontend/tests/lib/jump.mjs`: `jstep(name, body, shot)`, whose body has `G, p, w, cam`, `world(list, opts)` (enters a `blockWorld`, half 40, floor 0, ceil 30), `at(x, y, z, yaw)`, `tap(a)`, `down(a)`, `up(a)`, `run(s, each, hz = 60)` stepping `DF.update(1 / hz)`, and `near(a, b, e)`.

- [ ] **Step 1: Write the failing test** `frontend/tests/t56.mjs` (smoke):
  - "support": on blocks topped at 2 and 5 over one spot, `supportAt` from y 3, 6 and 1 gives 2, 5 and 0; 0.19 m past an edge it still holds and at 0.21 it does not.
  - "room": under a slab with its underside at 1.7 no room for 1.8, at 1.9 room.
  - "push": a body half inside a block's side ends flush (gap `r` within 0.01) on the near side; one inside a corner ends clear of both faces.
  - "lines": `blockRay` through a 1 m cube from 4.5 m away over 10 m is 0.45 within 0.001; over its top is 1; `sees3` is false through it, true over it.
  - "moving": after `per / 4` a block with `amp: 3` is 3 m along and its steps' `dx` sum to 3 within 0.01.
  - "every world has the shape": cave 1, the hall, sewer 2 and grove 1 have `blocks.length === 0`, `floorAt(spawn) === 0`, and `sees3` at 1 m agrees with `los` on 200 seeded pairs.
- [ ] **Step 2: Run** `JUMP=1 SCRIPT=$PWD/frontend/tests/t56.mjs node frontend/test.mjs smoke`; expected: FAIL, `makeBlocks` not defined.
- [ ] **Step 3: Implement.** Each question returns at once when `w.blocks` is empty. Colours use the world's square-root byte encoding.
- [ ] **Step 4: Run** t56, t22, t31, t9 and `node frontend/tests/t26-build.mjs`; expected: all passed, no hash moved.
- [ ] **Step 5: Commit** `feat: worlds can hold solid blocks and a floor of any height`.

### Task 4: Jump, fall and land

Notes: `player.md`, `height.md`.

**Files:**
- Modify: `frontend/src/06i_height.js`; `frontend/src/06_game.js`: `makePlayer:2228`, `resetRun:2446`, `respawn:2677`, `setClass`, `playerUpdate:4671-5400`, `enemyUpdate:5630` (noise), `update:6885` (`blocksStep` before `playerUpdate`)
- Test: `frontend/tests/t57.mjs`

**Interfaces:**
- Consumes: Task 3's functions, `held` and `hit`.
- Produces on `p`: `y` (feet), `vy`, `air` (off the ground, in any state), `on` (the block stood on, or null), `coyT`, `jumpT`, `topY` (highest since leaving the ground), `noise` (seconds), `runMem` (`{ x, z, t }`); and the state `"air"`, which `free`, `guard`, `dtail` and `dodge` become when the ground goes.
- Produces in `06i`:
  - `heightClear(p, y = 0)`: puts the feet at `y` and zeroes the rest of the above; called where `kx` and `kz` are zeroed in `makePlayer`, `setClass`, `resetRun` and `respawn`. `setClass` passes the height of what is straight below the player, so changing class on a platform leaves them on it; a world whose start is not at 0 (`w.spawnY`, else 0) is entered and respawned in at that height.
  - `jumpPress(p)`, `tryJump(p) -> bool`, `airSteer(p, ix, iz, il, dt)`.
  - `bodyMove(p, dx, dz, dt, edge)`: in place of `p.x += ...; p.z += ...` in `playerUpdate`. With `edge` the move stops where the ground at the player's level ends.
  - `fallStep(p, dt)`: gravity, landing and riding; also run for a dead player. States `blink`, `grapple`, `execute`, `hang` and `climb` hang free of it.
  - `landed(p, drop)`: noise and sound.

- [ ] **Step 1: Write the failing test** `frontend/tests/t57.mjs` (smoke, tanker unless said). "Length" is measured to the interpolated moment the feet are back at take-off height.
  - "height and length": from a stand the top is 1.3 within 0.02; at a full sprint the length is `7.2 * 0.7` within 0.02; the same at 30, 60 and 120 Hz, and the three agree within 0.02; the fastest class reaches `8.8 * 0.7` within 0.02.
  - "one press, one jump": Space held for 3 s leaves the ground once.
  - "late and early": a press 0.08 s after running off an edge jumps, at 0.13 s it does not; a press 0.08 s before landing jumps on landing, at 0.2 s it does not.
  - "in the air": light, heavy, dodge, guard, tool, special and heal pressed at the top change neither state nor `p.focus`, `p.tool` or `p.flasks`; a light pressed 0.2 s before landing swings on landing.
  - "steer": with no stick `vx, vz` are unchanged through a flight; a standing jump with the stick held never passes walking speed; a sprint jump with the stick held back never gains speed.
  - "dodging off an edge": from 10 m up, every class that dodges off falls at no more than its `run` speed, and a late jump after it is back at the edge's height no further than `run * 0.8 + 0.5` m from it.
  - "lunges stay": each class's chain, heavy and dash, aimed off an edge 0.5 m away, leaves the player on the block.
  - "thin floors": a fall from 60 m lands on a 0.2 m slab at 30, 60 and 120 Hz, at no more than 25 m/s.
  - "a fall off a held body": a player shoved over an edge in `hit` and in `heal` falls while the state runs, and is in `air` when it ends.
  - "steps and heads": a 0.3 m lip is walked over, a 0.4 m one is not; a jump under an underside 2.4 m up stops rising there.
  - "noise": a husk 6 m away facing away stays unaware through a walk and wakes on a landing; a fall of 0.9 m does not wake it and one of 1.1 m does.
  - "not now": while rooted, held, in `hit`, `gbreak`, `mend` or a plaque close-up a press does not leave the ground.
  - "water": in sewer 2, a sprint jump begun in water has `0.6` of the dry take-off speed, and one begun dry over water keeps its speed and makes no wade sound.
  - "leaving in mid-air": `enterHub()`, `setClass()` and `newRun(1)` at the top of a jump each give `p.y === 0`, `!p.air`, `p.vy === 0`; `setClass()` at the top of a jump over a block topped at 5 gives `p.y === 5`.
  - "left thumb": with `TOUCH.on`, the stick let go at a sprint and Jump pressed 0.2 s later launches at sprint speed the same way; at 0.3 s it does not; with no jump the player stops as today.
- [ ] **Step 2: Run** `JUMP=1 SCRIPT=$PWD/frontend/tests/t57.mjs node frontend/test.mjs smoke`; expected: FAIL.
- [ ] **Step 3: Implement.** Decisions the tests leave open:
  - Integrate exactly (`y += vy dt - g dt² / 2`). Split a step so no part moves over 0.25 m on either axis; each part moves flat by `blockWalk`, then drops and looks for a top crossed. A rider takes a moving block's `dx, dy, dz` before support is asked for, since `supportAt` ignores a top more than 1 mm above the feet.
  - A pressed jump waits `JUMP.early` in the air and 0.3 s on the ground, and starts from `free`, `dtail`, and an attack's recovery where a dodge is allowed.
  - Take-off keeps the speed the player is moving at, capped at `p.cls.run`, plus the block's own speed.
  - With no blocks and `p.y` 0, `bodyMove` is the two lines it replaces.
- [ ] **Step 4: Run** t57, then t6, t10, t12, t24, t25, t36 and t40 twice each, plain and with `JUMP=1`; expected: all passed. With the jump on and never pressed the old fights must not differ.
- [ ] **Step 5: Commit** `feat: jump, fall and land`.

### Task 5: The ledge grab

**Files:**
- Modify: `frontend/src/06i_height.js`, `frontend/src/06_game.js` (`playerUpdate`'s switch, `hurtPlayer`, the state lists of `grabPlayer` and `rootPlayer`)
- Test: `frontend/tests/t58.mjs`

**Interfaces:**
- Produces: states `"hang"` and `"climb"`; `p.hang = { b, nx, nz, ox, oz, t }` (the face's outward normal and the place relative to the block); `p.ledgeCD`; `ledgeAt(p, ix, iz) -> hang | null`; `hangUpdate(p, dt, ix, iz)`; `hangDrop(p)`.

- [ ] **Step 1: Write the failing test** `frontend/tests/t58.mjs` (smoke, tanker):
  - "walls": from a stand, forward held, walls of 1.6, 2, 2.4 and 2.8 m end with `p.y` the wall's top and state `free`; one of 3.1 m does not.
  - "gaps": the tanker's sprint jump over gaps of 5.5 and 6 m to the same level is caught by the hands and ends on top; with no stick held at the far side (so no catch) the fastest class does not get its feet onto the far side of a 7 m gap.
  - "hang, then choose": forward let go as it catches leaves `hang` for 2 s at `top - 1.6`; then forward climbs in 0.45 s within 0.05; Jump climbs; back lets go; Dodge lets go.
  - "not again at once": after letting go with forward held it is not caught for 0.3 s.
  - "no room": a ledge with a slab 1.5 m over it is not caught.
  - "only when meant": flying past a ledge with the stick along the wall, or rising faster than 2 m/s, does not catch.
  - "a hit knocks off": `hurtPlayer(5, husk, atk)` while hanging gives state `hit` and a fall.
  - "a moving ledge": hanging from a block with `amp: 2` the player keeps its place on the face within 0.02 for a whole period.
  - "dying off the ground": killed hanging and killed at the top of a jump, the body comes to rest on what is below, and `respawn()` gives a standing player.
- [ ] **Step 2: Run** it with `JUMP=1`; expected: FAIL. **Step 3: Implement.** A catch needs the stick within 60 degrees of straight into the face, the top between `step` and `reach` above the feet, and `standAt` 0.5 m in from the edge.
- [ ] **Step 4: Run** t58, t57 and t36; expected: all passed.
- [ ] **Step 5: Commit** `feat: catch a ledge and climb up`.

### Task 6: Camera, shadow, poses and sounds

Notes: `world.md` (the camera), `rendering.md`.

**Files:**
- Modify: `frontend/src/09_main.js:477-612` (`camReach`, `camShoulder`, `camUpdate`), `frontend/src/07_render.js` (`posePlayer`, the player's shadow and effects), `frontend/src/04_audio.js`, `frontend/src/06_game.js` (`ghost`, `sparks` at the player)
- Test: `frontend/tests/t59.mjs`, screenshots

**Interfaces:**
- Produces: `camReach(w, vx, vz, yaw, pitch, D, py = 0)` and `camShoulder(..., py = 0)`; `cam.py` (the smoothed height); `SFX.jump()`, `SFX.land(drop)`, `SFX.catchLedge()`, `SFX.climb()`.

- [ ] **Step 1: Write the failing test** `frontend/tests/t59.mjs` (smoke):
  - "no bob": over a jump on the spot `cam.y` moves under 0.1 m.
  - "keeps up": climbing 2 m and falling 10 m, `abs(cam.py - p.y)` is under 0.3 within 0.6 s of landing, and the player is on screen in every frame.
  - "blocks are walls": with a slab behind the player `blockGap` at the camera is at least 0.3 at rest, and under that for no longer than 0.3 s on end in a full turn, where the slab leaves the camera 2.2 m; where it does not, the camera is 2.2 m off all the same.
  - "no dive": walking under and out of a 4 m wide slab 3 m up, at pitches 0, 0.3 and 0.6, `cam.cd` never falls below 1.5.
  - "the shadow": over a block topped at 2 m the player's `R.blob` call has height 2.12 within 0.01 while `p.y` is 3; past its edge it is the floor's.
  - "drawn at height": with `p.y` 5, the root node, ghosts, the class's weapon tips, Berserk's ring and the Healer's field are all drawn 5 m higher than with 0.
- [ ] **Step 2: Run** it; expected: FAIL. **Step 3: Implement.**
  - In the air the camera's target height stays the take-off level until the player is more than 1.5 m above it or 0.3 m below, then follows.
  - The camera goes to its place of rest at a capped speed, and a block in the way meanwhile is thinned out. The view is raised or lowered, eased and capped, where that gains more distance than it costs; else it comes in.
  - Poses (all nine classes, over the class's arms): take-off knees bent 0.1 s; rising, one knee up; falling, legs trailing and arms out; landing a 0.12 s crouch deepened by the drop; hanging, both arms straight up and the body flush to the wall; climbing, arms pressing down as the body rises.
  - The shadow in the air keeps at least 0.4 of its strength and shrinks by no more than a third.
- [ ] **Step 4: Run** t59, t22, t9, t11 and t35; expected: all passed, and the cave's camera steps unmoved. Look at screenshots of take-off, fall, hang and climb for every class at `frontend/shots/t59-*.png`.
- [ ] **Step 5: Commit** `feat: the camera, shadow, poses and sounds of a jump`.

### Task 7: The test world, courses 1 to 7

Notes: `dev-menu.md`, `zones.md`, `rendering.md`.

**Files:**
- Create: `frontend/src/03i_course.js`, `frontend/src/07l_blocks.js`
- Modify: `frontend/src/06j_course.js`, `frontend/src/dev/30_jump.js`, `frontend/src/07_render.js` (one call each to `drawBlocks()` and `drawRise()`), `respawn` (`06_game.js:2677`)
- Test: `frontend/tests/t60.mjs`

**Interfaces:**
- Produces:
  - `genCourse() -> world`: a `blockWorld` with `floorAt` -12 outside the blocks, plus `courses: [{ id, name, pad: { x, y, z, yaw }, box, kill, way }]`, ids `steps, gaps, sprint, ledges, tower, movers, rise` in that order, with room off the middle platform for `fight`, which Task 11 adds as the eighth. `box` is the area that counts as being in it, `kill` the height below which it resets, `way` the intended line as `[{ x, y, z, how: "walk" | "sprint" | "jump" | "sprintjump" | "grab" | "wait", b }]`.
  - `COURSE_SIZES`: `steps: [0.3, 0.6, 0.9, 1.2], drops: [1, 3, 6], gaps: [1, 2, 3], sprint: [3.5, 4, 4.5, 5], walls: [1.6, 2, 2.4, 2.8], hands: [5.5, 6], rise: [0.5, 1, 1.6]` (the last in m/s).
  - `enterCourse(id = null)`, `courseReset()`, `courseUpdate(dt)` in `06j`; `G.course = { at, rise: { y, v, on } | null }`, `null` in every other world and cleared in `resetRun`.
  - On `DF`: `devCourse(id)`, behind dev buttons "Test world" and one for each course.

- [ ] **Step 1: Write the failing test** `frontend/tests/t60.mjs` (smoke):
  - "the sizes": the clear distance between the blocks of each gap, and the height of each step, wall and drop, measured on `w.blocks`, equal `COURSE_SIZES` within 0.01, and each has a label within 2 m whose text holds that number.
  - "the tower": its way climbs at least 12 m and has two pairs of points under 1.5 m apart on the flat and 3 m or more apart in height.
  - "falling": dropped off each course the player is at that course's `pad` within 0.1 s of passing `kill`, with full health, `p.air` false, and `G.run` unrecorded (`runsAll().length` unchanged).
  - "a reset starts it over": moving blocks are back at `blockT` 0 and the rising floor at its start, not moving.
  - "the rising floor": it starts on the first jump of the climb, resets a player it touches, and each of the three climbs uses its own speed.
  - "any order": walking the middle platform reaches every `pad` with no jump.
  - "pausing": with the player riding a mover, `show("pause")` for 2 s of frames then play leaves `blockT`, the player and the block where they were; riding on for 10 s the player's place on the block moves under 0.05 m.
  - "squeezed": a player under a mover coming down is put back at the pad.
  - "a mover's push": a jump off a mover sliding at 2 m/s the way it goes is `2 * 0.7` m longer than the same jump off still ground, within 0.1.
- [ ] **Step 2: Run** it with `JUMP=1`; expected: FAIL. **Step 3: Implement.** Respawn in this world is `courseReset()`. Labels use the world's own `labels` and HUD slots.
- [ ] **Step 4: Run** t60, t26, `node frontend/tests/t26-build.mjs`, t34 and t22; expected: all passed. Take `t60-<course>` screenshots of all seven: every top edge must stand out from its side and from the floor beyond it.
- [ ] **Step 5: Commit** `feat: a test world with seven courses`.

### Task 8: Live tuning, and a run through every course

**Files:**
- Modify: `frontend/src/dev/30_jump.js`, `docs/notes/dev-menu.md`
- Test: `frontend/tests/t61.mjs`

**Interfaces:**
- Produces: on `DF`, `devTune(key, dir)`, `devTuneReset()`, `devTuneText() -> string`; steppers for `h` (0.05), `air` (0.05), `steer` (1), `late` (0.02), `early` (0.02), `reach` (0.1) and `climb` (0.05), kept under `dungeon-raze.jumptune` in localStorage and laid over `JUMP` at load.

- [ ] **Step 1: Write the failing test** `frontend/tests/t61.mjs` (smoke):
  - "the slowest class gets round": a driver follows each course's `way` with keys alone (`down`, `tap`, the camera turned to the next point) and the tanker reaches the last point of all seven within 90 s of simulated time each, with no class tool or ability pressed.
  - "and the others": the same for the other eight classes on `sprint`, `ledges` and `movers`.
  - "the camera on the way": `cam.cd` is never under 1.5 and the player is never off screen.
  - "tuning": `devTune("h", 1)` raises the next jump's top by 0.05 within 0.02; it survives a reload; the reset brings back 1.3; `devTuneText()` lists all seven.
- [ ] **Step 2: Run** it; expected: the tuning step FAILS. A course step that fails shows a course or a move at fault: fix the course's spacing only where the spec gives no size. **Step 3: Implement** the steppers.
- [ ] **Step 4: Run** t61, t60 and t57; expected: all passed.
- [ ] **Step 5: Frame test.** Add scene `course` (the tower's foot) to `DEV_FRAME_SCENES`, and extend the frame test's step in `t26.mjs`.
- [ ] **Step 6: Commit** `feat: tune the jump from the dev menu`.

**Owner checkpoint.** Movement is whole here. Build it plain, serve it to the owner's phone as `dev-menu.md` says, and ask for a first verdict on the numbers. Later tasks do not wait for it.

### Task 9: Enemies' attacks and height

Notes: `enemies.md`, `d-enemies.md`, `crocodile.md`.

**Files:**
- Modify: `frontend/src/06i_height.js`; `frontend/src/06_game.js`: `hurtPlayer:3407`, `grabPlayer:3547`, `EDEF` (brute `crush`, warden `slam` and its `after`, croc `rear` and `tail`), `wavesUpdate`, the cloud and sticky calls (`:6106`, `:6648`), the enemy shot (`:5480-5501`), `projUpdate`; `frontend/src/06b_ebeh.js:272`, `:1687`; `frontend/src/06h_mother.js:231` and her `sweep`, `swallow`
- Test: `frontend/tests/t62.mjs`

**Interfaces:**
- Produces:
  - `e.lv` (the enemy's floor level, 0 by default; `e.y` stays its lift above it) and `atk.ground` (metres up a ground attack reaches): 0.4 on warden `slam` and its `after`, brute `crush`, croc `rear`, the eel's shock, the mother's `lanes` and `swallow`; 0.8 on croc `tail` and the mother's `sweep`.
  - `atkReaches(e, atk) -> bool`, asked first in `hurtPlayer` and `grabPlayer`, before the invulnerability check, so a hit that passes under gives no perfect dodge. True when `!jumpOn()`, or the player is on the ground at the attacker's level. Else the band `[lv, lv + (atk.ground || e.def.top + 0.2)]` must meet `[p.y, p.y + JUMP.body]`. With no `e`, `atk.lv` is the level and `atk.r` the reach up and down.
  - On a shot: `lv` (the shooter's level) and `sl` (metres of climb a second), and `shotMeets(pr, lv, top) -> bool`.

- [ ] **Step 1: Write the failing test** `frontend/tests/t62.mjs` (smoke, in cave 99 unless said):
  - "jump the slam": the Warden's `slam` landing on a player whose feet are over 0.4 m does nothing, and on one standing beside him hurts; the same for the brute's `crush`.
  - "jump the aftershock", "the tail", "the eel": `wavesUpdate`, croc `tail` at 0.9 m and at 0.5 m, and the eel's shock, each both ways.
  - "a swing still lands": a husk's `swipe` and a brute's `sw1` hit a player at the top of a jump.
  - "ledges": a husk beside a 1.3 m block hits the player on it, and beside a 2.5 m one does not.
  - "a bolt can be jumped": the spitter's shot at a standing player passes under one in the air at 1.3 m; fired at a player on a 2.5 m block it climbs and hits; a block between stops it.
  - "nothing gained": clearing a slam leaves `p.focus`, `G.run.dodge` and the score as they were, also inside a dodge's invulnerability.
  - "seized in the air": a grab that reaches a jumping player holds them, and once let go they fall and land.
  - "off means off": with `setJump(false)` and `p.y` forced to 1.3 the slam hurts.
  - "a rank keeps it": `rankDefs("D")` keeps every `ground`.
- [ ] **Step 2: Run** it with `JUMP=1`; expected: FAIL. **Step 3: Implement.** The crocodile's falling ceiling reaches all heights. A shot's `sl` is 0 at a player on the ground at its level.
- [ ] **Step 4: Run** t62, then t10, t12, t24, t25, t32, t39, t41, t42 and `frontend/tests/coop-warden.mjs`; expected: all passed.
- [ ] **Step 5: Commit** `feat: height counts when an enemy strikes`.

### Task 10: The player's attacks, aim and solid bodies

**Files:**
- Modify: `frontend/src/06i_height.js`; `frontend/src/06_game.js`: `explode:2863`, `nearestStaggered:3695`, `pickLock:3714`, `aimYaw`, `aimRanged`, `fire:3776`, the melee loop (`:4992`), Blink's strike, mines, bombs, clouds and `G.pending` (each keeps the level it was made on), `projUpdate`, `separate:6834`
- Test: `frontend/tests/t63.mjs`

**Interfaces:**
- Consumes: `shotMeets`, `e.lv`, `sees3`.
- Produces: `blowReaches(e, lo = -0.3, hi = 2.2) -> bool` (true when `!jumpOn()` or both on one level); `aimSlope(yaw, speed, from) -> number`, 0 for a target on the player's level; `explode(x, z, r, dmg, post, c, lv = G.player.y)`, which reaches `r` up and down.

- [ ] **Step 1: Write the failing test** `frontend/tests/t63.mjs` (smoke; enemies placed on blocks with `e.lv` set and held still):
  - "swings": the fighter's chain hits a husk on the same block, and one on a 1.3 m block from the floor, and not one on a 2.5 m block.
  - "shots": the ranger, locked or not, hits a husk on a 2.5 m block from the floor and one on the floor from the block; a slab between stops the arrow.
  - "one level as today": on the flat, a level arrow hits a rat and a piercing one hits three husks in line, and the damage of t6's `fight` for each class is the same with the jump on and off (`Math.random` seeded).
  - "bursts": a mage's burst on a 2.5 m block hits a husk on it, and not one on the floor 4 m below its middle.
  - "the lock": a fighter on the floor can lock a husk on a 6 m block in view, not one behind a slab, and the lock holds as the player climbs.
  - "execute": no prompt, and a light is a plain swing, for a staggered husk 2.5 m up and 2 m away.
  - "bodies": a jump into a husk is stopped by it, a jump over a rat is not; a player dropped on a brute's head is clear of it within 0.5 s, moved no more than 0.15 m in a step; two bodies 2.5 m apart in height do not push.
- [ ] **Step 2: Run** it; expected: FAIL. **Step 3: Implement.**
- [ ] **Step 4: Run** t63, then t6, t20, t21, t33 and t36, plain and with `JUMP=1`; expected: all passed.
- [ ] **Step 5: Commit** `feat: height counts when the player strikes`.

### Task 11: Enemies on their own level, cover, and course 8

**Files:**
- Modify: `frontend/src/03h_blocks.js`, `frontend/src/03i_course.js`, `frontend/src/06i_height.js`, `frontend/src/06j_course.js`, `frontend/src/07_render.js` (an enemy's root, shadow, eyes and effects at `e.lv + e.y`), `frontend/src/08_hud.js` (its bar and name); `frontend/src/06_game.js`: `makeEnemy` (`e.lv`), `setRoute`, `enemyUpdate`'s `w` and its six `w.los` calls to the player, `canSee`, `separate`'s `w.resolve(a, a.r)`
- Test: `frontend/tests/t64.mjs`

**Interfaces:**
- Produces:
  - `levelOf(w, lv) -> { fieldAt, resolve, los, route }`, cached on the world: `fieldFns` over a grid holding, at each point, the distance inside the ground at `lv` less every block that stands in a body's way there, true to -6 m outside. Returns `w` itself when `w.blocks` is empty. Moving blocks are left out.
  - `eWorld(e)`: `levelOf(G.world, e.lv)`. `eSees(e) -> bool`: `sees3` from the enemy's eyes to the player's chest.
  - `canReach(e) -> bool`: the bands meet, and `eWorld(e).fieldAt(p.x, p.z) >= e.r - reach`, `reach` the longest of its attacks.
  - State `"cover"`, `e.nrT` (seconds out of reach; does not count while `p.air`), `coverSpot(e) -> { x, z }`, `coverUpdate(e, dt)`; numbers `COVER = { after: 3, stay: 8, look: 14 }`.
  - Course `fight`, added to `genCourse` with its pad, way and dev button: a pen with blocks of 1.3 and 2.5 m, two husks, a brute and a spitter, made by `courseFoes()` on entry and on reset; `G.course.trap = { t, x, z }`, a slam every 4 s at the marked spot, warned for 1 s by the Warden's red ring and judged through `hurtPlayer(dmg, null, { dmg, px, pz, lv, ground: 0.4 })`.

- [ ] **Step 1: Write the failing test** `frontend/tests/t64.mjs` (smoke):
  - "round, not through": a husk on the floor reaches a player behind a 4 m wide block, and at no step is inside it.
  - "never off": a husk and a brute on a 2.5 m block, chased round, hit with every class's heavy and caught in a burst, never leave their level.
  - "cover": a husk that sees the ranger on a 2.5 m block enters `cover` after 3 s (within 0.2), is out of the player's sight within 6 s, goes home after 8 s, and returns to `chase` within 0.2 s of the player landing beside it; hit on the way it goes back to cover.
  - "nowhere to hide": with no spot out of sight it goes to the furthest point of its level.
  - "a spitter stays": it keeps shooting from the floor.
  - "flat ground": in cave 99 no enemy ever enters `cover` in 60 s of the t10 chase.
  - "the trap": jumped it does nothing, stood in it hurts.
  - "reset": leaving by a fall gives four living foes at their posts at full health.
- [ ] **Step 2: Run** it; expected: FAIL. **Step 3: Implement.** `coverSpot` takes the nearest grid point of the level within `COVER.look` that the player's eyes cannot see.
- [ ] **Step 4: Run** t64, t10, t12, t24, t25, t37 to t42 and t60; expected: all passed. Screenshot `t64-fight`.
- [ ] **Step 5: Commit** `feat: enemies keep to their level and take cover from a ledge`.

### Task 12: Class moves among blocks and over gaps

Notes: `player.md`, `hidden-classes.md`.

**Files:**
- Modify: `frontend/src/06_game.js`: `startExecute:3862`, `startBlink:3878`, `startGrapple:4144`, `useTool` (`rush`, `leap`, `:4498-4590`), the rift code (`:4549`, `:6375-6480`), `dropSpot`, the `blink`, `grapple` and `execute` states
- Test: `frontend/tests/t65.mjs`

**Interfaces:**
- Consumes: `standAt`, `blockRay`, `bodyMove`'s `edge`.
- Produces: `p.by` and `p.gy` (the height a Blink or Grapple ends at); each rift end's `y`.

- [ ] **Step 1: Write the failing test** `frontend/tests/t65.mjs` (smoke):
  - "stop at the edge": Rush, Leap Shot and an execution's step, aimed over an edge 2 m away, end on the block, and their charge or hit is spent as today.
  - "stopped by a block": Blink, Rush, Leap Shot, Grapple and a rift's far end never pass through a 0.5 m wall 3 m away.
  - "over a gap": Blink crosses a 5 m gap to the same level; with the far side 2 m lower it stops at the near edge, and where that is under 2 m it refuses with focus unspent.
  - "to a target": the Assassin blinks to, and the Enforcer grapples to, a brute on a 2.5 m block and ends on that block; with no standing room there both refuse with focus unspent.
  - "rifts": a pair across a 6 m gap carries the player, at each end's own height; an enemy passes only between ends on its own level.
  - "on the flat": t6's and t21's figures for these moves are the same with the jump on and off.
- [ ] **Step 2: Run** it; expected: FAIL. **Step 3: Implement.** Blink's scan keeps going over a gap and remembers the last `standAt` spot; only a wall or a block ends it.
- [ ] **Step 4: Run** t65, t6, t21 and t40; expected: all passed.
- [ ] **Step 5: Commit** `feat: class moves respect blocks and can cross gaps`.

### Task 13: The rigged Tanker's clips

Notes: `characters.md`, `frontend/tools/assets/README.md`.

**Files:**
- Modify: `frontend/tools/assets/recipes.mjs`, `frontend/tools/assets/sources.json` if a source is not listed, `frontend/assets/` (by `npm run assets` only), `frontend/src/07k_rig.js` (`RIG_CLIPS.tanker.states`, the root's height)
- Test: `frontend/tests/t50.mjs`, `frontend/tests/t47-assets.mjs`

**Interfaces:**
- Produces: clips `jump_start`, `jump_loop`, `jump_land` (UAL1) and `climb_up` (UAL2 `ClimbUp_1m`) in set `core`; states `air` (start, then the loop), `hang` (the climb's first frame held) and `climb` (length `JUMP.climb`); the landing clip plays over locomotion's legs for 0.2 s.

- [ ] **Step 1: Write the failing steps** in `t50.mjs` (`FIGS=rigged JUMP=1`): each of the three states is on a clip and not `rigFallback`; the rig's root is at `p.y` within 0.01 in each; hanging, both hands are within 0.15 m of the ledge's top.
- [ ] **Step 2: Run** it; expected: FAIL. **Step 3: Implement** by the recipe "add a clip for a move", then `npm run assets`.
- [ ] **Step 4: Run** t50, `node frontend/tests/t47-assets.mjs`, `npm run assets -- --check` (expected: exit 0), t51 and t53; take the contact sheet and look at all four clips.
- [ ] **Step 5: Commit** `feat: the rigged Tanker jumps, hangs and climbs`.

### Task 14: Words, notes and the whole check

**Files:**
- Modify: `frontend/index.tpl.html` (How to play), `docs/notes/height.md`, `input.md`, `touch.md`, `controller.md`, `world.md`, `player.md`, `enemies.md`, `zones.md`, `dev-menu.md`, `status.md` (backlog 7 and this branch's record), `README.md` (test table), `CLAUDE.md`, `TODO`
- Test: `frontend/tests/t54.mjs`

- [ ] **Step 1: Write the failing step** in t54: How to play has a Jump line naming the bound key, pad button and touch button only with the jump on, and Dodge's name follows its key in both.
- [ ] **Step 2: Implement** it, and write the notes: rules first, each number a first guess, known problems last. `CLAUDE.md` gains one rule that holds everywhere: height is asked only through the functions of `03h` and `06i`.
- [ ] **Step 3: Run everything**: every script in `CLAUDE.md`'s table in its mode, `node frontend/tests/t26-build.mjs`, `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`, and t54 to t65 with `JUMP=1`. Expected: all passed, but for the flaky checks `status.md` names, which must pass on a second run.
- [ ] **Step 4: Compare the release build** with `main`'s: open both at 905 by 412 and at 1280 by 720, and compare screenshots of the Controls screen, the hall and a fight. Expected: no difference but the build stamp.
- [ ] **Step 5: Commit** `docs: the jump, height and the test world`.
- [ ] **Step 6: Hand to the owner**: the plain build on keyboard, controller and phone, the frame test with its new scene, and the tuning line to send back. The feel is the owner's to pass; nothing goes live before that.
