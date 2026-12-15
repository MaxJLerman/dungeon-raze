# The Lava Tower: design

Agreed with the owner on 2026-12-15. It is project 3 of
`docs/superpowers/specs/2026-12-14-wall-run-ropes-and-lava-tower-design.md`, whose goals,
non-goals, anti-goals and constraints all hold here, and it uses the pieces of
`docs/superpowers/specs/2026-12-15-obstacle-pieces-design.md`. Where they differ, this one
wins. Every number marked **(guess)** is a first guess until the owner has played it.
Everything marked **(call)** was decided by Claude, not by the owner, and can be
overruled.

## Why

The owner wants a Total Wipeout-style climb with lava rising underneath, that pushes a
player's limits, as the base for riskier dungeons. The moves (project 1) and the obstacles
(project 2) are built, and the owner has played them: "tested and it feels good". This puts
them into one long climb.

Success looks like this: the owner climbs it clean in about ten minutes, after failing some
sections several times. No fail feels like the game's fault, and a few sections surprise
them.

## What the owner decided

- Its own world, with lava rising for the whole climb.
- Checkpoints, with the lava dropping back when the player is sent to one.
- About ten minutes for a clean climb.
- No class abilities or tools in it, for now.
- An on-screen timer, a best time kept on the device, and a small ledger of past climbs in
  the test world.
- Two pull requests. The first has the foot, six sections and every system. The second takes
  it to about 18 sections, after the owner has played the first.
- A fixed layout, so that times can be compared.
- A climb that is left partway is kept, with its timer paused.
- The five extras (a wall with a hole, a collapsing floor, blinking platforms, wrecking
  balls, crushers) come after the tower and are added to it as new sections.

## Non-goals

- Sections 7 and up, the lava surge, the dark section and the blind leap: the second pull
  request, with a short design of its own.
- The five extras. Co-op. Rewards, score or run records for a climb.
- New moves, or any change to the numbers of the jump, the moves or the pieces.

## Approaches

| | Good | Bad |
| --- | --- | --- |
| **A. One world, its sections wound round a square core (picked, call)** | a fall is seen and means something; one sheet of lava under everything; 36 m of air between a section and the one above, so nothing crowds the camera; the lanes and pieces of the Yard fit as they are | a section must fit one side of the core, 60 m |
| B. Sections straight above each other, to and fro | smallest footprint | each section is the ceiling of the last: the camera, the jump pads and the ropes have no room |
| C. A chain of flat worlds, each with its own lava | reuses the Yard whole | no tower: no height, no view down, no climb |

## The shape

- A square core, about 50 m wide, goes from under the lava to over the top. Each **section** runs
  along one side of it, and turns the corner at a **landing**. Four sections are one turn.
- Each section rises 9 m, so six are 54 m and 18 are 162 m. The next section on the same
  side is 36 m higher.
- There are 60 m between two landings for a section to fill. That holds each obstacle at the
  size it was passed at. If one still does not fit, it has fewer parts, not smaller ones.
- A landing is 6 m square, flat and empty. Nothing that hits, pushes or shoots reaches it.
- The first landing is the foot, at height 0. The sixth section ends on the top landing for
  now. In the second pull request it becomes a landing like any other.
- No section can be skipped or cut short from another, or from the core, by any class with
  the moves. It is tested, as the Yard is.

(All of this section is **call**, its numbers **guess**.)

## The six sections

Easiest first. Each is made of the pieces the owner has passed, at about the sizes they
were passed at, but climbing. A clean run takes 25 to 45 s by the test driver
(**guess**: ten minutes over 18 sections is 33 s each).

1. **Stones.** Rows of stones, some of which fall, each row up to a jump higher than the
   last. Halfway there is one block that holds, to breathe on.
2. **Corridor.** One flat stretch of rushing walls and bumps with hideouts, a climb by ledges,
   a flat stretch of blades and arrows, then ledges to the landing. The rollers with no floor wait for a
   harder section (**call**).
3. **Bobbing platforms.** Five of them, each set higher than the last, crossed from high to
   low.
4. **Ropes and wall runs.** A jump pad up, a row of ropes, two facing walls to run and kick
   between, and a pad to the landing.
5. **Swaying bridge.** Planks that climb, with gusts and cannons, then a second, shorter
   bridge.
6. **Door maze.** One floor of doors, fakes and two husks, then a climb up ledges with one
   spitter posted on a ledge over it. The spitter's ledge can be reached, so it can be
   fought with a blade.

The lengths, heights and gaps inside a section are the builder's, within these rules:

- every class gets through every section on keys alone, with no class tool;
- what went wrong can be seen before it happens: no obstacle hits from out of view;
- a stone here sinks all the way into the lava, so whoever stays on it is caught there, and
  it never carries anyone back up. It comes back at the speed it does in the Yard. A stone's
  depth becomes something a world can set; the Yard's stay as they are;
- each section has its name and number on a sign at its start.

## The lava

- One sheet under the whole tower, drawn as the rising floor of course 7 is, with bubbles.
- **At a landing it waits.** When the player takes a checkpoint, the lava moves to 8 m under
  it (**guess**) within 1.5 s and stays there. It starts to rise when the player leaves the
  landing: when they are past its edge, on foot or in the air. A hop on the spot starts
  nothing. So a landing is a place to rest, though the timer runs. (**call**: the owner was
  told "your first jump"; this is the same for who jumps off, and cannot be cheated by
  walking.)
- **Once it rises it does not stop** until the next checkpoint or until the player is sent
  back. Stepping back onto the landing does not save them.
- **It rises at a steady speed, faster in each section.** The speeds are set from measured
  clean runs: in section 1 it gets to the next landing in twice the time of the slowest
  class's clean run, in section 6 in 1.6 times (**guess**). The last sections of the second
  pull request go toward 1.3.
- **It is the only thing that sends a falling player back**, as it is always there to fall
  into. Whoever it touches is back on the last checkpoint at once, with full health and
  their heals, every obstacle and door at its start and the lava 8 m down, waiting.
- A death to an enemy does the same, after the usual death screen.
- An enemy that the lava reaches is gone.
- A rumble is heard when it is within 6 m of the player's feet (**guess**), louder as it
  comes nearer.

## On the screen

Where the score is in a dungeon (**call**):

```
12:31.4          the timer
+3.2             ahead (-) or behind (+) the best climb, for 5 s after each checkpoint
Best 10:42.0     with none yet, nothing
Section 4 of 6
Lava 7 m         under 4 m it turns red
```

- On a phone the score's place is one row, so the timer and the lava's distance go there, side
  by side. The other three lines go where a boss's health bar would be, as the tower has no
  boss. No new place is added to the touch layout.
- The timer starts when the player first leaves the foot, as the lava does. It runs
  through being sent back. It goes on over the death screen, as the
  game does behind it. It stops while the game is paused.
- At the top it stops, and a banner gives the time and whether it is the best.

## Leaving and coming back

- In the tower, the pause screen's "Return to base" reads "Leave the tower". It, the doorway
  on the foot and the one on the top all lead to the test world, beside the tower's doorway.
- A climb left before the top is **open**. There is one at most. It is saved at each
  checkpoint, each time the player is sent back, on leaving, when the page is hidden or
  closed, and every 5 s between, so that a closed tab loses no more than that of the timer.
- Going into the tower with an open climb asks (**call**):

  ```
  Your climb is at section 4 of 6, 12:31.
  [Carry on]  [Start again]  [Stay out]
  ```

  Carry on puts the player on the last checkpoint taken, the lava waiting and the timer
  stopped until they leave the landing. Start again ends the open climb, which stays in
  the ledger as unfinished, and begins a new one. With no open climb the doorway goes
  straight in.
- The class may be changed during a climb. The climb then names every class it used
  (**call**: one list and one best time for all classes).
- A climb with the dev menu's god mode, or begun from the dev menu, is neither saved nor
  recorded.

## The ledger of climbs

- A lectern beside the tower's doorway on the test world's middle platform opens it. It looks
  like the dungeon ledger's screen, with its own list. No filters, pins or books.
- **The list**, newest first: the date, the class, the time, and "Finished", "Section 4" or
  "Open, section 4". The best is marked.
- **One climb:** for each section the time spent in it, how many times the player was sent
  back, and the best time ever for it.
- The last 50 climbs are kept, with the best besides.
- The layout has a number, raised whenever a change to it makes times no longer comparable.
  Best times, and the ahead and behind, count only climbs of the same layout. An open climb
  of an older layout is closed as unfinished. The ledger still shows old climbs, with how
  many sections their tower had. (**call**)
- Storage that is refused, full or damaged never stops a climb: it then lasts for the visit.

## No class abilities

- Class ability and Class tool do nothing, on keys, a controller and touch. Their icons and
  touch buttons are dimmed (**call**).
- Light, heavy, guard, dodge, lock on and heal work as they do anywhere.

## How it is built

- The tower is in every build, as the test world is. It needs the jump on.
- A generator of its own, from the same kit as the Yard, returning the shape every world
  returns. The tower's own rules are in a file of their own: the test world and the Yard
  do not change but for the new doorway and the lectern.
- The rule for a player pinned by a moving block sends them back in the tower too.
- Only what is near is drawn or fires: the player's section, the one before and the one
  after.
- **Budget** (**guess**): no more than 120 draw calls anywhere, the cave's most, and no more
  than 0.15 ms a step on average on the owner's Mac. A phone is the owner's to try.
- The dev menu gets a row: the tower from the foot, and from each landing.

## Tests

- Every class drives every section, on keys alone, without being caught by the lava.
- The lava, checkpoints, timer and saving behave the same at 30, 60 and 120 steps a second.
- A climb closed partway and opened in a fresh page carries on with the same time, section
  and counts.
- No way across between sections. No hazard reaches a landing.
- The screen, the question and the ledger on a desktop and on every phone size of
  `devices.mjs`, each with a screenshot.

## Left to the builder

- Every name and file, and the colours and signs, within `rendering.md`.
- Everything marked **(guess)**, within the rules above.
