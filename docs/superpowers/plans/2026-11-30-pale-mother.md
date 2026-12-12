# The Pale Mother Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Pale Mother, Glowcap Grove's boss: four stages, a new attack at each 25%, the bad trip. Then make the Grove live so D opens.

**Architecture:**
- **Her place.** She is a boss enemy (`EDEF.mother`, `EBEH.mother`) in a new behaviour file. She is spawned in the Grove's heart glade, which becomes `world.boss`.
- **Her stages.** They reuse the shared boss marks in `hitEnemy` (`def.marks`, `e.phase`, the roar), with three small shared additions:
  - a per-boss roar line;
  - per-stage timing;
  - a per-boss light.
- **The holds** get two new per-hold options for the swallow.
- **The bad trip.** Trip state lives in the host-copy files. Its drawing is uniforms in the existing lit shader, with figures enlarged on screen only. There is no new pass.

**Tech Stack:** Plain JavaScript concatenated into one scope, WebGL2 with the game's own renderer, Playwright/Chromium tests driven through `window.DF`.

**Spec:** `docs/superpowers/specs/2026-11-30-pale-mother-design.md`. The first branch's spec is `docs/superpowers/specs/2026-11-29-glowcap-grove-design.md`.

## Global Constraints

**Project rules:**
- **Read the notes.** Read CLAUDE.md, and the notes file for every system touched before editing it:
  - `grove.md`, `d-enemies.md` and `enemies.md` (all tasks);
  - `player.md` (holds);
  - `rendering.md` (Task 5);
  - `zones.md` and `score.md` (Task 6);
  - `dev-menu.md` (Task 6).
- **Build.** Run `node frontend/build.mjs` after every source change.
- **No trailers.** Commits carry no `Co-Authored-By` or `Claude-Session` trailers.
- **Notes.** Put what you learn or change in the system's notes file, in the same commit as the code.

**Code rules:**
- **The host copy.** Files matching `^0[1-6]` are also the co-op host copy. They hold no DOM, no `window`, and no name from a file of `07` on. `node frontend/tests/t26-build.mjs` checks this.
- **One scope.** Every `frontend/src/*.js` file is one scope. Declare each name once.
- **Damage and holds.**
  - Damage to her and her growths goes through `hitEnemy`, and to the player through `hurtPlayer`.
  - The swallow goes through `grabPlayer`.
  - Every enemy move goes through `eStep`. She never moves, so she never calls it.
- **Hooks.** Behaviour only she has is a hook in `EBEH`, not a branch in `enemyUpdate`.
- **Targeting.** New targeting or killing skips falling, hidden or aloft enemies, and respects `safe` and the training dummy.
- **Run state.** New per-run state is cleared in `resetRun()` and in `respawn`.
- **Hashes.** The cave's and the sewer's t22 hashes must not change. Only the Grove's GOLD may move.
- **The plain game.** With `DEV` and `NET` null this is the single-player game. A release build has no dev menu. Core never names `frontend/src/dev/`.
- **Phones.** No new full-screen pass, and no new DOM layer shown while unused.

**Rules for what she does (spec):**
- **The trip never lies about hits.** It never changes what can be hit or what hits. It never hides the player's own figure, the HUD or the touch controls.
- **Nothing dead gets back up.** Her fighters grow fresh from the floor.
- **No copied names.** No names from the D&D fungus article or from the series named in CLAUDE.md.

**Tests:**
- **How to run.** `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/tNN.mjs node frontend/test.mjs smoke`. Check each run's output for an "all passed" line, not the exit code.
- **Exports.** New functions a test calls must be added to `window.DF` (`frontend/src/09_main.js`, an explicit list).
- **Dev runs save nothing.** A test of a recorded clear starts with `DF.newRun(seed, "grove")`, not the dev menu.

## Review Focus

1. **A death while swallowed.** The respawn has no hold and no trip, her growths are gone, she is at full health in stage 1, and the swallow ring is hidden. Tested in Task 3.
2. **Leaving to the hall or the main menu with the trip high or the player held.** The hall draws with no trip (`uTrip` 0), and the swallow ring is hidden. Tested in Task 5.
3. **Her death with a lane in flight, the player held, or a growth still rising.**
   - The hold is freed.
   - The lanes are gone.
   - Every growth withers.
   - The exit opens and the trip fades.
   Tested in Task 4.
4. **Lock-on during the trip.**
   - A false shape is never locked, and never in `G.enemies`.
   - Lanes still form round the player when the lock turns the camera.
   Tested in Task 5.
5. **An execution or a heavy burst on a stage's mark.** One hit can never pass two marks, and no hit skips a stage. Tested in Task 2.

---

## File Structure

| File | Status | What it holds |
| --- | --- | --- |
| `frontend/src/05d_mother.js` | new | `makeMotherFig()`: her body; `EFIG.mother`; `EPOSE.mother` |
| `frontend/src/06h_mother.js` | new | Constants and behaviour: `MOTHER` (every first-guess number), `EDEF.mother`, `EBEH.mother`, her growths, the swallow, root lanes (`G.lanes`, `lanesUpdate`), the trip state (`G.trip`, `tripUpdate`, `tripSpike`, `tripAmount`), `motherReset`, `motherStage` |
| `frontend/src/06_game.js` | modify | Shared boss pieces (Task 1). Clears in `resetRun`/`respawn`. Calls `lanesUpdate`/`tripUpdate` in `update`. `heartUpdate` and its call removed (Task 2) |
| `frontend/src/03f_grove.js` | modify | `boss: hn`; the heart's spawns become her alone, facing the way in |
| `frontend/src/03b_hub.js` | modify | The Grove `live: true` (Task 6) |
| `frontend/src/02_gl.js` | modify | `uTrip`, `uTripHue` and `uTripDark` in `FS_LIT`; `R.trip(k, hue, dark)` |
| `frontend/src/07_render.js` | modify | Trip uniforms round each draw; enemies scaled on screen; her light; ghost draw call |
| `frontend/src/07e_motherfx.js` | new | Her fx: burst tell and puff, sweep cracks, the swallow's root, lane furrows, growths' rising dirt |
| `frontend/src/07f_trip.js` | new | Trip drawing helpers: `tripScale(e)`, `tripGhosts` (false shapes) |
| `frontend/src/08h_swallow.js` + `frontend/index.tpl.html` | new/modify | `#swallow`, the dim veined ring shown while she holds the player |
| `frontend/src/07c_coopclient.js` | modify | The roar line from the def (Task 1) |
| `frontend/src/dev/10_dev.js` | modify | `DEV_BOSSES` gains the Grove; a stage control |
| `frontend/tests/t41.mjs` | new | The shared pieces and her fight (Tasks 1–4) |
| `frontend/tests/t42.mjs` | new | The trip (Task 5) |
| `frontend/tests/t43.mjs` | new | D opens (Task 6) |
| `docs/notes/*.md`, `README.md`, `CLAUDE.md` | modify | Per task as below |

---

### Task 1: Shared boss pieces and the hold's new options

**Files:**
- Modify:
  - `frontend/src/06_game.js`: the phase block in `hitEnemy` (~3230-3261), `tm`/`spdMul` (~5488), `grabPlayer` (~3472) and `heldUpdate` (~3550-3591);
  - `frontend/src/07c_coopclient.js:~1061`;
  - `frontend/src/07_render.js:~643-653`.
- Test: `frontend/tests/t41.mjs` (create).

**Interfaces:**
- Produces:
  - `def.lines`: an optional `{ [phase]: string }`. The roar says `def.lines[e.phase]` if set, else "The Warden burns hotter" (unchanged for the Warden).
  - The co-op client's roar line reads `e.def.lines` the same way. `WARDEN2.lines` keeps priority for `def.duo`.
  - `def.stageTm`: an optional array indexed by `e.phase - 1`. Where `tm` is made, `tm = d.stageTm ? d.stageTm[e.phase - 1] : (e.phase >= 2 ? 0.85 : 1)`. `spdMul` is unchanged.
  - `def.light`: an optional `[r, g, b]` for the boss's point light. If unset, `[1, 0.3, 0.15]` as now.
  - `grabPlayer(e, { ..., press, limit })`. Two new options:
    - `press` (number, s): what one dodge press adds to the hold's clock while struggling works. Default `HOLD.mash`.
    - `limit` (number, s): when the hold ends while struggling works. Default `HOLD.max`.
    - `max` and `mash` keep their exact meanings, so the co-op Warden's seize is unchanged.

- [ ] **Step 1: Write the failing tests** in `frontend/tests/t41.mjs`, in t40's step style. Each runs in the Grove or the cave via `DF.newRun`.
  - `step("a boss's own roar line")`:
    - Put a test boss def `Object.create(EDEF.warden)` with `lines: {2: "Test stirs"}` in `G.edef`.
    - Hit it past 50%.
    - The last `say` text is "Test stirs".
    - The plain Warden still says "The Warden burns hotter".
  - `step("per-stage timing")`:
    - With `stageTm: [1, 0.85, 0.72, 0.61]` on a boss in phase 3, its next wind lasts `a.wind * 0.72` (± one step).
    - The Warden in phase 2 still winds at `a.wind * 0.85`.
  - `step("a hold's press and limit")`:
    - `grabPlayer(e, { dps: 0, tx, tz, speed: 0, press: 0.175, limit: 5 })` held with no presses ends at 5 s ± 1 step.
    - With a press every 0.25 s it ends between 2.2 s and 3.2 s.
    - A hold with neither option ends at 2 s as before.
  - `step("the Warden's co-op seize keeps its meaning")`: `grabPlayer` with `max: 3, mash: () => false` ends at 3 s, and a press adds nothing.
- [ ] **Step 2: Run it to see it fail.** Run `SCRIPT=$PWD/frontend/tests/t41.mjs node frontend/test.mjs smoke`. Expected: the four steps FAIL (an undefined line, a wrong wind, ends at 2 s).
- [ ] **Step 3: Implement the four shared pieces** as in Interfaces.
  - In `heldUpdate`, the press adds `h.press ?? HOLD.mash`.
  - The end test is `h.t >= (can ? (h.limit ?? HOLD.max) : h.max)`.
- [ ] **Step 4: Run t41, then the regressions.** Run t41, t24 (holds), t25 (Sluicejaw), t32 (the Warden for two), `node frontend/tests/coop-warden.mjs`, `node frontend/tests/t26-build.mjs`. Expected: all passed or exit 0.
- [ ] **Step 5: Notes and commit.**
  - `enemies.md` ("The boss"): `lines`, `stageTm`, `light`.
  - `player.md` (holds): `press`, `limit`.
  - README row for t41: "the Pale Mother's fight".
  - Commit: `feat: a boss's own roar line, stage timing and light, and a hold's press and limit`.

---

### Task 2: The Pale Mother in the heart: body, place, stages, burst and sweep, death and exit

**Files:**
- Create: `frontend/src/05d_mother.js`, `frontend/src/06h_mother.js`, `frontend/src/07e_motherfx.js`.
- Modify:
  - `frontend/src/03f_grove.js` (~397-399 the heart's pack, ~544 `boss`);
  - `frontend/src/06_game.js` (remove `heartUpdate` ~3089-3098 and its call ~6812);
  - `frontend/src/07_render.js` (her light from `def.light`; call `drawMotherFx()` beside `drawGroveFx()` ~1262);
  - `frontend/tests/t38.mjs`, `frontend/tests/t40.mjs`, `frontend/tests/t22.mjs` (the Grove's GOLD).
- Test: `frontend/tests/t41.mjs`.

**Interfaces:**
- Consumes: Task 1's `lines`, `stageTm` and `light`.
- Produces:
  - **`MOTHER`** holds every number below. These are first guesses, keep them in one object:
    - body radius `r: 2.2`, `top: 4.2`, turning `turn: 0.6` rad/s;
    - `marks: [0.75, 0.5, 0.25]`, `stageTm: [1, 0.85, 0.72, 0.61]`, roar `roarT: 1.0`;
    - `light: [0.45, 1, 0.8]` (the Grove's teal).
  - **`EDEF.mother`**, added at load time as `EDEF.puffer` is, so `rankDefs` scales it:
    - `name: "The Pale Mother"`, `hp: 900`, `poise: 2`, `boss: true`, `arena: true`;
    - `fell: "THE PALE MOTHER FALLS"`;
    - `marks`, `stageTm`, `roarT` (per phase, 1.0), `light`;
    - `lines: {2: "Her brood stirs", 3: "The Pale Mother hungers", 4: "The roots wake"}`;
    - `atks`:
      - `burst: {kind: "burst", wind: 1.0, act: 0.3, rec: 0.9, dmg: 8, r: 2.2, reach: 16, trig: 16}`;
      - `sweep: {kind: "sweep", wind: 0.8, act: 0.25, rec: 0.8, dmg: 9, reach: 4.5, trig: 5}`.
    - Tasks 3 and 4 add more `atks`, each with `from`.
  - `EBEH.mother`:
    - `chase(e, dt, c)` turns her toward the player at `MOTHER.turn` and returns true, so she never moves.
    - `step` handles the reset (below).
    - `act` judges `burst` and `sweep`.
    - `hit` refuses all damage while `e.state === "roar"`.
    - `hpFloor(e)` returns `e.def.hp * e.def.marks[e.phase - 1] - 0.01` while `e.phase < 4`, else 0.
    - `death` withers her growths and clears the lanes (Tasks 3 and 4 fill these in).
  - `motherReset(e)`: full `hp`, `phase` 1, `state` `"idle"`, not aware, at her home spot and yaw. It also withers her growths, clears `G.lanes`, releases a hold she has, and sets `G.bossSeen = false`. The `step` hook calls it when `e.state === "return" || !G.inBoss || !c.alive`, unless she is already idle and unaware.
  - `motherOf()`: the live mother in `G.enemies`, or null.
  - **`motherStage(n)`** (core), for n of 1 to 4. It sets the live mother's `hp` to just under `def.hp × marks[n - 2]` (or to `def.hp` for 1) and runs the phase change as `hitEnemy` would, so her roar, line and attack follow. It returns her phase. Tests use it from Task 3 on, and the dev menu uses it in Task 6.
  - **The start of the trip's state.**
    - `G.trip = {base: 0, spike: 0, k: 0}` is declared in `G` and cleared in `resetRun` and `respawn`.
    - `tripSpike()` adds `MOTHER.spike` (0.4) to `spike`, capped so that `k ≤ 1`, and does nothing in god mode.
    - Task 5 adds the rest of the trip.
  - `genGrove`:
    - returns `boss: hn` (the heart node, `kind` still `"heart"`, `r` 15);
    - the heart's spawns are one `{type: "mother", x: hn.x, z: hn.z, yaw: <toward the previous path node>, node: hn.id, kind: "boss"}`, pushed last as the cave's Warden is;
    - `heart` stays.

- [ ] **Step 1: Rewrite the first branch's heart steps.**
  - **t38:**
    - "path ends at the heart": `w.boss === hn` (the heart node), kind `"heart"`.
    - "spawns stand on open floor...": the heart holds exactly one spawn, `mother`. Drop the heart-pack and heart-hardest checks, and add `mother` to the allowed types.
    - Replace "the exit opens when the heart's visible pack is dead" and "a Grove run is not a clear" with `step("her death opens the exit")` (Step 2 below holds the assertions).
    - The `grove_heart` shot moves her off as before.
  - **t40:** keep `w.heart = null` in `arenaOf`, and also set `G.world.boss = null` there so `G.inBoss` stays false in its arenas.
- [ ] **Step 2: Write the failing tests** in `frontend/tests/t41.mjs`.
  - `step("she is in the heart and never moves")`:
    - The Grove (seeds 1, 7, 99) has one `mother` at `w.boss`.
    - After 10 s awake with the player circling at 8 m, her `x`/`z` are unchanged.
    - Her yaw turns no faster than 0.6 rad/s.
  - `step("D's table makes her 1125")`: `e.hp === 1125`.
  - `step("the marks hold her health")`:
    - One `hitEnemy(e, 5000)` leaves her in phase 2 with `hp` just under 0.75 × `def.hp`.
    - A second leaves phase 3, a third phase 4, a fourth kills her.
    - An execution (`src: "exec"`) at the mark does the same.
    - **Review Focus 5:** no hit passes two marks.
  - `step("no damage during her roar")`: a hit in `"roar"` takes no health.
  - `step("each stage shortens her timing")`: her burst's wind in phases 1 to 4 is `1.0 × 0.9 × [1, 0.85, 0.72, 0.61]` (D's wind 0.9).
  - `step("spore burst: hit, guard, dodge, stalk")`:
    - **Plain hit:** hurts, blots ≥ 1, and calls `tripSpike` (`G.trip.spike > 0`; Task 5 adds the rest, here only the call).
    - **Guard facing her:** no blots.
    - **Dodge in the act:** no hurt.
    - **Stalk:** with a stalk between her and the target spot, no hurt.
  - `step("root sweep hurts close in and not out")`: a hurt at 3 m and none at 6 m. A dodge in its act takes none.
  - `step("leaving resets her")`: knock her to phase 3, walk the player out past `r + bossPad`, and she is back at `def.hp`, phase 1, idle.
  - `step("her death opens the exit and clears the run")`:
    - Use `DF.newRun(3, "grove")` with `resetCleared()`, then kill her.
    - `G.bossDead`, `G.gate` at her spot, "THE PALE MOTHER FALLS" said.
    - Step in: `G.state === "win"`, `gateCleared("grove")`, and one new record with `gate: "grove", rank: "D"`.
  - `step("the boss bar shows three notches")`: `#boss .mk` count is 3.
- [ ] **Step 3: Run t41.** Expected: the new steps FAIL (no `mother` type).
- [ ] **Step 4: Implement.**
  - **Her body** (`05d`): a pale bell cap with a skirt of gills, a thick stalk and roots spreading at its foot, built from primitives with `finishFigure`. It provides `headN`, `eye`, `rim`, `weapon` (the cap's vent, for the wind glow) and `core` (a vein glow).
  - **Her behaviour** (`06h`), with `EPOSE.mother` swelling the cap in a burst's wind.
  - **Her fx** (`07e`): the burst's swelling vent and its puff at the target spot (reuse `drawClouds`' look), and the sweep's ring of cracks in its wind.
  - **Removals and wiring:**
    - Remove `heartUpdate` and its call.
    - Her light comes from `def.light`.
    - Add `motherOf`, `motherReset` and `MOTHER` to DF.
  - **Hashes:** update only the Grove's GOLD in t22.
- [ ] **Step 5: Run t41, t38, t40, t22, t25, t26-build.** Expected: all passed, and t22's cave and sewer hashes unchanged.
  - Look at the new shots `t41-mother` (her in the heart, awake), `t41-burst` and `t41-sweep`. She reads clearly as a boss, and her veins are teal, not red.
- [ ] **Step 6: Notes and commit.**
  - `grove.md`: the heart is now her chamber, and the exit is `bossFell`'s.
  - `d-enemies.md`: a new "The Pale Mother" section with her def, hooks, marks and reset.
  - Commit: `feat: the Pale Mother in the heart, her stages, burst and sweep`.

---

### Task 3: Her growths and the swallow

**Files:**
- Modify: `frontend/src/06h_mother.js`, `frontend/src/07e_motherfx.js`, `frontend/src/06a_score.js` (only if a growth needs a flag there), `frontend/index.tpl.html`.
- Create: `frontend/src/08h_swallow.js`.
- Test: `frontend/tests/t41.mjs`.

**Interfaces:**
- Consumes:
  - Task 1's `grabPlayer` `press` and `limit`;
  - Task 2's `EDEF.mother`, `EBEH.mother` and `motherReset`.
- Produces:
  - **Growths.** `atks.grow: {kind: "grow", from: 2, wind: 1.2, rec: 1.0, trig: 40}`.
    - In its act she raises growths until the stage's cap, `MOTHER.growCap[e.phase]` = `[0, 0, 2, 3, 4]`.
    - Types are drawn by weight: puffer 0.45, crawler 0.4, wailcap 0.15.
    - Each stands 5 to 10 m from her on open floor (`w.fieldAt`), and at least 2.5 m from the player.
    - Made with `makeEnemy`, each has `grown: true`, `mom: e` and `inArena: true`.
    - It is `safe` and `rise = MOTHER.rise` (1.0 s) while rising. Then `safe` is cleared and `alertE(g, true)`.
    - Her `step` ticks `rise`.
  - `motherWither(e)`: every `o.mom === e && o.grown` becomes `dead: true, gone: true, state: "dead", hidden: true`, filtered out of `G.enemies`. It gives no kill, score or `death` hook (the `crocClearBloats` pattern).
  - **The swallow.** `atks.swallow: {kind: "swallow", from: 3, wind: 1.5, rec: 1.2, reach: 12, trig: 12}`.
    - At wind start she stores the target spot (`e.sw = {x, z}`, the player's spot).
    - In the wind, a root grows from her toward that spot.
    - In act, if the player is within `MOTHER.swallowW` (1.0 m) of the segment from her to `e.sw` and not in i-frames, she calls `grabPlayer(e, {dps: 4, tx: e.x, tz: e.z, speed: 7, press: 0.175, limit: 5})`. On success her state is `"hold"`.
  - **Healing.** While `p.hold && p.hold.by === e` and the player is within `MOTHER.r + 1` of her, she heals `0.03 × def.hp` a second. It is capped at `def.hp × (phase === 1 ? 1 : marks[phase - 2]) - 0.01`.
  - **The hold's step.** Her `step` keeps `e.state === "hold"` while she holds, the grabber's way, and returns her to `rec` when the hold ends.
  - **`#swallow`:** a full-screen element between `#blots` and `#hud`. It is a dim ring with veins (CSS radial and conic gradients), and the middle 40% stays clear round the player's figure.
    - `drawSwallow()` in `08h` sets `hidden` unless the player is held by a mother and within `MOTHER.r + 1` of her.
    - It is called where `drawBlots` is.

- [ ] **Step 1: Write the failing tests** in `frontend/tests/t41.mjs`.
  - `step("growths come with stage 2 and keep the cap")`:
    - Phase 1: none in 20 s.
    - Phase 2 (via `motherStage(2)`): at most 2 alive at once over 30 s, then 3 in phase 3 and 4 in phase 4.
    - Every growth is a puffer, crawler or wailcap, with `grown`, `inArena`, and no `slot`.
  - `step("a rising growth cannot be hit or hit back")`: in its first 1.0 s, `hitEnemy` takes nothing and it never attacks. After that, both work.
  - `step("growths pay no score but keep the meter")`: a hit on one leaves `score` unchanged and the meter at 1. A kill pays no bonus.
  - `step("growths wither when she resets or dies")`: on `motherReset` and on her kill, none are left in `G.enemies`, `G.kills` is unchanged by the wither, and no spore cloud appears.
  - `step("the swallow: tell, dodge, step out")`:
    - Phase 3. A player standing still is seized (`p.state === "held"`, `p.hold.by === e`).
    - Stepping 2 m sideways in the wind: not seized.
    - Dodging in the act: not seized.
  - `step("inside her: heals, hurts, the ring shows")`:
    - Held with no presses: the hold lasts 5 s ± 1 step, the player takes about 4/s, and she heals 3%/s.
    - She is never above `0.5 × def.hp - 0.01` in phase 3.
    - `#swallow` is shown while inside and hidden after.
  - `step("struggling frees in 2 to 3 s")`: a press every 0.25 s ends the hold between 2.2 s and 3.2 s.
  - `step("god mode is never swallowed")`: with `DEV.god`, `grabPlayer` refuses.
  - `step("a death while swallowed")` (**Review Focus 1**): kill the player while held, then `respawn`. Expect:
    - `p.hold` null, `p.state` not held;
    - no growths;
    - she is at `def.hp`, phase 1;
    - `#swallow` hidden;
    - `G.trip.k === 0` (Task 5 makes this meaningful).
- [ ] **Step 2: Run t41.** Expected: the new steps FAIL.
- [ ] **Step 3: Implement as in Interfaces.**
  - Her fx: the swallow root (`R.ribbon` along the floor, thick and dark with pale tips), and the rising dirt round a growth.
  - DF gains `motherWither`.
- [ ] **Step 4: Run t41, t24, t33 and t36 (the Healer's guardian with new enemies), and `node frontend/tests/t26-build.mjs`.** Expected: all passed.
  - Look at `t41-growths`, `t41-swallow-tell` and `t41-swallow-inside`. Also `t41-swallow-inside` with `DEVICE=iphone-se`: the player's figure, the HUD and the controls stay clear of the ring.
- [ ] **Step 5: Notes and commit.**
  - `d-enemies.md`: growths, swallow, wither.
  - `score.md`: growths are non-paying, as rats.
  - `player.md`: the swallow is the first hold to pass `press`/`limit`.
  - Commit: `feat: the Pale Mother's growths and her swallow`.

---

### Task 4: Root lanes

**Files:**
- Modify: `frontend/src/06h_mother.js`, `frontend/src/07e_motherfx.js`, `frontend/src/06_game.js` (`G.lanes` in `G`, `resetRun`, `respawn`; `lanesUpdate(dt)` called in `update` beside `cloudsUpdate`).
- Test: `frontend/tests/t41.mjs`.

**Interfaces:**
- Consumes: Task 2's mother.
- Produces:
  - **The attack.** `atks.lanes: {kind: "lanes", from: 4, wind: 1.0, rec: 1.0, trig: 40, dmg: 10}`.
    - At wind start she stores the target spot `P` (the player's spot) and the camera's yaw.
    - At act she calls `laneWave(e, P, yaw)`.
  - **`laneWave(e, P, yaw)`** pushes four lanes onto `G.lanes`, each `{x0, z0, dx, dz, s, len, w, t, hit: false, by: e}`.
    - **Start:** `P + d × 12` for `d` in forward `(sin yaw, cos yaw)`, back, right `(-cos yaw, sin yaw)` and left.
    - **Direction:** `-d`, toward `P`.
    - **Width:** `w` is 1.0.
    - **Length:** `len` is 12, cut short where `w.los` from the start toward `P` fails (lanes stop at walls and stalks).
    - **Speed:** `s = 10 + min(4, e.t4 × 0.2)` m/s, where `e.t4` is seconds since she entered phase 4.
  - **The second wave.** Once `e.t4 > 15`, `laneWave` also arms a second wave 0.8 s later. It is aimed at the player's spot at that moment, with the camera's yaw then.
  - **`lanesUpdate(dt)`** advances each lane's head.
    - **A hit.** When the player is within `w / 2 + 0.4` of the head and the lane has not hit, it calls `hurtPlayer(dmg, null, {dmg, px: head.x, pz: head.z})` once (`hit = true`). An i-frame dodge returns "none".
    - **Removal.** A lane is removed once its head passes `len`.
    - **Her death.** All lanes are removed when `by` is dead or reset.
  - **Clears.** `G.lanes = []` in `resetRun` and `respawn`.

- [ ] **Step 1: Write the failing tests** in `frontend/tests/t41.mjs`.
  - `step("lanes come with stage 4 only")`: none in phases 1 to 3 over 30 s each. They come in phase 4.
  - `step("four lanes from four sides")`:
    - Fire one wave with `cam.yaw = 0.7`.
    - The four start points lie 12 m from `P` (or nearer where walls cut them) along forward, back, right and left of that yaw.
    - Each moves toward `P`.
  - `step("standing still is hit, stepping out is not")`:
    - Standing at `P`: hurt once per lane that reaches it, and not more.
    - Stepping 2 m diagonally in the wind: no hurt.
  - `step("a dodge carries through")`: a dodge timed as a lane arrives takes no hurt.
  - `step("faster and two waves later in the stage")`:
    - At `t4 = 0` the speed is 10. At `t4 = 20` it is 14, and a second wave of four follows 0.8 s later, aimed at the player's new spot.
  - `step("walls stop them")`: on a seed with a stalk on a lane's line, that lane's `len` is under 12 and it never reaches past the stalk.
  - `step("her death mid-attack")` (**Review Focus 3**). With a lane in flight, the player held (phase 3 swallow, then `e.phase = 4`) and a growth rising, kill her. Expect:
    - `G.lanes.length === 0`;
    - `p.hold` null;
    - no growths;
    - `G.gate` set.
  - `step("lanes form round the player under a lock")` (**Review Focus 4**): with the lock on her, the four lanes are still aligned with `cam.yaw` and meet at `P`.
- [ ] **Step 2: Run t41.** Expected: the new steps FAIL.
- [ ] **Step 3: Implement as in Interfaces.**
  - Fx: in the wind, four furrows bulge along the floor at the start points (an `R.ribbon` strip, raised ripple sprites). A moving lane is a ripple head with roots breaking the surface behind it, like the crawler's ripple scaled up.
  - DF gains `laneWave` and `lanesUpdate`.
- [ ] **Step 4: Run t41, t40, t25 and `node frontend/tests/t26-build.mjs`.** Expected: all passed. Look at `t41-lanes-tell` and `t41-lanes-run`: the four lines read clearly toward the player.
- [ ] **Step 5: Notes and commit.** `d-enemies.md`: lanes. Commit: `feat: the Pale Mother's root lanes`.

---

### Task 5: The bad trip

**Files:**
- Modify:
  - `frontend/src/06h_mother.js` (trip state);
  - `frontend/src/06_game.js` (`G.trip` in `G`, `resetRun`, `respawn`; `tripUpdate(dt)` called in `update`);
  - `frontend/src/02_gl.js` (uniforms and `R.trip`);
  - `frontend/src/07_render.js` (the draw order);
  - `frontend/src/09_main.js` (DF).
- Create: `frontend/src/07f_trip.js`.
- Test: `frontend/tests/t42.mjs` (create).

**Interfaces:**
- Consumes: Task 2's `motherOf()`, `G.trip` and `tripSpike()`.
- Produces:
  - **`G.trip = {base, spike, k}`**, from 0 to 1.
    - `tripUpdate(dt)` moves `base` toward `MOTHER.tripBase[phase]` = `[0, 0.15, 0.35, 0.55, 0.75]` while she is alive and aware and `G.inBoss`. Otherwise it moves toward 0 over `MOTHER.tripFade` (2 s).
    - `spike` falls by `0.4 / MOTHER.spikeLife` (4 s) a second.
    - `k = min(1, base + spike)`.
    - It is 0 unless `G.state === "play"`.
  - `tripSpike()` is Task 2's.
  - **`tripAmount()`** returns `G.trip.k`.
  - **Shader uniforms in `FS_LIT`** (`02_gl.js`, shared by `litPlain` and `litSee`): `uTrip`, `uTripHue` (radians) and `uTripDark`, applied to `c` before the tone map.
    - **Hue:** rotate by `uTripHue × uTrip`.
    - **Saturation:** raise by `0.5 × uTrip`.
    - **Darkening:** multiply by `1 - 0.6 × uTripDark`.
    - All are 0 in `begin()`.
  - **`R.trip(k, hue, dark)`** sets the three uniforms of the bound `lit` program. It is valid between `begin()` and `end()`.
  - **`07f`:**
    - `tripHue(t)` is `0.9 + 0.35 × sin(t × 0.3)`. Under `G.rm` it is the constant 0.9.
    - `tripScale(e, k)` is `1 + 0.4 × k × (0.85 + 0.15 × sin(t × 3 + seed))`. Under `G.rm` it is `1 + 0.4 × k`.
    - **`tripGhosts`** is a list of `{type, x, z, yaw, t}`, at most 3, each living 1.2 s.
      - **Spawning.** One is spawned when `k > 0.3 && !G.rm` at a world spot 6 to 14 m from the camera. Its screen x must lie outside the middle third (`|sx - 0.5| > 1/6`, checked with `R.toScreen`).
      - **Look.** Each is drawn with a cached `makeEnemyFig(type)` of a Grove type, at `dark` 1, shrinking out over its last 0.4 s.
      - **Never game state.** Ghosts are never in `G.enemies` and make no sound.
  - **Render order** (`07_render`). `k` is `tripAmount()`.
    - World: `R.trip(k, hue, 0)`.
    - The player and mates: `R.trip(0, 0, 0)`.
    - Enemies: `R.trip(k, hue, 0.45 × k)`. Each root's `s` is set to `tripScale` × its `o.sc` around `R.drawNode`, then restored. Never write `o.sc`.
    - Eye sprites: alpha × `(1 + k)`.
    - Ghosts: drawn after the enemies.
    - Every other `drawNode`: `R.trip(k, hue, 0)`.

- [ ] **Step 1: Write the failing tests** in `frontend/tests/t42.mjs`.
  - `step("the base steps with her stage")`: awake in her chamber, `G.trip.base` settles at 0.15, 0.35, 0.55 and 0.75 in phases 1 to 4.
  - `step("a burst spikes it and it fades")`:
    - A hit adds 0.4.
    - After 4 s the spike is 0.
    - Two hits in phase 4 give `k === 1` (the cap).
  - `step("it fades on leaving, her death and a death")`: each takes `k` to 0, within 2 s or at once for `respawn`.
  - `step("figures grow on screen only")`: at `k = 1` (set `G.trip.spike`), for a puffer:
    - its drawn root `s` is about 1.4 × `o.sc` (within the pulse);
    - `o.sc` is unchanged;
    - `hitEnemy` reaches it at its true radius and not at 1.3× of it;
    - its name tag's screen height is unchanged.
  - `step("the player is drawn true")`: during the player's draw, `uTrip` reads 0 (record it through a DF hook or `R`'s last values).
  - `step("false shapes stay at the edges and are never targets")` (**Review Focus 4**):
    - Over 10 s at `k = 1`, every ghost's screen x satisfies `|sx - 0.5| > 1/6`.
    - None is in `G.enemies`.
    - The lock never picks one.
    - The minimap's enemy list is unchanged.
  - `step("reduced motion's trip")`: with `DF.setRM(true)`, there are no ghosts, the hue is constant over time and the scale does not pulse.
  - `step("the hall and the menu draw no trip")` (**Review Focus 2**): with `k = 1` and the player held, `enterHub()` gives `uTrip` 0 on the next frame and `#swallow` hidden. The same holds for Exit to main menu.
  - `step("god mode takes no spike")`.
  - **Shots:**
    - `t42-stage1` to `t42-stage4` (her chamber at each base);
    - `t42-spike`;
    - `t42-rm` (reduced motion);
    - `t42-phone` (`DEVICE=iphone-se`, `k = 1`). The HUD, the controls and the player's figure must be true.
- [ ] **Step 2: Run t42.** Expected: FAIL.
- [ ] **Step 3: Implement as in Interfaces.** DF gains `tripUpdate`, `tripSpike`, `tripAmount` and `tripGhosts`.
- [ ] **Step 4: Run t42 (plain and `DEVICE=iphone-se`), t41, t9, t38, t36 and `node frontend/tests/t26-build.mjs`.** Expected: all passed.
  - Look at every `t42-*` shot. Colours warp more with each stage, enemies look larger and darker, and the player looks normal. The cave and the hall (t9's shots) look exactly as before.
- [ ] **Step 5: Notes and commit.**
  - `rendering.md`: the trip uniforms and the draw order.
  - `grove.md`: the trip.
  - README row for t42.
  - Commit: `feat: the bad trip`.

---

### Task 6: D opens, the dev menu, and the project's record

**Files:**
- Modify:
  - `frontend/src/03b_hub.js:37` (`["D", "grove", "Glowcap Grove", true]`);
  - `frontend/src/dev/10_dev.js` (`DEV_BOSSES`, a stage control);
  - `frontend/src/09_main.js` (DF);
  - `frontend/tests/t8.mjs`, `frontend/tests/t22.mjs`, `frontend/tests/t35.mjs`, `frontend/tests/t28.mjs`, `frontend/tests/coop-host.mjs`.
- Docs: `CLAUDE.md` ("Where the project stands"), `docs/notes/status.md`, `zones.md`, `dev-menu.md`, `README.md`.
- Test: `frontend/tests/t43.mjs` (create).

**Interfaces:**
- Consumes: Tasks 2 to 5, and Task 2's `motherStage(n)`.
- Produces:
  - **The dev menu:**
    - `DEV_BOSSES` gains `["grove", "The Pale Mother"]`.
    - Beside it go four buttons, `[data-dev-stage="1".."4"]`, calling `motherStage`.

- [ ] **Step 1: Fix the tests that pin D sealed** for a live Grove.
  - **t8 "D stays sealed with E cleared":** D's mouth now opens with E cleared, and the Grove's arch is open while the other three of D are sealed. Rename the step to match.
  - **t22:**
    - The live list is `"cave,sewer,grove"`.
    - "D stays sealed ... while D has no live gate": sealed with nothing cleared, open with E cleared.
    - "killing the cave's boss ... says a new gate has opened": it now says it with no toggling.
  - **Toggles in t35, t28 and coop-host:** where they set `grove.live` and put it back to `false`, put it back to its value before the step.
- [ ] **Step 2: Write the failing tests** in `frontend/tests/t43.mjs`.
  - `step("the Grove is live")`: `gateDef("grove").live === true`.
  - `step("D opens once an E gate is cleared")`:
    - With `resetCleared()`: `rankOpen("D") === false`.
    - After `clearGate("cave", cls)`: true, `archOpen(gateDef("grove")) === true`, and `rankOpen("D", true) === false` (co-op).
  - `step("clearing the Grove records it")`: run her death as in Task 2's step from `newRun`. `gateCleared("grove")` holds and the record's `rank` is `"D"`.
  - `step("the library shelves the Grove's book")`: after the record, `hubBooks(runsAll())` holds a book on D's set at board 2.
  - `step("the ledger names the Grove")`: `gateName("grove") === "Glowcap Grove"`, and the ledger's chips include it.
  - `step("the dev menu jumps to her and sets her stage")`:
    - `devBoss("grove")` starts at the last rest point facing `world.boss`.
    - `motherStage(3)` gives phase 3 with the swallow allowed.
    - Nothing is saved.
  - **Shot:** `t43-hall-d-open` (the hall with D's corridor open).
- [ ] **Step 3: Run t43 and the fixed tests.** Expected: t43 FAILS until Step 4.
- [ ] **Step 4: Implement.**
  - The Grove `live: true`, the dev menu entries, and DF.
  - **Docs:**
    - `CLAUDE.md`'s "Where the project stands": the Grove is built and live, D is open, the Pale Mother. Keep the rest.
    - `status.md`: this branch's record and next steps (the owner's playtest of the Grove and her, then the twist layer).
    - `zones.md`: D opens.
    - `dev-menu.md`: the stage buttons.
    - README rows for t43.
- [ ] **Step 5: Run the full check.** t8, t9 (`hub`, and `DEVICE=iphone-se`), t22, t26 (`hub`), t28, t30 (`title`), t34, t35 (`hub`), t38, t40, t41, t42, t43, `node frontend/tests/t26-build.mjs`, `node frontend/tests/coop-host.mjs`. Expected: all passed or exit 0. Look at `t43-hall-d-open`.
- [ ] **Step 6: Commit.** `feat: D opens with the Grove live, and the Pale Mother in the dev menu`.
