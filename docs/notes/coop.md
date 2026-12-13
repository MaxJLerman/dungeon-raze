# Co-op (`06c_coopwire.js`, `06d_coophost.js`, `07c_coopclient.js`, `08e_coopui.js`, `relay/`)

Two players over the internet: a room starts in the host's hall, and the
host stepping into E's gate takes both into the same cave; the exit gate or
the host's Return to base brings both back, and the room stays open for
another trip. The designs are
`docs/superpowers/specs/2026-11-24-coop-cave-slice-design.md` and
`docs/superpowers/specs/2026-11-25-coop-lobby-design.md` (the hall as a
lobby).

- **The pieces.** The host's page runs the normal client and, in a Web
  Worker, a second copy of the simulation, the host. The friend's page runs
  the normal client. The friend reaches the host's Worker through the relay
  (`relay/`, a Cloudflare Worker with one Durable Object per room), over a
  WebSocket from each side. The host's page talks to its own Worker by
  `postMessage`. Each client owns its own player completely (movement,
  health, guard posture, flasks, focus, tool charges, rest points, death); the
  host owns every enemy, enemy shots as they are fired, kills, the boss's
  death and resets. Player ids are 1 (the host's page) and 2 (the friend).
- **The host copy.** `frontend/build.mjs` joins the files matching `^0[1-46]`
  (`01` to `04` and `06`, through `06d`; not `05`, the figures, which only the
  page draws: `characters.md`) with `const COOP_HEADLESS = true` in front, a few stubs
  (`PAD`, `TOUCH`, `RM`, `padName`, `R.setWorld`) behind, and `return
COOP_HOST;`, and embeds the result as the string `COOP_HOST_SRC` in every
  build, release included. So anything the host needs lives in `06c` or
  `06d`, and those files load in Node and in a Worker: no DOM, no `window`,
  nothing at top level that touches the screen. A name from `05` or from `07`
  on must never run there (`fig` reads `null` on the host, as `FIGS` is `null`). In the page `COOP_HOST` is
  `null` (`COOP_HEADLESS_HERE` is false). `coopMakeHost()` evaluates the
  source on the page with `localStorage`, `document`, `window` and
  `navigator` passed as nothing; `coopWorkerLink()` runs it in a Worker
  made from a Blob of `"(function(localStorage,document,window,navigator){"
  - COOP_HOST_SRC + "})().worker(self);"`, so there is still one HTML file.
`frontend/tests/lib/coop.mjs` loads it in Node the same way.
  Every build also writes the same source as an ES module, `host.mjs`,
  beside the page (`frontend/dist/host.mjs`, or beside `--out`'s file): `export const
  build` (the stamp) and `export function makeHost(localStorage, document,
  window, navigator)`, whose body is the host source. Called with no
  arguments it returns what `coopMakeHost()` returns, with the same four
  names undefined. A Node server and a Durable Object import this, as neither
  can evaluate a string. The page still embeds `COOP_HOST_SRC`. A dev and a
  release build write the same module (`t26-build`). The source already
  starts with `'use strict'`, so the module changes no behaviour.
  `node --expose-gc frontend/tools/host-bench.mjs [--steps 3600] [--rooms 10]` (after
  a build) times a host step for a solo small cave and a big cave for two,
  prints the bytes a second each player is sent, and the memory of `--rooms`
  more big-cave rooms.
- **`NET`.** `let NET = null` beside `DEV` in `06_game.js`. It is set only
  for the length of a co-op run, by the host copy (`NET.host`) or by the
  client's join (`NET.client`, with `live` false until `coopEnter()`, and
  `mates`, the other player). With it `null` the game is the single-player
  game. Both sides define every hook, as a no-op or `false` where that side
  has nothing to do: `enemies`, `frame`, `onHit`, `onShoot`, `onKill`,
  `onRespawn`, `onGate`, `onPortal`, `asks`, `onPShot`, `onBlast`, `onMend`, `taken`. The
  host's also has `two`, a getter (`S.n === 2`), since `NET` is set once
  and worlds change. Core
  reads it in these places and no others:
  - `update`: the host skips `playerUpdate`; with `NET` set
    `NET.enemies(dt)` replaces the enemy loop (the host steps its enemies
    with the swap below, the client moves its puppets). A death under the
    pause screen or a menu shows the dead screen while `NET.live`, but not
    under the leaving question (`"abandon"`, `zones.md`): that stays up, and
    Keep fighting goes back to the screen it was asked from (from pause, the
    death screen follows a step later). The
    portal check at its end asks before a trip only where `NET.asks()`
    is true (never on the host, which has no player; on a page, when it
    leads and has no trip asked for: `coopLeads() && !CC.trip`) and the
    state is `"play"` (a paused leader in a gate is asked on Resume), and
    otherwise calls `NET.onPortal(gatePick(rank, true))` at once (a random
    gate of the portal's rank built for two: today always the cave; nothing
    when there is none), as it did before gates asked. `gateAnswer(choice)`
    calls `NET.onPortal(gid)` in place of `startTrans` (a no-op on the host;
    the client's `coopPortal`), and only for a gate open for two.
  - `projUpdate` passes over a shot with `own === "m"` (the other player's,
    drawn only).
  - `hitEnemy`: `o.pre` marks a client's proposal applied on the host, its
    multipliers already in the damage, and takes no life steal (the mace's
    or the guardian's: on the host `G.player` is the proxy); `NET.onHit(...)` true means the
    client has proposed the hit and shown it, and the rest is skipped but
    for its `scoreHit`, with the health it guesses the hit took
    (`score.md`).
  - `hurtPlayer` returns `"remote"` for a remote player (a proxy or a mate)
    and changes nothing, and judges hits off the play screen while
    `NET.live` (the dungeon does not pause).
  - `kill` pays the kill bonus (`scoreKill`) only with `NET` null (on a
    page the host's `kill` event pays it, below), and
    calls `NET.onKill(e)`. `bossFell` records no cleared gate on
    the host (`NET.host`), and on a client (`NET.client`) records it under
    `G.player.clsId`, the class that played, in place of `OPT.cls`; with
    `NET` set it skips the line "A new gate has opened in the base.", since
    the co-op hall keeps every rank above E sealed. `kill(e, quiet)` and `bossFell(e, quiet)` take a second argument only
    the client passes: the same state with no sound, sparks, slow motion or
    message. `openGate()` (the gate over the boss's chamber) is shared by
    `bossFell`, a world built after the boss's death and a client's
    `reset` that says the boss is dead. `respawn` calls `NET.onRespawn()` in place of
    `spawnEnemies` (one death rebuilds no enemies). `explode` calls
    `NET.onBlast`, the player's `fire` `NET.onPShot`, an enemy's `shoot`
    `NET.onShoot`, and `playerUpdate` at the exit gate `NET.onGate()` and at
    the end of the Healer's Mend read, after `mendLand`, `NET.onMend()` (no
    arguments: a no-op on the host, `coopAsk("mend")` on a page).
    `nearestStaggered` skips an enemy `NET.taken(e)` (the other player has
    begun to execute it). `takeToken` reads `NET.two` (the host's, true in a
    dungeon for two; a client's `NET` has no `two`): only holders with the
    same `tg` count, up to `COOP_TWO.turns`. `enterHub` ends a client's co-op run
    (`coopEnd("left")`), unless its second argument, `coop`, is true:
    `enterHub(fromGrade, true)` is a co-op world swap to the co-op hall
    (`genHub(true)`, `zones.md`), which the host's `build` makes and which
    stays in co-op. `inspectUpdate`'s plaque code read (`code = !NET && id
    && ...`) takes no symbols with `NET` set: a plaque opens and shows its
    card in a co-op hall but nothing can be entered (`hidden-classes.md`).
    `transUpdate` reads no `NET`: a co-op fade carries its own `swap`
    (`zones.md`).
  - `06a_score.js`: every function that changes `G.run` (`scoreHit`,
    `scoreKill`, `scoreHurt`, `scoreBreak`, `scoreUpdate`) returns at once
    on the host (`NET && NET.host`), and `scoreFighting` is false there:
    the host scores nothing (`score.md`). `scoreUpdate` on a page keeps
    `G.run.mate` from `NET.mates[0]` (below, **Both scores**).
  - `06e_records.js`: `runEnd` writes no record on the host (`NET &&
    NET.host`), `runsAll`, `runsAdd` and `runsDrop` do nothing there, and
    `runAtStake` is false there (`score.md`, **Run records**). A page
    records its own cleared run for two as it is left: the swap back to the
    hall (`coopBuild`'s `enterHub(from, true)`, whose `resetRun` calls
    `runEnd`) and the room ending (`coopEnd`'s `enterHub()`, by which time
    `NET` is `null`) both write it, with `G.run.mate` as the record's `mate`
    and `coop` true only when there is one: the host's page alone in its
    room gets the small cave and a solo record (`coop: G.run.coop &&
    !!G.run.mate`; `G.run.coop` itself stays "in a room"). `coopJoin` sets
    `G.run.coop` true once `NET` is assigned (the join's world was built
    before it). **A page records only a dungeon it was in when the boss
    died:** `coopBuild` marks a dungeon's run `G.run.late` when it builds it
    while the page is not live (the join, or a trip while the page is still
    on the room screen), and `coopEnter` sets `late = G.bossDead` as the
    page goes live, once. So a page that joins over a dead boss, or that sat
    on the room screen while the boss died (the kill event is applied there)
    and enters after, or never enters, writes nothing (`score.md`).
  - `09_main.js`: `frame` calls `NET.frame(dt)` every frame in real time
    and runs the simulation under every screen while `NET.live`
    (`coopStill` keeps a paused player still, and the title's own clock
    does not also advance then). `show` hides `#btnBase` and `#btnDeadBase`
    when `!coopLeads()` (a friend's page in a co-op run). `leaveAsk`
    (the leaving question, `zones.md`) reads `NET.client`, `coopLeads()`
    and `NET.mates` for its line: the host's page's Return to base with
    another player in the room says `Both of you go back and the score is
    not recorded.`; every other leaving, the host alone in its room, its
    Exit (which closes the room and so ends the friend's run too; that
    copy waits for the owner) and a friend's Exit included, says `Its
    score will not be recorded.`. `runAtStake` is
    false in the dev menu's own co-op run (`coopSolo` without `save`), so
    that run asks nothing. `toBase` during a
    co-op run (`NET.client`) calls `coopBase()` and `play()` in place of
    `enterHub(G.gid)`. `menuGoBack()` is the one way back from a
    menu (its Back button, Esc, the pad's back button, which clicks the
    button, and the touch Back gesture in `08c_touch.js`); on the room
    screen it calls `coopLeaveRoom()` first. `openMenu("coop")` calls
    `coopRoomOpen()`. `07_render.js` draws `NET.mates`; `08_hud.js` calls
    `coopHud()`, which draws the HUD's mate bar, "Waiting for the host" and
    the pause screen's co-op lines.
- **The host's placeholder and the target swap.** The host has no player
  of its own. Each joined player is a proxy (`makePlayer`, flagged `remote`,
  never stepped, moved to where its machine last said it was). `G.player`
  is a placeholder, dead and far off the grid, so code that reads it outside
  an enemy's step finds nobody. Every world the host builds makes a new
  `G.player`, which becomes the placeholder. Each enemy has a target (`e.tg`, a pid): the
  nearest proxy that is there, alive and not away, kept unless another is
  `COOP.STICK` (3 m) nearer. For each enemy's step `as(px, fn)` points
  `G.player` and `G.inBoss` at that proxy and puts them back after. A hit
  from a player the enemy can see turns it on them (not the Warden for
  two's: its attention, below). This leaves the
  single-player code and its tests alone, at the cost of the leaks listed in
  Known problems.
- **The Healer's Stillness on the host** (`06d`, `07c`; `unseen` in
  `enemies.md`). `unseen(e, p = G.player)` takes the player it asks about;
  inside an enemy's step `as` has pointed `G.player` at its target, so
  every existing caller (`canSee`, the idle wake-up, `alertE`, `noticeHit`'s
  `told`, the `EBEH` hooks) asks about the right proxy, whose `px.veil`
  comes from its page's state. Outside a step the host passes the proxy.
  **`nearest`** (and so `pick`, which falls back to it) passes over a proxy
  `unseen` by the enemy (a boss and an arena enemy never are) while any
  other is `live`; with nobody else it keeps its target, or takes the
  nearest hidden one when its target is not live, so it cannot see them
  and searches as in single player (it never falls to the placeholder and
  gives up, nor keeps attacking past `PURSUIT.lostT`). **The hit's turn**
  in `ASK.hit` skips a hidden proposer (`unseen(e, px)`) for a `ward` or
  `dot` hit, as `noticeHit`'s `told` does; pages never propose a `foe` hit,
  and a healer's own mace hit turns it as ever. **Found by touch:**
  `touchFind()` runs at the start of the host's `enemies(dt)`, after
  `present()` and before any enemy steps. For each `live` proxy with
  `px.veil`, the first enemy that is not dead, the dummy, falling
  (`"fall"`), `hidden` or `aloft` within `e.r + px.r + HEALER.touch` finds
  it: `px.veil = false`, `px.found = true`, `tell(px.pid, ["found", pid,
  t])` and `as(px, () => alertE(e))`. It is needed beside `enemyUpdate`'s
  own touch rule (unchanged), which sees only the enemy's target, and a
  hidden healer is rarely that once `nearest` passes over it. **The latch:**
  `recv` sets `px.veil = s.veil && !px.found` and clears `px.found` on a
  state with the veil off, so a state the page sent before it heard of the
  finding does not hide the healer again; after that the usual 1.5 s of
  stillness hides them. Each finding sends one `found`, since the veil
  stays off until the page's state clears the latch. `found` is sent only
  to that player and only for a `live` proxy, which is there, so it is not
  in `BOUND`. **On the page** `COOP_TAKE.found` checks the shape
  (`COOP_EV_T` index 2) and `coopApply` calls `unveil(G.player)` when the
  pid is its own (the page still owns its veil). `coopEnemies` also judges
  touch on its own player after the puppets move: any enemy not dead, the
  dummy, `hidden` or `aloft` within `e.r + p.r + HEALER.touch` of a veiled
  player calls `unveil(p)`, so the healer is shown at once on its own
  screen; it wakes nothing (the host's touch does). Tests:
  `frontend/tests/coop-healer.mjs` (the Stillness checks) and `frontend/tests/t36.mjs` (the
  three task 4 `online` steps).
- **Worlds and travel** (the host, `06d`). A room's world is the hall
  (`S.kind` `"hub"`) or a gate's dungeon from a seed (`"cave"`, whatever the
  gate). `host.start({ hub: true })` starts in the hall, as every room the
  page hosts does; `host.start({ seed, gate = "cave" })` still starts in a
  dungeon (the lag dial, t27, t28 and the Node tests). Every world comes from
  one internal `build(kind, gid, seed, from, won, two)`: `S.n` settled
  first (below), then `enterHub(from, true)` or `newRun(seed, gid, S.n
  === 2)`, the placeholder re-pointed, `number()`, and
  `S.epoch` raised by one (the first world is epoch 1). Every proxy is
  taken along: moved to where the world put its player (the cave's start,
  or 3.5 m in front of the portal of `from`'s rank, `from` a gate id), pid 2's `COOP.BESIDE`
  (1.2 m) to the right of that point (`coopSpot`, below), full health, state
  `"free"`, its `seen` cleared, `heard` `-Infinity`, `ack` 0 and `here`
  false; then each is sent `world`. `S.n` is the players the world was
  built for: 2 for a dungeon for two (below), else 1. The co-op hall's open
  gates are those built for two (`two`) in an open rank, and the save is
  not read there (`hubPortals(true)`, `rankOpen` and `archOpen` with
  `coop`, `zones.md`): E's portal open with the cave its one gate to pick,
  every other portal sealed, whatever a page's save has cleared. The two
  halls differ only where a save opens D in the solo hall. So the host,
  which has no save, and both pages build one mesh. **Each page shows its own
  books** on the library's shelves (`zones.md`, **The books**): they come
  from that page's store and are only in what `enterHub` uploads, never
  in `G.world.pos`, which is what `coopWorldSum` reads, so two pages with
  different records (and the host, with none) agree on the hall's sum. A
  page's trip back from a cleared dungeon (`coopBuild`'s `enterHub(from,
  true)`) and the room ending (`coopEnd`'s `enterHub()`) record the run in
  `resetRun` before the upload, so its book is there on arrival (t35).
  On the host `runsAll()` is `[]`, so it uploads the hall alone, to its
  stand-in `R.setWorld`. `NET` is set once in `start`,
  before the first build. **Only pid 1 travels** (`travel`): to a gate in
  `COOP.GATES` (the ids of the gates with `live` and `two`, derived from
  `GATES`: `["cave"]`) with a finite seed from the hall, or to `"hub"`
  from a dungeon (back in front of the portal to `G.gid`, the gate the
  party was in). The sewer, live but not built for two, is refused. Anything else is
  ignored. **A proxy is not there** (`here` false) from its join or a world
  until its `at` for the current epoch arrives: its states are ignored, of
  its events only `at` is heard (the rest are dropped unacknowledged, so a
  hit meant for the old world cannot land on an enemy that reuses its id,
  and a `gate` or `travel` crossing a swap does nothing), it is not `live()`
  (not hunted) and not counted by `wipe()`, it is sent no snapshots, and
  `all` and `others` skip it for the world-bound events `shot`, `ring`,
  `roar`, `kill`, `reset`, `fed`, `held`, `freed`, `crush`, `seal` and `mended`
  (`found` is sent only for a proxy that is there: Stillness above). A counter (`ver`) is raised by every kill and
  wipe and by the seal's beginning, and remembered on each proxy when its join or world is sent; an `at`
  that finds it changed is answered with `reset` (the enemies again). An
  event that swaps the world is not acknowledged, since the new world's
  numbers start again: the host's ack is 0 and the client counts from 1
  (its `at`). In the hall the dummy is a host enemy like any other; an
  `exec` on it gives back its health and posture, clears the pin and sends
  no `kill`, as single player's execution does. The page's finish on the
  dummy never runs `kill`, so `coopExec` sends that `exec` itself when it
  records the finish, and holds the puppet standing (`e.ov`) until the host
  has had it; `coopFinCheck` judges the dummy as it judges a boss, so the
  finish's health and focus stand. A puppet of a type with no speed (the
  dummy) is put where the host has it, never glided.
- **A dungeon for two** (`06c`, `06d`, `07c`). **When:** `build` counts
  `S.px.size` before it builds a cave: two or more joined players (entered
  or still on the room screen) make it a dungeon for two (`S.n` 2) for as
  long as that world lasts, wipes included and after a player leaves; one
  makes the usual cave, and a friend who joins it mid-run gets that cave
  and changes nothing. A friend who leaves a cave for two and joins again
  gets it back, enemies as they stand. The hall is never tuned and
  the dummy never scaled. `host.start({ seed, gate, two: true })` forces
  it (tests, `coopSolo({ two })`). The count travels as `n` in `join` and
  `world`. **The big cave:** a cave for two is the big cave (`world.md`):
  the host builds `newRun(seed, gid, S.n === 2)`, so `S.n === 2` and
  `world.big` go together for the cave (the gate with `big`); any other
  gate ignores `big` (a sewer started for two in a test is the sewer, with
  `n` 2). The page decides from the description alone: `coopBuild` builds
  `enterCave(d.gate, seed, d.n === 2)`. No new field travels; a world whose `n` does not match
  what the host built gives another sum and is refused (`"cave"`, t27).
  The host copy skips the pieces' sight lines (`sees:
  !COOP_HEADLESS_HERE` in `genWorld`), so its pieces' `sees` are empty and
  a host build takes about 60 to 120 ms in Node (the first in a fresh copy the
  slowest), against about 700 ms on a page; `pos` is the same either way,
  so `coopWorldSum` agrees (t27, t28, `coop-caves`, `coop-e2e`). **The table** is `COOP_TWO` in `06c`: `{ extra: 1, extraDeep:
  2, hp: 1.3, post: 1.3, bossHp: 2.5, bossPost: 1.5, turns: 2, bossHeal:
  0.25 }` (the Warden's health is `WARDEN2.hp`'s, below; `bossHp` was 1.8
  before the Warden for two). **Tougher:** `coopTwoDefs(base = EDEF)` (callers pass `G.edef || EDEF`,
  so a D dungeon for two is D's, then two) is a table with every key of
  `base`: the dummy's own entry, and for every other type
  `Object.create(base[type])` with its own `hp` and `posture` multiplied by
  `hp` and `post` (`bossHp` and `bossPost` for a boss), rounded. `EDEF`
  itself is never changed. `G.edef` holds it for the world (`null` means
  `EDEF`'s own), `makeEnemy` reads `(G.edef || EDEF)[type]` and
  `resetRun()` clears it, so every reader of `e.def` (bars, the Warden's
  phase changes, the snapshot's posture fraction, a wipe's enemies) sees
  the scaled values. On the host `build` sets it after
  `newRun`; a client's `coopBuild` sets it when `d.n === 2`, before the
  puppets are made (cave 99: a husk 55 health and 65 posture, the Warden
  1550 and 210). The Warden's entry is the Warden for two (below). **More enemies:** `coopExtras(world, seed)` groups the
  spawns by `node` (rooms only: no tunnel post, node -1, and no boss); a
  deep pack, one holding two or more brutes, gets `extraDeep`, any other
  `extra` (in the small cave only `brute, brute, spit` is deep; in the big
  cave its two larger packs are too). Each extra is a
  copy of a member drawn with `rng(seed ^ 0x2c0)` in spawn order, 1 to
  2.5 m from it, then `world.resolve(o, 1.2)`. `build` appends them to
  `G.world.spawns` after generation (the generator and t22's hashes are
  untouched; the checksum covers the mesh only) and runs `spawnEnemies()`
  and `number()` again, so they are host enemies like any other and reach
  clients in the enemy list. Big cave 99 for two has 188 enemies; over
  seeds 1 to 20 and 99 the count for two is 155 to 199, mean 178.1, and over
  seeds 1 to 300 it is 155 to 216 (seed 103 has 216)
  (`coop-host`, "the enemy count for two"). The design first expected 150
  to 190 and nothing was tuned. A host step in big cave 99
  with one player at the start and one five rooms along costs about
  0.35 ms in Node (a minute's mean, "a minute in the big cave"). **Attack turns:** `takeToken` with `NET.two` counts only token
  holders with the same target (`tg`), up to `turns` each, so two players
  face up to four attackers; otherwise it is the solo rule, two in all.
  `pick` can change a holder's target afterwards (the target dies, is away,
  or the other is `COOP.STICK` nearer), and so can a hit (`ASK.hit` turns
  an enemy on a player it can see), so both call the host's `retarget(e,
  t0)`: a non-boss holder that changes from one player to another gives its
  turn up (`e.token = false`) when the new target already has `turns` other
  holders.
  A swing already under way is not cut off, so a third attacker may begin
  one against that target while it finishes.
  **The feed:** each tick `present()` remembers every proxy's state
  (`was`, reset to `"free"` by `build`); a change to `"dead"` inside the
  boss chamber, in a dungeon for two with the boss alive and `aware`,
  gives the boss `bossHeal` of its full health, capped at full, and sends
  `["fed", eid, t]` to every player there. Its phase does not go back. A
  client waits for the drawn time as for `roar` and says "<boss name> feeds
  on the fallen." ("The Ossuary Warden feeds on the fallen."), silent when
  late or not live; its health follows from the snapshots.
- **The Warden for two** (`06b`, `06c`, `06d`, `07c`; the design is
  `docs/superpowers/specs/2026-11-26-coop-warden-for-two-design.md`). The
  Warden of a world for two is a harder fight; every other Warden, the
  solo one and that of a co-op cave for one, is today's. **The table** is
  `WARDEN2` at the end of `06b`, the one place for the fight's numbers:
  `hp` 2.5 (times the solo 620), `marks` `[0.75, 0.5, 0.25]`, `roar` `{ 4:
  2.2 }` (seconds by the phase entered) and `lines` (what a page says on
  entering phases 2, 3 and 4: "The Warden burns hotter", "The Warden
  reaches for you", "The way out is gone"). **The definition:** the
  Warden's entry of `coopTwoDefs()` is `Object.create(EDEF.warden)` with
  its own `hp` 1550, `posture` 210, `duo: true`, `marks` and `roarT` (from
  `WARDEN2`), and an `atks` object of its own that holds the solo Warden's
  attack objects in the same key order: the snapshot sends an attack as its
  index in `Object.keys(def.atks)` and finds it by identity, so a later
  attack goes after them. Its `slam` is a copy of the solo one with
  `after: WARDEN2.wave`, at the same key position (each side calls
  `coopTwoDefs()` once per world and uses its own result, so both hold the
  same copy). Its `seize` (below) comes after them all, the last key.
  `EDEF.warden` has none of these keys, and its slam has no `after`.
  `def.duo` is how code tells this Warden from today's. **Four phases:**
  `hitEnemy` gives a boss without `ownPhases` phase 1 plus the number of
  its `marks` its health is below (`enemies.md`), so this Warden enters
  phase 2 below 1,162.5, 3 below 775 and 4 below 387.5, roaring once a hit
  whatever the marks it crossed; the phase 4 roar lasts 2.2 s. A phase
  never falls but on its reset (home, or a wipe), and the feed can lift its
  health over a mark without undoing one. Everything today's second phase
  gives (speed 1.2, tempo 0.85, the volley, the glow) holds from phase 2
  on (`e.phase >= 2`, on the host and in the page's puppet). Phase 2 adds
  the aftershock, phase 3 the grab, phase 4 the seal (below). **The aftershock**
  (`WARDEN2.wave`, `{ from: 2, wait: 0.35, speed: 11, reach: 24, band: 1.2,
  dmg: 14, ground: 0.4 }`; `ground` matters only with the jump on, never in
  co-op, `height.md`): a slam whose attack has an `after` calls `waveStart(x, z,
  after)` where it lands, when the Warden's phase is at least `after.from`:
  on the host in `enemyUpdate`'s slam landing, on a page in `coopPuppet`'s
  (once a slam, as the ring and the sound are). `G.waves` is a list of `{ x,
  z, t, o, hit }`; `wavesUpdate(dt)`, beside `shocksUpdate` in `update`,
  ages them. The ring's radius is `waveR(w)`, `(t - o.wait) * o.speed`, the
  one helper `wavesUpdate` and the drawing both read. Each page judges
  it on its own player only: on the step the radius plus half of `o.band`
  reaches the player's distance from `(x, z)` it calls `hurtPlayer(o.dmg,
  null, { dmg: o.dmg, px: x, pz: z })` once and sets `hit`, so a dodge in
  its iframes takes nothing and a guard facing the centre blocks (`hurtPlayer`
  takes the source from `px` and `pz` when `e` is null). On the host
  `hurtPlayer` returns `"remote"`, so the host's own `G.waves` only
  age. A wave is dropped when its radius passes `o.reach`; `resetRun` and
  `respawn` empty `G.waves`. The page's wave starts at the slam's landing as
  the page sees it, about 100 ms after the host's. It is drawn at the judged
  radius (`rendering.md`). **Attention** (`WARDEN2.heed`, `{ half: 4, lead: 1.3,
  every: 3 }`; host only, nothing on a page changes): the host keeps `e.heed`
  on a `duo` boss, a score per pid. Each hit `ASK.hit` accepts adds the
  health it took off (its health before `hitEnemy` less after, never below
  0, so a kill counts what was left); every tick each score is multiplied by
  `0.5 ** (dt / half)` and one under 0.01 is dropped. `number()` makes it
  `{}` (and `e.heedAt`, the time of its last turn, `-Infinity`) whenever the
  enemies are made again. `pick(e)` for a `duo` boss: the candidates are the
  live players in the chamber (`px.inBoss`). With two, and its target one of
  them, and a score on either, the target stays; it changes to the other
  only when the other's score is above zero and at least `lead` times the
  target's, `every` seconds have passed since `heedAt`, and the state is not
  `"wind"`, `"act"` or `"hold"`. Otherwise (fewer than two candidates, no
  score on either, or a target that is not a candidate) the nearest rule
  decides as for any enemy. `ASK.hit` no longer sets the target of a `duo`
  boss; for every other enemy it still does. **The roar** is `["roar", eid, t, phase]`, sent to both
  by `ASK.hit` whenever a boss's phase rises (a solo-tuned Warden's too,
  phase 2); the page waits for the drawn time and says `WARDEN2.lines[phase]`
  for a `duo` definition, today's line otherwise; `COOP_TAKE` refuses a
  roar whose phase is not 2, 3 or 4. **The grab** (`WARDEN2.seize`, `{ from:
  3, trig: 5, wind: 0.9, act: 0.25, rec: 0.9, reach: 4.6, arc: 1.2, again:
  14, hold: 4, dps: 6, breakAt: 80, stag: 2, crush: 40, toss: 6, slack: 2,
  late: 0.6, say: "Break its grip!", front: 1.6, pull: 8, unseen: 0.5 }`). The
  definition's `seize` is `{ style: "seize", kind: "seize", unb: true, from,
  trig, wind, act, rec, reach, arc, dmg: 0 }`, chosen as its other attacks
  are from phase 3. Its real wind-up is about 0.77 s, not `wind`'s 0.9:
  from phase 2 on every wind-up takes the phase's tempo of 0.85. `EBEH.warden` (each hook returns at once without
  `def.duo`) is registered by the host copy only (06d), since only the host
  steps a Warden for two: a page's `EBEH` has no warden entry, and
  `frontend/tests/t23.mjs` checks that. `atkOk` leaves the seize out while
  `e.seizeT > 0`, `step` counts `e.seizeT` down, and `wind` sets it to
  `again` as the seize's wind-up ends and clears `e.seizedAn` (below). Its
  act has no hit on the host.
  **Who judges what:** the page of the player it reaches judges it, in
  `coopPuppet`'s hit test with the melee test (`reach`, `arc`): on a hit
  (`coopSeize`) it calls `grabPlayer(e, { dps, tx, tz, speed: pull, max:
  hold + 1, mash })`, `(tx, tz)` `front` metres before the Warden, `mash`
  true only while `NET.mates` has nobody there (not away), alive and within
  `G.world.boss.r` of the chamber's centre. A dodge's iframes make
  `grabPlayer` refuse, and a guard does nothing (unblockable). If it holds,
  the puppet is put in `"hold"` under a guess (`e.ov`, `COOP_GUESS`, with
  `seize` set) and the page sends `["seized", seq, eid, an]`. The host
  (`ASK.seized`) takes it when the enemy is a living `duo` boss whose `atk`
  is the seize, `e.an === an`, `an` is not `e.seizedAn`, it is in `"act"`
  or no more than `late` s into `"rec"`, it holds nobody, and the player is
  within `reach + px.r + slack`: `e.state = "hold"`, `e.t = 0`, `e.held`
  the pid, `e.holdDmg = 0`, `e.seizedAn = an`, and all are sent `["held",
  eid, pid, t]`. So a swing holds once, however its hold ends: a late or
  repeated report of the same swing is refused. `e.seizedAn` is -1 when the
  enemies are numbered (`number()`) and again as each seize's wind-up ends,
  so the 256-swing wrap of `an` never refuses a real seize. Anything else is
  nothing. **Only the host's word makes a page's hold sure**: its `held`
  naming this player sets `p.hold.sure`. The page lets this player go
  (`releaseHold()`, nothing more than the hold's ticks so far, no crush)
  when a `held` names the other player for the enemy that is `p.hold.by`
  (both players were in the arc and the other's report reached the host
  first), and when the seize's guess ends (the ack, or its life) without
  its own `held` having come. This is sound because the host sends `held`
  before the snapshot that acks the report, the link keeps their order, and
  a page applies events before it moves the puppets. `heldUpdate` still
  frees a held player whose holder is not in `"hold"`.
  **The hold on the host** (`holding`, each tick after `enemyUpdate`, which
  has no case for `"hold"`, so it stands): `e.t` counts up; at `hold` s
  it sends `["crush", eid, pid, t]` and goes to `"rec"`. It lets go with
  nothing sent, to `"rec"`, when the held player is dead, away, or no longer
  `"held"` once the host has seen them `"held"` (`e.heldSeen`) or `unseen`
  s have passed (a page's state arrives a little after its `seized`), and with no
  state change when something else took it out of `"hold"` (a roar, a
  death). `ASK.hit` adds the health a hit from the other player took off
  (the number the attention score uses) to `e.holdDmg`; at `breakAt`, or
  when any hit leaves it in `"stagger"` (a posture break), it is staggered
  with `e.dur` `stag` and all are sent `["freed", eid, pid, t]`. A `parry`
  ask while it holds is refused, as one while it staggers or roars is: only
  a break, a crush or a let-go ends a hold. Every way
  out sets `e.held = 0` and `e.seizeT = again` (`letGo`). `pick` keeps its
  target while it holds. **On the page** `held`, `freed` and `crush` wait
  for the drawn time (`COOP_EV_T`, index 3) and go to `coopHold`. `held`
  naming the other player says `say` for `hold` s and sets the mate's
  `heldBy` for drawing; both go (`coopMateLet`) with that player's `freed`
  or `crush`, or when the mate's drawn state leaves `"held"` (`coopMate`),
  so a hold that ends with no event (the Warden dies or roars, a reset)
  takes them down too. Naming this player: `held` makes the hold sure
  (above); `freed` calls `releaseHold()`; `crush` takes `crush`
  through `hurtPlayer` with `unb` while still held (a hit on a held player
  is soft, so no knock and no state change, and the release's `HOLD.safe`
  cannot swallow it), then `releaseHold()`, then a knock of `toss * 9`
  toward the chamber's centre (it fades at 9 a second, so it carries about
  `toss` m) and state `"hit"`. Either does nothing to a player not held. The
  hold's `max` of `hold + 1` only ends it if the host's word never comes.
  **Drawn:** the wind-up throws both arms wide (`atkPose` style
  `"seize"`), the holder stands with its right arm raised and its left at
  its chest (`poseEnemy`'s `"hold"`, only for a seize), and the held
  player, this one or the mate, is drawn against its chest
  (`rendering.md`). **The boss bar** draws a notch at each
  of a definition's `marks` (`08_hud.js`, `.mk` in `#boss .bhp`), so three
  for the Warden for two and none for any other boss. **`host.phase(n)`**,
  for tests and the dev menu: puts the living Warden for two at the start
  of phase `n` (2 to 4) as a hit from nobody (`as` the placeholder) does
  that takes it from 1 above that mark to 1 under, roar and seal events
  included (both go through the host's one path, `rose(e, ph0)`, which
  `ASK.hit` also calls),
  and returns the enemy; `null` with no such Warden, once it is in phase
  `n` or later, or when the phase did not rise to `n` (outside its chamber
  `hpFloor` holds it at phase 3, so `phase(4)` there is `null`). **The seal** (`WARDEN2.seal`, `{ n: 24, ring: 12.5, rock:
  1.4, warn: 1.4, sweep: 0.6, door: 2, fade: 0.4 }`; its functions are in
  `06b`, since the host and both pages run them). As a Warden for two enters
  phase 4 the host's `rose` calls `sealBegin()`, raises `ver` and sends
  `["seal", eid, t]` to all. `G.seal` is `{ t, ids, down, fade }` while it
  stands, else `null` (`resetRun` clears it), and `update` calls
  `sealUpdate(dt)` while it stands. `sealRing(w)` is the `n` capsules `[ax,
  az, bx, bz]` end to end on the circle of radius `ring` round `w.boss`,
  the first from angle 0, in order (pure, so the three copies lay the same
  rock). Each is an entry of `G.chunks` with `seal`, its own `ends` and its
  own `warn`, `rockR` (`rock`) and `fallR` (`rock + 0.2`), which `drawDust`
  reads in place of `CROC`'s (a crocodile's chunk has none, so its look is
  `CROC`'s), shown by that dust for its warning and landing `warn + sweep *
  i / n` s after the start (the last at 1.975 s, inside the 2.2 s roar):
  `world.addRock` with radius `rock`, its rock id in `ids`, every enemy's
  route dropped, and any body its rock reaches moved radially in to open
  floor (`sealIn`: to `ring - rock - r - 0.15`, `resolve`, then `crocFree`
  if still short of room), an enemy unless dead, falling, hidden, aloft or
  the dummy, and on a page this player unless dead or held. When the last
  lands, every such enemy within the chamber's reach (`w.boss.r` plus its
  own radius of the centre) that is not on the open floor inside the ring
  (further than `ring - rock - r` out, or short of room) is moved in the
  same way, so one standing in a tunnel mouth past the rock's reach (the
  Warden's body is reached only to about 15.2 m, the chamber is 16.5) is not
  shut out. Host and pages run the same rule. It hurts
  nobody. `down` once all have landed. `sealNow()` lays the whole ring at
  once, quietly; `sealEnd(crumble)` takes its rock out, its chunks away
  (with `crocChunkGone`'s crumble when `crumble`), drops every route, clears
  a fade it began and sets `G.seal` null. `sealBegin` and `sealNow` end a
  standing seal first. **The door spot** `sealDoor(w)` is `{ x, z, yaw }`
  on the line from the centre toward `w.nodes[w.path[w.path.length - 2]]`,
  `ring - rock - door` (9.1 m) out, resolved for a body of 0.6, facing the
  centre. **Kept in:** on a page (told from the host by `G.player.remote`,
  the placeholder's flag; no `NET` read) each step while `down`, this
  player alive and not held: one further than `ring - rock` from the
  centre and within `ring + rock + 0.5` is moved radially to `ring - rock -
  0.6` and resolved; one further out is put at the door spot facing the
  centre, the camera with it, and the screen's fade (`G.fade`, from 1 to 0
  over `fade` s, run by `sealUpdate`, not a `G.trans`, so `hurtPlayer` is
  never stopped). **Every arrival is at the door:** `respawn` lays the ring
  again after clearing the rock (`sealNow()`) and puts the player at the
  door spot in place of the checkpoint; `coopBuild` of a description with
  `seal` true lays it and puts this player there before the first frame
  (the host's own ring may still be falling: accepted). **On the host:**
  `roster()` carries `seal: !!G.seal` (so `join`, `world` and `reset` do);
  `wipe()` calls `sealEnd(false)` before it makes the enemies again; the
  Warden's death (`onKill`) calls `sealEnd(true)`. `EBEH.warden.hpFloor`:
  in phases 1 to 3, outside `w.boss.r` of the chamber's centre, its health
  cannot fall under `hp * marks[2]` (387.5), so the seal always begins with
  it within the chamber's radius, and the ring's landing moves it inside
  the ring from anywhere within that radius and its own.
  `EBEH.warden.step`, while the seal stands and its target is not a live
  player within `ring + rock + 0.5` of the centre, stands where it is
  (route dropped) and skips the state machine: it never gives up or walks
  home while sealed, so its health and phase stand until a wipe or its
  death. **The wipe while sealed:** a player who has gone quiet (away: a
  stalled tab, or a friend who has joined but is still on the room screen)
  counts as its last state, so one on the death screen and the other away
  (a stalled connection) is no wipe; without this, today's rule (away
  players not counted) would wipe and reset the sealed fight. The host
  never drops a silent player by itself, so this lasts until that player
  comes back or their socket closes. A closed socket is a `leave`, and a
  player who has left is not counted, so one player dead and the other's
  socket closed is still a wipe. **On a page** the timed `seal` (`COOP_EV_T` index 2)
  calls `sealBegin(adv)`, or `sealNow()` when quiet (late or not live), and
  nothing when a seal already stands; the boss's `kill` calls
  `sealEnd(true)`; a `reset` with `seal` false ends a standing seal with
  `sealEnd(false)`, and one with `seal` true and none standing calls
  `sealNow()` (this player is then brought in by the keep-in rule).
  **The dark** (`WARDEN2.dark`, `{ floor: 0.12, amb: 0.12, lamp: 0.25, over: 2 }`: the floors of the crystals, the cave's ambient light and the player's lamp) is `G.dark = { v,
  to }`, both 0 to 1, in `06_game.js` (so the host copy holds it, as plain
  numbers; nothing there draws). `sealBegin` and `sealNow` set `to` to 1,
  `sealEnd` sets it to 0, and `sealEnd(false)` (a wipe, a world, any reset)
  also sets `v` to 0 at once; `sealEnd(true)` (the Warden's death) leaves
  `v` to fall over `over` s. `darkUpdate(dt)`, called by `update` every step,
  moves `v` toward `to` at `1 / over` a second. `sealNow` keeps `v` when a
  seal already stands (a respawn: the lights do not flash back on and the
  dark does not start over) and sets it to 1 when none did (a join in phase
  4 starts in the dark). `resetRun` clears both. What it dims, and what it
  does not, is in `rendering.md`.
- **The wire** (`06c`). Every frame is an `ArrayBuffer` whose first byte is
  its kind: `COOP.SNAP` (1), host to client, 20 a second: host time, the
  ack (the client's highest event seq processed), the other player's record
  and one 19-byte record per enemy that is awake, not idle, dying or within
  `COOP.RANGE` (45 m) of that client, kept a second after it stops
  qualifying; `COOP.STATE` (2), client to host, 30 a second: its player;
  `COOP.EVENT` (3): a JSON array, name first. A client's events are
  numbered (`[name, seq, ...]`, from 1 in each world, never wrapping) and
  are requests: `hello` (`["hello", 0, COOP_V, cls, COOP_BUILD]`), `at`
  (`["at", seq, e]`: this page is in the world of epoch `e`; a page sends it
  as soon as it has applied a join, a joiner of a cave included, and must
  send it for every `world`), `travel` (`["travel", seq, to, seed]`, `to`
  `"hub"` or a gate id in `COOP.GATES`, `seed` ignored for `"hub"`; pid 1
  only), `hit`, `parry`, `pin`,
  `exec`, `gate`, `pshot`, `pblast`, `mend` (`["mend", seq]`: this page's Healer has landed
  a Mend; taken only from a proxy that is `live` and of class `healer`), `seized` (`["seized", seq, eid, an]`,
  the Warden for two's seize landed on this player, above), `cls` (`["cls", seq, class]`, a class
  picked on the room screen or changed from the pause menu mid-run: the
  proxy becomes that class where it stands, with the same share of health,
  one that is not online as the first online class, and the other player is told with
  the host's own `cls`). The host's events carry a world description `D =
  { e, kind, gate, seed, sum, n, enemies, dead, bossDead, seal, t }`: the epoch,
  `"hub"` or `"cave"` (any gate's dungeon), the gate id (`null` in the hall), the seed (0 in the
  hall), the world's checksum, the players it was built for, the enemy
  list, dead ids, the boss's death, whether the Warden for two's seal
  stands (`reset` carries it too) and host time. `join` is `["join", { v,
  pid, started, peers, ...D }]`; `world` is `["world", { ...D, from, won
  }]`, sent to every player on each swap (`from`, the gate id the
  party comes back from (the host's `G.gid`), whose portal it comes out of
  in the hall, else `null`; `won`, the host's run time
  when the exit gate caused it, else `null`). `gate` with the boss dead is a
  swap to the hall in front of that gate's portal with `won` set; with the boss
  alive, or in the hall, it does nothing. There is no `end`: a room outlives
  every run.
  The rest: `no` (`["no", "version"]` for a hello whose
  version is not `COOP_V` or whose build is not the host's `COOP_BUILD`, a
  hello with no build included), `started` (the host's page has sent its
  first state, so its player has pressed Start; sent once to a friend
  already in), `shot`, `ring`, `roar` (`["roar", eid, t, phase]`, the
  phase a boss has entered), `kill` (`["kill", eid, pid, t, ward]`: whose
  event caused it, and 1 when the killing hit was the Healer's guardian's,
  from the host's `e.wardKill`, else 0),
  `reset`, `seal` (`["seal", eid, t]`, the Warden for two's seal has
  begun, above), `held`, `freed` and `crush` (`[name, eid, pid, t]`, the Warden
  for two's hold, above), `fed` (`["fed", eid, t]`, a dungeon for two's boss fed on a
  death in its chamber, above), `peer`, `cls` (`["cls", pid, class]`, the other player has
  changed class: `coopMateCls` changes the mate in place, keeping where it
  is and its share of health), `pshot`, `pblast`, `mended` (`["mended", t, from, pids]`,
  world-bound: the healer's pid and the sorted pids its Mend reached, itself among them, which
  are every other proxy `live` (there, not away, alive) within `HEALER.mendR` of the healer's
  proxy as each last said where it was; a page takes it at the drawn time, `COOP_EV_T` index 1,
  and `COOP_TAKE.mended` checks its shape), `found` (`["found", pid, t]`, to that player
  only: the host's touch has found it hidden; `COOP_EV_T` index 2; Stillness above). A client checks a join's
  or a world's shape before building anything (`coopWorldOk`: an epoch `e`
  that is a whole number from 1; kind `"hub"`,
  or `"cave"` with a gate in `COOP.GATES` and a finite seed; a string sum;
  enemy and dead lists of the right shape with known types; for a join, pid
  1 or 2) and refuses a join it cannot read as `"bad"` (a world as
  `coopEnd("bad")`, or, before this page has entered, as a join is
  refused); it then builds the world (`coopBuild`) and refuses it
  if `coopWorldSum` (FNV-1a over the mesh positions) differs; it never reads
  its own spawn list, only the host's. All numbers are in `COOP`. `COOP_V`
  is 8 (1 before `world`, `travel` and `at`; 2 until a world for two
  meant the big cave; 3 until the Warden for two's four phases; 4 until
  the players' scores; 5 until the Healer; 6 until gates had ids, when
  `travel`, the world description and `from` carried a grade letter; 7 until
  the round trip, below). **The round trip** (`COOP_V` 8): a state is 25
  bytes, its last two a `stamp` u16 (offset 23), the page's wall clock in ms,
  low 16 bits (`coopStateEncode(p, stamp = 0)`; `coopFrame` stamps every
  state it sends, and only a sender that passes none, as the Node tests'
  fake clients may, sends 0). A snapshot's header is 13 bytes (`COOP_SNAP_HEAD`),
  the old 10 then `echo` u16 (offset 10) and `held` u8 (offset 12), records
  from 13 (`coopSnapEncode(t, ack, players, enemies, echo = 0, held = 255)`).
  `echo` is the stamp of the last state the host took from that page, `held`
  the ms between taking it and sending this snapshot, held at 255, which
  also means no state yet (or none for 255 ms); the page takes `held` off its
  round trip. The host's proxy keeps `echo` and `echoStep` (the host step of
  that state, -1 before the first; `recv` sets both, `snap` reads them).
  Both decoders give the fields (`stamp`; `echo` and `held`). An
  enemy's record carries its flags in byte 17: 1 aware, 4 dead, 8 and 16
  the pin, and the phase less one in 32 and 64 (bit 2 is no longer set), so
  `coopSnapDecode` gives `phase` 1 to 4. **The players' scores** (`COOP_V`
  5): a state is 23 bytes, the combo tier (0 to 15) in bits 1 to 4 of its
  flags byte (offset 18, sprint is bit 0) and the whole score as a u32 at
  offset 19; a snapshot's player record (`COOP_SNAP_PL`) is 19 bytes, the
  tier in bits 2 to 5 of its flags byte (offset 14, beside sprint and away)
  and the score as a u32 at offset 15. Both encoders read `p.score || 0`
  and `p.tier || 0`, the score rounded and held to 0 to 4,294,967,295 and
  the tier to 0 to 15, so a player without them (a test's literal, the dev
  mate bot) is 0 and 0, never `NaN`. Every frame carries the whole score,
  not a change, so a lost frame loses nothing. Both decoders give `score`
  and `tier`. **The Healer's two bits** (`COOP_V` 6): a state's flags byte
  also holds bit 5 (32) the veil and bit 6 (64) the guardian out; a
  snapshot player's holds bit 6 (64) the veil and bit 7 (128) the guardian
  out. Both encoders read `p.veil` and `p.wardOut`, 0 for a player without
  them; both decoders give `veil` and `ward` (booleans). The page sets
  `G.player.wardOut = !!G.ward` just before it encodes its state (`G.ward`
  is not on the player); the host's `recv` copies `s.veil` and `s.ward` to
  `px.veil` and `px.wardOut`, and `coopMate` copies the snapshot's to
  `m.veil` and `m.wardOut`. `COOP_PS` ends in `"mend"` (appended, so no
  index moved); a Mend travels as that state, not as `"free"`. The page follows every
  `world` (see the client between worlds). A join of cave 99 is about 1.5 kB; a join
  of big cave 99 built for two (188 enemies) is 5,914 bytes, and the largest
  of seeds 1 to 20 (seed 18, 199 enemies) 6,246 bytes, under the relay's
  16,384-byte frame. Snapshots carry only the enemies within
  `COOP.RANGE`, so their size follows the fight, not the cave.
- **The clock.** The client draws the host's world `COOP.DELAY` (100 ms)
  behind its estimate of the host's time, `CC.est`: its own real-time clock
  plus the largest offset (host time less arrival time) of any snapshot that
  arrived in the last `COOP.CLOCK_WIN` (0.6 s), the one that travelled
  fastest. The window is what lets it fall back: a clock fixed by the
  fastest snapshot ever would stay ahead of the snapshots once the
  connection slows, and the puppets would have nothing to draw. The drawn
  time (`CC.rt`) moves on with simulation time, faster or slower to catch
  the estimate, and jumps when more than 0.6 s off. Events that carry a
  time wait in `CC.evq` until the drawn time reaches it. One applied while
  the run is not live (queued before this player entered) or more than
  `COOP_LATE` (1 s) after its time changes state silently: no sound, big
  message or shake. A kill's sound and sparks play only within `COOP_HEAR`
  (30 m), as the puppets' other sounds do.
- **The client** (`07c`). Puppets are moved from the two snapshots round
  the drawn time; their swings are judged here on this player as the host's
  `enemyUpdate` would, so a guard or parry is decided by what this player
  saw. This player's hits are proposed and shown at once as guesses (health,
  posture, a flinch, a stagger, a death) that stand until a snapshot has
  acked them or 2 s pass. Executions are asked for with `pin` and finished
  with `exec`; the first pin to reach the host wins, and rewards a finish
  gave are taken back if the other player's pin or kill came first.
  **A hit's request** is `["hit", seq, eid, dmg, post, flags, src, fx, fz,
  seenState, seenAn, knock]`: `flags` 1 heavy, 2 damage over time, 4 the
  Healer's guardian (`o.ward`), 8 its first strike's cut (`o.cancel`);
  `seenState` and `seenAn` the puppet's state and swing as this page saw it
  before its guess; `knock` the move's own knock (`o.knock`, 0 for none:
  the book slam's 16). `ASK.hit` passes `ward`, `cancel` and a finite
  `knock` above 0, held to 20, into `hitEnemy` (none keeps the default 5,
  or 9 heavy). Before it, beside its favour to the attacker: a `cancel`
  on a non-boss that the page saw outside its act, and that is in the act
  of that same swing (`e.an === seenAn`), is put back in `"wind"` for
  `hitReact`'s cut to take (`e.plan` dropped, `e.cd` at least
  `HEALER.cancelCD`), since the act is still undecided on the host. That
  protects the healer only: the partner's page has judged the act on its
  own player already. A cancel of another swing's act does nothing, and
  never a boss's; nor does a cancel cut a wind-up of a later swing than the
  page saw (`e.state === "wind"` and `e.an !== seenAn`): the host passes
  `cancel` on to `hitEnemy` only for the swing the page saw. The page guesses the cut with `hitReact` (held by
  `e.ov`). **A guardian kill:** `coopHit` sets `e.wardKill` from `o.ward`
  before its guessed `kill`, and `coopApply`'s kill branch sets it from
  the event's ward field before `kill` or `scoreKill`, so the page pays no
  bonus, focus or tool for it, whichever of the two saw the kill first.
  **A Mend between the players:** the healer's page lands its own Mend at
  once and `NET.onMend()` asks `["mend", seq]`; the host (`ASK.mend`)
  names who it reaches in `mended` (above) and the host's own `onMend` is a
  no-op. A page that gets `mended` from the other player naming its own pid,
  while live and not dead, calls `mendLand(G.player, G.player.hp <
  HEALER.mendLow * G.player.maxHp)`, with `SFX.heal` and sparks unless the
  event is quiet or late; nothing for a dead player (no revive), and its own
  pid as `from` is ignored (it landed already). Each other pid named that
  is a mate gets `m.mend = { left: HEALER.mendT, rate: 0 }`, which
  `coopMate` counts down and clears at 0 (the mate's heal and cut are its
  own page's; `render()` draws the mark, `rendering.md`). A page's health is
  its own and the host's proxies hold no Mend. `coopMate` works three
  clocks for drawing before it looks for a snapshot, so a mate with none
  (`coopAt` gives nothing) still moves them: the Mend count-down above, and
  `m.veilK` and `m.wardK`, which move toward `m.veil` and `m.wardOut` (1 or
  0) over `HEALER.fadeT` as the page's own `veilK` does. Neither is on the
  wire; `m.wardAt` is the guardian's place for `drawWard`, made when first
  drawn.
  `coopBegin(link, { cls, seed, drive, onRefuse })` sends the hello (`seed`
  is the first trip's, below); `coopEnter()` makes the run live;
  `coopEnd(why)` leaves co-op from anything (`"host"` goes to the title and
  says "The host has left.", `"stopped"` does the same with "The host's game
  stopped. The room is closed.", `"lost"` with "The connection to the room
  was lost. You can join again with the same code.", `"cave"` with "This
  browser built a different cave from the host's. Co-op cannot run here."
  (a world that differs mid-run), `"bad"` with the `bad` line (a world this
  page cannot read); any other reason leaves the screen as it is). A refusal
  (`coopRefuse`) ends co-op leaving the screen as it is and hands the reason
  to `onRefuse`. `coopBegin` starts the link log, and the frame, snapshot,
  jump, end and refusal all feed it (see "The link log"). A link is
  `{ send(buf), onmessage, onclose(why), close() }`; a close before the join is applied goes to `onRefuse` with the link's reason
  (`"hostleft"` reads as `"relay"` there). After it: `"worker"` is
  `"stopped"`; on the friend's link (`link.viaRelay`) only `"hostleft"` is
  `"host"`, and every other close, the friend's own drop included, is
  `"lost"`; on any other link it is `"host"`. A world built after the
  boss's death opens the gate (`openGate`), and so does a `reset` whose
  `bossDead` is true: `coopReset` takes `G.bossDead` from the list, so a
  page whose `at` the host answered after the fight (it was told nothing of
  the kill) has the boss dead and its gate open. A wipe after the boss's
  death sends `bossDead` true again and the gate is left as it is. `coopPeer` takes pids 1 and 2
  only, never its own. A class that is not online plays as the first online
  one (`coopBaseCls`, and the host's `baseCls`, both asking `classOnline`
  in `06_game.js`: the class exists, is not `hidden`), on both
  sides, and the save is not changed. The Healer is online since stage 2
  (it no longer carries `offline`; `frontend/tests/t36.mjs` checks that it plays
  online); the room screen's line for a class that does not play online
  still serves the hidden ones. `unseen(e, p)` takes the player since
  stage 2 (the Healer's Stillness on the host, above). Host proxies now also carry `p.lastHit` (`hitEnemy` writes it for a
  co-op hit as for any, `player.md`); nothing reads it there, so it is
  harmless today, but stage 2's guardian would aim by it.
- **The client between worlds** (`07c`). `coopBuild(d)` builds the world a
  join or a `world` describes without leaving co-op (`enterHub(d.from,
  true)` or `enterCave(d.gate, seed, d.n === 2)`), returns false if its sum differs,
  makes this player the class co-op plays where the world put them, makes
  the puppets, opens the gate over a dead boss, and clears what belonged to
  the last world: `CC.seq` (the `at` is 1 again), `pend`, `ackR`, `evq`,
  `snap`, `fin`, `exE`, `gate`, `trip` and every mate's snapshots; it sets
  `CC.world`, `CC.epoch`, `CC.kind` and `CC.heard`, then sends `at`, and
  for a `world` (not a join) `cls` with this page's class (`CC.cls`): the
  host drops a `cls` from a player not there, so a card clicked under the
  fade, or on the room screen within a round trip of the host's travel,
  would otherwise change this page's class and not the proxy's. The host
  ignores a `cls` that changes nothing. A join needs none: its hello
  carried the class, and no card calls the host before `NET` is set. The
  other player (a mate) is not drawn where it stood in the last world: each
  mate is marked away and put where it arrives (full health, state
  `"free"`) until a snapshot of the new world moves it. **Where each
  arrives:** `coopSpot(world, pid, x, z, yaw, r)` in `06c`, from the
  world's arrival point and facing: pid 1 on the point, the friend (pid 2)
  `COOP.BESIDE` (1.2 m) to its right (`(-cos yaw, 0, sin yaw)`), moved out
  of the rock by `world.resolve`. The host's `build` (and `join`, from the
  world's start) and the page's `coopBuild` both place by it, so the host's
  proxy of a friend not yet heard stands where that friend's page put
  itself, and the two figures never stand inside each other; the camera is
  snapped after.
  `coopJoin` is `coopWorldOk`, then `coopBuild`, then `NET`. A `world` goes
  to `coopTravel(d)`: a run not yet live (a friend on the room screen) or
  reduced motion (`RM`) builds at once; otherwise it fades out as a solo gate
  does (`G.trans` with `swap`, `zones.md`) and builds at full black. The
  swap does nothing if `CC.link` is no longer the link it was made for (co-op
  ended or another run began under the fade), and a second `world` before
  the first was built replaces it. A build that fails mid-run is
  `coopEnd("cave")`. Before this page has entered (`!NET.live`, a friend on
  the room screen) a `world` that fails `coopWorldOk` or whose sum differs
  goes through `coopRefuse` with the same reason (`"bad"`, `"cave"`), as a
  bad join does: the room screen stays up, shows that line and is ready to
  try again. After a build a player on the death screen, the leaving
  question or the ledger is shown the play screen (the build's `resetRun`
  has put an `"abandon"` or `"ledger"` state back to `"play"`; t35 checks
  the ledger's at the swap, before any frame), so a trip
  the host starts while a friend's question is up closes it; a dead, paused or menu player is taken along all the same,
  alive (the world made a new player). A `world` with `won` a number says
  "OUT ALIVE" (big, 4 s) and "Time m:ss" (the host's clock, as the win
  screen writes it) on arrival. `coopLeads()` is true with no co-op run or
  as pid 1. `coopPortal(gid)` (`NET.onPortal`, a gate id): pid 1 asks `travel` once
  per world (`CC.trip`), the first trip with `coopBegin`'s `seed` and every
  later one with a random seed; pid 2 is told "Only the host can open a
  gate." once each time it steps in (`CC.portT`). `coopBase()` asks `travel`
  to `"hub"`.
- **The party rules.** Both arrive at the world's arrival point (the
  cave's start, or in front of the gate they came out of), the friend 1.2 m
  to the host's right; the host starts
  when it likes, the friend may join before or during a run and rejoining is
  joining. The friend cannot enter before the host has pressed Start (the
  join's `started`, or the `started` event; it stays set, so a friend who
  joins mid-run enters at once, and an away or paused host still counts).
  A death is the usual screen and respawn at that player's own
  rest point, and resets no enemies; while one is dead the enemies hunt the
  other. Both dead at once (away players not counted) is a wipe: the host
  makes the enemies again as a respawn does, once per wipe. While the
  Warden for two's seal stands an away player counts as its last state, so
  one dead and the other away (a stalled connection) is no wipe there,
  while one dead and the other's socket closed still is (the seal, above).
  Rest points are
  each player's own. Kill rewards go to the player whose event killed. The
  boss's death clears E for each in their own save, with no line about a
  new gate. Either player in the exit gate takes both back to the hall in
  front of the cave's portal (E's frame): there is no win screen in co-op, each sees "OUT ALIVE"
  and the run's time, and the room stays open. **Only the host's page leads**:
  it opens a hall gate (it alone is asked at E's portal, with the hall
  running on under the question as under pause; Enter asks the host to
  travel, Stay out throws that player out of the portal and asks the host
  nothing; `zones.md`; the next trip is a fresh cave from a new seed) and
  its pause and death screens' Return to base takes both to the hall,
  asking first while the boss is alive (`Both of you go back and the score
  is not recorded.`, or the solo line with nobody else in the room); the
  friend's screens do not show Return to base, and the friend stepping into
  a gate is told "Only the host can open a gate.", and is neither asked nor
  thrown out. The friend's ways out are
  Rise and Exit to main menu. Exit to main menu ends co-op for that page: the
  friend's leaves the host playing, the host's closes the room. A page that
  leaves gets its own hall back.
  Pause stops nothing. A player the host has not heard for `COOP.AWAY` (2 s)
  is away: not hunted, not counted for a wipe, drawn faded. A client that
  has had no snapshot for `COOP.WAIT` (1 s) shows "Waiting for the host",
  and after `COOP.GONE` (10 s) ends co-op: `"lost"` on the friend's link,
  `"host"` on any other. The friend leaving lets the host play on.
- **Both scores** (`06a`, `06c`, `06d`, `07c`, `08e`; the rules are in
  `score.md`). Each page scores its own player; the host computes no score
  and holds no combo (every function of `06a` that changes `G.run` does
  nothing there), and a friend who joins a run under way starts at zero.
  **A hit** is paid when the page shows it: `hitEnemy` calls `scoreHit`
  with the health its guess took, before the host has answered. A puppet's
  `slot` is the host's id (`coopAdopt` sets `e.slot = e.id`; `number()`
  makes that the spawn index), so an enemy pays a page once a run, as
  solo, wipes included. **A kill** is paid to the player the host's `kill`
  event names: `coopApply`'s kill branch calls `scoreKill(e)` whenever its
  pid is `CC.pid`, a death guessed here included (`kill` on a page pays no
  bonus, `NET` being set), and never for the other player's pid. The event
  arrives some steps after the hit, and the bonus is paid at `e.payK`, the
  tier this page's last hit on the enemy was paid at, so the killing
  blow's, not the tier in force when it arrives (`score.md`); once per
  slot, so the same kill told twice pays once. **A finish taken back:** `CC.exPre` and
  `CC.fin.gain` carry `score` (from `G.run.score`), and `coopTakeBack`
  takes it back with the same `back()` as health, focus, the tool charge
  and the kill. `CC.exPre` also keeps `paidHp`, what `G.run.paid` had for
  the enemy's slot before the finish (not `e.paid`, the flag that its
  rewards were given), and `coopTakeBack` puts it back (none
  before is no entry), so the enemy, alive on the host, pays a later hit
  again. They carry `dealt` too, given back the same way. The combo hit
  and the attack landed that the finish counted stay: a hit shown is
  counted. The run's `kills` counts a kill only where `scoreKill` is
  called for this pid, so a finish taken back never counted one. **Carried:** `scoreUpdate` copies the score and tier onto
  `G.player`, whose state carries them (the wire, above); the host's
  `recv` copies them from a state onto the proxy, which passes them on in
  the other player's snapshot record and nothing else; `coopMate` copies
  them onto the mate; `scoreUpdate` keeps `G.run.mate = { cls, score, tier
  }` from `NET.mates[0]` while there is one, and leaves it as it was when
  the other player leaves. **Shown:** `coopHud` shows `#ally` while there
  is a mate and `G.zone` is `"cave"`: `#allyV` the mate's score with
  separators (`numText`), `#allyM` `×` and its multiplier. It writes the
  line's visibility only when that changes (`ally.coopOn`) and the values
  only when they differ, as the rest of the HUD does (t33 fills the line by
  hand outside co-op and relies on it). **On the way out:** after a swap
  with `won` set and `G.lastRun` not null (this player scored in the run
  just left, or it had a mate; `resetRun` in the build left it), the page says, after "OUT
  ALIVE" and the time, `You 48,260 · Ally 18,240` (class `""`, 6 s), the
  second half only when `G.lastRun.mate` is set; a player who scored
  nothing beside a mate hears `You 0 · Ally 18,240`.
- **The Worker driver** (`COOP_HOST.worker(scope)`). It reads `WebSocket`,
  `setInterval` and `performance` from `scope` or the global, inside that
  function only. The page posts `{ start: { hub: true, relay, code } }` (the
  driver passes `hub` to `start`, and still takes `{ seed, gate }` in its
  place for a cave; a start with no `gate` is the cave), then its frames, then `{ stop: true }`. It ticks the host from
  `setInterval` at 60 a second with real elapsed time, never more than
  `COOP.TICK_MAX` (0.25 s) a call, so a stalled Worker drops time rather
  than send a backlog. Frames for pid 1 go to the page by `postMessage`
  (the buffer transferred); frames for pid 2 go to the relay with the pid
  byte in front, only while the relay says the friend is in, and a snapshot
  is dropped while the socket has more than `COOP.SOCK_FULL` bytes queued.
  Relay notices are handled there and never reach `recv`. It posts `{
relay: "open" | "error" | "closed" }`; a closed relay leaves the run going
  for the page alone. Only `stop` closes its socket and timer (a room
  outlives every run); the page then terminates it (`{ stopped: true }`, or
  after 0.5 s). The page's side is `coopWorkerLink()`: a Worker error at
  any time closes the link with `"worker"`, which before the join is the
  refusal "This browser cannot host a room." and after it ends the run
  with `coopEnd("stopped")`.
- **The friend's link** (`coopSocketLink(url)`, with `viaRelay` set) hides
  the relay's framing: game frames pass through; `[0, 2]` (the host left)
  closes the link and the socket with `"hostleft"`; `[0, 1]` is ignored; events sent before the socket opens wait for
  it; once open, a state frame is dropped rather than queued while
  `bufferedAmount` is over `COOP.SOCK_FULL`. A socket that opens and has
  no join within `COOP.GONE` (10 s of real time; `coopJoin` sets
  `link.joined`) is closed: a silent host, or a host whose own socket never
  arrived so the friend took seat 1. A close says `"noroom"` (4004),
  `"full"` (4001) or `"relay"` (anything else, that timeout included), and
  the room screen is left ready to try again. A close after the join is
  `"lost"` (see the client), but for `"hostleft"`.
- **The relay's framing** (`relay/README.md` is the contract). `POST /new`
  gives `{ code }`, six characters without O, 0, 1, I or L. `GET
/room/CODE` upgrades; the first socket in is the host. Friend to host the
  relay prepends the sender's pid byte; host to friend the host's first byte
  is the addressee and is stripped. Its own frames start with 0: the host
  hears `[0, 1, 2]` (joined) and `[0, 2, 2]` (left), the friend `[0, 2]`
  (the host left; the friend must then close its socket). Closes: 4004 no
  such room, 4001 full, 4009 a frame over 16,384 bytes, 4008 a frame
  that finds the socket's token bucket empty (600 frames, refilled at 120 a
  second, two numbers in the room's memory), 1003 a text frame. HTTP 403 for a request whose `Origin`
  is not in the relay's `ALLOWED_ORIGINS` (the Pages site, as deployed) and
  not `http://localhost` or `http://127.0.0.1` on any port; a request with no
  `Origin` header is let through. 429 past the per-address limit. Game frames never start with 0.
- **The room screen** (`08e`, screen `coop` in `SCREENS` and `MENUS`).
  `#btnCoop` ("Play online") on the main menu is always shown, and opens
  this screen at once (`playOnline`), with no class screen on the way;
  nothing reads `?coop=1` any more, and an address that carries it works
  the same. The screen's heading is "Play online", and `coopRoomRender`
  keeps its first line (`#coopSub`, from `coopSubText`): "One of you hosts
  a room and sends the other its code or invite link. You each choose a
  class in the room.", or, while the saved class is a hidden one, "The
  Enforcer cannot play online yet, so you play the Assassin unless you
  choose another in the room." with the two names. `#coopHost` posts to
  `/new`, starts the Worker in the hall and joins it (`CR.seed`, which
  `DF.coopSeed` sets, is handed to `coopBegin` as the first trip's seed,
  random when null); it shows the
  code (`#coopShow`, large and selectable), `#coopCopy` ("Copy code") and
  `#coopCopyLink` ("Copy invite link"), the two slots (`#coopSlots`, each
  `.slot` with `data-cls` once known, `.me` for this player) and
  `#coopEnter` ("Start", which enters the hall at once, alone if need be).
  **The class is chosen in the room, not before it.** `#coopCls` (a
  `.picker`, with its line `#coopClsLbl`) is shown only while this page is
  joined, so to the host once its Worker has answered and to the friend
  once the join has arrived, a friend who joins mid-run included.
  `renderPicker` fills it with the online classes only (`classOnline`) and marks
  `coopMyCls()`. A card's click is the one click handler for every `.card`
  (`setClass`, so the save and this page's player change), which then
  calls `coopClsPicked()`: in a co-op run `CC.cls` is set and the host is
  asked with `cls`. The other page's slot follows from the `cls` the host
  sends. The cards sit below Start and Back so those stay in reach on a
  short screen. **The class can also change mid-run**, from the pause
  screen's Change class, by the same click handler: during a co-op run
  (`NET.client`) `renderPicker` gives every picker the online classes only
  and marks `G.player.clsId`, so a hidden class or the Healer cannot be
  picked there.
  **The invite link** is this page's own address with `?room=CODE`
  (`coopInviteUrl`; the address without its query or hash, so the Pages
  site on the Pages site and localhost on localhost). `boot` calls
  `coopInvite(location.search)` after it has shown the main menu: a code
  of the right shape (`coopInviteCode`, tidied as a typed one is) opens
  this screen as Play online does, fills `#coopCode`, focuses `#coopJoin`
  and moves `data-padfirst` to it (`coopPadFirst`; `coopRoomOpen` puts it
  back on `#coopHost`). Nothing is sent until Join is pressed. A page
  `coopCheck` refuses says why on the main menu instead, and anything that
  is not a code is ignored. The address keeps `?room=`, so a reload (which
  some messages ask for) comes back to this screen with the code.
  `coopCopy(button, text, shown)` is every copy button's click:
  `navigator.clipboard`, else the older `execCommand("copy")` through a
  textarea (`coopCopyOld`), else the button reads "Could not copy" and the
  code on screen is selected; the button reads "Copied" for 1.5 s (the log's
  buttons are the same, see "The link log"). `#coopJoin` tidies `#coopCode` (upper case, no spaces or dashes) and
  opens the socket; `#coopEnter` reads "Waiting for the host to start",
  disabled, until the join has arrived and the host has started, then
  names where it leads: "Enter the hall" (`CC.kind` `"hub"`) or "Enter the
  dungeon" (the host is already in a cave, so the join or a `world` built
  it there). Entering is
  `coopEnter()` then `play()`, from the click. A second click while one is
  under way does nothing. `play()` refuses on an upright touch device; the
  run is live all the same, and a later click (once the device is turned)
  calls `play()` again. Back, Esc, the pad's back button or the touch Back
  gesture on this screen (all through `menuGoBack`) ends a room not yet in
  play (`coopLeaveRoom`), its Worker and the world the join built, live or
  not. While a hosted room is open and the relay link is up, the pause
  screen shows "Room code" and the code (`#pauseCode`, `#pauseCodeV`,
  selectable) and the same two copy buttons (`#pauseInvite`, which is laid
  out as a `.row` but is not one, so `#scr-pause .row` is still the menu;
  `#btnResume` carries `data-padfirst` so a pad still starts there); a
  friend's pause screen shows neither. Before any network use, in order (`coopCheck`): the page must
  be the Pages site, `localhost`, `127.0.0.1` or a `file:`; `COOP_RELAY`
  must be set; a `file:` page is told to run `npm run dev`; a code must be
  six characters of the alphabet. `#coopMsg` is one element, written only by
  `coopSay`, which moves it onto the screen it is written on (the room
  screen while it is up, else the main menu, above its row of buttons);
  opening the room screen clears it. The messages are in `COOP_SAY`, among them `lost` ("The connection
  to the room was lost. You can join again with the same code."), `cave`
  and `bad` ("The host sent something this page could not read. Both
  reload the page."). `COOP_RELAY` is the deployed relay's
  `wss://` address (empty, co-op says it cannot reach the relay); `POST /new` goes to
  the same address with `http` for `ws`. `DF.coopRelay`, `DF.coopLoc` (a
  stand-in for `location`) and `DF.coopSeed` are for tests, which also
  call `DF.coopInvite(search)` and `DF.coopInviteUrl(code)`.
- **Privacy.** Only game frames cross the link. No name, no chat, no
  analytics, no logging. The relay stores only whether a room exists.
- **The dev lag dial** (`frontend/src/dev/20_lagdial.js`, local builds only):
  `coopSolo` runs a co-op run alone over the fake link (`coopFakePair`)
  with a host stepped on the page, and the dev menu's "Co-op alone, with
  lag" button opens a panel with ping, jitter, loss and a scripted second
  player (`coopMateBot`, which answers its join and every `world` with
  `at`, counting its events from 1 again after a world, and is taken along
  to where the host put it; `snap` is the last snapshot it was sent). It is
  the tool for checking feel. `coopSolo({ hub: true })` starts the host in
  the hall, where `seed` is the first trip's; `pid: 2` puts the page in as
  the friend and the scripted player in first as the host's page (pid 1,
  idle unless `mate` says otherwise), and `out.mateAsk(name, ...args)` has
  it ask the host anything (`travel` included). `coopSolo({ two: true })`
  starts the host's cave as a dungeon for two, so the big cave (passed to
  `host.start`; nothing for the hall). `enter: false` leaves the page out
  of the run (no `coopEnter()`), as a page still on the room screen; a
  test lets it in with `DF.coopEnter()`. Without `save` the dev run
  (`DEV.run`) follows the run from world to world, so nothing it does is
  saved. The page's end of the fake link has `solo = true`, which the dev menu's Warden for two button reads (`dev-menu.md`). The fake link draws its jitter
  and loss from `cfg.rnd` (`Math.random` when unset); `coopSolo` takes
  `rnd` and otherwise makes a generator from the fixed `LAG_SEED` for each
  run, so a test sees the same jitter and loss every time, while the lag
  dial passes `Math.random`. The game's own random choices (which enemy
  attacks, and when) are not seeded, so a test step must not rest on when
  a hit lands or which frame a loss falls on.

## The link log

`frontend/src/07g_linklog.js` (core, after the host copy's files, so the host never
runs it) keeps what the connection did, so the owner can copy it out after a
session. It is plain functions of wall-clock milliseconds the caller passes
in; it reads no clock of its own but `Date.now()` at a reset, and nothing in
it throws. `DF.linkLog` maps `reset`, `snap`, `frame`, `jump`, `buf`,
`event`, `export`, `save` and `last` to `linkLogReset`, `linkLogSnap(ms,
echo, held)`, `linkLogFrame(ms, dtMs, holding, waiting)`, `linkLogJump(ms)`,
`linkLogBuf(n)`, `linkLogEvent(ms, kind, why)`, `linkLogExport`,
`linkLogSave` and `linkLogLast`. The client feeds it (below) and two
buttons copy it out (below).

- `linkLogReset(kind)` starts a log; `kind` is `"socket"`, `"worker"` or
  `"fake"`. `began` in the export is `Date.now()` then, or one more than the
  last reset's `began` when that is not past it, so that two resets in one
  millisecond still give two runs (the saved copy knows a run by `began`). The log's zero, from
  which every `t` counts (in seconds), is the `ms` of the first call after
  the reset, whichever function it is.
- `linkLogExport()` is `{ v: 1, build, kind, ua, began, windows, open,
  events }`: `build` is `COOP_BUILD`, `ua` is `navigator.userAgent`. An event
  is `{ t, kind, why }`; the last `LINKLOG.EVENTS` (200) are kept.
- A window is `{ t, snaps, rtt, gap, holds, holdMs, holdMax, jumps, frame,
  slow, waitMs, buf }`: `t` its start; `snaps` snapshots that arrived;
  `rtt` `[p50, p95]` of round-trip samples, `null` with none; `gap` `[p50,
  p95, p99, max]` of the time between one snapshot and the last (a hidden tab
  shows as one long gap, and the first snapshot has none); `holds` runs of
  frames drawn past the newest snapshot, `holdMs` the drawn time in them,
  `holdMax` the longest run; `jumps` the clock jumps; `frame` `[p50, p99]` of
  the frame times, `null` with no frame (a hidden tab draws none); `slow`
  frames over 25 ms; `waitMs` the time "Waiting for the host" showed; `buf`
  the largest `linkLogBuf(n)` seen. All times are whole ms. `open` is the
  window still being filled, blank (`t` 0) before the first call.
- Windows are `LINKLOG.WIN` (10 000 ms) long. One closes on the first call,
  of any kind, whose `ms` is that far or more past its start; that call
  goes into the next window, which starts at its `ms`, and `linkLogSave()`
  runs. `LINKLOG.KEEP` (360, an hour) closed windows are kept.
- A round-trip sample is `((ms - echo) & 0xffff) - held`, taken only when
  `held < 255` (255 is stale or none) and the result is from 0 to 10 000.
  The `& 0xffff` is the wrap of the u16 stamp in the snapshot's `echo`.
- Percentiles are nearest-rank on the window's sorted samples:
  `a[Math.min(n - 1, Math.ceil(p * n) - 1)]`.
- A hold counts in the window where it began, and each frame's `dtMs` adds
  to `holdMs` of the window that frame falls in, so a hold across a close
  splits its time between two windows and its `holdMax` is the whole run.
- **The saved copy** is the last `LINKLOG.RUNS` (3) runs, in
  `localStorage` under `dungeon-raze.linklog.v1` as a JSON array of exports,
  oldest first. `linkLogSave()` does nothing while the log has seen no
  snapshot (`LLG.lastSnap` `null`), so a refused join or a room left before
  its first snapshot (hosted and left from the room screen, say) pushes out
  no earlier run.
  Otherwise it replaces the array's entry with this run's `began`, or adds
  one and drops the oldest past three; a stored value that does not read as
  an array is started again. `linkLogLast()` returns the array, or `null`
  when it is empty or does not read. Both swallow every error. A save runs
  on the frame path at every window close, so it turns only its own run to
  JSON: `LLG_KEPT` holds the stored string as this page last read or wrote
  it and each run's JSON, and `linkLogKeep(began)` fills it, at a reset (a
  join, so no frame of the run pays for the read) and again in a save only
  when the store is not what the page left there (another tab's save, a
  cleared store, a write that failed). With three full runs stored (186 kB)
  a save took 0.2 ms in headless Chromium on the owner's Mac against 0.4 ms
  for reading and writing all three; no phone has been timed. A save at a
  window close holds a blank `open` (the call that closed it has not opened
  the next yet); the save at a run's end (`coopLogEnd`) holds the window
  still open, so a run that ends with the page open misses nothing. A tab
  closed in a run keeps the last window close's copy, up to 10 s short. Two
  tabs of one browser share the array, so both their runs land in it.
- **What the client feeds it** (`07c`). Its clock is `coopWall()`:
  `performance.now()`, or `CC.now * 1000` when a test steps the simulation
  by hand (`G.manual`), so a test's log does not depend on the machine.
  `coopBegin` resets the log with the link's kind (`link.viaRelay`
  `"socket"`, `link.solo` (the lag dial's) `"fake"`, else `"worker"`) and
  logs `"begin"`. `coopFrame` stamps each state it sends with
  `Math.floor(coopWall()) & 0xffff` and gives the log every frame after
  the join: its time is the difference of `coopWall()` from the last frame
  (`CC.wallAt`; `dt * 1000` on the first), not the frame loop's `dt`, which
  is clamped at 50 ms and would hide a hitch; holding is `NET.live` with
  the drawn time `CC.rt` past the newest snapshot's host time (`CC.snapT`,
  set by `coopSnap`, `-1` after `coopClear`); waiting is `coopHud`'s
  condition for `#coopWait`. `coopSnap` logs each snapshot with its `echo`
  and `held`, and `coopEnemies` a jump of the drawn time (not its first
  fix). `coopEnd(why)` logs `"end"` with `why` and `coopRefuse(why)`
  `"refuse"` (its `coopEnd("refused")` then logs nothing more), each
  followed by `linkLogSave()`, while the link is still there; with no link
  neither logs. The friend's socket link gives `linkLogBuf` the
  `bufferedAmount` each send finds once open. A `visibilitychange` listener
  (in `boot`, `09_main.js`) logs `"hidden"` or `"visible"` while `CC.link` is
  set.
- **Copying it out** (`08e`). `coopLogCopy(button, log)` is the click of
  both buttons: `coopCopy` with `JSON.stringify(log)`, no code on screen to
  select and `"Copy failed"` where the other buttons say "Could not copy"
  (`coopCopy`'s fourth parameter); `null` copies nothing. So the older
  `execCommand` copy is tried first, and the button reads "Copied" or "Copy
  failed" for 1.5 s. `#pauseLog` ("Copy connection log", in `#pauseLogRow`
  after `#pauseInvite` on the pause screen) copies `linkLogExport()` and
  `coopHud` shows its row in any co-op run (`NET.client` set, the lag dial's
  fake link too), for the friend as well as the host. `#roomLog` ("Copy last
  connection log", last on the room screen, after the class cards) copies
  `linkLogLast()`, the whole array of up to three runs, and `coopRoomOpen` shows it when that is not `null`, so it
  is there only while a saved run is in `localStorage`. A pad reaches both
  (`focusables` takes any visible button); on the pause screen `#btnResume`
  still carries `data-padfirst`.
- **The fake link reads a round trip about two frames short.** A frame on
  it is due `ping / 2` after the link's clock as of its last step, which is
  a frame behind both the page's send (in `coopFrame`, before the drive)
  and the host's snapshot (in `host.tick`, before `pair.step`), so a
  100 ms ping logs 67 ms. A real link has no such offset.
- **Every round trip reads up to one host step short.** The host's `held`
  counts whole steps from the step a state arrived in (`echoStep`, the step
  count as of its arrival, which falls between two steps), so it overstates
  how long the state sat there by 0 to 17 ms, about 8 on average, and the
  round trip comes out that much short. On the host's own page the true round
  trip (to its Worker and back) is a few ms, so nearly every sample comes out
  negative and is dropped, and the host's `rtt` reads `null` or a stray small
  number. The friend's log is the one that carries the round trip.
- Test: t44 (`DF.linkLog` called directly, no co-op run, with the saved
  copy: a run with no snapshot leaves the store as it was, the round trip of
  save and last with a bad store started again, a second run kept beside the
  first, a run saved again replaced and a fourth dropping the oldest; then
  five steps of a run over the fake link: a clean link's round trip, gaps
  and no holds; a lossy link's holds; an end saved, with a full store; a
  normal end leaving a readable copy whose last run ends with the `"end"`
  and holds the open window; hiding the page; then the buttons: the pause
  screen's in a run only, on screen and reachable by a pad, copying the
  JSON, saying "Copy failed" when the clipboard and `execCommand` refuse,
  and the room screen's with a saved log, copying the array, and without;
  shots `t44-pause-log` and `t44-room-log`). Its last step removes
  `dungeon-raze.linklog.v1`.

## Tests

- Co-op has its own tests. Run the Node ones after any change to `06c`,
  `06d` or anything the host copy runs; each prints `ok` or `FAIL` lines and
  ends `all passed`:
  - `node frontend/tests/coop-host.mjs`: the host copy in Node with scripted fake
    clients (the echo of a state's stamp and the held time in a snapshot,
    targets and the swap, proposals, parries, executions, kill
    credit, the boss chamber, wipes, joining mid-run; a room that starts in
    the hall, `travel` and its refusals, the epoch and `at` (an `at` for
    another epoch is not acknowledged), back to the hall, the gate back to
    the hall with the run's time and the room still open, a second trip,
    crossing requests in both orders, a join mid-swap, the friend's proxy
    beside the host's on every arrival, a `cls` across a swap, the dummy's
    execution; a dungeon for two: the count of players, the extras, the
    scaled health and posture and the Warden's phase change, two attackers
    per player, a turn given up when a target changes or a hit turns the
    holder, the boss's feed and where it does not happen, a wipe, the
    hall never tuned; the big cave: built exactly for two, a friend who
    joins a cave for one gets the small cave, it stays big through a wipe
    and a leave, a friend who joins it again under way, its extras, the
    enemy count over seeds 1 to 20 and 99, the build time and a minute's
    step cost, each printed; a player's score and tier reaching the other's
    snapshot, and after a hit and a kill a page proposed the host's own run
    still as it started and each proxy's score only what its page sent),
    and the Worker driver with a stand-in for the Worker's
    global (the 0.25 s cap, the pid byte, relay notices, a closed relay,
    stop, and a gate that does not stop it; a start in the hall, as the page
    posts it, and one with a seed and a gate in a cave).
    `fakeClient(host, pid, cls, { at = true })` in `frontend/tests/lib/coop.mjs`
    answers every join and world with `at` at once, as a page does; with
    `at` false the test sends it with `c.arrive()`. Its event numbers start
    again after each world, and `c.world` is the latest description. A test
    that joins a player some other way (`host.join`, a hello) must send that
    player's `at` itself, or the host ignores it.
  - `node frontend/tests/coop-healer.mjs`: the Healer on the host copy in Node: a
    guardian's cancel of a wind-up (state, plan, cooldown), of the act of
    the swing the page saw and not of another's, never of a boss; a ward
    hit leaving the proxy's health alone; the slam's knock (16, 1e9 as 20,
    `NaN`, below 0 and 0 as none); the kill event's ward field, 1 and 0; the
    Mend: `mended` naming both players at 5 m, only the healer at 7 m, beside
    a dead, an away or a not-yet-there partner, nothing from a proxy that is
    not a Healer or a healer that is dead, and two healers each reaching both;
    Stillness: a husk passing over a hidden healer for the fighter (and back
    once shown, past `COOP.STICK`), keeping a hidden healer it cannot see
    with the partner dead (searching, no swing, `canSee` false through the
    host's test exports `as` and `canSee`), a boss keeping a hidden one, a
    ward and a dot hit from a hidden healer not turning it and a mace hit
    turning it, and a touch sending one `found`, the latch and its end.
  - `node frontend/tests/coop-warden.mjs`: the Warden for two on the host copy in
    Node with two scripted players: its health, posture and marks, the
    solo definition untouched and a cave for one's Warden as today, a roar
    at each mark with its phase to both players, one roar for a hit across
    two marks, a phase that does not fall, the phase 4 roar's 2.2 s and
    `host.phase` (and its `null` when `hpFloor` keeps the phase). Its helpers (`duo`, `inChamber`, `stand`, `strike`,
    `strikeTo`, and for the grab `seizeOn`, `seized`, `untilFree`) are for
    the checks later parts of this fight add. It also
    checks that the slam for two carries the aftershock, the solo slam does
    not, and the key order is unchanged; and the grab: the seize last in
    the definition, none before phase 3 (300 draws of `host.chooseAtk`,
    exposed for tests), a report accepted (in the act, or 0.55 s into the
    recovery) and refused (9 m away, another swing, a sweep, 0.7 s into the
    recovery, a cave for one's Warden, one that already holds), 80 damage
    from the other player breaking it into a 2 s stagger, the held player's
    own hits not counting, a posture break as a break, the crush at 4 s, the
    hold let go with nothing sent when the held player dies, goes away, is
    free again, or is never seen held, 14 s before it seizes again, a
    second report of the same swing after its hold ended refused (from
    either player) while a new swing is taken, and a `parry` during a hold
    refused; and
    the seal: on big caves 1 to 40 a flood from the centre (0.25 m grid,
    `fieldAt` at least 0.4) never passes 12.5 m, a body of 0.45 has room
    10 m out on 72 headings and the door spot is clear, two hosts of seed 7
    lay the same ring and the same field at 500 points, phase 4 sends
    `seal` to both and closes the route out by 2.1 s (and a join is told),
    health held at 387.5 outside the chamber until phase 4, the Warden moved
    in from 13 m and from tunnel mouths 15.6 to 16.45 m out past the rock's
    reach (three points each on caves 7, 3, 11 and 99, found on a second
    copy of the cave with the ring laid), a sealed Warden with one player dead and the other away
    for 13 s unmoved, unhealed and unreset (then it comes for the one who
    comes back, across the chamber), an unsealed one still walking home and resetting, a wipe and its
    death lifting the seal (route out, gate), and a join, a rejoin and a
    page whose `at` came after the fall told it stands
    (`host.seal`, for tests: `{ table, ring, door, now }`).
  - `node frontend/tests/coop-wire.mjs`: the wire formats and the fake link, the
    phases 1 to 4 beside the other flags and `COOP_V` 8, the stamp, the echo and the held time, the score and the
    tier in a state and in a snapshot's player (4,000,000,000 and 15 beside
    sprint and away, 0 and 0 for a literal without them or with `NaN`, a
    score past a u32 held to its largest; 25 and 19 bytes, a snapshot header of 13), the veil and the
    guardian bits in both and `"mend"` last in `COOP_PS`, a
    `world` event's round trip and the size of the joins of big cave 99 and
    of the seed of 1 to 20 with the most enemies, built for two, against
    the relay's cap (the larger printed).
  - `node frontend/tests/coop-caves.mjs`: caves built from seeds 1 to 40, big caves
    for two from seeds 1 to 10 and the co-op hall in Node, Chromium,
    Firefox and WebKit compared by checksum (run it after any change to
    cave or hall generation).
  - `node frontend/tests/coop-relay.mjs`: the relay under `wrangler dev` on port 8787
    (started and always stopped by `frontend/tests/lib/relay.mjs`, metrics off, no
    login, no deploy).
  - Page tests: `frontend/tests/t27.mjs` (the client against a hand-stepped host over
    the fake link: puppets, hits, parries, executions (a lost pin's points
    and the enemy's paid health taken back with the rest, and a later hit
    on it paying again), the checksum, a
    world that differs mid-run, a join's epoch, the other player after a
    swap, puppets and the boss bar scaled for two in the big cave with the
    host's sum and a plain solo run after it, a world for two that says
    `n` 1 refused) and `frontend/tests/t28.mjs` (the other player and
    the party rules: the gate back to the hall, a hall gate asking the
    page that leads (the hall running on under the question, Stay out
    asking the host nothing, a pause over it), from the hall to the cave
    (the big cave, in pieces, with the host's sum) and back, a second trip, the friend taken along and turned away at a
    gate without being asked or thrown out, a paused player taken along, the feed's line, Return to base
    (answering the leaving question with Abandon), the leaving question
    (the host's line for both, the first line for its Exit, for the host
    alone in its room and for a friend's, none in the dev menu's run, a death under it keeping it, Keep fighting
    back to pause and then the death screen, or back to the death screen,
    and a trip of the party's closing a friend's, from pause and from the
    death screen), an
    exit mid-fade, the player's own hall after co-op, a plaque that takes no code, no new-gate line, reduced motion,
    an execution on the dummy that leaves it standing on both sides and
    keeps its rewards, a `reset` with the boss dead that opens its gate, a
    class picked while a world is on its way reaching the host after it,
    the friend arriving beside the host's arrival point, both scores on both
    pages (the ally line in a cave, hidden in the hall, this page's score in
    the other's snapshot), a kill paid to the player the host names (no
    bonus for the other's pid on a death guessed here, one for this page's
    at its killing blow's tier though the combo broke before the event
    came, once), the scores said on the way out, with and without a mate,
    and with a mate at a score of 0, a cleared run recorded with `coop`
    true for two and false for the host alone in its room, and a page that
    sat on the room screen while the Warden died recorded neither when it
    enters after nor when it never enters, but recorded when it entered
    before),
    both with `smoke`; `frontend/tests/t32.mjs` (the Warden for two on the page,
    `smoke`: the boss bar's three notches for two and none alone; look at
    `frontend/shots/t32-bar.png`, three notches at a quarter, half and three
    quarters of the bar; its `window.__w2` helpers start a run for two,
    stand this player in the chamber and wake the Warden, and force a slam
    on the host's Warden at phase n with this player 12 m from where it
    lands: `slamSetup`, `runSlam`). It also covers the aftershock: it hurts
    for 14 once between 1.2 and 1.7 s after the landing, a dodge through
    it takes nothing, a guard facing it blocks (posture gained, read at its peak, and chip), a
    phase 1 slam sends none, and a respawn and a new world clear it; look at
    `frontend/shots/t32-wave.png`, a red ring half way out between the Warden and
    this player, on the floor. The grab, with `seizeSetup` (the Warden at
    phase 3, still, 7 m from the centre facing it, this player 3.5 m in
    front, the mate beside) and `seize` (the host's Warden put in the
    seize's wind-up): a seize that lands holds this player (dragged before
    it, 6 a second, a dodge press doing nothing), a dodge through it is not
    held, the mate's 80 damage frees this player within 0.3 s, unbroken the
    crush lands at about 4 s for 40 and throws this player toward the
    centre, with the mate dead struggling frees the player, a refused seize
    (the host's swing number moved on, its `held` dropped by `tamper`) frees
    the player well inside the guess's life with no crush, both players in
    the arc with the mate's report first (80 ms of ping) frees this player
    within 0.5 s, hurt by a tick at most, able to attack, the host never
    holding it and no crush, and the free player (as pid 2) is told "Break
    its grip!", the line coming down and the mate drawn free when the hold
    ends with no event; look at
    `frontend/shots/t32-seize-wind.png` (both arms wide, lit red) and
    `frontend/shots/t32-held.png` (this player up against the Warden's chest, its
    right arm raised). The seal (`sealSetup`, `untilDown`, `walkOut`): 24
    capsules in warning at 0.5 s and the ring down by 2.3 s with rock
    under every capsule (the host's is down at 1.975 s and the page draws
    about 100 ms behind it), the page's field the host's; this player in the
    room before the chamber brought to the door spot (facing the centre,
    under a fade that clears in 0.4 s, and a hit still lands under it: no `G.trans`); one standing 12.5 m out pushed to
    10.5 m, not to the door; forward toward the tunnel for 5 s stays within
    11.2 m; a respawn at the door spot with the ring and 24 heaps back and
    no way out; a join while the host is in phase 4 (`before`) told `seal`
    and sealed in at the door spot before any step; a wipe and the Warden's
    death opening it (no rock, no heaps, the gate open); every frame from
    the centre and the door within cave 99's 81,835 triangles. Look at
    `frontend/shots/t32-warn.png` (dust and rings round the chamber) and
    `frontend/shots/t32-ring.png` (the ring of heaps closing the chamber, no gap),
    also as `frontend/shots/iphone-se-t32-ring.png` with `DEVICE=iphone-se`;
    `frontend/tests/t29.mjs` (the room screen up to the network: the button,
    the code's tidying and refusal, every message, the order of the checks,
    the class fallback, a Worker host on the page that starts in the hall,
    the friend's button naming the hall or the dungeon, a `world` refused
    before the friend enters, the class cards for the
    host and the friend, the `cls` request from the room and from the pause
    menu mid-run, the copy buttons with a
    stand-in clipboard, an invite address through `DF.coopInvite`, a world
    that arrives before the friend enters, Back, Exit to main menu
    from a hosted run and a second room after it, a room that never
    answers, a Start that `play()` refuses, a Worker that fails) with
    `title`, on
    the desktop page and on a phone:
    `FILE=1 DEVICE=oneplus-13 SCRIPT=$PWD/frontend/tests/t29.mjs node frontend/test.mjs title`, or on
    every phone with `FILE=1 node frontend/tests/touch-all.mjs frontend/tests/t29.mjs title` (the
    `title` is needed: the default mode is `smoke`; `FILE=1` opens the page from
    `file:`, which the test asserts, since the harness serves over http by default). Look
    at `frontend/shots/t29-room.png`, `frontend/shots/t29-room-class.png` (the cards and
    the copy buttons) and the two `frontend/shots/oneplus-13-t29-*.png`.
  - `node frontend/tests/coop-e2e.mjs`: end to end. It serves `frontend/dist/` on port 8123,
    starts the relay on 8787, and drives Chromium pages: host and join by
    code, each picks a class and the other page shows it, both enter the
    hall as what they picked, each with the other there, each changes class
    from the pause menu and the other page shows that, the friend sees the
    host walk in the hall, the host walks into E's gate and both pages are
    in one cave (same seed and sum, built for two: the big cave on both,
    188 enemies and scaled husks), an old version refused, the friend
    comes back by the invite link the host's pause screen copies (a real
    page load with `?room=`) and lands in the cave, picks a class mid-run
    and enters, a host page that stops drawing
    (marked away after 2 s while the dungeon runs on), a full room, the host
    leaving, a second room through E together, the gate bringing both
    pages to the hall with the host's pause screen still showing the code,
    a second trip into a cave of another seed (both leaving it by Exit to
    main menu, each answering the leaving question), and then on two fresh
    pages the friend exiting to the main menu (the host plays on), the host
    exiting (the friend is told) and a second room with no reload. The host
    page's address has no `?coop=1` and the friend's has it. Every HTTP request but
    to localhost is aborted (Playwright's routing does not see WebSockets;
    the only socket address the test gives the pages is the local relay). Afterwards `lsof -i :8787` and `lsof -i :8123` must
    show nothing.

## Known problems

- On the host, `ASK.hit`'s act cancel puts the enemy back in `"wind"` before
  `hitEnemy`. If `hitEnemy` refuses the hit (a hidden, safe or falling enemy,
  or a type hook that blocks it) the forced `"wind"` stands. E has no such
  hook, so it cannot happen there today; restore the state when the hit did
  not land before the sewer or any gate with such a hook opens to co-op.
- The numbers of a dungeon for two (`COOP_TWO`) are the owner's starting
  guesses and have not been played by hand. A friend who joins a cave built
  for one makes it easier: the count is taken only when the cave is built.
- A run for two is in the big cave, 36 rooms and about 178 enemies against
  16 rooms and about 47 alone. How long such a run takes, and whether that
  is too long, has not been tried by hand.

- Co-op is the cave (the only gate built for two, `COOP.GATES`), two players and the five online base classes (the
  Healer is solo only for now), and assumes
  desktop Chrome or Safari. It has not been played by hand or between two
  machines. The relay is deployed on the owner's Cloudflare account, free
  plan; a change to `relay/` reaches players only when the owner runs
  `npx wrangler deploy` again.
- The co-op host never simulates a player, so on the host nothing pushes an
  enemy off a player (each client keeps itself out of the puppets it
  draws). An enemy's last-seen memory can leak between the two players:
  `seeingMate` copies a pack-mate's sighting of the other player, and a
  target switch keeps the old target's last-seen spot.
- The sewer's grabs and the siren's song are not safe on a co-op host: their callers
  treat `hurtPlayer`'s `"remote"` as a hit that landed and would
  `grabPlayer` a proxy. Co-op is the cave only, where nothing grabs but the Warden
  for two, whose seize does not go through that path (a page judges it and
  the host times the hold). Fix this before hosting the sewer or any other gate for two.
- The Warden for two's grab is untested by hand: its numbers (`WARDEN2.seize`)
  are first guesses, and so is the throw toward the chamber's centre, which
  can carry the player through the Warden itself when it stands between
  them and the centre (bodies do not block the player). A seize the host refuses holds
  the player on their page until the page learns of it, and each tick of
  that hold hurts as a real one does (3 every 0.5 s): when the other
  player's report reached the host first, until that player's `held` is
  drawn, about a one-way trip and the drawn delay (0.15 s at 80 ms of ping
  in t32); for any other refusal (too late, too far, a swing the host is
  not in, a swing already held once), until the snapshot that acks the
  report is drawn, a round trip and the drawn delay, or the guess's 2 s if
  no ack comes.
- The Warden for two's seal is untested by hand (`WARDEN2.seal`). A page
  that lays it from a description (a join, a respawn, a `reset`) has the
  whole ring at once while the host's may still be falling for up to 2 s.
  The host's proxy of a page brought to the door stands outside the ring
  for a state frame or so; the Warden waits while its target is outside.
  While sealed, a player who stays away (a stalled tab, or a friend still on
  the room screen, that has not left the room) blocks a wipe until they
  come back or their socket closes: the other dies and gets up at the door
  as often as it takes, and the fight goes on.
- The attention rule's fallback to the nearest player (fewer than two
  candidates, or no score) counts any live player, so with one player in
  the chamber and one outside, it can turn on the one outside.
- What a page cannot know of the score's rules: puppets carry no `born`,
  `fromFall`, `safe` or `aloft`, so on a page brood rats and fall bloaters
  would pay, and the meter would drain while nothing can be hit. Co-op has
  only the cave, which has no `born` or `fromFall` enemies. When the sewer
  or another gate with them opens for two, the wire must carry those flags.
- A hit the host refuses (its guess runs out) keeps its points, since a hit
  is paid when it is shown.
- `G.run.mate` keeps a departed partner's last score, so the line on the
  way out still names them.
- The crocodile's chunk cap (`CROC.rockCap`) and its landing loop act on
  every entry of `G.chunks`, the seal's capsules included. No world has both
  today.
- With the Warden for two held at the 25% mark by `hpFloor` outside its
  chamber, nothing tells the players why its health has stopped falling.
- Co-op executions: the first player whose `pin` reaches the host gets the
  kill (the spec said the first to finish). A lost pin's rewards are taken
  back; if the other player's kill event is applied on the very step this
  player's finish runs, the rewards stay. A second execution finished within
  about 0.6 s of an unanswered first one is not checked (high ping only). A
  lost pin on the Warden still lands its 120 damage as an ordinary hit.
- The other player may hit an enemy someone is executing; whoever's hit
  kills it gets the kill.
- A hit sent just before a wipe and arriving just after it lands on the
  fresh enemy that reuses the id (events carry no reset number).
- The other player's hits are shown from a puppet's health dropping, so a
  guess of this player's that expires unanswered after 2 s can replay as the
  other player's flash.
- A reflected (parried) shot is not shown to the other player. The other
  player's shots are drawn when they arrive, about 100 ms ahead of their
  drawn body.
- A guessed-dead enemy that is still alive on the host but further than
  45 m away stays dead on that client.
- A co-op world in which one player sends more than 65,535 events stops
  acknowledging them: the seq travels in the JSON event and never wraps,
  but the ack in a snapshot is 16 bits, and the host refuses a seq above
  65,535. The count starts again with each world.
- The checksum that refuses a different cave covers the world mesh
  positions only.
- In co-op, a dead player's screen still says the enemies come back, which
  is not true of a single death; a dead
  player's marker floats above the body; a dead player sees no Warden slam
  ring.
- The relay's per-address limit is in memory, per isolate, best effort.
  Nothing caps spending on Cloudflare's paid plan: stay on the free plan,
  where the worst case is that co-op stops until 00:00 UTC. The pricing
  figures in `relay/README.md` were read once and should be checked against
  Cloudflare's pages. The hibernation path is not exercised by the test.
- A co-op host page in a hidden tab: the Worker keeps the dungeon running
  and the host's player is marked away after 2 s (the end-to-end test
  imitates this by stopping animation frames). Whether every browser keeps a
  Worker's timers running in a background tab is unverified.
- The relay closes a socket whose token bucket runs dry: a burst of 600
  frames passes, then 120 a second. The Worker and the friend's link drop
  snapshots and states while the browser's socket queue is backed up and
  never hand the host more than 0.25 s at once, so only frames already
  handed to the operating system before a stall of more than about 10 s
  could still arrive together past the burst.
- Dead enemies stay in every snapshot for the rest of the run (the spec
  said "dying"), about 1 kB a snapshot late in a run. Changing it touches
  how a guessed death is confirmed.
- The relay ends a room the moment the host's socket closes (the spec said
  a room is dropped ten minutes after its last socket closes), and the
  host's Worker does not reconnect, so any drop of the host's connection
  ends co-op for that run.
- Cheating is not guarded against (a non-goal): a client with the code can
  kill every enemy or take the party out once the boss is dead.
- A dead host's page that presses Return to base is on the play screen
  until the hall arrives, so the death screen shows again for about a round
  trip before the fade.
- A death in the co-op hall would end co-op on Rise (`respawn` with no
  checkpoint is `enterHub()`). Nothing in the hall hurts a base class.
- `travel` is asked once per world: a trip the host ignores (it never
  should, the page's `at` goes first) leaves the gate shut until the next
  world.
- Only Chromium has hosted a room. Whether Safari and Firefox send the
  page's origin from a Blob-URL Worker's WebSocket is unverified; if they
  send `null`, the relay refuses that host.
- Whether a friend's hard network drop (Wi-Fi off) leaves seat 2 taken, so
  a rejoin says "That room is full." until Cloudflare notices the dead
  socket, is unverified without a deploy.
- When the relay closes under a host who is playing, the run goes on alone
  and a line says no friend can join; a friend already in is told the host
  has left.
- An invite link opens the room screen but does not join: the friend
  presses Join. The link stays in the address, so a page reloaded or
  bookmarked after the room has closed opens on the room screen with a
  dead code ("No room has that code." on Join). The copy buttons were
  checked with a stand-in clipboard only, never against a real one, and
  there is no share sheet (`navigator.share`) on phones.
- The dev lag dial's panel swallows a mouse release over it in the
  no-pointer-lock fallback.
- `frontend/tests/t29.mjs` fails one step on the short phones pixel-9, pixel-5,
  fold-7-cover and moto-g4 (`FILE=1 node frontend/tests/touch-all.mjs frontend/tests/t29.mjs title`,
  4 of 12; the other eight pass): "the host chooses a class in the room, and
  the code and the invite link are copied", key `startInView`. That key
  checks that the bottom of Start and Back (`#coopEnter`) is inside the
  viewport and above the class cards, and it fails on the short landscape
  viewports of pixel-9, pixel-5, fold-7-cover and moto-g4 (293 to 360 px
  high). Seen on 239d320, before the co-op lobby, and unchanged by it. The
  cause is not investigated.
- A dead friend taken along by the host arrives on the play screen without
  pointer lock: the death screen released it and the swap is not a click,
  so on desktop the camera does not turn until the first click, which also
  swings.
- A page that arrives in a cave after the boss has died there (its tab was
  stalled through the fight) is told the boss is dead by the host's `reset`
  and gets the exit gate, but `bossFell` does not run on it, so that page's
  save does not record the clear of E.
- The `frontend/tests/coop-host.mjs` check "nothing on the host hurts or moves a
  proxy" fails now and then on its last assertion, the swing-number
  count (for example `an 8 vs 0+7`: the husk's swing number is one more
  than the swings the check counted). It failed 2 of 400 runs on 81a32fe
  (the commit this branch started from, on an idle machine) and 1 of 13 runs
  during the final review of the big cave, so the rate is not known, and it
  is older than the co-op lobby. The cause is not investigated; a failure of that one check alone
  is run again before it is believed.
