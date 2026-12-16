# Dev menu (`frontend/src/dev/10_dev.js`)

- Local builds only (see Rules of the build in `CLAUDE.md`). `devHost(loc)` is true for
  `file:`, for `localhost`, `127.0.0.1` and `[::1]`, and for `http:` on a private
  IPv4 address (`10.x.x.x`, `172.16.x.x` to `172.31.x.x`, `192.168.x.x`: four
  numeric parts and nothing else, so `10.evil.com` and `192.168.1.5.example.com`
  are refused, as is `https:`). The home-network case is for a phone on the
  same network as a plain build served from this machine. It is safe because
  every published page is a release build with no dev file: only a plain build
  served on a home network gains the menu. Only then does the
  dev file set `DEV` (`{ god, unlocked, tick }`) and `DF.DEV`.
- `let DEV = null` sits beside `UNLOCKED` in `06_game.js`. Core code reads it
  only as `DEV && ...`, so a release build behaves as if it were never there.
  Besides the places below, two more read it. `figsOn` (`07k_rig.js`): with no figure
  choice made, a dev build draws rigged figures and a release build blocks
  (`characters.md`, "The `figures` setting"). And the crowd branch of `render`
  (`07_render.js`, the enemy loop): `DEV && DEV.crowd` with `figsOn()` draws every
  upright enemy as the stand-in body (Stand-in crowd, below).
- The dev file runs after `boot()`, so it builds `#scr-dev` in JS (the
  template carries nothing), binds its own clicks, and pushes `"dev"` onto
  `SCREENS` and `MENUS`. It is the last tab of Settings (`zones.md`): the
  pane `#scr-dev` (class `tabpane`) is appended to `#scr-settings` and its
  trigger, "Dev" (`data-tab="dev"`), to `#setTabs`, so Q and E and a pad's
  shoulders reach it like any tab. `#btnDev` ("Dev menu") is appended to
  the main menu's `.row`, whose grid puts a fifth button alone under the
  other four (`zones.md`), and opens Settings on the Dev tab; the pause
  screen reaches it through Settings. Back, Esc and the pad's back button
  return as from any menu. The backquote key runs `devToggle()`: from play
  it pauses and opens the menu over pause, on the menu it goes back, and on
  any other screen it does nothing. A player who binds backquote to an
  action keeps the action and loses the shortcut. `devRender()` refreshes
  the menu's labels.
- **Unlock hidden classes** (`#devUnlock`, `devUnlockAll()`) puts every
  locked class in `DEV.unlocked`, which `classOpen` reads beside
  `UNLOCKED`. It is never saved; a dev class chosen and saved falls back to
  the first pickable class on the next load.
- **Enter a gate** (`[data-dev-gate]`, `devGate(gid)`) runs `enterCave`
  for any of the 24 `GATES`, a row to a rank with each gate's name,
  ignoring `archOpen`; a gate that is not built gets the cave (`GATE_GEN`,
  `zones.md`), the sewer and Glowcap Grove their own (`grove.md`). It clears nothing (`CLEARED` is
  untouched).
- **Big cave (co-op size)** (`[data-dev-big]`, `devBigCave(seed?)`) is the last
  button of E's row of Enter a gate. It runs `enterCave("cave", seed, true)`, the
  36-room cave a co-op pair gets, with no net, and sets `DEV.run` as
  `devGate` does. Without a seed the cave is random. It is for walking and
  looking at the big cave alone; a Return to base and the cave's gate give the small
  cave again, since only a co-op swap or this button passes `big`.
- **Jump to a boss** (`[data-dev-boss]`, `devBoss(gid, seed?)`, the list
  in `DEV_BOSSES`, by gate id: `cave`, `sewer` and `grove`, The Pale Mother) starts a fresh run at its last rest point, lit and made
  the checkpoint, facing `world.boss`. Seeds 1 to 12 of the cave and the sewer all have a
  rest point before the boss; a cave with only one would start at arrival.
- **Pale Mother stage** (`[data-dev-stage="1".."4"]`, `devMotherStage(n)`)
  sets her at the start of stage n to look at a stage and its trip without
  fighting down to it. Her `step` resets her at once while the player is
  outside her chamber (`!G.inBoss`), so it first puts the player 8 m (else 6,
  else 4) from her on open floor with a line to her, facing her, then calls the core
  `motherStage(n)` (`d-enemies.md`), and plays. With no living mother (in
  the hall, or another gate's run) it starts her run first as Jump to a boss
  does, and it makes whatever run it acts on the dev run (`DEV.run`), so
  nothing is saved. It returns her phase after, or 0 with no heart glade
  that has her or no clear spot near her (the player is then not moved). `DF.DEV_BOSSES` and `DF.devMotherStage` are exported
  (`t43`).
- **Stand-in crowd** (`#devCrowd` "Stand-in crowd: on" or "off", `devCrowd(on?)`, on
  `DF`) sets `DEV.crowd`, off on each load and never saved. While it is on and figures
  are rigged, `render` draws every upright enemy (`RIG_UPRIGHT`) as the stand-in body
  walking `z_walk`, for the frame test to measure a crowd of rigged figures
  (`characters.md`, "The stand-in crowd"). Core names nothing of it but `DEV.crowd`. The
  button sits beside Frame test.
- **Gate menu** (`#devPick` "Gate menu: on" or "off (random)", `devPick(on?)`, on
  `DF`) sets the core `HUB_OPT.pick` (`03b_hub.js`, `zones.md`), on at each load and
  never saved. Off, a portal asks the old question, Enter (a random open gate of its
  rank) or Stay out, as the scattered portals of a bigger world are to. The button sits
  beside Stand-in crowd (t26).
- **Jump** (`#devJump` "Jump: on" or "off", `devJumpFlip()` in
  `frontend/src/dev/30_jump.js`) flips the core switch with `setJump()` (`09_main.js`,
  `height.md`) and redraws the menu's labels. The switch is core and on in every
  build, release too, unless the address says `jump=0`; it is never saved. The
  menu draws its labels again each time it shows (a `MutationObserver` on
  `#scr-dev`), as a test or the address may change the switch while it is
  closed.
- **Test world** (`[data-dev-course]`, the row under Jump, also in `30_jump.js`):
  "Test world" and one button for each course of `genCourse()`, by its name.
  `devCourse(id = null, world = "course")` (on `DF`) runs the core `enterCourse(id, world)`, the course's pad
  or the middle with none, and plays (`height.md`, "The test world"). The zone
  records nothing, so it sets no `DEV.run`. It works with the jump switched off too.
- **Obstacle Yard** (`[data-dev-world="yard"]`, the row under Test world): the same for the
  Yard (`genYard()`, `height.md`, "The Obstacle Yard"), with a button for each course it has.
  The buttons come from the world's own list, so a course built gets its own (t73).
- **Lava Tower** (`[data-dev-tower]`, the row under Obstacle Yard): the foot, and a button for each
  entry of `TOWER_SECTIONS`, which begins at that section's landing. `devTower(at = 0)` (on `DF`)
  runs the core `enterTower({ at, practice: true })` and plays: every one is a practice, the foot's
  too, so it is never kept (`height.md`, "The Lava Tower"; t76). God mode switched on in a climb
  begun by the doorway ends it as unfinished, and what is climbed from then on is not kept.
- **Tuning** (the rows under Lava Tower, `frontend/src/dev/30_jump.js`): a minus, the number and
  a plus for each of seven numbers of `JUMP` (`JUMP_TUNE`): `h` 0.05, `air` 0.05, `steer` 1,
  `late` 0.02, `early` 0.02, `reach` 0.1 and `climb` 0.05, each with its range, and seven of
  the moves' (`MOVE_TUNE`, rows `[table, key, step, least, most, what]`, the table named by a
  string and found in `MOVE_TABLES`, so core never names this file): `WALLRUN.t` 0.1 (0.3 to
  2), `WALLRUN.push` 0.5 (1 to 10), `WALLRUN.fallV` 0.5 (3 to 14), `ROPE.pump` 0.5 (0 to 20),
  `ROPE.maxA` 0.05 (0.3 to 1.4, kept under the quarter turn so a swing never goes over the
  top), `ROPE.hop` 0.25 (0 to 8) and `JUMPPAD.h` 0.25 (1 to 10). Then a line of the values
  (`devTuneText()`: `h 1.3, air 0.7, ..., climb 0.45, WALLRUN.t 1, ...`, the jump's seven
  then the moves', a moved one marked with `*`) to send back and "Reset the numbers", which
  puts both back. A move's number is named `TABLE.key` on the screen, in the line and for
  `devTune`. `devTune(id, dir)` (on `DF`) moves one a step at once, within
  its range, and returns it (`null` for an id not listed); `devTuneReset()` and
  `devTuneLoad()` are on `DF` too. **Unlike the rest of the menu this is saved:** the values
  that differ from the core's, the jump's under `dungeon-raze.jumptune` and the moves' under
  `dungeon-raze.movetune` (an object keyed `"WALLRUN.t"`) in localStorage, read at every
  load (`devTuneLoad`: the core's numbers first, then the kept ones that are numbers in
  range; anything else is ignored) inside the `devHost` check, so only a local page reads
  it. Core never reads it and a release build has no dev file, so no tuning reaches a
  published page (`t26-build` looks for `jumptune` and `movetune` there); a co-op run has the jump off, and
  every height rule asks `jumpOn()`, so the numbers are not used there. A page with no
  storage keeps a change for that page only. t61 tests the jump's seven (`height.md`) and t26 the
  moves' seven: a stepper for each, a step at once, a reload, bad kept data, the reset and the line.
- **Frame test** (`#devFrame` "Frame test (about 130 s)", `devFrameTest(opts)`,
  `devFrameScene(name)`, `frameStats(ms)`, `DEV_FRAME_SCENES`, all on `DF`; the
  button and the table `#devFrames` are under Unlock hidden classes and God mode) times frames in four
  fixed scenes to take a baseline on a phone: `hall` (`enterHub`), `cave`
  (`enterCave("cave", 99)`), `big` (the same seed, `big`) and `course`
  (`enterCourse("tower")`: the test world, the player at the tower's pad, its foot,
  looking along its lane, with no enemy and no god mode; the jump need not be on).
  `DEV_FRAME_SCENES` lists them in that order. In a cave
  `devFrameScene` sets `DEV.run`, turns god mode on and stands the player on the
  node of `world.path` with the most living enemies (neither `dead` nor `gone`)
  within 25 m, facing their mean position. `devFrameTest({ secs = 30, settle = 3,
  scenes, files = 10 })` plays each scene, waits `settle` seconds, then collects the gaps
  between the timestamps of its own `requestAnimationFrame` chain for `secs`
  seconds (it does not hook the core frame loop, and `G.manual` does not stop
  it). A row is `{ scene, enemies, near, tris, draws, figTris, skinDraws, hidden,
  paused, late, failed, n, med, p95, min, max, jsMed, jsP95, standMin, standMax,
  sNear, sFar, upMax, bare, skinned }` (`frameStats`: shortest,
  median and 95th percentile from a sorted copy, to 0.1 ms; an empty list reads
  `null`, shown as a dash). The table has a column for each but `max`,
  `skinDraws` and the flags: the shortest gap shows which refresh cap was in
  force, and `near` shows that two runs stood in the same crowd. `tris`, `draws`,
  `figTris` (Figure tris, the skinned figures' share of `tris`) and `skinDraws`
  come from `R.stats` on the last frame measured, not an average, and a row that
  saw no frames shows a dash for them. **Script ms** is `jsMed / jsP95`, the median
  and 95th percentile of `R.stats.js` read at each timed frame: the wall time of
  the core loop's whole `frame()` call (simulation, render and HUD), which is not
  capped by the refresh, so it shows how much of the frame the page's own work
  takes where the gaps read only the refresh period. **What each row drew**, kept
  over its timed frames (`devFrameDrew`, read after each frame): the stand-ins
  queued (`RIG_STAT.near + far`; `standMin` and `standMax`, and the last frame's
  `sNear` and `sFar`), the most upright enemies in view (`upMax`, counted as
  `render` picks them), the frames with some in view and no stand-in (`bare`), and
  whether the player was skinned in every one (`skinned`: the frame test is solo,
  so skinned draws beyond the stand-ins' one a mesh are the player's). The
  **Stand-ins** column is `near+far` (`12+3`) when every timed frame drew as many,
  `min-max` when they varied, a dash when none. **With rigged figures**
  (`figsOn()`) a scene is timed only once its files are in: after entering it the
  test waits for the scene to be drawn once (two animation frames, so its figures
  have asked for their files, or the time limit if the tab gets no frames), then
  while `ASSETS.pending()` is above 0, at most `files` seconds (10; tests shorten
  it); a scene whose files are still coming then is not timed, its row has
  `late: true`, no frames, and "(files not ready)". A row a file of which failed (`ASSETS.want` reads
  `"failed"` for the look's body or clips, or for the stand-in's where an upright
  enemy was in view: `devFrameFailed`) is timed, since its block numbers are true
  numbers, and marked `failed: true`, "(files failed)". **The last line is derived
  from the rows** (`devFrameSum`, on `DF`), never from the settings: `figures
  rigged` only if the player was skinned in every timed frame of every row that saw
  frames, else `figures blocks`; `crowd on` only if every row with upright enemies
  in view drew a stand-in in each such frame (`bare` 0), else `crowd off`; a dash
  when no row can say (the hall has no upright enemy and says nothing of the
  crowd). When the drawing was not what was asked for it says so: `figures blocks
  (rigged was asked for: files failed, late, or no look for this class, or the
  skinned draw failed)`, `crowd off (on was asked for: no stand-in was drawn: files
  failed, late, or figures blocks)`, or `crowd – (on was asked for: no upright enemy
  in view)`. **A late row is named at the end** (`; files not ready in cave, big,
  not timed`), and then the crowd's dash never says "no upright enemy in view":
  a crowd that could not be measured is not a crowd that was absent. The upright
  enemies counted are `rigStandIn`'s (`07k_rig.js`), the same test `render` draws
  stand-ins by. `DEV.frames` keeps the
  settings asked for in `asked` (`{ figs, crowd }`) and the derived ones in `figs`
  (`"rigged"`, `"blocks"` or `null`) and `crowd` (`true`, `false` or `null`). A hidden tab gets no frames, so a timer ends the run after a second
  of silence while the tab is hidden, and the row says `hidden: true` and
  "(tab hidden)". A row with `paused: true` ("(paused)") had `G.state` other
  than `"play"` on a measured frame: a phone pauses on portrait, blur, leaving
  fullscreen, Back and the pause button, `play()` returns silently in portrait,
  and a paused frame skips `update`, so such a row reads faster than the
  truth. Throw it away and run again. The test remembers `DEV.god` when it
  starts and restores it at the end on every path (a cave scene turns it on
  itself). It ends in the hall, keeps `{ rows, dpr, w, h, ua, build }` in
  `DEV.frames` (build is `COOP_BUILD`), fills the table (`devFrameShow`, on
  `DF`), and opens the dev screen over pause. A frame test started from inside
  a real run abandons that run, as any dev jump does. A second call while one
  runs returns `null`. Nothing is saved (god mode and `DEV.run`). Run `t26`
  for it, and `t52` with `FIGS=rigged` for the crowd and a rigged scene; the
  phone baseline is in `characters.md`.
- **Nothing is saved.** `devGate` and `devBoss` set `DEV.run` to the world
  they built (kept through `respawn`, which keeps the world), and
  `DEV.noSave()` is true for that world or while god mode is on. **A run in
  which god mode was ever on saves nothing**, though it is switched off
  before leaving: `devGod(true)` and every `DEV.tick()` with it on set
  `DEV.runR = G.run`, so that run stays the dev run (below) to its end. `DEV.run`
  is an accessor: setting it also keeps that world's `G.run` in `DEV.runR`
  (the world itself in `DEV.runW`), and `noSave()` is true while `G.run` is
  that run too. That is for the run's record: `newRun` and `enterHub`
  build the next world before `resetRun` calls `runEnd`, so by then only
  `G.run` still names the dev run. Core reads `DEV.noSave()` in three
  places: `bossFell` skips `clearGate`, so a dev kill opens no gate for
  good; `runEnd` writes no run record (`score.md`); and `runAtStake` is
  false, so the leaving question is not asked of a dev run.
- **Co-op alone, with lag** (`#devCoop`, `frontend/src/dev/20_lagdial.js`, the lag
  dial in `coop.md`). `coopSolo(o)` (`DF.coopSolo`) runs a co-op run alone
  against a host stepped on the page. Besides the link's `ping`, `jit`,
  `loss`, `rnd`, the scripted `mate`, `before`, `tamper` and `save`, it
  takes `hub` (the host starts in the co-op hall; `seed` is then the first
  trip's) and `pid` (2: this page is the friend and the scripted player is
  the host's page, pid 1, which the returned `mateAsk(name, ...args)` can
  have travel) and `two` (the host's cave is a dungeon for two, whoever is
  in it) and `enter` (false: the page is not let in, `coopEnter`, as one
  still on the room screen). Without `save` the dev run follows it from world to world.
- **Warden for two, alone** (`[data-dev-w2]` "Fight", `[data-dev-w2p="2"]` to
  `"4"` "Phase 2" to "Phase 4"; `devWardenTwo(seed?)`, `devWardenPhase(n)`,
  `devWardenRun()`, all on `DF`). Fight runs `coopSolo({ two: true, mate:
  "fight" })` (a random cave for two without a seed), then stands this player
  at `sealDoor(world)` (the door spot, 9 m from the chamber's centre on the
  route in, inside the ring the seal will lay) and the scripted player 1.6 m
  to its right, lights the last rest point and makes it the checkpoint, as
  `devBoss` does, and returns the run. The link `coopSolo` makes carries
  `solo = true`, which is how Fight tells its own run from a real room. **A
  room with a real friend, or one being joined, is never torn down:** Fight
  starts nothing and `#devW2Msg` on the dev screen says so; only a run
  `coopSolo` made is replaced. A Phase button calls `host.phase(n)` on the
  run and returns to play (a roar, and at 4 the seal and the dark, as a real
  hit does it); it does nothing with no live run, or once the Warden is in
  that phase or later, and stays on the dev screen when the phase did not
  rise to it (`host.phase` returns `null`: outside its chamber `hpFloor`
  holds it at phase 3). `devWardenRun()` is the run while the page is still in
  it, else `null`. Nothing is saved (`DEV.run` follows the run, as with the
  lag dial). The pause menu's Exit and `enterHub` end the room, so `NET` is
  `null`, the link closed and `G.seal` `null` afterwards; Return to base in a
  co-op run goes to the co-op hall, as it does for a real pair. A wipe takes
  the seal down and the room goes on, as in any co-op run.
- **God mode** (`#devGod`, `devGod(on?)`) sets `DEV.god`, off on each load
  and kept through world swaps. `hurtPlayer` still runs the dodge (and
  perfect dodge), parry and block branches, so plates can be parried back;
  a block adds no guard posture and costs no chip, and any hit past them returns `"none"`.
  `grabPlayer`, `rootPlayer` (a root crawler's snare, `player.md`),
  `blotPlayer` (the Grove's ink blots, `grove.md`) and `tripSpike` (the Pale
  Mother's burst, `d-enemies.md`) refuse, and `DEV.tick()`
  at the end of `update` keeps health, heals (3), tool charges and
  focus (100) full and guard posture at 0. `#devBadge` ("GOD") shows at the top of the screen while
  it is on. A new way of hurting, holding, rooting or blotting the player
  must go through those four functions, as it already must.
  Run `frontend/tests/t26.mjs` after any change to it:
  `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t26.mjs node frontend/test.mjs hub`.
