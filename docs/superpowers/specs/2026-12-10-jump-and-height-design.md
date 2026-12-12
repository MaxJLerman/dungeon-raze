# Jump, height and the test world

Design agreed with the owner on 2026-12-10, in conversation. Read `CLAUDE.md`
first, then `docs/notes/player.md`, `world.md`, `input.md`, `touch.md`,
`controller.md`, `enemies.md`, `zones.md`, `dev-menu.md`, `rendering.md`,
`characters.md` and `coop.md` ("the host copy").

The branch is `feat/jump`, from `main`. Lines marked **(call)** are the
writer's, not the owner's: sensible defaults the owner can overrule. Every
number is a first guess, to be tuned by the owner's hands.

## Why

The owner wants harder dungeons: height, traversal, chases and floors that
rise behind the player, as in Finding Frankie, with platforming that reads as
clearly as Minecraft's. `TODO` already lists an "Agility zone" that waits for
a jump. Nothing in the game has height today: a spot on the map is floor or
wall, the floor is always at y = 0, and every distance in a fight is measured
on the flat. This project lays the foundation.

## Two projects

The owner split the work. **This document covers project 1 only.**

1. **The jump, height in the world and in fights, and the test world.** Seen
   only in the owner's own builds.
2. **Going live**, once the owner approves the feel: co-op support (height on
   the wire, the host judging it), retuning bosses that a jump makes easier
   (the Warden first), the test world turned into a training room off the
   hall for every player (looks, signs, a timer and best times), and the jump
   switched on in the published game. It gets its own design.

## Goals

- A jump that feels exact and fair on keyboard, controller and phone, the same
  at any frame rate.
- Standing on, bumping into, hanging from, walking under and riding on things.
- Catching a ledge that was just missed, and climbing up.
- Height that counts in a fight: a ground slam can be jumped, and a high
  ledge is out of a short enemy's reach.
- A test world where the owner can judge each skill at known measurements and
  tune the numbers live, on a phone too.
- Everything left for later (below) can be added without changing the rules
  built here.

## Non-goals

- **No crouch.** The owner dropped it: walking is already the quiet way to
  move (an enemy facing away notices a walk at 3 m and a sprint at 7.5 m).
- No air attacks, plunges, or enemies that jump or climb. Later.
- No sprint slide, wall jump or bounce pad. Later.
- No layout editor for the touch buttons. The owner chose a fixed layout with
  today's size and opacity settings.
- No height or blocks added to the cave, the sewer, the Grove or the hall.
- No chase course. It waits for a pursuer to be designed.
- No fall damage **(call)**: no existing dungeon has a drop. A later dungeon
  decides what its falls cost.
- No timer, best times or finished looks in the test world. Project 2.
- No smooth slopes or hills. Room is left for them (`floorAt`, below).

## Anti-goals

- The published game must not change in any way a player can see: no jump, no
  Jump button, Space still dodges, touch buttons where they are today.
- A jump must not be a better dodge. It gives no invulnerability, and a
  standing-height melee swing still hits a player in mid-air.
- A jump the player pressed must never be ignored because it was a frame late.
- No class may be unable to finish a course, with jumps and hands alone.

## Constraints

- With an empty list of blocks, every existing world plays exactly as it does
  today, and `t22`'s world hashes and the `GOLD` of t31 do not move.
- `01` to `04` and `06` load in the co-op host copy (`CLAUDE.md`), so the
  physics may touch no DOM there. Co-op does not know about height yet: the
  jump is off whenever `NET` is set, and every body stays at its level's
  floor. `COOP_V` stays 8.
- Nothing outside `frontend/src/dev/` may name anything declared there. Core reads
  `DEV` only.
- Game code reads input through `held` and `hit`. Touch positions come only
  from `touchLayout`.
- All damage still goes through `hitEnemy` and `hurtPlayer`, every enemy move
  through `eStep`.
- No new dependency.

## Approaches

**How the world stores height** (the owner picked the second):

| | Good | Bad |
| --- | --- | --- |
| A floor height per map spot | smallest change; hills and steps | one floor per spot: no walking under a platform or crossing over your own path |
| **Solid blocks over today's map (picked)** | does everything the courses need, moving platforms too; existing worlds have an empty list and cannot change | everything is box-shaped; hills need more later |
| Full 3D physics on the drawn mesh | any shape | replaces the collision everything relies on, slowest on phones, and a precise jump is hand-tuned anyway |

**What a jump means in a fight:** traversal only; **height counts (picked)**;
or full aerial combat. The owner chose the middle and asked for room for the
third, so heights and vertical reach are real from the start.

**Moves:** Minecraft's set; **that plus a ledge grab (picked, less the
crouch)**; or a full parkour set, for which room is left.

**Where it works first:** the test world only; **the owner's own builds, in
every solo place (picked)**; or published solo play straight away.

**The touch button:** three placements were drawn to scale on real
screenshots. The owner picked B: a wide, low bar under Ability and left of
Dodge, with the cluster nudged up to make room.

## When the jump exists

- Core declares one switch, off. The dev file turns it on, so a release build
  can never have it. A dev menu button turns it off and on **(call)**, to
  compare a fight with and without.
- It works in the hall, the test world and every solo dungeon. In a co-op room
  (`NET` set) the Jump button is not drawn and its key does nothing.
- With the switch off, the binds, the Controls screen, the controller picture
  and the touch layout are exactly today's, and so is every fight: the height
  checks of "Fights" answer as if all were on one level. It is one check with
  the switch inside it, never two copies of the hit code **(call)**.

## Moving (`JUMP`, one table of numbers)

| Number | First guess | Meaning |
| --- | --- | --- |
| height | 1.3 m | top of a jump, every class |
| air time | 0.7 s | up and back to the same level, every class |
| steer | 10 m/s² | how hard the stick changes the flight |
| late | 0.1 s | a jump still works this long after leaving an edge |
| early | 0.1 s | a press this long before landing jumps on landing |
| step | 0.35 m | a lip this low is walked over |
| reach | 1.6 m | a ledge top this far above the feet can be caught |
| climb | 0.45 s | pulling up |

- Gravity and take-off speed are worked out from height and air time (about
  21 m/s² and 7.4 m/s). The height is always the same: holding the key longer
  does not jump higher **(call)**. Falls top out at 25 m/s.
- **The same at any frame rate.** The height and length of a jump may not
  depend on the step size, and a fast fall or a thin platform must never let a
  body pass through (sweep the move, do not test only the end point).
- **Distance comes from speed.** A jump keeps the take-off speed. On the level
  the slowest class covers about 3.4 m walking and 5.0 m sprinting, the
  fastest 6.2 m sprinting. Class speeds stay different; every gap a player
  must cross is sized for the slowest class.
- **In the air** with no stick, the flight carries on unchanged. With it, the
  speed bends toward the stick at `steer`, never above the take-off speed or
  walking speed, whichever is more.
- **In the air the player cannot** attack, dodge, guard, drink, or use a tool
  or ability. A press waits in the buffer as today and fires on landing if it
  is still fresh. So a jump is a commitment.
- A jump starts from `free` only, plus an attack's recovery where a dodge is
  already allowed, and a dodge's tail **(call)**. Not while rooted, held,
  stunned, reading or in a close-up.
- **Gravity runs in every state.** A hit, a dodge or a hold can put the player
  over an edge and they fall. A dodge that leaves an edge, the Mage's warp
  included, becomes a fall at once, with what is left of its invulnerability.
- **No speed beyond a sprint leaves the ground** **(call)**. Dodges move at 10
  to 25 m/s and more, so a dodge off an edge, and a jump just after one, carry
  on at no more than the class's sprint speed. Otherwise dodging would beat
  jumping at every gap.
- Heads stop at a block's underside and at `ceilAt`.
- Water slows the run-up, and so the take-off speed, as it slows walking
  today; the height is unchanged. Once in the air the player is not in the
  water: nothing slows them, and they neither wade nor take an eel's shock.
- **Noise.** A landing from a jump, or a fall of 1 m or more, is noticed from
  as far as a sprint (7.5 m from behind, with a clear line).
- **Classes' own moves and blocks.** None passes through a block. Those that
  slide along the ground (the Tanker's Rush, Leap Shot's spring back, an
  execution's step in) run as far as there is ground at the player's level and
  stop there, like an attack's lunge **(call)**; they never refuse for being
  near an edge. Those that place the player elsewhere (Blink, Grapple, the
  Riftwalker's rifts) end on ground with room to stand: at the player's own
  level, or the target's when they go to a target. They shorten to the last
  such spot, as Blink does today, and with none they refuse and spend nothing.
- **Blink, Grapple and rifts may cross a gap**, as long as there is ground at
  the other end (the owner's choice, over stopping them at edges or letting a
  dungeon forbid it). Their focus and charges are the limit. So the Assassin
  (7.5 m), the Riftwalker (8 m) and the Enforcer (14 m, to a heavy enemy) have
  shortcuts, and a later dungeon must be designed knowing it. One that forbids
  them can be added then; the courses are judged without them.

### The ledge grab

- It happens by itself: the player is in the air and no longer rising fast,
  pushing toward a block's side, and its top edge is between `step` and
  `reach` above their feet with room to stand on it.
- They hang. Pushing on toward the ledge, or Jump, climbs up. Pulling away, or
  Dodge, lets go. So holding the stick forward catches and climbs in one
  flow, and letting go of it hangs.
- A hit while hanging or climbing knocks them off. There is no attacking from
  a ledge. A ledge just let go of cannot be caught again for 0.3 s.
- A ledge on a moving platform carries the hanging player with it.
- From standing, a wall up to 2.9 m can be climbed (1.3 of jump and 1.6 of
  reach). Only blocks have ledges: cave walls and scenery do not.

## The world

- **Blocks.** Every world has a list of solid boxes, straight to the map's
  axes **(call)**, each with a footprint, a bottom and a top. It is empty in
  every existing world. A block can be stood on, walked under when there is
  1.8 m of room, bumped and hung from.
- **Moving blocks** follow a set path on a clock that can be reset. They carry
  whoever stands on or hangs from them, and a jump off one adds its speed.
  A player squeezed with nowhere to go is put back at the course's start.
- **The base floor.** A `floorAt(x, z)` beside `fieldAt` gives its height: 0
  everywhere in existing worlds, far below in the test world. It is the place
  where a later height map (sand dunes) goes. Nothing may assume the answer
  is 0.
- **One way to ask.** Support under a body, room for it, and a clear line
  between two heights are each one function, used by the player, the camera,
  shots, shadows and enemies alike. With no blocks, each gives today's answer
  at today's cost.
- Cave walls, pillars and rubble stay as they are: full height, never stood on.
- The player stands while their centre is over a block or within 0.2 m of its
  edge, so toes may hang over.

## Fights

Every body has a level (its feet) and a height. Every attack has a band of
heights it covers, measured from the attacker's feet, and hits only a body
that its band meets. This is one check in the shared path, not a branch for
each enemy.

**On one level, nothing changes** **(call)**. While the player is on the
ground at the enemy's own level, every hit, shot and burst is judged on the
flat as today, whatever the two figures' heights: a level arrow still hits a
rat, a piercing one still hits all in its line, and the Warden can still be
struck through his leap. An enemy's own leap (the Warden's, the siren's, the
crocodile's) counts as being at the level it leapt from. Heights are compared
only when the player is in the air or the two stand at different levels.

- **A normal swing, bite, thrust or charge** covers the attacker's own height.
  A husk therefore still hits a player in mid-jump, and the shins of one on a
  1.3 m block, but not one on a 2 m ledge. A brute reaches higher.
- **Ground attacks** cover only 0.4 m, so a jump clears them: the Warden's
  slam and its aftershock, the brute's `crush`, Old Sluicejaw's `rear` and the
  eel's shock. His `tail` covers 0.8 m. The Pale Mother's are sorted the same
  way when her attacks are read: what runs along the floor is a ground attack.
- **The player's melee** covers from 0.3 m below their feet to 2.2 m above.
- **Shots** fly in three dimensions at the height of their target's middle
  when fired, or level with no target. Blocks stop them. A body is hit only
  where the shot passes through it, so a bolt can be jumped.
- **Bursts, mines, clouds and rings** belong to the level they were made on
  and reach as far up and down as they do sideways, except the ground attacks.
- Clearing an attack with a jump gives no perfect dodge, focus or score.
- **Lock-on** takes any target in view, at any height, at today's ranges, and
  holds it. Melee aim assist and the Execute prompt take only a target the
  blow could land on.
- **Enemies keep to their own level.** They walk round a block that stands on
  their floor, never through it, and never walk, lunge or get knocked off an
  edge **(call)**.
- **Bodies are solid in the air too** **(call)**. Two bodies push each other
  apart wherever their heights overlap, so a jump goes over a rat but not
  through a husk, and is no free way out of a ring of enemies. A player who
  comes down on an enemy's head slides off to the nearest clear side; enemies
  are never stood on.
- **No sniping from a ledge.** A regular enemy that is hunting, has no ranged
  attack and has not been able to reach the player for 3 s breaks off: it runs
  to the nearest spot on its level that the player cannot see, or with none,
  the furthest away. It comes back the moment the player can be reached, and
  gives up its hunt after 8 s. Ranged enemies stay and shoot. Bosses and the
  training dummy are left alone.

## Controls

- **Keyboard:** Jump is Space, Dodge moves to C. Both can be rebound. In a
  save from before, a Dodge still on Space moves to C; one the player moved
  stays. If Space or C is already taken by a choice of the player's, that
  choice stays and the new action takes the first free of C, X, Z and B.
  Nothing is left without a key.
- **Controller:** Cross or A, in both layouts. The controller picture says
  "Jump" in place of "Jump (not built yet)". A custom set that uses that
  button keeps it and Jump loads unbound, as `controller.md` already plans.
- **Touch:** a ninth button, Jump, drawn as a long flat hexagon:

  ```
                                   (FLASK)
                          (TOOL)
                   (LOCK)          (GUARD)
                          (HEAVY)
   ( stick )       (ABILITY)       ( ATTACK )
                            (DODGE)
            <=====  JUMP  =====>
  ```

  - 46 px high, the game's minimum, on every screen. Top edge one gap under
    Ability; right end one gap left of Dodge; left end at 46% of the screen's
    width, or one gap past the stick area if that is further. Its bottom sits
    as far from the screen's edge as Dodge's does today.
  - The whole cluster rises just enough for that: 7 px on the owner's OnePlus
    13, 15 px on the shortest phones, where the minimap shrinks to suit, and
    nothing on tablets. The buttons keep their places relative to each other.
  - Measured on the real layout code: bars are 170 px wide or more on every
    phone in `frontend/tests/devices.mjs`, and 90 px at the narrowest of all the shapes
    and button sizes t13 sweeps.
    It must pass `layoutProblems` everywhere, with Jump counted.
  - It is hit as the shape it is drawn. It takes part in size, opacity and
    everything else the other buttons do.
  - **Either thumb.** When the left thumb leaves the stick to press Jump, the
    run it had is remembered for 0.25 s, so the jump goes off at full speed
    and in that direction. It does not make the player run on after letting
    go **(call)**, which would carry them off ledges.
- How to play, the class screen and every prompt name the right key.

## What the player sees

- **The shadow** falls on whatever is straight below, at its height, and stays
  readable in the air. It is how a player judges a landing, so it matters more
  than any other effect here.
- **The camera** follows height smoothly: it does not bob on a hop on the
  spot, and keeps up with a climb or a long fall. Blocks count as walls for
  it. Where a platform comes between, it may never dive at the player's back,
  the fault fixed on 2026-12-09 (`world.md`).
- **Poses** for take-off, rising, falling, landing, hanging and climbing, for
  all nine classes as block figures. The rigged Tanker uses the packs already
  in use: `Jump_Start`, `Jump_Loop` and `Jump_Land` from the Universal
  Animation Library. **Ruling (2026-12-11):** not `ClimbUp_1m`, a running hop
  up a step; hanging and climbing stay on the block pose until Stage 2.
- Everything drawn at or around a body (sparks, rings, ghosts, bars, names,
  the guardian, the force field) rises with it.
- A sound for the jump, the landing (by height of fall), the catch and the
  climb, made in code as the rest are.

## The test world

Opened from the dev menu ("Test world"), with a button for each course. Plain
grey blocks are fine, but edges must stand out from sides and floor, as a
jump is judged by them. It is a world like any other, made by a generator in
the core sources so that project 2 can open it to everyone. It records no run.

A central platform has eight courses off it, easiest first. Each obstacle has
a sign with its measurement.

| Course | Holds |
| --- | --- |
| 1. Steps | ledges of 0.3, 0.6, 0.9 and 1.2 m; drops of 1, 3 and 6 m |
| 2. Walking gaps | 1, 2 and 3 m |
| 3. Sprint gaps | 3.5, 4, 4.5 and 5 m |
| 4. Ledge grabs | walls of 1.6, 2, 2.4 and 2.8 m; gaps of 5.5 and 6 m caught by the hands |
| 5. Tower | a climb of 12 m or more that crosses over its own path at least twice |
| 6. Moving platforms | one sideways, one up and down, and a jump from one to another |
| 7. Rising floor | a climb with a deadly floor rising behind, at three speeds |
| 8. Fight ledges | husks, a brute and a spitter among blocks of 1.3 and 2.5 m, and a spot where the Warden's slam comes down every few seconds to be jumped |

- Falling below a course, or the rising floor, puts the player back at that
  course's start at once, with no damage and full health. The course resets:
  its moving blocks, its floor, its enemies.
- Walking back to the middle and into any other course is always possible.
- **Tuning** **(call)**: the dev menu has steppers for the numbers of `JUMP`,
  which act at once, a reset, and a line of text with the current values to
  send back. The owner can then tune on the phone. Values are kept on that
  device until reset.

## Done when

- The slowest class clears every gap and wall in courses 1 to 7, driven
  through the real controls by a test; and the class with the longest flight
  cannot clear a 7 m gap without its hands.
- A jump's height and length agree within 2 cm at 30, 60 and 120 steps a
  second, and no fall at top speed passes through a 0.2 m platform.
- In the cave, a jump clears the Warden's slam and a husk's swing still lands
  on a player in the air.
- A release build has no trace a player can reach: today's binds, layout and
  Controls screen. Every existing test passes, with t13's positions changed
  only for a build with the jump on.
- The frame test on the owner's phone stays within its pass mark in the three
  old scenes and in the test world.
- The owner has played the courses on keyboard, controller and phone and is
  happy with the feel. That is the gate to project 2.

## Left to the builder

File names, function names and the order of the work; how blocks are looked
up fast; how an enemy's level gets a map of where it can walk; the exact
layout and colours of the courses; the poses; which tests hold what. New
notes go in a file of their own (`docs/notes/height.md`) with a row in
`CLAUDE.md`, and the backlog's entry 7 and `TODO` are updated.
