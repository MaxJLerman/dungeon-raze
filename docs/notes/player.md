# Player, moves and classes

## Player (`playerUpdate` in `06_game.js`)

- State machine in `playerUpdate`: `free`, `guard`, `attack`, `dodge`,
  `dtail`, `hit`, `gbreak`, `heal`, `mend`, `execute`, `blink`, `grapple`, `inspect`, `held`, `dead`,
  `hang` and `climb`, on a ledge, and `air`, off the ground. **`p.air` says whether the player is off it, in any
  state**; jumps, falls, edges and what is refused in the air are in `height.md`.
  Whatever takes a hanging player's state calls `airMoveDrop` first, which lets go
  of a ledge or an air move (`height.md`, "Air moves").
  A new branch that returns early must call `fallStep`, and a new way to move or
  place the player uses `blockWalk` or `heightClear`, never `p.x +=`.
- **`held`.** A grabbing enemy calls `grabPlayer(e, { dps, tx, tz, speed })`
  and sets its own state to `hold`. It refuses (false) in the dodge's
  invulnerability, during `G.grabGrace`, and when the player is `dead`,
  `execute`, `blink`, `inspect`, `grapple` or already `held`. The player
  becomes `held` with `p.hold` (`{ by, t, tick, jolt, dps, tx, tz, speed }`),
  loses their lock and buffered press, and `heldUpdate` (in place of the rest
  of `playerUpdate`) drags them to `(tx, tz)` at `speed` and turns them to the
  holder. The numbers are in `HOLD`: the hold lasts `max` (2 s); each press of
  dodge counts `mash` (0.35 s) towards that, so mashing dodge breaks free
  early. Two more options, whose defaults are that behaviour (D's grabs pass
  neither): `mash` (default `true`) says whether struggling works, or is a
  function asked each step whether it works now (`holdMash(h)` reads it);
  a dodge press is used up either way but counts only while it works.
  `max` (default `HOLD.max`) is when the hold ends by itself while
  struggling does not work; while it does, it ends at `HOLD.max`, so a hold
  whose struggle starts working after 2 s ends at once. The Warden for
  two's seize passes `max: 5` and a `mash` that is true only while no other
  player is there, alive and in the chamber (`coop.md`); its page sets
  `p.hold.sure` once the host has said it holds this player, and lets go
  of a hold that is not sure when the host turns out to hold the other
  player or has refused the report. Two more, `press` (what one press adds
  to the hold's clock while struggling works, default `HOLD.mash`) and
  `limit` (when the hold ends while it works, default `HOLD.max`), are
  apart from `mash` and `max` so the Warden's seize above keeps its meaning
  (`frontend/tests/t41.mjs`). The Pale Mother's swallow is the first hold to pass
  them: `press` 0.175 and `limit` 5, so struggling works at half speed and
  she lets go at 5 s unpressed, about 3 s with a press every 0.25 s
  (`d-enemies.md`). While it lasts `#swallow` (`08h_swallow.js`) closes the
  view to a dim ring round the player's figure. The HUD's "Break
  free" prompt shows only while struggling works. Every `tick` (0.5 s) it
  deals `dps * tick` through `hurtPlayer` with
  `atk.dot`. It ends when the time is up or the holder dies or leaves
  `hold` (that is checked before the tick, so a holder that is gone deals
  nothing more): `releaseHold()` gives `HOLD.safe`
  of invulnerability and starts `G.grabGrace` (`HOLD.grace`, 1.5 s, in which
  nothing may grab again) and swallows the press that broke free so it does
  not also dodge. `endHold()` (death) clears it and puts every holder back
  to `rec`. A hold shows its own pose; held by a holder in `"hold"` whose
  attack is a `seize`, the figure is drawn up against the holder's chest
  (`posePlayer`), its position still on the floor in front. `riftBodies`
  skips a held player, and pausing does not end a hold. `resetRun` and
  `respawn` clear `G.grabGrace`.
- **`atk.dot`.** An attack with `dot: true` is damage over time. In
  `hurtPlayer` it is no perfect dodge, parry or block (invulnerability still
  stops it), and it gives no knock, hitstop or flinch, only a small shake and
  sparks. Any hit on a held player also leaves their state alone. A `dot`
  hit on an enemy (`hitEnemy`'s `o.dot`, the bloater's cloud) deals damage and
  posture only: no knock, flinch, focus, hit sound or Riftwalker bonus.
- `inspect` is a plaque close-up. `openPlaque(q)` sets it and `G.insp`
  (`{ q, k, dir, syms, stick }`, `k` running 0 to 1 over `INSPECT_T`), and
  `closePlaque(now)` ends it. `inspectUpdate` runs instead of the rest of
  `playerUpdate`. `camUpdate` blends to the plaque and ignores the mouse,
  and the pad does not turn the camera. `show()` closes it when the state
  leaves play, and `resetRun` and death clear it.
- **Water.** `playerUpdate` multiplies the move by `wadeMul(waterAt, WATER.slow)`
  after the knockback is added to the velocity, so walking, running, dodging
  and attack lunges all slow by the same factor. A dodge keeps `p.ddur` and its
  invulnerability, so it covers less ground in the same time. `p.dspeed` is
  the speed before the wade; the sprint-attack check reads it, so a sprint
  attack still starts the class dash while wading (`p.speed` is the slowed
  speed). Wading draws the body sunk by `WATER.sink` scaled by `waterAt`
  (`07_render.js`) and plays ripples and a wade sound. That depth is drawing
  only: collision, hits, shots and the camera stay on the flat floor. A player
  in the air sinks less, and not at all from 0.6 m up.
- Presses are buffered for 0.3 seconds in `p.buf` so chained inputs feel
  responsive.
- Melee attacks aim with `aimYaw`, which snaps to the lock target or a nearby
  enemy. Ranged attacks aim with `aimRanged`, which follows the camera with a
  little assist. With the jump on, `aimYaw` and the Execute prompt take only an
  enemy a blow could land on (`blowReaches`, and `blowOpen`: no wall of blocks or shut door between), the lock and `aimRanged` only one
  in view (`inSight`), at any height, and a shot climbs to its target
  (`aimSlope`). A player come down on an enemy's head slides off it
  (`height.md`, "Fights").
- **The classes' moves among blocks** (`height.md`, "Classes' moves"): Rush,
  Leap Shot's spring back and an execution's step in stop where the ground at
  the player's level ends, or at a block; Blink, Grapple and the rifts end on
  ground with room to stand, may cross a gap, never go through a block, and
  with nowhere to end refuse and spend nothing. In a world without blocks each
  is as it was.
- All damage to enemies goes through `hitEnemy`. All damage to the player goes
  through `hurtPlayer`, which handles invulnerability, perfect dodge, parry,
  block, guard break and class armour. With the jump on it first asks
  `atkReaches(e, atk)`, and so do `grabPlayer` and `rootPlayer`: a hit that
  passes over or under the player is `"none"`, before any invulnerability, so
  it gives no perfect dodge (`height.md`, "Fights").
- **No stamina** (since `feat/guard-posture`, 2026-12-07; design in
  `docs/superpowers/specs/2026-12-07-guard-posture-design.md`). Attacking,
  heavies, sprinting and dodging cost nothing; the owner found one pool for
  everything a hindrance, not a measure of skill. Do not bring back a cost on
  them, nor a cap or cooldown on the dodge (the owner refused that too).
- **Guard posture** (`p.posture`, 0 to `p.maxPosture`, the class's
  `posture`; numbers in `POSTURE`, all first guesses). Only a blocked hit
  fills it, by `raw * c.blockMul` (the hit before Mend's cut), and sets
  `p.postDelay` to `POSTURE.delay` (0.9 s). A parry takes `POSTURE.parry` (20)
  off. Once the delay is out it drains at `drainOut` (38) a second, or
  `drainIn` (12) while guarding. A block that fills it breaks the guard
  (`gbreak`, 1 s) and sets `p.postBroke`; leaving `gbreak` by any way (its
  time out, a hit, a grab) sets it to `after` (half) with the delay again,
  at the top of `playerUpdate`, so a guard raised straight after cannot
  break again on the next block. A Fortress block is a parry, so Fortress never fills it; god mode
  adds nothing. The HUD's `#stBar` shows it in ember, hidden (`idle`) at 0,
  with a blood outline (`warn`) from `POSTURE.warn` (75%). The class card
  says "Guard". Cleared in `resetRun` and `respawn`.
- **The dodge** (`{ dist, dur, ifr, tail }` on each class). `ifr` (0.15 s
  for every class) is invulnerability from its start; past it the dodge
  only moves the player. A hit inside it is a perfect dodge. A dodge the
  player pressed then ends in `dtail` for `tail` (0.15 s): standing, open to
  hits, no dodge, guard, heal or tool (those wait in the 0.3 s buffer and
  start the frame after it ends; a guard tap is kept in `p.tailGuard` and
  raises the guard, its parry window fresh, as the tail ends). A light in
  the tail executes a staggered enemy in reach, as a light in `free` does,
  or else starts the class's `dash`; a heavy starts its `heavy`. A light late in the dodge itself (`k > 0.72`)
  still starts the dash with no tail, and an attack's recovery can still be
  cancelled into a dodge: that loop is fair because a dash attack has no
  invulnerability past 0.15 s (the Riftwalker's `vstep` was cut from 0.3 to
  0.15 for this; the Tanker's Rush keeps 0.42, as a tool with charges).
- **Perfect dodge.** It skips the tail and opens a counter window
  (`p.pdT`, `DODGE.counterT`, 0.8 s): the next hit of the player's own that
  carries posture (not the guardian's, a cloud's, a foe's or a co-op
  proposal) does `DODGE.counterMul` (2) times its posture damage, in
  `hitEnemy` before `noticeHit`, and closes it. On a co-op client the
  doubled posture is what `coopHit` proposes. A dodge the player did not
  press (`startDodge(..., true)`: a gate's "no", Leap Shot) sets `p.dFree`:
  it keeps its own invulnerability (Leap sets 0.36 s), has no tail and is
  never a perfect dodge. Leap Shot's also sets `p.dEdge`, so it, and for 0.3 s
  the speed it leaves (until the player steers), stops at an edge (`height.md`, "Classes' moves"). `dtail` is not on the wire's state list, so the
  other page sees it as `free`.

## Roots (`rootPlayer`, `releaseRoot`, `rootStep` in `06_game.js`, beside the holds)

A root crawler's snare (`d-enemies.md`) roots the player's feet. It is not a
hold and not a state: the player keeps fighting.

- **The rule.** Every root goes through `rootPlayer(e, t)`, which refuses
  (false) where `grabPlayer` refuses: god mode, `G.state` not `"play"`,
  invulnerability (`p.iframe`), and the states `dead`, `execute`, `blink`,
  `inspect`, `grapple` and `held` (not `G.grabGrace`, which is the holds'
  own). Else it sets `p.root = t` (seconds; the crawler passes `ROOT.max`, 2)
  and `p.rootBy = e`, and clears `p.sprint`. `rootStep(p, dt)` counts it down
  at the top of `playerUpdate`, in every state, and calls `releaseRoot()`
  (`root` 0, `rootBy` null) at 0 or when `rootBy` is gone or dead. A hit
  that lands on the crawler also calls it (its `hit` hook).
- **What it blocks**, while `p.root > 0`:
  - the move input: `playerUpdate` zeroes `ix`, `iz` and `il` after reading
    them, so there is no walk, no sprint (`il > 0` is needed), no class dash
    (it needs a sprint) and no dodge's way, and in guard, a heal or a
    ranged swing no walking either. It keeps the raw input in `tx`, `tz`,
    `tl`, which the `free` state's turn, `inYaw` (a swing's aim) and the
    Mend read's turn read, so the player still turns. Unrooted they are the
    same as `ix`, `iz`, `il`.
  - `startDodge` refuses unless `free` (see the free dodge below);
  - `startBlink`, `startGrapple` and the tools that dash (`rush`, `leap`)
    refuse, spending nothing;
  - the final movement: `mvx`, `mvz`, `vx`, `vz`, `kx` and `kz` are zeroed
    before the knockback is damped and the step integrated, so a swing's
    lunge and a hit's knock move nothing; and in `separate` a rooted player
    is not shoved by an ordinary enemy, which gives way the whole overlap.
    The training dummy, a boss (`def.boss`) and a bound body (`bound(e)`)
    never yield, rooted or not: against them the old rule stands and the
    rooted player is pushed out as ever (the dummy never moves, a bound body
    never leaves its footing).
  - a free dodge (a gate's answer, `startDodge(..., true)`) still starts,
    the state, its i-frames and its sound, but the zeroed movement above
    means it moves nothing: rooted, the gate's answer leaves the player in
    the portal;
  - an execution's lunge (Ruling R6): rooted, an execution happens where the
    player stands. `nearestStaggered` reaches only as far as the class's
    first light swing (`MOVES[cls.chain].range`, not 3.7) while
    `p.root > 0`, so a staggered enemy beyond that is no execution (the HUD's
    Execute prompt agrees) and the light attack goes as ever; `startExecute`
    sets `exX`, `exZ` to the player's own place, so the execute state's
    damp moves nothing.
  Attacks, the heavy, the guard and parry, a heal, tools that do not dash,
  the ability (but blink and grapple), an execution within reach and the
  lock all work.
- **Stillness.** Rooted feet are no move input, so a still healer who is
  rooted keeps (or gains) `veil` while pressing a move key, as in Mend's read
  (the key only turns); a hit that takes health still finds them.
- **The clears.** `root: 0, rootBy: null` in `makePlayer`, `setClass` and
  `respawn`, and on `G.player` in `resetRun` (so `newRun` and `enterHub`).
  A death leaves it to count out or to `respawn`. God mode refuses a root.
- **The HUD.** The buff line (`08_hud.js`) shows `ROOTED` first while
  `p.root > 0`, before any buff, Mend or guardian, in place of READY.
- Tests: `frontend/tests/t40.mjs` (the rooted steps; Review Focus 2: a death, a
  class change, a new run, invulnerability and god mode; and Ruling R6: a
  rooted execution 1.2 m off leaves `x` and `z` unchanged, one past the
  swing's reach is a light attack, and an unrooted one still goes to the
  enemy).

## The Healer (`CLASSES.healer`, `HEALER` in `06_game.js`)

The sixth base class (stage 1 of `docs/superpowers/specs/2026-11-29-healer-design.md`),
inserted into `CLASSES` after `ranger` so `CLASS_IDS` lists the six base
classes first. Every number it adds is a field of `HEALER`, every one a
first guess; a task reads the fields it uses. The class entry itself holds
`steal`, the
tool `mend` and the ability `ward` (named "Guardian"). Both are built (below).

- **Mace and life steal.** The chain is `h1` to `h3`, between the Tanker's
  `t1` to `t3` and the Fighter's in damage. In `hitEnemy`, a hit with
  `o.src === "melee"` while the class has `steal` heals the player by
  `dmg * mult * steal`, after the ambush and back multipliers and
  Berserk's, never past full health and never for a co-op `o.pre`
  proposal. Only a melee hit of a class that has the field steals. The
  mace's steal and the guardian's (`wardSteal`, below) are taken on the
  hit's damage, not on the health it actually removed: a blow that kills
  an enemy with 2 health left steals on its whole damage.
- **Book slam** (`hslam`): a wide cone (`range` 2.4, `arc` 2) of little
  damage and a strong shove. A move's optional `knock` is passed to
  `hitEnemy` as `o.knock` and replaces the default knock speed (5, or 9
  for a heavy hit); `hslam` has 16. Online it is the `hit` request's last
  field, which the host takes when above 0, held to 20 (`coop.md`), since
  the host moves the enemies. `hdash` is a short charge.
- **Guard.** `guardArc` 3.3 is more than pi, so `hurtPlayer`'s `facing` test
  passes for a hit from any side: the guard holds from every side.
- **Force field and counter.** `p.shieldFx` (0 to 1, decays over 0.3 s in
  `playerUpdate`) is the drawing's brightness: 0.6 on a block, 1 on a
  parry, set in `hurtPlayer` for a class with `counter`. A parry by such a
  class (`CLASSES.healer.counter`) also heals `HEALER.parryHeal` (not past
  full) and sets `p.counterT = HEALER.counterT`, which runs down in
  `playerUpdate`. The next `doAct("light")` that starts a chain or dash move
  (an execution does not) while `counterT > 0` sets `p.countering = true`
  and `counterT = 0`. `startMove` clears `countering` first, so only that
  first blow is the counter (a chain continuation is plain), and
  `playerUpdate` clears it whenever the state is not `attack`. In
  `hitEnemy` a melee, non-`pre` hit while `countering` multiplies by
  `HEALER.counterMul`, and steals `HEALER.counterSteal` in place of
  `c.steal`, past the ambush and back multipliers. `counterT`, `countering`
  and `shieldFx` are cleared in `makePlayer`, `setClass`, `resetRun` and
  `respawn`. The field is drawn in `07_render.js`, see `rendering.md`.
- **Mend** (`useTool` branch `mend`, state `mend`). Pressing Tool puts the
  player in state `mend` and spends nothing yet: a read of `HEALER.mendRead`
  (0.6 s), rooted (`vx`, `vz` zero) but free to turn (to the lock, else the
  input). At its end the state goes `free`, one charge is spent, `mendLand(p,
  false)` runs, `SFX.heal()` and green sparks play. A hit in the read does
  what a hit does in any state: `hurtPlayer` puts the player in `hit`, the
  read is gone and **no charge is spent**. `mendLand(t, full)` lays a Mend on
  any player record `t` (never reads `G.player`, so stage 2 can call it on a
  partner's record): `t.mend = { left, rate }`, `left = HEALER.mendT`, `rate`
  the heal divided by `mendT`; the heal is `maxHp * HEALER.mendShare`, or
  with `full` all that is missing (`maxHp - hp`, stage 2's near-dead
  partner). On a `t` already mending it keeps the larger of the two heals
  still to come (`left * rate`) and restarts `left`, so two Mends never add.
  `mendStep(t, dt)` heals `rate * dt` (never past full) and counts `left`
  down, clearing `t.mend` at 0; `playerUpdate` calls it once per step for
  `G.player` in every state but `dead` (so it runs through a hold, a
  close-up, a dodge) and a Mend that has landed finishes wherever the
  player goes. While `p.mend`, `hurtPlayer` multiplies `dmg` by `1 -
  HEALER.mendCut` once, after the invulnerability early return and before
  the guard, so a block's chip and an unblocked hit both shrink; a block's
  posture cost is taken from the hit as it came (`raw`), so Mend saves
  health only, never posture. It is its
  own field, not `p.buff`, which holds one of Berserk or Fortress. `p.mend`
  is cleared in `makePlayer`, `setClass`, `resetRun` and `respawn`. The HUD's
  buff line (`08_hud.js`) shows `MEND 3s` while it runs, after any `p.buff`
  text and joined to it with a dot, on touch too (it is the same element).
  The drawing is in `07_render.js` (`drawMendFx`, `posePlayer`'s `mend`
  case), see `rendering.md`. **On a partner (stage 2, co-op):** after
  `mendLand(p, false)` the read calls `NET.onMend()` (`coop.md`); the host
  names the other player within `HEALER.mendR` (alive, there, not away), and
  their page calls `mendLand(G.player, hp < HEALER.mendLow * maxHp)` on
  itself: `HEALER.mendLow` is 0.25, so a partner under a quarter of full
  health is healed to full over the same `mendT`, any other a third as the
  healer is. Never a revive (a dead player is skipped), and the healer's own
  Mend is never a full one. `mendStep` never lowers health: it takes the
  larger of the health now and `min(maxHp, hp + rate * dt)`, so a health
  above `maxHp` is left as it is.
  The wire's list of states (`06c_coopwire.js`) ends in `mend`, and the
  Healer is online (`coop.md`).
- **The guardian** (`useSpecial` branch `ward`, `wardUpdate` and its helpers
  after `mendStep`). `G.ward` is `null`, or while a guardian is out `{ t, cd,
  first, x, z, y, aim, dash }`: `t` the seconds left (from `HEALER.wardT`),
  `cd` until its next plain strike, `first` until its next first strike,
  `x, z` where it is (at the healer's right shoulder, `HEALER.wardSide` along
  `(-cos yaw, 0, sin yaw)`, or out on a strike's dash, `wardPlace`), `y` its
  float height (`wardY`, drawing only), `aim` the enemy it last struck and
  `dash` how far into that strike (0 to 1 over `HEALER.wardDash`). Pressing
  Ability while `G.ward` is set says so and refuses, spending nothing; else it
  needs and spends `cost` (50) as any ability. Calling it sets no pose, move
  or timer on the player, so it breaks nothing the player is doing.
  `wardUpdate(dt)` runs in `update` after the enemies step (so it sees this
  step's wind-ups) and before `scoreUpdate`: it counts down (and clears
  `G.ward` at 0), moves the dash on, looks for a first strike, and else, with
  `cd` at 0 and the player not veiled (`p.veil`, Stillness below: hidden, it
  only strikes first), strikes `wardTarget()`. Every strike lands at once, as
  it leaves the shoulder, through `hitEnemy(e, wardDmg, wardPost, { src:
  "ward", ward: true, fx, fz, cancel })` with `fx, fz` the shoulder
  (`wardHome(p)`, never `G.ward.x, z`, which may still be out on the last
  strike's dash), and sets `cd = wardEvery`; the dash out and back is for the
  eye.
  - `wardCan(e)`: not dead, falling, hidden, aloft or safe.
  - `wardTarget()`: `p.lock` within `wardLock` (6 m) of the healer, else
    `p.lastHit` within `wardLock`, else the nearest `aware` enemy within
    `wardNear` (5 m); each must pass `wardCan` and `wardSees`.
  - `wardSees(e)`: the healer can see the enemy (`inSight`: `G.world.los`
    in a world without blocks, and past blocks too among them). It
    is asked after the reach (the dearer test last), in `wardTarget` and
    `wardFirst` alike, so the guardian never strikes, or wakes, anything
    behind rock or a block.
  - `wardFirst()`: while `first` is 0, the one nearest enemy within `firstR`
    (4 m, centre to centre) that passes `wardCan` and `wardSees` and is in `"wind"` with an
    attack whose `kind` is not `"shot"` or `"volley"`, or in `"hold"` holding
    the healer (`p.hold.by`). It is struck with `cancel: !e.def.boss` and
    `first = firstCD` (2.5 s); a cancel also charges the attacker's attack
    (`hitReact`: `e.plan = null`, `e.cd` at least `HEALER.cancelCD`, 2.5 s),
    or it would wind up again about 0.6 s later inside `firstCD`; one per step, so two wind-ups in one step get
    one strike and the other lands. Which D types it sees is in
    `d-enemies.md`.
  - The hit's rules (no multiplier, life steal `wardSteal` of it, no focus,
    hit-stop or shake, the cancel, and what it tells the enemy) are in
    `enemies.md`; its score in `score.md`; its drawing in `rendering.md`.
  - `p.lastHit` is the enemy the player last hit: `hitEnemy` sets it for any
    hit that is not `o.ward`, `o.foe` or `o.dot`, before a type's hook can
    refuse it (a drowned's cover still makes it the last hit), and `kill`
    clears it. `makePlayer`, `setClass`, `resetRun` and `respawn` clear it.
  - **A kill it makes feeds nothing.** `hitEnemy` sets `e.wardKill` on the
    enemy an `o.ward` hit kills, just before `kill`, and `kill` then gives
    no focus and no tool charge (the 40% roll is still drawn, so other
    draws are unchanged). The rest of the kill is as any kill. Online the
    page's guess sets it in `coopHit` (`hitEnemy` returns before its own
    line there), and the host's `kill` event's ward field sets it again
    before the page's `kill` or `scoreKill` (`coop.md`).
  - **Online** it runs on the healer's page unchanged, against the
    puppets, and its hits go to the host as any of the page's (`coop.md`:
    the hit's flags 4 and 8, the cancel of an act). Its life steal is the
    page's alone: `hitEnemy` skips it for an `o.pre` proposal, as it skips
    the mace's, since on the host `G.player` is the proxy (`as(px)`).
  - **The HUD.** While `G.ward` is out the ability line (`08_hud.js`, the
    buff line) shows `GUARDIAN 12s` (its time left, after any buff and
    Mend) in place of `GUARDIAN READY`, the focus bar does not glow ready,
    and the touch ABILITY button is drawn empty (`touch.md`). Look:
    `frontend/shots/t36-ward.png`.
  - `G.ward = null` in `setClass`, `resetRun` (and so `newRun` and
    `enterHub`), `respawn` and `playerDie`. Tests: `frontend/tests/t36.mjs`, the
    task 4 steps and the three `t36-ward*` screenshots.
- **Stillness** (`stillUpdate`, `unveil`, `unseen` after `mendStep`; the
  class's `still: true`). `p.veil` is true while hidden, `p.stillT` the
  seconds still so far (up to `HEALER.stillT`), `p.veilK` how far the
  figure has faded (0 to 1 over `HEALER.fadeT`, drawing only, moved each
  step at the top of `playerUpdate` in every state). `playerUpdate` calls
  `stillUpdate(p, dt, il)` after the state switch, once the step's move
  input `il` and state are known: with `il` 0 in a state of `STILL_KEEP`
  (`free`, `mend`, `heal`) it counts `stillT` up and sets `p.veil` at
  `HEALER.stillT` (1.5 s); otherwise it calls `unveil(p)`, which clears
  `veil` and `stillT`, so the count starts again from the next still
  moment. The read of Mend is the one place move input is not move input:
  `playerUpdate` passes `stillUpdate` a `read` flag (the step began or ended
  in state `mend`), and with it a move key neither breaks `veil` nor
  resets `stillT`, as the read is rooted and the key only turns the healer.
  The step the read ends in counts as the read; the next step with the key
  still down is a move and breaks it.
  - **What keeps it:** no move input. Turning the camera, the lock, a shove
    (knockback) are not move input. Reading Mend (state
    `mend`), calling the guardian (it changes no state) and healing
    (`heal`) keep it while there is no move input. Turning in Mend's read by
    the stick or keys keeps it too (the read is rooted and only turns the
    healer); a heal used on the move does not.
  - **What breaks it:** any move input; any state outside `STILL_KEEP`
    (`attack` for a swing, the heavy and the dash, `dodge`, `guard`,
    `execute`, `held`, `hit`, `dead`, a plaque's `inspect`; the check at the
    top of `playerUpdate` catches a state entered outside the switch);
    `hurtPlayer` on any outcome that takes health (an unblocked hit, a dot
    tick, a chip; not a hit the invulnerability or a parry took whole);
    `grabPlayer`, `startExecute`, `playerDie`; and `setClass`, `resetRun`,
    `respawn`, which also put `veilK` to 0 (`enterHub` and `newRun` make a
    new player through `makePlayer` after `resetRun`).
  - **Being found** is the touch rule in `enemyUpdate` and what enemies do
    is `unseen(e)`, both in `enemies.md`; the D types in `d-enemies.md`.
    Online the page still owns `p.veil`: it is shown by a puppet's touch
    as drawn there and by the host's `found`, both in `coop.md` (the
    Healer's Stillness on the host).
    The combo is left alone: the meter drains as ever while aware enemies
    are near.
  - The HUD shows `HIDDEN` (`#veilM`, `08_hud.js`, class `on` while
    `p.veil`) at the right of the focus bar's row inside the vitals box, on
    desktop and touch. It is not shown while `G.inBoss` (the boss is never
    fooled, so the mark would lie); `p.veil` itself is unchanged. The look is in `rendering.md`. Looks:
    `frontend/shots/t36-fading.png`, `t36-hidden.png`, `t36-hidden-sewer.png` (and
    the `iphone-se-` copies).
- **Figure** (`makePlayerFig("healer")`): a plague doctor (the owner,
  2026-12-07). A long dark coat to the ankles with a shoulder mantle, brass
  buttons and a belt of two glowing vials; a dark hood and a wide-brimmed
  hat with a band of the class blue on `headN`; the head sphere is the pale
  mask, with a beak (a cone tipped 0.3 rad down from straight ahead) and two
  round glass eyes in brass rims that glow blue. A mace in `handR` and a
  book in `f.book` on `handL` (its pages carry a faint glow), as before, so
  `f.tips` and `drawMendFx` are unchanged (the Mend's motes rise from the
  book's origin, now the end of the hand). The book is held by its bottom
  edge: `f.book`'s origin is 0.06 m past the hand along the arm, the book
  rises from it along its +Y, its cover is on +Z and its pages on -Z. Its
  angles are never set by hand: `aimBook(f, t)` (`07_render.js`, run at the
  end of `posePlayer`) works them out each frame from `hips`, `chest` and
  `armL` so that, in the figure's frame, the book's width runs level across
  the body and it rises forward at `t` radians from flat (0 lies flat with
  the pages up, PI / 2 stands upright with the pages to the chest). The
  poses only pick `t`: `BOOK_T` (0.85, pages to the eyes) at rest and in
  every state that does not say otherwise, 0.85 to 1.25 in the Mend's read,
  PI / 2 in the guard, and 1.9 to -0.1 in the slam, which lays it cover down
  on the floor. At rest `armL`'s `r[2]` is -0.5, so the hand is in the
  middle of the chest. Looks:
  `frontend/shots/t36-idle.png` and the other `t36-` looks. `posePlayer` holds the book up at the chest, closes it for the
  guard and raises it for the slam; `poseBase` does not reset `f.book.r`,
  so each pose sets it.
- The class colour is `AZURE` (0.45, 0.65, 1), told from `CYAN` and
  `VIOLET` by the class card and by the library's books
  (`frontend/shots/t36-card.png`, `frontend/shots/t35-books-classes.png`).
- Tests: `frontend/tests/t36.mjs` (Mend: the heal, the root, the cut, the chip, a
  hit in the read, two Mends, `full`, a hold and death, the clears, the hall's
  dummy, the HUD line, two screenshots; the mace's steal, the class's table, co-op
  refusing it, the block from behind, the parry heal, the counter's
  damage, steal and lapse, screenshots of the idle, the chain, the slam,
  the guard, a block, a parry, the field in the hall and the card;
  Stillness: the 1.5 s and what keeps and breaks it (Mend's read held on a
  move key keeps it, the same key in `free` breaks it), the idle husk, the
  hunter that searches, touch, the boss, the guardian's first strikes only,
  a brood mother's rats, the grabber and the siren, the clears through a
  death, the hall, a class change and a new run, the HUD mark and three
  looks; a dot's and a foe's hit on an unseen enemy leaving its last-seen
  spot alone; a bot fight of the first pack of cave 99, a smoke check;
  online over the fake link, a guardian's first strike cancelling on the
  host, a guardian kill paying no bonus, focus or tool, and the slam's
  shove on the host), `frontend/tests/coop-healer.mjs` (the host's side of those),
  `frontend/tests/t25.mjs` (the guardian striking
  the crocodile's wind-up on land without cancelling it), `frontend/tests/t24.mjs` (a still healer in a pool room, and in an eel's
  water) and the `healer` case of `frontend/tests/t6.mjs`.

## The drawn figure

`posePlayer` poses the block figure every frame, and `render` then draws it
through `rigDraw` (`07k_rig.js`), never `R.drawNode` itself. For a class with a
look (`RIG_LOOKS`, the Tanker only) and its files in, with `figures` rigged, the
block figure is not drawn. The rigged body plays the clips of `RIG_CLIPS`
(`characters.md`, "Clips and moves"): each move's clip fitted to its `wind`, `act`
and `rec` so the clip's hit frame is drawn as the active window opens, locomotion
on the simulation's own `walk` and `speed`, and a clip for the dodge, guard, hit,
guard break, heal and death. A state or move with no clip (the Tanker's `held` and
`execute`, every state of a class with no table) is posed by `posePlayer` as before
and carried onto the rig (`rigFallback`: the hips, chest, head, upper arms and
thighs, an elbow or knee being the block's arm or leg with a fixed bend). On the
fallback the block root's matrix places the rig whole; on a clip only its place,
yaw, scale and water sink do, since a clip that lies the body down must not be
tilted again by `dead`'s root. The block nodes named as sockets (`handR`, `handL`,
`armL`, `armR`, `headN`, `chest`) are given the rigged body's matrices, so what
reads them back (`f.tips`, the grapple's line, the Healer's veil between the head,
arms, hands and chest) follows it; every other node, the children of the socket
nodes included (the block mace, `f.book`, `f.orb`, `f.pistols`), keeps the block
figure's matrix. The simulation is unchanged: no timing, reach or damage depends
on the figure.

## Recipe: add or tune a move

Edit `MOVES` in `06_game.js`. Fields: `wind`, `act`, `rec` (seconds), `dmg`,
`post` (posture damage), `range`, `arc` (radians, `TAU` for all round), `lunge`
(distance moved), `knock` (the enemy's knock speed on a hit, in place of
5, or 9 for a `heavy` move), `ifr` (invulnerability from the move's start;
keep a dash attack's at 0.15 or below, see the dodge above), `next` (the chained move), `anim`, `tilt` and `dir`
(slash arc shape), `heavy`, `lance` (straight thrust effect), and `blast`
(`{ d, r, dmg, post }`: an `explode` `d` metres ahead when the act starts,
in place of the melee hit), and `reach` (aims as far as `range`, drawn as a
cut out of a small tear beside the target; give it a narrow `arc`). A ranged
move has
`proj` instead of the melee fields: `speed`, `dmg`, `post` and `kind`, with
`life`, `big` and `heavy` optional. `pellets` fires that many shots at once,
`spread` radians apart. A `proj` move with a `lunge` slides the player
forward while it fires. If you use a new `anim` name, add its pose to the
`attack` case of `posePlayer` in `07_render.js`. For a class with a rigged look
(the Tanker), a new move is drawn on that block pose until it has a clip and
marks in `RIG_CLIPS` (`characters.md`, "Recipe: add a clip for a move"); a move
whose timing changes keeps its clip, since the marks are fitted to `wind`, `act`
and `rec` each frame.

A move that moves, places or hits must also keep the rules of height
(`height.md`, "Fights" and "Classes' moves"): a slide stops at an edge
(`bodyMove`'s `edge`, `groundReach`), a placing ends where `standAt` says
and goes through no block (`bodyPasses`), and a hit asks `blowReaches` with `blowOpen`,
`shotMeets` or `burstReaches`. Run t63 and t65 with `JUMP=1`.

## Recipe: add a class

1. Add an entry to `CLASSES` in `06_game.js`, copying an existing one. Give it
   `hidden: true` if a plaque code unlocks it. `chain`,
   `heavy` and `dash` name moves; `tool.id` and `special.id` name behaviours.
2. Add its moves to `MOVES`.
3. If the tool or ability is new, add a branch to `useTool` or `useSpecial`.
4. Add a branch to `makePlayerFig` in `05_figures.js` and set `f.rim` and
   `f.tips`.
5. Add an idle arm pose and guard pose for it in `posePlayer`.
6. Add a case for it to `frontend/tests/t6.mjs` and run that script.

The class picker and HUD read `CLASSES` and need no changes.

## Known problems

- Balance is untested by hand. In bot runs the Fighter looks strongest and a
  pack kills a passive player in about seven seconds.
- Hiding and shooting with a ranged class is not prevented. An enemy that is
  hit runs to where the shot came from, which is the only counter.
- The Assassin's blink picks its own target when nothing is locked, which may
  not be the enemy the player meant.
