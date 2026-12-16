# Status, history and backlog

## Where the project stands

- A playable combat spike, built in one conversation, tuned by automated tests
  and screenshots only. No human had reported on feel when this was written.
- The owner wants a hack-and-slash with Soulslike and God of War style combat,
  set mostly in cave systems so that little art is needed. The inspirations are
  Solo Leveling, Jujutsu Kaisen, Attack on Titan and Ghostwire Tokyo.
- Names, characters and signature moves from those series are deliberately not
  used. The classes are the generic hunter archetypes with original kits.
- An earlier idea, a shadow-necromancer class that raises killed enemies, was
  dropped by the owner. Do not reintroduce it unless asked.
- The intended next stage is to widen the game with several agents working in
  parallel, once the owner says the combat feels right.
- Touch controls for phones and tablets were added on branch
  `feat/touch-controls`, tested under Chromium device emulation only. No
  phone has been played on yet.
- The game starts in a base of operations: a built hall with six portals,
  one for each rank, E to S, and a training dummy. Stepping into a portal asks
  which gate of the rank to enter, or a random one (`GATES`, 24 gates, three
  built). E's portal leads to the cave and the sewer, D's to the Grove. A
  higher rank's portal opens once any gate of the rank below has had its boss killed and while the
  rank has a built gate: D opens with Glowcap Grove, which is live, and C to
  S stay sealed until a gate of theirs is built. Ranks
  carry no difficulty or rewards yet; the owner wants enemy difficulty and
  kill rewards to scale by rank, with S the hardest.
- Controller support was added on branch `feat/controller-support`, tested
  with a faked Gamepad API only. No real pad has been played yet.
- Branch `feat/plaques-enforcer` added three plaques on the hall's left wall,
  an Inspect close-up, input codes that unlock hidden classes, and the first
  hidden class, the Enforcer.
- Branch `feat/sapper` added the second hidden class, the Sapper: a
  sledgehammer, landmines joined by tripwires, and a cave-in that crushes a
  pack and walls off a tunnel for a while.
- Branch `feat/riftwalker` added the third and last plaque class, the
  Riftwalker: paired rift ends that the player, regular enemies and shots
  pass through, and a Drop that sends a pack through the floor and out of
  the roof. No plaque is sealed now.
- Branch `feat/sewer` is the first of three projects for the D gate: the
  sewer zone, its water, and D opening once E's boss is dead. Branch
  `feat/d-enemies` is project 2, built in two batches. Batch 1 added the
  per-type hooks and the rat, the drowned and the brood mother, which fill
  the brood rooms and the tunnels. Batch 2 (`feat/d-enemies-water`) added
  the siren, eel, bloater and drain grabber, the rules for enemies bound to
  water or a wall, a held player state, and their placement: sirens or eels
  in pool rooms, bloaters in pools and gutters, grabbers at grates. Project
  3 is the crocodile boss, built in two parts. Part one (`feat/crocodile`)
  gave Old Sluicejaw its body, numbers and place in the cavern's centre
  pool, in place of the Warden, and its fight cycle: it waits under until
  the player enters the cavern, swims under, surfaces with a warning and
  fights on land, where its death roll drags the player into the water. At
  75%, 50% and 25% of its health no hit takes it past the mark, and
  reaching one breaks off what it is doing. Part two (`feat/crocodile-2`)
  added the rest: at a mark it leaps into the cavern's wall tunnels and
  throws spiked plates from one mouth after another, then drops back into
  the water. Shots hurt it there up to a cap per phase, and a parried plate
  knocks it down onto the ring, staggered. Below half health chunks of the
  cavern's ceiling fall on the dry ring and stay as rubble. Bloaters wash
  down the falls during the fight, and its shadow shows under the light
  shafts while it is under. With the crocodile finished, D is in
  `LIVE_GRADES`: its portal opens in the hall once E's boss is dead, on the
  published page too. A D run has no E type in it. The design is in
  `docs/superpowers/specs/2026-11-19-d-enemies-design.md` for the enemies,
  `docs/superpowers/specs/2026-11-18-sewer-d-gate-design.md` for the sewer
  and `docs/superpowers/specs/2026-11-19-crocodile-boss-design.md` for the
  crocodile.
  It has been checked by tests and screenshots only, never played by hand.
- Branch `feat/coop-cave` added two-player co-op through grade E's cave, the
  first slice of co-op: the host's dungeon runs in a Web Worker in the
  host's page, the friend joins through a small relay (`relay/`) with a
  six-character code, and each page owns its own player. **Play online** on
  the main menu leads to it, for every visitor. The owner
  deployed the relay on 2026-11-25 and `COOP_RELAY` holds its address. It
  has been checked by tests (Node, the page, and two Chromium pages through
  a local relay) and once by two headless Chromium pages on one machine
  through the deployed relay, never by hand or between two machines. More players, the
  hall as a lobby, D, the hidden classes and party rules beyond the minimum
  are later projects (see the spec's Non-goals).
- Branch `feat/main-menu` made the first page a main menu: Play solo, Play
  online, How to play and Controls, with no class picker on it. The class
  is chosen after a Play button, and the pause, death and win screens can
  exit to the main menu. `?coop=1` is no longer read. The design is
  `docs/superpowers/specs/2026-11-25-main-menu-design.md`. Checked by tests
  and screenshots only.
- Branch `feat/coop-invite-link` added sharing a room by link and moved the
  online class choice into the room. A host copies the code or an invite
  link (the page's address with `?room=CODE`) from the room screen or the
  pause screen; the link opens the room screen with the code filled in.
  Play online goes straight to the room screen, each player picks a class
  there once in the room, and a class changed in the room or from the
  pause menu mid-run shows on the other page. No spec was written: the
  detail is in `coop.md`. Checked by tests and screenshots only.
- Branch `feat/coop-lobby` made the hall the co-op lobby. A room the page
  hosts starts in the hall, both players are in it, and the host (pid 1)
  steps into gate E to take both into the cave; they come back to the hall
  together, in front of that gate, when the cave is left. In co-op only E is
  open: D and C to S are sealed whatever the save says. A cave entered by
  two is harder: 1.3 times the health and posture for every enemy, 2.5 and
  1.5 times for the boss, one extra enemy in each room pack (two in the deep
  one), two attack turns against each player instead of two in all, and a
  death in the boss chamber heals the boss a quarter of its health. The
  numbers are `COOP_TWO` in `06c`, and they are guesses until two people
  have played it. The design is
  `docs/superpowers/specs/2026-11-25-coop-lobby-design.md`; the detail is in
  `coop.md`. Checked by tests (Node, the page, and two Chromium pages
  through a local relay) and screenshots only, never by hand or between two
  machines.
- Branch `feat/coop-big-cave` made the cave that a co-op room enters a much
  bigger one. A cave entered by two is 36 rooms on a 6 by 6 grid (16 in the usual
  cave), made by `genWorld` with `big`, and it is drawn in pieces cut and
  chosen by the same code the sewer uses. The dev menu has a button to walk
  it alone. The design is
  `docs/superpowers/specs/2026-11-26-coop-big-cave-design.md`; the detail is
  in `world.md` and `coop.md`. What was measured, on this machine:
  - The cave is 165 to 218 pieces over seeds 1 to 200 and 179,663 to
    210,583 triangles whole (the same seeds).
  - The worst view lists 57,980 triangles and the average is 28,275, over
    22,384 views on six seeds. The worst real frame along the route on three
    seeds draws 28,073. The limit is 81,835, the whole of small cave 99.
  - Building it takes 679 to 708 ms in the page (headless Chromium). The host
    copy skips working out what each piece sees and takes about 60 to 120 ms in
    Node.
  - Enemies for two on seeds 1 to 20 and 99: 155 to 199, mean 178, and 188 for
    seed 99 (155 to 216 over seeds 1 to 300; seed 103 has 216). The design
    first expected 150 to 190; seeds 5 (193), 8 (191) and 18
    (199) run above it. Nothing was tuned.
  - The largest join message is 6,233 bytes against the relay's 16,384. A host
    step in the big cave costs 0.35 ms on average.
  - Every route is 10 to 12 rooms with four rest points.
  - Not checked by hand: nobody has played it with two players at all, the
    length of a run for two is unknown, and the build time on a real phone is
    unmeasured. `COOP_TWO` is unchanged.
- Branch `feat/coop-warden-two` made the Warden of a cave for two a harder
  fight. The design is `docs/superpowers/specs/2026-11-26-coop-warden-for-two-design.md`;
  the detail is in `coop.md` (the Warden for two), `enemies.md`, `rendering.md`
  and `dev-menu.md`. A Warden of a cave for one, and the solo one, are
  untouched. For two it has:
  - 1,550 health (`WARDEN2.hp`, 2.5 times the solo 620) and 210 posture,
    and four phases, at 75%, 50% and 25% of its health, each with a roar
    (phase 4's lasts 2.2 s) and a line; the boss bar draws a notch at each
    mark. The heal of a quarter of its health on a death in its chamber is
    unchanged. To tune the Warden's health for two, edit `WARDEN2.hp`;
    `COOP_TWO.bossHp` (also 2.5) scales any other boss of a world for two
    and does not reach the Warden.
  - Phase 1: it turns on whoever has hurt it most lately (a damage score per
    player that halves every 4 s), not on the nearest.
  - Phase 2: today's second phase, and an aftershock ring after every slam.
  - Phase 3: a grab that the other player breaks. The held player can
    struggle free only when no mate can help (dead, away or outside the
    chamber).
  - Phase 4: a ring of 24 heaps of rock closes the chamber, so nobody can
    leave it, a player who dies gets up at the door inside the ring, and the
    chamber goes dark. The seal lifts when the Warden dies or the party is
    wiped.
  - The dev menu's "Warden for two" row is how to see it alone: Fight, then
    Phase 2, 3 or 4.
  - Every number of `WARDEN2` (`frontend/src/06b_ebeh.js`), all first guesses:
    - `hp` 2.5, `marks` 0.75, 0.5 and 0.25, `roar` `{ 4: 2.2 }`.
    - `heed` (attention): `half` 4 s, `lead` 1.3, `every` 3 s.
    - `wave` (the aftershock): `from` phase 2, `wait` 0.35 s, `speed` 11 m/s,
      `reach` 24 m, `band` 1.2 m, `dmg` 14.
    - `seize` (the grab): `from` phase 3, `trig` 5 m, `wind` 0.9 s, `act`
      0.25 s, `rec` 0.9 s, `reach` 4.6 m, `arc` 1.2, `again` 14 s, `hold`
      4 s, `dps` 6, `breakAt` 80 damage from the other player, `stag` 2 s,
      `crush` 40, `toss` 6 m, `slack` 2 m, `late` 0.6 s, `front` 1.6 m,
      `pull` 8 m/s, `unseen` 0.5 s (the host lets go of a player it has
      never seen held), and the line "Break its grip!". The seize's real
      wind-up is about 0.77 s: from phase 2 on the tempo of 0.85 applies.
    - `seal`: `n` 24 capsules, `ring` 12.5 m, `rock` 1.4 m, `warn` 1.4 s,
      `sweep` 0.6 s, `door` 2 m, `fade` 0.4 s.
    - `dark`: `floor` 0.12 (the crystals), `amb` 0.12 (the cave's ambient
      light), `lamp` 0.25 (the player's lamp), `over` 2 s.
  - What was measured, on this machine, on the final build:
    - The largest join in a sealed fight is 6,252 bytes (big cave 18, 199
      enemies; big cave 99 with 188 enemies is 5,931) against the relay's
      16,384. The last branch's record has 6,233 for the same seed.
      Over seeds 1 to 20 and 99 the largest frame of any other kind
      in 20 s of the sealed fight (snapshots and events, two players in the
      chamber) is 272 bytes.
    - The mean cost of a host step in phase 4, the seal down and two
      players standing in the chamber: 0.31 ms (0.26 to 0.36 ms over seeds 1,
      5, 18 and 99, 30 s each; the worst single step 1.7 ms). The same
      players in phase 1 cost 0.31 ms (0.26 to 0.33), so the fight adds
      nothing measurable. The big cave's mean was 0.35 ms before.
    - The worst sealed frame draws 21,463 triangles (cave 5, 8 m from the
      centre), over 240 frames from the centre, the door and 12 spots 4,
      8 and 11 m out, four ways each, on seeds 1, 5, 7, 13, 18 and 99. The
      limit is 81,835, the whole of small cave 99. `frontend/tests/t32.mjs`'s own
      frames, on cave 99, peak at 11,598.
    - The dark: the spec said the crystals dim to 12%. Measured, that moved
      the frame by 2 to 4%, so the cave's ambient light and the player's lamp
      are dimmed too (`dark.amb`, `dark.lamp`); the sealed frame is then 57%
      of the one before the seal and the Warden's wind-up keeps its
      brightest tenth at 70% or more (`rendering.md`).
  - Not checked by hand, and what the owner should know:
    - Nobody has played this with two people. Every number above is a first
      guess. The feel of all four phases, the fight's length and whether the
      grab works at high ping are unknown.
    - Whether the dark is too dark, or hides wind-ups in play, is the
      owner's to judge. Screenshots show the Warden's raised arms and its red
      glow reading at 8 to 9 m, and the player's own dark body reading
      mostly by its rim and the lamp.
    - Breaking the Warden's hold staggers it, and a stagger fills its
      posture, so a pair that frees each other opens an execution on it about
      every 14 s (the seize's `again`). This is a balance effect nobody has
      judged.
    - The crush's throw carries the held player toward the chamber's centre
      and can carry them through the Warden (`coop.md`, known problems).
    - While the seal stands, a wipe counts a player who has gone quiet (a
      stalled tab, or a friend who has joined but is still on the room
      screen) by its last state. The host never drops a silent player by
      itself, so this lasts until that player comes back or their socket
      closes, and meanwhile the other keeps getting up at the door with the
      Warden healing each time. A closed socket is a `leave`, and a player
      who has left is not counted, so one player dead and the other's
      socket closed is still a wipe.
    - On the iPhone SE the boss bar sits over the Warden's head and raised
      arms at fighting distance (`frontend/shots/iphone-se-t32-dark.png`). That is older
      than the dark but matters more in it.
    - When the seal lands, any enemy inside the chamber's reach but not
      inside the ring is moved in, the Warden included.
  - The sweep of the whole test table before the whole-branch review: 39
    scripts, 43 runs with the device variants. Only `touch-all` t14 and t29 `title` on
    four short phones failed, both known (backlog 11).
- Branch `feat/gate-confirm` made an open gate in the hall ask before the
  trip, so a player who walked in by accident can back out. The design is
  `docs/superpowers/specs/2026-11-27-gate-confirm-design.md`; the detail is
  in `zones.md` (A gate asks first, The gate's question) and `coop.md`.
  - "Enter gate E?" with Enter and Stay out, on a screen in the middle of
    the view. Stay out throws the player out of the arch with a free
    dodge, the camera left alone. The exit gate over a dead boss asks
    nothing.
  - In co-op only the host's page is asked. The friend is told "Only the
    host can open a gate." as before.
  - Not checked by hand: nobody has seen the throw, used the screen with a
    real mouse lock, a real pad or a real phone, or tried it in Firefox or
    Safari. Whether the mouse comes back where play took it (which the
    screen's place in the middle answers) was reasoned from the browser's
    rules, not seen.
  - Left from the review, all small: a phone turned upright under the
    question can be put into play under the rotate screen by Back or a
    pad's B; on Android in fullscreen the first Back likely only leaves
    fullscreen; a player who binds dodge or attack to Enter answers with
    it; no test ends co-op or dies under the question.
- Branch `feat/score-combo` is stage 1 of
  `docs/superpowers/specs/2026-11-28-score-combo-library-design.md`: a score
  and a combo with a multiplier, for a player in a cave, solo and in co-op. The
  rules and the HUD are in `score.md`; the phone row is in `touch.md` and the
  wire in `coop.md` (Both scores). Built in four tasks:
  - The rules (`frontend/src/06a_score.js`): a hit pays the health it takes, a kill
    pays a bonus once per spawn slot, a combo counts one hit per attack, its
    tier doubles the pay and a meter that drains in a fight takes it down a
    tier when empty. A hit on the player breaks it. Hooks in `hitEnemy`,
    `kill`, `hurtPlayer`, `setClass`, the execution and `update`.
  - The desktop HUD block under the vitals: score, multiplier, hit count, the
    next tier and the meter, with a tier-up, a step-down and a break animation,
    reduced motion, and the score and best tier on the win screen.
  - The phone: one compact row in the layout's score box, beside the vitals on
    the nine smallest sizes.
  - Co-op: each page scores its own player. The score and tier ride the state
    frame (`COOP_V` 5), the other player's shows as the ally line, a kill pays
    the player the host names, a finish taken back gives its points and paid
    health back, and the score for both is said on the way out.
  - Every number is a guess. All of `SCORE` (`pts` 10, `kill` 0.5, `boss` 1,
    `drain` 5 s, `near` 30 m) and the tier lengths (`N * (2 ** k - 1)` hits,
    `N` being the class's light chain). Nobody has played a run to see
    whether a tier comes too soon or too late, whether five seconds of meter
    is the right grace, or whether the numbers read well beside each other.
  - Not seen by hand: the tier-up, step-down and break animations (shots
    only, with the animation held at one time), the phone row on a real
    phone, and two real pages showing each other's scores through the relay
    (checked by tests with fake links and two local pages). The phone row's
    giving way rests on flex-grow ratios (10^9, 10^6, 1,000, 1) checked only
    in Chromium; Safari has not been tried.
  - After the whole-branch review: real attacks (keys and `DF.sim`) drive
    t33; `best` and `long` are raised by `scoreHit`, so a break in the same
    step cannot lose them; a kill pays at the tier of the player's last hit
    on the enemy (`e.payK`), in co-op too; a kill by damage over time pays no
    bonus; the class already in play keeps the combo; a co-op run with a
    mate leaves `G.lastRun` at a score of 0; the last 8 attack keys are
    remembered; and a break's end hides the phone row at once.
  - Known problems, from `score.md`, `coop.md` and `touch.md`:
    - On a page a puppet carries no `born`, `fromFall`, `safe` or `aloft`, so
      in co-op brood rats and fall bloaters would pay and the meter would drain
      while nothing can be hit. Cave E, the only co-op cave, has neither kind;
      the wire must carry the flags before gate D opens for two.
    - Shooting from where no enemy can reach still feeds a combo: the meter
      holds while an aware enemy is near, and nothing asks if it can reach.
    - Two attacks with no attack number (a blast and a mine, say) that land in
      the same step count as one combo hit, and one such attack whose hits
      land over several steps (a Drop on several enemies) counts once per
      step.
    - In co-op the meter drains while an enemy is aware of either player, and
      `G.run.mate` keeps a departed partner's last score for the way out.
    - The tier up's punch (the multiplier at 2.2 times) is larger than the
      phone's 22 px row for a moment and reaches past it. On desktop it
      reaches the hit count beside it for a moment.
    - A hit the host refuses keeps its points, since a hit is paid when it is
      shown.
    - On the nine smallest phone sizes the ally's score may not show at big
      numbers.
  - Stages 2 and 3 follow in the same spec: run records, the ledger and the
    leaving question (`feat/run-records`, recorded next), then the library
    (`docs/superpowers/plans/2026-11-28-library.md`). The plan for this stage
    is `docs/superpowers/plans/2026-11-28-score-combo.md`.
- Branch `feat/run-records` is stage 2 of the same spec: run records, the
  ledger and the leaving question. The plan is
  `docs/superpowers/plans/2026-11-28-run-records-ledger.md`; the detail is in
  `score.md` (the state, Run records, the ledger), `zones.md` (the leaving
  question) and `coop.md`. Built in four tasks:
  - A run counts what its record needs (`G.run`, `06a`): kills by type,
    attacks landed, damage dealt and taken, parries, perfect dodges, deaths,
    and the boss fight's time, damage taken, deaths and best multiplier,
    timed while the player is in the chamber with the boss alive. The
    training dummy changes none of it.
  - A cleared run is saved when the player leaves the dungeon by any way out
    (`frontend/src/06e_records.js`, storage key `dungeon-raze.runs.v1`): Return to
    base, Exit to main menu, entering another cave, the exit gate and, in
    co-op, the trip back and the room ending. The store keeps the newest 50
    runs and the best of each gate, class and mode. A run left before its
    boss is dead records nothing, nor does one under the dev menu's
    switches or on the host. A page that was not in the dungeon when its
    boss died gets no record, and the host alone in its room records a solo
    run.
  - The ledger screen (`frontend/src/08f_ledger.js`, state `"ledger"`): the list of
    runs, newest first, one run's breakdown and a comparison with a pinned
    run, with a controller and touch handled and one column at a time on a
    narrow screen. Every stored string reaches the page as text. **Nothing in
    the game opens it yet**: only tests do, until the library (stage 3)
    gives it a door (since then the library's lectern does; see the library
    branch below).
  - Leaving a run whose boss is alive asks "Abandon the run?" first (state
    `"abandon"`, `#scr-abandon`), with Abandon and Keep fighting. It is asked
    by Return to base and Exit to main menu on the pause and death screens,
    and not otherwise. Abandon records nothing, as before.
  - Covered by `t34` (desktop and `DEVICE=iphone-se`), which holds the
    counters, the record and its store, the ledger and the question, and by
    `t28` for co-op (a cleared run for two recorded, and the question for
    two). `t8` and `t30` answer the question with Abandon where they leave a
    run.
  - Not seen by hand: the ledger with a real controller and on a real phone,
    the question's place under a real mouse (where the pointer comes back to
    after the lock is released was reasoned from the browser's rules, as for
    the gate's question), and any of it in Firefox or Safari. Every number of
    the score, which the record keeps, is still a guess. Since nothing opens
    the ledger in play, nobody can look at a real record in it until
    the library is built.
  - **For the owner's verdict:** in the ledger a multiplier's difference
    from the pinned run is written `▲ vs ×4` (the arrow and the pinned run's
    multiplier, since the difference of two multipliers is no multiplier),
    which departs from the approved mockup in two cells (Highest multiplier
    and Best multiplier held). And a run's length in the run's header is
    written `Time 11:42`, as the win screen writes it, so it is not read as
    a time of day beside the date.
  - The sweep before the whole-branch review, one script after another:
    t6, t8 (desktop), t9, t10 to t13, t14, t15 and t19 (`touch-all`, 12
    devices), t16, t17 (`oneplus-13`), t20 to t25, t26, t26-build, t27,
    t28, t29 (desktop and `oneplus-13`), t30 (desktop), t32, t33, t34
    (desktop and `iphone-se`), and coop-wire, coop-host, coop-warden,
    coop-caves and coop-e2e. Not run then: t1 to t5, t7, t18, t31,
    t30-nogl, coop-relay, and t8 and t30 as a phone. Only t14's "controls
    screen shows touch settings" and "the rotate screen takes a tap" failed
    for good, on all 12 devices, which is the known failure. t25 ("rubble
    never traps it") and coop-e2e failed once each and passed on a rerun
    alone (backlog 12).
  - Over the finished branch, after the review's fix wave, one after
    another: t34 (desktop and `iphone-se`), t33, t6, t28, t27, t26,
    t26-build, t8 (desktop), t30 (desktop and `iphone-se`), coop-host,
    coop-wire, coop-e2e (ports 8787 and 8123 free after it), t5, t18 and
    t31, all passing on the first run. Not run over the finished branch: t1
    to t4, t7, t9 to t17, t19 to t25, t29, t32, t30-nogl, coop-warden,
    coop-caves, coop-relay, t8 as a phone and the `touch-all` runs.
- Branch `feat/library` is stage 3 of the same spec and the last: a library
  off the hall that gives the ledger its way in. The plan is
  `docs/superpowers/plans/2026-11-28-library.md`; the detail is in
  `zones.md` (the library, its books, the lectern, the labels, known
  problems) and `rendering.md` (the lights), with `touch.md` and
  `controller.md` for the prompt. Built in four tasks:
  - The room: a door in the hall's south wall behind the arrival point, a
    10 m corridor (about two seconds at the slowest walk, the Tanker's), and
    a room of 16 by 12 m with six sets of shelves lettered E D C B A S, a
    lectern, a rug, a table with a bench and three more braziers. The label
    `Library` shows over the door and a letter over each set (grey when its
    gate is sealed). The hall's ceiling now varies: 7 m in the hall, 4 m in
    the corridor and 4.6 m in the room, and the camera keeps under every
    ceiling. The hall's grid grew (`minZ` -42, `H` 62), so the solo and the
    co-op hall are the same mesh and the library is part of both. `hub`'s
    lights are now ranked by how far their reach falls short of the point
    ahead of the player, not by distance.
  - The books: a book on a gate's shelves for every recorded run of that
    gate, eye level first, left to right as the reader reads, in a deep
    binding of the class's hue (`bookBinding`). They are rebuilt on every
    entry to the hall (the run just cleared has its book on arrival) and are
    not part of the hall's mesh: only the upload carries them, so `genHub`'s
    arrays and the co-op checksum do not see them.
  - The lectern: within 2.6 m and facing it, the prompt `Read the ledger`,
    and Interact (a pad's button, `TAP` under touch) opens the ledger. A
    plaque in reach takes the press first. The ledger gained a guard against
    a press on its way in and an empty state centred on the screen with Back
    beneath it. Solo the game stands still under it; in co-op the world runs
    on and the party's trip closes it.
  - Covered by the new `t35` (the room, the field, the corridor walk, the
    labels, the camera under the lintels, the lights, the books, the
    lectern and the ledger for two), by new views in `t9` (`hub_library_door`,
    `hub_corridor`, `hub_library`, `hub_lectern`), and by `t34` for the
    ledger's guard and empty state.
  - Over the finished branch, one script after another, after one
    `node frontend/build.mjs`: t35 (desktop, `iphone-se`, and `touch-all` on 12
    devices), t8 (desktop), t9 (desktop and `iphone-se`), t22, t30 (desktop
    and `iphone-se`), t5, t12, t20, t31, t11, t6, t18, t19 (`touch-all`), t21,
    t33, t34 (desktop and `iphone-se`), t10, t23, t24, t25, t16, t17
    (`oneplus-13`), t13 (once, in `title` mode on the desktop page), t14
    and t15 (`touch-all`), t26, t26-build, t27,
    t28, t29 (desktop and `oneplus-13`), t32 (desktop and `iphone-se`),
    coop-wire, coop-host, coop-warden, coop-caves and coop-e2e (ports 8787
    and 8123 free after it). All passed on the first run except t14, whose
    "controls screen shows touch settings" and "the rotate screen takes a
    tap" failed on all 12 devices, the known failure from `main`. Not run
    over the finished branch: t1 to t4, t7, t30-nogl, coop-relay, and t8 as a
    phone (it fails "hall HUD" on `main`).
  - The whole-branch review's fix wave: a slow tap on the lectern's prompt
    no longer lands on the ledger (a press gate beside the timed guard,
    `score.md`); the shelves' letters sit on their boards; the room's
    braziers moved to z -35 and the table to x 3 to 5, so nothing stops a
    player walking along the shelves where the drawn gap is open; the
    labels' reader guards `losHigh`; t35's camera sweep lets only the
    walls' part stand off the door's middle, at most 11 views; the notes
    on the gates' lights with D open say what is true (`zones.md`). Run
    after it, one after another, on one `node frontend/build.mjs`: t35 (desktop,
    `iphone-se`, and `touch-all` on 12 devices), t34 (desktop and
    `iphone-se`), t9 (desktop and `iphone-se`), t19 (`touch-all`, `hub`),
    t8 (desktop), t12, t20, t22, t30 (desktop and `iphone-se`),
    t26-build, coop-host and coop-caves, all passing on the first run.
    Not run by this wave: every other script.
  - Not seen by hand: the room itself, the two-second walk to it, the camera
    in the two doorways, the books' look (and so whether the eight classes
    can be told apart on the shelf; Tanker's khaki and Sapper's mustard are
    the nearest pair), the letters over the shelves, the lectern's prompt on
    a real phone and with a real controller, and any of it in Firefox or
    Safari. The tests use made-up records; no real run has had its book
    looked at on the shelf.
  - **For the owner's verdict:** the books' bindings are a little brighter
    than the approved mockup's; the table stands before the door end of
    the lowest board of S's shelves (books reach it only after about 53
    records of S; since the fix wave moved the table 2 m out, they show
    over its top); and the empty ledger, a centred line with
    Back beneath it, is a new look the mockup did not have.
  - Known problems, from `zones.md`: the hall's lights are limited to eight
    a frame, and with gate D open the hall's own fill them. At the arrival
    point facing the gates every light of the hall's is drawn, but not
    everywhere: there, turned 70 degrees toward E's side with E's gate
    still on screen (or 40 degrees the other way), E's gate light is
    dropped; in the corridor facing north both gates' lights are off (the
    lectern's light, behind the player, outranks them); walking north, D's
    light comes on at about z -18 and E's at about z -12. It reads as a change of tint on
    the far wall, not a blackout. The two real fixes, a ninth light slot in
    the hall or fading a light by its margin to the cut, wait for the
    owner's eye. In the doors a player pressed to a jamb and turned away has
    the camera at its least distance, as at any wall.

- Branch `feat/healer` (stacked on `feat/library`) added the sixth base class,
  the Healer, at the owner's request on 2026-11-29: stage 1, solo only. It
  fights with a mace that steals life, a force field in place of a guard
  (a block from any side, a parry that heals and opens a counter), Mend (a
  rooted read, then a heal over four seconds and a cut of damage taken), a
  guardian spirit (`G.ward`, 15 s, strikes the lock or the nearest hunter,
  and first strikes a wind-up near the healer) and Stillness (standing still
  for 1.5 s hides the healer from everything but bosses and the boss's
  fight). The design is `docs/superpowers/specs/2026-11-29-healer-design.md`
  and the numbers are `HEALER` in `06_game.js`, all first guesses. The detail
  is in `player.md` (the class), `enemies.md` and `d-enemies.md` (what
  enemies and the D types do), `rendering.md` and `touch.md` (the looks).
  It has `offline: true`: online it plays as another class, and the room
  screen says so. Checked by tests and screenshots only.
  - The last task checked the whole class together and fixed what the
    earlier tasks left: the t33 "chain lengths" step (nine classes now),
    t29's room cards (the room does not list an `offline` class), turning in
    Mend's read keeping Stillness, t36 steps for a dot's and a foe's hit on
    an unseen enemy and for a bot fight (the first pack of cave 99,
    20 s: three kills, no health lost; a smoke check, not tuning), a t25
    step that the guardian strikes the crocodile's wind-up and does not
    cancel it, and t24's "a still healer in the sewer is not found by
    sight" (its control waited 3 s for a siren's song or a blow, which is
    not always enough; it waits 9 s now).
  - Run over the finished branch, after one `node frontend/build.mjs`: t5, t6, t8,
    t9, t10 to t13, t14, t15, t16, t17, t18, t19, t20 to t25, t26,
    t26-build, t27, t28, t29, t30, t31 to t36, coop-host and coop-wire. All
    passed on the first run except t14 (the known failure, below), t24
    (the control above, twice in four runs before the fix, none in four after) and
    t29 (the room cards, fixed). Not run: t1 to t4, t7, t30-nogl,
    coop-relay, coop-warden, coop-caves, coop-e2e, and the phone variants
    of t29 and t30.
  - `frontend/tests/t14.mjs`'s two failures ("controls screen shows touch settings",
    "the rotate screen takes a tap") also fail on `feat/library` itself
    (`pixel-9`, in a clean worktree), so they predate this branch and are
    not caused by it. They are left as they are.
  - `frontend/tests/t25.mjs`'s "rubble never traps it" failed once in task 5 and
    passed on six later runs here.
  - Not seen by hand: any of the class's feel. The first things to judge
    are Mend's read against a pack, the guardian's rate, how long a still
    healer stays hidden near a pack, and the life steal.
  - **Stage 2** (co-op for the Healer) is built on `feat/healer-coop`, below.

- Branch `feat/healer-coop` (stacked on `feat/healer`) is stage 2 of the
  Healer: co-op. The design is
  `docs/superpowers/specs/2026-11-29-healer-coop-design.md`; the detail is in
  `coop.md`, `player.md`, `enemies.md`, `score.md`, `rendering.md`,
  `d-enemies.md` and `zones.md`. `offline` is gone, so the room screen lists
  the Healer. What it added, in five tasks:
  - The wire (`COOP_V` 6): a veil bit and a guardian bit on a state and a
    record, and a "mend" state.
  - The guardian's hits and cancels count on the host: its first strike
    cancels a wind-up or the act of a swing, never a boss's; no life steal
    into a proxy; the book slam's knock is held to 0 to 20; the kill event
    carries the ward field.
  - Mend reaches the partner in `HEALER.mendR` (6 m), alive and never the
    healer itself. A partner under a quarter of full health is healed to
    full over the same 4 s.
  - Stillness against the host's enemies: `unseen(e, p)` takes the enemy's
    target, `nearest` passes over a hidden healer, `touchFind` and `found`
    catch an enemy that walks into one.
  - The partner's page draws the Healer: field, veil shimmer, guardian at the
    right shoulder, Mend.
  - Tests: `frontend/tests/coop-healer.mjs` (new), steps added to `t36`, `coop-wire`,
    `coop-host`, and a change in `t29`.
  - Left out by design: the partner's page shows no guardian dash and no
    block or parry flash of a Healer mate (it sees the guardian at the
    shoulder only). The guardian does not guard a partner out of its 4 m
    reach (`HEALER.firstR`): the owner chose reach over target. Every number
    is a first guess, and the owner has played neither stage 1 nor stage 2.
  - Known gaps found in review:
    - A touch that `enemyUpdate`'s own rule makes inside an enemy's step can
      be lost if the enemy moves off before the page's next state
      (`touchFind` catches the rest).
    - Focus and tool from a kill reconcile only one way when the page's guess
      of who killed (guardian or mace) differs from the host's.
  - Test flakes seen, not caused by this branch:
    - `coop-warden`'s "sealed with nobody to fight it stays" fails about 1
      run in 2 to 8, also on `c8b2a59`.
    - `t33`'s combo-break step failed once with four browser tests running in
      parallel and passes alone.
    - `t14`'s two Pixel 9 steps fail as on `feat/library` (see above).
  - Not seen by hand: the whole class online. First to judge with two people:
    Mend's reach and heal to full, the guardian covering a mate, and whether a
    hidden healer draws the host's enemies onto the partner too hard.

- Branch `feat/gate-rooms` is project 1 of
  `docs/superpowers/specs/2026-11-29-gate-rooms-design.md`: a rank is a room
  of gates. The detail is in `zones.md` (the hall, the rank rooms and the
  recipe: add a gate), `score.md` (records, ledger, library), `coop.md`,
  `dev-menu.md`, `world.md` and `sewer.md`. Built in five tasks:
  - Gates as things of their own: `GATES` holds 24 gates, four a rank, each
    with an id, a rank, a name and whether it is `live` and `two`. Only the
    cave and the sewer are live, and both are E gates. A grade letter is
    gone from the code where it meant a place. Saves carry over ("E" reads as
    the cave, "D" as the sewer), co-op names a gate by id (`COOP_V` 7, and the
    host refuses a gate not built for two), and the dev menu enters a gate.
  - Records carry `rank` and `twist: null`, and old records are read as the
    cave's or the sewer's in `runsDisk`. The ledger tells gates apart, and the
    library has a board per gate inside its rank's set. A board holds the
    books of its gate and a full board shows its newest records.
  - Six corridors lead off the hall to six rank rooms of four arches. Each
    arch's light stops short of every other floor. A sealed arch shows its
    gate's name and "Sealed" (`HUB_OPT.sealedNames`), the labels use a pool of
    16 HUD labels, the rooms and corridors are dressed, and `buildLights`
    picks the area of the hall the player stands in first.
  - The owner approved the layout from the top-down shot.
  - D's corridor stays sealed until a D gate is built, and a Warden kill
    opens nothing for now. The owner accepted that. The next projects are
    Glowcap Grove (a D gate), then the twist layer (rare, 1 run in 10, with
    dev-menu switches), then the rest of the roster, one gate each.
  - For the owner to compare: `frontend/shots/room_E_named.png` (sealed arches show
    their names) and `frontend/shots/room_E_nameless.png` (they show "Sealed" alone),
    switched by `HUB_OPT.sealedNames`.
  - Known gaps left by the tasks:
    - A board holds about 18 books on a side set and 26 on a back set. A
      full board shows its newest records.
    - The canopy and foundry arch lights are 2.9 m. C and B's corridor
      sconces are 2.2 to 2.3 m.
    - A room with all four arches open uses all 8 lights, so a flash light
      can push one out.
    - On an iPhone SE, long sealed arch names overlap the pause button or the
      guard posture bar (which since `feat/guard-posture` shows only while
      posture is above 0).
  - Test flakes seen, not caused by this branch:
    - `coop-warden`'s "sealed with nobody to fight it stays" fails about 1
      run in 2 to 8, also on `main`.
    - `t14`'s two Pixel 9 steps fail as on `feat/library`.
    - `t8`'s "hall HUD" fadeOnTop step under `DEVICE=iphone-se` fails on
      `main` too.
    - `t25`'s "rubble never traps it" fails now and then and passes on a
      rerun.
  - The last task fixed CLAUDE.md's routing row for the hall (now "recipe:
    add a gate"), wrote the README's intro and hall lines, and ran every test
    the tasks touched over the finished branch, after one `node frontend/build.mjs`:
    t8, t18, t26, t35 (`hub`), t12, t22, t23, t24, t25, t27, t28, t31, t33,
    t34, t36 (`smoke`), t9, t29, t30 (`title`), `t26-build`, `coop-host`,
    `coop-wire`, `coop-warden`, `coop-healer`, `coop-caves` and `coop-relay`
    all passed on the first run. `coop-e2e` needed its `walkE` changed to
    walk the hall's `route` to the arch in E's room, and passes since. Not
    run: t14, t15, t19, t13 and the phone variants of any script (the
    iphone-se "hall HUD" step of t8 was seen failing in Tasks 3 and 4's
    runs, and fails on `main` too).
  - Not seen by hand: the rooms walked in a real browser by the owner, on a
    phone or with a pad.

- Branch `feat/controller-layouts` (off `main`) adds two controller layouts
  and a sound button. The design is
  `docs/superpowers/specs/2026-11-29-controller-layouts-design.md` and the
  plan `docs/superpowers/plans/2026-11-29-controller-layouts.md`; the detail
  is in `controller.md`, `input.md`, `zones.md` and `touch.md`. What it
  added, in three tasks:
  - Two layouts as tables (`PAD_LAYOUTS`): Shoulder attacks, which is the
    default and is the old layout, and Face attacks, with the attacks on
    Square and Triangle, the heal on R1 and the tool on R2. In both,
    Interact is on the attack button, and Cross or A and the D-pad hold
    nothing: the owner is keeping them for a jump and for three or four
    more abilities (1 to 4 on the keyboard). Attack and Interact are the
    only two actions that may share a button. A player's own bindings are
    remembered as a custom set. An old save still on the old default takes
    the new one; any other is kept as it was.
  - The Controls screen has two tabs. Controller layout offers the two
    layouts and Custom, and draws a controller in SVG with what every
    button does under the bindings in use.
  - A sound button in the main menu's top right corner. Sound is now a
    saved setting; it was lost on reload, and a mute made before the first
    click was undone when audio started.
  - Tests: steps added to `t16`, `t17`, `t18` and `t30`; `t35`'s pad step
    opens the ledger with the interact button.
  - Decided by the owner: the layouts are for the controller only; the boxes
    do not name the games the layouts come from; no line of text under the
    drawing; the sound button's place and size, on the main menu only.
  - Left out by design: the jump and the abilities themselves, a third
    layout, and an Xbox-shaped drawing (one shape serves both families).
  - Known gaps: a pad player cannot swing in reach of a plaque or the
    lectern, because the press inspects there. On the
    narrowest phones the layout boxes wrap to two rows, so the drawing
    starts below the fold and the screen scrolls.
  - Found and not fixed, older than this branch: a browser with no WebGL 2
    gets a blank page. The message saying so is set but the main menu is
    never shown (`zones.md`).
  - Test failures seen, not caused by this branch:
    - `t29` as `DEVICE=oneplus-13` fails "the room screen fits and its
      controls are finger-sized under touch": the Healer's class card is
      wider than the screen allows. It fails the same way on `main` at
      `841d919`, so it came with the Healer's co-op.
    - `t33`'s combo-break step failed once in the sweep and passes alone,
      as recorded above.
    - `t14`'s two steps fail on every device, as `touch.md` records.
  - Not seen by hand: all of it. No real controller has been tried.

- Branch `feat/glowcap-grove` (off `feat/gate-rooms`) is the first of two
  branches for Glowcap Grove, the first D gate. The design is
  `docs/superpowers/specs/2026-11-29-glowcap-grove-design.md` and the plan
  `docs/superpowers/plans/2026-11-29-glowcap-grove.md`; the detail is in
  `grove.md`, `d-enemies.md`, `enemies.md` (**Ranks**) and `player.md`
  (**Roots**). What it built, in six tasks:
  - A per-rank table (`RANK_SCALE`): D's enemies have 1.25 times the
    health, hit 1.2 times as hard, wind up in 0.9 of the time and three
    attack at once (E: two); D's dungeons are a 5 by 5 plan and packs a
    fifth bigger. E is identity, so the cave and the sewer are unchanged.
  - The Grove's layout: 25 glades joined by twisting root tunnels, alcoves,
    solid stalks, rest glades every third along the way and an exit in the
    heart glade that opens once its pack that can be hit is dead and shows
    the win screen, recording nothing (no boss yet).
  - Its look and sound: glowing caps, tall caps, root curtains and hanging
    fungus; a prop between the camera and the player fades; creaks, drips
    and puffs.
  - Ink blots over the game view, under the HUD and the controls.
  - Seven enemy types of its own: the spore puffer (a spray that blots),
    the root crawler (a snare that roots the player), the wailcap (a scream
    that wakes its glade), the lurkcap (hidden among the caps, lashing
    twice) and the overgrown husk, brute and spitter (the first killing
    blow leaves them on 1 health, once). The Grove's packs are made of
    them, a special in every glade, the heart the hardest.
  - The Grove's `GATES` entry stays `live: false`: only the dev menu's
    Enter a gate reaches it, a release build cannot, and D's corridor stays
    sealed.
  - Tests: `t37` (the rank table), `t38` (layout, dressing, see-through,
    sounds, packs, the exit), `t39` (blots, also on two phones), `t40` (the
    enemies), the Grove's hashes in `t22`. At the end of Task 6, t40, t38,
    t22, t37, t10, t11, t12, t24 and `t26-build` passed. A scripted
    playthrough from the dev menu (god mode, the Enter a gate button, the
    route to the heart walked with the keys, the heart's pack killed with
    light attacks) opened the exit and showed "Out alive" with no record.
  - Not seen by hand: all of it. No person has played the Grove, seen its
    look on a real screen, heard its sounds or felt any of its numbers,
    which are all first guesses.
  - Next: the second branch, the mother fungus in the heart glade and the
    bad trip, which makes the Grove a gate that can be cleared, sets its
    entry live and so opens D. That is the next record.

- Branch `feat/pale-mother` (off `feat/glowcap-grove`) is the second of the
  two, the Pale Mother, the Grove's boss. The design is
  `docs/superpowers/specs/2026-11-30-pale-mother-design.md` and the plan
  `docs/superpowers/plans/2026-11-30-pale-mother.md`; the detail is in
  `d-enemies.md` (**The Pale Mother**), `grove.md`, `rendering.md` (**The bad
  trip**), `zones.md` and `dev-menu.md`. What it built, in six tasks:
  - Shared boss pieces: a boss's own roar line, per-stage timing and light,
    and a hold's `press` and `limit`, with the Warden's numbers unchanged.
  - Her: she stands in the heart glade (the first branch's heart pack and
    exit are gone), never moves, and has four stages at every 25% of her
    health, each adding an attack and a shorter wind-up: a spore burst, a
    root sweep, growths (fighters that rise from the floor), a swallow and
    root lanes. `motherStage(n)` sets a stage for tests and the dev menu.
  - The bad trip: her spores and her stage warp the world's colour and
    darkness and draw figures larger, with false shapes at the screen's
    edges. It never changes what can be hit, never hides the player's own
    figure, the HUD or the touch controls, and fades on her death, a death
    and leaving.
  - **D opens.** The Grove's `GATES` entry is `live: true`. Clearing the cave
    or the sewer opens D's corridor, and the Grove's arch in it (the other
    three of D are not built); in co-op D stays shut. Her death clears the
    gate and records a run of rank D, which the library shelves and the
    ledger lists.
  - The dev menu lists The Pale Mother under Jump to a boss and has four
    stage buttons.
  - Tests: `t41` (her fight), `t42` (the trip), `t43` (D opens, the record,
    the dev menu); t8, t22, t28, t35 and `coop-host` were changed where they
    pinned D sealed, and the ones that set the Grove `live` put it back to
    its value from before. `t25` now expects the "new gate" line on the
    sewer's clear, and `t39` lets the swallow's layer sit between the blots
    and the HUD.
  - Old test failures fixed, all in the tests: `t14`'s two steps on every
    device (the template's text had been wrapped across lines), its
    fullscreen step on the iPads (a late change into fullscreen was taken
    for the exit; it now waits for a change out), `t29`'s room fit on oneplus-13 (the Healer's card at the
    edge of the sideways line of cards counted as off the screen) and
    `coop-warden`'s "sealed with nobody" (the Warden may wind up its seize
    from 5.5 m instead of walking in).
  - Not seen by hand: all of it. Every number of her fight and the trip is
    a first guess.
  - Next: the owner's playtest of the Grove and of her, then the twist layer
    (rare, 1 run in 10, with dev-menu switches), then the other 20 gates of
    the roster.
- Branch `feat/online-phase0` is Phase 0 of online play, the first of four
  projects the owner asked for on 2026-12-01 (the others: a Three.js
  renderer with rigged characters, class looks and outfits, environment
  detail). The owner decided that rooms stay at two players, that co-op
  rooms move to a server (a Durable Object first, the home Linux box as
  staging and fallback) and that solo stays on the page, supervised by the
  server. The design is
  `docs/superpowers/specs/2026-12-01-online-play-design.md`; the detail is in
  `online-play.md` and `coop.md`. Phase 0 measures before building:
  - The snapshot echoes the page's state stamp (wire version 8), and a link
    log on every co-op page keeps 10 s windows of round trip, snapshot gaps,
    holds and frame time. **Copy connection log** on the pause screen and
    **Copy last connection log** on the room screen (the last three runs)
    copy it as JSON. The two buttons are diagnostic and show to every co-op
    player on the public page; once Phase 0 is decided they come out or go
    behind a switch.
  - Every build also writes the host copy as a module, `frontend/dist/host.mjs`, and
    `frontend/tools/host-bench.mjs` times it: a big cave for two steps in 1.8 ms at
    p99 and weighs 44.8 MB of heap on this Mac.
  - A throwaway room spike (`spike/`): one room driver with a Node shell and
    a Durable Object shell, scripted players and a load script that prints
    the hosting gate's marks. On this Mac, 2 minutes with two big-cave
    rooms, both shells passed all four marks (Node: tick p99 18.9 ms,
    longest 114 ms, the cave's build); a real page joined each as the
    friend. These are not the gate's 30 minutes on real hosts.
  - Not done yet, and the owner's to do: the four play sessions, the
    Durable Object run on Cloudflare and the home box day, all in
    `online-play.md`. The sessions need this branch merged, which publishes
    the link log. Their results decide the two gates, and Phase 1's plan is
    written from them.

- Branch `feat/figures-off-host` is Stage 0 of the character pipeline
  (`docs/superpowers/specs/2026-12-01-character-pipeline-design.md`), which
  takes the drawn figure off the co-op room server and takes a baseline for
  the phone (`characters.md`):
  - An enemy's scale and eye colour live in `EDEF` (`sc`, `eye`), and the
    simulation reads `e.def.sc` and `e.def.eye`, never a figure. `t45` holds
    them equal to the figure builders' in `EDEF`, `rankDefs("D")` and
    `coopTwoDefs()`.
  - `figFor(kind, id)` builds a figure through `FIGS` on a page and returns
    `null` on the host. `fig` is a plain property. A lazy accessor was tried
    first and made the host's step about three times slower, so it was
    dropped.
  - The host copy leaves the `05*` files out. A room is 2.9 MB of heap
    lighter (44.6 to 41.7 MB, `frontend/tools/host-bench.mjs`), the host copy 102 KiB
    of source smaller, and the step time is unchanged. `t26-build` checks
    that the copy holds no figure file and that a room's enemies and players
    have no figure, and its scan of names now reads every declarator of a
    statement.
  - The dev menu has a Frame test (about 100 s: the hall, the small cave and
    the big cave) for taking frame times on a phone, which the dev menu now
    turns on for a private IPv4 address; a plain build is served to the
    phone from this machine. A row measured paused or in a hidden tab is
    marked.
  - The owner ran the frame test on the phone on 2026-12-02 (a OnePlus 13 in Brave): the baseline is in `characters.md`.

- Branch `feat/rigged-tanker` is Stage 1 of the character pipeline (the design is
  `docs/superpowers/specs/2026-12-01-character-pipeline-design.md`, the plan
  `docs/superpowers/plans/2026-12-02-character-pipeline-stage1.md`). All of it is in
  `characters.md`:
  - An asset step (`frontend/tools/assets/`, `npm run assets`) makes the model files of
    `frontend/assets/` from free CC0 packs kept out of the repo: the Tanker's body
    (15,999 triangles, 53 joints, five materials), a stand-in enemy body (2,776 and
    800 triangles, 23 joints, one atlas) and clip sets carried onto one house
    skeleton (`core`, `tankerclips`, `zombie`). `frontend/assets/` is committed, 1.32 MB, and
    every build copies it beside the page. `npm run assets -- --check` and
    `t47-assets` hold it.
  - Four page-only files, outside the host copy: `07h_clip.js` (a clip as a pure
    function of time, blends, masks), `07i_gltf.js` (the reader `gltfParse` and the
    loader `ASSETS`), `07j_skin.js` (the skinned draw, a joint texture of 256 rows) and
    `07k_rig.js` (the rigged figure, the clip table, the stand-in crowd). `02_gl.js`
    gained the skinned program and one field of `06_game.js` the saved `figures`
    choice. A file that does not arrive leaves the block figure, asked for once.
  - The Tanker is drawn as a rigged body with its gear on sockets and plays clips
    fitted to every move and state but being held and the finishing blow, which stay
    on the block pose. The simulation is untouched. The `figures` setting
    (`?figs=rigged` or `blocks`, saved) picks the figures: a plain build draws
    rigged, the published page still draws blocks.
  - The dev menu's Stand-in crowd draws every upright enemy as the stand-in body,
    12 near and the rest far, for measuring. The frame test gained Script ms, Figure
    tris and Stand-ins columns and a last line that says what the rows drew.
  - The test harness serves `frontend/dist/` over http, since a page on `file:` cannot fetch
    `frontend/assets/`; `FILE=1` opens it from `file:` and `t29`, `t30` and `t51` run so.
    New scripts: `t46` to `t52` (`t47-assets`, `t48-gltf`, `t49-clip`, `t50`,
    `t50-sheet`, `t51`, `t52`).
  - Budgets: all inside but the Tanker's five materials (the design guessed two or
    three) and the stand-in's atlas, 1755 px wide against 512. The Tanker's first
    download is 1.08 MB of 3. The table is in `characters.md`, "Budgets, measured".
  - Known problems, for the owner to judge (`characters.md`, "Known problems"): the
    mace stands overhead in `t1`'s follow-through and upright when dead, `t2` holds
    the mace out and then snaps to idle, `tbash` and `trush` wind-ups barely move
    and `trush` carries the shield flat, `t3` roofs the shield over the helm, the
    roll always rolls forward, feet slide in the lunges, a guard while strafing was
    never looked at, the gold jacket is mostly hidden behind the shield, the cape
    reads as a dark rectangle, and the stand-ins' eyes float above their heads.
  - The phone measurement passed on 2026-12-02 ("The phone measurement" in
    `characters.md`): two runs on the owner's OnePlus 13 in Brave, build
    `0aea91a5`, the Tanker rigged and the crowd on, read a median of 16.6 ms and a
    95th percentile of 16.7 ms in all three scenes against marks of 19.1 and 33,
    the baseline's times to the tenth with no frame missed. The page's own work
    took a median of 4.8 ms in the big cave. The budgets stand and Stage 2 is
    planned on them.
  - Not done, and the owner's: the verdict on the looks above.

- Branch `feat/guard-posture` replaces stamina after the owner's own testing
  (2026-12-07) found one pool for attacks, dodges, sprint and blocks a
  hindrance. The design is
  `docs/superpowers/specs/2026-12-07-guard-posture-design.md`, the plan
  `docs/superpowers/plans/2026-12-07-guard-posture.md`; the detail is in
  `player.md`:
  - Attacks, heavies, sprint and dodges cost nothing. Only blocked hits fill
    a guard posture bar; a full one breaks the guard. The HUD bar is ember,
    hidden while empty, and the class card says "Guard".
  - A dodge is invulnerable for its first 0.15 s and a pressed one ends in a
    0.15 s tail that an attack can cancel. A perfect dodge skips the tail
    and doubles the posture damage of the next hit within 0.8 s. The
    Riftwalker's `vstep` is cut to 0.15 s of invulnerability.
  - Every number is a first guess. Not done, and the owner's: how it plays.
- Branch `feat/siren-pool-hop` (2026-12-09) lets the sewer's siren change
  pools within her room, after the owner walked round one stuck in the far
  pool. The design is
  `docs/superpowers/specs/2026-12-08-siren-pool-hop-design.md`, the plan
  `docs/superpowers/plans/2026-12-08-siren-pool-hop.md`; the detail is in
  `d-enemies.md`:
  - Hunting a player out of her reach, she leaps to a pool next to hers
    (a dry gap of 3.2 m or less) or swims under to a further one, bubbles
    showing where she will come up. A heavy hit in the air strands her on
    the floor, open to an execution, before she crawls back.
  - Idle, she swims to another pool of her room every 10 to 20 s, so she
    has no fixed home.
  - Every number in `SIREN` for it is a first guess. Not done, and the
    owner's: how it plays, and how the leap looks.
- Branch `feat/jump` (2026-12-10 to 12-11, off `main` at `e5b494e`) is project 1
  of the jump: the jump, height in the world and in fights, and the test world.
  The design is `docs/superpowers/specs/2026-12-10-jump-and-height-design.md`, the
  plan `docs/superpowers/plans/2026-12-10-jump-and-height.md`; the detail is in
  `height.md`, with pointers from `world.md`, `player.md`, `enemies.md`,
  `input.md`, `touch.md`, `controller.md`, `zones.md`, `dev-menu.md`,
  `rendering.md` and `characters.md`. What it built, in 14 tasks:
  - A switch the dev file turns on (`jumpBuild()`, `jumpOn()`): a plain build has
    the jump, `?jump=0` and the dev menu's Jump button turn it off, a release build
    cannot have it and a co-op run has it off. With it on, Jump is Space (Dodge
    moves to C), Cross or A on a pad, and a wide Jump bar under the touch buttons
    with the cluster nudged up; a save keeps the keys a release build reads. How to
    play and the hint line name Jump only then.
  - Solid blocks a world can hold, still or moving, and a floor of any height
    (`03h_blocks.js`): one function for each question, empty and free of cost in
    every existing world. t22's hashes, t31's `GOLD` and a fight's hash (t57) did
    not move.
  - The jump (1.3 m, 0.7 s, the same at 30, 60 and 120 steps a second), falls,
    lips, riding moving blocks, a late and an early press, the left thumb's run
    kept for a jump, and the ledge grab and climb (walls to 2.9 m from a stand).
  - The camera, the shadow, poses for every block figure, and sounds. The rigged
    Tanker flies and lands on three clips of the pack.
  - A test world of eight courses (`03i_course.js`, `06j_course.js`) with every
    size on a sign, a rising floor, moving platforms and a fight among blocks
    with a slam to jump, opened from the dev menu, and steppers there for seven
    of `JUMP`'s numbers, kept on the device, with a line of them to send back.
    The frame test has a fourth scene in it, at the tower.
  - Height in fights both ways: a ground attack is jumped, a swing still lands
    on a player in the air, shots climb and can be jumped, bursts reach up and
    down, bodies are solid in height and a player slides off a head. Enemies keep
    to their own level, walk round blocks and take cover from a player out of
    their reach. The classes' moves stop at an edge or a block and may cross gaps.
  - Tests: `t54` to `t65`; steps added to `t13`, `t26`, `t26-build`, `t50`,
    `t50-sheet` and others where the jump touched them. The harness opens every
    page with `jump=0` unless `JUMP=1` is set, so the old scripts play today's
    game.
  - Rulings made during the build that changed the design, each in `height.md` or
    `world.md`:
    - **The camera** does not foretell blocks: on its way to rest it eases at a
      capped speed and may pass through a block, which is drawn see-through. It
      keeps 2.2 m from the player (`CAM_LEAST`) even if that leaves it inside a
      block too tall to look over. The foretelling camera it replaced is in git at
      `8442715`.
    - **A gap that must need the hands is 7.5 m or more.** The late jump lets the
      fastest class clear 7.4 m on its feet, so the Tanker needs its hands for
      the test world's `hands` gaps (5.5 and 6 m) and faster classes may land
      them on their feet.
    - **The rigged Tanker hangs and climbs on its fallback** (the block figure's
      pose), as no pack has a hang or mantle clip; `ClimbUp_1m` is a running hop
      up a step. A clip waits for Stage 2.
    - **A Drop falls from 18 m at most** (`DROP.high`) over the level it lands on,
      or from a slab's underside or the ceiling if lower. Every cave's ceiling is
      lower, so caves are as before.
    - A knock off the ground is held to a sprint, and a jump off a sinking block
      still gets its full height. The Jump bar hides under an open plaque's card
      on the iPhone SE, the iPhone 16 and the Moto G4.
  - **Waiting on the owner** (the design's last test: nothing goes live before it):
    - Play the courses on keyboard, controller and phone, run the frame test with
      its new `course` scene on the phone, and send back the tuning line.
    - The camera: a block seen through for a moment; the 2.2 m least distance with
      a wall at the back (through a fine mesh if the wall is thin); the view
      swinging up and down by a wall 2.2 to 3 m high (about 15 a minute moving
      about there, `height.md`, "Known problems"); the view staying level after
      stopping just outside a low slab.
    - The shadow leaves the screen from about 2.5 m up, seen from behind. No
      automatic tilt was added: it would take up to 0.6 rad, a choice of feel.
    - The poses: a deep landing reads as a lunge, robes show the legs, the climb's
      poses look alike, the rigged Tanker hangs on its fallback, and a landing
      while running plants its feet for 0.2 s. No sound has been heard.
    - A light attack pressed in a sprint jump lands as the chain, not the dash; a
      knock off a ledge may feel short.
    - Whether every number of `JUMP`, `LEDGE`, `COVER` and the courses is right.
  - The last task ran every script in `CLAUDE.md`'s table in its mode, `t54` to
    `t65` with `JUMP=1`, `t26-build` and `touch-all` with `t14`, `t15`, `t19` and
    `t55` (`JUMP=1`), four at a time, then each failure alone. All passed but
    `t42`. Seen failing under that load and passing alone: `t8`'s "the title
    backdrop animates", `t16`'s "leaving fullscreen pauses on desktop", `t39`'s
    "a pause holds them" (real frames), and `coop-relay`, whose relay port was
    held by `coop-e2e` running beside it. Checks named flaky during the build:
    `t33`'s fade step and `t39` under load, `t41` and `t16`; all passed in this
    run.
  - **Older than this branch:** `t42`'s "figures grow on screen only" fails, a
    name tag moving 2 to 3 px as the trip grows the figures. It fails the same on
    `e5b494e`, this branch's base and `main` (run there on 2026-12-11), so it is
    not a flake and not this branch's.
  - The release build matches `main`'s: at 1280 by 720, at 905 by 412 and as a
    905 by 412 touch phone, the Controls screen (both tabs), How to play, the
    hall and a seeded fight are the same to the pixel and the hint lines read the
    same. Only the build stamp `COOP_BUILD` differs. (The menus were compared with
    the title's backdrop hidden, as it moves on real time in both.)
  - The minors the reviews left are in `height.md`'s "Known problems" (the Jump
    bar's length in `touch.md`'s).
  - Next: the owner's verdict above, then project 2 (co-op with height, the bosses
    retuned for a jump, the test world as a training room), which gets its own
    design.
- Branch `feat/jump-live` (2026-12-12, off `main` at `16ee1f6`) puts the jump on
  the published page, which the owner asked for to test it on a phone away from
  home; nobody else plays the page yet. The switch moved from the dev file to
  core (`jumpSwitch`, `setJump`): every build opens with the jump on unless the
  address says `jump=0`. The class screen that Play solo opens has a Test world
  button beside Enter the hall. The dev menu keeps the Jump button, the course
  buttons and the steppers, so the published page plays the first guesses.
  `t26-build` checks the release page with the jump on and with `jump=0`; t54
  has a step for the button.
- Branch `feat/air-moves` (2026-12-14, off `feat/lava-tower-design`) is project 1
  of `docs/superpowers/specs/2026-12-14-wall-run-ropes-and-lava-tower-design.md`
  ("The moves"), planned in `docs/superpowers/plans/2026-12-14-air-moves.md`. Every
  class gains three moves with no new input, each with a practice course in the
  test world; the detail is in `height.md` ("Air moves", "The wall run", "The
  rope", "The jump pad"), with pointers from `world.md`, `player.md`,
  `rendering.md`, `characters.md` and `dev-menu.md`. What it built:
  - A seam in core (`06k_airmove.js`): a list of air moves, each with hooks for
    catching, riding a moving block, stepping and dropping, asked by the jump's
    flight after the ledge grab and placed by its own step as the ledge hang is.
    A hit, a hold, a root or a death ends a move through `airMoveDrop`.
    Blocks gain `run` and `pad`, and every world gains `ropes` (empty unless it
    has some). With the jump off or in co-op no move does anything, and a world
    with none plays as before: t22's hashes and t57's `GOLD` did not move.
  - **The wall run** (`06l_wallrun.js`), on marked walls (a stripe): caught from a
    jump at a slant with the stick into the wall, 1 s along it on a small rise and
    sink, then a kick off that can chain to a wall 4.3 to 5.5 m across. A wall whose
    top the ledge would catch is a ledge, never a run.
  - **The rope swing** (`06m_rope.js`): caught from a jump, swung with the stick
    (pumped or braked, up to 1.3 rad off straight down), let go with Jump (a hop
    up) or Dodge, worked out in fixed sub-steps of 1/240 s so it is the same at
    any rate.
  - **The jump pad**: a block that throws whoever lands or steps on it 4 m over
    its top, keeping the momentum they arrived with.
  - Poses for every class on a wall and on a rope, the ropes drawn, the pad's
    flash (`07m_moves.js`), and the words for them in How to play.
  - Three courses appended to the test world, ids 9 to 11 (`walls`, `ropes`, `pads`)
    in the corners the middle had free, signed and sized like the first eight; the
    driver of `frontend/tests/lib/course.mjs` plays them.
  - Steppers in the dev menu for seven of the moves' numbers (`WALLRUN.t`,
    `push`, `fallV`; `ROPE.pump`, `maxA`, `hop`; `JUMPPAD.h`), kept under
    `dungeon-raze.movetune`, and listed after the jump's seven in the line to send
    back.
  - Tests: `t66` to `t69` are new, and `t59`, `t60`, `t61` and `t26` (and
    `t26-build`) have steps for the moves.
  - **Every number is a first guess** (`WALLRUN`, `ROPE`, `JUMPPAD`). Two were
    changed in the build from the plan's: `WALLRUN.push` is 6, not 4, and
    `fallV` is 9, not 6, so that a chain across walls works (a kick's own full
    jump has to be caught when it comes back under its start). The pads course's
    far side is 3 m up, as no level gap beats every class's jump with
    `JUMPPAD.h` 4.
  - **The owner's verdict** (2026-12-15), on these moves and the Yard: "tested and it feels
    good". No tuning line was sent back, so the numbers stay.
  - **Asked of the owner**, and not answered one by one:
    - Play the three courses on keyboard, controller and phone, and send back the
      tuning line from the dev menu (the jump's seven and the moves' seven).
    - Whether a wall run feels like a run and not a glide, and whether its kick
      (6 m/s) and length (1 s) are right; whether the swing's pump and the 1.3 rad
      ceiling feel right and the hop off a rope is worth taking; whether a pad's
      4 m is a toy or a use. The poses and the stripe's look. No sound of the
      moves has been heard.
    - Whether to take the moves to co-op and the bosses: they are off in co-op
      with the jump (project 2 of the jump's design).
  - The last task ran `t22`, `t26`, `t26-build`, `t54` to `t69` (`JUMP=1`), `t9`,
    `t11`, `t35`, `t55` on all 12 devices and the rigged runs of `t59` and `t50`
    (`FIGS=rigged JUMP=1`). The one failure then, rigged `t59`'s "drawn at height:
    the moves", was the test's own: it read the rigged Tanker's gear, drawn on a
    socket, by its local height, which a body 5 m higher does not change. Since
    `0d10546` it reads that node's height through its parent's matrix, and rigged
    `t59` passes whole.
  - The final review's fixes: a wall run needs 1 m of face ahead, covering the body
    over it (`WALLRUN.first`, the spec's first metre); a rope is never taken nearer
    its top than 0.5 m (`ROPE.top`), where the player used to hang frozen; How to play
    tells the wall run's slant; the moves' courses have a way in of 4 m from the
    middle (two blocks beside each start); and the first gap of `walls` is 5.5 m, not
    7, with its walls running on over their landings, so every wall run lands 2 m or
    more in for every class. At 45 degrees a run carries the tanker only about 0.7 m
    past its own sprint jump with its hands, so that gap is one its jump reaches with
    the hands, and the faster classes' clear (`height.md`, "The test world").
  - **The owner's first playtest** (2026-12-14) found two things, both fixed. The run
    did not always take: the catch wanted a walk's speed along the face, which left
    a walk no slant at all and a sprint only 25° to 45°; it now wants
    `WALLRUN.along`, 1.5 m/s, and every class takes 25° to 65° walking or sprinting
    (`height.md`, "Why `along` 1.5"). And the figure stayed rolled after a run, as
    nothing put the wall pose's roll back; `poseBase` now does. t68 "at a slant"
    and t59 "upright after a wall run" are the tests.
- Branch `feat/obstacle-pieces` (2026-12-15, off `main` at `12af1a6`) is project 2
  of the same spec, with a design of its own,
  `docs/superpowers/specs/2026-12-15-obstacle-pieces-design.md`, planned in
  `docs/superpowers/plans/2026-12-15-obstacle-pieces.md`. Obstacles any world of
  blocks can place, and a second test world with the five courses the owner asked
  for. They push and do no damage; falls send the player back. The detail is in
  `height.md` ("Obstacle pieces", "The Obstacle Yard") and `rendering.md`
  ("Blocks"), with pointers from `world.md`, `zones.md`, `enemies.md` and
  `dev-menu.md`. What it built:
  - **Three new ways for a block to move** (`03h_blocks.js`): a stream goes one way
    and starts over, a falling stone goes once stood on and comes back, a door goes
    down for a player who is near and could see it. A fake door rattles and stays. An
    enemy can be posted behind a door and sleeps until it opens.
  - **Hazards** (`w.hazards`, `06n_pieces.js`), which only hit or push: blades and
    rollers, guns (an arrow or a cannonball) and gusts of wind. They are drawn, with
    the stones, doors, lava and doorways, by `07n_pieces.js`.
  - **The Obstacle Yard** (`03j_yard.js`), through a doorway behind the test world's
    spawn and by a row of buttons in the dev menu: `corridor`, `stones`, `bridge`,
    `maze` and `bob`. Every class gets through all five on keys alone, in 7 to 23 s.
  - Tests: `t70` to `t73` are new, and `t60` has a step for the kit both worlds are
    built with. A world with none of the parts plays as before: t22's hashes and t57's
    `GOLD` did not move, and the test world's eleven courses play as they did.
  - **The test world's data did change**: its moving blocks gained `base`, every block
    `door`, and the sign of the doorway is new. t60's hashes were taken from `6ebfe5e`,
    with the two fields in and the sign left out, so they say nothing of the data before that.
  - **Tasks 1 and 2 changed more files than the plan lists for them** (`06i_height.js`,
    `06j_course.js`, `06l_wallrun.js`, `07l_blocks.js`), to mend faults their tests found: a player
    climbing onto a stream as it started over was carried 29 m to its start, a jump off one
    going into the ground fell through the floor, and a stone coming back jammed a
    player against a wall.
  - **Decided on the way** (Claude's calls, the owner can overrule each):
    - A door opens only for a player with a clear line to it. By distance alone it
      opened through the maze's walls and let out the husk behind.
    - A blade or a shot met in a dodge's safe time is spent: a blade takes longer to
      go by than a dodge is safe, so it hit the player who had just dodged it.
    - A shot hits only with no block between it and the player, as a ball's reach is
      wider than a thin wall.
    - Blows are stopped by blocks, the player's and the enemies', in every world that has
      them, the test world too: they went through the maze's doors and walls. Shots and
      bursts already were. A world without blocks asks what it always did (`height.md`, "Fights").
    - A parry or a perfect dodge of a hazard gives focus, and heals the Healer, as on any
      attack, though the hazard does no damage. **For project 3:** it could be farmed there.
    - The tables are named `DANGER` and `FALLER`, as `HAZARD` (a colour) and `STONE` were taken.
    - A player who guards in god mode is still slid 0.4 m by a blade, as by any attack.
    - Rollers are 2.6 m apart, not 3: at 3 m, hops on the spot pass them. The floor
      under them is out for 8 m, as on a whole floor a sprint, a guard or dodges did.
    - In the corridor a slot before the first landing takes the walls as they come up,
      since they threw a player over the next stretch. The pit is 3 m long, and every
      leg can be run without being touched, by the bumps either.
    - A stream has a look of its own (dark plates, pale chevrons) and a sound as it
      goes by: the design asks for both and no task of the plan had them.
    - The doorway does not take a player who has just come through one until they let
      the move go, as with Back held they went to and fro without end.
    - No course can be skipped from the one beside it: fences 8.6 m high by `stones`
      and `bob`, butts of 3.6 m on the bridge, and higher and longer outer walls on
      the maze.
    - The wind's numbers stayed as planned. A gust alone or a ball alone leaves who
      stands in the middle of a plank on it, with 0.15 m to spare for the gust, so the
      two never push the same way within 1 s.
  - **Known and left as it is:**
    - The squeeze rule (a player pinned by a moving block starts over) runs only with
      `G.course`. Elsewhere they are left in the block. **Project 3 needs it in its
      own world.**
    - A type that wakes by its own rule (the crawler, the grabber, the wailcap, the
      lurkcap) and a boss cannot be posted behind a door.
    - The tests of what can be skipped leave out class tools (Blink, Grapple and the
      rest).
    - An older bug, fixed after it on `fix/growth-rise`: `drawRise` was declared twice,
      in `07e_motherfx.js` and `07l_blocks.js`. The later one won, so the Pale Mother's
      growths rose without their dirt and their ring. Hers is now `drawGrowthRise`, and
      `t26-build` fails on any name declared twice.
  - **The owner's verdict** (2026-12-15), having played the moves and the Yard: "tested
    and it feels good". The questions below were not answered one by one, and what it was
    played on was not said. They are kept for when one of them matters:
    - `corridor`: the wall run over the rollers needs a jump off the wall about 0.85 s
      in, and no sign says so. Should one? And its second stretch, blades and arrows,
      cannot be failed, as a hit only pushes. Is that right?
    - `bridge`: is it too easy at a walk? A driver that steers for the middle of the
      next plank gets across each gap at 85 of 100 moments or more, with four of the classes.
    - `maze`: with a wall at the player's back the camera rises over the walls and
      shows the maze from above. Is that a help or a cheat? A fake is also told
      without touching it: a real door opens for one standing in the middle of its room,
      and a fake never does.
    - `bob`: the design has the slowest class, the Tanker, clear a gap only from high
      to low, but it also crosses from level on a platform that is rising, as its
      speed adds to the jump. No size of gap stops that. Keep it, as it rewards timing?
    - Doors: a sprint reaches one about 0.2 s before it is down and is stopped by it.
    - The fences hide the later courses from the spawn. Does that matter?
    - Nobody has heard any of the sounds.
    - On a phone: the frame rate. The Yard draws 44 to 84 calls from its pads and 90
      at most in the maze, against 17 to 22 in the test world, and a door opening in
      the maze costs 3 ms on the owner's Mac, 8 the first time. Neither was measured on
      a phone.
  - **Next:** the Lava Tower (`feat/lava-tower`, below), by the owner's choice before the
    five extras (a wall with a hole, a collapsing floor, blinking platforms, wrecking
    balls, crushers), which come after it as new sections of it.
  - The last task ran `t54` and `t56` to `t73` (`JUMP=1`), `t55` on all 12 devices,
    `t59` with rigged figures too, `t6`, `t9` to `t12`, `t20` to `t22`, `t24`, `t26`,
    `t26-build`, `t28`, `t31`, `t33`, `t35` and `t36`: all passed. The Mac had a
    controller plugged in, which plays in headless runs, so they ran with it hidden.
- Branch `feat/lava-tower` (2026-12-15, off `main` at `e8be95a`) is the first of two pull
  requests of project 3 of the same spec, with a design of its own,
  `docs/superpowers/specs/2026-12-15-lava-tower-design.md`, planned in
  `docs/superpowers/plans/2026-12-15-lava-tower.md`: the base for riskier dungeons. The
  detail is in `height.md` ("The Lava Tower"), with pointers from `zones.md`, `score.md`,
  `touch.md`, `controller.md`, `rendering.md` and `dev-menu.md`. What it built:
  - **The tower** (`03k_tower.js`), a world of its own through a second doorway in the test
    world: a square core 50 m wide, seven landings 9 m apart in height, and six sections
    between them, `stones`, `corridor`, `bob`, `ropes`, `bridge` and `maze`, made of the
    moves' and the Yard's pieces at about the sizes the owner passed them at.
  - **The climb** (`06o_tower.js`, `G.climb`): lava that waits 8 m under the landing last
    taken and rises once it is left, faster in each section (0.18 to 0.28 m/s), the landings as
    checkpoints, a timer, and sent back by the lava, a squeeze or a death. No class
    ability or tool works in it, and it pays no score.
  - **Climbs that are kept** (`06p_climbs.js`, `dungeon-raze.tower.v1`): one left partway is
    asked about on going back in, and the last 50 are read at a lectern beside the doorway
    (`08i_climbs.js`), each section's time, how often it sent the player back and the best.
  - Tests: `t74` to `t78` are new. t78 drives every class through every section on keys
    alone, takes about 15 minutes and can be asked one section (`SECTION=<id>`).
  - **Decided on the way** (Claude's calls, the owner can overrule each):
    - The lava is asked before a landing is, so one it has reached is no checkpoint. A
      landing counts as soon as it is stood on, its rim too, and is a place to rest from then on.
    - A move held while going in does nothing until it is let go once.
    - Nothing that throws a player stands within such a throw of what comes after a landing:
      the layout keeps a section from being skipped, not a rule that sends them back. Each
      landing is missed by 0.5 m or more by the nearest of thousands of flights.
    - The door maze's walls are 4.7 m, as a door going down can be stood on and jumped from.
    - The lava's speeds. The design's formula gives 0.55, 0.32, 0.41, 0.61, 0.37 and 0.48, which do
      not rise from section to section, so those are the most each may be and the earlier
      ones were lowered. The last is as slow as it is so that the slowest class can kill
      all three foes of the maze with 5 s to spare. So the lava is gentler than the design says.
    - An open climb that god mode touches is ended as unfinished, with what it had.
    - A change of class in the air among blocks keeps the flight, in the test world and the
      Yard too: it used to drop the player.
    - The lectern stands at (2, 9.3), not (2, 8.5), clear of every walk.
  - **Known and left as it is:**
    - Section 4 takes the driver 11 to 16 s, against a guess of 25 to 45 in the design.
    - Passing the maze's spitter unfought, by waiting for gaps, fails three times in
      ten, by the lava or a fall.
    - The Yard's maze walls are 3.2 m, which by the same sum can be climbed off a door. Nothing is won there by it.
    - The last row of `stones` has a stone at the core's side from which there is almost no
      straight jump onto landing 1. The way is by the middle one.
    - The run ledger opens at the place it was last scrolled to, the ledger of climbs does not.
      That is older than this branch.
  - **Nobody has checked** how the tower feels to play, its sounds (the rumble, the burn), the
    lava in motion, or the frame rate on a phone. All of it was judged by the test driver,
    sums and still pictures.
  - The last task ran `t54`, `t56` to `t78` (`JUMP=1`), `t55`, `t14`, `t15`, `t19` and `t75` to `t77`
    on all 12 devices, `t6`, `t9` to `t13`, `t16` to `t18`, `t20`, `t22`, `t24`, `t26`, `t26-build`, `t30`
    (`FILE=1`), `t33` to `t36`, `t43` and `t50`. One failure: `t14`'s "menus fit 640x360" on
    `moto-g4`, which `main` has too. The fixes after the branch's review (a landing's rim,
    the move held while going in) ran `t6`, `t9`, `t13`, `t16` to `t18`, `t26`, `t26-build`, `t34`, `t54`,
    `t56` to `t58`, `t60`, `t70`, `t71`, `t73` to `t78`, and `t14`, `t15`, `t19`, `t55`, `t75` and `t76` on all 12
    devices, with the same one failure.
  - **Waiting on the owner:** climb it, on keyboard, controller and phone. The questions:
    - Is the lava a threat? It is never less than 18 s behind the driver, which makes no wrong turn. Faster is one
      number a section (`v` in `TOWER_SECTIONS`), and t78 says where a class would be caught.
    - Is it long enough? The driver climbs the six in 1:47 (Ranger) to 2:01 (Tanker), so eighteen like
      them come to 5:20 to 6:02, not ten minutes. The twelve to come would have to take 40 s each.
    - Which section is dull, unfair or too easy?
  - **Next:** sections 7 to 18, with the lava surge, the dark section and the blind leap, once
    the owner has played these: the second pull request, with a short design of its own. Then the five
    extras as new sections.
- Branch `feat/hall-doorways` (2026-12-16, off `main` at `5a81746`) puts a doorway to
  the test world and one to the Lava Tower in the hall, at the owner's asking, on the
  wall to the left of the library's door (`zones.md`, "The hall's doorways"). Return to
  base from either world comes out in front of the doorway to it, also from the tower
  when it was entered from the hall. They are sealed in co-op, which has no jump. The
  class screen's Test world button stays. Tests: `t79` is new. Their places, colours and
  lights are first guesses, judged by screenshots.
- Decided on 2026-12-12, with the owner: **no React (or other UI framework)
  for now**, even with the Hono backend coming (`backend.md`). The reasons:
  - The page's UI is eleven screens of fixed markup in the template, switched
    by `show()`. What changes every frame (the HUD, the touch layer) is drawn
    from the game loop, where a framework helps least.
  - React needs JSX and a bundler, so the module build would have to come
    first. That build is allowed (2026-12-01) but not started, and it touches
    the host copy, `COOP_BUILD` and `t26-build`. It is a project of its own,
    not a side effect of a UI choice.
  - The game's state lives in `G` and changes 60 times a second, and core
    opens screens from it. A framework would need a bridge to `G` and would
    have to keep `ENTER_GUARD`, the frame loop's return to the play screen and
    the rule that pointer lock, fullscreen and audio start in a click or key
    handler (`zones.md`). The tests find screens by element id.
  - Hono needs no client framework: the API is plain fetch calls. Its few
    screens (the email code sign-in, a leaderboard, perhaps an account page)
    are made the way the ledger is (`08f_ledger.js`). A server-drawn admin or
    stats page can use Hono's own JSX (`hono/jsx`) with no React in the page.
  - Revisit when the module build lands and the in-game UI grows into many
    data-driven screens (inventory, shops, skill trees). Try Preact (the same
    API at a tenth of the size) or a small `h()` helper first. A website of its
    own for leaderboards and accounts, outside the game, may use any framework,
    as it does not touch the game's build.
- Branch `feat/settings-tabs` (2026-12-14, off `main`) gathers the pause
  screen's How to play, Controls, sound and Dev buttons into one Settings
  button, at the owner's asking. Settings is one screen of tabs, Controls,
  Sound, How to play and (in a local build) Dev, drawn in the shape of
  shadcn's Tabs, and Q and E or a pad's shoulder buttons go round them. The
  sound button became the Sound tab, with one Master volume switch for now.
  The pause screen is two to a row: Resume, Change class, Settings and Exit
  to main menu in the hall, and Return to base before Exit in a dungeon,
  with Exit alone in the middle beneath. The main menu keeps its buttons;
  How to play and Controls open Settings on their tabs (`zones.md`).
- Branch `feat/rank-portals` (2026-12-13, off `main`) takes the rank rooms
  of `feat/gate-rooms` out of the hall at the owner's asking: they were small
  rooms hung off an already small wall. The hall has its six portals again,
  one a rank, rebuilt by hand from the hall before the rooms (`a68d3d3`), and
  a portal no longer stands for a gate. Stepping into an open one opens the
  gate's menu: the rank's gates in `GATES`' order, the unbuilt ones greyed and
  "Sealed", then Random (a random open gate, `gatePick`) and Stay out. The
  list scrolls by the wheel, a mouse drag (one that scrolls picks nothing), a
  finger and the controller, and is built for six or more gates a rank, which
  the owner plans. Inside, the dungeon is named as before. The menu is
  groundwork for a bigger world of a live service, whose portals are to be
  scattered and send the player to a random dungeon of their rank without
  saying which: `HUB_OPT.pick` off (the dev menu's Gate menu switch) gives the
  old question, Enter (random) or Stay out. Co-op still goes to the cave. The
  design is `docs/superpowers/specs/2026-12-13-rank-portals-design.md`.
- Branch `chore/frontend-folder` (2026-12-12, off `main` at `6ec861c`) moves
  the page project into `frontend/`, so that the backend can sit beside it in
  `backend/`: the sources, the template, `assets/`, `build.mjs`, `test.mjs`,
  `tests/`, `tools/` and the raw packs (`vendor/`, git-ignored). The page is
  built to `frontend/dist/` and screenshots go to `frontend/shots/`. `relay/`,
  `spike/`, `backend-prototype/`, `docs/` and `reports/` stay at the root, and
  so does `package.json`, whose scripts run from the root. Every path in the
  docs and in comments is now written from the root (`frontend/src/06_game.js`),
  and every command as it runs from there. `reports/` was updated where it
  cites this code; `research_notes/` was left as it was gathered, and its
  paths and line numbers are of the code before the move.

## Backlog, roughly in the order discussed

1. Tune feel from the owner's playtest: timing windows, sensitivity, difficulty.
2. Build the roster's gates, one project each, and give ranks meaning (enemy
   difficulty and kill rewards per rank). The sewer (`feat/sewer`,
   `feat/d-enemies`, `feat/d-enemies-water`, `feat/crocodile`,
   `feat/crocodile-2`) is an E gate now. Glowcap Grove, a D gate, is built and
   live (`feat/glowcap-grove`, `feat/pale-mother`: the Pale Mother and the bad
   trip), and D's portal is open; next the owner's playtest of it, then the twist layer (rare, 1 run in 10, with dev-menu
   switches); then the other 20 gates of the roster in
   `docs/superpowers/specs/2026-11-29-gate-rooms-design.md`. Revisit whether dying should send the player back
   to the base once there are rewards to lose.
3. Loot, inventory and an extraction loop. The owner asked for these early on
   and they were set aside to get combat playable first.
4. More enemy variety and a second boss.
5. A harsher surface area or city zone, if the owner wants to leave the caves.
6. Split the work into lanes for parallel agents: combat and camera, enemies,
   world generation, loot and progression, rendering and effects, HUD, touch
   layout, touch input, tests.
   Agree shared data shapes (`CLASSES`, `MOVES`, `EDEF`) before fanning out.
7. The jump. Project 1 is built (`feat/jump`, recorded above), and on the
   published page since `feat/jump-live`: Space (Dodge on C), Cross or A, a Jump
   bar on a phone, and the test world from the class screen. Next is the
   owner's verdict on its feel, from the courses of the test world, with the
   tuning line sent back. The air moves (`feat/air-moves`) and the first five
   obstacle pieces (`feat/obstacle-pieces`) are built on it, and the owner has played
   both ("tested and it feels good", 2026-12-15). The Lava Tower's first six sections
   (`feat/lava-tower`) wait on the owner; its sections 7 to 18 and then the five extras
   follow. Then the jump's project 2,
   with a design of its own: co-op with height (on the wire, judged by the host),
   the bosses a jump makes easier
   retuned (the Warden first), and the test world as a training room off the
   hall for every player (looks, signs, a timer and best times). Left for later by the design: a crouch,
   air attacks and plunges, enemies that jump or climb, a sprint slide, wall
   jump or bounce pad, fall damage, slopes and hills (`floorAt` is where they
   go), a chase course, and blocks in the cave, the sewer, the Grove or the
   hall. TODO's Agility zone (rising platforms over a rising floor) can be
   built on it.
8. Hidden classes and joke classes. See `docs/ideas/joke-classes.md`. All
   three plaque classes are built. Still to come: the joke classes, quests on
   the plaques that open portals D to S to a class, and the in-game hunt that
   leads players to the hidden list of codes.
9. What remains of the bigger cave for two (`feat/coop-big-cave`, recorded
   above): retune `COOP_TWO` and the pack table once two people have played
   it. Their numbers are guesses.
10. What remains of the Warden for two (`feat/coop-warden-two`, recorded
    above): tune `WARDEN2` and the heal after a playtest with two people.
    The first things to judge are the fight's length, the dark, the grab's
    stagger loop and the grab at high ping. The wipe rule for an away player
    while the seal stands and the crush's throw through the Warden are known
    problems in `coop.md`.
11. A phone test failure older than the co-op lobby: `frontend/tests/t29.mjs` on
    four short phones. See the known problems in `coop.md`. Cause not
    investigated.
12. A flaky host check older than the co-op lobby: "nothing on the host
    hurts or moves a proxy" in `frontend/tests/coop-host.mjs` fails now and then (2 runs in
    400 on an idle machine, 1 run of 13 during the final review of the big
    cave, so the rate is not known). See the known problems in `coop.md`. Cause not investigated.
    A second flaky check, "rubble never traps it" in `frontend/tests/t25.mjs`, fails
    now and then and passes on a rerun (not seen in six runs on
    `feat/healer`). See the known problems in
    `crocodile.md`. Cause not investigated.
    `frontend/tests/coop-e2e.mjs` failed once in the run records sweep (its pages
    timed out waiting to hear each other) while another session was running
    browsers on the machine, and passed when run alone. Taken for load; not
    investigated further.
13. `ASK.exec` on the host kills any pinned enemy outright, the Warden for
    two included. It is older than `feat/coop-warden-two`, but breaking the
    Warden's hold now gives a stagger, and so an execution, on demand.
14. What remains of the score, the records and the library
    (`feat/score-combo`, `feat/run-records` and `feat/library`, recorded
    above): tune `SCORE` and the tier lengths after a playtest, and the
    owner's verdict on the library (the books' brightness, the table, the
    empty ledger). Then look at the room, the books and the lectern by hand,
    on a phone and with a pad. All three stages of the spec are built.
15. What remains of the Healer (`feat/healer` and `feat/healer-coop`, recorded
    above): judge the class's feel alone and with two people, then tune
    `HEALER`. Open items are the partner's guardian dash and block flash
    (not drawn), and the two known gaps in `feat/healer-coop`'s record.
16. Online play (`feat/online-phase0`, recorded above): the owner's Phase 0
    sessions and runs from `online-play.md`; then, as their results decide,
    the adaptive draw delay, and Phases 1 to 4 of the design (the room module
    and Node shell, the Durable Object shell with its spending ceiling, both
    pages as clients with reconnecting, and smoothness).
17. The character pipeline's Stage 2 (the other eight classes). Stage 1 is built
    and its phone measurement passed on 2026-12-02 (`characters.md`, "The phone
    measurement"), so Stage 2's plan is the next thing written, on Stage 1's
    budgets. Still the owner's: a verdict on the Tanker's looks (recorded above).
    Then Stage 3 (upright enemies) and Stage 4 (creatures), and the owner decides
    when `rigged` becomes the published default.
18. Stage 1's known gaps (`characters.md`, "Known gaps"): small faults in the
    reader, the asset step, the run-time, the tests and the harness that the
    reviews found and left, each with its file and what to do. Take the ones
    a Stage 2 task touches as it touches them. Stage 2 should also make these
    changes, which Stage 1 put off as it had one class: `RIG_CLIPS` and
    `RIG_FALLBACK` moved to a data file of their own once more classes come;
    `t50`'s `tankerMoves` derived from the class's tool rather than naming
    `trush`; `makeBody`'s UV remaps moved from `frontend/tools/assets/build.mjs` into
    `lib/texture.mjs`; Step 4's logic moved from `frontend/tools/assets/build.mjs` into
    `lib/clips.mjs`; the brows tinted; and the Tanker's five materials packed
    into fewer.
19. A spike on the Healer's Stillness (asked by the owner on 2026-12-08 and
    paused for a spike of its own). The owner's asks: the camouflage turned
    on by pressing or holding a button, not by standing still for
    `HEALER.stillT`; perhaps on a new Healer crouch that makes movement
    silent, to sneak up on enemies; and the hidden figure kept faintly
    visible, at about 5 to 10% opacity, not only the shimmer. Still to ask
    the owner: hold or toggle; what limits it once moving while hidden is
    allowed (a slow sneak alone, a focus drain or a time limit); and whether
    the crouch is the Healer's alone or every class's. Where it meets the
    code: enemies hear only through the rear wake radius in `enemyUpdate`
    (3 m walking, 7.5 m sprinting, `enemies.md`), which a silent crouch
    would turn off; the renderer has no alpha-blended mesh (`rendering.md`,
    the Healer's Stillness), so a see-through figure needs one first; and a
    crouch for every class would need its state on the co-op wire
    (`coop.md`), where the Healer's `veil` already goes.
