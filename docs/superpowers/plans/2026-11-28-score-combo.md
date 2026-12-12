# Score and combo Implementation Plan (stage 1 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hitting enemies earns a score with a combo multiplier, shown on the HUD under the health bars with a tier-up animation, and in co-op each player sees both scores.

**Architecture:** A new core file `frontend/src/06a_score.js` holds the rules and the per-run state `G.run`. Three existing choke points call into it: `hitEnemy`, `kill` and `hurtPlayer`. The HUD reads `G.run` each frame and animates on a counter the core bumps. In co-op each page scores its own player and its score rides in the player record both ways; the host scores nothing.

**Tech Stack:** Plain JS concatenated by `frontend/build.mjs`, Playwright tests through `frontend/test.mjs`, Node tests for the co-op host and wire.

**Spec:** `docs/superpowers/specs/2026-11-28-score-combo-library-design.md` (stage 1). Stages 2 and 3 are `2026-11-28-run-records-ledger.md` and `2026-11-28-library.md`.

**Branch:** `feat/score-combo`, from `main`.

## Global Constraints

- Read the notes file for every system before editing it: `player.md`, `enemies.md`, `d-enemies.md`, `zones.md`, `coop.md`, `touch.md`, `rendering.md`, `dev-menu.md`. `node frontend/build.mjs` after every source change.
- Files `01` to `06` are the co-op host copy: no DOM, and no name from a file of `07` on. `frontend/src/06a_score.js` is in it. Every function it exports does nothing when `NET && NET.host`.
- A name is declared once across `frontend/src/`. New names here: `SCORE`, `runFresh`, `chainLen`, `tierNeed`, `scoreHit`, `scoreKill`, `scoreHurt`, `scoreBreak`, `scoreUpdate`, `scoreFighting`, `G.run`, `G.lastRun`, `G.atkN`, `e.slot`, `p.atk`, `p.score`, `p.tier`.
- `SCORE = { pts: 10, kill: 0.5, boss: 1, drain: 5, near: 30 }`. Every number is a first guess and lives only there.
- Tier `k` is the multiplier `2 ** k`. With `N = chainLen(cls)`, tier `k` needs `N * (2 ** k - 1)` hits. The Assassin's `N` is 4 and every other class's is 3.
- Message copy, exact: `COMBO ×4` (the multiplier reached) and `COMBO BROKEN`. HUD copy, exact: `SCORE`, `ALLY`, `HITS`, `NEXT ×8 AT 28`.
- New per-run state is cleared in `resetRun()`.
- The notes go in the same commit as the code. A new notes file `docs/notes/score.md` gets a row in `CLAUDE.md`'s table and `frontend/tests/t33.mjs` a row in `README.md`'s test table.
- Never commit a plain plaque code. No Claude trailers in commits.

## Review Focus

- A shot that lands over several steps (a shotgun volley, a piercing arrow through two enemies) is one combo hit, not one per step. (Task 1 test.)
- A boss whose health floor makes a hit take nothing still counts the hit and fills the meter, so the meter does not drain while the player is landing blows. (Task 1 test.)
- A class change in the middle of a combo breaks it, and the next tier is counted with the new class's chain length. (Task 1 test.)
- A score of eight digits and a multiplier of ×128 stay inside the block on the desktop page and inside the touch box on the smallest phone. (Task 2 and 3 tests.)
- A co-op state or snapshot built without the new fields (the tests' literals, the dev mate bot) encodes a score of 0, never `NaN`, and a dropped frame cannot lose points because every frame carries the whole score. (Task 4 test.)

---

### Task 1: The rules, solo

**Files:**
- Create: `frontend/src/06a_score.js`, `frontend/tests/t33.mjs`, `docs/notes/score.md`
- Modify: `frontend/src/06_game.js` (`G`, `resetRun`, `spawnEnemies`, `startMove`, `useTool`, `useSpecial`, `fire`, the melee hit in `playerUpdate`, the regular execution in `playerUpdate` case `execute`, `projUpdate`'s plain hit, `hitEnemy`, `kill`, `hurtPlayer`, `playerDie`, `setClass`, `update`)
- Modify: `frontend/src/04_audio.js` (two sounds), `frontend/src/09_main.js` (`DF` only), `CLAUDE.md` (table row), `README.md` (test row)

**Interfaces:**
- Produces, in `06a_score.js`:
  - `SCORE` as above.
  - `runFresh()` returns `{ score: 0, hits: 0, tier: 0, meter: 0, best: 0, long: 0, broke: 0, paid: {}, bonus: {}, atk: null, fx: null, fxN: 0, mate: null }`. `G.run` is always one of these.
  - `chainLen(cls)`: the number of moves from `MOVES[cls.chain]` following `next` until `null` or a move already seen.
  - `tierNeed(n, k)`: `n * (2 ** k - 1)`.
  - `scoreHit(e, taken, o)`: called for every hit `hitEnemy` accepts. `taken` is the health the hit removed (0 or more). Does nothing for the dummy or `o.dot`. Otherwise, in this order: pays `min(taken, e.def.hp - paid[e.slot])` at the tier in force, as `round(amount * SCORE.pts * 2 ** tier)`, and adds the amount to `paid[e.slot]`; then counts one combo hit if the enemy can still pay or is a boss and the attack's key differs from `G.run.atk`; then sets `meter = 1`. An enemy with no `slot`, or with `born` or `fromFall`, pays nothing and counts nothing but still fills the meter. The attack's key is `"a" + o.atk` when `o.atk` is given, else `"t" + G.t`. A new tier sets `fx = "up"`, bumps `fxN`, says `COMBO ×n` (class `good` at ×2, `crit` at ×4, `hot` from ×8) and calls `SFX.tierUp(tier)`.
  - `scoreKill(e)`: pays the kill bonus once per `e.slot`: `round(e.def.hp * (e.def.boss ? SCORE.boss : SCORE.kill) * SCORE.pts * 2 ** tier)`. Nothing for the dummy, no `slot`, `born` or `fromFall`.
  - `scoreHurt(amount, blocked)`: called whenever `hurtPlayer` takes health. Calls `scoreBreak()` unless `blocked`.
  - `scoreBreak()`: with a hit or a tier in the combo: `broke++`, `fx = "break"`, `fxN++`, says `COMBO BROKEN` (class `bad`), `SFX.comboBreak()`. Always: `hits = 0`, `tier = 0`, `meter = 0`, `atk = null`.
  - `scoreFighting()`: true when some enemy is alive, `aware`, not the dummy, within `SCORE.near` of the player, and not `hidden`, `safe`, `aloft` or in state `fall`.
  - `scoreUpdate(dt)`: while `hits > 0` and `scoreFighting()`, `meter -= dt / SCORE.drain`; at 0 with `tier > 0`: `tier--`, `hits = tierNeed(N, tier)`, `meter = hits > 0 ? 1 : 0`, `fx = "down"`, `fxN++`; at 0 with `tier === 0`: `hits = 0`. Keeps `best` (highest tier) and `long` (highest `hits`). Copies `G.player.score = G.run.score` and `G.player.tier = G.run.tier`.
  - `G.lastRun`: set at the top of `resetRun` to `{ score, best, mate }` of the run being left when its score is above 0, else `null`. Not cleared by `resetRun`.
- Produces, elsewhere: `G.atkN` (integer, 0 in `resetRun`), `p.atk`, `e.slot` (index in `G.world.spawns`, set in `spawnEnemies`), `hitEnemy`'s option `o.atk`, `SFX.tierUp(k)` (a short rising arpeggio, higher with `k`), `SFX.comboBreak()` (a falling tone and a burst of low noise), and on `DF`: `SCORE`, `chainLen`, `tierNeed`, `scoreHit`, `scoreKill`, `scoreHurt`, `scoreBreak`.

- [ ] **Step 1: Failing tests in `frontend/tests/t33.mjs`** (`smoke` mode, steps in t8's `step` form with `G.manual = true`; hits are made with `DF.hitEnemy(e, dmg, 0, { src: "melee", atk: n })` on enemies of `DF.newRun(99)`):
  - "chain lengths": `chainLen` is 4 for `assassin` and 3 for each of the other seven classes.
  - "tiers for the Assassin": distinct attacks on enemies that can pay give tier 1 at hit 4, tier 2 at hit 12, tier 3 at hit 28, and `G.run.fx === "up"` with `fxN` one higher at each.
  - "tiers for a three-hit class" (Fighter): tiers at 3, 9 and 21.
  - "a hit pays the health it takes at the tier before it": on a fresh run a 10-damage hit gives `score === 100`; the hit that reaches ×2 is itself paid at ×1; overkill pays only the health that was left.
  - "one attack through three enemies is one hit": three `hitEnemy` calls with the same `atk` give `hits === 1` and pay all three.
  - "one shot over several steps is one hit": two hits with the same `atk` on two enemies with `DF.sim(0.1)` between give `hits === 1`; two hits with no `atk` in the same step give 1, and with a step between give 2.
  - "a kill pays its bonus once": killing a husk adds `round(def.hp * 0.5 * 10 * mult)`; a boss's is its full health.
  - "the meter drains a tier at a time": at tier 2 with an aware enemy near, `DF.sim(5.1)` leaves tier 1 with `hits === tierNeed(N, 1)` and a full meter, `fx === "down"`; again leaves tier 0 and `hits === 0`.
  - "the meter holds out of combat": with every enemy unaware, or the only aware one 31 m away, or `hidden`, `DF.sim(20)` changes nothing.
  - "an unblocked hit breaks it": `DF.hurtPlayer` on a free player gives `hits === 0`, `tier === 0`, `broke === 1`, the score unchanged, and the message `COMBO BROKEN`.
  - "a block, a parry and a perfect dodge keep it": each as t6 sets them up, on the Assassin (`chip` 0.12, so the block loses health) and the combo is unchanged; a block whose chip kills breaks it.
  - "after a death the same enemies pay nothing": kill a husk, `playerDie` and `respawn`, kill it again: the score rises by 0, `hits` stays 0 while the meter is filled by the hits; a hit on the boss after the same death adds a combo hit.
  - "the dummy, born rats, fall bloaters and damage over time pay nothing": the dummy and `o.dot` change nothing at all; an enemy with `born` or `fromFall` (set by hand) fills the meter, adds no hit and no points.
  - "a hit that takes nothing off a boss still counts": `DF.scoreHit(boss, 0, { atk: 99 })` adds a hit and fills the meter.
  - "a class change breaks the combo": `DF.setClass("fighter")` at tier 1 gives tier 0, and the next tier comes at hit 3.
  - "a new world starts clean": `DF.enterHub()` then `DF.enterCave("E", 99)` gives `G.run` equal to `runFresh()`, and `G.lastRun.score` is the score that was left.
- [ ] **Step 2: Run** `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t33.mjs node frontend/test.mjs smoke`. Expected: every step FAILs.
- [ ] **Step 3: Implement `06a_score.js`** to the interfaces above.
- [ ] **Step 4: Wire it in `06_game.js`.**
  - `G.run = runFresh()` and `G.atkN = 0` in `resetRun`, after setting `G.lastRun`.
  - `spawnEnemies`: each enemy gets `slot` from its index in `G.world.spawns`.
  - `startMove`: `p.atk = ++G.atkN`. `useTool` and `useSpecial`: `++G.atkN` once they are past their early returns. `fire`: the shot carries `atk: G.atkN`.
  - The melee hit passes `atk: p.atk`. `projUpdate`'s plain hit (the one with `src: pr.kind`) passes `atk: pr.atk`. No other caller passes `atk`.
  - `hitEnemy`: take `hp0 = e.hp` before the `NET.onHit` line. Where `NET.onHit` returns true, call `scoreHit(e, Math.min(dmg * mult, Math.max(0, hp0)), o)` before returning. On the other path call `scoreHit(e, hp0 - Math.max(0, e.hp), o)` after the health floor and before `kill`.
  - `kill`: `if (!NET) scoreKill(e)` after the dummy's return.
  - The regular execution (`e.hp = 0; kill(e)`): before it, `scoreHit(e, Math.max(0, e.hp), { src: "exec", atk: ++G.atkN })`.
  - `hurtPlayer`: `scoreHurt(dmg * c.chip * take, true)` on the block path and `scoreHurt(dmg, false)` after `p.hp -= dmg` on the other. `playerDie`: `scoreBreak()`. `setClass`: `scoreBreak()` when `G.player` exists.
  - `update`: `scoreUpdate(dt)` after the enemies have stepped.
- [ ] **Step 5: Run** t33 (PASS), then t6, t10, t23, t24, t25 and `node frontend/tests/t26-build.mjs`. Expected: all pass as on `main`.
- [ ] **Step 6: Write `docs/notes/score.md`** (the rules as built, the hooks and why each is where it is, the `SCORE` table, how to run t33, known problems: every number is a guess; safe shooting still feeds a combo) and add its row to `CLAUDE.md` (Changing: "Score, combo, the meter (`06a`)"; Run: t33, t6) and t33's row to `README.md`. Add the three new readers of `NET` (`hitEnemy`'s score call, `kill`, every `06a` function's host check) to the list in `coop.md`.
- [ ] **Step 7: Commit** `feat: score and combo rules`.

### Task 2: The HUD and the win screen

**Files:**
- Modify: `frontend/index.tpl.html` (markup after `#vitals`, CSS, the `.m.hot` message colour), `frontend/src/08_hud.js` (`init`, `update`), `frontend/src/09_main.js` (`show("win")`)
- Test: `frontend/tests/t33.mjs`

**Interfaces:**
- Consumes: `G.run` (`score`, `hits`, `tier`, `meter`, `best`, `fx`, `fxN`), `chainLen`, `tierNeed`, `RM`.
- Produces: `#score` (a sibling of `#vitals` in `#hud`, not inside it) holding `.l` "SCORE", `#scoreV`, `#ally` (hidden, filled in Task 4: `ALLY <b id="allyV"></b> <i id="allyM"></i>`) and `#combo` holding `#comboX` (the multiplier), `#comboN` (the hit count, followed by the word `HITS`), `#comboNext`, and a `.bar` with `#comboF`. `#combo` carries `show` while `G.run.hits > 0`, one of `t0` to `t3` for the tier's colour (`t3` from ×8 up), and for one animation each `up`, `down` and `brk`.

- [ ] **Step 1: Failing tests** added to `frontend/tests/t33.mjs`:
  - "the block sits under the bars": in a cave `#score` is visible, its left edge is `#vitals`'s, its top is below `#vitals`'s bottom by at least 12 px, and it is not inside `#vitals`; in the hall it is hidden.
  - "the combo shows only with a hit": no `show` on a fresh run; after one hit `#comboX` reads `×1`, `#comboN` `1`, `#comboNext` `NEXT ×2 AT 4`; at tier 2 `#comboX` reads `×4`, the class is `t2` and the text is `NEXT ×8 AT 28`.
  - "the meter bar follows the meter": `#comboF`'s width is within 2% of `G.run.meter`.
  - "the score counts up to its value": after a hit `#scoreV` reaches `G.run.score` with thousands separators within 0.6 s of frames.
  - "tier up, tier drop and break animate once each": after each `fx` the matching class is on `#combo` and gone 1 s later; after a break `#combo` loses `show`.
  - "reduced motion animates nothing": with `DF.setRM(true)` none of `up`, `down`, `brk` is ever added and the numbers still change.
  - "big numbers fit": with `G.run.score = 12345678` and `tier = 7` (`×128`) `#score`'s right edge is left of 360 px at 1280 wide and nothing in it is clipped.
  - "the win screen names the score": `#winStats` ends with `Score 12,345,678   Best ×128`.
  - Shots: `t33-tierup` (taken 0.1 s after a tier up at ×4), `t33-break`, `t33-combo`.
- [ ] **Step 2: Run** t33. Expected: the new steps FAIL.
- [ ] **Step 3: Implement.** Desktop CSS: `#score` at `left: 22px; top: 108px`. `.l` 13 px, weight 600, letter-spacing 0.18em, `--dim`. `#scoreV` 30 px, weight 600, tabular numerals. `#comboX` in `--display` at 44 px, in a row with the count (20 px) and the next line (12 px, `--dim`). The bar is 150 px wide and 6 px high in the style of `.bar`, its fill the tier's colour. Colours: `t0` `--bone`, `t1` `--vein`, `t2` `--ember`, `t3` `#ff7a3c`; `.m.hot` is `#ff7a3c`. Animations: `up` scales the multiplier from 2.2 to 1 over 0.55 s with a glow and runs a 2 px streak across the block over 0.5 s; `down` slides the multiplier in over 0.4 s; `brk` turns the block `--blood`, shakes it and drops it 40 px while fading, over 0.7 s, and `update` leaves its text alone until it ends. `update` writes the DOM only when a cached key changes, as the rest of the HUD does, reads `fxN` to start an animation, and adds no animation class when `RM`.
- [ ] **Step 4: Run** t33 (PASS), t8, t10, t14 on `DEVICE=iphone-se`. Expected: pass as on `main`. Look at the three shots.
- [ ] **Step 5: Commit** `feat: score and combo on the HUD`.

### Task 3: The phone layout

**Files:**
- Modify: `frontend/src/08b_touchlayout.js` (`layoutAt`, `layoutProblems`), `frontend/src/08c_touch.js` (`HUD_BOXES`), `frontend/index.tpl.html` (`body.touch #score`)
- Test: `frontend/tests/t13.mjs`, `frontend/tests/t14.mjs`, `frontend/tests/t33.mjs`

**Interfaces:**
- Produces: `SCORE_H = 22` and a `score` box in the layout. Where the boss box sits beside the vitals: `{ x: vitals.x, y: vitals.y + VITALS_H + g, w: vitals.w, h: SCORE_H }`, and `move.y0` starts below it. Where the boss box sits under the vitals (the nine smallest cases of t13's sweep, which have no room to spare below): the score box takes the row beside the vitals that the boss bar was too wide for, `{ x: vitals.x + vitals.w + g, y: vitals.y, w: pause.x - g - x, h: SCORE_H }`, and `move.y0` is unchanged.
- Under touch the block is one row: the score, then the multiplier at 18 px, then the hit count; the next-tier line is hidden and the meter is a 3 px bar along the bottom of the box. In the beside-the-vitals case the hit count is hidden too.

- [ ] **Step 1: Failing tests.** t13: "the score box" (present, under the vitals, clear of `move`, the map, pause, the boss box and the prompt on the owner's layout; beside the vitals where the boss box is under them); the sweep still reports no problems at scale 1. t14 "hud sits in its boxes" gains `within("score")`. t33 on a device: "big numbers fit" holds for `#score` inside `L().score`.
- [ ] **Step 2: Run** `SCRIPT=$PWD/frontend/tests/t13.mjs node frontend/test.mjs title` and `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement.** Add `"score"` to each list of HUD boxes `layoutProblems` and the prompt's `clear` test walk, to `HUD_BOXES`, and to the `body.touch` rule that `#vitals`, `#map` and `#boss` share.
- [ ] **Step 4: Run** t13, `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`, `node frontend/tests/touch-all.mjs frontend/tests/t15.mjs`, t19 and `node frontend/tests/touch-all.mjs frontend/tests/t33.mjs smoke`. Expected: t13, t15, t19 and t33 pass; t14 fails only where `touch.md` already says it does. Look at `frontend/shots/iphone-se-t33-combo.png` and `frontend/shots/pixel-5-t33-combo.png`.
- [ ] **Step 5: Update `touch.md`** (the box, its two places, the compact row) and **commit** `feat: score and combo on a phone`.

### Task 4: Co-op

**Files:**
- Modify: `frontend/src/06c_coopwire.js` (`COOP_V`, `coopStateEncode`, `coopStateDecode`, `coopSnapEncode`, `coopSnapDecode`, `COOP_SNAP_PL`, the layout comments), `frontend/src/06d_coophost.js` (`recv`'s state branch), `frontend/src/07c_coopclient.js` (`coopAdopt`, `coopMate`, `coopApply`'s kill branch, `coopExec` and `coopTakeBack`, `coopTravel`'s swap), `frontend/src/08e_coopui.js` (`coopHud`), `frontend/src/06a_score.js` (`scoreUpdate`), `docs/notes/coop.md`
- Test: `frontend/tests/coop-wire.mjs`, `frontend/tests/coop-host.mjs`, `frontend/tests/t28.mjs`, `frontend/tests/t29.mjs`, `frontend/tests/t27.mjs`

**Interfaces:**
- Consumes: `p.score`, `p.tier`, `scoreKill`, `G.run`, `G.lastRun`, `#ally`, `#allyV`, `#allyM`.
- Produces:
  - `COOP_V = 5`.
  - The state frame is 23 bytes: the tier (0 to 15) in bits 1 to 4 of the flags byte (offset 18) and the score as a u32 at offset 19. The snapshot's player record is 19 bytes (`COOP_SNAP_PL = 19`): the tier in bits 2 to 5 of its flags byte (offset 14) and the score as a u32 at offset 15. Both encoders read `p.score || 0` and `p.tier || 0`, the score clamped to a u32. Both decoders return `score` and `tier`.
  - The host copies `score` and `tier` from a state onto the proxy. A page's `coopMate` copies them onto the mate.
  - `coopAdopt` sets `e.slot = e.id`.
  - `coopApply`'s kill branch calls `scoreKill(e)` whenever the event's pid is `CC.pid`, whether or not the death was already guessed.
  - `CC.exPre` and `CC.fin.gain` carry `score` (from `G.run.score`), and `coopTakeBack` takes it back with the same `back()` as the rest.
  - `scoreUpdate` keeps `G.run.mate = { cls: m.clsId, score: m.score, tier: m.tier }` while `NET && NET.mates && NET.mates[0]`.
  - `coopHud` shows `#ally` while there is a mate and the zone is a cave: `#allyV` the mate's score with separators, `#allyM` `×n`.
  - After a swap with `won` set and `G.lastRun` not null the page says, after the two lines it says today, `You 48,260 · Ally 18,240` (class `""`, 6 s), the second half only with a mate.

- [ ] **Step 1: Failing tests.**
  - coop-wire: the round trips carry `score: 4000000000` and `tier: 15` in a state and in a snapshot's player; a player or state literal without the fields decodes as 0 and 0; the bound in "a snapshot of 31 enemies is at most 700 bytes" becomes 20 bytes a player; `host.v === 5`.
  - coop-host: `a.at(x, z, { score: 1234, tier: 3 })` reaches `b.snap.players[0]` as 1234 and 3; every `v === 4` becomes 5 and the refused hello is version 4.
  - t29: the two version-4 spots become 5.
  - t28: "both scores show on both pages" (the bot's `p.score = 777; p.tier = 2` shows as `ALLY 777 ×4` on the page in a cave and `#ally` is hidden in the hall; the page's own score reaches the bot's snapshot under pid 1); "a kill is paid to the player the host names" (a kill event with the mate's pid on an enemy this page guessed dead adds no bonus here; with this page's pid the bonus is added once); "the scores are said on the way out" (after the exit gate the message area holds `You … · Ally …`).
  - t27: "an execution whose pin lost gives nothing" also checks the score is back to what it was.
- [ ] **Step 2: Run** `node frontend/build.mjs && node frontend/tests/coop-wire.mjs && node frontend/tests/coop-host.mjs`, then t27, t28 (`smoke`) and t29 (`title`). Expected: the new and changed checks FAIL.
- [ ] **Step 3: Implement** to the interfaces above.
- [ ] **Step 4: Run** coop-wire, coop-host, coop-warden, coop-caves, t27, t28, t29, t32, `node frontend/tests/t26-build.mjs` and `node frontend/tests/coop-e2e.mjs`. Expected: all pass (coop-host's "nothing on the host hurts or moves a proxy" is a known flake: rerun once). After coop-e2e, `lsof -i :8787` and `lsof -i :8123` are empty.
- [ ] **Step 5: Update `coop.md`** (the wire's new bytes and version, who pays a kill, that the host scores nothing, the take-back) and `score.md` (co-op), **commit** `feat: both scores in co-op`.

### Task 5: The whole branch

- [ ] **Step 1: Run** every script named in the tables of `CLAUDE.md` for player, enemies, zones, touch, controller and co-op. Expected: as on `main`.
- [ ] **Step 2: Update `docs/notes/status.md`** with the branch's record (what was built, that every number in `SCORE` is a guess, what nobody has seen by hand: the tier-up, the phone row, two real pages) and **commit** `docs: record of the score and combo branch`.
