# Score and combo (`06a_score.js`), run records (`06e_records.js`), the ledger (`08f_ledger.js`)

The design is stages 1 and 2 of
`docs/superpowers/specs/2026-11-28-score-combo-library-design.md`. This file
holds the rules as built, the desktop HUD, co-op, the records a cleared
run leaves (**Run records**, below) and the screen that shows them (**The
ledger**); the phone layout of the HUD is in `touch.md`.

## The state

- `G.run` is always a `runFresh()`: `{ score, hits, tier, meter, best, long,
  broke, paid, bonus, atk, fx, fxN, mate }` and the counters a run's record
  needs (**What a run counts**, below). `hits` is the combo's hit
  count, `tier` its multiplier as a power of two (×1 at 0), `meter` 0 to 1.
  `best` is the highest tier and `long` the longest combo, both raised by
  `scoreHit` as the tier and the count rise, so a break before the next step
  cannot lose them, and never lowered. `broke` counts the combos lost. `paid`
  maps a spawn slot to the health paid for it, `bonus` the slots whose kill
  bonus is paid. `atk` holds the keys of the last `SCORE_KEYS` (8) attacks
  counted, oldest first. `fx` is the last thing the HUD
  should play (`"up"`, `"down"`, `"break"`) and `fxN` is bumped with each,
  so the HUD can tell a new one from the last. `mate` is the other
  player's `{ cls, score, tier }`, in co-op (below), else `null`.
- **What a run counts**, for its record (stage 2 of the design). All are
  per run: `runFresh` starts them, so `resetRun` clears them, and a death
  keeps them.
  - `gate`: the gate's id, `rank`: its rank, and `coop`: `!!NET`.
    `runFresh` has `null`, `null` and `false`; `newRun` sets all three just
    after `resetRun`, so the hall's run has `null` and a dungeon's its gate
    id (`"cave"`, the sewer's `"sewer"`) and `"E"`. A new world's `G.run`
    is therefore a `runFresh()` but for these three (t33). On the host
    `newRun` sets them too, which is harmless. A record (`runRecord`)
    carries `gate`, `rank` and `twist` (**The record**).
  - `kills`: `{ type: n }`, counted in `scoreKill` before any of its
    returns but the host's and the dummy's, so every kill but the
    dummy's, paying or not, a `foe` or `dot` kill included. Each enemy is
    counted once (`e.tallied`), so the same kill told twice is one.
    Solo `kill` calls `scoreKill` (`!NET`); on a co-op page `coopApply`
    calls it where the host's kill event names this player, and only then.
  - `landed`: distinct attacks that hit an enemy. Every hit `scoreHit`
    takes (not the dummy, `foe` or `dot`), paying or not (a paid-out enemy,
    a `born` rat), counts its key once in a second list, `landK`, of the
    last `SCORE_KEYS` keys, as `atk` is for the combo; the combo's own rule
    and list are unchanged. `scoreBreak` empties `landK` with `atk`, so an
    attack whose late hit comes after a break lands again.
  - `dealt`: the health those hits took (`taken`, unrounded, overkill
    not counted, as `hitEnemy` passes it). `taken`: the health the player
    lost, as `hurtPlayer` passes it to `scoreHurt`: the block's chip and a
    hold's ticks included, and a blow past the health left counting only
    what was left (60 at 5 health is 5).
  - `parry` and `dodge`: bumped in `hurtPlayer` beside its `PARRY` and
    `PERFECT DODGE` lines. `deaths`: in `playerDie`. Neither can run on
    the host, whose `hurtPlayer` returns `"remote"` for every player, and
    `playerDie` is called only from `hurtPlayer`.
  - `boss`: `{ type, secs, taken, deaths, tier }` of the boss fight, `null`
    until it starts. `scoreBoss()` returns it while the fight is on
    (`G.inBoss && !G.bossDead`: the player in the boss's chamber, worked
    out on every page, with the boss alive), making it the first time,
    and `null` otherwise and on the host. `type` is the world's boss
    spawn's, `secs` adds `dt` in `scoreUpdate`, `taken` adds in
    `scoreHurt`, `deaths` in `playerDie`, and `tier` is the highest tier
    held while it is on, raised in `scoreUpdate` and as a tier is reached
    in `scoreHit`. `G.bossSeen` is not used: it is set only where enemies
    think, which in co-op is the host. Time dead in the chamber counts.
  - `saved`: `false` until `runEnd` writes the run's record (**Run
    records**), so a run is written once.
  - `late`: `false`, and true only on a co-op page whose dungeon's boss
    died before this player was in it: a join over a dead boss, or a page
    still on the room screen when it died (below, **Co-op** under **Run
    records**). `G.bossDead` means what it always has; `late` only stops
    the record.
  - A friend who joins a room while the pair is in a dungeon builds that
    cave in `coopJoin` before `NET` is set, so `newRun` gives it `coop:
    false`; `coopJoin` sets `G.run.coop = true` once `NET` is assigned,
    for a dungeon's run (`G.run.gate` set; the hall's run is left alone).
- `scoreKey(list, key)` adds `key` to one of the two lists of keys, dropping
  the oldest past `SCORE_KEYS`, and is false when it was there already.
- `resetRun` first calls `runEnd()` (**Run records**), then sets
  `G.lastRun` to `{ score, best, mate }` of the run
  being left when it scored anything or had a mate (`G.run.mate`, co-op),
  else `null`, and then starts `G.run = runFresh()` and `G.atkN = 0`. So
  `G.lastRun` holds the world just left: a cave left for the hall leaves its
  score there, and the hall left for a cave leaves `null`, since the hall
  scores nothing; in co-op it leaves a score of 0 with the mate, which
  nothing reads (the line on the way out is said only from the exit gate).
  A co-op player who scored nothing still gets the way-out line with the
  ally's score. Nothing else clears it.
- `scoreUpdate` copies `G.run.score` and `G.run.tier` to `G.player.score`
  and `G.player.tier`, for co-op's player record.
- `e.slot` is an enemy's index in `G.world.spawns`, set by `spawnEnemies`.
  The same cave after a death rebuilds the same enemies with the same
  slots, which is how an enemy pays once per run. An enemy made any other
  way (the brood mother's rats, `born`; Old Sluicejaw's fall bloaters,
  `fromFall`; the Pale Mother's growths, `grown`) has no slot, so it pays
  nothing and only keeps the meter full, as a rat does (`d-enemies.md`).
- `e.payK` is the tier the player's last hit on `e` was paid at, for its
  kill bonus (below): every hit `scoreHit` takes from the player on an enemy
  that can pay sets it, one on a paid-out enemy or a boss included; a `foe`
  or `dot` hit does not, nor an `o.ward` one. `e.foeT` is the step (`G.t`) of
  the last `foe`, `dot` or `o.ward` hit on it, whose kill pays no bonus.

## The rules

- **Points.** `scoreHit(e, taken, o)` pays `taken`, the health the hit
  removed, up to what the enemy has left to pay (`e.def.hp` less
  `paid[slot]`), at `round(amount * SCORE.pts * 2 ** tier)`, the tier in
  force before the hit counts. The health removed already carries every
  multiplier `hitEnemy` applies (ambush, backstab, berserk, the
  Riftwalker's bonus), and an overkill pays only what was left.
- **Kill bonus.** `scoreKill(e)` pays `round(e.def.hp * (boss ? SCORE.boss :
  SCORE.kill) * SCORE.pts * 2 ** k)` once per slot. `k` is `e.payK` whenever
  the enemy has one, else the tier now (an enemy the player never hit). So
  a killing blow that reaches a tier pays its bonus at the tier before, as
  its damage is, and a kill that comes later (a co-op kill event, a fall)
  pays at the tier its last hit was paid at, whatever has become of the
  combo since.
- **Combo hits.** A hit counts one combo hit when the enemy can still pay
  (its `paid` below its full health before this hit) or is a boss, and its
  attack's key is not in `G.run.atk`; the key is then added, and the oldest
  dropped past 8. So hits in the order A, B, A (a volley, a swing, then a
  late pellet of the volley) count two. The key is `"a" + o.atk` when the
  hit carries `o.atk`, else `"t" + G.t`: hits with no attack number count
  once per step. Then the meter fills (`meter = 1`), counted or not.
- **No pay, no count:** the dummy, damage over time (`o.dot`) and a hit
  by anything but the player (`o.foe`) change nothing at all, and nor does
  a kill either makes, but in the run's `kills` (above). Every `hitEnemy` call made by something other than
  the player passes `foe: true`; today that is only the eel's shock on the
  other enemies in its pool (`06b`). A kill by a `foe` or `dot` hit pays no
  kill bonus, whoever did the earlier damage: `scoreHit` notes the step in
  `e.foeT` and `scoreKill` pays nothing in that step. The bonus is not
  marked paid, but the enemy is dead, so it cannot be paid later in the
  run. An enemy with no slot, or `born` or `fromFall`, pays
  nothing and counts nothing but still fills the meter, so it keeps a
  combo alive and never grows it. A paid-out enemy (killed, and back after
  a death) counts nothing too, except a boss.
- **The Healer's guardian** (`o.ward`, `player.md`): keeps a combo alive
  and never grows it. `scoreHit` sets `e.foeT = G.t` (so a kill it makes in
  that step pays no kill bonus, as a `foe` kill pays none), fills the meter
  (`meter = 1`) only when the combo has something to keep (`hits > 0` or
  `tier > 0`), and returns: no points, no combo hit, no `payK`, nothing in
  `dealt` or `landed`. It gives no focus either (`hitShow`), so it cannot pay
  for the next guardian, and a kill it makes gives no focus or tool charge
  either (`e.wardKill`, `player.md`); the kill still counts in `kills`, as
  every kill does. `scoreKill` pays no bonus while `e.wardKill` is set,
  beside `e.foeT === G.t`: in co-op the kill bonus comes with the host's
  `kill` event steps after the hit, when `foeT` is no longer this step, and
  that event's ward field (`coop.md`) sets `e.wardKill` first. Solo,
  `hitEnemy` sets it before `kill`, so nothing changes there. The dummy
  returns first, as for any hit.
- **Tiers.** With `N = chainLen(cls)` (the number of moves in the class's
  light chain: the Assassin's 4, every other class 3), tier `k` needs
  `tierNeed(N, k) = N * (2 ** k - 1)` hits. Reaching one sets `fx = "up"`,
  says `COMBO ×2` (class `good`), `COMBO ×4` (`crit`) or `COMBO ×8` and up
  (`hot`, `#ff7a3c` in the template) and plays `SFX.tierUp(tier)`.
- **The meter.** `scoreUpdate(dt)` drains it by `dt / SCORE.drain` while
  the combo has a hit and `scoreFighting()` holds: a living enemy that is
  aware, not the dummy, within `SCORE.near` of the player and not hidden,
  safe, aloft or falling. An enemy whose own hook ends its hunt must clear
  `aware` itself (the Grove's wailcap does, 2.5 s out of its sight:
  `d-enemies.md`), or it keeps the meter draining. Empty at tier `k > 0`, it drops to tier `k - 1`
  with `hits = tierNeed(N, k - 1)` and a full meter (`fx = "down"`); at
  tier 0 the combo's hits go to 0.
- **Breaking.** `scoreBreak()` puts hits, tier and meter to 0 and empties
  `atk`; with a hit or a tier in the combo it also counts `broke`, sets
  `fx = "break"`, says `COMBO BROKEN` (`bad`) and plays `SFX.comboBreak()`.
  The score stays.

## The hooks, and why each is where it is

- `hitEnemy`: `hp0 = e.hp` before the co-op line. A client's proposed hit
  (`NET.onHit` true) calls `scoreHit` with what it guesses it took, since
  the page shows the hit at once. Otherwise `scoreHit` comes after the
  health floor (so a floored boss pays nothing but still counts) and
  before `kill` (so the kill bonus can read the hit's tier). Every hit
  `hitEnemy` refuses (hidden, safe, falling, a hook's block) returns
  before it and so counts nothing.
- `kill`: `scoreKill` after the dummy's return, solo only (`!NET`); in
  co-op the host's kill event says whose the bonus is (below).
- The regular execution in `playerUpdate` sets `e.hp = 0` and calls `kill`
  without `hitEnemy`, so it calls `scoreHit` itself first with the health
  it removes. The boss's execution goes through `hitEnemy`.
- `hurtPlayer` calls `scoreHurt(amount, blocked)` wherever it takes health,
  with the health lost (`min(damage, p.hp)`, so no overkill), just before
  it takes it: the block's chip (blocked, keeps the combo) and the hit past
  every guard (breaks it). The player is alive there, so a hit that takes
  any health passes more than 0 and breaks the combo as before. Parry, perfect dodge, invulnerability and god mode take no
  health and return before. A chip that kills breaks the combo through
  `playerDie`, which calls `scoreBreak`. A hold's ticks are unblocked
  `dot` hits, so they break it.
- `setClass` breaks the combo when there is a player and the class
  changes, because the tier lengths change with the class. Picking the
  class already in play changes nothing.
- `update` calls `scoreUpdate(dt)` after the player and the enemies have
  stepped and before the shots and blasts, so the meter sees this step's
  awareness. It does not raise `best` or `long` (`scoreHit` does), since a
  hit there can reach a tier and the player's hurt break it before it runs.
- **Attack numbers.** `G.atkN` counts the player's attacks. `startMove`
  sets `p.atk = ++G.atkN`, and the melee hit passes `atk: p.atk`, so one
  swing through three enemies is one hit. `useTool` and `useSpecial` take a
  number once past their early returns, and `fire` stamps every shot with
  `atk: G.atkN`, so a volley, a shotgun's pellets or a piercing arrow over
  several steps is one hit; `projUpdate`'s plain hit passes `atk: pr.atk`.
  No other caller passes `atk`: a blast, a mine, a cave-in or a Drop counts
  once per step.

## The HUD (`08_hud.js`, `frontend/index.tpl.html`)

- **Where.** `#score` is a child of `#hud`, a sibling of `#vitals` and not
  inside it, at `left: 22px; top: 108px`: its left edge is the vitals', and
  it starts 22 px under their bottom and 11 px under the co-op partner's bar
  (`#mateBar`, which hangs 6 px under the vitals). It is hidden in the hall
  (`G.zone === "hub"`). Under touch it fills the layout's score box and is
  one compact row (`touch.md`).
- **What it holds.** `.l` "SCORE" (13 px, weight 600, `--dim`), `#scoreV`
  (30 px, tabular numerals), `#ally` (hidden; `ALLY <b id="allyV">`
  `<i id="allyM">`, filled by `coopHud` in co-op, below; the word, `#allyV` and
  `#allyM` each sit in a wrapper that lets them give way under touch,
  `touch.md`) and
  `#combo`: a `.streak`, a row `.cr` of `#comboX` (the multiplier, `--display` at 44 px) beside
  `.ht` (`#comboN` at 20 px, then the word `HITS`) over `#comboNext` (`NEXT
  ×8 AT 28`, 12 px, `--dim`), and a `.bar` 150 px by 6 px with `#comboF`.
  The block shrinks to its content, so a long number widens it; at 1280 px
  a score of 12,345,678 at ×128 ends at about 250 px with the fallback font.
- **Classes on `#combo`.** `show` while `G.run.hits > 0` (opacity, a 0.2 s
  fade); one of `t0` to `t3` for the tier's colour (bone, `--vein`,
  `--ember`, `#ff7a3c` from ×8 up), which the multiplier, the streak and the
  meter's fill take through `currentColor`; and for one animation each
  `up`, `down` or `brk`.
- **`HUD.update` calls `scoreHud(dt)`**, which writes the DOM only when a
  cached key changes, as the rest of the HUD does. The score counts up:
  a gain eases from what is shown to the new value over `SCORE_UP` (0.4 s);
  a drop (a new run) shows at once. `numText(n)`, declared at the top of
  `08_hud.js`, puts in the thousands separators; the win screen uses it
  too.
- **Animations.** `scoreHud` keeps the last `G.run.fxN` it saw; when it
  moves it plays `G.run.fx` once (`"break"` is the class `brk`): it takes
  off any of the three still on, forces a reflow so the same one restarts,
  adds the class and takes it off after `FX_T` (`up` 0.55 s, `down` 0.4 s,
  `brk` 0.7 s) of `dt`, not on `animationend`, so a test can step it. Several
  fx between two frames play the last one. A new fx cuts the one playing.
  - `up`: the multiplier scales from 2.2 to 1 with a glow over 0.55 s and a
    2 px streak crosses the block over 0.5 s.
  - `down`: the multiplier slides in from 10 px above over 0.4 s.
  - `brk`: the block turns `--blood`, shakes, drops 40 px and fades over
    0.7 s (`forwards`). Until it ends `scoreHud` writes nothing to the
    combo, so it falls showing the combo that was lost; then the new state
    (no hits) takes `show` off with `#combo`'s transition off for that
    change, so the block is hidden at once, not faded. Under touch the break
    moves `.cr` and the meter, not `#combo` (`touch.md`); they are back to
    opaque as it ends, and a 0.2 s fade of `#combo` would show them as
    `×1 0 HITS`.
- **Reduced motion** (`RM`): no `up`, `down` or `brk` is ever added, one
  playing is taken off, and the score jumps to its value. Numbers and
  colours still change; the `show` fade stays.
- **The win screen.** `show("win")` ends `#winStats` with `Score
  12,345,678   Best ×128`: `G.run.score` and `2 ** G.run.best` of the run
  just won.

## `SCORE`

| Field | Value | Means |
| --- | --- | --- |
| `pts` | 10 | points per point of health a hit takes |
| `kill` | 0.5 | a kill's bonus, as a share of the enemy's full health |
| `boss` | 1 | a boss's kill bonus, the same share |
| `drain` | 5 | seconds a full meter lasts in a fight |
| `near` | 30 | metres within which an aware enemy keeps the meter draining |

## Co-op

The wire and the page's side are in `coop.md` ("Both scores").

- Every function in `06a` that changes `G.run` returns at once on the host
  (`NET && NET.host`), and `scoreFighting` is false there: the host scores
  nothing. Each page scores its own player; a friend who joins a run under
  way starts at zero.
- A hit is paid when the page shows it (the guess). A puppet's `slot` is
  the host's id, the spawn index.
- A kill's bonus is paid to the player the host's `kill` event names:
  `coopApply` calls `scoreKill` when the pid is this page's, a death
  guessed here included. The event comes some steps after the hit, and the
  bonus is paid at `e.payK`, the tier this page's last hit on the enemy was
  paid at, so the killing blow's tier, however the combo has gone since
  (t28 breaks it before the event arrives).
- An execution's finish that `coopTakeBack` takes back gives its points
  back too, and the enemy's `G.run.paid` entry is put back to what it was
  before the finish (`CC.exPre.paidHp`), so a later hit on it pays again.
  Its `dealt` is given back with the same `back()` (`CC.exPre.dealt`,
  `CC.fin.gain.dealt`). The combo hit and the attack landed it counted stay.
  Its kill was never counted in `kills`: that waits for the host's event.
- `scoreUpdate` copies `G.run.score` and `G.run.tier` onto `G.player`
  (the state frame carries them, the whole score every frame), and keeps
  `G.run.mate = { cls, score, tier }` from `NET.mates[0]` while there is
  one; when the other player leaves it stays as it was. `G.lastRun.mate`
  is that, for the line said on the way out (`You 48,260 · Ally 18,240`),
  which a player who scored nothing gets too (`You 0 · Ally 18,240`).
- The ally line (`#ally`) shows in a cave while there is a mate:
  `#allyV` its score with separators, `#allyM` its multiplier.

## Run records (`06e_records.js`)

Only a cleared run is recorded: one whose boss is dead, written as it is
left. `06e` sorts after `06d` and is in the co-op host copy, so it has no DOM
and names nothing from `07` on; `localStorage` is `undefined` there (a
Worker, Node, or the page's own host copy, which is handed none), so every
read and write is inside `try`, and nothing in the file does anything on the
host (`NET && NET.host`): `runEnd`, `runsAdd` and `runsDrop` return,
`runsAll` gives `[]`, `runAtStake` is false.

- **When it is written.** `runEnd()` writes `runRecord()` with `runsAdd` and
  sets `G.run.saved`, only when `G.run.gate` is set (a dungeon, not the
  hall), `G.bossDead`, `!G.run.saved`, `!G.run.late`, `!(DEV &&
  DEV.noSave())` and `!(NET && NET.host)`. It is called first thing in `resetRun`, before
  `G.run`, `G.runT`, `G.deaths`, `G.bossDead` or the player are replaced,
  and every way out of a dungeon builds a new world and so passes there:
  Return to base and Exit to main menu (pause, death and win screens),
  `enterCave` into another, and in co-op the swap back to the hall
  (`coopBuild`, `enterHub(from, true)`) and the room ending (`coopEnd`'s
  `enterHub()`, with `NET` already `null`). The solo exit gate also calls it
  just before it sets `G.state = "win"`, so the run is written as the win
  screen comes up; the swap after that writes nothing (`saved`). A run
  left with the boss alive, by any way, records nothing, and so does one
  lost by closing the tab. **`G.world` is already the next world** when
  `resetRun` runs (`newRun` and `enterHub` build it first), so `runEnd`
  reads nothing of it, and `DEV.noSave()` still knows a dev run then by
  its `G.run` (`dev-menu.md`).
- **The record** (`runRecord()`, the run in `G.run` as it stands): `{ v: 1,
  mode: "gate", at, gate, rank, twist, cls, coop, mate, secs, score, tier, long, broke,
  kills, landed, dealt, taken, parry, dodge, deaths, boss }`. `at` is
  `Date.now()`; `cls` `G.player.clsId`, the class the run ended with;
  `gate` and `rank` `G.run`'s (the gate's id, `"cave"` or `"sewer"`, and its
  rank, `"E"`); `twist` `null` until a gate has one; `coop` `G.run.coop && !!G.run.mate`, true only when
  the run had another player in it (a host alone in its room is solo: the
  small cave, no Ally line, the solo best); `mate` `{ cls, score }` of
  `G.run.mate`, or `null`; `secs` `G.runT` floored, as the win screen and
  the co-op way-out line write the run's time; `tier` `G.run.best`, the highest
  reached; `long`, `broke`, `landed`, `parry`, `dodge`, `deaths` (the
  run's, `G.run.deaths`) as they are; `kills` a copy; `dealt` and `taken`
  rounded; `boss` a copy of `G.run.boss` with `secs` rounded (its `taken`
  is not), or `null` if the fight never started. `v` and `mode` let endless
  mode and later changes add to the store without breaking it; `v` stays 1,
  since `rank` and `twist` are read through `runMigrate`. `gateName(id)` is
  the gate's name from `gateDef`, or the id itself where the game does not
  know it (host-safe, in this file).
- **Old records carry over.** The first builds wrote `gate` as the grade,
  `"E"` for the cave and `"D"` for the sewer, and no `rank` or `twist`.
  `runMigrate(r)` makes them `"cave"` and `"sewer"`, gives a record of a
  gate the game knows and with no `rank` the gate's, and one with no
  `twist` `null`; a gate the game does not know keeps its id and gets no
  rank. It runs on every record `runsDisk` returns, **not** in `runsAll`:
  `runsAdd` merges the cache and the key by the records' JSON text, so a
  record migrated on one side only would be seen as new on the other and
  every add would duplicate the old records. The key is not rewritten on
  load; the next add writes the migrated records. t34 holds both.
- **The store.** One key, `RUNS_KEY` = `dungeon-raze.runs.v1`, holding
  `{ v: 1, runs: [...] }`; the settings' `dungeon-raze.v2` is never
  touched. A climb of the Lava Tower is no run and is never in it: climbs have a
  key of their own, `dungeon-raze.tower.v1` (`height.md`, "Climbs that are kept"). `runsAll()` reads it on first use into a cache (`runsMem`) and
  returns the kept records oldest first, **as a shallow copy of the
  cache**, so a caller that sorts, reverses or splices what it gets cannot
  change the store (the records themselves are shared: do not edit them).
  `runsDisk()` reads the key: a missing key, text that is not JSON, an
  array, or an object with no usable `v` (none, or not a number) or with
  `v: 1` and a `runs` that is not an array is an empty store, and never
  throws; entries that are not objects with a finite `at` and `score` and
  a string `gate` and `cls` are dropped (`runOk`); anything else in a kept
  entry (a class or enemy type no one knows, a missing count) is left for
  the ledger to show as it can. What is read goes through `runsKeep`.
  **A later build's store is left alone:** an object whose `v` is a number
  other than 1 reads as empty here, and this build never writes over it
  (its records are kept for the session only). So a later shape must use
  a new `v` (or a new key), and an older build will not destroy it.
  `runsAdd(rec)` reads the key again and merges what is on it with the
  cache and `rec`, so two pages of the game in one browser (co-op tried in
  two tabs) keep each other's records: a record on the key the cache lacks
  is added, one in the cache the key lacks is kept (a write that failed
  before), and one in both is one, matched by its JSON text as a multiset
  (two alike from two runs in one millisecond stay two). Then `runsKeep`,
  and the key is written inside `try`, unless it holds a later build's
  store; a write that fails (storage full or refused, as the hosted single
  page may) leaves the cache as it is, so the record lasts for the
  session. `runsAll()` does not read the key again on each call: another
  page's records show from the next add. `runsDrop()`
  forgets the cache and removes the key, for tests (`DF.runsDrop`).
- **What is kept.** `runsKeep(list)` is pure: it returns, oldest first by
  `at` (records with the same `at` in the order they came), the newest
  `RUNS_KEEP` (50) and the bests. `runsBest(list)` (`DF.runsBest`, for the
  store, the ledger and stage 3) is the one place the bests are worked
  out: for each `runBestKey(r)` (`gate|cls|1` solo, `gate|cls|2` co-op)
  the record with the highest score, the older by `at` of a tie, whatever
  order the list is in; it returns the list's own records and changes
  nothing.
  Dropping the oldest never drops a best. Two runs in one millisecond are
  two records: nothing is keyed on `at`.
- `runAtStake()` is `G.zone === "cave" && !G.bossDead`, outside the dev
  menu's switches and not on the host: leaving now would lose a run that
  could be recorded. **The leaving question** reads it: Return to base and
  Exit to main menu on the pause and death screens ask `Abandon the run?`
  while it is true (`leaveAsk`, `zones.md`), and act at once while it is
  false. A run left with Abandon records nothing, as before.
- **Co-op.** Each page records its own run, with the other player's class
  and score in `mate` and `coop` true when there was one; the host's page
  alone in its room records a solo run. The host records nothing. Both a
  trip back through the gate over the dead Warden and the room ending in
  the dungeon write it (t28).
- **A record needs this player in the run when its boss died.** A page
  that was not in the dungeon then did not clear it. `coopBuild` marks a
  dungeon's run `G.run.late` when it builds it while the page is not live
  (the join, or a trip while the page is still on the room screen), and
  `coopEnter`, as the page goes live (once), sets `late = G.bossDead`. So a
  join over a dead boss is late (`coopBuild` takes `G.bossDead` from the
  join data), and so is a page that joined with the boss alive but was
  still on the room screen when it died (the kill event is applied there):
  entering after it, or never entering. `runEnd` writes nothing for a late
  run, by the gate, by the room ending or from the room screen
  (`coopLeaveRoom`'s `enterHub`). A page that was in the run when the boss
  died, a join straight into the dungeon included, is recorded. `runAtStake` is unchanged: the boss is dead, so leaving loses
  nothing and nothing is asked.

## The ledger (`08f_ledger.js`, `#scr-ledger`)

The screen that lists the saved runs, shows one run's breakdown and
compares any two. The look is the owner's approved mockup
(`.superpowers/brainstorm/3443-1795868513/content/ledger-hud.html`, on the
owner's machine) without its title and subheading, its rows' `Cleared` and
`Abandoned` and its boss "Not reached.". The library's lectern opens it:
Interact at it calls `ledgerOpen()` (`zones.md`, **The lectern**).

- **The state** is `"ledger"`, in `SCREENS` and not in `MENUS`. Core opens
  it by setting `G.state = "ledger"` (`ledgerOpen`, from play only), which the frame loop shows (`show`),
  and the frame loop puts the play screen back when the state is `"play"`
  again under it, exactly as for the gate's question (`zones.md`).
  `resetRun` puts a `"ledger"` state back to `"play"`, so a world that goes
  under it takes it with it, and `coopTravel`'s swap shows play when the
  screen is up. The HUD is hidden under it. Solo the game stands still (the
  frame loop simulates only in `"play"` and `"dead"`); in co-op the world
  runs on under it, as under every screen. It is not in the co-op host copy.
- **`LG`** = `{ sel, pin, filter, one }`: the record on show, the pinned
  record or `null`, `"ALL"` or a gate, and whether a narrow screen is
  showing the run rather than the list. `show("ledger")` calls
  `ledgerRender(fresh)`, fresh when the screen opens (it was not up, or the
  state was not `"ledger"`: a world swap puts the state back before the
  frame loop takes the screen down), which resets `LG`: the newest record
  on show, no pin, `"ALL"`, the list. So the pin is never kept.
- **The guard.** A fresh `ledgerRender` sets `ledgerAt`, and for
  `ENTER_GUARD` (350 ms, the gate's question's) after it `ledgerGuard()` is
  true: nothing on the screen is taken, and the press starts the guard
  again, so a run of presses never lands. **Why:** the press, click or tap
  that opened it can land on it: on a phone the prompt is tapped and the
  list, or the empty ledger's Back, may be under that finger; with a
  mouse, an attack click as it opens. The screen's click handler (the
  rows, the chips, the pin and `Runs`, whether a click, a tap, Enter on
  the focused button or a pad's A, which clicks it) and `ledgerClose`
  (Back, Esc, a pad's B, the touch Back gesture) both ask it; Esc is
  guarded as the question's is. `ledgerPick`, `ledgerPin` and
  `ledgerFilter` are not, so a test may call them at once.
- **The press gate.** Time alone does not cover a press held down: at the
  lectern the ledger opens on the finger's touch, and the browser sends
  the tap's click when the finger lifts, to whatever is under it then,
  however long it was held (420 ms, past the guard, closed the empty
  ledger or picked a row on the smallest phone; `touch.md`). So a capture
  `pointerdown` listener on `#scr-ledger` sets `ledgerPressed`, which a
  fresh `ledgerRender` clears, and a capture `click` listener on it stops
  (`stopPropagation` and `preventDefault`) any click with `detail > 0`
  while it is clear: a pointer's click is taken only when its press began
  on the ledger. Being in capture on the screen, it comes before the rows,
  the chips, the pin, `Runs` and Back alike. Enter on a focused button, a
  pad's A and `.click()` have `detail` 0, so they pass it and meet the
  timed guard alone, as before. A mouse opens the ledger only with
  Interact bound to a button: bound to the left one, a press on the
  canvas held across the opening and let go over a row gives a click on
  an element above both, not on the ledger, so it took nothing even
  before the gate (t35 checks it, and that a click after picks the row).
- **What the tower's ledger of climbs shares** (`08i_climbs.js`, `height.md`): the guard
  and the press gate (`ledgerGate(scr)` puts the gate on a screen), the date, element and
  name helpers (`lgWhen`, `lgEl`, `lgNamed`) and the focus kept across a redraw (`lgHeld`,
  `lgRefocus`) are top-level in `08f_ledger.js`; the run ledger uses them as it always
  behaved.
- **It never writes on a record.** `runsAll()` hands out the store's own
  objects, and anything added to one would be saved; the selection, the pin
  and the filter live in `LG`, which holds references to them.
- `ledgerPick(i)` shows `runsAll()[i]` (and on a narrow screen the run in
  place of the list); `ledgerPin()` pins the record on show, or unpins it;
  `ledgerFilter(g)` shows one gate's rows (the run on show becomes the
  newest of them when it is not one; a filter with no rows goes back to
  `"ALL"`); `ledgerClose(lock)` is `play(lock)`, only from the ledger.
  `ledgerRender` puts the keyboard and pad focus back on the same control
  after it redraws (a row by its `data-i`, a chip by its `data-f`), or on
  `Runs` or the selected row where that control is gone.
- **The list** (`#lgChips`, `#lgList`): `ALL GATES` and a chip per gate
  with a record (`data-f` the gate's id, the text `gateName`: `The Cave`),
  in `GATES`' order and any unknown gate after, by id; then one `<button class="lg-row" data-i>` per record, newest
  first, `data-i` its index in `runsAll()`. A row holds the record's rank letter
  (`.lg-g`, 34 px, so the letter and no name; `?` where it has none), the class's name (`.lg-c`) with the tag `co-op`, the date
  (`.lg-d`, `28 Nov, 14:32`) with the tags `Best` and `Pinned` (`.lg-tag`,
  the last two in `--ember`) and the score (`.s`). `.sel` marks the run on
  show and carries `data-padfirst`; the picked chip (`.on`) and the picked
  row (`.sel`) are marked in `--vein` (edge and a faint tint), never bone
  behind abyss, which is a focused chip's look; a focused row keeps its
  colours and gets a bone edge and glow (`controller.md`, Menus); `.pin` gives the pinned row a 3 px
  `--ember` left edge. **Best** is `runsBest(runsAll())`, the records the
  store keeps as bests. With no records the list says `No runs recorded
  yet.`, and the chips and the run are hidden (`#scr-ledger.none`): the
  screen is then a column, the line with Back beneath it in the middle of
  the screen, on every size (`#scr-ledger.none.show` outranks the narrow
  screen's grid). It is a new player's first sight at the lectern.
- **The run** (`#lgRun`): `#lgGate` (`The Cave · E-rank`: `gateName` and the rank, the name alone
  where the record has no rank; the compare line says `Gate The Cave`), `#lgCls` (the class),
  `#lgMeta` (`28 Nov 2026 · Time 10:42 · solo`: the date with its year, the
  run's length written as the win screen writes it, `Time m:ss`, so it is
  not read as a time of day, `solo` or `co-op`), `#lgScore`, and under it `#lgMate`
  (`Ally · Tanker · 18,240`, co-op only). Then `#lgCmp` and
  `#btnLedgerPin` (`COMPARE WITH THIS RUN`, or `UNPIN` on the pinned run),
  and `#lgGrid`: two columns, Combo and Fighting on the left, `Kills by
  enemy` (a bar per type by its `EDEF` name, the most killed first, against
  the most) and `Boss · <name>` on the right. `#btnLedgerBack` (`Back`,
  `data-back`) and, on a narrow screen showing the run, `#btnLedgerList`
  (`Runs`) sit at the bottom. Dates use fixed month names and the page's
  local time, never the browser's locale.
- **The lines and their better direction.** Attacks per kill is `landed /
  kills` to one decimal, a dash with no kills; kills is the sum of `kills`;
  a multiplier is `×` and `2 ** tier`; the boss's damage taken is rounded.

  | Section | Line | Better |
  | --- | --- | --- |
  | Combo | Highest multiplier | higher |
  | Combo | Longest combo | higher |
  | Combo | Times the combo broke | lower |
  | Fighting | Kills | higher |
  | Fighting | Attacks landed | neither |
  | Fighting | Attacks per kill | lower |
  | Fighting | Damage dealt | neither |
  | Fighting | Damage taken | lower |
  | Fighting | Parries | higher |
  | Fighting | Perfect dodges | higher |
  | Fighting | Deaths | lower |
  | Boss | Time to kill | lower |
  | Boss | Damage taken | lower |
  | Boss | Deaths to it | lower |
  | Boss | Best multiplier held | higher |

- **Comparing.** With a pin, every other run shows beside each number
  (`.d`) `▲` or `▼` and the difference in the line's own format (`▼ 0:50`,
  `▼ 0.5`), or `=`. The two multiplier lines (Highest multiplier, Best
  multiplier held) show the arrow and the pinned run's multiplier instead
  (`▲ vs ×4`, `▼ vs ×8`), since the difference of two multipliers is no
  multiplier (×8 against ×2 is not ×6, ×2 against ×1 not ×1); the class `up` (`--moss`) where this run is
  better, `dn` (`--blood`) where worse, neither for attacks landed and
  damage dealt. The pinned run itself shows none, and nor does a line
  either run lacks the number for. `#lgCmp` reads `Not comparing.`, `This
  run is pinned. Open another to compare.` or `Compared with` and the
  pinned run.
- **A damaged record shows what it can.** The store keeps any entry with a
  finite `at` and `score` and a string `gate` and `cls` (`runOk`), so
  everything else is checked here: an unknown class or enemy type shows
  its id as stored (`Object.hasOwn`, so `constructor` is not a class), a
  line whose number is missing or not finite is left out, a section with
  no lines is left out, `kills` or `boss` that is not an object leaves its
  section out. **Every stored string reaches the page through
  `textContent`**; the screen builds its rows and lines with
  `createElement`, never `innerHTML`.
- **Input.** Mouse and touch: the rows, chips and buttons. Keyboard: Tab
  and Enter on the focused button, Esc closes (`ledgerClose(false)`, since
  the browser will not lock the mouse from Esc), and Space does nothing
  (it is the dodge; its keydown is prevented, so it presses no focused
  button either). A controller: the focus starts on the selected row, the
  D-pad walks the rows (`PAD.nav`, which scrolls the focused one into
  view), A picks, B clicks `#btnLedgerBack` (`PAD.menu`); inside the
  guard neither does anything. The touch Back
  gesture closes it and arms another entry (`touch.md`). `menuGoBack` on
  the ledger is `ledgerClose()`, since `#btnLedgerBack` is a `[data-back]`
  button.
- **Layout.** At 1280 the list is a column 420 px wide at the left and the
  run is to its right, 44 px apart, inside 40 px and 56 px of padding; the
  list and the run each scroll on their own. Under `(max-height: 420px),
  (max-width: 760px)` one column shows at a time: the list, or with
  `#scr-ledger.one` (`LG.one`) the run with `Runs` to go back; the foot
  with Back stays under whichever shows. The list loses its place while it
  is hidden, so `Runs` brings the selected row into view
  (`scrollIntoView({ block: "nearest" })`) after the list shows again: on
  iOS a tap focuses no button, so no focus given back would scroll it.
  Under touch every button is at
  least 44 px tall. The ledger's buttons outrank `.scr button:hover`, so
  each that sets a background sets the text colour too (`zones.md`).

## Tests

- `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t33.mjs node frontend/test.mjs smoke`, and t6
  after any change here. t33 drives `DF.hitEnemy`, `DF.hurtPlayer` and
  `DF.sim` on cave 99: the chain lengths, the tiers for four and three, what
  a hit and a kill pay and at which tier, one attack through several
  enemies and one shot over several steps, the meter's drain and where it
  holds (unaware, far, hidden, safe, aloft, falling), what breaks a combo
  and what keeps it, `best` and `long` kept through a break in the same
  step, a death, the dummy, `born`, `fromFall` and `dot` (its kill too), an
  eel's shock on another enemy and its kill, a floored boss, A, B, A, a
  late kill paid at its last hit's tier, a class change (the same class
  kept) and a new world (with a mate at a score of 0).
- Its real-attack steps press keys (`DF.taps`) and run `DF.sim`, with the
  enemies placed by hand along the most open way from the player (`lane`,
  `put`, `hold`): a light swing that reaches a second enemy a step later
  is one hit and pays both, the next swing a second; the Ranger's drawn
  shot through two enemies over several steps is one hit and its volley
  another; the Fighter's Rend through two after a swing is one more; a
  solo execution pays the health left and the kill bonus and counts one.
  Each fails with any one of `startMove`'s number, `fire`'s stamp,
  `useSpecial`'s and `useTool`'s numbers, the melee and shot hits' `atk`
  or the execution's `scoreHit` taken out.
- `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t34.mjs node frontend/test.mjs smoke`: what a
  run counts. Attacks landed and damage dealt for two attacks through three
  husks and a kill, an attack on a paid-out enemy and on a born rat, A, B,
  A, a break emptying `landK`, `dot` and `foe` hits dealing nothing and a
  `foe` kill counted; a kill told twice counted once; the dummy changing
  nothing; damage taken by a block's chip, an open hit and a hold's tick, a
  parry, a perfect dodge (not twice), a death, all kept by `respawn`; a
  blow past the player's health (an open one in the boss's chamber, and a
  block's chip) counting only the health left, in the run and the boss
  fight, and a hit that takes health still breaking the combo; the
  boss fight timed for 3 s in the chamber and not outside, its type, a hit,
  a tier and a death inside, a hit and a death outside not its, nothing
  after the boss is dead; the gate in a cave, the sewer and the hall. Then
  the records: every field of a record of a run with a hurt, a kill and
  two seconds of boss fight; one record left by each way out of a cleared
  run (the exit gate, Return to base, Exit, another cave), none by any way
  out with the boss alive (the death screen's two too); the win screen and
  the swap after it writing once; nothing under god mode, in a run where
  it was on and switched off before leaving, or in a run the dev menu
  started (skipped in a release build); `runAtStake`; the newest 50 and
  the bests (solo and co-op apart, a tie keeping the older, `runsKeep`
  changing nothing it is given, `runsAll` handing out a copy, `runsBest`
  in any order); a store that is not JSON, of another shape or version, or
  holding bad entries; a later version's store byte for byte the same
  after adds and a cleared run, its records kept for the session, and one
  with no usable `v` written over; old `"E"` and `"D"` records read as the
  cave's and the sewer's with their rank and no twist (a gate the game
  does not know left as it is), and adding to such a store making no
  duplicates and the same bests; two pages on one key through real
  `localStorage` (the other page's record kept by the next add, not read
  on every call, nothing doubled); a write that throws keeping the record
  for the session; two runs in one millisecond; and the settings byte for
  byte the same. Each
  step that touches the store calls `DF.runsDrop()` first (after
  `fresh()`, which leaves the run before and may record it), since the
  page's `localStorage` lasts across steps.
- Then the ledger, in `lstep`s: `open(list)` builds the hall, a store of
  the records given (`DF.runsAdd`) and opens the screen with
  `DF.show("ledger")`, resolving a drawn frame later and the guard after
  (`open(list, false)` does not wait it out); `fill()` is ten
  believable records (both gates, five classes, a co-op run, a beaten
  best); the mouse lock is stood in for, as in t8. The steps: the rows
  newest first with each part, the tags and no title or subheading; the
  chips; a run's breakdown, every line, the bars, the co-op header and the
  dash; pinning, every difference's arrow and class (a multiplier's
  higher, lower and equal), the pinned run showing none, unpinning, no pin after opening again and nothing written
  on the records; the empty line, with Back beneath it, centred; damaged records (an unknown class and
  enemy, no kills, no boss, a class named `constructor`, a comparison with
  a run lacking the number); stored HTML shown as text; Back, Esc, Space
  doing nothing, a controller's B and the touch Back gesture; the guard
  (a real click at a row's place, or a real tap under touch, a chip, the
  pin, a real Enter on a focused row, Esc, a controller's A and B, the
  touch Back gesture and Back, all inside 350 ms taking nothing, two more
  presses under 350 ms apart past 350 ms from the opening still nothing,
  then the same click picking the row, and `DF.ledgerClose` guarded too;
  the desktop page has `__click` and `__key`, a real click and key press,
  from `frontend/test.mjs`, and `__mouseDown` and `__mouseUp`, which t35 holds the
  left button with); the HUD
  hidden and the game standing still; a controller walking 60 rows; a world
  swap closing it, and `G.state = "ledger"` opening it. Before them, the sewer
  end to end: a sewer run, 2 s in the crocodile's cavern, the kill, out by
  the gate, one record of the gate `"sewer"` with the crocodile as its boss and its
  kill counted, and the ledger showing `Boss · Old Sluicejaw` and a `The
  Sewer` chip. Four steps run only on a narrow screen: the list alone, a real
  tap on a row showing the run with `Runs`, and `Runs` going back, each
  with nothing outside the screen and every button at least 44 px tall,
  and `Runs` back to the 35th of 40 rows with it in the list's view, as on
  iOS (nothing focused, no pad focus) and by a real tap. The last step empties the
  store.
- Then the leaving question, in `qstep`s (`zones.md` has the screen):
  `ask(id)` opens the pause or death screen in cave E 99 (the player dead
  for the second) and clicks `id`; `ready()` waits out the guard. Each of
  the four buttons asks with the heading and the line and leaves the cave
  as it was; Keep fighting goes back to its screen and Abandon does what
  it did, writing no record; nothing is asked in the hall, over a dead
  boss or under god mode; presses in the first 350 ms (a click, Enter,
  Esc, `abandonAnswer`) answer nothing and start the guard again, and
  Space never answers; Esc, Enter with and without a focused button, a
  controller's A on the first focus and B, and on a touch screen the Back
  gesture (with the entry it arms) answer; the answers lie clear of the
  four buttons with either line; a world swap under it closes it. Run it
  on the desktop page and as the smallest phone,
  `DEVICE=iphone-se SCRIPT=$PWD/frontend/tests/t34.mjs node frontend/test.mjs smoke`.
- Co-op's scores are checked by `frontend/tests/coop-wire.mjs`, `frontend/tests/coop-host.mjs`
  (the host's own run untouched by a hit and a kill a page proposed, and
  each proxy's score only what its page sent), t27 (a lost pin's points,
  damage dealt and paid health taken back) and t28 (both scores on both
  pages, who a kill pays and at its blow's tier after a break, and whose
  `kills` it counts, once though told twice, the line on the way out, with
  a score of 0 too, and a cleared run for two recorded on the page by the
  trip back and by the room ending, with the other player's class and
  score, and nothing with the Warden alive or in the dev menu's co-op run;
  a page that joins the cave under way playing it for two and recorded
  when there as the Warden died, and not when it joined with the Warden
  dead, by the gate or the room ending, nor when it sat on the room screen
  (`coopSolo({ enter: false })`) as the Warden died and entered after or
  never, but recorded when it entered before; the host's page alone in
  its room recorded with `coop` false and no mate; and the leaving question
  for two: the host's line for Return to base, the solo line for the host
  alone in its room, a death under the question keeping it, and the
  party's trip closing a friend's);
  `coop.md` says how to run them.
- Its HUD steps call `DF.HUD.update(1 / 60)` themselves (`frames(n)`) and
  read the DOM; no real frame runs inside a step but in the break's end. They check the block's
  place under the bars and the partner's bar and its absence in the hall,
  the combo's text and tier class, the meter's width, the count-up, each
  animation playing once and coming off within a second, reduced motion,
  a score of 12,345,678 at ×128 fitting left of 360 px, nothing of the
  combo showing in the frames just after a break ends (that step draws real
  frames between the HUD's steps, so styles and the fade run as in play),
  and the win line.
  Under touch (`node frontend/tests/touch-all.mjs frontend/tests/t33.mjs smoke`) the place,
  meter and fit steps check the layout's score box instead, and two more
  steps run: the ally in the row and the row beside the vitals (`touch.md`).
- **Shots to look at:** `frontend/shots/t33-tierup.png` (0.1 s into a tier up to ×4:
  the multiplier large and glowing, the streak across it),
  `frontend/shots/t33-break.png` (0.25 s into a break: the block red and shaken),
  `frontend/shots/t33-combo.png` (×8 at rest, orange, the meter at 60 %, `COMBO ×8`
  in the message area). A shot step pauses the block's animations at that
  time and holds `HUD.update` (`DF.HUD.held`) until the next step puts it
  back. The tests block Google Fonts, so the shots show the fallback fonts,
  not Marcellus SC and Barlow Condensed.
- **The ledger's shots** (t34): `frontend/shots/t34-ledger.png` (ten runs, the
  newest on show), `frontend/shots/t34-ledger-pinned.png` (the E Assassin best
  pinned, a later E Assassin compared with it: every line but two red),
  `frontend/shots/t34-ledger-empty.png` and `frontend/shots/iphone-se-t34-ledger-empty.png`
  (the line with Back beneath it, centred), and as the smallest
  phone `frontend/shots/iphone-se-t34-ledger-list.png` (the list alone, Back under
  it) and `frontend/shots/iphone-se-t34-ledger-run.png` (the run, `Runs` and Back).
- **The leaving question's shots** (t34): `frontend/shots/t34-abandon.png` and
  `frontend/shots/iphone-se-t34-abandon.png`, the question over the pause screen in
  cave E with the HUD under it: the heading, the line and the two answers
  in the upper half, centred.

## Known problems

- In co-op puppets carry no `born`, `fromFall`, `safe` or `aloft`, so on a
  page the rules that read them cannot apply fully (no pay for brood rats
  and fall bloaters; the meter not draining while nothing can be hit).
  The cave, the only co-op gate, has no `born` or `fromFall` enemies. When
  the sewer or another gate with them opens for two, the wire must carry those flags (`coop.md`).
- At 0.1 s into a tier up the enlarged multiplier reaches the hit count
  beside it for a moment.
- Every number in `SCORE` is a guess, and so are the tier lengths.
- Shooting from where enemies cannot reach still feeds a combo: the meter
  drains only while an aware enemy is near, but nothing asks whether it can
  reach the player.
- Two attacks with no number (a blast and a mine, say) that land in the
  same step count as one hit.
- An attack with no number whose hits land over several steps (a Drop on
  several enemies) counts once per step, so one such attack can count more
  than once.
- In co-op the meter drains while an enemy is aware of either player: a
  puppet's `aware` is the host's flag, set for whichever player it hunts.
- `G.run.mate` keeps a departed partner's last score, so the line on the
  way out still names them, and so does the run's record.
- t33's "as a break ends nothing of the combo shows" draws real frames
  between the HUD's steps, so it is timing-sensitive: it can fail when
  several browsers run at once on the machine (another session's tests)
  and pass on a rerun alone.
