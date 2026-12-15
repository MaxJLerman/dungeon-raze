# The obstacle pieces and the Obstacle Yard: design

Agreed with the owner on 2026-12-15. It is project 2 of
`docs/superpowers/specs/2026-12-14-wall-run-ropes-and-lava-tower-design.md`, whose goals,
non-goals, anti-goals and constraints all hold here. Where the two differ, this one
wins. Every number marked **(guess)** is a first guess until the owner has played it.
Everything marked **(call)** was decided by Claude, not by the owner, and can be
overruled.

## Why

The Lava Tower (project 3) needs obstacles, and so do the riskier dungeons after it.
This builds them as parts a world can place, each with a practice course, so that the
owner can pass or change each one before a ten-minute climb is made of them.

Success looks like this: the owner plays each course, fails it a few times, can say why
each time, and wants to go again.

## What the owner decided

- The five obstacles they asked for: the rushing corridor, falling stones, the swaying
  bridge, the door maze, bobbing platforms.
- Five extras, from Claude's list: a rushing wall with a hole, a floor that collapses
  behind the player, platforms that blink, wrecking balls over a narrow beam, ceiling
  crushers.
- **The blinking platforms make no sound.** What is seen is enough. This replaces
  "on a beat the player can hear" in the earlier design.
- Obstacles knock the player back and do no damage. Falls and lava send them back.
- The designs of the corridor, the stones, the bridge and the doors below, the Obstacle
  Yard, and the order: the five asked for first, then the extras, as two pull requests.

## Non-goals

- The treadmill and the geysers (later: each needs a part of its own). The lava tide,
  lights out and the leap of faith (project 3). Enemies' heads as stepping stones
  (dropped).
- The tower, its rising lava, checkpoints, timer and ledger (project 3).
- Obstacles in the cave, sewer, Grove or hall, or in co-op.
- Obstacles that hurt or move enemies (**call**).

## Approaches

| | Good | Bad |
| --- | --- | --- |
| A. Each obstacle written into its own course, as the fight's trap and the rising floor are | quickest for one course | nothing a dungeon can reuse, which is the point |
| **B. Two small sets of parts: new ways for a block to move, and a list of hazards (picked, call)** | any world can place them; what can be stood on stays a block, so standing, riding, ledges, wall runs, sight and the camera work already | a new seam |
| C. A physics layer that moves and pushes everything | most lifelike | an engine under a jump whose rules are exact; slowest on phones |

**The line between the two sets:** what can be stood on or blocks the way is a block.
What only hits or pushes is a hazard.

## Part 1: new ways for a block to move

Today a block that moves goes back and forth. Each new way is a `kind` on the block's
`mv`. A block's place is always worked out from a clock, never added up, so it is the
same at any frame rate. Starting over puts every one back at its start.

- **Stream.** The block travels one way along an axis, then starts over.
  - Its speed may change along the way: fastest where it comes from, slowest where it
    ends. So a corridor gets faster as the player goes on.
  - It comes up out of the floor over its first 1.5 m and goes down into it over its
    last (**guess**), so nothing pops in or out of sight and nothing carries the player
    past the end.
  - A player in its way is shoved along. That is what moving blocks do today, and so is
    the squeeze: with no room to be shoved into, they start over.
- **Fall.** The block holds until the player stands on it or hangs from it.
  - It shakes and glows for 0.5 s (**guess**), falls as fast as the player would, and
    comes back up about 4 s after it went (**guess**), ready to go again.
  - It can be jumped off while it shakes and while it falls.
- **Door.** The block goes down into the floor in 0.5 s when the player comes within 3 m
  (**guess**), and stays open until the course starts over.
  - While shut it is a wall to enemies' routes and to sight. Open, it is neither.
  - **A fake** looks the same and never opens. It rattles once when the player is within
    1 m (**call**: a closed door that says nothing reads as a bug).
  - **An enemy may be posted behind a door.** Nothing wakes it while that door is shut.

For the extras:

- **Collapse** is a row of falling blocks that go one after another on a clock once the
  first is stood on, whether or not the player is on them.
- **Blink.** The block is there, then is not, on a clock. It flashes three times, faster
  each time, before it goes. Its outline shows for 0.6 s before it comes back (**guess**).
  No sound. A player standing where it comes back is moved out as by any block, or is
  squeezed.
- **Crush.** The block slams down, rests, and rises slowly. Its shadow darkens before the
  slam (**call**). Grooves in the floor leave room to stand under it.
- **The wall with a hole** needs no new way: it is four blocks of one stream round a gap.

## Part 2: hazards

Every world has a list, `hazards`, empty unless it places some. Each is an entry with a
`kind`, and each kind has one place in core that steps it, and one that draws it. They
run on the same clock as the blocks and start over with them.

- **What a hit does.** It goes through `hurtPlayer`, with the hazard's own damage (0 in
  every course here) and its own push.
  - Guard, parry and dodge work on it as on any attack. A parried shot flies back.
  - The same hazard cannot hit again for 0.8 s (**guess**), so a player is never
    juggled by one blade.
  - It throws the player off a ledge, wall or rope, as any hit that throws does.
- **Blade.** A round blade on an axle, still or moving as a block can. Low ones are jumped.
  **A roller** is the same with a long axle, as wide as the corridor.
- **Gun.** Fires on the clock, along a fixed line: an arrow (fast, small push) or a
  cannonball (slow, big push). It flashes before it fires: 0.4 s for an arrow, 0.8 s for a
  cannonball (**guess**). Shots are the game's own shots, so walls stop them.
- **Wind.** Blows in a box, in gusts: calm, 1 s of warning seen as streaks and heard, then
  1.5 s of push (**guess**). It pushes fully in the air and by half as much on the ground
  (**guess**). It does nothing to a player on a ledge, a wall or a rope.
- **Wrecking ball** (an extra). A ball on a chain, swinging on the clock.

## Part 3: the Obstacle Yard

- **A second test world** (**call** on the name), as the first has no side left. A
  doorway on the first one's middle platform, 8 m behind where the player starts, leads to
  it, and one in the Yard leads back. It is in every build, as the test world is. The dev
  menu gets a button for the Yard and one for each of its courses.
- **Its shape.** A long platform down the middle, the five courses asked for off one side,
  the five extras off the other.
- **The same rules** as the test world: each course has a pad, signs with its sizes, and a
  height under which the player starts it over at its pad. Here that height is drawn as
  lava (**call**).
- **Every class** gets through every course with the jump, the ledge grab, the three moves,
  and no class tool. The test driver proves it on keys alone.

### The five courses asked for

1. **Rushing corridor**, in three stretches with a safe landing after each.
   - *Walls and bumps*, 24 m. Bumps are jumped. Full-height walls come from the far end
     to the near one at 7 down to 4 m/s (**guess**). Hiding places every 6 m: alcoves in
     the side walls, and one pit in the floor. A wall that catches the player carries them
     back to the start of the stretch, unless they slip into an alcove on the way.
   - *Blades and arrows*, 10 m. Blades roll at the player in lanes to be jumped or
     sidestepped, and arrows cross.
   - *Nowhere to hide*, 14 m. Rollers in threes, too long together for any class to jump,
     and a runnable wall to pass over them.
2. **Falling stones** over lava. Rows of stones with gaps of 1.5 to 2.5 m. Some fall, and
   they look like the rest until stood on. Every row has one that holds.
3. **Swaying bridge.** Five planks 3 m square with gaps of 1 m, swaying 1.2 m to each side
   out of step, no rails. Gusts across it, and two cannons firing across it.
4. **Door maze.** Small rooms with real and fake doors. Two rooms hold an enemy. There is
   always a way through without fighting, and no dead end needs a fall to leave.
5. **Bobbing platforms.** Three platforms rising and falling 2.5 m each way, each opposite
   to the next, with gaps of 7 m. The slowest class clears a gap only from high to low.
   No class clears it from low to high. A fast class can clear it from level: that is
   the same limit the test world's gaps have.

### The five extras

Wall with a hole, collapse, blinking platforms, wrecking balls, crushers: one course each,
laid out when they are planned, after the owner has played the first five.

## What is seen and heard

- Each danger has a look of its own that holds everywhere: what hits is red-hot metal,
  what falls is stone until it glows, doors have a frame and a handle.
- A sound for: a wall passing, a stone cracking, a door opening, a fake rattling, a gust
  coming, a cannon and an arrow firing. None for the blinking platforms.
- Sounds are made only within 20 m of the player (**guess**), so ten courses are not
  heard at once.

## Constraints that bite here

- A world with none of these parts plays exactly as today: `t22`'s hashes, `t57`'s `GOLD`
  and the test world's eleven courses do not change.
- The new core files are in the co-op host copy, so they touch no screen.
- Height is compared only with the band helpers.
- The same at 30, 60 and 120 steps a second.
- Project 3 will place these parts in a world of its own, so nothing about them may
  depend on the Yard.

## Left to the builder

File names, the poses, colours within `rendering.md`, where each stone, door and alcove
goes, and every number marked **(guess)**, within the rules above.
