# Working notes for DungeonRaze

`README.md` says what the project is and how to build it. This file holds what
every change needs. The detail is in `docs/notes/`, one file per system.

## Read before you change code

**Read the notes file for every system you touch, before editing it.** They hold
rules the code does not show and breaking one is usually silent. `06_game.js`
holds many systems: pick by what you are changing. Each file also holds its
own tests in detail, recipes and known problems. When you hand work to a
subagent, name the notes files it must read.

| Changing | Read (`docs/notes/`) | Run |
| --- | --- | --- |
| Renderer, shaders, materials, sprites (`02`, `07`) | `rendering.md` | t9, t11, t22, t35 |
| Cave generation, the field, collision, sight, routes, rock, water (`03`) | `world.md` | t5, t12, t20, t22 |
| The big cave (`genWorld` with `big`) | `world.md` | t31, t22 |
| The sewer: layout, water, pillars, pieces, dressing, spawns (`03c` to `03e`) | `sewer.md`, `world.md` | t22, t23, t24 |
| Hall, its portals and the gate's menu, gates, run and reset, game state, main menu, screens, the leaving question (`03b`, `06`, `09`); **recipe: add a gate** | `zones.md` | t8, t9, t22, t30, t34, t35, t43, t79 |
| Dev menu, god mode (`frontend/src/dev/10_dev.js`) | `dev-menu.md` | t26, t26-build |
| Actions, bindings | `input.md` | t16, t18 |
| The jump and height: the switch, its keys and their save, `JUMP`, the player's jump, fall and ledge grab, and their camera, shadow, poses and sounds (`06i_height.js`, `07_render.js`, `09_main.js`, `frontend/src/dev/30_jump.js`); blocks and a world made of them (`03h_blocks.js`, `06j_course.js`); the air moves, the wall run, the rope and the jump pad (`06k_airmove.js`, `06l_wallrun.js`, `06m_rope.js`, `07m_moves.js`); the test world and its courses (`03i_course.js`, `06j_course.js`, `07l_blocks.js`); the obstacle pieces (streams, falling stones, doors, hazards) and the Obstacle Yard (`03j_yard.js`, `06n_pieces.js`, `07n_pieces.js`); the Lava Tower, its saved climbs and their ledger at a lectern (`03k_tower.js`, `06o_tower.js`, `06p_climbs.js`, `07o_tower.js`, `08i_climbs.js`, with `08f_ledger.js`'s shared parts); how high enemies' attacks and the player's reach, and bodies solid in height; enemies on their own level among blocks, and cover; the classes' moves among blocks and over gaps | `height.md`, `world.md`, `zones.md`, `input.md`, `controller.md`, `dev-menu.md`, `touch.md`, `rendering.md`, `player.md` for the jump and fall, `enemies.md` for attacks, levels and foes posted behind a door, `d-enemies.md` for hooks, and `hidden-classes.md` for mines, bombs, Blink, Grapple, rifts, Drop and the cave-in | t54, t55, t56, t57, t58, t59, t60, t61, t62, t63, t64, t65, t66, t67, t68, t69, t70, t71, t72, t73, t74, t75, t76, t77, t78, t79, t50, t50-sheet, t10, t12, t24, t6, t20, t21, t33, t36, t9, t11, t35, t13, t16, t17, t18, t22, t26-build |
| Touch layout and controls (`08b`, `08c`) | `touch.md` | t13, t14, t15, t19, t55 |
| Controller (`08d`) | `controller.md` | t16, t17 |
| Player states, damage, holds, wading; **recipes: add or tune a move, add a class**; the Healer (Mend, guardian, Stillness) | `player.md` | t6, t36 |
| Score, combo, the meter (`06a`); run records (`06e_records.js`) and the ledger (`08f_ledger.js`); the score block of the HUD (`08_hud.js`), its phone row (`08b`, `08c`) and the score on the wire (`06c`, `07c`) | `score.md`, and `touch.md` or `coop.md` for the last two | t33, t34, t6, t35 |
| Plaques, codes, unlocks, Enforcer, Sapper, Riftwalker | `hidden-classes.md` | t6, t18, t19, t20, t21 |
| Enemy AI, bound, hidden, safe and aloft enemies, name tags, the dummy; **recipe: add an enemy** | `enemies.md` | t10, t11, t12, t24 |
| Behaviour hooks, rat, drowned, brood mother, bloater, eel, siren, grabber (`05b`, `06b`, `07b`) | `d-enemies.md`, `enemies.md` | t23, t24 |
| Glowcap Grove: its layout, dressing, blots and enemies, the Pale Mother and the bad trip (`03f`, `03g`, `05c`, `05d`, `06f`, `06g`, `06h`, `07d`, `07e`, `07f`, `08g`, `08h`) | `grove.md`, `d-enemies.md`, `enemies.md`, `rendering.md` | t22, t37, t38, t39, t40, t41, t42, t43 |
| The crocodile boss and its cavern | `crocodile.md`, `d-enemies.md`, `enemies.md` | t25 |
| Co-op, the host copy, the wire, the room screen, `relay/` (`06c`, `06d`, `07c`, `08e`) | `coop.md`; `relay/README.md` for the relay | coop-\*, t27, t28, t29, t44 |
| The Warden for two (`WARDEN2`, its phases, attention, aftershock, grab, seal) | `coop.md`, `enemies.md` | coop-warden, t32 |
| Online play: the link log, the host module, the room spike, Phase 0 sessions (`07g`, `tools/`, `spike/`) | `online-play.md`, `coop.md` | coop-\*, t26-build, t27, t28, t29, t44 |
| Figures as the simulation sees them, the `FIGS` seam, the frame test | `characters.md` | t45, t26, t26-build |
| The `figures` setting, the model files and the asset step (`frontend/tools/assets/`, `frontend/assets/`), the reader, the skinned draw, clips, the rigged Tanker and the stand-in crowd (`07h_clip.js` to `07k_rig.js`); **recipe: add a clip for a move** | `characters.md`, `rendering.md`, `dev-menu.md`, `frontend/tools/assets/README.md`, and `coop.md` for the host copy | t46, t47-assets, t48-gltf, t49-clip, t50, t50-sheet, t51, t52, t53, t26-build |
| The backend (not built yet): Neon, Hyperdrive, the API Worker, deploys and backups; **runbook: set it up** | `backend.md` | |
| Planning: project history, per-branch record, backlog | `status.md` | |

**Keeping the notes.** Put what you learn or change in the system's notes file,
in the same commit as the code. Change this file only for a rule that holds
everywhere, a new notes file or a change of status. A new system gets its own
notes file and a row above.

## Where the project stands

- A playable combat spike. Nearly everything is checked by automated tests and
  screenshots only; no human had reported on feel when this was written.
- The owner wants a hack-and-slash with Soulslike and God of War style combat,
  set mostly in cave systems so that little art is needed. The inspirations are
  Solo Leveling, Jujutsu Kaisen, Attack on Titan and Ghostwire Tokyo. Names,
  characters and signature moves from those series are deliberately not used.
- The shadow-necromancer class (raising killed enemies) was dropped by the
  owner. Do not reintroduce it unless asked.
- Built: the hall with six portals, E to S, each asking which of its rank's
  dungeons to enter (a scrollable menu of the rank's gates, Random and Stay
  out; 24 gates in `GATES`, three built), and a library off it. E's portal
  leads to the cave (the Warden) and the sewer (seven enemy types, Old
  Sluicejaw), both E gates. A higher rank's portal opens
  once any gate of the rank below is cleared and the rank has a built gate,
  so D stays sealed until a D gate is live. Glowcap Grove, the first D gate,
  is built and live (`feat/glowcap-grove`, `feat/pale-mother`: 25 glades of
  glowing caps, ink blots, seven enemy types of its own and, in its heart
  glade, the Pale Mother, a boss of four stages whose spores give a bad
  trip). Clearing any E gate opens D's portal to it, and it is solo only.
  The twist layer is next, then the rest of the roster. Six base classes (the Healer too,
  solo and in co-op) and three hidden ones, touch, controller, dev menu, main
  menu and two-player co-op. A co-op room meets in the hall, the two travel
  through E's portal to the cave together and back, and a cave entered by two is a
  much bigger cave (36 rooms, drawn in pieces) and harder, and its Warden is a
  harder fight of four phases (it hunts whoever hurt it most, an aftershock
  follows each slam, a grab only the other player can break, and a last phase
  that seals the chamber and puts the lights out). In co-op only the cave
  opens, as the sewer is not built for two. A rank's table
  (`RANK_SCALE`) makes D's enemies harder and its dungeons bigger; ranks
  carry no rewards yet.
- A score and a combo in the caves: a hit pays the health it takes, a kill
  pays a bonus once, each attack in a combo builds a multiplier that doubles
  at each tier, and a meter that drains in a fight takes it down a tier when
  empty. A hit on the player breaks it. It shows on the HUD, as one row on a
  phone, and in co-op each page scores its own player and shows the other's.
  Every number is a guess. Run records, the ledger and the library are built:
  a cleared run is saved when it is left, and leaving a run with the boss
  alive asks first. A library off the hall holds a book on its gate's shelves
  for every recorded run, and its lectern opens the ledger.
- The character pipeline's Stage 1 is built (`feat/rigged-tanker`): an asset
  step that makes model files from free packs, a reader, a skinned draw and a
  clip player, the Tanker drawn as a rigged body with its gear on sockets and
  clips fitted to its moves, and a dev switch that draws the upright enemies as
  a stand-in crowd. The `figures` setting picks rigged or block figures: a plain
  build (which carries the dev menu) draws rigged and the published page still
  draws blocks.
- The jump is built (`feat/jump`) and on the published page (`feat/jump-live`,
  which the owner asked for to test it on a phone away from home): a jump and a
  ledge grab, solid blocks a world can hold, height that counts in a fight both
  ways, enemies that keep to their own level and take cover, the classes' moves
  among blocks, and a test world of eleven courses, opened from the class
  screen or by a doorway in the hall, which has one to the Lava Tower too. Built on `feat/air-moves`: a wall run, a rope swing and jump pads for
  every class, with the last three of those courses (`height.md`, "Air
  moves"). Built on `feat/obstacle-pieces`: parts that stream, fall, open, hit or
  blow, and the Obstacle Yard, a second world with five courses of them, through
  a doorway in the test world. The owner has played the moves and the Yard: "tested
  and it feels good" (2026-12-15), without saying on what, so the numbers stay first
  guesses for whichever of keyboard, controller and phone it was not. The steppers for
  them are in the dev menu only, and a co-op run has the jump off. Project 2 of
  `docs/superpowers/specs/2026-12-10-jump-and-height-design.md` comes after.
- The Lava Tower's first pull request is built (`feat/lava-tower`): a world of its
  own through another doorway in the test world, six sections of those moves and
  obstacles wound round a core, lava that rises from each landing, faster in each
  section, checkpoints, a timer, climbs kept on the device and a ledger of them at a
  lectern. No class abilities, no score and no co-op in it. Every number of it is a
  first guess: the owner has not played it, and the test driver climbs it in about
  2 minutes (`height.md`, "The Lava Tower"). Sections 7 to 18 are the next pull
  request, once the owner has played these.
- Next: Stage 2 of the character pipeline (the other eight classes). Stage 1's
  phone measurement passed on 2026-12-02 with the Tanker rigged and the crowd
  on (`characters.md`, "The phone measurement"), and the owner's verdict on the
  Tanker's looks is still to come, and so are those on the jump's own questions
  (`status.md`, `feat/jump`) and on the Lava Tower (`feat/lava-tower`). Then the owner's verdict on the combat and a
  playtest of co-op with two people (every number of the Warden for two,
  `WARDEN2`, is a first guess), then widening the game with several agents in
  parallel. The detail and the backlog are in `docs/notes/status.md`.

## Rules of the build

- The page project lives in `frontend/`: the sources, the template,
  `assets/`, `build.mjs`, `test.mjs`, `tests/` and `tools/`. The backend gets
  `backend/` beside it. `relay/`, `spike/`, `backend-prototype/`, `docs/` and
  `reports/` stay at the root, and so does `package.json`. Every path written
  in a doc or a comment is from the repository's root (`frontend/src/06_game.js`),
  and every command is given as it runs from there.
- `node frontend/build.mjs` after every source change. The page that runs is
  `frontend/dist/index.html`, and it is not committed. A push to `main` builds it
  with `--release` and publishes it to GitHub Pages
  (`.github/workflows/pages.yml`).
- `frontend/src/dev/*.js` (the dev menu) is appended after `frontend/src/*.js`, and only when
  `--release` is not passed. **Every published copy of the page, on GitHub
  Pages or the hosted single page, is built with `--release`;** a plain
  build is for this machine, and for the owner's
  own phone on the home network (the dev menu's frame test). Nothing outside `frontend/src/dev/` may name anything
  declared there; core code reads `DEV` alone, which stays `null` in a
  release build. `node frontend/tests/t26-build.mjs` checks both builds.
- Every build, release included, also embeds the co-op host copy, the files
  matching `^0[1-46]` (`01` to `04` and `06`, not `05`, the figures) as the
  string `COOP_HOST_SRC` (see `docs/notes/coop.md`),
  and writes it as the ES module `frontend/dist/host.mjs`. Those files
  must load in Node and in a Worker: no DOM, no `window`, nothing at top
  level that touches the screen. Co-op is core, not dev: only the lag dial
  is in `frontend/src/dev/`. A name from a file of `05` or of `07` on that the host
  copy holds must never run there; `frontend/tests/t26-build.mjs` fails on any such name not on
  its `HOST_MAY_NAME` list, which says why each one cannot run. The reader, the
  skinned draw, the clip player and the rig (`07h` to `07k`) are page code and
  never run there.
- `frontend/assets/` (the model files) is committed. It is written only by `npm run
  assets` (`frontend/tools/assets/`), from raw packs that never enter the repo
  (`frontend/vendor/packs/`, git-ignored), and every raw file it reads is CC0 and listed
  in `frontend/tools/assets/sources.json`. Never edit a file in it by hand:
  `npm run assets -- --check` exits 0 when it is as the step makes it. Every
  build, release included, copies it to `frontend/dist/assets/` beside the page, and the
  page fetches it only when figures are rigged (`characters.md`). The game's
  run-time code still has no dependency. Only `frontend/tools/assets/` may import npm
  packages, each pinned to an exact version.
- Every build also stamps `COOP_BUILD`, 8 hex characters of a hash of the
  core sources (`frontend/src/*.js` in order, not `frontend/src/dev/`), declared before the
  sources in the page and in the host copy. A dev and a release build of the
  same sources carry the same stamp, and any change to a core source changes
  it, so nobody has to remember to bump anything: a co-op host refuses a
  page of another build. `COOP_V` is only the wire's own version.
- All `frontend/src/*.js` files are concatenated into one function scope. There are no
  imports or exports. Declare a name once across the whole of `frontend/src/`.
- No dependencies, no network requests at run time except Google Fonts, the
  model files of `frontend/assets/` from the page's own site (only when figures are
  rigged) and the co-op relay, which is opened only when a player hosts or joins. The
  game is also published as a single hosted HTML page whose content policy
  blocks loading models, images or data from other sites, so keep everything
  generated in code or inlined. That page cannot play co-op: the room screen
  tells it to play on the Pages site. On 2026-12-01 the owner retired the
  single hosted page and the no-dependency rule for the full build (see
  Online play below); both still hold for the page as it is published today,
  until that build replaces it.
- Pointer lock, fullscreen and audio must start from a click or key handler,
  and a refusal must be caught. `G.noLock` is the fallback when lock is denied.

## Conventions that are easy to get wrong

- **Axes:** the ground is the XZ plane, Y is up, units are roughly metres.
- **Facing:** an angle `yaw` means forward is `(sin yaw, 0, cos yaw)`. Use
  `Math.atan2(dx, dz)` to get the yaw from one point toward another.
- **Right-hand side:** with forward as above, right is `(-cos yaw, 0, sin yaw)`.
  A figure faces its local +Z, so its right arm sits at negative X.
- **Node transforms:** `Nd` composes translate, then rotate Y, X, Z, then scale.
  Only leaf nodes that carry a mesh should have non-uniform scale.
- **Limb rotation:** a limb hangs along -Y from its pivot. Negative X rotation
  swings it forward, positive swings it back. Positive Z rotation moves a
  hanging limb toward +X.
- **Colour:** `hexc(0xRRGGBB)` converts to linear RGB. World vertex colours are
  stored square-root encoded in bytes and squared in the shader. The alpha byte
  is a glow amount, used by crystals.
- **Minimap:** it is mirrored in X on purpose so left and right match the
  camera.

## Rules that hold everywhere

Each is explained in the notes file named.

- All damage to enemies goes through `hitEnemy`, to the player through
  `hurtPlayer`, holds through `grabPlayer`, and roots through `rootPlayer`.
  (`player.md`)
- A new way of hitting or targeting an enemy must skip a falling, hidden or
  aloft one and respect `safe`, and a new way of killing or moving one must
  respect the training dummy. (`enemies.md`, `hidden-classes.md`)
- Every move of an enemy goes through `eStep`. (`enemies.md`)
- Behaviour only one D type has is a hook in `EBEH`, not a branch in
  `enemyUpdate`. (`d-enemies.md`)
- Rubble is only ever a change to the field, and water is read only through
  `waterAt` and `bodyAt`. Readers get no rubble or zone checks. (`world.md`)
- Height is asked only through the functions of `03h_blocks.js`,
  `06i_height.js`, the air moves' files (`06k_airmove.js`, `06l_wallrun.js`,
  `06m_rope.js`), `06n_pieces.js` and `06o_tower.js`: every comparison of heights goes through
  one of their band helpers (`sameLevel`, `bandMeets`, `bodyIn`, `atLevel` and
  the rest), never by hand, and the floor is never assumed to be at 0. Outside
  those files and `06j_course.js`, `w.blocks` is read only as a fast path for a
  world without blocks (`w.blocks.length`), to draw the blocks, to pick
  those near the camera or for the door a spawn names. (`height.md`)
- Every world generator returns the same shape. Seeded generators draw in a
  fixed order, and t22 holds hashes of the results. (`world.md`, `sewer.md`)
- New per-run state is cleared in `resetRun()`, and in `respawn` too if it must
  not outlive a death. (`zones.md`)
- Game code reads input with `held(action)` and `hit(action)`, never raw codes.
  (`input.md`)
- Touch positions come only from `touchLayout`. (`touch.md`)
- With `DEV` and `NET` both `null` the game is the plain single-player game.
  Core reads them only in the places the notes list. (`dev-menu.md`, `coop.md`)
- **Never commit a plain plaque code**, in source, tests, comments, commits or
  docs. (`hidden-classes.md`)

## Testing

Run the scripts in the table above for what you changed; how to run each one,
what it checks and which screenshots to look at are in the notes file. The
README's test table says in a line what each script checks. The usual form is
`node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t6.mjs node frontend/test.mjs <mode>`, the mode
being `smoke` (enters a cave), `hub` (the hall) or `title` (the main menu).
The harness serves `frontend/dist/` over http, since a page on `file:` cannot fetch
`frontend/assets/`. `FIGS=rigged` draws rigged figures (blocks if not given) and
`FILE=1` opens the page from `file:` as it once always was; `t29`, `t30` and
`t51` run with `FILE=1`. Every build has the jump on, but the harness opens
it with `jump=0` (the game without it) unless `JUMP=1` is given, which `t54`
to `t79` need, and `t50` and `t50-sheet` for their jump steps, which pass as
skipped without it (`height.md`).

- `window.DF` exposes the internals to tests. Set `DF.G.manual = true` to stop
  the frame loop from advancing the simulation, then call
  `DF.sim(seconds, eachStep)` to run it at a fixed 60 steps per second.
  Returning `false` from `eachStep` stops early.
- Simulate input by setting `DF.keys[DF.BIND.fwd] = true` or
  `DF.taps[DF.BIND.light] = true`.
- `DEVICE=<id> node frontend/test.mjs smoke` runs the page as a phone or tablet from
  `frontend/tests/devices.mjs`: its viewport and pixel ratio, touch on, fake insets, and
  play started by a tap. It exposes `__touch(type, points)`, which sends real
  touches through the Chrome DevTools protocol, and `__viewport(w, h)`.
  `node frontend/tests/touch-all.mjs <script>` runs a script on every device in turn and
  prints one line each.
- Headless Chromium needs these flags for WebGL:
  `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`.
  Rendering is slow there, a few seconds per screenshot, which is why tests
  drive the simulation directly instead of waiting in real time.
- A test step that returns an object with a `pass` value other than `true`
  fails the run with exit code 1.
- Screenshots are the only check on how things look. Take them; do not assume.

## Decisions already made, with reasons

- **Browser, not Unreal.** The owner considered Unreal for a commercial release
  and then chose a browser build to play sooner.
- **Own renderer, not Three.js.** The workspace it was built in could not
  download libraries, and a dependency-free page can be tested headlessly and
  hosted anywhere.
- **Primitive-built characters.** The hosting page cannot load outside models,
  and this kept the repo free of binary assets. Since Stage 1 of the character
  pipeline the only binaries are the generated files of `frontend/assets/` (Rules of
  the build), and block figures remain the published default.
- **Healer class.** It was left out at first, as it had no role in a solo
  game. The owner asked for it on 2026-11-29 and it was added with a mace,
  a force field, Mend, a guardian spirit and Stillness. Its co-op (stage 2,
  `feat/healer-coop`) is built: it is pickable online, Mend reaches the
  partner, and the guardian and Stillness work against the host's enemies.
  (`player.md`, `coop.md`)
- **Gate rooms.** A rank is a room of gates, not one gate. The cave and the
  sewer are both E gates, and a gate is a thing of its own (`GATES`), not a
  grade letter. The design, with the roster, the twist layer and the order the
  projects are built in, is
  `docs/superpowers/specs/2026-11-29-gate-rooms-design.md`. Its rank rooms
  were replaced on 2026-12-13 by six portals, each asking which gate of its
  rank to enter (`docs/superpowers/specs/2026-12-13-rank-portals-design.md`).
- **Online play** (the owner, 2026-12-01). Rooms are capped at two players
  and stay co-op: no strangers, matchmaking or public lobbies. Co-op rooms
  move from the host's page to a server: a Cloudflare Durable Object first,
  with the owner's home Linux box as staging and fallback, the two swapping
  if Phase 0's measurements say so. Solo stays simulated on the player's own
  page, so its enemies have no network delay, and is supervised by the
  server. The single hosted page and the no-dependency rule are retired for
  the full build, so a module build and server packages are allowed. The
  design is `docs/superpowers/specs/2026-12-01-online-play-design.md`; Phase
  0's sheet and results are in `online-play.md`.

## Commit conventions

Do not add `Co-Authored-By: Claude` or `Claude-Session` trailers.
