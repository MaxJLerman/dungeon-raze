# D enemies and behaviour hooks (`06b_ebeh.js`, `05b_dbodies.js`)

The shared state machine is left alone for E. A D type adds what it needs
through three tables, keyed by its type name, and a type with no entry in a
table runs exactly as before.

- **`EBEH`** holds optional hooks per type. The header of `06b_ebeh.js` lists
  them with their arguments; `c` is what `enemyUpdate` already worked out
  (`{ p, w, dx, dz, dist, toP, alive }`). `c.w` is the ground of the enemy's
  level (`eWorld(e)`, `height.md`), the world itself with no blocks: resolve
  the enemy on it, and the player on `G.world`. One a hook makes (a rat, a
  bloater, a growth of the Pale Mother's) is made with its maker's `lv`.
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
    those multipliers; this does. It runs after every hit, lethal or not,
    and is told nothing of the hit, so a hook that acts on a killing blow
    tests `e.hp <= 0` itself. The crocodile has one (its marks), and the
    Grove's overgrown types (`clingFloor`, below).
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
  to the player standing in the water of its body (with the jump on, not to
  one more than `EEL.ground`, 0.4 m, over it: `height.md`, "Fights"), and 22 and 20 posture to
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
  - **She changes pools within her room** (`sirenPick`, `sirenGo`,
    `sirenMove`, `sirenEnd`; numbers in `SIREN`). `e.body` is the body she is
    in now, and `sirenRoom(e)` the other bodies of its room (none in a
    tunnel's gutter). Hunting, at most every `SIREN.look` (0.5 s) in her
    chase hook, she moves when she can see the player, holds no one, has
    not moved in the last `SIREN.hopCD` (4 s), the player is beyond the
    lunge's trigger from every point of her body (`sirenPts`, her footing on
    the 0.5 m lattice, cached on `e.pts`), and another body's point nearest
    the player (no nearer than `waterGoal` keeps) is at least
    `SIREN.hopGain` (2 m) nearer; the nearest such. The line runs from her
    own point nearest that one and must be clear for her body
    (`sirenClear`: `los` and `fieldAt >= e.r` every 0.25 m), so a pier or
    pillar rules a body out. Its dry length (`sirenGap`) of at most
    `SIREN.leapGap` (3.2 m) is a leap, else a swim. A leap then clears the
    gap and no more: it lands at the target body's point nearest her side,
    from her own point nearest that, and she swims on from there. Over seeds 1 to 8 the
    pools next to each other in a room sit 2.5 to 3.5 m apart on the
    lattice (leaps) and the far pair of a three-pool room 9.5 to 11.5 m
    (swims).
  - A move is the state `"hop"`, which the shared switch has no case for,
    driven by her `step` hook through `e.hop.ph`: `go` (to the line's start
    in her pool, given up after 4 s), then `crouch` (0.4 s) and `air` (0.7
    s, `e.y` an arc 1.2 m high, landing on time: speeds passed to `eStep`
    are divided by the wade factor), or `sink` (0.6 s, shown and hittable),
    `under` (`e.hidden`, 4 m/s, `e.hop.left` the seconds to go, the last
    `SIREN.tell` of them `sirenTell`) and `rise` (0.5 s). She is not
    `aloft` in the air: melee reaches her. Her foot hook `sirenFoot` allows
    any open floor past `go`. `sirenEnd` puts her in the body she made for
    if she got within 1 m of it. If she is then not on footing of her own
    body (a wall rose across a swim or a crawl), it puts her at the nearest
    footing of either body however far, since `keepFooting` looks only 4 m
    out; then it holds her to its footing (`keepFooting`),
    moves her post (`hx`, `hz`, `hyaw`) to where she is, and after a swim
    holds attacks off for `SIREN.calm` (1 s). A flinch or stagger ends a
    move where she is.
  - **Knocked out of a leap.** A flinch or stagger in `air` over the water
    of either pool drops her into it (that body is hers). Over anything
    else she is stranded: `e.y` 0, a stagger of `SIREN.strand` (2.5 s), so
    open to an execution, `e.strand` set, then phase `crawl` at
    `SIREN.crawl` (1 m/s) to the nearest footing of the two bodies, a
    flinch on the way putting it off till it is over; after 8 s `sirenEnd`
    puts her back in the nearest of the two. `kill` already sets `e.y` to 0, so one
    killed in the air falls to the floor.
  - **The patrol.** Idle (state `idle`, so only while the player is within
    the 75 m that keeps an unaware enemy updated), she counts `e.patrolT`
    down, drawn from `SIREN.patrol` (10 to 20 s, `sirenPatrolT`) when unset
    and after every move. At 0, `sirenPatrol` picks at random a body of her
    room with a deep point (`sirenDeep`: water 1 m away in eight
    directions) on a clear line, its deep point nearest the body's own
    point, and she swims there: never a leap on patrol. A wake-up during a
    move sets `aware` and leaves the state alone (`alertE` changes only
    `idle` and `return`), so she finishes it and comes up hunting. There is
    no fixed home: a hunt that ends leaves her in the pool she is in, her
    post moved there.
  - **How the moves look.** `poseSiren` has a case for `"hop"` by phase
    (crouch low with arms back; in the air out of the water, arms up and
    the tail straight behind, `tailY` the height the tail runs along; sink
    and rise straight down and up; crawl hand over hand) and the stranded
    stagger lies on the floor (hips at 0.14, tail at 0.06, chest down,
    flopping); so do a flinch while stranded and death on the floor
    (stranded, or anywhere `waterAt` reads under 0.5), slumped flat instead
    of sinking. `drawSirenTell` (`07b_dfx.js`, after `drawSongs`) boils
    bubbles, a churn and two rings at `hop.tx, hop.tz` while `sirenTell`,
    on water only. Shots: `t24-siren-leap`, `t24-siren-strand`,
    `t24-siren-surface`.
- **The drain grabber** (`grabber`, threat 1, `bound: "wall"`, `ambush: true`)
  is an arm in a tunnel grate, never moving, chasing or taking a token. It
  waits `hidden` for a player within `GRAB.r` (2.5 m) and `GRAB.arc` (1.2 rad
  either side) of its grate's facing in sight, then shows and strikes (the
  red unblockable warning, then `grabPlayer` with `GRAB.dps` 6 and `GRAB.speed`
  4 toward it). It stays shown `GRAB.show` (2.5 s) after a strike or a hold,
  and hides at once once it has taken `GRAB.back` (15) damage while shown,
  which also frees the player. It cannot strike again for `GRAB.rearm` (4 s)
  after hiding. A heavy flinch or a kill frees the player too.

## Glowcap Grove's enemies (`06g_grovebeh.js`, `05c_grovebodies.js`, `07d_grovefx.js`)

The Grove's types are added to `EDEF` at load time (`EDEF.puffer = ...` in
`06g`), so `rankDefs` scales them with the rest when a run starts: in the
Grove (D) every attack's `dmg` is times 1.2 and its `wind` times 0.9
(`enemies.md`, **Ranks**). Their bodies and poses are `EFIG` and `EPOSE`
entries in `05c`; their effects are drawn by `drawGroveFx()` (`07d`), called
beside `drawWakes()`. The Grove's packs are made of these and the overgrown
types (`grove.md`, **Spawns**).

- **The spore puffer** (`puffer`, "Spore Puffer", threat 1, 40 health, 30
  posture, poise 0, speed 1.6, `r` 0.6, sight 14) is slow and bulbous, a sac
  under a broad cap, its gills and the vent on its front glowing a sickly
  yellow-green (not the scenery caps' blue-green). Its one attack, `spray`
  (`kind: "spray"`, wind 0.9, act 0.35, rec 0.8, 6 damage, reach 4, arc 0.6,
  trig 4), is a swell through the wind-up (`posePuffer` scales the chest up
  to 1.38, the gills light) and a cone of spores in the act. Its `act` hook
  reaches a player within `reach` and within `arc` radians of its facing
  (centre to centre) with a clear line (`w.los`, so a stalk gives cover), once an attack, on any step of the act,
  through `hurtPlayer`; only a `"hit"` result also calls `blotPlayer(2)`, so a
  block, a parry or a dodge's invulnerability gives no blot (a guard facing
  it takes the chip and no blot). Poise 0, so any hit in the wind-up stops
  the spray. Its `death` hook leaves a spore cloud. `drawSpray` draws spores
  leaking from the vent in the wind-up and the cone in the act and the first
  0.7 s of the recovery.
- **The spore cloud** is a `G.clouds` entry with `kind: "spore"` (`SPORE`:
  radius 1.2 m, 3 s, a tick every 0.5 s). `cloudsUpdate` reads the kind: each
  tick with the player inside it calls `blotPlayer(1)` and nothing else, so it
  hurts nobody, the player or any enemy. Both kinds keep their maker's level
  (`lv`), and with the jump on reach the player only within `r` up and down of
  it (`height.md`, "Fights"). A cloud with no `kind` is the
  bloater's, as before (`CLOUD`). `drawClouds` draws a spore cloud as the
  bloater's, in a dusty yellow-green with its ring on the floor (the bloater's
  colours and ring are unchanged). Blots refuse in god mode and off play
  (`grove.md`).
- **The root crawler** (`crawler`, "Root Crawler", threat 1, 34 health, 30
  posture, poise 0, speed 3.0, `r` 0.45, sight 12, `cd` 4, `ambush: true`, so
  it starts `hidden` and takes no part in waking) is a knot of root with
  tendrils and two pale eyes. Its `step` runs its whole cycle, in `e.cw`:
  - `"under"` (hidden): toward a player it can see (alive, `!unseen(e)`,
    within `sight` with a clear line) through `eStep`, turning by `turn`,
    then `w.resolve`, as nothing else resolves a hidden body. Within the
    snare's `reach` (1.2 m) it holds still, and once its `rearmT` is 0 it
    starts the tell (`SFX.tele(true)`).
  - `"tell"` (hidden, still): `crawlerTell(e)` is true for the snare's
    `wind` (0.7 s; 0.63 in D). `drawRipple` draws rings running out from it
    and root tips pricking the moss; while it moves under, a dark swell with
    rings trailing behind; still, a faint slow pulse.
  - It surfaces (`crawlerRise`): `hidden` off, held at the spot it rose at
    (`ux`, `uz`), state `"rec"`. A player still within `reach` (centre to
    centre) and not invulnerable is hit through `hurtPlayer` (the `snare`
    attack: 4 damage, 5 in D, `unb`, so a guard does not stop it) and rooted
    (`rootPlayer(e, ROOT.max)`, `player.md`, **Roots**): `"snare"`. Else
    `"up"` for the snare's `rec` (1 s), hittable.
  - `"snare"` lasts while `p.root > 0` and `p.rootBy === e`; however the root
    ends, it turns `"up"` with no time left, so it sinks at once.
  - Sinking (`crawlerSink`) hides it, makes it unaware and idle, clears its
    posture and sets `rearmT` to its `cd`, 4 s before the next tell.
  A flinch, recoil or stagger while up runs the shared timers (the step
  returns false for them, `CRAWL_BUSY`), so it can be staggered and executed
  up. Its `hit` hook calls `releaseRoot()` when it holds the player's root,
  so any hit that lands (none can while it is hidden) cuts the player free.
  The `snare` attack has no `trig`, so `chooseAtk` never picks it.
- **The wailcap** (`wailcap`, "Wailcap", threat 0, 20 health, 10 posture,
  poise 2, speed 0, `r` 0.5, sight 10, no attacks, `aloof: true`) is a
  squat mushroom with a violet cap over pink gills (not the scenery's
  blue-green) and a mouth low on its stem. It never moves or attacks: its
  `step` always returns true (but in a stagger, whose shared timer runs), so
  it takes no token and never calls `eStep`, and it pins itself each step
  to where it first stood (`hx`, `hz`), so a shove does not move it.
  `aloof` is a shared flag (`enemies.md`): the shared sight never wakes it
  and it wakes no neighbour, so only its own rule acts.
  - **The wind-up.** Once it sees the player (alive, `!unseen(e)`, within
    `sight` with `w.los`, all round, no cone) and its `wailCD` is 0, it
    wakes itself (`alertE`, which an aloof type passes on to nobody, so a
    hit on it after that is no ambush) and winds up for `WAIL.wind` (1 s,
    `e.wailT`; `wailWinding(e)`), swelling and pulsing pink. A stagger loses
    the wind-up. Killing it in the wind-up stops the scream.
  - **The scream** (`wail`): it takes the player's spot and movement as its
    last seen, `SFX.wail()`, and calls `alertE(o, true, e)` for every `o` in
    `G.enemies` with `o.node === e.node`, not dead, not `def.ambush`, not
    `def.dummy`, not `def.boss` and not aware. `by` hands on its spot, so a
    hidden Healer does not stop it. A woken one wakes its own neighbours
    within 12 m as `alertE` always does.
  - **Again.** `wailCD` is set to `WAIL.every - WAIL.wind` after a scream,
    so while it still sees the player it screams every `WAIL.every` (4 s).
  - **Forgetting.** Its `step` skips the shared chase, search and give-up,
    so it ends its own hunt: once it has not seen the player for
    `WAIL.forget` (2.5 s, a search's `PURSUIT.look`; `e.wailLost`, held at 0
    through a wind-up) it is unaware and idle again. So a wailcap the
    player walked past, or left after clearing its glade, no longer counts
    as a fight for the combo's meter (`scoreFighting`, `score.md`). It
    winds up afresh when it sees the player again.
  - **The look** (`poseWailcap`, `drawWail`): the cap swells and the glow
    pulses quicker through the wind-up, with a ring at its foot; the scream
    shudders it, gapes its mouth and sends three pink rings out over the
    floor for 1.2 s.
- **The lurkcap** (`lurkcap`, "Lurkcap", threat 1, 45 health, 40 posture,
  poise 1, speed 0.6, `r` 0.55, `ambush: true`, `disguise: true`) hides
  among the glowing caps (the dressing puts 3 or 4 round every lurkcap
  spawn, `grove.md`).
  - **Hidden.** It starts `hidden`, so it is skipped by targeting, the
    lock, `hitEnemy` and clouds as any hidden enemy is, but `disguise`
    keeps it drawn (`07_render.js`): a cap in `GROVE_GLOW`'s colours with
    its stem in `GROVE_STEM`, its tendrils drawn in, with no eyes, wind-up
    glow, shadow or name tag.
  - **The reveal.** A player within `LURK.reveal` (2.5 m) with a clear line
    and `!unseen(e)` shows it (`hidden` off, `alertE`) and it lashes at
    once, with no token: `lash`
    `{ style: "sweep", wind: 0.35, act: 0.12, rec: 0.6, dmg: 10, reach: 2.2, arc: 1.2, chain: 2 }`,
    a plain melee attack (blockable and parryable). For an enemy the
    shared `chain` names the next attack, so the lurkcap's `step` runs the
    lash's `rec` itself (Ruling P3 of the plan): while `e.lashN < chain` the
    next strike's `act` follows at once, then the `rec`, and the shared
    `rec` never sees it. So it strikes twice; a player knocked out of reach
    by the first (at the edge of 2.5 m) can be missed by the second.
  - **After.** It stays shown and fights where it stands: its `chase` hook
    turns it to the player, creeps at 0.6 toward a player out of reach and
    lashes again when the lash's reach, its cooldown and a token allow.
    Left alone shown, it takes notice again only within `LURK.reveal`.
  - **The look** (`poseLurkcap`): it rears, its tendrils swing out and
    sweep the other way on each strike.
- **The overgrown husk, brute and spitter** (`ohusk`, `obrute`, `ospit`,
  "Overgrown Husk", "Overgrown Brute", "Overgrown Spitter") are copies of
  `husk`, `brute` and `spit` (their attacks copied too) with `cling: true`,
  and fight exactly as those. Their bodies are the cave's (`makeEnemyFig`
  builds them for a type not in `EFIG`) greyed toward moss, with small
  glowing caps on the back and moss on the shoulders; the brute's shield
  arm pose is read for `obrute` too.
  - **`clingFloor(e)`** is their `hpFloor`: if `e.hp <= 0 && !e.clung &&
    !e.def.dummy` it sets `e.clung = true` and `e.clingT = 1.5` and returns
    1; otherwise `-Infinity`. So the first killing blow leaves one on 1
    health, once, and any later damage, a cloud's tick included, kills it.
    By rule (R5 of the plan) an execution kills it outright with no cling
    (it is `kill`, not a hit). The dummy never clings.
  - **Clinging.** While `e.clingT > 0` (counted down by their `step`) the
    body sags and its caps glow bright (`poseOvergrown`, an `EPOSE` `after`
    that raises the caps' `em0`, since `setEm` follows it), with a pulsing
    glow over it and a ring at its feet (`drawCling`).
- **The look.** `t40-puffer-swell`, `t40-puffer-spray` (the cone and its
  blots), `t40-crawler-ripple` (the tell's rings round the player's feet)
  and `t40-crawler-snare` (up, its front tendrils run along the floor to the
  player's feet; the HUD's buff line says ROOTED). `t40-wailcap-scream`
  (the pink rings over the floor, a husk behind it woken), `t40-lurkcap-hidden`
  (a real lurkcap of Grove 5 among its caps, hard to pick out),
  `t40-lurkcap-lash`, `t40-overgrown` (the three side by side) and
  `t40-overgrown-cling` (sagging, its caps and a ring glowing).

## The Pale Mother (`06h_mother.js`, `05d_mother.js`, `07e_motherfx.js`, `07f_trip.js`)

Glowcap Grove's boss, rooted in the middle of the heart glade, which is her
chamber (`world.boss`, `grove.md`). The design is
`docs/superpowers/specs/2026-11-30-pale-mother-design.md`. She is built
whole: her body, place, stages, spore burst and root sweep, her death and
the exit, her growths, the swallow, the root lanes and the bad trip
(`grove.md`, "The bad trip"), with a stage control in the dev menu
(`dev-menu.md`). Nobody has fought her by hand.

- **Numbers.** `MOTHER` holds every number of hers, all first guesses:
  `r` 2.2, `top` 4.2, `turn` 0.6 rad/s, `marks` `[0.75, 0.5, 0.25]`,
  `stageTm` `[1, 0.85, 0.72, 0.61]`, `roarT` 1.0, `light` `[0.45, 1, 0.8]`
  (the Grove's teal) and `spike` 0.4. Her growths: `growCap`
  `[0, 0, 2, 3, 4]` (the most standing at once, by phase), `grow` (the
  weights of their types: puffer 0.45, crawler 0.4, wailcap 0.15), `rise`
  1.0 s, `growNear` 5 and `growFar` 10 m from her, `growClear` 2.5 m from
  the player at least, `growFloor` 1.2 (the `w.fieldAt` a spot needs). Her
  swallow: `swallowW` 1.0 m, `heal` 0.03 (a share of her health a
  second) and `swallowGap` `[0, 0, 0, 12, 0]` (by phase, the least time
  from one swallow's start to the next she may choose). Her root lanes:
  `laneOut` 12 m, `laneMin` 3 m (the nearest a lane may start), `laneW` 1.0 m, `laneSpeed` 10 m/s plus `laneGain` 0.2 a
  second in stage 4 up to `laneMax` 4 more, `lanePad` 0.4 m, and from
  `lane2At` 15 s into stage 4 a second wave `lane2Gap` 0.8 s after each.
  Her bad trip: `tripBase` `[0, 0.15, 0.35, 0.55, 0.75]` (by phase),
  `spikeLife` 4 s and `tripFade` 2 s (`grove.md`).
- **Her table.** `EDEF.mother` is added at load time as the Grove's types
  are, so `rankDefs` scales it: "The Pale Mother", 900 health (1125 in D),
  posture 160, poise 2, threat 2, `boss` and `arena`, `fell` "THE PALE
  MOTHER FALLS", `cd` 1.4, `speed` 0.1 (never used: a speed of 0 is NaN in
  the poses), `turn`, `r` and `top` from `MOTHER`, `sight` `GROVE.heartR`
  (15, her chamber's radius, so she never wakes for a player outside it,
  which would reset her at once), `marks`, `stageTm`, `roarT` (1.0 for each
  phase), `light` and `lines` (2 "Her brood stirs", 3 "The Pale Mother
  hungers", 4 "The roots wake"; `enemies.md`, **Boss flags**). Her attacks:
  - `burst` `{ kind: "burst", wind: 1.0, act: 0.3, rec: 0.9, dmg: 8, r: 2.2,
    reach: 16, trig: 16 }`: the `wind` hook aims it as the wind-up ends, at
    the player's spot no further than `reach`, stepped back toward her in
    0.25 m until `w.los` from her holds, so it lands short of a stalk
    (`e.bx`, `e.bz`). The `act` hook lands it on the act's last step, once:
    a player within `r` of the spot with a clear line from it is hurt
    through `hurtPlayer`, and only a `"hit"` also calls `blotPlayer(2)` and
    `tripSpike()`. So a guard facing her (a block), a dodge's
    invulnerability or a stalk in the way takes all three. It plays
    `SFX.puff()` as it lands.
  - `sweep` `{ kind: "sweep", wind: 0.8, act: 0.25, rec: 0.8, dmg: 9, reach:
    4.5, trig: 5, ground: 0.8 }`: the `act` hook reaches a player within `reach` of her
    middle on any step of the act, once, through `hurtPlayer` (blockable).
    So standing next to her is not safe; a dodge or stepping out stops it.
  - **Height** (`height.md`, "Fights"): with the jump on, what runs along the
    floor is a ground attack (`ground`): the sweep covers 0.8 m, the swallow
    (`grabPlayer` asks it of her `e.atk`) and the lanes 0.4 m, so a jump clears
    them. The burst covers her height.
  - `grow` `{ kind: "grow", from: 2, wind: 1.2, rec: 1.0, trig: 40 }`:
    `atkOk` picks it only while she has fewer living growths than
    `growCap[phase]`. Its act (on the act's first step, which ends the act:
    neither it nor the swallow has an `act` length) is `motherGrow`.
  - `swallow` `{ kind: "swallow", from: 3, wind: 2.3, rec: 1.2, reach: 12,
    trig: 12 }`: **its wind-up is the design's "about 1.5 s"** after D's
    0.9 and her stage's tempo: 2.3 × 0.9 × 0.72 = 1.49 s in stage 3 and
    × 0.61 = 1.26 s in stage 4 (it was 1.5, which gave 0.97 and 0.82 s:
    too short to read the root coming). The stage tempo stays, so the fight
    still speeds up; her `step` stores the player's spot in `e.sw` on the
    wind-up's first step (`e.t === 0`, so a test that starts the wind-up
    by hand gets it too). Its act, on the act's first step: a living
    player within `swallowW` of the segment from her middle to `e.sw`
    (`segDist`) is seized through `grabPlayer(e, { dps: 4, tx: e.x, tz:
    e.z, speed: 7, press: 0.175, limit: 5 })`, which refuses a dodge's
    invulnerability, god mode, the grace after a hold and the usual states;
    seized, her state is `"hold"`, else `rec`. Stepping 2 m off the line in
    the wind-up, or a dodge as it arrives, escapes. It deals no hit of its
    own: the hold's `dps` hurts (4 a second, as `dot`).
    **More often in stage 4.** `atkOk` refuses it within
    `swallowGap[phase]` s of the last swallow's start (`e.swAt`, set with
    `e.sw`): 12 s in stage 3, none in stage 4, where it takes an equal
    share with the burst and the lanes. Over three minutes 7 m from her
    (t41) that is about 3.7 swallows a minute in stage 3 and 8.3 in stage
    4, with 9.3 lane waves a minute: more swallows, and the lanes not
    crowded out. `motherReset` clears `e.swAt`.
  - `lanes` `{ kind: "lanes", from: 4, wind: 1.0, rec: 1.0, trig: 40, dmg:
    10 }` (12 in D): her `step` stores, on the wind-up's first step, the
    player's spot and the camera's yaw (`e.ln = { x, z, yaw }`, `cam.yaw`:
    as the player sees it, so a lock that turns the camera turns the
    cross). Its act, on the act's first step, which ends the act, is
    `laneWave(e, e.ln, e.ln.yaw)`, and plays `SFX.thud(true)`.
    - **`laneLines(P, yaw, w)`**: the four lines round P, ahead `(sin yaw,
      cos yaw)`, behind, right `(-cos yaw, sin yaw)` and left, each `{ x0,
      z0, dx, dz, len }`. Each starts `laneOut` out along its direction,
      pulled in by 0.25 m steps while `w.fieldAt` there is under half its
      width (so one whose 12 m lies in rock starts at the chamber's wall),
      and runs toward P (`dx`, `dz` = minus the direction) for `len`: the
      distance to P, cut back by 0.25 m steps until `w.los` from its start
      holds, so a stalk between stops it short (its head ends at most
      0.8 m into the stalk, `los`'s step). A start pulled in shortens the
      lane, and **one pulled in nearer P than `laneMin` (3 m) is left out**:
      with the player's back to a wall a start could otherwise land 0.25 to
      0.9 m from them, inside the hit, and strike on its first step with no
      warning (the second wave has no wind-up, and its only warning is the
      travel). At 10 m/s 3 m is at least 0.3 s of travel seen. So a wave
      may have fewer than four, and the tell, drawn from `laneLines`, shows
      the same ones.
    - **`lanePush(e, P, yaw)`** pushes one wave of up to four (`laneLines`) onto `G.lanes`,
      each `{ x0, z0, dx, dz, s, len, w, t: 0, hit: false, by: e }`, at `s
      = laneSpeed + min(laneMax, e.t4 × laneGain)`. `e.t4` is the seconds
      since she entered stage 4 (her `step` counts it; 0 below stage 4).
    - **`laneWave(e, P, yaw)`** is a `lanePush`, and once `e.t4 > lane2At`
      also arms a second wave (`e.lane2` = `lane2Gap`). Her `step` counts it
      down and lays it with `lanePush` at the player's spot then, as the
      camera sees it then. The second never arms a third.
    - **`lanesUpdate(dt)`** (06h, called in `update` beside
      `cloudsUpdate`): each lane's head is `s × t` along it, at most `len`.
      A player within `w / 2 + lanePad` (0.9 m) of a head is hurt once per
      lane through `hurtPlayer(dmg, null, { dmg, px, pz })` from the head
      (`hit` is set whatever it returns, so a dodge's invulnerability
      spends the lane: a dodge as it arrives carries through, and a guard
      facing it blocks). No snare. A lane goes once its head is past `len`,
      and every lane whose `by` is dead. Four that reach the player at once
      hurt four times.
    - **Stepping out.** The lanes are 1 m wide and the hit 0.9 m from the
      line's middle, so 2 m diagonally off the spot (1.4 m from each line)
      in the wind-up escapes all four.
    - `G.lanes` is declared in `G` and cleared in `resetRun` and `respawn`;
      `motherLanesClear(e)` (her lanes and an armed second wave) runs in
      `motherReset` and her `death` hook, beside `motherWither`.
  Later attacks of hers add `from` (their first stage).
- **Hooks (`EBEH.mother`).**
  - `step`: pins her to her post (`hx`, `hz`) and clears any knock, so
    nothing moves her and she never calls `eStep`. Unless she is idle and
    unaware, she is reset (`motherReset`) when she gave up (`"return"`), the
    player is out of her chamber (`!G.inBoss`) or dead. It runs her alert
    itself (0.4 s, turning at `MOTHER.turn`, where the shared alert turns at
    `turn` × 1.5), so she never turns faster than 0.6 rad/s; the shared
    wind-up turns her at 0.9 of it. It counts her growths' rise down
    (`motherRise`), stores the swallow's `e.sw`, and runs the swallow's
    hold the grabber's way: while the player is `held` with `p.hold.by ===
    e` she stays in `"hold"` (the step returns true), healing `heal` ×
    `def.hp` a second while the player is within `MOTHER.r + 1` of her
    (dragged in, not before), never past `def.hp × (phase 1 ? 1 :
    marks[phase - 2]) - 0.01`, the start of her stage, so a swallow cannot
    undo a mark. Once the hold is over, however it ended (the limit, a
    struggle, a stagger, the player's death), she goes to `rec` with the
    swallow as her attack. The player is shoved out of her body
    (`separate`, a boss never yields), so they end about 2.7 m from her
    middle, inside `r + 1`.
  - `chase`: turns her toward the player at `MOTHER.turn` and returns true,
    so she never steps. Her cooldown out, she starts at once the attack
    `chooseAtk` picks among those whose `trig` the player is inside
    (`atkOk`), facing or not (her burst and sweep go every way). She takes
    no token (a boss).
  - `hit`: refuses every hit while she roars (`blocked`, no posture), so a
    stage's roar takes no damage.
  - `hpFloor`: `def.hp × marks[phase - 1] - 0.01` while `phase` is at most
    the number of marks, else 0. With the shared phase test strict
    (`e.hp < def.hp × m`), a hit that reaches a mark leaves her just under
    it, in the next stage: no hit, however big (an execution's 120, a
    Berserk or backstab multiplier, 5000 in the tests), passes two marks or
    skips a stage. Past the last mark nothing holds, and 0 kills.
  - `death`: `motherWither(e)` and `motherLanesClear(e)`. A hold of hers
    ends on the next step (`heldUpdate` lets go when the holder is dead).
- **Her growths** (`motherGrow(e, c)`, her grow act). Up to
  `growCap[phase]` living growths (`motherGrowths(e)`), the missing ones
  all raised at once. Each type is drawn by `MOTHER.grow`'s weights, each
  spot at a random heading `growNear` to `growFar` from her with
  `w.fieldAt` at least `growFloor` and at least `growClear` from the player
  (up to 40 draws in all; a spot that fails is drawn again). Each is made
  with `makeEnemy` (so on the run's table: D's), facing the player, on her
  node, with `grown: true`, `mom: e`, `inArena: true` (it fights in her
  chamber, as the fall bloaters do), no `slot` (it pays nothing, as a born
  rat: `score.md`), and rising: `safe`, `rise` = `MOTHER.rise` and `y` at
  minus its `top`. Draws use `Math.random`, as the brood mother's timer
  does: nothing seeded is touched.
  - **Rising.** `enemyUpdate` returns early for an enemy with `rise > 0`
    (after the dead and fall cases), so a rising growth takes no part in
    the fight: no sight, no wake, no hook, no attack (a crawler would
    otherwise come and snare under the floor, a wailcap scream). `safe`
    keeps every hit off it. Her `step` counts the rise down
    (`motherRise`), lifting `y` to 0 as it goes; at 0 `safe` is cleared and
    `alertE(g, true)` wakes it toward the player. A crawler rises hidden (it
    is an ambush type) and comes on under the floor.
  - They come with stage 2, as her line says ("Her brood stirs"). A puffer
    growth's death makes its spore cloud as any puffer's; a wither does not.
- **`motherWither(e)`**: every enemy with `mom === e` and `grown` (her
  growths) is marked dead, gone and hidden and filtered out of `G.enemies`,
  with no kill, score, `death` hook (so no spore cloud) or `G.kills` (the
  `crocClearBloats` way), rising ones too. `motherReset` and her `death`
  call it, so leaving her chamber, the player's death (her step resets her)
  and her death all wither them, and `respawn` rebuilds `G.enemies` from the
  spawns anyway. A brood mother's rats carry `mom` too, but never `grown`.
- **`motherReset(e)`**: lets go of a hold of hers (`releaseHold`), puts her
  at full health, phase 1, idle and unaware at her post and facing,
  clears her attack, plan, posture, knock and flash, withers her growths
  and sets `G.bossSeen = false`. Leaving the chamber mid-fight resets her so.
- **`motherOf()`**: the living mother in `G.enemies`, or `null`.
- **`motherStage(n)`** (core; tests and the dev menu's stage control): the
  living mother put at the start of stage n, 1 to 4 (any other n is rounded
  and clamped to them). For 2 to 4 her health goes to
  just under that stage's mark and `bossRise(e)` (`06_game.js`, the phase
  change `hitEnemy` runs, factored out) roars her into it with her line; 1
  is full health in stage 1. It wakes her (`alertE`, quiet) and returns her
  phase, or 0 with no mother.
- **The trip.** `G.trip = { base, spike, k }` is declared in `G` and
  cleared in `resetRun` and `respawn`. `tripSpike()` adds `MOTHER.spike` to
  `spike`, never past `1 - base`, and does nothing in god mode.
  `tripUpdate(dt)` moves `base` with her stage and fades the trip out of her
  fight; `tripAmount()` is what `render()` draws with (`grove.md`, "The bad
  trip"; the drawing in `rendering.md`).
- **Her body** (`makeMotherFig`, `EFIG.mother`). Built at half size and drawn
  at twice it (`o.sc` 2 on the root, as `makeFigure` does): a bulb in the
  floor with nine dark roots spreading from it (`f.roots`, each on its own
  node), a thick stalk, a pale bell cap (a dome, a lip, a knob) with a
  skirt of 32 gill strips hanging from under its rim, and nine veins laid
  along the dome from the vent at its crown (`f.weapon`, where the shared
  wind-up glow shows) to the rim. On the stalk's front, under the gills, a
  glowing knot (`f.core`) and two pale eyes (`f.headN`). `f.upper` (stalk
  and cap) pivots at the floor; `f.cap` pivots at the stalk's top. The veins
  and the core are listed in `f.veins`.
- **Her pose** (`poseMother`, `EPOSE.mother`). A slow breath. A burst's
  wind-up swells the cap to 1.2 and leans her back, its act squeezes it to
  0.9, its recovery fills it again; a sweep's wind-up shudders her and lifts
  her roots, its act lashes them round. Her roar rears her back, shaking; a
  stagger rocks her; a death sags the cap and sinks her. Her veins glow in
  `def.light`'s colour, more each stage and with each wind-up and roar.
  `07_render.js` draws the core's sprite and her point light in `def.light`
  too, so she glows teal, not the Warden's red.
- **Her effects** (`drawMotherFx`, `07e_motherfx.js`, called beside
  `drawGroveFx`). The burst: teal spores leaking up from the vent in the
  wind-up; in the act a stream arcing from the vent to `bx`, `bz` and a ring
  there brightening; then a spore cloud where it landed, drawn as a puffer's
  (`drawCloud`, factored out of `drawClouds` in `07b_dfx.js`) in pale teal,
  over the recovery's first 1.2 s. The sweep: in the wind-up, twelve cracks
  running out over the floor to its reach (dark blobs with her glow in a
  thin ribbon along each) and a ring at the reach; in the act a ring of
  roots breaking up and a pale wave running out to it; a fading ring after.
- **Her shots** (`frontend/tests/t41.mjs`): `t41-lanes-tell` (from above and
  behind the player: the four teal lines crossing at them) and
  `t41-lanes-run` (the heads two thirds of the way in, the torn trails behind and the
  lines ahead); and `t41-mother` (her awake in the heart, the
  boss bar with its three notches), `t41-burst` (the cloud and its ring
  round the player, blots on the screen) and `t41-sweep` (the cracks and
  the ring at its reach). Her veins, core and light are teal.
- **Her growths and the swallow, drawn.** `drawMotherFx` also draws, round
  each rising growth (`drawGrowthRise`), the floor darkened and breaking, clods
  of earth thrown up and falling back and a faint ring of her teal closing
  in; and her swallow's root (`drawSwallowRoot`): dark blobs laid along
  the floor from her foot toward `e.sw`, a dull bark-coloured `R.ribbon`
  over them, a teal vein along it with a pulse running out, swaying
  slowly, and pale sprites at its tip. It grows with the wind-up, has
  arrived in the act, reaches to the player while she holds them and fades
  over 0.6 s of the recovery. Her pose shudders her as she raises growths
  or winds up her lanes, leans her toward the player in the swallow's
  wind-up and swells her slowly while she holds them (`poseMother`).
- **Her root lanes, drawn.** In the lanes' wind-up (`drawLaneTell`, from
  `laneLines` at `e.ln` each frame, as `laneWave` will lay them): at each
  lane's start a furrow of dark blobs grows in toward the player, a moss
  `R.ribbon` over it and pale clods heaving up, and a thin line of her teal
  runs the whole lane in to the player's spot with a pulse along it, so
  the four read as a cross with the player at its heart. Each lane in
  flight (`drawLane`): its head is the crawler's ripple scaled up (a dark
  heave, moss lit over it, rings running back, clods thrown up); behind it
  the floor torn open to its start (dark blobs, a dirt ribbon) with a
  jagged row of pale root spikes fading back; ahead of it the teal line
  still runs on to its end.
- **The swallow's ring** (`#swallow`, `08h_swallow.js`). A full-screen
  `.vig` div between `#blots` and `#hud`, so the HUD and the touch controls
  draw over it. Its CSS draws it all: a radial gradient (`ellipse
  closest-side`, clear to 40%, dim to 0.94 at the edge) and, in `::before`,
  a `repeating-conic-gradient` of faint teal veins masked (`mask-image`
  and `-webkit-mask-image`) to the ring. `drawSwallow()`, called each frame
  beside `drawBlots` (`09_main.js`), sets `hidden` unless the player's hold
  is by a mother within `MOTHER.r + 1` of her, so it costs nothing unused
  and goes at once with the hold (a death, a respawn, a reset).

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
- **Spore puffer** (not in t36): the spray winds up in the shared state:
  seen and cancelled (poise 0).
- **Root crawler** (not in t36): **its snare is not seen**: the tell is its
  own step's, hidden, never `"wind"`. Up, it is struck as any enemy
  (`wardCan` passes it), and a strike on it while it roots the healer cuts
  the root (its `hit` hook).
- **Wailcap** (not in t36): never in `"wind"`; its wind-up is its own
  timer, so **the guardian does not stop a scream**. It is struck as any
  enemy.
- **Lurkcap** (not in t36): hidden, never struck. Its lash winds up in the
  shared state, the first one too: seen and cancelled (the cancel flinches
  whatever the poise).
- **Overgrown types**: as the cave's three.
- **Old Sluicejaw** (`croc`, a boss, poise 2): **never cancelled.** In its
  land mode its attacks (b1 to b3, the tail, the death roll's lunge, the
  rearing slam it surfaces in) wind up in the shared state and are seen:
  struck for damage, and the wind-up goes on; holding the healer in the
  death roll it is struck and the roll goes on. **Not seen at all:** the
  burst as it comes up (it is hidden in `rise` and the burst has no
  wind-up), the plates of its tunnel phase (aloft, thrown from its own
  `step`'s `throwWind`, and shots besides), the falling ceiling (no enemy)
  and anything while it is under (hidden). Its fall bloaters are bloaters.
  Its own case is in `frontend/tests/t25.mjs` ("the healer's guardian strikes its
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
- **Root crawler**: its `step` comes for and tells at a player only when
  `!unseen(e)`, so it waits under a still healer. Left alone: the surfacing
  (a tell already begun comes up where it is, as an attack wound up).
  Rooted feet are no move input, so a rooted healer keeps Stillness
  (`player.md`, **Roots**).
- **Spore puffer**: no hook finds the player (the shared rules hold), and
  its spore cloud only blots. No change.
- **Wailcap**: its `step` winds up only when `!unseen(e)`, so a still
  healer in its sight is not screamed at. A scream already wound up goes
  off, and passes its own last-seen spot (`by`).
- **Lurkcap**: its `step` reveals and wakes only when `!unseen(e)`. Left
  alone: its `chase` hook (chase steering, which `canSee` ends) and the
  lash's `rec`.
- **Overgrown types**: no hook finds the player. No change.
- **The Warden for two** (`EBEH.warden`, the co-op host only): a boss,
  never fooled. No change.

Every hook above calls `unseen(e)` with no player. On the co-op host the
hooks run inside `as`, so `G.player` is the enemy's target and its `veil`
is the one asked about (`coop.md`, the Healer's Stillness on the host). No
D type plays online yet (D is sealed in co-op).

## Tests

- Run `frontend/tests/t23.mjs` after any change to `06b_ebeh.js`, the D enemies, their
  bodies or where the sewer places them:
  `SCRIPT=$PWD/frontend/tests/t23.mjs node frontend/test.mjs smoke`. It checks each hook, the rat,
  drowned and brood mother (the cover over every kind of hit, her timer and
  cap, her rats' rewards and post), their bodies in every state, and the
  placement over seeds 1 to 12 (brood rooms and tunnels; pool rooms are t24's).
  Shots go to `frontend/shots/` (`t23-rat*`, `t23-drowned`,
  `t23-brood`, and `t23-fight-brood` and `t23-fight-tunnel`, which are the
  enemies awake in a real sewer): look at them.
- Run `frontend/tests/t40.mjs` after any change to the Grove's enemies (the spore
  puffer, the root crawler, the spore cloud, the root, the wailcap, the
  lurkcap, the overgrown types or `clingFloor`):
  `SCRIPT=$PWD/frontend/tests/t40.mjs node frontend/test.mjs smoke`. It checks their tables, the
  swell and a spray that blots (not through a guard, a dodge or a stalk), the spore
  cloud (blots, hurts nobody) beside the bloater's (unchanged), the crawler
  hidden while it comes, its tell before the snare, the root (`player.md`);
  the wailcap (quiet through 0.9 s, its own glade awake by 1.2 s and another
  glade's husk not, no move and no token over 5 s, a kill in the wind-up,
  a second scream, unaware and no fight for the meter 2.5 s out of its
  sight, and not the dummy, a boss or an ambush type); the
  lurkcap (hidden, unhit and not locked at 5 m, two landings from 1.6 m,
  then fighting where it stands, drawn while hidden); the overgrown husk
  (1 health once, a cloud finishing it, the dummy never clinging, D's
  health); and the nine shots above: look at them. Its arena takes the
  heart and her chamber away (`w.heart = null`, `w.boss = null`), so
  `G.inBoss` stays false in it, and its later shots move the player and
  the enemies into a glade with nothing tall in the camera's way.
- **Known to fail by chance:** `t41`'s "growths come with stage 2 and keep the cap"
  fails about one run in ten (4 of 40 on `main` on 2026-12-15), as she picks her
  attacks at random and may not raise enough growths in the time given. Run it again.
- Run `frontend/tests/t41.mjs` after any change to the Pale Mother or the shared
  boss marks: `SCRIPT=$PWD/frontend/tests/t41.mjs node frontend/test.mjs smoke`. Beside the
  shared pieces (a boss's own line, stage timing, a hold's press and limit)
  it checks her place in Groves 1, 7 and 99 (one spawn at `w.boss`, pushed
  last), that 10 s awake with the player circling at 8 m never moves her
  and turns her no faster than 0.6 rad/s, D's 1125 health and her table,
  the marks (four hits of 5000, plain and as an execution, each waiting out
  the roar: phases 2, 3 and 4 just under each mark, then dead), no damage
  in her roar, her burst's wind-up in each stage (0.9 × `stageTm`), the
  shared "lands now" flash over her vent read back from a drawn frame on
  the wind-up's last step and at its very end in each stage (its `k` the
  wind-up's progress, 1 at the end: `stageTempo`), the
  burst (a hit hurts, blots and spikes the trip; a guard, a dodge in the act
  and a stalk in the way do none of it), the sweep (a hurt at 3 m, none at
  6 m, none through a dodge), her reset on leaving (from stage 3 through
  `motherStage`), her death (the exit at her spot, her line, the win
  screen, the Grove cleared and one record of rank D) and the boss bar's
  three notches. Her growths: none in 20 s of stage 1, then at most 2, 3
  and 4 alive in stages 2 to 4 (refilled after a kill), every one a puffer,
  crawler or wailcap with `grown`, `inArena`, no slot, 5 to 10 m from her
  on open floor and 2.4 m or more from the player; a rising puffer takes
  no hit and does nothing in its first 0.95 s, then is hit and attacks; a
  puffer half risen is drawn with more rings and at least 12 more sprites
  within 2 m of it than once it is out (`drawGrowthRise`: its ring and its
  clods); no score or combo hit for a hit or a kill, the meter at 1; a reset and her
  death leave none, add nothing to `G.kills` but her own kill and make no
  spore cloud. The swallow: seized standing still (`e.sw` is the player's
  spot), not 2 m to the side in the wind-up, not through a dodge in the
  act; held 5 s unpressed (± 1 step), about 4 a second taken, 3% of her
  health a second healed while inside, `#swallow` shown inside and hidden
  after, never healed past `0.5 × def.hp - 0.01` in stage 3; a press every
  0.25 s frees in 2.2 to 3.2 s; never in god mode; and a death while
  swallowed (Review Focus 1: after `respawn` no hold, no growths, her at
  full health in stage 1, the ring hidden, `G.trip.k` 0). The swallow by
  stage: three minutes in each of stages 3 and 4 (god mode, a seeded
  `Math.random`, so the counts are the same each run) give at least 1.5
  times the swallows a minute in stage 4, and lanes at least half the
  swallow's rate. The root lanes: none in 30 s of each of stages 1 to 3,
  some in 4; four from ahead, behind, right and left of a camera yaw of
  0.7, each starting 12 m out or nearer and moving toward the spot; with a
  wall 0.75 m ahead of the player (Grove 5), that lane neither laid nor in
  the tell and the other three all starting 3 m or more out;
  standing still hurt once by each lane that reaches the spot (their
  damage exactly), 2 m diagonally off it in the wind-up never hurt; a dodge
  as they arrive hurt by none (a perfect dodge counted); 10 m/s at `t4` 0,
  14 at 20 and a second wave of four 48 steps (0.8 s) on, aimed at where
  the player went with the camera's yaw then; a stalk between the spot
  and a 12 m start on open floor stops that lane short of the stalk's
  near face; her death mid-attack (Review Focus 3: a lane in flight, the
  player held, a growth rising: no lanes, no hold, no growths, the exit
  open); and under a lock (Review Focus 4) the lanes follow the turned
  camera and meet at the player. Eight shots (above, and `t41-growths`,
  `t41-swallow-tell` and `t41-swallow-inside`, the last also with
  `DEVICE=iphone-se`): look at them.
- Run `frontend/tests/t24.mjs` after any change to the shared rules for bound types,
  hidden or safe enemies, the held state, or the bloater, eel, siren and
  drain grabber, and after any change to where they are placed:
  `SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke`. It builds test types
  (`__w`, `__b`, `__a`) inside each step and deletes them after, checks the
  hooks on a real pool of D (seed 5), the hold, the cloud, the shock, the
  song and drag, the grate, and over seeds 1 to 12 the placement (no E type
  in D, a siren or eels in each pool room and never both,
  the siren near the crossing, eels in different bodies, every water-bound
  spawn on its footing, grabbers at grates, bloaters only in water). The
  siren's own steps in one pool (`SIRENSET`) pin `hopCD` and `patrolT` so
  she stays put; `HOPSET` takes the first pool room of seed 5 with a body
  further than a leap from another (room 2: A 1, B 2, F 3) for her moves
  between pools. Shots
  go to `frontend/shots/t24-*`: look at them, above all `t24-fight-pool-siren` and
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
- The spore puffer, the spore cloud, the root crawler and the root are
  untested by hand. Every number (`SPORE`, `ROOT`, both types' stats and
  attacks, the crawler's 4 s between snares) is a first guess. The spray's
  line is one ray, centre to centre, so a player half behind a stalk is
  covered or not by where their centre is; the snare's reach is centre to
  centre, so a crawler that holds 1.2 m off can snare a player standing at
  the very edge.
- The wailcap, the lurkcap and the overgrown types are untested by hand.
  Every number (`WAIL`, `LURK`, their stats, the lash, the 1.5 s of
  clinging) is a first guess, and the look was set by screenshots only.
  The guardian does not stop a wailcap's scream. The lurkcap's second
  strike misses a player the first knocked out of reach.
- A hidden grabber is invisible until it strikes, and its grate is the only
  sign. The grates are drawn for every tunnel, so a grate with no grabber
  looks the same as one with one.
- The Pale Mother's growths and swallow are untested by hand. Every number
  (`growCap`, the type weights, the 1 s rise, the 5 to 10 m ring, the
  swallow's 2.3 s wind-up (1.49 s in stage 3 in D), 1 m line, 4 a second, 0.175 s a press, 5 s
  limit and 3% a second heal) is a first guess. The root is drawn straight at the player
  from behind them, so with the camera behind the player their own figure
  hides much of it; its teal vein and pale tip show either side. The
  ring's veins are straight rays from the middle (a conic gradient), not
  branching veins.
- The Pale Mother's root lanes are untested by hand. Every number
  (`swallowGap`, the lanes' 12 m, 1 m width, 0.4 m pad, 10 to 14 m/s,
  0.2 m/s a second, the second wave from 15 s and 0.8 s on, their 12
  damage in D) is a first guess. Lanes that reach the player at once hurt
  once each, so four together take 48 in D. A lane whose start lies inside
  a stalk is pulled in past it and runs from the stalk's foot, as from a
  wall. With the camera behind the player the lane from behind comes from
  off screen; its line shows under the player.
