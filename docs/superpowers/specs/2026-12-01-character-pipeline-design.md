# Character pipeline: rigged players and enemies

Design of 2026-12-01, approved by the owner the same day. A fresh reviewer has read
it as a builder would and its four questions are answered in the text
(sections 1, 2, 9 and 13). It is the second of the
four projects the owner asked for that day (online play, this one, class looks
and outfits, environment detail). The research behind it is in
`research_notes/Fullstack revitalisation/`: `character_models.md`,
`combat_animation.md`, `animation_gaps_free_clips.md` and
`animation_gaps_making_clips.md`. Numbers marked "measured" were read from the
files on the owner's machine on 2026-12-01; numbers marked "guess" are first
values to be measured in Stage 1 and changed freely.

Paragraphs headed "Corrected 2026-12-02" were written when Stage 1 was built, where the build
departed from the text before them; the text before them is left as it was approved. What
Stage 1 built, with its measurements, is in `docs/notes/characters.md`.

## Intent

The game is moving from a prototype to a full build. Its characters are built
from boxes and spheres (270 to 540 triangles a player) and posed by code every
frame. The owner wants them replaced by rigged models with real animation:
each class clearly its own, light enough for a phone, in a look nearer to old
RuneScape than to a toy, and with every look seen in the mock-up gallery kept
for later as unlockable packs. Enemies are part of it, so that detailed
players do not fight block enemies.

## Goals

1. All nine classes are drawn as rigged, textured bodies on one shared
   skeleton, with a clip for idle, movement, dodge, guard, hit, death and
   every attack that a free clip fits, and a sensible pose for the rest.
2. A player can tell the nine classes apart at a glance at game distance.
3. The eight upright enemy types are drawn the same way on the same skeleton.
4. The twelve creature types keep their bodies and moves and are redrawn so
   that they sit beside the new characters.
5. Fights play exactly as they do today: no move's timing, reach or damage
   changes, and nothing changes on the co-op wire.
6. Nothing is spent. Every asset is free of charge and may sit in a public
   repository.
7. The room server (the co-op host copy) builds no figure and loads no model.

## Non-goals

- Final class looks, the outfit shop, the KayKit packs and any paid pack.
  That is the next project. This one must leave room for them (see "Looks").
- New moves, new enemies, executions with paired clips, facial animation,
  cloth or hair simulation.
- Replacing the renderer. Three.js is left for the environment project to
  decide.
- Shadows, outlines or post effects.
- New art for the creatures or the bosses.

## Anti-goals

- A move whose hit lands at a different moment from the one the clip shows.
- A figure that is ever invisible, in a rest pose with its arms out, or
  frozen because a file has not arrived or a clip is missing.
- A phone that ran the game before and cannot run it now.
- Raw downloaded packs, or anything under a licence that forbids
  redistribution, committed to the repository.
- Looks that differ between two co-op players in a way that matters to play.

## Constraints

- The published page is built by `frontend/build.mjs` from `frontend/src/*.js`, concatenated
  into one scope with no imports. That stays.
- Files `^0[1-6]` are also the co-op host copy and must load in Node and in a
  Worker (`CLAUDE.md`, "Rules of the build"). Online play is moving that copy
  to a server (`2026-12-01-online-play-design.md`), so anything that makes it
  lighter helps both projects.
- The owner retired the single hosted page and the no-dependency rule for the
  full build on 2026-12-01. This project is the first to use that: models are
  separate files, and the build step may use npm packages. The game's run-time
  code stays free of dependencies.
- Tests load `frontend/dist/index.html` from `file://` today (`frontend/test.mjs:78`), where a
  page cannot fetch a file.
- A big cave for two holds up to 188 enemies (measured by
  `frontend/tools/host-bench.mjs`).
- No frame rate has ever been measured on a real phone (`rendering.md`,
  `sewer.md`).
- Blender is not installed and must not be needed.

## What exists today

The detail is in `docs/notes/rendering.md`, `player.md` and `enemies.md`. The
facts this design leans on:

- **Timing is data.** `MOVES` (`frontend/src/06_game.js`, 43 player moves) holds each
  move's `wind`, `act` and `rec`, and the hit test is a cone from the player's
  position and yaw. Nothing in the simulation reads a pose. A few timings live
  in code (execute lands at 0.26 s, blink at 0.12 and 0.2 s, a hit lasts
  0.34 s) and the pose code repeats them.
- **Poses are code.** `posePlayer` (`frontend/src/07_render.js`) writes angles from the
  player's state, timers and class; the `anim` field of a move picks one of 20
  attack styles. Enemies use `poseEnemy` with six attack styles, and the D
  gate's types replace or extend it through `EPOSE`.
- **A block figure has no elbows or knees.** `makeFigure`
  (`frontend/src/05_figures.js`) builds root, hips, chest, head, two arms each ending
  in a hand node, and two legs.
- **Drawing reads figure nodes back** for effects: weapon tips, the hand for
  the grapple line, the Healer's book, eyes, wind-up glows, a boss's core
  (`R.nodePos`). Gameplay reads only `e.fig.o.sc` and `e.fig.eye`.
- **The host copy builds figures and never draws them.** `makePlayer`,
  `setClass` and `makeEnemy` call the figure builders, and all of `05*` is in
  the host copy.
- **One lit program draws everything** (`FS_LIT` in `frontend/src/02_gl.js`): flat
  normals from screen derivatives, up to eight point lights, three-step toon
  for figures, a rim colour, an emissive colour, fog. A figure costs one draw
  call per box or sphere, 13 to 22 for a player.
- **Co-op sends state, not poses.** A snapshot carries each player's and
  enemy's state, time in state and move index, and the friend's page poses
  the figure from those with the same functions.

## Approaches

Three ways of drawing the new characters were weighed.

**A. Teach the game's own renderer to draw rigged models.** It gains a model
loader, bone-driven meshes, textures and a clip player. The world, its
effects and the 44 test scripts are untouched. Characters get the cave's
lights, fog and toon shading for nothing. The creatures' code-built bodies are
already drawn by it. Cost: about a thousand lines of skinning and clip code to
write and keep. It buys nothing new for the environment project.

**B. Replace the renderer with Three.js.** Everything is rebuilt on it: caves,
water, sprites, effects, characters. It brings loaders, shadows and post
effects. Every screenshot test changes and the game takes weeks to look as it
does today, while online play is rebuilding the server side.

**C. Three.js for characters only, over the current renderer.** Two renderers
share one canvas. The lighting has to be written twice and kept in step, and
the two fight over the graphics state.

**The owner picked A** on 2026-12-01. The pipeline writes standard glTF binary
files, so a later move to Three.js would reuse every asset.

## Decisions the owner made (2026-12-01)

- **Quaternius is the default family.** A new player sees Quaternius bodies.
  All 30 looks in the mock-up gallery stay as possible unlockable packs,
  KayKit's among them, but no KayKit body is built here.
- **Free only, for now.** The Quaternius paid tiers (outfits $20, animation
  libraries $9.99 and $14.99) are not bought. The design must let them drop in
  later without rework.
- **Mesh2Motion's clips fill the gaps.** The owner watched 31 of them on a
  Quaternius body and judged the motion acceptable.
- **Enemies are in this project.**
- **Creatures keep their code-built bodies, improved** (option A of three).
- **Approach A** above.

## The design

### 1. Sources

| Source | Used for | Licence | How it arrives |
| --- | --- | --- | --- |
| Quaternius Modular Character Outfits - Fantasy, Standard | Ranger and Peasant outfits, male and female, as whole outfits and as parts (arms, body, legs, feet, hood, pauldrons) | CC0 | The owner's download (itch.io needs a person) |
| Quaternius Universal Base Characters, Standard | Two full bodies (for heads and hands), eight hair and brow pieces | CC0 | The owner's download |
| Quaternius Universal Animation Library 1 and 2, Standard | 84 clips at 30 fps, each with and without root motion | CC0 | The owner's download |
| Mesh2Motion (`github.com/Mesh2Motion/mesh2motion-app`) | 163 hand-keyed clips at 24 fps on a skeleton with the same joint names | CC0 | Public GitHub, fetched by script |
| KayKit Adventurers 2.0, free | Weapon and prop models only (swords, dagger, bow, staff, axes, shields, books, quiver) | CC0 | The owner's download |

All five are already on the owner's machine under
`.superpowers/model-gallery/assets/`, which git ignores.

The skeleton, measured from `Male_Ranger.gltf`: 65 joints, in file order
`root, pelvis, spine_01, spine_02, spine_03, neck_01, Head, clavicle_l,
upperarm_l, lowerarm_l, hand_l`, four joints for each of five fingers (the
fourth a tip joint named `_04_leaf`), the same arm for `_r`, then `thigh_l,
calf_l, foot_l, ball_l, ball_leaf_l` and the same for `_r`. That is 53 working
joints and 12 tip joints. Mesh2Motion's has the same names and parents with
`Head` spelt `head` and one extra `head_leaf`.

**The files share joint names, not joint orientations.** Each file's bind pose
(from its skin's inverse bind matrices, not from its nodes, which differ
again) was compared with `Male_Ranger`'s, in degrees, measured:

| File | Largest differences |
| --- | --- |
| `Male_Peasant` | none |
| `Superhero_Male_FullBody` | clavicle 2.5, first finger 2.3 |
| `Female_Ranger`, `Female_Peasant`, `Superhero_Female_FullBody` | neck 7.8, foot 4.6, thigh 2.7, pelvis 2.4 |
| Animation Library 1 and 2 (the clips' own skeleton) | neck 6.0, foot 4.1, spine 3.1 |
| Mesh2Motion | clavicle 12.4, neck 11.6, first finger 11.5, head 3.3 |

**Corrected 2026-12-02**: the table missed two differences. The animation libraries'
`spine_03` is 11.1 degrees off the outfit's in the world, the largest of theirs (their neck
6.0, foot 4.1 and spine 3.1 agree), and `Superhero_Male_FullBody`'s thumbs are 13.4 degrees
off (its clavicle and other fingers agree). The asset step measures and corrects every joint
of every file it reads, so this changes no plan: `characters.md`, "Clips".

All of them stand in the same pose (upper arm within 0.8 degrees, forearm
within 1.4), so only the joints' own axes differ. Joint positions differ too:
the female shoulders sit about 5 cm from the male ones. Section 2 says what
is done about both.

Triangle counts as shipped, measured: Ranger outfit 26,982 (the boots alone
9,172), Peasant outfit 12,894, a full body about 14,300, a hair piece about
2,900. Outfit textures are 4096 px and 6 to 12 MB each, with normal and
roughness maps the game does not need.

### 2. The asset step

A Node script (`frontend/tools/assets/`, run by hand, not by `frontend/build.mjs`) reads the
raw packs from a git-ignored folder and writes game-ready files to `frontend/assets/`,
which is committed. CI cannot download the packs, so the committed output is
what Pages publishes. A `sources.json` beside the script names every source
file, its pack, its licence and where it came from, and the script fails on a
file not in it. `frontend/assets/CREDITS.md` is written from the same list. No credit
is required by any source; the authors ask for one and get it.

It may use npm packages as dev dependencies (glTF-Transform and meshoptimizer
are the expected ones; the builder chooses). It does these things:

- **One set of joint orientations.** The house skeleton is `Male_Ranger`'s
  joint list with its bind orientations. Every body is written with those
  orientations: each joint keeps its own position and takes the house
  orientation, and the inverse bind matrices and the children's offsets are
  recomputed. Vertices and weights are untouched, so the body looks the same
  at rest. Joint positions stay each body's own, so a female body keeps its
  proportions. After this a clip is one set of joint rotations that every
  body plays with no run-time retarget and no second copy of any clip.
- **Bodies.** For each body recipe (see "Looks"), merge the parts onto one
  copy of the skeleton, cut the triangle count to the recipe's budget, drop
  the 12 tip joints, and write one mesh per material. Parts merged into one
  body must share joint positions: male parts with male, female with female.
- **Heads.** The free outfits have no head (the Ranger's hood is empty), and
  the free bodies are whole. Cut a head and a pair of hands from a full body
  by joint weight and add them to the recipe. The pack's readme says only the
  head should be used under an outfit.

   **Corrected 2026-12-02**: the Tanker takes the head only. The Ranger's arms already end
   in hands, so hands are cut from a full body only for a recipe whose parts have none
   (`characters.md`, "The asset step").
- **Enemy bodies** lose their finger joints too: the fingers are posed into a
  loose fist and their weights given to the hand, leaving 23 joints.
- **Textures.** Base colour only, resized (players 1024 px, enemies 512 px,
  guess), written as WebP. Class and enemy colours are made here by moving the
  cloth's hue, as the gallery's `recolour` does, not at run time.
- **Clips.** One file per clip set. Quaternius clips are taken from the files
  without root motion. Every clip, Quaternius's included, is carried onto
  the house orientations (below); Mesh2Motion's are also resampled to 30 fps. Finger tracks are dropped except for a
  fixed hand pose per weapon grip. A table in the script gives each output
  clip its source, an optional cut (start and end, so one take can become
  several hits) and an optional mirror (left for right).

   **Corrected 2026-12-02**: there is one fixed hand pose for every clip, a loose fist on
   all 30 finger joints, not one per weapon grip (a grip's pose is for the stage that needs
   it). The files still carry a rotation channel for each finger joint, since the reader
   wants every channel of a clip on one input.
- **A manifest** (`frontend/assets/manifest.json`) listing every body, clip set and
  prop with its file name, size and joint list. File names carry a content
  hash so a changed file is never served stale.

**Carrying a clip across.** For each joint, parents first: take the source
joint's world rotation in the clip, take out the source file's bind rotation
for that joint and put in the house one (world = source world x inverse of
source bind x house bind), then the local rotation is that with the parent's
result taken out. A source standing in its bind pose therefore puts every
body in its own bind pose. The pelvis's travel from its rest position is
stored as a fraction of the source's rest hip height and multiplied by the
body's own at run time (0.949 m for the male outfit, 0.917 m for
Mesh2Motion's body, measured). The same rule serves the animation
libraries, Mesh2Motion and any pack bought later.

**Corrected 2026-12-02**: the pelvis's travel is not stored as a fraction. The file holds the
pelvis's absolute local translation, already scaled by the house's rest height over the
source's (0.9491 m over 0.9167 m, for both animation libraries and Mesh2Motion). The reader
returns the travel (the track less the joint's rest translation), and the page scales it by
the body's `hip` over the clip set's `hip` (`characters.md`, "The model reader" and "Clips").

This was tried in the gallery (`.superpowers/model-gallery/page/clips.html`,
throwaway) on the male and female Ranger. An earlier version there copied
world rotations without the bind correction, which the owner watched and
found acceptable; it is off by the differences in the table in section 1.
Playing raw tracks, or correcting by the nodes' rest pose, is worse still.

The step's output is deterministic: the same sources and script give the
same bytes, so a re-run changes no committed file.

Output is standard glTF binary with quantised attributes, so any other loader
can read it.

### 3. The run-time: three small parts

All of it is new page-only code in files numbered `07` or later, with no
dependency.

- **A loader** that reads the subset of glTF binary the asset step writes, and
  nothing more. Files are fetched when needed: the bodies and clips of the
  class picked, and of the enemies the gate holds, on the way into the gate.

   **Corrected 2026-12-02**: nothing is fetched on the way into a gate. `ASSETS.want` is
   asked by a figure each frame it is drawn and fetches on the first ask, so the Tanker's
   files come the first time it is drawn rigged and the stand-in's when the crowd is first
   drawn; the figure is a block figure meanwhile.
- **A skinned draw.** A variant of the lit program takes joint indices,
  weights and a texture; joint matrices come from a float texture, one row
  per figure. Normals stay flat from screen derivatives, so a rigged figure is
  lit, tooned, rimmed and fogged exactly as a block one is. One draw call per
  material, two or three for a body.

   **Corrected 2026-12-02**: the Tanker has five materials (cloth, arm skin, head, brows
   and eyes), so five draws, which is under the 13 to 22 of a block player. Packing the
   small ones is Stage 2's to decide.
- **A clip player**: a pure function from (clip, time) to a pose, a blend of
  two poses, and a mask so the legs can follow one clip and the upper body
  another. No clock of its own.

**The simulation drives the clip.** A figure's pose is a function of the same
state the block poses read: the player's or enemy's state, its time in state,
the move, speed and facing. That keeps tests exact and makes the friend's
figure in co-op match without anything new on the wire.

**Fitting a clip to a move.** Each entry in a new table names, for a class
and a move, the clip and three marks in it: where the wind-up starts, where
the hit lands and where the recovery ends. The player maps `wind` onto the
first span and `act + rec` onto the second, so the clip's hit frame lands on
the simulation's hit time whatever the clip's own length. Quaternius's sword
chain is already cut this way (`Sword_Regular_A` 0.43 s and
`Sword_Regular_A_Rec` 0.97 s, measured). The moves run 0.30 to 1.15 s and
most Mesh2Motion attacks 1.4 to 3.0 s, so many play two to five times faster
than made.

**Movement.** Idle, walk, jog and sprint blend on speed. With a lock held the
legs take the strafe or backward clip that matches the direction of travel
against the facing. There are no diagonal clips: a diagonal blends the two
neighbours.

**Layers.** A hit flinch, the flask, a tool throw, wading (legs slowed, upper
body free) and firing on the move are upper-body or lower-body layers over
whatever else is playing.

**Corrected 2026-12-02**: wading needs no layer. The walk's phase follows the slowed speed, so
the legs slow by themselves.

**The fallback pose.** A state or move with no entry in the table is posed by
today's code. `posePlayer` and `poseEnemy` still run on a block figure that is
never drawn, and its hips, chest, head, shoulders and legs turn the matching
joints of the rig by their change from a matched standing pose. Elbows and
knees, which the block figure lacks, keep a slight fixed bend. So every move
is animated on the first day, the table fills in one clip at a time, and a
missing clip can never leave a figure in its rest pose.

Known to use the fallback at the start, because no free clip exists: a parry,
being held, the shotgun's pump, reading the book, the greatsword's spin, the
grapple's pull, and every boss move of the Warden.

**Corrected 2026-12-02**: a parry is not on the fallback. The simulation has no parry state (a
parry is the first 0.28 s of every guard), so the parry rides the guard's clip. On the Tanker
the fallback holds being held and the finishing blow, and any state or move no table names
(`characters.md`, "Clips and moves").

**Sockets.** Weapons, hats, the shield, the book, the quiver, the drowned's
cover and the like hang on named sockets: a joint and a fixed offset. A socket
is a node, so the read-backs listed above keep working through `R.nodePos`
with the names they have today (`handR`, `handL`, `headN`, `weapon`, `book`,
`tips`).

The hand's own axes, measured: +Y runs out along the fingers, +Z runs from
the little finger's knuckle to the first finger's (the line a held grip lies
on), and X passes through the palm (the palm is on -X for the right hand).
The middle of a closed fist is about 0.03 m to the palm side and 0.09 m out.
A blade leaves the fist along +Z with its edge along +Y. A two-handed weapon
lies on the line through both fists while they are within about 0.34 m, and
in the right hand alone otherwise, which hides the difference in arm length
between the two rigs. The gallery page does exactly this.

Weapons and class gear are today's code-built parts or the KayKit models,
whichever looks better beside the body: the builder chooses per item. Nothing
free exists for a mace, a sledgehammer, pistols, a shotgun or the forearm
device, so those stay code-built.

**Corrected 2026-12-02**: a socket is a joint and a fixed offset whose world matrix is written
into the block node of its name (`handR`, `handL`, `armL`, `armR`, `headN` and `chest` for the
Tanker), which is how the read-backs keep working. The children of a socket node (the block
mace under `handR`, the Healer's book under `handL`) are not moved: they keep the block
figure's matrices until a class's look puts that gear on its own socket.

### 4. When a file is missing

A figure whose files have not arrived, or cannot (the page opened from
`file://`, the old single hosted page, a failed request), is drawn as today's
block figure, and changes to the rigged one when its files are ready. Block
figures therefore stay in the code. This is also why the fallback pose costs
little: its machinery is the block figure's.

### 5. The room server builds no figure

The two values gameplay reads from a figure (`fig.o.sc`, `fig.eye`) move into
the class and enemy tables. `makePlayer`, `setClass` and `makeEnemy` ask
`figFor`, which builds a figure through `FIGS` on a page and returns `null` on
the host, whose copy leaves the `05*` files out; a figure is built when its
entity is made, as before. (A lazy accessor, a figure built on its first read,
was tried and made the host's step about three times slower:
`docs/notes/characters.md`.) After this no figure builder or pose function runs in the host
copy, `frontend/tests/t26-build.mjs` checks that, and its `HOST_MAY_NAME` list
shrinks. `frontend/tools/host-bench.mjs` records a room's memory before and after
(about 45 MB before, measured).

### 6. Looks

A look is a recipe: outfit parts, a head, hair, a cloth hue, sockets and what
hangs on them. A figure is chosen by class and a look number, which is always
0 in this project. The next project adds looks and puts the number on the
wire.

With two free outfits, a class is told apart by its colour, its head (hood,
hair, hat or helm), what it carries and one or two parts. Today's code-built
hats and gear carry over onto sockets, which is most of what makes each class
itself. First recipes, all the builder's to adjust on screen:

| Class | Body | Head | Carries | Hue |
| --- | --- | --- | --- | --- |
| Assassin | Ranger, no pauldrons | Ranger hood | Twin daggers | Cyan |
| Fighter | Peasant with Ranger arms and pauldrons | Bare, short hair, beard | Greatsword, cape | Orange |
| Tanker | Ranger with pauldrons | Code-built box helm and crest | Shield, mace | Gold |
| Mage | Peasant, female | Code-built pointed hat, long hair | Staff with its orb | Violet |
| Ranger | Ranger, stock | Ranger hood | Longbow, quiver | Green |
| Healer | Peasant | Ranger hood, circlet | Mace, open book | Azure |
| Enforcer | Peasant, dark | Code-built flat-brimmed hat | Two pistols; shotgun and rifle shown as today | Crimson |
| Sapper | Peasant with Ranger legs and boots | Code-built hard hat and lamp | Sledgehammer, vest of charges | Hazard yellow |
| Riftwalker | Ranger, female | Ranger hood | Curved blade, forearm device, glowing seams as an emissive tint | Magenta |

The three hidden classes are named here as the code names them. No plaque
code appears in any file this project writes.

### 7. Upright enemies

Husk, brute, spitter, drowned, the three overgrown versions and the Warden
are built with `makeFigure` today and share the players' skeleton here. Their
bodies come from the same free parts, cut much harder and recoloured (pallid
skin, drained cloth), scaled by the enemy's own scale. What marks each one
stays code-built on sockets: the drowned's manhole cover and weed hair, the
overgrown types' glowing caps, the Warden's plates and weapon, eye glints.

Clips: Quaternius's free zombie idle, walk and scratch, its hook, hit and
knock-back clips, and the players' clips where an attack style matches. Each
of the six attack styles (`over`, `sweep`, `thrust`, `seize`, `slam`, `cast`)
gets a clip entry or stays on the fallback pose. The training dummy stays a
post.

Because a cave can hold 188 of them, an upright enemy has a near body and a
far body, and only the nearest few are drawn in the near one. Far figures are
posed every other frame. Numbers under "Budgets".

### 8. Creatures

Rat, brood mother, bloater, eel, siren, drain grabber, the four grove caps,
the crocodile and the Pale Mother keep their node trees, node names and pose
code, so their tests keep their meaning. What changes is what a node draws:

- more primitives to build from (capsule, tapered cylinder, a lathe profile)
  and finer ones, inside the triangle cap `t25` already holds a figure to
  (12,000);
- a per-part choice of smooth shading, so a sac, an eel or a cap reads as
  round, not faceted;
- a vertex-colour gradient per part where a flat colour looks like plastic.

Each creature's body is rebuilt with these, one creature at a time, with its
screenshots as the check. The Warden is upright (section 7); the crocodile
and the Pale Mother are creatures.

### 9. Budgets (all guesses, to be measured in Stage 1)

| Thing | Budget |
| --- | --- |
| A player's body | 16,000 triangles, 53 joints, two or three 1024 px textures |
| An upright enemy, near | 3,000 triangles, 23 joints, one 512 px texture |
| An upright enemy, far | 800 triangles |
| Near enemies drawn at once | 12 |
| First download for one class entering the cave | 3 MB |
| Everything in `frontend/assets/` | 12 MB |

**Corrected 2026-12-02**: the Tanker's textures are five images, none past 1024 px on a side,
not two or three. The stand-in's is one image, but an atlas 1755 px wide by 512 high, not 512
px. Its far level takes a second simplification pass, and 215 of its 800 triangles span two UV
islands, so its texture smears. All else measured is inside the budget: `characters.md`,
"Budgets, measured".

`R.stats` gains a count of figure triangles and skinned draws.

**The phone measurement.** There is no baseline, so one is taken first.

- *What is measured:* the median and the 95th percentile of the frame time
  over 30 seconds, read from the page's own frame clock and shown on screen
  by a dev-menu entry. A plain build is served from this machine to the
  owner's phone on the home network.

   **Corrected 2026-12-02**: the frame test also shows Script ms (the page's own work in
   each frame, which the refresh does not cap, so it shows headroom), Figure tris and
   Stand-ins, and a last line that says what the rows drew rather than what was asked
   (`figures rigged, crowd on`), so a failed file cannot be read as a crowd. An off-screen
   upright enemy may take a near stand-in slot, so the measurement is a little pessimistic.
- *Scenes:* the hall; the solo cave's heaviest view (cave 99, 81,835
  triangles); a big cave for two, entered alone from the dev menu, standing
  where the most enemies are in view.
- *Baseline:* today's build, before any rigged code lands (the end of
  Stage 0).
- *The rigged build:* the same scenes at the end of Stage 1 with the Tanker
  rigged and a **stand-in crowd**: a dev-menu switch draws every upright
  enemy with one stand-in body (the Tanker's, cut to the near and far
  budgets and to 23 joints, playing the zombie walk), 12 near and the rest
  far, far ones posed every other frame. Without it Stage 1 would measure
  one skinned figure and say nothing about a cave of 188. This brings the
  near and far bodies, the 23-joint cut and every-other-frame posing forward
  from Stage 3 as a rig for measuring; Stage 3 makes them real enemies.
- *Pass (guess, the owner may change it):* in each scene the rigged build's
  median frame time is no more than 15% above the baseline's, and its 95th
  percentile is under 33 ms wherever the baseline's was.
- *If it fails:* the first levers are the far body for players too, 512 px
  textures, fewer near enemies and far figures posed every third frame.
  Budgets are reset from the result, and Stage 2's plan is written after it,
  not before.
- *Measured 2026-12-02: passed.* Two runs on the owner's phone read a median
  of 16.6 ms and a 95th percentile of 16.7 ms in all three scenes, the
  baseline's times, with no frame missed. No lever was needed and the budgets
  stand (`docs/notes/characters.md`, "The phone measurement").

### 10. Tests

- **The asset step**, in Node: every output body has the house joint names in
  order and is inside its budget; every clip has the expected joints and a
  length; every source file is in `sources.json` with a licence that allows a
  public repository.
- **The clip player**, in Node: sampling, blending and masks against
  hand-worked values.
- **The table**: every move in `MOVES` and every posed state of every class
  and upright enemy has a clip entry or is on a written list of fallbacks.
  The test prints the list, so the gaps are always known.
- **In the page**: the hit mark of each attack's clip falls inside the move's
  active window; every joint matrix is finite in every state; a weapon's tip
  sweeps where the hit cone is; a figure with no files draws as a block figure
  and a figure with files does not.
- **By eye**: a contact sheet per class and per upright enemy (idle, run,
  each attack at wind-up, hit and recovery, guard, dodge, hit, death), at game
  distance in the cave's light.
- **The harness** serves `frontend/dist/` and `frontend/assets/` over http from `frontend/test.mjs` on a
  free port in place of `file://`. One test keeps opening the page from
  `file://` to hold the block-figure fallback.

   **Corrected 2026-12-02**: `t51` holds the block-figure fallback on `file:`, and `t29`
   and `t30` also run with `FILE=1`, since they assert what a page on `file:` does (co-op
   refused, the room screen's message).
- Existing tests that read figure nodes (`t6`, `t22` to `t25`, `t28`, `t32`,
  `t36`, `t42`) keep passing. Where one reads an angle of a block arm that no
  longer draws, it is moved to the socket or the joint that replaced it, and
  the notes say so.

### 11. Co-op

Nothing changes on the wire, and `COOP_V` stays. The friend's figure is posed
from the snapshot's state, time and move exactly as today. `COOP_BUILD`
hashes sources only, so two pages with different asset files still play
together and merely look different.

### 12. Stages

One design, five stages, each with its own plan, each leaving the game
playable and published.

0. **The room server builds no figure** (section 5), and the phone baseline
   of today's build (section 9). Small, and online play's next phase wants
   the first half.
1. **Foundations and one class.** The asset step, the loader, the skinned
   draw, the clip player, the fallback pose, sockets, the http test harness,
   and the Tanker end to end. The Tanker is first because Quaternius's free
   clips fit every one of its moves (a one-handed chain, shield idle, bash,
   dash and block). Also the `figures` setting (section 13) and the stand-in
   crowd, and it ends with the phone measurement (section 9).

   **Corrected 2026-12-02**: the block clip is `Sword_Block`, a sword parry that draws the
   shield arm back, so the guard plays `shield_idle` instead and the idle is `idle`. The
   moves' marks, and the clips changed after looking, are in `characters.md`, "Clips and
   moves".
2. **The other eight classes.**
3. **Upright enemies.**
4. **Creatures.**

### 13. What the published page shows between stages

A setting, `figures`, is `rigged` or `blocks`. It costs almost nothing, as
section 4 keeps both drawing paths for good. A plain build defaults to
`rigged`. The published page defaults to `blocks` until the owner says
otherwise, and `?figs=rigged` on the address, remembered by the page, turns
the new figures on; that is how the owner's phone and a friend reach them.
So no visitor sees one rigged class among eight block ones, or rigged
players fighting block enemies, unless they ask to.

The recommendation is to make `rigged` the published default when Stage 3
lands, with the creatures following in Stage 4. The owner decides at each
stage's pull request, and `CLAUDE.md`'s "Primitive-built characters"
decision is rewritten when the default changes, not before.

Existing test scripts run with `blocks` and do not change until then. New
scripts run with `rigged`.

**The asset folder's weight in git.** Every real change to an output file
adds its bytes to history for good. With about 12 MB of output and a handful
of revisions that is some tens of MB over the project. If the history of
`frontend/assets/` passes 100 MB, the files move to object storage on the Cloudflare
account online play uses (to be costed then), which changes only the base
address the loader reads from the manifest.

### 14. Notes and rules to change as it is built

- A new `docs/notes/characters.md` and a row for it in `CLAUDE.md`.
- `CLAUDE.md`, "Decisions already made": "Primitive-built characters" is
  replaced by this decision; "Own renderer, not Three.js" stays, with its
  reason updated (the renderer was kept because the world and its tests are
  built on it).
- `CLAUDE.md`, "Rules of the build": the asset folder, that `frontend/assets/` is
  published beside the page, and that the raw packs never enter the repo.
- `rendering.md`, `player.md`, `enemies.md`, `d-enemies.md`, `coop.md`.

## Calls made here that the owner has not been asked about

1. A figure with no files is drawn as today's block figure, so block figures
   stay in the code for good.
2. `frontend/assets/` is committed: about 12 MB of binary files in a repository that
   has had none.
3. The old single hosted page, already retired, will show block figures only.
4. Tests move from `file://` to a local http server.
5. Players keep finger joints; enemies do not.
6. The Tanker is built first, and Stage 1 also builds a stand-in crowd so
   that the phone measurement means something.
7. The class recipes in section 6.
8. Hats, helms, the shield and several weapons stay code-built on sockets.
9. No Blender: the whole asset step is Node.
10. The published page keeps block figures until the owner switches it
    (section 13). Recommended: at the end of Stage 3.
11. What passes the phone measurement: within 15% of today's frame time and
    under 33 ms where today's build is (section 9).

## Left to the builder

- The glTF subset, the file layout under `frontend/assets/`, and how clip sets are
  split into files.
- Which npm packages the asset step uses.
- How the block figure's pose is turned into joint rotations in the fallback.
- Crossfade lengths, the locomotion blend, the bend of elbows and knees in
  the fallback.
- Which figure and pose files move out of the host copy, and their names.
- Per weapon: code-built or the KayKit model.
- Every number under "Budgets".

## Open risks

- **Phone frame rate is unknown.** Nothing here has run on a phone. Stage 0
  takes the baseline and Stage 1 measures against it before the other stages
  spend effort.
- **Clips at two to five times speed may look snatched.** The owner judged
  them at their own speed and with the gallery's "game length" switch. The
  contact sheets and a play session are the real check.
- **Mesh2Motion's clips are hand-keyed by a self-described non-animator**,
  with few joints moving. Any of them can be swapped for a paid Quaternius
  clip later by changing one table entry.
- **Cutting a head from a full body** may leave a visible seam at the neck. A
  hood or collar hides it for seven of nine recipes; the Fighter and Mage show
  a neck.
- **Two free outfits across nine classes** may not read as nine classes. If
  the contact sheets say so, the $20 outfit pack is the fix, and the recipe
  table is the only thing that changes.
- **Sideways and backward movement has one pace** and no diagonals. The paid
  libraries add eight-way jog and walk.
- **The creature pass is twelve bodies of hand work** and is the stage most
  likely to be cut short.
