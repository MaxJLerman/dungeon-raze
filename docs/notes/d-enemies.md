# D enemies and behaviour hooks (`06b_ebeh.js`, `05b_dbodies.js`)

The shared state machine is left alone for E. A D type adds what it needs
through three tables, keyed by its type name, and a type with no entry in a
table runs exactly as before.

- **`EBEH`** holds optional hooks per type. The header of `06b_ebeh.js` lists
  them with their arguments; `c` is what `enemyUpdate` already worked out
  (`{ p, w, dx, dz, dist, toP, alive }`).
  - `step(e, dt, c)` runs each awake step, before the state switch, and true
    skips the switch. `chase(e, dt, c)` runs in `chase` before the shared
    steering and true means it handled the step.
  - `canAttack(e, c)` false stops `chase` starting an attack, melee or shot,
    and taking a token.
  - `wind(e, c)` and `act(e, dt, c)` run for an `atk.kind` the shared code
    does not know.
  - `hit(e, dmg, post, o)` runs in `hitEnemy` after the Riftwalker bonus and
    before the ambush multiplier. It returns `null` to let the hit land, or
    `{ dmg, post, blocked }` to change it; `blocked` hands the hit to
    `blockHit`, which counts it as an attack (`noticeHit`: flash, hunt, last
    seen, posture) but gives no damage, knock, flinch, hitstop or focus. Both
    share `noticeHit`, so they cannot drift apart. `o` is the options object
    of the hit and carries `src`, `heavy`, `fx` and `fz` (a blast's centre)
    and, **for a shot only, `sx` and `sz`, where it started**: `projUpdate`
    passes them and nothing else reads them. A hit hook that needs a facing
    uses the shot's start, else the blast, else the player. A shot also
    passes `plate` (true for a crocodile's plate, parried back) and `mouth`
    (the wall tunnel it was thrown from); only the crocodile reads them.
  - `atkOk(e, a, c)` runs in `chooseAtk(e, dist, c)` for each attack that
    passed the shared filters (trig, phase, minTrig); false leaves it out of
    the choice.
  - `hpFloor(e)` runs in `hitEnemy` once the damage is taken off, after
    every multiplier (ambush, backstab, berserk), and returns the least
    health the hit may leave. A `hit` hook's cap alone does not hold past
    those multipliers; this does. Only the crocodile has one (its marks).
  - `death(e)` runs at the end of `kill`.
  - `foot(e, x, z)` says whether `e` may stand at a point. Read it through
    `footOk(e, x, z)` (always true for a type with no hook). `eStep` refuses a
    step that `footOk` forbids, trying each axis alone so the body slides, and
    `keepFooting(e)` runs each update after every other mover (knockback,
    lunges, `separate`, rifts) for a type with a `foot` hook: it records a
    spot the body may stand on, or puts it back on the last one. When that
    spot is gone too it searches rings 0.25 m apart out to 4 m. The bloater,
    eel, siren (`waterFoot`) and grabber (`wallFoot`) use it.
  - `goal(e, c)` runs in `chase` after `canAttack` and returns a point to
    steer for in place of the player, or `null`. The enemy still faces the
    player, walks to the point when it wants to attack, and otherwise waits
    there and does not circle. `waterGoal` is the one in use: the footed point
    nearest the player but no nearer than `e.r + p.r + 0.4`, from a 0.5 m
    lattice within 12 m, looked at again every 0.5 s. With the player in the
    water the points about as near as the best form a ring, and the one
    nearest the enemy wins, so it stops on its own side.
- **`EFIG`** maps a type to a function that returns its finished figure, which
  `makeEnemyFig` calls first. **`EPOSE`** maps a type to `{ pose(e) }`, which
  replaces the body of `poseEnemy` (the dummy still goes first), or to
  `{ after(e) }`, called at the end of `poseEnemy` just before the glow. Both
  live in `05b_dbodies.js`.
- **`atk.kb`** on an `EDEF` attack sets the knockback speed that `hurtPlayer`
  gives the player, in place of the default of 7. The drowned's bash uses 14.
- **The rat** (`rat`, threat 0) is small, quick (5.2, `wade` 1.6, so about 8.3 in
  water) and soft. It swims but cannot attack while `waterAt` reads above 0.5
  (`EBEH.rat.canAttack`; 0.5 is still the shore). It bites, or pounces from
  range. A rat sent out by a brood mother is a rat in every way but kill
  rewards (below).
- **The drowned** (`drowned`, threat 1) carries a manhole cover. Its hit hook
  stops every hit within `guard` (1.05 rad) of its facing, in melee, shots and
  pellets: a light hit gives `guardLight` (a quarter) of its posture, a heavy
  hit all of it, and heavies break it open into a stagger. A blast (`aoe`), an
  execution and a staggered drowned ignore the cover, and so do hits from the
  sides and back. Its bash shoves the player (`kb` 14); its edge is a slower,
  harder overhead.
- **The brood mother** (`brood`, threat 1) keeps `BROOD.keep` (7 m) from the
  player and backs off from inside it, down to `BROOD.close` (3 m), where she
  stands her ground and bites. While hunting and in a state where she is up
  (`BROOD_STATES`), every `BROOD.every` (6 s) she sends out a rat behind her,
  away from the player, up to `BROOD.cap` (4) alive at once; the first goes
  `BROOD.first` (3 s) into a hunt. At the cap her timer holds at 0, so a
  rat killed is replaced `BROOD.every` after the slot opens, and when she is
  not hunting it is put back to the first rat's delay. She sends nothing when she is staggered,
  falling, unaware or the player is in the boss chamber. A sent-out rat has
  `mom` (her) and `born`, shares her post (so it returns to her room), and
  gives `BROOD.focus` (2) focus and no tool charge when it dies, and an
  execution of one gives `BROOD.focus` focus (not 12) and no Enforcer tool
  charge, beside the usual heal. She takes no
  attack token while she stands off. `respawn` rebuilds the enemies, so her
  rats are gone and her timer starts fresh.
- **D effects** live in `07b_dfx.js`, which `07_render.js` calls each frame:
  `drawClouds`, `drawShocks`, `drawSongs`, `drawWakes`, `drawMouths` and
  `drawDust`, and for each plate in flight `drawPlate`. Each reads the
  game's list (`G.clouds`, `G.shocks`, the singing sirens, the crocodile
  under the water or in its tunnels, `G.chunks`) and draws only effects
  (`R.sprite`, `R.ring`, `R.flat`, and `R.blob` for shadows), so the
  sewer's triangle budget is untouched. `resetRun` and `respawn` clear both lists.
- **The bloater** (`bloater`, threat 0, `bound: "water"`) floats in a pool or
  a gutter, slow (1.2) and soft, and waits at the shore nearest the player
  (`goal`). It bumps for 5 at 1.4 m. When it dies (`death` hook) it leaves a
  poison cloud in `G.clouds` (`CLOUD`: radius 1.5 m, 3 s, a tick every 0.5 s
  for 4). `cloudsUpdate` ticks everything inside, the player (`hurtPlayer`
  with `atk.dot`) and every enemy (`hitEnemy` with `o.dot`), so a cloud can
  hurt the pack that is next to it. `drawClouds` (`07b_dfx.js`) draws it.
- **The eel** (`eel`, threat 1, `bound: "water"`) lives in one body of water.
  It sets `e.safe` unless it is biting, recovering, flinching, staggered or
  glowing, so a hit only lands then. In a hunt, every `EEL.every` (8 s) it
  glows for `EEL.glow` (1.2 s) and then shocks its whole pool (`eelShock`): 22
  to the player standing in the water of its body, and 22 and 20 posture to
  every other enemy in it but eels (`aoe`, with `foe: true`, so the hit
  scores nothing for the player: `score.md`). Someone on the bank is safe. The
  shock goes in `G.shocks` and `drawShocks` lights the pool for `EEL.lit`
  (0.4 s). A hunt that ends starts the count again; an idle eel and a dead
  one never glow.
- **The siren** (`siren`, threat 2, `bound: "water"`) comes to the shore
  nearest the player. She starts no attack without a clear line to the
  player (`canAttack`), and plans only an attack whose trigger the player is
  already inside (`atkOk`, `sirenTrig`), since she cannot leave the water
  to close in. Up close she rakes (`rake`, then `rake2` from the other
  hand: plain melee, blockable and parryable, `claw` naming the hand for
  `poseSiren`). Her lunge (`kind: "grab"`, unblockable, reach 4,
  never through a wall or pier) calls `grabPlayer` with a target `SIREN.drag` (2 m) past the shore into her pool,
  at `SIREN.dragSpeed` (5 m/s) for `SIREN.dps` (8) a second (`sirenDrag`
  finds the spot; she backs off along the line as she drags so the player
  reaches the water). When the hold ends however it ended she cannot lunge
  or sing for `SIREN.grabCD` (6 s) and goes back toward her post, but she
  still rakes a player within `SIREN.near` (3.6 m). Her song
  (`kind: "song"`) pulls the player toward her at `SIREN.pull` (2.6 m/s,
  about half a walk, so walking away wins) while she can see them, never into
  her and never through a wall; a dodge breaks it. `drawSongs` draws it.
- **The drain grabber** (`grabber`, threat 1, `bound: "wall"`, `ambush: true`)
  is an arm in a tunnel grate, never moving, chasing or taking a token. It
  waits `hidden` for a player within `GRAB.r` (2.5 m) and `GRAB.arc` (1.2 rad
  either side) of its grate's facing in sight, then shows and strikes (the
  red unblockable warning, then `grabPlayer` with `GRAB.dps` 6 and `GRAB.speed`
  4 toward it). It stays shown `GRAB.show` (2.5 s) after a strike or a hold,
  and hides at once once it has taken `GRAB.back` (15) damage while shown,
  which also frees the player. It cannot strike again for `GRAB.rearm` (4 s)
  after hiding. A heavy flinch or a kill frees the player too.

## The Healer's guardian and the D types

The guardian's first strike (`wardFirst`, `player.md`) sees an enemy in the
shared `"wind"` state with an attack that is not a `"shot"` or `"volley"`,
or in `"hold"` holding the healer, within `HEALER.firstR` (4 m, centre to
centre) and passing `wardCan`; a non-boss is cancelled into `"hit"`
(`o.cancel`, `enemies.md`). Two things stand as built, by ruling: the reach is measured
centre to centre (so a long wind-up begun from beyond 4 m, a siren's
lunge or song, is not seen), and a strike a type's hook blocks (the
drowned's cover) still spends the 2.5 s cooldown. The guardian also needs a
clear line from the healer (`wardSees`). Each D type, checked one by one
(t36 has a step for each type marked so):

- **Rat** (t36): bite and pounce wind up in the shared state: seen and
  cancelled. A brood mother's rats are rats.
- **Drowned** (t36): bash and edge wind up in the shared state and are seen,
  but its cover takes the strike as it takes any hit: the guardian strikes
  from the healer's right shoulder, which is inside `guard` of the facing of
  a drowned winding up at the healer, so the hit is `blocked` (a quarter of
  the posture, no damage, no cancel) and the 2.5 s cooldown is spent. A
  drowned turned more than `guard` away from the shoulder is cancelled.
- **Brood mother** (t36): her bite winds up in the shared state: seen and
  cancelled (poise 1). Sending out a rat is not an attack and has no wind-up.
- **Bloater** (t36): the bump winds up in the shared state: seen and
  cancelled. Its death cloud is not an attack and is not stopped.
- **Eel** (t36): the bite winds up in the shared state. The eel's `step`
  works out `e.safe` from its state before the switch, so in the step its
  wind-up starts it is still safe and passed over; it is seen and cancelled
  from the next step (1/60 s later, of a 0.45 s wind-up). Under the water
  (`safe`) it is never struck. **Not intercepted: the shock.** Its glow is
  a timer in its own `step` (`glowT`), never `"wind"`; a glowing eel is not
  safe, so a plain strike may hit it, but nothing cancels the glow.
- **Siren** (t36): the rake and `rake2`, the lunge (`kind: "grab"`) and the
  song (`kind: "song"`) all wind up in the shared state: seen and
  cancelled. Holding (dragging) the healer, she is struck and the hold
  ends, as for any non-boss holder. The lunge starts from up to her `trig`
  (5 m) plus a share of her radius and the song from 3 to 12 m, so a lunge
  or song begun beyond 4 m is not seen.
- **Drain grabber** (t36): its strike starts in its own `step`, which shows
  it (`hidden` off) and puts it in the shared `"wind"` in the same step, so
  it is seen that step and cancelled; holding the healer, it is struck and
  lets go. The guardian's hits count toward `GRAB.back` like any hit.
- **Old Sluicejaw** (`croc`, a boss, poise 2): **never cancelled.** In its
  land mode its attacks (b1 to b3, the tail, the death roll's lunge, the
  rearing slam it surfaces in) wind up in the shared state and are seen:
  struck for damage, and the wind-up goes on; holding the healer in the
  death roll it is struck and the roll goes on. **Not seen at all:** the
  burst as it comes up (it is hidden in `rise` and the burst has no
  wind-up), the plates of its tunnel phase (aloft, thrown from its own
  `step`'s `throwWind`, and shots besides), the falling ceiling (no enemy)
  and anything while it is under (hidden). Its fall bloaters are bloaters.
  Its own case is in `tests/t25.mjs` ("the healer's guardian strikes its
  wind-up on land and does not cancel it": b1 wound up, struck for damage,
  still in `wind`), as it needs its cavern; the boss rule is also the
  Warden's step in t36.

## The Healer's Stillness and the D types

Stillness (`player.md`) hides a still healer from every way an enemy finds or
aims at the player. The shared rules (`canSee`, the idle wake-up, `alertE`
with no waker, `noticeHit` for hits that are not the player's, the touch
rule) are in `enemies.md` and hold for every D type. Each hook in `EBEH` that
finds or aims at the player by its own test reads `unseen(e)` first; each
hook left alone is listed with the reason.

- **Drain grabber** (t36): its hidden post's trigger (`step`) adds
  `!unseen(e)`, so it does not show or strike at a hidden healer in reach
  and arc. Left alone: its `act` (a strike already wound up comes down where
  it was aimed, as any attack's), and the holding branch of `step` (a hold
  breaks Stillness).
- **Eel** (t24): `eelShock` hurts the player in its water only when
  `!unseen(e)`: it feels the player in its pool, not a still healer. The
  shock still goes off, lights the pool and hits every other enemy in it.
  Left alone: the glow's timer (it runs while the eel hunts, whatever it
  finds), `goal` (`waterGoal`, chase steering only, and `chase` ends when
  `canSee` fails), `foot` and `death`.
- **Siren** (t36, t24): `canAttack` adds `!unseen(e)`, so no rake, lunge or
  song starts at a hidden healer; the song's pull (`act`, kind `"song"`)
  returns when `unseen(e)`, so a song already sung pulls no hidden healer.
  Left alone: the lunge's grab in `act` (an attack wound up comes down where
  it was aimed), `atkOk` (planning, behind `canAttack`), `chase` and `goal`
  (chase steering, which `canSee` ends), `step`'s drag (a hold breaks
  Stillness) and `sirenDrag`.
- **Brood mother** (t36): no change. Her new rat is woken with
  `alertE(r, true)`, no waker, which a hidden healer refuses (`enemies.md`):
  the rat stands unaware, so it takes no last-seen spot. Left alone:
  `canAttack` and `chase` (her stand-off, chase steering, which `canSee`
  ends).
- **Rat**: `canAttack` reads only the water. No change.
- **Drowned**: its `hit` hook reads a hit's origin (the player's spot as a
  last fallback), not a sense. No change.
- **Bloater**: `goal` (chase steering) and `death` (the cloud, whose ticks
  tell an unseen enemy nothing: `o.dot`). No change.
- **Old Sluicejaw** (`croc`) and its fall bloaters: a boss and arena
  enemies, never fooled (`unseen` is false for them). No change.
- **The Warden for two** (`EBEH.warden`, the co-op host only): a boss,
  never fooled. No change.

Every hook above calls `unseen(e)` with no player. On the co-op host the
hooks run inside `as`, so `G.player` is the enemy's target and its `veil`
is the one asked about (`coop.md`, the Healer's Stillness on the host). No
D type plays online yet (D is sealed in co-op).

## Tests

- Run `tests/t23.mjs` after any change to `06b_ebeh.js`, the D enemies, their
  bodies or where the sewer places them:
  `SCRIPT=$PWD/tests/t23.mjs node test.mjs smoke`. It checks each hook, the rat,
  drowned and brood mother (the cover over every kind of hit, her timer and
  cap, her rats' rewards and post), their bodies in every state, and the
  placement over seeds 1 to 12 (brood rooms and tunnels; pool rooms are t24's).
  Shots go to `shots/` (`t23-rat*`, `t23-drowned`,
  `t23-brood`, and `t23-fight-brood` and `t23-fight-tunnel`, which are the
  enemies awake in a real sewer): look at them.
- Run `tests/t24.mjs` after any change to the shared rules for bound types,
  hidden or safe enemies, the held state, or the bloater, eel, siren and
  drain grabber, and after any change to where they are placed:
  `SCRIPT=$PWD/tests/t24.mjs node test.mjs smoke`. It builds test types
  (`__w`, `__b`, `__a`) inside each step and deletes them after, checks the
  hooks on a real pool of D (seed 5), the hold, the cloud, the shock, the
  song and drag, the grate, and over seeds 1 to 12 the placement (no E type
  in D, a siren or eels in each pool room and never both,
  the siren near the crossing, eels in different bodies, every water-bound
  spawn on its footing, grabbers at grates, bloaters only in water). Shots
  go to `shots/t24-*`: look at them, above all `t24-fight-pool-siren` and
  `t24-fight-pool-eel`, which are real pool rooms with everything awake.

## Known problems

- The rat, the drowned and the brood mother are untested by hand. Their
  numbers (speed, health, the cover's angle, the brood timer, cap and
  distances, placement odds) and how they look were set by tests and
  screenshots only.
- The bloater, eel, siren and drain grabber, the hold and their placement are
  untested by hand. Set without a playtest: `CLOUD` (size, length, tick),
  `EEL` (the 8 s count, the 1.2 s glow, 22 damage), `SIREN` (the song's
  pull of 2.6 m/s, the 2 m drag, the 5 m/s drag speed, the 6 s cooldown,
  the rake's 10 and 12 damage and its 3.6 m reach during the cooldown),
  `GRAB` (reach, arc, the 15 damage that drives it back, the 4 s rearm),
  `HOLD` (the 2 s hold, 0.35 s per mash, the 1.5 s grace), the placement odds
  (0.5 siren room, 0.4 second eel, 0.35 gutter bloater, a third of grates)
  and how all of it looks. Whether the hold feels fair, and whether a siren
  room is too hard with rats and bloaters in it, are the questions.
- A hidden grabber is invisible until it strikes, and its grate is the only
  sign. The grates are drawn for every tunnel, so a grate with no grabber
  looks the same as one with one.
