# The siren changes pools: design

## Why

In a sewer pool room a player can walk in and simply avoid the siren: she
is bound to the one body of water she spawned in, so from the far side of
the room she can only wait at her shore. She should come after the player:
leap to a pool that is close, and swim underneath to one further away.
And while she is idle she patrols the pools of her room, so a player
walking in cannot know which pool she is in and plan a way round her.

## Goals, non-goals, anti-goals

- Goal: a player who stays out of her reach in her room is followed to
  another pool of that room.
- Goal: while idle she patrols, swimming from pool to pool of her room.
- Non-goal: leaving her room. She never enters a tunnel gutter or another
  room's water, so she cannot follow the player down the sewer.
- Non-goal: other water-bound types (eel, bloater). They stay in their pool.
- Anti-goal: pool hopping mid-fight. She moves only when the player is out
  of her reach, never as a dodge.
- Anti-goal: an unseen grab. She never comes up from a swim straight into
  an attack.

## Approaches

1. **The moves as attacks** in `EDEF.siren.atks`, run by the shared wind,
   act and rec states. Reuses the most, but the moves are not attacks: they
   would take an attack token and bend her rule of planning only what the
   player is already inside.
2. **The moves inside her hook** (`EBEH.siren`): a small routine of her own,
   decide, leave, travel, arrive. **Chosen by the owner.** It keeps
   behaviour only she has in her hook, as the project's rules say, at the
   cost of new poses written by hand.
3. **Any water-bound type changes pools**, through a footing rule that knows
   which bodies connect. Dropped: it would let eels and bloaters move too,
   which changes eel rooms, and nobody asked for it.

## The design

- **No fixed home.** She spawns where she does now (the larger pool of the
  crossing), so the sewer's generator and t22's hashes do not change.
  `e.body` becomes "the body she is in now", and her post (`e.hx`, `e.hz`)
  moves to wherever she arrives after each move. When she gives up a hunt
  she stays in the pool she is in and patrols on from there.
- **Patrol.** While idle (not hunting), every `SIREN.patrol` (10 to 20 s,
  drawn with `Math.random` as the rest of enemy behaviour is) she swims to
  another body of her room, at a point at least 1 m in from its shore. On
  patrol she only ever swims, never leaps, so a leap always means she is
  coming for the player. The swim is the same as below, bubbles included,
  so an alert player can follow her. Being hidden while she swims, she
  cannot spot the player then; once up she wakes by sight as now. A room
  with one body she can reach gives her no patrol.
- **When she moves.** Only while hunting and able to see the player
  (`chase`), not holding anyone, not winding up or acting, and with no move
  in the last `SIREN.hopCD` (4 s). The player must be out of her reach from
  every footing point of her current body (beyond the lunge's trigger
  distance), and another body of her room (`w.bodies[id].room` her room)
  must have a footing point at least `SIREN.hopGain` (2 m) nearer the
  player than the best of her own. Of those she takes the one nearest the
  player.
- **Leap or swim.** She leaps when the dry gap between her body and the
  target body, along the line she would take, is at most `SIREN.leapGap`
  (3.2 m; the crossing every pool room has is 2 to 3 m). Otherwise she
  swims. Either way the line from where she leaves to where she arrives
  must be clear (`w.los`), so no pier or pillar is in the way; a body
  with no such line is not a choice.
- **The leap.** She crouches as a tell (about 0.4 s), then arcs over the
  dry floor (about 0.7 s) and lands in the target body. She is not
  `aloft`: melee, shots and blasts all reach her mid-air. A heavy hit or a
  stagger in the air drops her onto the dry floor, stranded: flopping and
  open (as in a stagger, so an execution is possible) for
  `SIREN.strand` (2.5 s), and then she drags herself back into the nearest
  footing of either body.
- **The swim.** She sinks (her existing sinking pose), turns `hidden`, and
  travels under the floor at about 4 m/s. For the last `SIREN.surfaceTell`
  (1 s) of the swim, bubbles and ripples show at the point where she will
  come up. She surfaces (about 0.5 s), no longer hidden, and starts no
  attack for 1 s after.
- **Footing.** `waterFoot` lets her stand anywhere open (the field allows
  her radius) while a move is under way or she is stranded; otherwise it is
  her current body as now. All motion still goes through `eStep`, and
  `keepFooting` then holds her on the body she arrived in.
- **Numbers** are first guesses, in `SIREN`, as every other.

## Left to the builder

- The exact poses (crouch, arc, landing splash, stranded flop) in
  `poseSiren`, and how the bubbles are drawn (beside `drawSongs` and
  `drawShocks`).
- How the leap's arc height is carried (a height on `e` the pose reads, as
  the falling enemies do, or the pose alone).
- What a move in progress does when the player dies or leaves the room:
  finish the move, then act as now.
- Tests: t24 (pool rooms) and t36 (siren fights), plus the notes in
  `d-enemies.md`. Spawns do not change, so t22's hashes should not.

## Calls made without the owner

The owner decided the two moves (leap to a close pool, swim to a further
one) and the patrol as proposed: swim only, every 10 to 20 s, staying where
she is when a hunt ends. Claude proposed the rest: the trigger, the 3.2 m
line between leap and swim, room only, hittable mid-leap and stranded on a
knock-down, the bubble tell, no attack on surfacing, and the numbers.
