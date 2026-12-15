# Enemies: AI, flags, HUD tags

## Enemies (`enemyUpdate` in `06_game.js`)

- State machine in `enemyUpdate`: `idle`, `alert`, `chase`, `search`, `wind`,
  `act`, `rec`, `hit`, `recoil`, `stagger`, `roar`, `return`, `dead`, and
  three more that only some enemies use: `fall` (Drop), `hold` (a grab, below)
  and `cover` (hiding from a player out of reach on a ledge, only in a world of
  blocks: `height.md`, "Enemies on their level").
  The switch has no case for `hold`: the enemy stands while its hook (D's
  grabbers) or the co-op host (the Warden for two's seize, `coop.md`) drives
  it. Nothing before the switch moves a boss in `hold` (it has poise 2, so
  no knock) or takes it out of it; a hit can (a stagger, a roar, a death).
- At most `turnLimit()` non-boss enemies may attack at once (two in E, three
  in D, **Ranks**). They claim a token with `takeToken`; the rest circle. In a
  co-op dungeon built for two (`NET.two`, only ever true on the host, where
  every enemy has a target `tg`) the limit is `COOP_TWO.turns` against each
  player: only holders with the same `tg` count (`coop.md`).
- `makeEnemy` reads its definition from `(G.edef || EDEF)[type]`. `G.edef`
  is `null` in the hall and in an E gate, `rankDefs(rank)`
  in a gate of a higher rank (**Ranks**), and in a co-op dungeon for two
  `coopTwoDefs(G.edef || EDEF)` on top of that: each type's entry behind an
  object with its own scaled `hp` and `posture` (the dummy's left as it is). So code reads health and posture
  from `e.def`, never `EDEF[type]`, and nothing writes to `EDEF`.
- `poise` 0 flinches on any hit, 1 only on heavy hits, 2 never.
- Posture fills from hits and parries and breaks into `stagger`, which opens
  the enemy to an execution.
- `aware` means "hunting the player": true in `chase` and `search`, false in
  `idle` and `return`.
- **Sight.** A regular enemy that is hunting follows the player only while
  `canSee(e)` holds: the line is clear (`eSees`, past blocks too, from its eyes
  to the player's chest; `w.los` with no blocks) and the player is within
  `sight` times `PURSUIT.seeMul`, in any direction. While it can see, it records where the
  player is and how they are moving (`lsx`, `lsz`, `lvx`, `lvz`). `lost` is
  the time since. A hit, or a neighbour's wake-up, also sets the last-seen
  spot.
- **Posted behind a door** (`height.md`, "Obstacle pieces"). A spawn's `door` is the index
  of a door in `w.blocks`; `makeEnemy` keeps that block as `e.door`, else `null`. While
  `doorShut(e.door)` `alertE` returns at once, so no sight, noise, hit or neighbour wakes
  it, with or without a waker. `courseFoes` shuts the door again (`doorReset`) when it makes
  its foe anew. A door opens only for a player who could see it (`doorSeen`), so nobody is let out
  through a wall. Once the door is set off it wakes as any other does. A hit
  still hurts it and makes it flinch. A type that wakes by its own rule (the
  crawler, the grabber, the wailcap, the lurkcap) is not held by this, nor is a boss: do not post one.
- **Stillness** (the Healer's trait, `player.md`). `unseen(e)` is true while
  `p.veil` and `e` is neither a boss (`e.def.boss`) nor in the boss's fight
  (`e.inArena`). For such an enemy: `canSee(e)` is false, so a hunter loses
  the healer as round a corner (`search`, then in time `giveUp`); the idle
  wake-up in `enemyUpdate` (front cone and close range) does not run;
  `alertE(e)` with no waker (`by`) returns without waking it (a brood
  mother's new rat, a cloud tick, anything that would take the hidden
  healer's spot), while a wake-up by a waker takes the waker's own
  last-seen spot as ever; and `noticeHit` tells it nothing for a hit that is
  not the player's own (`o.ward`, `o.foe`, `o.dot`): no provoke, wake or
  last-seen spot. An attack already wound up still comes down where it was
  aimed (the shared `act` reads where the player is). **Found by touch:** in
  `enemyUpdate`, after the far-away early return, any living enemy that is
  not hidden or aloft, hunting or not, whose centre comes within `e.r + p.r
  + HEALER.touch` (0.15 m) of a veiled healer calls `unveil(p)` and
  `alertE(e)` (with the sound). A searching enemy heads for the last-seen
  spot, which is often where the healer stands, so this is how a hidden
  healer is found. A boss and an arena enemy are never fooled. The D types'
  own senses are in `d-enemies.md`. **`unseen(e, p = G.player)` takes a
  player.** Every caller in `06_game.js` and `06b` passes none: in single
  player that is the one player, and on the co-op host `as` points
  `G.player` at the enemy's target for its step, so they ask about that
  proxy's `veil`. Host code outside a step (`nearest`, `ASK.hit`'s turn)
  passes the proxy. The host also runs its own touch rule over every hidden
  proxy before the enemies step (`touchFind`), and a page judges touch on
  its own player against the puppets: both in `coop.md`, the Healer's
  Stillness on the host. Tests: `frontend/tests/t36.mjs`, the Stillness steps, and two steps of
  `frontend/tests/t24.mjs`.
- **Search.** After `PURSUIT.lostT` of broken sight, `chase` hands on to
  `search` (`toSearch`), which has three steps in `e.sub`: `go` routes to the
  last-seen spot, `guess` walks on the way the player was heading, `look`
  stands and sweeps. Seeing the player in any step returns to `chase`.
- **Giving up.** `giveUp(e)` is the one way a hunt ends: unaware, state
  `return`. `huntOver(e)` decides it for regular enemies: the player is in
  the boss chamber or dead, or the enemy is past `leashOf(e)` from its post
  with no provoke left. A hit sets `e.prov`, which suspends the leash for
  `PURSUIT.provoke` seconds, and a provoked enemy that wakes neighbours on
  their way home shares it with them.
- **Pack.** An enemy that can see the player keeps regular enemies within
  `PURSUIT.pack` in the hunt. One that is hunting but cannot see takes the
  player's position from it every step (`seeingMate`, `e.told`), so its
  search heads for where the player is now and it does not give up while it
  is being told. One that is idle or walking home is woken (`callPack`),
  under the territory rule below. The boss and the dummy take no part.
- **Territory.** An enemy walking home notices the player again only when
  `inTerritory(e)`: the player is within the leash less `PURSUIT.edge` of its
  post. This stops it turning straight back at the leash edge.
- **Boss chamber.** `G.inBoss` is set in `update`. While it is true, regular
  enemies give up and `alertE` refuses to wake them, whether by sight, a
  neighbour or a hit. `genWorld` keeps tunnel posts out of the chamber. An
  enemy hit in that time still flinches, so it can pass through `hit` and one
  step of `chase` while unaware. `chase` sends an unaware regular enemy
  straight home.
- **`e.inArena`** is an instance flag for an enemy that is part of the boss's
  fight; only the crocodile's fall bloaters set it. The boss-chamber rule
  does not hold it: `alertE` wakes it there, `huntOver` does not end its
  hunt for `G.inBoss` and, while the player is in the chamber, not for the
  leash either; while the player is in the chamber it knows where they are
  (the sight memory treats it as seeing them, without calling the pack),
  so it never loses them or searches; and `hitEnemy`'s `held` (no ambush
  bonus) does not apply to it. With the player out of the chamber it is a
  regular enemy. A type or enemy without it is unchanged. The leash and the
  always-knowing are deliberate: a bloater sees 18 m while hunting and is
  bound to its water, so without them one across the 52 m cavern would lose
  the player and give up at once.
- **Boss flags on `EDEF`.** `arena: true` makes a boss's chase give up only
  when the player is dead or out of the boss chamber (`!G.inBoss`), in place
  of the 38 m and 30 m limits. `ownPhases: true` skips `hitEnemy`'s
  phase change and roar, for a boss with its own phases. For any other
  boss `hitEnemy` sets `e.phase` to 1 plus the number of `def.marks`
  (shares of full health, `[0.5]` when it has none) its health is below
  (`bossRise(e)`, which `motherStage` runs too);
  when that is above its phase it enters it with the roar (state `"roar"`,
  posture cleared, the sound, shake and shock ring), once a hit however
  many marks the hit crossed. A phase never falls there; the boss's reset
  on reaching home puts it back to 1. `def.roarT` maps a phase entered to
  its roar's length in seconds (the `roar` case of `enemyUpdate`), 1.2 s
  for one it does not list. An attack's `from` is the first phase it may
  be chosen in (`chooseAtk`); without it `p2: true` means 2, else 1.
  Readers of "the second phase" (the speed 1.2 in `enemyUpdate`, the glow
  and sprite in `07_render.js`) read `e.phase >= 2`. The tempo of a phase is
  read through **`stageTempo(e)`** (`06_game.js`, so the host copy has it):
  `def.stageTm[phase - 1]` if the table has one, else 0.85 from phase 2 and
  1. `enemyUpdate` multiplies the wind-up, recovery and cooldown by it, and
  every reader of a wind-up's progress divides by `a.wind × stageTempo(e)`:
  the shared wind-up glow and its "lands now" flash (`07_render.js`, shown
  once `k` passes 0.8, so a tempo left out kept it from ever showing in a
  short stage), the Pale Mother's pose and effects (`05d`, `07e`) and a
  co-op page's puppet (`07c`). A new reader of a wind-up's length uses it. The Warden for two (`coop.md`) and the Pale
  Mother (`EDEF.mother`, `d-enemies.md`) have `marks` and `roarT`; only the
  Warden for two's `seize` has `from` (3). Her `hpFloor` holds each mark
  just under it, so no hit passes two. The seize (`kind: "seize"`, style `"seize"`, both
  arms wide in the wind-up) has no hit of its own on the host; `EBEH.warden`,
  which only the host copy registers, keeps it out of `chooseAtk` for 14 s
  after a seize (`coop.md`). An attack's `after` (the Warden for two's slam only, `coop.md`)
  is data for an aftershock: where a `"slam"` lands in `enemyUpdate`, and in
  a co-op page's puppet, an enemy whose phase is at least `after.from` calls
  `waveStart(x, z, after)`; `EDEF` has none, so solo slams are as ever.
  `EBEH.warden` also has `hpFloor` (outside its chamber before phase 4
  its health stops at its last mark) and, in `step`, the seal's rule: while
  `G.seal` stands and it has no live target inside the ring it stands where
  it is and never gives up or walks home (`coop.md`, the seal).
  `fell` is the big message `kill` shows for a boss (the Warden's is
  "THE WARDEN FALLS"; a boss type needs one). `spawnEnemies` leaves out any
  `boss` type once `G.bossDead`. `frontend/tests/t25.mjs` covers these and `atkOk`.
  Three more optional flags, whose defaults are the Warden's behaviour
  (`frontend/tests/t41.mjs`): `lines` is `{ [phase]: string }`, the line the roar says
  for a phase entered (`hitEnemy`, and a co-op page's `roar` event, where
  `WARDEN2.lines` still wins for `def.duo`), "The Warden burns hotter" for one
  it does not list; `stageTm` is an array indexed by `phase - 1` of the tempo
  `enemyUpdate` multiplies the wind-up, recovery and cooldown by, in place of
  the 0.85 that `phase >= 2` gives (`stageTempo`; `spdMul` is unchanged); `light` is the
  `[r, g, b]` of the boss's point light, `[1, 0.3, 0.15]` when unset.
- **The boss** has none of the above. It keeps its 38 m and 30 m limits and
  its heal on return, and routes round rock when the line to the player is
  blocked.
- **Bound types.** An `EDEF` entry with `bound: "water"` or `bound: "wall"`
  is tied to a place. `bound(e)` reads it, and it is the one test for "heavy
  like the boss" in the class tools: the Enforcer's grapple pulls the player
  to it, and the Sapper's execution does not kick it. Its cave-in staggers
  it like any enemy, but not while it is hidden or safe (and `caveImpact`
  skips the forced stagger when a hook refused the hit). The Riftwalker's
  rifts and Drop never take it, and
  `separate` weights it like the boss, so other enemies cannot shove it.
  Its footing is a `foot` hook:
  - `waterFoot(e, x, z)` (bloater, eel, siren): `waterAt` at least 0.5 (the
    shore), `fieldAt` at least `e.r`, and the point is in the enemy's own
    body of water (`e.body`, read from where it first stood) or `bodyAt` is
    -1, which is the shore between two grid points.
  - `wallFoot(e, x, z)` (grabber): the post `hx`, `hz` and nowhere else.
  - `setRoute` gives a type that has a `foot` hook one straight point instead
    of a route, since the route grid knows nothing of water.
- **Hidden and safe.** `e.hidden` is an enemy that is not in the fight: it is
  not drawn, has no tag, cannot be locked, aimed at, hit (no flash, sound or
  alert), caught in a blast, grappled, staggered or executed, and does not
  separate or cross a rift. `makeEnemy` sets it for an `EDEF` entry with
  `ambush: true`, and its own step turns it off. Everything that skips a
  falling enemy skips a hidden one, and a lock drops the moment its enemy
  turns hidden. `e.safe` is the lesser case: still drawn and lockable, but
  not a target for damage (the eel under the water). `hitEnemy` refuses a
  hit quietly, a player's shot flies on past it (so it neither eats the shot
  nor sets off an `aoe` or sticky one), mines and tripwires ignore it, the
  cave-in forces no stagger on it, and `aimYaw` and `aimRanged` pass it
  over unless it is the locked target. An `ambush` type takes no
  part in being woken or waking others: it is left out of `seeingMate`,
  `callPack`, `alertE`'s neighbour wake and the sight wake-up, and its own
  rule says when it acts. No hidden enemy is woken by sight either.
  `aloof: true` is that rule without the hiding: an aloof type (the Grove's
  wailcap) starts shown, but is left out of the same four, so only its own
  hook wakes it and it wakes nobody but by its own rule. `disguise: true`
  keeps a hidden enemy drawn (the lurkcap, as a scenery cap) with no eyes,
  wind-up glow, shadow or tag; everything else still treats it as hidden.
  Under the bad trip it is drawn as the world is, never darker or larger
  (`rendering.md`). `d-enemies.md` has both.
- **Rising.** `e.rise` (seconds, counted down by whatever made the enemy)
  is an enemy still coming up out of the floor. While it is above 0,
  `enemyUpdate` returns early, after the dead and fall cases and before
  everything else: no sight, wake, knock, cooldown, hook (`EBEH` `step`
  included) or attack, so it is frozen in the fight's eyes. Nothing else
  reads it, so hits, locks and blasts still reach it unless it is also
  `safe`: **any type that sets `rise` must set `safe` with it** and clear
  both together when it is up. Only the Pale Mother's growths set it
  (`motherGrow`, `motherRise`, `d-enemies.md`).
- **Aloft.** `e.aloft` is an enemy up in the wall where only shots reach it
  (the crocodile in its tunnel phase). Every place that skips `e.hidden`
  skips `e.aloft` too, except two: the player's shot hit loop in
  `projUpdate` and `aimRanged`, so shots and their aim still find it. So it
  cannot be locked (a lock on it drops), aimed at by `aimYaw`, hit in melee
  or by the reach tear or blink, caught in a blast, cloud or eel shock,
  grappled, executed, dropped, crossed through a rift, set off a mine or
  wire, struck or pushed by a cave-in or a Drop's landing, or separated, and
  a sticky bomb on it drops off. `hitEnemy` itself does not skip it. A
  bursting shot (`aoe`, the Mage's orb) that strikes it still bursts, and
  since the burst passes over it, the shot loop hits it with the shot's
  damage as an `aoe` hit. Types that never set it are unchanged.
- **The Healer's guardian** (`player.md`) strikes through `hitEnemy` with
  `{ src: "ward", ward: true, fx, fz, cancel }`, `fx, fz` the spot at the
  healer's right shoulder it struck from (so a type's hit hook and the knock
  read it as the origin), and picks only what `wardCan` passes (not dead,
  falling, hidden, aloft or safe). In `hitEnemy` an `o.ward` hit gets no
  Riftwalker bonus, no ambush, backstab or Berserk multiplier (nor Berserk's
  heal), heals the player `HEALER.wardSteal` of its damage (never past full),
  and is not recorded in `p.lastHit` (its life steal is on the hit's damage,
  not the health removed); an enemy it kills is marked
  `e.wardKill` for `kill`, which then gives no focus or tool charge. It
  only picks an enemy the healer has a clear line to (`wardSees`), so it
  never strikes or wakes anything behind rock. `hitShow` gives it sparks in the class
  colour washed pale (`wardPale`) and a soft hit sound (`SFX.hit` at 0.4),
  and no hit-stop, shake, focus or rumble; a poise 0 enemy is still knocked
  back from `fx, fz`. `noticeHit(e, post, o)` (and `blockHit`, which passes
  `o` on) leaves out the provoke, `alertE` and the last-seen spot for an
  `o.ward` hit (and an `o.foe` or `o.dot` one) on an enemy the healer is
  hidden from (`unseen(e)`, Stillness above), so it wakes nothing toward a
  hidden healer; the flash and posture still land. A boss is told, since
  it always knows where the player is.
  **`o.cancel`** (only a first strike passes it, and only on a non-boss):
  `hitReact` puts an enemy in `"wind"` or `"hold"` into `"hit"` whatever
  `hitFlinches` says, so a poise 1 wind-up is cancelled too; a hold ends
  through `heldUpdate`'s check that the holder left `"hold"`. The cancel
  also drops `e.plan` and sets `e.cd` to at least `HEALER.cancelCD` (2.5 s),
  so the attacker does not plan and wind up again inside the guardian's
  first-strike cooldown. A boss
  (`e.def.boss`) is never cancelled: its wind-up goes on. `hitFlinches`
  itself is unchanged, so every other hit and a co-op guess are as before.
  A hook that blocks the hit (`blocked`, the drowned's cover) stops the
  cancel with the rest of it.
- **`p.lastHit`** is the enemy the player last hit, which the guardian aims
  at after the lock: `hitEnemy` sets it for every hit but `o.ward`, `o.foe`
  and `o.dot`, before a type's hook may refuse the hit, and `kill` clears
  it (`player.md`).
- **Falling shots.** A shot with `vy` falls by it each step to no lower
  than its `yTo` (`projUpdate`), or, with `vy` above 0, climbs to no
  higher; the crocodile's plates use it. A parried one is set to climb
  back to its `src`'s height (`vy` 0 when the source is dead). With the jump
  off only the drawn height changes: hits are on the flat floor as for every
  shot. With it on, an enemy's shot meets the player only where it passes
  through them (`shotMeets`), and climbs (`sl`) to one in the air or on a
  block (**Height**). A
  parried plate (`plate` on an `own "p"` shot) passes every enemy but its
  `src`, since it flies back up to the mouth over what stands below.
- **Height** (`height.md`, "Fights"). With the jump on, an attack hits the
  player only where its band of heights meets their body: `hurtPlayer`,
  `grabPlayer` and `rootPlayer` ask `atkReaches(e, atk)` first. The band runs
  from the enemy's level `e.lv` (0 unless set) up its `top` and 0.2 m, or, for
  an attack with `ground`, up that many metres: a jump clears a ground attack
  and not a swing. An enemy's shot carries its level (`lv`) and a climb (`sl`).
  A new attack that runs along the floor takes a `ground`; a new hit with no
  attacker passes `lv` and `r` (or `ground`) in its `atk`. The other way, the
  player's blows land only where `blowReaches(e)` says, and among blocks only with
  none in the way (`blowOpen(e)`; `swingOpen(e)` for an enemy's swing), their shots climb to
  their target and meet it where `shotMeets` says, bursts, mines and clouds
  reach their `r` up and down from their level (`burstReaches`), and bodies push
  apart only where their heights meet, enemy and enemy too (`separate`). **A new
  way of hitting an enemy with the jump on asks one of these**, by `e.lv`.
  **An enemy keeps to its level** (`height.md`, "Enemies on their level"): `e.lv`
  is set by `makeEnemy`, `enemyUpdate`'s `w` (and so its hooks' `c.w`) is the
  ground there (`eWorld(e)`), routes are asked on it and `separate` keeps it on it.
  With no blocks that ground is the world itself. A new way of moving an enemy
  asks `eWorld(e)`, never `G.world`, for walls and routes.
- **Water.** An `EDEF` entry may carry `wade`, a factor on its speed in
  water: below 1 slows it, above 1 speeds it. `wadeOf(def)` returns it, or
  `WATER.slow` when the entry has none, and E's types have none (the bloater
  is 1.0, the eel 2.0, the siren 1.8). `eStep`
  applies it (`wadeMul(waterAt(e.x, e.z), wadeOf(e.def))`), and `walkRoute`,
  charges and lunges go through `eStep`, so nothing needs a check in a state.
  A new way of moving an enemy must go through `eStep` too.
- **Movement.** In view, enemies steer straight at the player and slide
  along walls. Out of view they follow a route: `setRoute(e, x, z)` asks
  `world.route` (at most two per `update`, so callers retry when it returns
  false) and `walkRoute(e, speed, dt)` follows it. `routeAim(e)` is the step
  both it and the boss use to find the next point. `search` and `return` use
  them. A route that makes no headway for 1.5 seconds is dropped and asked
  for again.
- **Posts.** An idle regular enemy more than a metre from its post walks
  back. If a body cannot stand on a post because it is too tight against a
  wall, the nearest spot it can reach becomes the post.
- Every pursuit number is in the `PURSUIT` table next to `EDEF`. An `EDEF`
  entry may carry its own `leash`.
- `threat` on an `EDEF` entry is 0, 1 or 2: weaker than the player, around
  their level or slightly above, much stronger. Read it only through
  `threatOf(e)`, which is where levels will plug in. It colours the name tag
  above the enemy: `.tag.t0` white, `.t1` orange, `.t2` red, in
  `frontend/index.tpl.html`. The same classes style the name on the big boss bar.
- The HUD keeps a pool of ten overhead slots, each a name tag over a health
  and posture bar. The locked target takes a slot first. A boss on the big bar
  gets no slot, even when locked, because that bar shows its name. A boss
  that has not noticed the player gets the tag alone (`nobar`).
- A slot shows when the enemy is aware, hurt, or its name is showing, within
  26 metres. "Looked at" is `looked` in `08_hud.js`: the enemy's body is
  inside a box around the screen centre and the player sees it (`inSight`:
  `world.los` with no blocks, past blocks in three dimensions with them). The box is tall because the resting camera looks down, so an enemy
  straight ahead sits above the centre. The HUD only reads enemies; looking
  never wakes one.
- **Name tags.** The name shows only while the enemy is looked at or locked,
  as the system's labels do in the inspirations: it fades in, rising into
  place, over `TAG.in` seconds, stays `TAG.hold` seconds after the look leaves
  it and fades out over `TAG.out` (`TAG` in `08_hud.js`, on `DF` for tests).
  The bars of an aware or hurt enemy do not fade, so an aware enemy off to the
  side has bars and no name. A slot with no bars (unaware and unhurt, or a
  boss's `nobar` tag) goes when its name has faded. The fade runs on the HUD's
  own clock, which moves on frame time, so it runs under pause and with
  `G.manual`. Each enemy's look is kept in a `WeakMap`, so a new run starts
  clean. Every time is a guess.
- `EDEF.dummy` is the training dummy. Its `dummy: true` flag is honoured in
  nine places: `makeEnemy` (always aware, so no ambush bonus and its bar
  shows), `enemyUpdate` (pinned in place, no AI), `hitEnemy` (health restored
  after every hit), `kill` (refuses), the `execute` case of `playerUpdate`
  (stands back up, and is not kicked by the Sapper or dropped by the
  Riftwalker), `caveImpact` and `separate` (not pushed out of the rubble),
  and `riftBodies` and `holesUpdate` (never crosses a rift, never falls).
  Any new way of killing or moving an enemy must respect it. The score
  (`scoreHit`, `scoreKill`, `scoreFighting`) skips it too (`score.md`).
- **The stand-in crowd** (a dev switch, `dev-menu.md`; `characters.md`, "The
  stand-in crowd"). With it on and figures rigged, `render` draws each upright
  enemy (`RIG_UPRIGHT`: husk, brute, spitter, drowned, the three overgrown and
  the Warden) as one stand-in body walking a zombie clip on its placed block
  root, in place of `tripDraw`'s block figure. It replaces that draw and nothing
  else: `e.vis`, `poseEnemy`, the hidden and disguised rules, the trip's scale,
  falling and aloft (all on the root), the dummy (never a stand-in), name tags,
  eyes, glows and every read of `e.fig` nodes are as with the switch off. It is
  a measuring rig for Stage 1; Stage 3 of the character pipeline gives the
  enemies real rigged bodies and clips of their own.
- `e.slot` is an enemy's index in `G.world.spawns` (`spawnEnemies`), which
  the score is paid by; an enemy made any other way has none (`score.md`).

## Ranks

A gate's rank changes its enemies through one table, `RANK_SCALE` in
`06_game.js`, by rank letter. Today only E and D have an entry; `rankScale(rank)`
gives E's (identity) to a rank with none, as no gate of C to S is built.

| | E | D |
| --- | --- | --- |
| `hp` (health) | 1 | 1.25 |
| `dmg` (every attack's damage) | 1 | 1.2 |
| `wind` (every attack's wind-up) | 1 | 0.9 |
| `turns` (attackers at once) | 2 | 3 |
| `pack` (pack size) | 1 | 1.2 |
| `plan` (side of the room grid) | 4 | 5 |

Every number is a first guess, with no playtest behind it.

The table scales only these: each attack's `dmg` and `wind` in `atks`, a
type's health, the packs, the plan and the turns. Numbers held in a type's
own table outside its `atks` stay fixed at every rank: `WAIL.wind` (the
wailcap's scream's wind-up), `ROOT.max` (how long a snare holds), `SPORE`
(a puffer's spore cloud), `CLOUD.dmg` (a bloater's cloud) and `EEL.dmg`
(an eel's shock).

- **`rankDefs(rank)`** is `null` for E (identity), else one entry per `EDEF`
  type: `Object.create(def)` with `hp` rounded from the scaled health and an
  `atks` object rebuilt from the type's own, each attack a copy with `dmg`
  scaled (rounded, when it has one) and `wind` scaled. It rebuilds the
  attacks, as `coopTwoDefs` does for the Warden, because the wind-up is read
  as `a.wind` straight off the attack. The dummy is `EDEF.dummy` itself.
  `EDEF` is never changed. `newRun` sets `G.edef = rankDefs(G.grade)` after
  `resetRun()` and before `spawnEnemies()`, so a death (`respawn` leaves
  `G.edef` alone) keeps it, and `enterHub` leaves it `null`.
- **`turnLimit()`** is `COOP_TWO.turns` in a dungeon for two, else
  `rankScale(G.grade).turns`. `takeToken` is its only reader.
- **Co-op order:** rank first, then two. Both callers (`06d`, `07c`) pass
  `G.edef || EDEF` to `coopTwoDefs(base)`, which scales that base's entries,
  so a D dungeon for two has D's health times `COOP_TWO.hp` and D's attacks
  (the Warden's own entry still takes its `atks` from `base`'s Warden).
- **`pack` and `plan`** are read by a gate's generator from `rankScale`, not
  by the table: the Grove's reads both. The cave's and the sewer's are E's
  and stay as they are.
- Test: `frontend/tests/t37.mjs` (smoke).

## Recipe: add an enemy

1. Add an entry to `EDEF` with its attacks and its `threat`, and a `leash`
   if it should hunt nearer or further than `PURSUIT.leash`. An attack with
   `trig` can start a sequence; one without can only be reached through
   another's `chain`.
   `unb: true` makes it unblockable and shows the red warning.
   `ground` (metres) makes one that runs along the floor, which a jump clears
   (**Height**).
2. Add a figure in `makeEnemyFig`, with `f.rim` and `f.eye`. A D type puts
   its figure in `EFIG` and its pose in `EPOSE` (`05b_dbodies.js`) instead.
   Set `sc` and `eye` in its `EDEF` entry, equal to its figure's `o.sc` and
   `eye`: the simulation reads them there, and `frontend/tests/t45.mjs` holds the two
   together (`characters.md`).
3. Reference the type name in `CAVE_PACKS` in `03_world.js`, or, for the sewer, in
   the spawn block at the end of `genSewer`.
4. An attack with special movement needs a `kind` and handling in the `wind`
   and `act` cases of `enemyUpdate`. See `slam`, `charge`, `shot`, `volley`.
   A D type does this through the `wind` and `act` hooks in `EBEH`.
5. Behaviour that only this type has (a rule on when it may attack, a hit it
   refuses, ground it may not stand on, something it does each step) is a hook
   in `EBEH` (`06b_ebeh.js`), not a branch in `enemyUpdate`. Anything that
   moves the type must go through `eStep`.
6. A hit it deals to another enemy goes through `hitEnemy` like every
   other, with `foe: true` in its options: `hitEnemy` cannot tell who
   struck, and without it the player's score would pay for the hit, count
   it in the combo and pay the kill's bonus (`score.md`).

## Tests

- Run `frontend/tests/t37.mjs` after any change to the rank table (smoke).
- Run `frontend/tests/t10.mjs` after any change to the HUD, enemy name tags or menus,
  and `frontend/tests/t11.mjs` to look at them. Both use `smoke`. Their steps wait two
  animation frames before reading the DOM, because the HUD only updates when
  a frame is drawn.
- Run `frontend/tests/t12.mjs` after any change to enemy movement, sight, giving up
  or `fieldFns`. It uses `smoke`. `DF.fieldFns` lets a test build a small
  field by hand, which is how the route tests make walls and gaps of an exact
  width.
- With the jump on (`JUMP=1`, `height.md`): `t62` for enemies' attacks and
  height, `t64` for an enemy on its level, cover and the fight course. A change
  to an attack's band, a shot, `separate` or `enemyUpdate`'s walking runs both.

## Known problems

- A regular enemy hit from inside the boss chamber takes the damage and does
  not respond. Such hits get no ambush bonus (`held` in `hitEnemy`).
- Enemies only route when the player is out of view. In view they still
  steer straight, so a wide enemy can catch on a corner the line of sight
  just clears.
- Enemies among blocks: what they cannot do yet (a level's field made once,
  `canReach` that does not ask whether the ground connects, a swing at a player
  out of reach) is in `height.md`, "Known problems". No enemy jumps or climbs:
  the design leaves that for later.
