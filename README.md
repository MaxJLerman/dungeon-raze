# DungeonRaze

A third-person melee and ranged combat prototype that runs in a desktop or
mobile browser.
You pick one of six classes and start in a base of operations: a hall with six
portals, one for each rank from E to S, and a training dummy. Stepping into a
portal asks which of its rank's dungeons to enter, or a random one. E's cave and
sewer are open. In the cave you kill the boss in the deepest chamber and return
to the hall through the gate it opens. The sewer has its own enemies and its
own boss. Killing the boss of any gate opens the next rank's portal, and D has
one gate built, Glowcap Grove, so D opens once any E gate is cleared; C to S
stay sealed.

This is a spike: it exists to find out whether the combat feels good. It is not
a finished game, and nothing in it is balanced by hand yet.

## Play

Run `node frontend/build.mjs`, then open `frontend/dist/index.html` in a recent desktop Chrome,
Edge, Firefox or Safari. It runs straight from disk with no server. On a
desktop it needs a keyboard and a mouse, or a controller. The keys are listed
under Controls in the game and can be rebound there. Jump is Space, Dodge is C
and Interact is G. Jump is Cross or A on a controller and a Jump bar under the
touch buttons. Add `?jump=0` to the address to leave the jump out, with Dodge
back on Space. Play solo's class screen opens a test world of eleven courses for
it, beside Enter the hall, and the hall has a doorway to it and one to the Lava Tower,
to the left of the library's door. Two doorways in the test world lead on, to the
Obstacle Yard and to the Lava Tower, a timed climb of six sections with lava rising under it.

The page opens on the main menu:

| Button      | What it does                                                         |
| ----------- | -------------------------------------------------------------------- |
| Play solo   | Choose a class, then Enter the hall                                  |
| Play online | Host or join a room with a friend, then choose a class (see Co-op)   |
| How to play | Settings on its How to play tab: the rules of a fight                |
| Controls    | Settings on its Controls tab: keys, controller buttons and touch settings, all of which can be changed |
| Sound on    | In the top right corner: turns sound off and on. It is remembered    |

The class chosen last time is already selected. It can be changed later from
the pause screen. The pause screen also has **Settings**, whose tabs (Controls,
Sound, How to play) Q and E or a controller's shoulder buttons go through; Sound
holds the master volume switch. The pause, death and win screens each have
**Exit to main menu**, and in a dungeon also **Return to base**, which goes
back to the hall.
Neither asks first, because nothing is lost yet.

Phones and tablets play in landscape by touch. The file runs on Android and on
desktop. iPhones cannot open it from disk, so they play at
https://maxjlerman.github.io/dungeon-raze/. Adding `?touch=1` to the address forces the touch
controls on a desktop, with a readout of the screen size, so the layout can be
checked with a mouse.

### Touch controls

The buttons are hexagons in a honeycomb at the bottom right, with Attack at the
centre. The stick is the left 42% of the screen. The controls appear when play
starts and the keyboard hint is hidden.

| Control                         | What it does                                                           |
| ------------------------------- | ---------------------------------------------------------------------- |
| Stick (left side of the screen) | Walk. It appears where the thumb lands. A small push walks slowly      |
| Past the dashed ring            | Sprint                                                                 |
| Drag anywhere else              | Turn the camera. A second finger in the stick area also turns it       |
| Quick swipe sideways            | While locked on, switch to the next target                             |
| Attack                          | Light attack chain. Drag the finger to aim while attacking             |
| Heavy, Dodge                    | Heavy attack and dodge                                                 |
| Guard                           | Hold to guard. Guarding just as a hit lands parries                         |
| Lock                            | Lock on to the nearest enemy, or let go                                |
| Heal, Tool, Ability             | Heal, use the class tool, use the class ability. Heal and Tool show how many are left |
| Pause (top right)               | Opens the pause menu                                                   |
| Inspect (at a plaque)           | Tap it to look at the plaque. Tap the plaque to put it down            |

A finger belongs to the control it first touched, so sliding off a button
keeps it held. The Back gesture pauses the game instead of leaving the page.
Holding the device upright shows "Turn your device sideways to play." and
pauses. Pressing a key or moving a mouse brings back the desktop controls, and
a touch brings back the buttons.

The Controls menu has three settings for touch: button size (0.8 to 1.2 times,
cut down on small screens so everything fits), button opacity (20% to 100%),
and "Keep controls clear of the notch and rounded corners", on by default.

### Controller

Any controller the browser reports as a standard gamepad works. One that is not
reported as standard also works, and the Controls menu then warns that buttons
may be mixed up. A PlayStation
pad is shown with its own button names. Pressing a pad button switches the
prompts to the pad. A key, the mouse or a touch switches them back. The
Controls menu rebinds every button, sets the camera speed of the stick and turns
vibration off. Its Controller layout tab offers two layouts, Shoulder attacks
(strike with R1 and R2, the default) and Face attacks (strike with Square and
Triangle), and draws the controller with what every button does. Interact is on
the attack button, Jump is on Cross or A, and the D-pad is left empty for
abilities to come. Chrome and Edge recognise the most controllers. When a pad is
connected on a touch device the on-screen buttons are hidden, unless that setting
is turned off.

| Control (Xbox / PlayStation)           | What it does                                                    |
| -------------------------------------- | --------------------------------------------------------------- |
| Left stick                             | Walk. A small push walks slowly                                 |
| Right stick                            | Turn the camera. While locked on, flick it sideways to switch target |
| RB / R1                                | Light attack chain                                              |
| RT / R2                                | Heavy attack                                                    |
| LB / L1                                | Hold to guard. Guarding just as a hit lands parries             |
| LT / L2                                | Class ability                                                   |
| B / Circle                             | Dodge                                                           |
| X / Square                             | Heal                                                            |
| Y / Triangle                           | Use the class tool                                              |
| Left stick click (LS / L3)             | Sprint on or off. Push the stick well over to run               |
| Right stick click (RS / R3)            | Lock on to the nearest enemy, or let go                         |
| RB / R1, at a plaque                   | Inspect a plaque in the hall, and close it again                |
| Menu / Options                         | Pause and resume                                                 |
| D-pad or left stick, A / Cross, B / Circle | In menus: move, press, go back                              |

Sound on or off has no pad button by default. A sprint attack starts the
class dash. Playing with a pad goes fullscreen, because a pad has no pointer to
lock. Leaving fullscreen pauses the game.

## Co-op

Two players can meet in the hall and go through the E cave together over the
internet, as many times as they like. It is a first slice: grade E only, two
players, the five base classes, and it has not yet been played by hand.

Both players open https://maxjlerman.github.io/dungeon-raze/ and press
**Play online** on the main menu. (A link that still ends with `?coop=1`, as
the button once needed, works the same.)

- **Host:** press Play online, then Host a room. Send your friend the
  six-character code shown, or an invite link: Copy code and Copy invite
  link put one or the other on the clipboard. Press Start when you like to
  enter your hall; you can start alone and be joined later. While the room
  is open its code and both copy buttons are also on your pause screen.
- **Join:** open the invite link, which brings up the room screen with the
  code filled in, or press Play online and type the code. Then press Join
  with a code. Once the host has pressed Start the button reads Enter the
  hall, or Enter the dungeon when the host is already in a cave.

Each player chooses a class in the room, on the screen that shows both
players, and can change it again mid-run from the pause screen's Change
class; the other player sees the change. A hidden class plays
as the Assassin in co-op unless another is chosen there, and the room screen
says so. The dungeon does not pause in co-op. A room starts in the host's hall,
where only E's gate is open. When the host steps into it both players go into
the same cave; the friend cannot open a gate. A cave entered by two players
is the big cave, 36 rooms in place of 16, with about 180 enemies that take
more to kill; a friend who joins a cave the host entered alone gets that
cave. Its Warden is a harder fight in four phases:
it turns on whoever has hurt it most, every slam sends a ring along the floor,
from the third phase it can seize one player until the other breaks its grip,
and in the last the chamber is sealed with a ring of rock and goes dark until
the Warden falls or both players are down. When either player steps into
the exit gate after the Warden falls, or the host presses Return to base, both
are taken back to the hall and the room stays open: the next trip is a new
cave. Exit to main menu leaves the room. When the friend
leaves, the host plays on and the friend can join again with the same code.
When the host leaves, the room closes and the friend reads "The host has
left." Both pages must be the same build of the game: the host refuses a page
whose build differs, and says so.

The host's dungeon runs in a Web Worker in the host's page, and the friend
reaches it through a small relay on Cloudflare. Its `wss://` address is
`COOP_RELAY` in `frontend/src/08e_coopui.js`, and [Deploy](#deploy) below says how
both the page and the relay are put on the internet. Co-op runs from the
GitHub Pages site and from
`localhost` (`npm run dev`, then http://localhost:8000), not from the
file on disk, and the hosted single page cannot play co-op. On those two,
Play online says so on the main menu and goes no further.

## Technology

| Area           | What is used                                                                |
| -------------- | --------------------------------------------------------------------------- |
| Language       | Plain JavaScript (ES2020). No TypeScript, no framework, no packages         |
| Rendering      | WebGL 2, through a small renderer written for this project (`frontend/src/02_gl.js`) |
| Sound          | Web Audio API, every effect synthesized in code (`frontend/src/04_audio.js`)         |
| HUD and menus  | Ordinary HTML and CSS laid over the canvas                                  |
| Saved settings | `localStorage`, key `dungeon-raze.v2` (bindings, sensitivity, class, touch and controller settings) |
| Build          | One Node script that concatenates the source into a single HTML file        |
| Tests          | Playwright driving headless Chromium with software WebGL                    |
| Fonts          | Two Google Fonts, with system fallbacks when offline                        |

There is no game engine and no 3D library. Most art is generated in code:
characters are assembled from boxes, cones, cylinders and spheres, and the cave
mesh is built from a mathematical field at load time. There are no image or
audio files in the repository. The one exception is `frontend/assets/`, the rigged
models of the character pipeline (the Tanker and a stand-in enemy, with their
clips), made from free packs by `frontend/tools/assets/` and drawn only when the
`figures` setting is `rigged`; the page without them draws block figures.

## Build

    node frontend/build.mjs

The script reads every `frontend/src/*.js` file in filename order, wraps them in one
function scope, and substitutes them into `frontend/index.tpl.html` at the `/*__JS__*/`
marker. The result is `frontend/dist/index.html`, which is the whole game.

Because the files are concatenated rather than imported, they share one scope.
The numeric prefixes set the order, and later files may use anything declared in
earlier ones.

The files in `frontend/src/dev/` (the dev menu) come after the rest. `node frontend/build.mjs
--release` leaves them out, and the GitHub Pages workflow builds that way, so
the published page has no dev menu. `--out <file>` writes somewhere other than
`frontend/dist/index.html`.

Every build also copies `frontend/assets/` to `frontend/dist/assets/` (or to `assets/` beside
`--out`), since the page fetches its model files from beside it. It removes
only what a previous copy put there (the files its manifest names, the manifest
and `CREDITS.md`, each only if it is a regular file directly in that folder),
never a folder, and does nothing when the target's `assets/` is the source
itself, however the path to it is spelt. `frontend/assets/` is committed and is made by `npm run
assets` (`frontend/tools/assets/`, with its own README), which reads raw packs from the
git-ignored `frontend/vendor/packs/`; `npm run assets -- --check` says whether the
committed files are as that step would make them. The raw packs are never
committed.

### Dev menu

A local build (`npm run dev`, then http://localhost:8000, or `frontend/dist/index.html`
from disk) has a Dev button on the title and pause screens, and the backquote
key opens it. The menu only turns on for `localhost`, `127.0.0.1`, `[::1]`,
`file://` and `http:` on a private IPv4 address (a phone on the home network).

It unlocks the hidden classes for the session, enters any gate (C to S load
the cave for now), jumps to the Warden or Old Sluicejaw from the last rest
point before them, and toggles god mode: no damage, no grabs, health,
heals, tool charges and focus kept full and guard posture kept empty
(dodge, parry and block still work). Nothing it does is saved: a boss killed in a run it started, or
under god mode, does not count as a cleared grade. It also turns the jump off
and on, opens the test world at any of its eleven courses (steps, gaps, sprint
gaps, ledges, a tower, moving platforms, a rising floor, a fight among
blocks, wall runs, ropes and jump pads), and has steppers for seven of the jump's numbers and seven of the
moves' (`WALLRUN.t`, `push` and `fallV`, `ROPE.pump`, `maxA` and `hop`, and `JUMPPAD.h`) with a line of their
values to send back; those numbers are the one thing it keeps on the device. Any copy of the page that
is published must be built with `node frontend/build.mjs --release`.

## Deploy

There are two things on the internet, and they are deployed separately:

| What      | Where                 | Address                                                | How it gets there                      |
| --------- | --------------------- | ------------------------------------------------------ | -------------------------------------- |
| The game  | GitHub Pages          | https://maxjlerman.github.io/dungeon-raze/             | Every push to `main`, by itself        |
| The relay | A Cloudflare Worker   | https://dungeon-raze-relay.dungeon-raze.workers.dev    | The owner runs `npx wrangler deploy`   |

Single player needs only the game. The relay is used by co-op alone.

### The game (GitHub Pages)

Nothing is run by hand. A push to `main`, which a merged pull request is,
starts `.github/workflows/pages.yml`: it runs `node frontend/build.mjs --release` and
publishes `frontend/dist/` to GitHub Pages. The page is live about a minute later.
Reload it once to get the new build. The workflow can also be started from
the repository's Actions tab (Pages, then Run workflow).

### The relay (Cloudflare, with Wrangler)

The relay is the code in `relay/`. Wrangler is Cloudflare's command-line
tool, and it is already a dev dependency of this repository, so nothing is
installed globally. A free Cloudflare account is enough. The deploy goes to
whichever account is signed in, so only the owner of this one can update the
relay players use.

The first time:

1. Install the tools, from the repository root:

       npm install

2. Go to the relay's folder. Wrangler reads `wrangler.toml` from the folder
   it is run in:

       cd relay

3. Sign in. This opens a browser; sign in to Cloudflare and press Allow.

       npx wrangler login

   `npx wrangler whoami` shows which account is signed in.

4. Deploy:

       npx wrangler deploy

   On an account's first deploy Wrangler asks "What would you like your
   workers.dev subdomain to be?". The answer is the account's name for every
   Worker it will ever have, not the relay's address. This account's is
   `dungeon-raze`.

5. Wrangler prints the relay's address. It is the Worker's name (`name` in
   `wrangler.toml`) in front of the subdomain:

       https://dungeon-raze-relay.dungeon-raze.workers.dev

   `https://dungeon-raze.workers.dev` alone is not an address and does not
   resolve.

6. Check that it answers. A new subdomain takes about a minute to get its
   certificate, and until then the request fails with a TLS error.

       curl -X POST -H "Origin: http://localhost:8000" https://dungeon-raze-relay.dungeon-raze.workers.dev/new

   It should print a room code, like `{"code":"MZRFRJ"}`.

7. Go back to the repository root:

       cd ..

8. Tell the game the address. `COOP_RELAY` near the top of
   `frontend/src/08e_coopui.js` holds it, with `wss://` in place of `https://`:

       let COOP_RELAY = "wss://dungeon-raze-relay.dungeon-raze.workers.dev";

   Then `node frontend/build.mjs`, try it at http://localhost:8000 with
   `npm run dev`, and merge the change to `main` so that the published page
   has it.

Steps 1 to 8 were done on 2026-11-25. After that:

- **A change to `relay/`** reaches players only after `cd relay` and
  `npx wrangler deploy` again. Merging to `main` does not deploy the relay.
  The address stays the same, so the game needs no change.
- **A change to the game** needs no relay deploy.
- **Which sites may use the relay** is `ALLOWED_ORIGINS` in
  `relay/wrangler.toml`, now `https://maxjlerman.github.io`. `localhost` and
  `127.0.0.1` are always allowed. Any other site is refused with HTTP 403.
  Edit the line and deploy again to change it.
- **To take the relay down:** `cd relay`, then `npx wrangler delete`. It is
  also in the Cloudflare dashboard under Workers & Pages, as
  `dungeon-raze-relay`.
- **Stay on the free plan.** It allows about 9 hours of two-player co-op a
  day, and past that co-op stops until 00:00 UTC with nothing billed. The
  paid plan has no spending cap.

`relay/README.md` has the relay's rules, what it costs, what it stores, and
how to run it on this machine without an account.
`docs/coop-first-session.md` walks through the same steps at more length,
with what to check in a first session with a friend.

## Source layout

The page project is in `frontend/`, and the backend will be in `backend/`
beside it. Every path in this README is from the repository's root, and every
command runs from there.

| File                 | What it holds                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `frontend/index.tpl.html`     | Page shell: CSS, HUD elements, and the main menu, pause, class, controls, how to play, co-op room, death and win screens |
| `frontend/src/01_math.js`     | Math helpers, seeded random numbers, value noise, 4x4 matrices                              |
| `frontend/src/02_gl.js`       | Renderer `R`: lit pass, additive effects pass, scene nodes `Nd`, primitive meshes           |
| `frontend/src/03_world.js`    | `genWorld(seed)`: cave graph, walkable field, collision, water layer, world mesh, lights, spawns; the room graph and wall builders it shares with the sewer |
| `frontend/src/03b_hub.js`     | `genHub()`: the hall, its six rank portals, the table of gates `GATES`, the rank colours `GRADES` and the random pick `gatePick`   |
| `frontend/src/03c_sewer.js`   | `genSewer(seed)`: the E gate's sewer: rooms, tunnels, water, floor, walls and vault       |
| `frontend/src/03d_sewerdress.js` | `dressSewer()`: the sewer's ribs, lamps, grates, pipes, heaps, arrival, rest points and boss cavern set |
| `frontend/src/03e_sewerview.js` | `sewerPieces()` and `visiblePieces()`: the sewer cut into pieces, and the pieces to draw each frame |
| `frontend/src/03h_blocks.js`  | Solid blocks over a world's map, the questions asked of them (`supportAt`, `roomAt`, `blockPush`, `sees3` and the rest), `levelOf()`, the ground at one height for the enemies on it, the ways a block moves (`mvAt`: to and fro, a stream, a falling stone, a door), and `blockWorld()`, a world made only of them, with its list of hazards |
| `frontend/src/03i_course.js`  | `genCourse()`: the test world, its eleven courses and their sizes (`COURSE_SIZES`)             |
| `frontend/src/03j_yard.js`    | `genYard()`: the Obstacle Yard, the second world of courses, with the five of the obstacle pieces |
| `frontend/src/03k_tower.js`   | `genTower()`: the Lava Tower, its core, landings and six sections (`TOWER_SECTIONS`) |
| `frontend/src/04_audio.js`    | `SFX`: synthesized sound effects and ambient drone                                          |
| `frontend/src/05_figures.js`  | Player and enemy figures, base pose, enemy attack poses                                     |
| `frontend/src/06_game.js`     | Game state `G`, key bindings, classes, moves, combat rules, enemy AI, projectiles           |
| `frontend/src/07_render.js`   | Player and enemy posing per state, light selection, per-frame drawing                       |
| `frontend/src/08_hud.js`      | `HUD`: bars, enemy name tags and bars, lock-on reticle, messages, minimap                   |
| `frontend/src/08b_touchlayout.js` | `touchLayout()`: where every touch button, the stick area and the HUD boxes go, and `layoutProblems()` |
| `frontend/src/08c_touch.js`   | `TOUCH`: draws the buttons, tracks fingers, switches touch mode, fullscreen and Back        |
| `frontend/src/08d_pad.js`     | `PAD`: reads controllers, sticks, camera, sprint latch, menu focus, rebinding, rumble       |
| `frontend/src/06c_coopwire.js`, `frontend/src/06d_coophost.js` | Co-op: the wire format, the fake link, the host and its Worker driver (built into the host copy) |
| `frontend/src/07c_coopclient.js` | Co-op: the client, its puppets, and the Worker and relay links                           |
| `frontend/src/08e_coopui.js`  | Co-op: the room screen and the co-op HUD                                                     |
| `frontend/src/07l_blocks.js`  | `drawBlocks()` and `drawRise()`: the moving blocks and the test world's rising floor          |
| `frontend/src/07h_clip.js`, `frontend/src/07i_gltf.js`, `frontend/src/07j_skin.js`, `frontend/src/07k_rig.js` | The character pipeline, page only: the clip player, the glTF reader and the files' loader `ASSETS`, the skinned draw `SKIN`, and the rigged Tanker, its clips and the stand-in crowd |
| `frontend/src/06i_height.js`  | `JUMP`, the jump's numbers, and whether there is a jump (`jumpSwitch`, `jumpBuild()`, `jumpOn()`); the player's height, jump, fall and ledge grab; how high attacks, blows, shots and bursts reach; enemies on their level and cover; the classes' moves among blocks |
| `frontend/src/06j_course.js`  | `enterBlocks()` and `enterCourse()`: into a world of blocks and the test world; its resets, rising floor, squeeze rule, fight and trap |
| `frontend/src/06n_pieces.js`  | The obstacle pieces: what sets a falling stone and a door off (`blocksWake`), and the hazards that only hit or push, blades, guns and wind (`HAZARDS`) |
| `frontend/src/07n_pieces.js`  | `drawPieces()`: hot stones, doors, blades, guns, wind, lava and doorways, and the look of a stream |
| `frontend/src/06o_tower.js`   | `enterTower()` and `towerUpdate()`: a climb of the Lava Tower, its lava, checkpoints, timer, enemies and doorways |
| `frontend/src/06p_climbs.js`  | The climbs that are kept on the device: the open one, the last 50 and the best times |
| `frontend/src/07o_tower.js`  | `drawTowerLava()`: the Lava Tower's lava and its bubbles, and the lectern in the test world |
| `frontend/src/08i_climbs.js`  | The question asked on going back into the tower, and the screen of past climbs |
| `frontend/src/09_main.js`     | Input events, menus, camera, main loop, test hook `window.DF`                               |
| `frontend/src/dev/10_dev.js`  | The dev menu, left out of release builds                                                    |
| `frontend/src/dev/20_lagdial.js` | The co-op lag dial: a co-op run alone over a fake link with ping, jitter and loss        |
| `frontend/src/dev/30_jump.js` | The dev menu's Jump button, the rows of the test world, the Yard and the Lava Tower, and the tuning steppers |
| `frontend/assets/`            | The model files the page fetches (bodies, clip sets, `manifest.json`, `CREDITS.md`), committed, made only by `frontend/tools/assets/` |
| `frontend/tools/assets/`      | The asset step: raw packs in, `frontend/assets/` out (`npm run assets`); the only code that may use npm packages |
| `relay/`             | The co-op relay, a Cloudflare Worker, not part of the page build                            |
| `frontend/build.mjs`          | The build script                                                                            |
| `frontend/test.mjs`, `frontend/tests/` | Headless test runner and scenario scripts                                                   |

## What is in the game

- **Classes:** Assassin, Fighter, Tanker, Mage, Ranger, Healer (solo and in co-op). Each has its own attack
  chain, heavy attack, limited-use tool, focus-costing ability and passive trait.
- **Shared combat:** no stamina: a guard with a timed parry whose posture
  bar breaks if it blocks too much, a dodge safe at its start that ends in a
  short recovery and rewards perfect timing with a counter, lock-on, enemy posture that breaks into an execution, three
  heals.
- **Enemies:** Husk (fast melee), Brute (armoured, has an unblockable slam),
  Spitter (ranged, its shots can be parried back), and the Ossuary Warden boss
  with two phases.
- **Pursuit:** enemies chase what they can see. Break their line of sight and
  they run to where they last saw you, carry on a little the way you were
  heading, look around, then walk back to their post. They also turn back 32
  metres from their post, unless you have just hit them. An enemy that can see
  you keeps others within 16 metres in the hunt, so a pack does not split up
  because one of them lost you round a corner. While you are inside the boss
  chamber no enemy but the boss hunts you.
- **Enemy names:** every enemy shows its name on a black plate above its head
  when it notices you or when you look at it. The colour of the name compares
  the enemy with you. White: weaker than you (Husk, Spitter, rat, bloater,
  training dummy). Orange: around your level or slightly above (Brute,
  drowned, brood mother, eel, drain grabber). Red: much stronger than you
  (the Ossuary Warden, the siren, Old Sluicejaw). Levels are not implemented
  yet, so today the colour is fixed per enemy type.
- **Base of operations:** a built hall where every session starts. Six portals
  stand along the far wall in rank order, E to S. Stepping into an open one
  asks which of the rank's four gates to enter (24 in all, named in `GATES`):
  a scrollable menu of their names, scrolled by the wheel, a mouse drag, a
  finger or the controller, an unbuilt gate greyed and "Sealed", then Random
  and Stay out. E's portal is open from the start, to the cave and the sewer.
  A higher rank's portal opens once any gate of the rank below is cleared and
  only while the rank has a built gate: D's opens with the cave or the sewer
  cleared, to Glowcap Grove, and C to S are sealed until their gates are
  built. In co-op only the cave opens, as the sewer is not built for two. Ranks do not yet change
  difficulty or rewards. The
  pause, death and win screens return
  you to the hall. Two doorways to the left of the library's door lead to the
  test world and the Lava Tower, sealed in co-op. Three plaques hang on the left-hand wall; walk up to one and
  press Interact (G, or the attack button on a controller) to look at it.
- **Training dummy:** stands in the hall, takes every attack and ability, can
  be staggered and executed, and never dies. Focus and tool charges refill on
  their own in the hall.
- **Cave:** sixteen chambers on a jittered grid joined by winding tunnels, with
  extra tunnels so routes loop. A new layout every run. Shrines are checkpoints.
- **Sewer (E gate):** about one and a half times the length of a cave. Brick
  rooms and winding tunnels with dead ends and loops, a rest point in the
  arrival hall and three more along the way, and a boss cavern with a moat and
  a centre pool. Water is shallow, slows the player, and can be walked around.
  The light is dim and green, with some flickering lamps, drips and an echo.
  Only the part of the sewer that can be seen is drawn. Seven D enemies are built.
  The rat is quick, faster still in water, and cannot bite while it swims. The
  drowned holds a manhole cover that stops every hit from the front until
  heavy blows break it open; go round it. The brood mother keeps her distance
  and sends out a rat every few seconds until she is killed. They hold the
  brood rooms and tunnels. The pool rooms hold either a siren or one or two
  eels, with rats and bloaters. The siren waits in her pool, drags you in
  when she catches you and sings you towards her; press dodge to break free.
  An eel stays under, and every few seconds shocks the whole pool, so stay out
  of the water when it glows. A bloater floats in the water and bursts into a
  poison cloud when it dies, so kill it from range or step back.
  Gutters in the tunnels may hold a bloater, and some tunnel grates hide a
  drain grabber that reaches out and holds you until you mash dodge or beat it
  back. The boss is Old Sluicejaw, a crocodile that swims the cavern's moat
  under the water, bursts out at the shore with a warning, bites, sweeps its
  tail and death-rolls you into the water. At each quarter of its health it
  leaps into the tunnels high in the cavern wall and throws spiked plates
  from one mouth after another. Shots still reach it there, and parrying a
  plate back into its mouth knocks it down onto the floor, staggered. Below
  half health the cavern's ceiling falls in on the dry ring, with a warning
  ring first, and the rock stays. Bloaters wash down the falls during the
  fight, and its shadow shows in the water under the light shafts.
- **Menus:** class picker, and Settings, a screen of tabs: Controls (rebinding,
  mouse sensitivity and inverted look), Sound (the master volume switch) and
  How to play (the name colour key and combat tips). The title screen opens
  How to play and Controls directly; the pause screen opens Settings.

## Tests

The runner needs Playwright and a Chromium build:

    npm install && npx playwright install chromium
    node frontend/build.mjs
    SCRIPT=$PWD/frontend/tests/t6.mjs node frontend/test.mjs smoke

`frontend/test.mjs` serves `frontend/dist/` over http on a free port of 127.0.0.1 and opens the
built page there (`FILE=1` opens it from `file://`; `FIGS=rigged|blocks|default`
sets the figures, `blocks` unless given; `JUMP=1` leaves the jump of a plain
build on, which is off unless given), reports any console or page errors, and runs
the steps exported by the script named in `SCRIPT`. The mode decides where the
steps start: `smoke` plays solo and enters a cave, `hub` plays solo and stays
in the hall, and `title` stays on the main menu. A step that returns an
object with a `pass` value other than `true` fails the run, and the process
exits with code 1.
Screenshots go to `frontend/shots/`.

| Script          | What it checks                                                                          |
| --------------- | --------------------------------------------------------------------------------------- |
| `frontend/tests/t2.mjs`  | Parry, ambush, stagger and execution, dodge, boss, win, death and respawn, long bot run |
| `frontend/tests/t3.mjs`  | How fast each enemy type kills a player who stands still                                |
| `frontend/tests/t4.mjs`  | Screenshots of key combat moments                                                       |
| `frontend/tests/t5.mjs`  | Forty generated caves for blocked tunnels and bad spawn points                          |
| `frontend/tests/t6.mjs`  | Every class: chain, heavy, tool, ability, rebinding, bot run per class; guard posture, its HUD bar and the class card, the dodge's window, tail and perfect dodge counter |
| `frontend/tests/t7.mjs`  | Screenshots of the menus and each class                                                 |
| `frontend/tests/t8.mjs`  | The hall and its six portals, which are open and D opening with E cleared, sealed ones solid, the gate's menu (a row a gate of the rank, sealed rows greyed and refused, Random, Stay out and the throw out of the portal, keys, the wheel, a mouse drag that picks nothing, the switch off), an answer of another rank's gate refused, coming back in front of the rank's portal, transition, training dummy and return to base (answering the leaving question). Run in `hub` mode |
| `frontend/tests/t9.mjs`  | Screenshots of the hall, its portals sealed and open, the gate's menu (short, long and switched off), the whole hall from above, the dummy, the library and the arrival in the cave. Run in `hub` mode, also with `DEVICE=iphone-se` |
| `frontend/tests/t10.mjs` | Enemy name tags, threat colours, look zone, How to play screen                          |
| `frontend/tests/t11.mjs` | Screenshots of the name tags and the How to play screen                                 |
| `frontend/tests/t12.mjs` | Routes, lost sight and searching, leash, provoke, boss chamber                          |
| `frontend/tests/t13.mjs` | Touch layout geometry, hit shapes and a size sweep, with and without the Jump bar. Run in `title` mode                 |
| `frontend/tests/t14.mjs` | Touch play with real touches under device emulation: buttons, stick, look, settings, portrait, Back |
| `frontend/tests/t15.mjs` | Screenshots of the hall and a fight with touch controls on every device                 |
| `frontend/tests/t16.mjs` | Controller input with a faked Gamepad API: buttons, sticks, camera, menus, rebinding, rumble, the two layouts and the Controller layout tab with its drawn controller |
| `frontend/tests/t17.mjs` | A controller with touch on a phone: the buttons hide and return and the Controller layout tab fits, with screenshots. Run with `DEVICE=oneplus-13` |
| `frontend/tests/t18.mjs` | Interact and dodge bindings, the plaques, the close-up view, saved unlocks. Run in `hub` mode |
| `frontend/tests/t19.mjs` | The plaques by touch on every device. Run in `hub` mode with `touch-all.mjs` |
| `frontend/tests/t20.mjs` | Rock in the walkable field and the cave-in that uses it. Run in `smoke` mode |
| `frontend/tests/t21.mjs` | The Riftwalker's rift ends, crossing and Drop. Run in `smoke` mode |
| `frontend/tests/t22.mjs` | The sewer: water, the table of gates (the cave, the sewer and the Grove live), ranks opening (D with the Grove) and the save (old grade letters carried over), the layout over many seeds, brick and water drawing, only drawing what is seen, screenshots. Run in `smoke` mode |
| `frontend/tests/t23.mjs` | The D enemies: behaviour hooks, the rat, the drowned and the brood mother, their bodies, and where the sewer places them, with screenshots. Run in `smoke` mode |
| `frontend/tests/t24.mjs` | The siren, eel, bloater and drain grabber: rules for enemies bound to water or a wall, the held player, each type, and where the sewer places them, with screenshots. Run in `smoke` mode |
| `frontend/tests/t25.mjs` | Old Sluicejaw, the D boss: its body, place, modes, death roll, health marks, a whole D run from the hall, the tunnel phase and its plates, the falling ceiling, the bloaters down the falls and its shadow, the Healer's guardian striking its wind-up on land without cancelling it, with screenshots. Run in `smoke` mode |
| `frontend/tests/t26.mjs` | The dev menu: local pages only, opening and closing it, unlocking hidden classes, entering a gate, jumping to a boss, god mode, nothing saved, the dev menu's big cave button, the co-op lag dial, the frame test, with its course scene (a row a scene, a paused row marked, the shortest gap, the script time, the skinned share and the stand-ins drawn in each row, dashes for no frames in every per-frame column, a last line that says what the rows drew, god mode left as found), the stand-in crowd switch, the steppers for the moves' numbers (kept, reloaded, reset and listed after the jump's) and the private home-network addresses the menu turns on for. Run in `hub` mode |
| `frontend/tests/t26-build.mjs` | The dev menu and the jump are in a local build and not in a `--release` one (both pages are opened in Chromium, the release one with a save a jump build wrote), the co-op build stamp, the co-op host copy names nothing from a later file but a short list of names that never run there (the scan reads every declarator of a top-level statement), each name is declared once across the sources, the host copy holds no figure file, a room's enemies and players have no figure, and the copy of `frontend/assets/` (a foreign file beside `--out` survives, a stale file a previous manifest named goes, `--out` at the root of a copy of the repository leaves its `assets/` whole, no dotfile copied; all in temporary folders). Run on its own: `node frontend/tests/t26-build.mjs` |
| `frontend/tests/t27.mjs` | Co-op client against a hand-stepped host over a fake link: puppets, hits, parries, executions, the cave checksum, the big cave for two. Run in `smoke` mode |
| `frontend/tests/t28.mjs` | Co-op: the other player on screen and the party rules, a cleared run for two recorded on the page (solo for the host alone in its room, nothing for a page not in the dungeon as its boss died), and the leaving question for two (the host's line, the solo line alone, a death under it, a trip closing it). Run in `smoke` mode |
| `frontend/tests/t29.mjs` | Co-op room screen up to the network: the button, codes, messages, the class fallback, a Worker host that starts in the hall, the friend's button naming the hall or the dungeon, a world refused before entering, the class cards in the room, the copy buttons, an invite link, the friend waiting for Start, a lost connection, the pause screen's code, Back by touch, Exit to main menu from a hosted run. Run in `title` mode with `FILE=1` (it asserts what a page on `file:` does), also with `DEVICE=oneplus-13` |
| `frontend/tests/t30.mjs` | The main menu: its four buttons and no class picker, the sound button in its corner (place, size, the saved setting, audio starting muted) and the one on the pause screen, the solo path through the class screen and the online path straight to the room screen, the line of class cards that scrolls sideways on a phone, Back, exits to the main menu from the hall, a cave, death (answering the leaving question) and the win screen. Run in `title` mode with `FILE=1` (the menu's co-op line is asserted for a page on `file:`), also with `DEVICE=iphone-se`. `node frontend/tests/t30-nogl.mjs` checks the menu in a browser with no WebGL 2 |
| `frontend/tests/t31.mjs` | The big cave for two (`genWorld` with `big`): 36 rooms all reachable, a route of at least 10 rooms over 200 seeds, rest points along it, packs that deepen, tunnel guards, crystals, a gate with `big` only; its pieces: every camera's view drawn, no view or frame over cave 99's whole count, build time, hashes; with screenshots. Run in `smoke` mode |
| `frontend/tests/t32.mjs` | The Warden for two on the page: the boss bar's notches at its phase marks for two and none alone, the aftershock (hurts once, a dodge and a guard, none in phase 1), the grab (held, broken by the other player, the crush, a refused seize), the seal (the rock after its warning, a player brought to the door, a death getting up inside, a join, a wipe and the Warden's death opening it), no sealed frame over cave 99's triangles, and the dark (the sealed chamber dimmer, the Warden's wind-up still bright, the light back after), with screenshots. Run in `smoke` mode, also with `DEVICE=iphone-se` |
| `frontend/tests/t33.mjs` | Score and combo, solo: what a hit and a kill pay and at which tier, one combo hit per attack (through several enemies, over several steps, with real swings, shots, a tool, a volley and an execution driven by keys), the tiers for four and three, the meter's drain and where it holds, what breaks a combo (a hit, a death, a class change) and what keeps it (a block, a parry, a perfect dodge), an enemy paying once per run, the dummy, rats, fall bloaters and damage over time, and a new world starting clean; the desktop HUD block (its place, text, tier colour, meter, count-up, animations, reduced motion, big numbers) and the score on the win screen, with shots `t33-tierup`, `t33-break` and `t33-combo`. Run in `smoke` mode |
| `frontend/tests/t34.mjs` | What a run counts for its record, solo: attacks landed (one per attack, an enemy that pays no more included), damage dealt, kills by type (a foe's kill too, once), damage taken (a block's chip, an open hit, a hold's tick, no overkill), parries, perfect dodges and deaths kept across a death, the boss fight timed while the player is in the chamber with the boss alive (its type, damage taken, deaths and highest tier there), the gate and the mode, and the dummy changing nothing; the record a cleared run leaves and its store: written once by each way out and not with the boss alive or under the dev menu, the newest 50 and the bests, a store that will not parse, a later version's store left alone, old `E` and `D` records read as the cave's and the sewer's with no duplicates on the next add, two pages on one store, a write that fails, two runs in one millisecond and the settings untouched; the sewer cleared end to end; the ledger: the rows newest first with their rank letters and tags, one chip per gate by name, a run's breakdown, pinning and every difference, the empty line centred with Back beneath it, damaged records and stored HTML shown as text, every way to close it, its guard against a press on its way, a controller walking the list, a world swap under it, and on a narrow screen one column at a time; the leaving question: asked by Return to base and Exit to main menu with the boss alive and not otherwise, Abandon and Keep fighting, its guard, every input, its answers clear of the buttons that asked, and a world swap under it. Run in `smoke` mode, on the desktop page and as `DEVICE=iphone-se` |
| `frontend/tests/t35.mjs` | The library off the hall: the grid, `LIB`, the field of the corridor, the room and its furniture, the three ceilings, the lights, lectern and labels; the corridor two seconds' walk; the way in walked; the furniture solid; the way along every wall of shelves open past the braziers and the table; the solo and co-op halls one mesh but for what is open in one and sealed in the other; where the door's name and the shelves' letters show and do not (the hall, the room, the corridor, a cave) and which are sealed; the camera under the lintels; the lights chosen at the arrival point and in the library; the books: one per record on its rank's set and its gate's board (the cave's on eye level, the sewer's above), left to right as the reader reads, clear of the uprights and boards, in a deep binding of the class's hue that tells the nine classes apart, a full board showing its newest records, none for an unknown gate or class, the hall's own mesh and checksum unchanged, drawn on every visit, and a run just cleared on its shelf on arrival, solo and for two; the lectern: its prompt and its reach, Interact opening the ledger and Back returning to play, the plaques unchanged, a pad's button, a phone's `TAP` in one line and a real tap that picks nothing, quick or held past the guard, and a mouse press held across the opening that takes nothing, the ledger for two with the world running on and the party's trip closing it, and three records three rows. Run in `hub` mode, on the desktop page, as `DEVICE=iphone-se` and with `node frontend/tests/touch-all.mjs frontend/tests/t35.mjs hub` |
| `frontend/tests/t36.mjs` | The Healer's class and mace: life steal on a mace hit after the multipliers and on nothing else, no steal for another class, the class's table and moves, `classOnline` and co-op playing it as another class, the force field and counter, Mend, the guardian spirit (its targets, first strikes on each type that winds up, its score and clears), Stillness (what keeps and breaks it, Mend's read held on a move key, what enemies do, a dot's or a foe's hit on an unseen enemy, touch, the boss, the D types' senses, the HUD mark), a bot fight of the first pack of cave 99 (smoke check, no tuning), online alone over the fake link (a guardian's first strike cancelling on the host, a guardian kill paying nothing, the book slam's shove there, a partner's Mend healing a third or a near-dead player to full over 4 s, nothing on a dead one), the partner drawn as a Healer (field, veil shimmer, guardian at its right shoulder, Mend, with its screenshots), and screenshots of its idle, chain, slam, guard, field, Mend, guardian, hidden look and class card. Run in `smoke` mode |
| `frontend/tests/t37.mjs` | The per-rank table: E and the hall leave `G.edef` null and two attack at once, D's `rankDefs` scale health, damage and wind-ups without touching `EDEF` or the dummy, a D run keeps its table through a death, three attack at once in D and two in E, co-op's `coopTwoDefs` laid on the rank's, and `rankScale`. Run in `smoke` mode |
| `frontend/tests/t38.mjs` | Glowcap Grove's layout (`genGrove`): 25 glades all reachable with the heart at the end of the path and the boss's chamber, the heart, stalks and props on every world, tunnels that twist more than the cave's, alcoves, solid stalks, rest points every third glade, spawns on open floor (the Grove's own types, tunnel posts too) with the Pale Mother alone in the heart, the Grove's packs (a special in every fight glade, a wailcap in a third of them, every lurkcap among caps, some tunnel posts crawlers, and a fifth more per glade than the cave's), the build time, every camera's view drawn, no frame over cave 99's whole count, and her death opening the exit where she stood, with the win screen and one record; the props (on open floor, tall caps and curtains in every glade, curtains' bottoms, caps round a lurkcap), a prop between the camera and the player thinned out (behind a curtain and from inside a tall cap) with the program that does it used only in the Grove, every world's `sounds` and the Grove's sounds played; with screenshots `grove_top`, `grove_glade`, `grove_tunnel`, `grove_curtain`, `grove_inside` and `grove_heart` (empty). Run in `smoke` mode |
| `frontend/tests/t39.mjs` | The ink blots: the cap held and the oldest refreshed in place, the middle spared, blots fading out and gone, cleared by a death, a new run and the hall, none in god mode or off play, held still under reduced motion, held by a pause and aged after it, the canvas's place under the HUD and the controls, drawn and cleared, and (phones) a turned screen keeping each blot in place; with the screenshot `t39-blots`. Run in `smoke` mode, and with `DEVICE=iphone-se` and `DEVICE=iphone-16-pro-max` |
| `frontend/tests/t40.mjs` | Glowcap Grove's enemies: the spore puffer, the root crawler and the snare, the wailcap, the lurkcap and the overgrown types. Their tables and exports, the puffer's swell and a spray that hurts and blots, none through a guard, a dodge or a stalk, its death's spore cloud that blots and hurts nobody, the bloater's cloud unchanged, the crawler hidden while it comes, its ripple before the snare, rooted feet (no walk, dodge or sprint; turn, attack and guard), a hit on it or 2 s freeing the player, only an ordinary enemy giving way to rooted feet (not the dummy), a dodge in the ripple, and no root through a death, a class change, a new run or god mode; the wailcap's wind-up and its scream waking its own glade only (never the dummy, a boss or an ambush type), stopped by a kill in the wind-up and screamed again 4 s on, the wailcap never moving or taking a token; the lurkcap hidden, unhittable and passed over by the lock until close, then lashing twice, fighting where it stands, and drawn while hidden; an overgrown husk left on 1 by its first killing blow, once, finished by a cloud, the dummy never clinging, and D's health; with the screenshots `t40-puffer-swell`, `t40-puffer-spray`, `t40-crawler-ripple`, `t40-crawler-snare`, `t40-wailcap-scream`, `t40-lurkcap-hidden`, `t40-lurkcap-lash`, `t40-overgrown` and `t40-overgrown-cling`. Run in `smoke` mode |
| `frontend/tests/t41.mjs` | The Pale Mother's fight. The shared pieces: a boss's own roar line (`def.lines`) while the Warden's stays, per-stage timing (`def.stageTm`) with the Warden's 0.85 unchanged, and a hold's `press` and `limit` (ending at the limit unpressed, sooner when pressed, 2 s as before without them) with the co-op seize's `max` and `mash` unchanged. Her: one spawn in the heart, never moving and turning no faster than 0.6 rad/s, 1125 health in D, the marks holding her health (no hit passes two, an execution too), no damage in her roar, each stage's shorter wind-up, the spore burst (hit, guard, dodge, stalk), the root sweep (in and out of reach, a dodge), her reset on leaving, her death (the exit, the clear and its record) and the boss bar's three notches; her growths (the cap per stage, rising untouchable, paying nothing, withering on a reset and her death) and the swallow (the root's line, a dodge, the 5 s hold, her heal capped at the stage's start, struggling, god mode, the ring, a death while swallowed, more often in stage 4); the root lanes (stage 4 only, four round the camera's yaw, standing still hit and stepping out not, a dodge through, faster and two waves later, a stalk stopping one, her death mid-attack, a lock); with screenshots `t41-mother`, `t41-burst`, `t41-sweep`, `t41-growths`, `t41-swallow-tell`, `t41-swallow-inside`, `t41-lanes-tell` and `t41-lanes-run`. Run in `smoke` mode |
| `frontend/tests/t42.mjs` | The Pale Mother's bad trip. The base by her stage, a burst's spike and its fade, the cap at 1, god mode; the fade on leaving her chamber, on her death and at once on a death; a puffer drawn up to 1.4 times larger with `o.sc`, its reach and its name tag unchanged; the player drawn with no trip; false shapes over 10 s of frames never in the middle third, never in `G.enemies`, never locked and not on the minimap; reduced motion; the hall and the main menu drawn with no trip and the swallow's ring hidden; with screenshots `t42-stage1` to `t42-stage4`, `t42-spike`, `t42-rm` and, under a `DEVICE`, `t42-phone`. Run in `smoke` mode, also with `DEVICE=iphone-se` |
| `frontend/tests/t43.mjs` | D opens. The Grove is live; D's rank and portal open once an E gate is cleared, and not in co-op; her death records a cleared run of rank D; the library shelves its book on D's board for the Grove; the ledger names the gate; the dev menu's Pale Mother entry and its four stage buttons (the player put in her chamber facing her, nothing saved); the hall with D open, with screenshot `t43-hall-d-open`. Run in `smoke` mode |
| `frontend/tests/t44.mjs` | The link log: snapshot gaps and percentiles, a hidden tab's long gap, the round trip from the echo (wrapped, stale), holds as runs of holding frames and across a window close, windows closing at 10 s and the log keeping 360, frame percentiles with slow and waiting time, jumps, the buffer, the 200-event cap, and the saved copy of the last three runs (none saved without a snapshot, a second run kept, a fourth dropping the oldest) and its failures, calling `DF.linkLog` directly; then the client feeding it in a run over the fake link: a clean link's round trip and gaps with no holds, a lossy link's holds, an end saved with a full store, a normal end leaving a readable copy that ends with the end, and a hidden page; then the buttons that copy it out: the pause screen's in a run only, the JSON copied, "Copy failed" on a refusal, and the room screen's (the saved runs as an array) with and without a saved log. Run in `smoke` mode |
| `frontend/tests/t45.mjs` | Figures as the simulation sees them: every type of the enemy table (21) holds the scale and eye colour its figure builder holds, in `EDEF`, `rankDefs("D")` and `coopTwoDefs()`; an enemy is made with its figure, built once, as plain data (not an accessor); and a changed class gets a new figure of that class. Run in `smoke` mode |
| `frontend/tests/t46.mjs` | The figures setting: `figsDefault`, `figsOn` and `figsFromUrl` (any value but `rigged` and `blocks` ignored, a chosen one saved), blocks under the harness's default with no request for `frontend/assets/`, and the page served over http. Run in `hub` mode |
| `frontend/tests/t47-assets.mjs` | The asset step's committed output (`frontend/assets/`): the manifest and the folder name the same files, each file's name carries the hash of its bytes, 53 house joints, each body obeying glTF's alignment rules and read by `gltfParse` on the manifest's joints in order (23 without the finger joints for the stand-in), each level of detail within half its budget and its budget, joint indices in range and weights summing to 1, WebP images (one for the stand-in), the body standing on Y 0 facing +Z with its right hand at negative X and `hip` at the pelvis; each clip set read by `gltfParse` on the 53 joints in order with the recipes' clips, each clip `round(dur x 30) + 1` frames at 30 fps, unit rotations, a pelvis translation, every loop's last frame its first, and `stand` with the hands hanging under the shoulders; the Tanker's first download (body, `core`, `tankerclips`) at most 3 MB; CC0 sources credited, and at most 12 MB. Needs no raw packs. Run on its own: `node frontend/tests/t47-assets.mjs` |
| `frontend/tests/t48-gltf.mjs` | The glTF reader (`gltfParse`, `frontend/src/07i_gltf.js`): a tiny file built in memory (two joints, one triangle with the four attributes, a four-byte image, a clip of three frames with a travelling joint and a clip of normalised `SHORT` rotations) read back, views kept where the bytes are aligned and copied where not, a strided `UNSIGNED_SHORT` position read through its `stride` (packed attributes have `stride` 0), one-frame clips, `hip` as travel, and a cut-short file, a wrong magic number, a second skin, an unread extension, a stride too small or not a multiple of its component, a stride on what is not an attribute, a missing attribute, a scale channel, two translating joints and uneven inputs all throwing. Run on its own: `node frontend/tests/t48-gltf.mjs` |
| `frontend/tests/t49-clip.mjs` | The clip player (`frontend/src/07h_clip.js`, in Node): `Quat.fromEuler` against `M4.trs`, a clip sampled at a time (before the start, past the end, looped, `NaN` and the infinities, a wrap that rounds below 0, a sweep of 100,000 accumulated times, a clip of one frame, no hip), `clipTime` at its hand-worked points and for any `t`, `poseBlend` (the short way round) and `poseMask`, and `poseMats` on a two-joint body (the pose, the skin matrix, `rootM`, a child listed first, `map`, `hipJ`). Run on its own: `node frontend/tests/t49-clip.mjs` |
| `frontend/tests/t50.mjs` | The skinned draw (`ASSETS` in `frontend/src/07i_gltf.js`, `SKIN` in `frontend/src/07j_skin.js`): nothing asked of `frontend/assets/` until a body is wanted, the Tanker's body fetched and uploaded (53 joints, five meshes of 15,999 triangles), queued in its rest pose and drawn one draw per mesh with `R.stats.skinDraws` and `figTris`, two requests for it (manifest and body), a missing file, a file that does not parse and an entry with no file each `"failed"` and asked for at most once, a clip set with each clip's `loop` and the set's `hip` under `ASSETS.HIP`, each figure drawn under the trip it was queued under, the 257th `SKIN.queue` refused with the frame still drawn, and a body whose images do not decode or whose mesh upload throws `"failed"` with one warning, no error and every GPU object it made deleted. Then the player's Tanker drawn rigged (`frontend/src/07k_rig.js`): its body queued and its gear drawn in place of the block figure, the fallback pose (a raised block arm and leg, the rest pose `stand` but for the elbow and knee bends, the hips' drop), finite joint matrices in 32 states and moves, the clips (`RIG_CLIPS`: every Tanker move and state on a clip or on `RIG_FALLBACK`, each move's marks inside its clip with its hit at the active window's start, the mace's tip or the shield ahead and in reach mid-swing, the death lying down once with an untilted root, locomotion repeating every 2 pi of `walk`, the guard's clip on the upper joints over locomotion's legs, the blend over `RIG_FADE` and none from a stale pose), the read-backs (`handR`, `handL`, the mace's tip on the figure's right), and a class change (blocks for the Assassin, rigged again for the Tanker with nothing fetched or uploaded). The jump: `air` on `jump_start` then `jump_loop` and a landing on `jump_land` for 0.2 s, on clips with the root at `p.y`, and hanging and climbing a 2.8 m wall on the fallback on purpose (`RIG_FALLBACK`), the hands at the edge and the root where the block figure is drawn. Takes `frontend/shots/rig-rest.png`, `rig-tanker-idle`, `rig-tanker-guard`, `rig-tanker-t1-hit`, `rig-tanker-dead` and `rig-tanker-face`. Also: rows queued outside a frame not drawn by the next, a manifest entry with no usable `hip` failed with nothing asked, a look whose level of detail is not in its body drawn as blocks with one warning, and last a draw that throws inside the flush (no throw out of the frame, one warning, blocks from then on). Run with `FIGS=rigged JUMP=1` in `hub` mode (without `JUMP=1` the jump's steps pass as skipped), and again with `MISSING=1` (a fresh page whose manifest names a Tanker file that is not there: blocks, one warning, no error) and with `BADSHADER=1` (a fresh page whose skinned program will not build: the Tanker in blocks for ten frames, one warning, no error; `frontend/shots/rig-tanker-badshader.png`) |
| `frontend/tests/t50-sheet.mjs` | The Tanker's contact sheet: the rigged Tanker alone in cave 99 in every pose its clips give (idle, run, each move's wind-up, hit and recovery, the guard, dodge, hit, guard break, heal and death, and the flight, the fall, the landing and a real hang and climb) three quarters from the mace side, and each hit from the game's camera; asserts only that each was drawn rigged with finite matrices, the judgement is by eye (`frontend/shots/sheet-tanker-*.png`). Run with `FIGS=rigged JUMP=1` in `smoke` mode (without `JUMP=1` the real hang and climb pass as skipped) |
| `frontend/tests/t51.mjs` | A rigged figure on a page opened from a file: with `figs` rigged and the Tanker picked, its body is `"failed"`, no rig is made, nothing is queued, the block figure is drawn and no error is logged. Takes `frontend/shots/rig-file-blocks.png`. Run with `FILE=1` in `hub` mode |
| `frontend/tests/t52.mjs` | The stand-in crowd (`rigCrowd` in `frontend/src/07k_rig.js`, the dev menu's Stand-in crowd): in cave 99 and the big cave as the Tanker, every upright enemy in view drawn as the stand-in body, at most 12 near, two frames posing each near figure twice and each far one once, figure triangles in budget, fewer draws than block figures, a far figure following its enemy on a frame it is not posed, the figures past a full joint texture drawn as block figures, only the player skinned with the crowd off; the frame test on a rigged scene with the crowd (its Stand-ins and figure triangles what was drawn), a stand-in file that failed (the row marked, the last line not saying the crowd is on), figures at blocks with the switch on, a Tanker whose files failed (the line `figures blocks` with its note), and two scenes whose files do not come within a shortened wait not timed, each marked and named on the last line. Takes `frontend/shots/crowd-cave.png` and `crowd-big.png`. Run with `FIGS=rigged` in `smoke` mode |
| `frontend/tests/t53.mjs` | A rigged Tanker in Glowcap Grove: once its files are in, drawn rigged in a world that draws with the see-through program (`R.seeing`), one skinned draw a mesh, every joint matrix finite and no logged error; and under a bad trip of 0.75, the frame's trip non-zero round the flush and put back after it, the body drawn true (as the block player is). Takes `frontend/shots/rig-grove.png` and `rig-grove-trip.png`. Run with `FIGS=rigged` in `smoke` mode |
| `frontend/tests/t54.mjs` | The jump's switch: the key and pad tables with it on and off, the keys an old save gives, there and back, a save that a build without it reads right, old pad sets, the Controls screen, How to play's Jump line and the hint line, and the dev menu's button, with screenshots. Run with `JUMP=1` in `title` mode |
| `frontend/tests/t55.mjs` | The Jump bar on a phone, with real touches: drawn in its box at the other buttons' opacity, pressed in its middle and at its points and not off its slanted corners, held with the stick under the other thumb, gone in a co-op run with the buttons where they were, never over an open plaque's card, let go when it hides and by a blur, a pause and a cancel, and today's layout with the jump off, with a screenshot. Run with `JUMP=1` on every device: `JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t55.mjs` |
| `frontend/tests/t56.mjs` | Blocks: what a body stands on, its room, the push out of a side, a corner, a seam and a gap too narrow, walking (kept out of slots too narrow, along walls, round corners), lines and sight at a height, what only touches and what has no crack, the gap to the nearest, and moving blocks on a clock that starts over; every world with an empty list and its floor at 0, and seeing as it did; a world of blocks with every field the cave has, its mesh (light tops, dark sides, a bright rim), and its zone: no run, map or score, dying there, the way home, and a co-op run ended by it, with two screenshots. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t57.mjs` | The jump: its height and length at 30, 60 and 120 steps a second, one press one jump, presses just too late and too early, what is refused in the air and fires on landing, from a dodge's tail and an attack's recovery, steering, a dodge, a knock and every class's lunges at an edge, falls on thin floors and in every state, lips, heads and narrow gaps, noise, when it is refused, water, leaving in mid-air, the left thumb, moving blocks, jumps and dodges off them that end at the same place at any rate, random play among blocks, and seeded fights that are the same with the jump on and off and as they were before it. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t58.mjs` | The ledge grab: walls up to 2.9 m from a stand and not 2.95 m, gaps of 5.5 and 6 m caught by the hands, 7 m not cleared without them by a press on the block, and the widest gap the same at any rate, hanging and the choice to climb or let go, what is refused there, a ledge just let go of and others caught at once, lips on the top, ledges with no room, the stick's angle and the rise it needs, a ledge passed at the fastest fall, every way a hang is ended, a lift from below, ledges that move and blocks that move over them, dying off the ground, and random play among moving blocks with room around the body at every step. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t59.mjs` | What is seen and heard of the jump: no bob of the camera in a hop, a climb and a long fall kept up with and on screen, blocks as walls to the camera at rest, a least distance and the player on screen with a tall one at their back, no dive, jolt or sudden turn of the view under slabs, off ledges, from a standing start close by, backing up to a low block, catching a ledge with a platform behind, under a moving slab, turning and running through random blocks, hops beside blocks that leave the camera still, the view's swings beside a wall counted, a fall backing off a ledge with a wall at the back kept on screen, looking about under a slab, the view at rest within a second, the player showing through a block in the way, the shadow on what is below, every class's moves drawn 5 m higher on a block 5 m up, steps over a lip smoothed and landings not, the hands at a ledge's edge and the body out of the wall, a figure let go of that never rises, no second take-off after a hit in the air, a siren's rings at the player's height, and when each sound plays, a wall run, a swing and a pad's launch drawn 5 m higher on a slab 5 m up, the camera through a wall run and a swing, every class's pose on a wall (the body flush, the near hand on it) and on a rope (both hands on it), the rope drawn and the pad's flash, and How to play's words for runs, ropes and pads, with sheets of every class's poses, on a wall and on a rope, the shadow and the camera, and a cave. Run with `JUMP=1` in `smoke` mode, and with `FIGS=rigged` too |
| `frontend/tests/t60.mjs` | The test world: its courses' gaps, steps, drops and walls measured on its blocks against `COURSE_SIZES`, each signed, the ways on their blocks, the tower climbing over itself, a fall off each course and the middle back at its pad within 0.1 s with full health and nothing recorded, a death, a reset of the moving blocks and the rising floor, the floor's start on the first jump, its rate, touch, stop and three speeds, every pad walked to from the middle with no jump, a pause on a ferry and a lift, the squeeze rule, a jump off a mover 1.4 m longer, the moves' courses (wall runs, ropes, jump pads) sized and signed, each with a way in of 4 m from the middle, every wall run's landing 2 m or more into its block for every class, every class driven through every course with the moves, the eight first courses as they were, and the frame cost of each course, with a screenshot of each course, the platforms moving and the floor risen. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t61.mjs` | The jump's tuning and a run through the courses: the driver of `frontend/tests/lib/course.mjs` takes the tanker through all eleven courses (the fight's foes and trap taken away) and the other eight classes through `sprint`, `ledges` and `movers`, on keys alone and in 90 s of play each, with the camera never nearer than 1.5 m and the player never off the screen; each stepper of the dev menu moves its number by its step both ways, `h` raises the next jump's top by 0.05, a kept tuning is read again at load, a bad one is ignored and the reset brings the numbers back, with a screenshot of the steppers. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t62.mjs` | Enemies' attacks and height: the Warden's slam, the brute's crush, the aftershock, the crocodile's tail, rear and falling ceiling and the eel's shock hurt a player standing and pass under one who jumps (the ceiling reaches every height); a husk's and a brute's swings still land at the top of a jump; a husk reaches a player on a 1.3 m block and not on a 2.5 m one; the spitter's shot jumped, climbing to a player on a block, stopped by a wall; nothing gained by a clear, not even in a dodge; a hold in the air and the fall after; nothing with the switch off; every `ground` kept by a rank; with screenshots `t62-swing` and `t62-bolt`. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t63.mjs` | The player's attacks and height: a swing reaches a husk on a 1.3 m block and not on a 2.5 m one; an arrow, locked or not, climbs to a husk on a block and comes down from one, and a slab stops it; on the flat a level arrow hits a rat, a piercing one three husks, and every class's t6 fight is the same with the jump off and on; Nova and the orb reach `r` up and down and a block between shields; a mine keeps its level; the lock takes what is in view at any height and holds through a climb; no execution out of reach; a jump stops at a husk and goes over a rat, a player on a brute's head slides off, bodies apart in height do not push; with screenshots `t63-shot` and `t63-lock`. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t64.mjs` | Enemies on their own level among blocks: a level's field, `makeEnemy`'s `lv`, a husk goes round a block to the player and is never in it, a husk and a brute on a 2.5 m block never leave it whatever strikes them, a husk out of reach of a ranger on a ledge takes cover after 3 s, hides, goes home after 8 s and comes back when it can reach, with nowhere to hide it goes furthest, a spitter stays and shoots, no cover in cave 99; course 8, `fight`: the trap's slam jumped and stood in, its four foes made anew on a fall and on walking in; an enemy drawn on its level; with the screenshot `t64-fight`. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t65.mjs` | The classes' moves among blocks: Rush, Leap Shot and an execution's step stop at an edge, Blink, Rush, Leap Shot, Grapple and a rift's end stop at a wall, Blink crosses a gap to the same level and stops short of a lower one, Blink and Grapple go to a brute up on a block or refuse with nothing spent, rifts carry the player at each end's height and an enemy only between ends on its level, a Drop, the Sapper's kick and a cave-in keep bodies on their levels, the guardian and Starfall do not see through blocks, and on the flat every one is the same with the jump off and on. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t66.mjs` | The seam for air moves: every world has `ropes`, blocks carry `run` and `pad`, `heightClear` and what calls it forget the moves, the hang lets go through `airMoveDrop`, and a stand-in move is caught, placed, carried, let go and dropped where the seam says, and never asked with the jump off. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t67.mjs` | The jump pad, at 30, 60 and 120 steps a second: the throw's top at `JUMPPAD.h` over the pad for the tanker, the ranger and the healer, a sprint's speed kept and a speed past any run kept whole, a dodge held to the class's run, no throw for the dead, the held or a close-up, a rising pad adding its speed and a sinking one not taking any, a low ceiling stopping the flight with the body never in it, nothing with the jump off, and its look (shot `t67-pad`). Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t68.mjs` | The wall run, at 30, 60 and 120 steps a second: caught from a sprint jump at a slant on a marked wall and not straight in, on an unmarked one or falling too fast, a 2.4 m wall a ledge first from any distance, no run with under 1 m of face ahead or on a post, no catch while rising faster than `JUMP.grabV`, the curve exact and the distance `s * WALLRUN.t`, the kick, a chain across walls 5.3 m apart that never climbs, a wall let go of not caught again, every way of letting go, a state taken, moving walls, a husk's hit and a `dot` hit, a body pushing a runner, every class, the stripe (shot `t68-stripe`) and nothing with the jump off. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t69.mjs` | The rope swing, at 30, 60 and 120 steps a second: caught from a jump and not walking under it, 1 m aside or within 0.5 m of its top, pumping up to `ROPE.maxA` and braking, the same swing at every rate, Jump and Dodge letting go, the same rope not caught again for `ROPE.letGo`, a wall and a slab in the swing's way, a hit, a pause, every class and nothing with the jump off. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t70.mjs` | Streams, blocks that go one way and start over, at 20, 30, 60 and 120 steps a second: each where its clock puts it, a player who stands, runs or sprints at a whole wall shoved to its end with room at every step, squeezed only with nowhere to go, a bump ridden, whatever holds on let go as it starts over, an alcove and a pit out of its way, a pause, and the test world's movers as they were, with two screenshots. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t71.mjs` | Falling stones and doors, at 20, 30, 60 and 120 steps a second: a stone set off by who stands on it or hangs from it alone, jumped off as it shakes and falls, ridden down and up, carrying or passing whoever it meets on its way back; a door that opens for a player near it with a clear line to it, a fake that rattles and never opens, a husk asleep behind a shut door and its way round and through, starting over and a pause, with two screenshots. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t72.mjs` | Hazards, at 20, 30, 60 and 120 steps a second: blades met all along their way and jumped, once each 0.8 s, in every state of the player, rollers that no sprint jump clears and the wall run does, guns that fire by the clock, their shots stopped by walls, parried and dodged, gusts that move the player by the same way at any rate and not on a ledge, a wall or a rope, enemies let be, no sound from far off, starting over and a pause, with three screenshots. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t73.mjs` | The Obstacle Yard: its shape and signs, pieces built in lanes that run each way, the doorways between the two worlds, the corridor's hiding places and its every leg run untouched, the stones that hold, the bridge's gusts and balls, the maze's ways, foes and doors, the bobbing platforms' jumps, no course reached from the one beside it, every class through all five courses on keys alone, what it costs, and the dev menu's buttons, with screenshots. Takes a few minutes. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t74.mjs` | The Lava Tower: its core, landings and sections for any number of them, a lane with a base height, how far one falling stone sinks, the lava that waits at a landing and rises once it is left, the same at 30, 60 and 120 steps a second, checkpoints, being sent back by the lava, a squeeze or a death and in every state, its enemies, a pause, the top, every class through the first section on keys alone, and nothing of it in any other world, with two screenshots. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t75.mjs` | The Lava Tower's climbs that are kept: the store (written at each checkpoint, send-back, leaving and 5 s of the timer, and when the page is hidden or closed, to the digit), a page loaded again in the middle of a test that carries on from the question, the tower's doorway and the three answers (guard, keys, controller, Back gesture, the fit on the screen), stay out, the top and the bests, fifty kept, another layout, a damaged or refused store and a later build's, another class, two pages, and the doorways out, with a screenshot. Run with `JUMP=1` in `smoke` mode; the question's fit and the Back gesture are read with `DEVICE=<id>` |
| `frontend/tests/t76.mjs` | The Lava Tower as it is seen and heard: the timer, the difference to the best, the best, the section and the lava's distance on the screen, no tool or ability for any class, only what is near drawn and firing, signs by height, the lava's rumble and none in a pause, reduced motion, the lines clear of the buttons and of a section's sign, the death screen and the dev menu's row, with screenshots. Run with `JUMP=1` in `smoke` mode, and on every device |
| `frontend/tests/t77.mjs` | The Lava Tower's ledger of climbs: the lectern beside the tower's doorway in the test world (its block last, clear of every course and doorway), the prompt and Interact, a tap and a pad's button, the hall's lectern still the run ledger's, the rows with their exact texts and the best of each layout, one climb section by section, an empty store, a damaged one (text only, no element), the press that opens it, Back by button, key, pad and gesture, the fit and scrolling, with screenshots. Run with `JUMP=1` in `smoke` mode, and on every device |
| `frontend/tests/t78.mjs` | The Lava Tower's sections, every one that is built: every class through each on keys alone from four moments with its times and its margin to the lava, section 6 with its foes killed too, how fast the lava is in each section, the whole tower climbed in one go by two classes, landings that nothing reaches, the lava coming for who stands still anywhere, no way past a landing for any class by straight or steered jumps or thrown by a jump pad, a wall run or a rope, every obstacle seen before it can hit, the corridor's obstacles at the Yard's sizes, the bobbing platforms' jumps, the ropes' and wall runs' sizes and landings, the bridge's gusts and balls, the door maze's rooms, doors, ways back and foes with nobody over its walls, the spitter over the ledges, a death to a husk, and what a step and a frame cost, with screenshots. Takes about 15 minutes; `SECTION=bob` and so on asks one section alone. Run with `JUMP=1` in `smoke` mode |
| `frontend/tests/t79.mjs` | The hall's doorways to the test world and the Lava Tower: where they stand, in and back out in front of each, the tower's question asked in the hall, Stay out for every class, the gates' lights kept, and both sealed with the jump off and in co-op. Run in `hub` mode with `JUMP=1` |
| `frontend/tests/coop-healer.mjs` | The Healer on the co-op host: the guardian's cancel of a wind-up and of the act of the swing its page saw (never a boss's), no life steal into a proxy, the book slam's knock held to 0 to 20, the kill event's ward field, and which players a Mend reaches (in range, alive, there, a Healer's own). Run on its own: `node frontend/tests/coop-healer.mjs` |
| `frontend/tests/codes-print.mjs` | Not a test: writes every plaque code in `frontend/tests/codes.local.json` in all four notations to `frontend/tests/codes.local.md`, which git ignores and which must never be committed. Run in `title` mode |

The co-op Node tests run without a page: `node frontend/tests/coop-host.mjs` (gates by id, `COOP_V` 8, a page's save never opening a co-op gate),
`node frontend/tests/coop-wire.mjs`, `node frontend/tests/coop-warden.mjs` (the Warden for two
on the host: its health, its four phases and their roars, its attention, the grab and the seal),
`node frontend/tests/coop-healer.mjs` (the Healer on the host: the guardian's cancels, its hits and kills, the slam's knock),
`node frontend/tests/coop-caves.mjs` (caves, big caves for
two and the co-op hall compared across browser engines), `node frontend/tests/coop-relay.mjs` (the relay
under `wrangler dev`) and `node frontend/tests/coop-e2e.mjs` (the built page on
localhost:8123, the relay on localhost:8787 and several Chromium pages hosting
and joining by code, meeting in the hall and going through E together).

The touch scripts `t14` and `t15` run under emulated phones and tablets. Run
one device with `DEVICE=pixel-9 SCRIPT=$PWD/frontend/tests/t14.mjs node frontend/test.mjs smoke`,
or every device in `frontend/tests/devices.mjs` with
`node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`. Screenshots are named
`frontend/shots/<device>-<name>.png`.

`frontend/tests/t1.mjs` is an early real-time script kept for reference; the others drive
the simulation directly and are the ones to copy.

## Continuing the work

`CLAUDE.md` holds the rules that apply to every change and an index of
`docs/notes/`, which has one file per system: how it fits together, recipes for
adding a class, move or enemy, tests and known problems. `docs/notes/status.md`
has the history and the backlog. Read `CLAUDE.md`, and the notes for what you
are changing, before changing code.
