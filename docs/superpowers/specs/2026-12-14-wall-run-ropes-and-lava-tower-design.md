# Wall runs, ropes, jump pads and the Lava Tower: design

Brainstormed with the owner on 2026-12-14. It builds on the jump
(`docs/superpowers/specs/2026-12-10-jump-and-height-design.md`, `docs/notes/height.md`).
Every number marked **(guess)** is a first guess until the owner has played it.
Everything marked **(call)** was decided by Claude during the brainstorm, not by the
owner, and can be overruled.

## Why

Now that the player can jump and catch ledges, the owner wants a hard climbing course
in the style of Total Wipeout and game-show challenges. It should be a tall structure
with lava rising beneath the player, obstacles to dodge and jump, and enemies on the
way. It should push the player's movement as far as it goes. It is also the proving
ground for later dungeons that are riskier and rely on traversal: the moves and
obstacle pieces built here are meant to be reused when those dungeons are scaffolded.

The owner mentioned a rising-goo climb from another game as an inspiration. Nothing is
copied from it, nor from any game show: no layouts, names or looks. Only the general
ideas are used: rising lava, stepping stones, a swaying bridge, a door maze, rushing
walls.

Success looks like this: the owner climbs the tower clean in about ten minutes, fails
some sections several times before getting past them, never feels a failure was the
game's fault, and is surprised by a few sections.

## Three projects, in this order

1. **The moves**: wall run, rope swing and jump pad, for every class, in any world
   that offers a wall of blocks, a rope or a pad, each with a practice course in the
   test world.
2. **The obstacle pieces**: hazards, falling stones, doors, wind, cannons, streams
   of blocks and the rest, each a piece a dungeon or the tower can place.
3. **The Lava Tower**: a world of its own, reached from the test world, with rising
   lava, checkpoints, a timer, a best time and a tower ledger.

The tower's sizes depend on the moves, so the moves come first. Project 1 is
designed in full below. Projects 2 and 3 record what was agreed and get a closer
design (and their own plans) before they are built.

**The owner's gate before project 3's sizes are final:** the owner's verdict on how the
jump feels (`status.md`, `feat/jump`) and on the three moves, on keyboard, controller
and phone. If either changes a number, the courses and the tower are re-sized.

## Goals

- Three new moves for every class, with no new button or key: the moves start from
  running, jumping and touching things.
- Each move feels exact and fair on keyboard, controller and phone, and gives the
  same result at any frame rate.
- A kit of obstacle pieces that later dungeons can reuse.
- A climb of about ten minutes for a player who doesn't fail, with real pressure
  from the lava and checkpoints that keep a failure from costing the whole climb.
- A record of past climbs, per section, so the owner can see which sections are too
  hard or too easy.

## Non-goals

- No new action, key, button or touch control for any move.
- Enemies don't wall run, swing, use pads, jump or climb. They are left for later,
  as in the jump's design.
- No moves in co-op. The jump is off whenever `NET` is set, and the moves go with it.
  The tower is solo only.
- No tilting, rotating or spinning surface to stand on. Everything that can be stood
  on is still an upright box. Things that spin are hazards that knock you back,
  never floors.
- No gravity flip.
- No wall runs on cave walls. The cave, sewer, Grove and hall don't change. A dungeon
  that wants wall runs builds those walls from blocks (**call**: cave walls are bumpy
  shapes with no clean face to run along).
- No class abilities or class tools in the tower (the owner). They come back when
  the dungeons built from these pieces are scaffolded.
- No library book, no pinning and no filters in the tower ledger.
- Acid instead of lava. The owner's alternative; kept for a later dungeon (**call**).

## Anti-goals

- A move that starts when the player didn't mean it to. Running straight into a wall
  must still be a ledge catch, and walking past a rope must not grab it. Grabbing a
  rope is always by touch, so it must only catch a player in the air (**call**).
- A move that is a better dodge. Like the jump, none of them gives invulnerability.
- A move that makes the jump's rules lie: a gap measured for the slowest class in the
  test world must still mean what it says.
- A failure in the tower that feels unfair: a hit from something the player could
  not see coming, or being sent back for being pushed by something they could not
  avoid.
- A section only some classes can finish. Every class must be able to finish every
  section with the jump, the ledge grab and the three moves alone.
- A published game that changes in any way outside the test world and the tower.

## Constraints

These come from `CLAUDE.md` and `height.md` and hold for every project here.

- **Height is asked only through `03h_blocks.js` and `06i_height.js`** and their band
  helpers. New questions for walls, ropes and pads join those files, or the new files
  of the hook list, which are subject to the same rule.
- Flat moves of the player go through `bodyMove` or `blockWalk`, never `p.x +=`.
  A move that says where the player is (as `p.hang` does) is placed by its own hook
  alone, and `bodyMove`, `separate` and the rifts leave that player alone.
- Every move is the same at any frame rate: heights worked out exactly, flights swept,
  no plain `v += a * dt; x += v * dt`.
- With no blocks, ropes or pads in a world, the game plays exactly as it does today.
  `t22`'s world hashes and t31's `GOLD` don't move. `jumpOn()` false turns every move
  off.
- `01` to `04` and `06` load in the co-op host copy: no DOM there. The new core files
  are `06k_*` onward, so they are in it and must load in Node and a Worker.
- All damage goes through `hitEnemy`, `hurtPlayer`, `grabPlayer`, `rootPlayer`. A new
  hazard hits the player through `hurtPlayer`, and the hook list's drop is called
  wherever `hangDrop` is today.
- Game code reads input with `held` and `hit`. Touch positions come only from
  `touchLayout`.
- New per-run state is cleared in `resetRun()`, and in `respawn` where it must not
  outlive a death.
- No new dependency. Everything is drawn in code.
- Each name is declared once across `frontend/src/`.
- The courses' ids and order are fixed; tests drive them from their `way`. New courses
  are added after the eight existing ones, without moving them.

## Approaches

**How the moves are built** (the owner picked B):

| | Good | Bad |
| --- | --- | --- |
| A. New states in the jump file, beside the hang and the climb | least new structure | `06i_height.js` is already 1,200 lines, and project 2 keeps adding to it |
| **B. A hook list of air moves, one file per move (picked)** | each move alone, tested alone; project 2's pieces plug in the same way; the ledge grab stays as it is | a new seam to design |
| C. A general physics layer, ropes as real pendulums, forces on everything | most realistic | a new engine under a jump whose rules are exact and hand-tuned; slowest on phones |

**What a failure in the tower costs** (the owner picked the second): back to the bottom;
**back to the last checkpoint, with the lava dropping back (picked)**; or health lost and
back on death.

**Where the tower lives** (the owner): **a world of its own**, not a ninth course.

**What a climb records** (the owner): **an on-screen timer, a best time kept on the
device, and a slimmed-down ledger in the test world** to see past climbs.

**Which walls can be run on** (the owner picked the second): every tall face of every
block; **only faces marked as runnable, drawn with a stripe (picked)**.

**Two facing walls** (the owner picked the second): a ladder, climbed by kicking from
one to the other; **capped, each run in a chain starting no higher than the last
(picked)**.

**Phones** (the owner agreed with Claude's pick): **the stick alone first**, help added
only if the owner's phone test asks for it.

## Project 1: the moves

### The hook list

- One table in core, `AIRMOVES` (**call** on the name), in the file that opens the
  run of new files (`06k_airmove.js`, **call**). Each move is an entry with three
  hooks:
  - `catch(p, part)`: asked in each part of a flight, as `ledgeCatch` is, in the
    state `"air"` alone. It returns true if the move took the player, having set the
    state and the move's own record on the player.
  - `step(p, dt)`: each step while in the move's state. It places the player (as
    `hangPlace` does) and decides when the move ends.
  - `drop(p)`: ends the move at once, leaving the player in `"air"` with the speed the
    move had (**call**: a hit throws them as it would in a flight).
- The move's states (`"wall"`, `"rope"`) join `AFLOAT`, so gravity and `fallStep`
  leave them to the move's own step.
- `airMoveDrop(p)` ends whichever move or hang holds the player. `hurtPlayer` (for
  a hit that throws), `grabPlayer`, `rootPlayer` and `playerDie` call it where they
  call `hangDrop` today. Whatever else takes the state is caught at the next step, as
  `rideStep` does for the hang.
- The order of asking in a part of a flight: the ledge catch first, then each move in
  the table's order (**call**: running straight into a wall must stay a ledge catch).
- Pads are not a state: a pad is asked where a landing is (`land`), and it launches.
  It is in the table only if the builder finds that cleaner.
- Like the ledge, each move has a cooldown for the thing just let go of, so a player
  is not caught again by the same wall or rope at once.

### The wall run (`06l_wallrun.js`, **call**)

- **Starting.** In the air, falling no faster than `WALLRUN.fallV` (about 6 m/s,
  **guess**) however the flight began (**call**: a wall run can save a short fall but
  not a long one, and a body dropping fast is never stopped dead by a wall), the body
  touches a face of a block that is marked as runnable, and:
  - the ledge grab can't take it. The ledge is asked first and keeps every catch it
    makes today, so a wall whose top is within reach is a ledge, as now (**call**);
  - the stick points into the wall at a slant: between about 20 and 70 degrees off
    straight into it (**guess**). Straight in is never a wall run;
  - the speed along the face is at least a walk (**guess**);
  - the face covers the whole body, from the feet to the head, along the run's first
    metre (**call**: no wall run on a low block or a thin post);
  - the body rises no faster than a fixed limit, as `JUMP.grabV` does for the ledge
    (**guess**).
- **Running.** The body moves along the face at the speed it came in with, at least a
  walk, at most the class's run. Its height follows a fixed curve: a small rise, then
  a sink, lasting `WALLRUN.t` (about 1 s, so about 7 to 8 m at a run, **guess**). The
  curve is worked out exactly, so it does not depend on the frame rate.
- **Ending.** It ends at the face's end (a gap, a corner, a block in the way), when
  the time runs out, when the stick lets go or turns away from the wall, or on a hit
  that throws the player (as on a ledge: a hit that doesn't throw leaves them running).
  The player falls with the speed along the face. A ledge within reach is then caught
  as any is in the air. Dodge also lets go (as on a ledge, **call**).
- **Kicking off.** Jump during a run kicks the player away from the wall: the speed
  along the face is kept, a push away from the wall is added, and the jump's take-off
  speed upward (**guess** on the push). This allows wall-to-wall chains with no wall
  jump of its own. It is a jump: `tryJump`'s press timing and early press apply.
- **Only marked walls** (the owner). A block's face is runnable only if the block says
  so (a field on the block, as the pad's is, naming its runnable faces). A runnable face
  is drawn with a stripe of its own colour along it, so a player can see where a run
  will work. No block of the eight existing courses is marked, so they play as today.
- **No ladder between two walls** (the owner). In a chain of wall runs, each run starts
  no higher than the last one did, so a chain crosses between walls but never climbs.
  The chain ends when the player lands, catches a ledge or a rope, or is launched by a
  pad. Climbing is the job of ledges, ropes and pads.
- **The same wall** can't be caught again until the chain ends (**call**).
- **Moving blocks.** A wall run on the face of a moving block keeps its place on the
  face, as the ledge hang keeps its place on its block, and the run's speed is along
  the face as it moves (**call**: project 2's streams of blocks are moving faces).
- **The numbers** go in one table, `WALLRUN`, as `JUMP`'s do.

### The rope swing (`06m_rope.js`, **call**)

- **What a rope is.** A world holds `ropes`, empty unless it has some, as it holds
  `blocks`: `{ x, y, z, len }`, `x, y, z` the top it hangs from and `len` its length.
  Ropes are asked only through new height functions. A rope at rest hangs straight;
  it may sway a little when nobody holds it (**call**, for looks alone).
- **Catching.** In the air, the body's middle comes within a small reach of the rope
  between its top and its end (**guess**). The player holds on at that point on the
  rope, which keeps the speed they came in with as the swing's speed.
- **Swinging.** The rope is a pendulum that swings in any direction (both flat axes).
  The stick pumps it: pushing along the swing's motion adds speed, pushing against it
  takes speed away. Rocking the stick forward and back, or left and right, in time
  with the swing builds it up, like pumping a playground swing (the owner, after the
  LEGO games). Worked out exactly or in fixed small steps (**builder**), the same at
  any frame rate. The swing has a highest angle it can reach (**guess**, below
  horizontal so nobody loops over the top).
- **Letting go.** Jump lets go with the swing's speed and a small push up (**guess**).
  Dodge lets go with the swing's speed alone (**call**). A hit drops the player.
- **Blocks** the rope swings through stop the body as a flight's would: the swing
  loses its speed into the block (**call**).
- **The same rope** can't be caught again for a short time after letting go
  (**guess**), as the ledge's `letGo`.
- **Drawing.** A rope is drawn as a thin column of segments, from its top to its end,
  bending at the hands while held (`07l_blocks.js` or a new `07` file, **builder**).
- **The numbers** go in one table, `ROPE`.

### The jump pad (in `06k_airmove.js` or its own file, **builder**)

- **What a pad is.** A block with a pad on its top (**call**: a field on the block, so
  it moves with a moving block and is drawn as part of it, in a colour of its own).
- **Launching.** Landing on it, or walking onto it, launches the player straight up at
  a speed that reaches `PAD.h` (about 4 m, three times a jump, **guess**), keeping the
  flat speed they had when they arrived, uncapped by the class's run (the owner: the
  momentum carries). That means the speed of a flight, a kick-off or a rope. A dodge's
  burst is not momentum: a dodge onto a pad carries at most the class's run, so a dodge
  still never beats a jump (**call**). It is a flight like a jump: steering, the ledge catch and the moves
  all work from it.
- A pad launches whatever the player's state, but dead, held or in a close-up
  (**call**).
- A sound and a flash on launch (**call**).

### What is seen and heard

- **Block figures** get poses for each: on a wall the body leans away from it, the
  legs run and the near arm reaches to it; on a rope both hands are up and the legs
  swing with the rope. The rigged Tanker uses the block figure's pose on its fallback,
  as on a ledge (there is no clip for either).
- **Sounds:** catching a wall, footsteps on it, letting go; catching a rope, the creak
  of a big swing, letting go; the pad's launch.
- **The camera** keeps the take-off's level through a wall run, as it does through a
  hop, and follows a swing without swinging with it (**call**). The jump's camera rules
  (`world.md`, "The camera among blocks") hold.
- **The shadow** works as in the air.

### Fights

- On a wall or a rope the player is in the air (`p.air` is true): attacks and other
  presses wait in the buffer, as they do on a ledge.
- Enemies hit the player there as in the air. A hit that throws drops them.
- Enemies don't use the moves. Their cover and levels rules don't change.
- **Pushes from outside** (project 2's shoves, cannonballs, wind): a shove or a hit
  that throws drops the player from a wall or a rope; wind acts only on a flight and
  leaves a player on a wall or rope where they are (**call**). The hook list needs no
  hook of its own for pushes.

### Speeds and the sizes on signs

- The moves may carry the player faster than any class's run: a kick-off keeps the run
  and adds a push, a big swing throws hard, a pad keeps a flight's speed. That is what
  they are for (**call**).
- So a size on a sign in the test world means a jump from the ground, as today. A gap
  in a course that uses the moves is sized for the moves, with the slowest class's
  numbers, and its sign says which move it is sized for (**call**).

### The test world

- Three new courses, after the eight existing ones: `walls` (wall runs, single and
  chained), `ropes` (one rope, then rows of them, then ropes onto a wall run), and
  `pads` (straight up, then with a run-up across a gap, then onto a rope). Their place
  in the test world is the builder's, without moving anything that is there today.
- Each has its sizes on signs, as the existing courses do, and a `way` that the
  test driver can play with keys alone. For ropes, the driver pumps by moving the
  stick in time with the swing.
- Every class through each new course with the moves alone.
- The dev menu gets steppers for the main numbers of `WALLRUN`, `ROPE` and `PAD`,
  kept on the device and listed on the line the owner sends back, as the jump's are.

### Tests

- New test scripts in the style of `t54` to `t65`, run with `JUMP=1`: each move
  started and refused in the right cases (a straight run into a wall is a ledge catch;
  a walk past a rope catches nothing), the same result at 30, 60 and 120 steps a
  second, each way out of each move, a hit while in each, the cooldowns, every class
  through the new courses, and screenshots of each pose.
- `t22`, `t31`, `t26-build` and the existing jump scripts still pass unchanged.

## Project 2: the obstacle pieces (agreed so far)

Designed in full in `docs/superpowers/specs/2026-12-15-obstacle-pieces-design.md`, which
wins where it differs from this.

Each piece is something a world places. In the tower they **knock the player back but
do no damage** (the owner: only the lava and falls send them back). Each takes its
damage as a setting, 0 in the tower, so that later dungeons can make them hurt
(**call**). Every hit on the player goes through `hurtPlayer`.

The owner asked for:

- **The rushing corridor.** Bumps and full-height walls coming at the player one way,
  over and over, faster as the corridor goes on. Bumps are jumped. Full-height walls
  are dodged by ducking into an alcove in the side wall or a pit in the floor. Some
  stretches have no hiding spots, only a clear wall to wall run along. Spinning
  blades and arrows join the blocks (the owner: more menacing). This needs blocks that
  travel one way and loop round, which today's moving blocks (back and forth on a sine)
  don't do, and a wall that shoves the player instead of sending them back to the
  start as the test world's squeeze rule does. A player shoved into something with no
  room is squeezed, and that sends them back.
- **Lava stepping stones.** Some hold; some drop a moment after being landed on and
  come back a while later. Whether a dropping stone gives a tell is decided with
  project 2.
- **The swaying bridge.** Planks with no rails swaying from side to side out of step,
  wind that pushes the player, and cannonballs fired across it.
- **The door maze.** Doors that slide open as the player comes near; enemies behind
  some of them.
- **Bobbing platforms.** Platforms rising and falling, with gaps too long to clear
  from level but clearable from a high platform to a low one. This needs no new
  piece: the lift already moves up and down. It is a matter of sizes and timing.

Claude suggested these, to choose from when project 2 is designed:

- Cheap, from what exists: a **lava tide** that surges and pulls back; **lights out**
  (from the Warden's last phase), lit only by lava flares or crystal pulses; **enemies'
  heads as stepping stones**; a **leap of faith** into the dark.
- New pieces: a **wall with a hole** at jump height; a **collapse chase**, the floor
  falling away behind the player; a **backward treadmill**; **lava geysers**, some
  throwing up a platform to ride; **beat platforms** that blink in and out on a beat
  the player can hear; **wrecking balls** over a narrow beam; **ceiling crushers** with
  grooves to stand in; **swinging balls** hung on ropes.

## Project 3: the Lava Tower (agreed so far)

- **Its own world**, made by a generator of its own that returns the shape every world
  returns. A doorway on the test world's middle platform leads in, and the dev menu has
  a button for it. Leaving or finishing returns the player to the test world. It is in
  every build, as the test world is (**call**: the owner tests on a phone away from
  home).
- **Size.** About 15 to 20 sections, stacked so that each is higher than the last, with
  climbs between them; roughly 150 to 200 m tall and wide enough for long sideways
  stretches (**guess**). The test world's ceiling of 40 m does not limit it.
- **A clean climb takes about ten minutes** (the owner). Sections repeat the agreed
  obstacles at higher difficulty, so the top is the hardest.
- **Lava** rises beneath the player for the whole climb, drawn as the rising floor of
  course 7 is (a hot top over dark red sides), with bubbles (**call**). Its speed
  rises with each section (**call**).
- **Checkpoints.** Each section ends on a safe landing with a checkpoint, taken by
  standing on it. When the lava touches the player, or they fall below the section
  they are in (**builder** on where that line is drawn), they are put back on the last
  checkpoint touched, with full health. The lava drops back to a set depth under that
  checkpoint (**guess**) and waits for the player's first jump before rising again, as
  course 7's floor does.
- **Enemies** guard the door maze, and a few shooters are posted on ledges to fire at a
  climbing player (**call**). They hurt as usual. A death puts the player back on the
  last checkpoint with full health.
- **No class abilities or tools** in the tower (the owner): the Class ability and Class
  tool actions do nothing there. Light and heavy attacks, guard, dodge and the heal
  still work (**call** on the heal).
- **A draft order of sections** (**call**, easiest first, to be laid out in project 3):
  the rushing corridor, the stepping stones, the swaying bridge, the bobbing platforms,
  the ropes with pads and wall runs, and the door maze, then the same again harder,
  with project 2's chosen extras mixed in.

### Timer, best time and the tower ledger (the owner)

- **The timer** starts on the first jump at the start, shows on screen through the
  climb, does not stop for being sent back, and stops at the top.
- **The best time** is kept on the device and shown under the timer, with how far ahead
  or behind the player is at each checkpoint compared with the best climb (**call**).
- **The tower ledger.** A lectern at the tower's foot in the test world opens a
  slimmed-down copy of the dungeon ledger's screen (`08f_ledger.js`, `score.md`), with
  its own list, so dungeon runs and tower climbs never mix.
  - The list: one row per climb with the date, the class, the time, and Finished or the
    furthest section reached.
  - One climb: the time for each section, how often the player was sent back in each,
    and the best time for that section (**call**: the owner can see which sections are
    too hard or too easy).
  - A climb left before the top is saved with the furthest section reached. The last 50
    climbs are kept, plus the best (**call**).

## Left to the builder

- Every name and file not marked as the owner's.
- Whether each move's motion is worked out exactly or in fixed small steps, provided it
  is the same at 30, 60 and 120 steps a second.
- How ropes and pads are stored, provided they are asked only through the height
  functions and a world without them is unchanged.
- Where the three new courses go in the test world.
- The look of the poses, the ropes, the pads and the lava, within `rendering.md`.
- Every number marked **(guess)**.
