# Score and combo (`06a_score.js`)

The design is stage 1 of
`docs/superpowers/specs/2026-11-28-score-combo-library-design.md`. This file
holds the rules as built. The HUD, the phone layout and co-op come in later
tasks of `docs/superpowers/plans/2026-11-28-score-combo.md`.

## The state

- `G.run` is always a `runFresh()`: `{ score, hits, tier, meter, best, long,
  broke, paid, bonus, atk, fx, fxN, mate }`. `hits` is the combo's hit
  count, `tier` its multiplier as a power of two (×1 at 0), `meter` 0 to 1.
  `best` is the highest tier and `long` the longest combo, both kept by
  `scoreUpdate`. `broke` counts the combos lost. `paid` maps a spawn slot to
  the health paid for it, `bonus` the slots whose kill bonus is paid. `atk`
  is the key of the last attack counted. `fx` is the last thing the HUD
  should play (`"up"`, `"down"`, `"break"`) and `fxN` is bumped with each,
  so the HUD can tell a new one from the last. `mate` is the other
  player's, in co-op (later task).
- `resetRun` first sets `G.lastRun` to `{ score, best, mate }` of the run
  being left when it scored anything, else `null`, and then starts
  `G.run = runFresh()` and `G.atkN = 0`. So `G.lastRun` holds the world just
  left: a cave left for the hall leaves its score there, and the hall left
  for a cave leaves `null`, since the hall scores nothing. Nothing else
  clears it.
- `scoreUpdate` copies `G.run.score` and `G.run.tier` to `G.player.score`
  and `G.player.tier`, for co-op's player record.
- `e.slot` is an enemy's index in `G.world.spawns`, set by `spawnEnemies`.
  The same cave after a death rebuilds the same enemies with the same
  slots, which is how an enemy pays once per run. An enemy made any other
  way (the brood mother's rats, `born`; Old Sluicejaw's fall bloaters,
  `fromFall`) has no slot.
- `e.payK` and `e.payT` are the tier a hit on `e` was paid at and the step
  (`G.t`) it came in, for its kill bonus (below). `e.foeT` is the step of
  the last `foe` hit on it, whose kill pays no bonus.

## The rules

- **Points.** `scoreHit(e, taken, o)` pays `taken`, the health the hit
  removed, up to what the enemy has left to pay (`e.def.hp` less
  `paid[slot]`), at `round(amount * SCORE.pts * 2 ** tier)`, the tier in
  force before the hit counts. The health removed already carries every
  multiplier `hitEnemy` applies (ambush, backstab, berserk, the
  Riftwalker's bonus), and an overkill pays only what was left.
- **Kill bonus.** `scoreKill(e)` pays `round(e.def.hp * (boss ? SCORE.boss :
  SCORE.kill) * SCORE.pts * 2 ** k)` once per slot. `k` is `e.payK` when the
  killing hit came in this step (it always does solo, since `hitEnemy` and
  the execution call `kill` straight after `scoreHit`), else the tier now.
  So a killing blow that reaches a tier pays its bonus at the tier before,
  as its damage is.
- **Combo hits.** A hit counts one combo hit when the enemy can still pay
  (its `paid` below its full health before this hit) or is a boss, and its
  attack's key differs from `G.run.atk`. The key is `"a" + o.atk` when the
  hit carries `o.atk`, else `"t" + G.t`: hits with no attack number count
  once per step. Then the meter fills (`meter = 1`), counted or not.
- **No pay, no count:** the dummy, damage over time (`o.dot`) and a hit
  by anything but the player (`o.foe`) change nothing at all. Every
  `hitEnemy` call made by something other than the player passes `foe:
  true`; today that is only the eel's shock on the other enemies in its
  pool (`06b`). A kill by a `foe` hit pays no kill bonus either, whoever
  did the earlier damage: `scoreHit` notes the step in `e.foeT` and
  `scoreKill` pays nothing in that step. The bonus is not marked paid, but
  the enemy is dead, so it cannot be paid later in the run. An enemy with no slot, or `born` or `fromFall`, pays
  nothing and counts nothing but still fills the meter, so it keeps a
  combo alive and never grows it. A paid-out enemy (killed, and back after
  a death) counts nothing too, except a boss.
- **Tiers.** With `N = chainLen(cls)` (the number of moves in the class's
  light chain: the Assassin's 4, every other class 3), tier `k` needs
  `tierNeed(N, k) = N * (2 ** k - 1)` hits. Reaching one sets `fx = "up"`,
  says `COMBO ×2` (class `good`), `COMBO ×4` (`crit`) or `COMBO ×8` and up
  (`hot`, styled by the HUD task) and plays `SFX.tierUp(tier)`.
- **The meter.** `scoreUpdate(dt)` drains it by `dt / SCORE.drain` while
  the combo has a hit and `scoreFighting()` holds: a living enemy that is
  aware, not the dummy, within `SCORE.near` of the player and not hidden,
  safe, aloft or falling. Empty at tier `k > 0`, it drops to tier `k - 1`
  with `hits = tierNeed(N, k - 1)` and a full meter (`fx = "down"`); at
  tier 0 the combo's hits go to 0.
- **Breaking.** `scoreBreak()` puts hits, tier and meter to 0 and forgets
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
  co-op the host's kill event says whose the bonus is (later task).
- The regular execution in `playerUpdate` sets `e.hp = 0` and calls `kill`
  without `hitEnemy`, so it calls `scoreHit` itself first with the health
  it removes. The boss's execution goes through `hitEnemy`.
- `hurtPlayer` calls `scoreHurt(amount, blocked)` wherever it takes health:
  the block's chip (blocked, keeps the combo) and the hit past every guard
  (breaks it). Parry, perfect dodge, invulnerability and god mode take no
  health and return before. A chip that kills breaks the combo through
  `playerDie`, which calls `scoreBreak`. A hold's ticks are unblocked
  `dot` hits, so they break it.
- `setClass` breaks the combo when there is a player, because the tier
  lengths change with the class.
- `update` calls `scoreUpdate(dt)` after the enemies have stepped, so the
  meter sees this step's awareness.
- **Attack numbers.** `G.atkN` counts the player's attacks. `startMove`
  sets `p.atk = ++G.atkN`, and the melee hit passes `atk: p.atk`, so one
  swing through three enemies is one hit. `useTool` and `useSpecial` take a
  number once past their early returns, and `fire` stamps every shot with
  `atk: G.atkN`, so a volley, a shotgun's pellets or a piercing arrow over
  several steps is one hit; `projUpdate`'s plain hit passes `atk: pr.atk`.
  No other caller passes `atk`: a blast, a mine, a cave-in or a Drop counts
  once per step.

## `SCORE`

| Field | Value | Means |
| --- | --- | --- |
| `pts` | 10 | points per point of health a hit takes |
| `kill` | 0.5 | a kill's bonus, as a share of the enemy's full health |
| `boss` | 1 | a boss's kill bonus, the same share |
| `drain` | 5 | seconds a full meter lasts in a fight |
| `near` | 30 | metres within which an aware enemy keeps the meter draining |

## Co-op

- Every function in `06a` that changes `G.run` returns at once on the host
  (`NET && NET.host`), and `scoreFighting` is false there: the host scores
  nothing.

## Tests

- `node build.mjs && SCRIPT=$PWD/tests/t33.mjs node test.mjs smoke`, and t6
  after any change here. t33 drives `DF.hitEnemy`, `DF.hurtPlayer` and
  `DF.sim` on cave 99: the chain lengths, the tiers for four and three, what
  a hit and a kill pay and at which tier, one attack through several
  enemies and one shot over several steps, the meter's drain and where it
  holds, what breaks a combo and what keeps it, a death, the dummy, `born`,
  `fromFall` and `dot`, an eel's shock on another enemy and its kill, a floored boss, a class change and a new world.

## Known problems

- Every number in `SCORE` is a guess, and so are the tier lengths.
- Shooting from where enemies cannot reach still feeds a combo: the meter
  drains only while an aware enemy is near, but nothing asks whether it can
  reach the player.
- Two attacks with no number (a blast and a mine, say) that land in the
  same step count as one hit.
