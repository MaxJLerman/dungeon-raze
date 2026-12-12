# Guard posture in place of stamina

Design agreed with the owner on 2026-12-07. Read `CLAUDE.md` first, then
`docs/notes/player.md` (states, damage, holds, the recipe for tuning a move),
`input.md`, `controller.md` (the sprint latch), `dev-menu.md` (god mode),
`coop.md` (the host copy's proxy player) and `enemies.md` (enemy posture,
which the player's new bar mirrors).

The branch is `feat/guard-posture`, from `main`.

## Why

The owner tested the game and found the green stamina bar does more harm
than good. One pool pays for everything: each light attack (6 to 14), each
heavy (about 20), each dodge (18 to 24), sprinting (11 a second) and each
blocked hit (its damage times the class's `blockMul`). Refill (38 a second)
waits 0.5 to 0.9 s after any of them. A full bar is about five dodges or
eight light hits. In a fight the player manages a running budget instead of
reading the enemy, and the bar works against the combo meter (`score.md`),
which pays for staying on the attack. It is a hindrance, not a measure of
skill.

## Goals

- Attacking, heavy attacks, sprinting and dodging cost nothing.
- Blocking keeps a real risk: a guard that soaks too much breaks.
- Dodge spam is held back by how a dodge works, not by a count or a cost:
  each dodge leaves a short opening, its safety is a narrow window at the
  start, and a well-timed one is rewarded.
- The pressure that is left rewards timing (parries, perfect dodges), the
  same things the score rewards.

## Non-goals

- No change to focus or to specials, which keep their own focus costs.
- No change to enemy posture, staggers or executions, beyond the bonus from
  a perfect dodge's counter (below).
- No new enemy behaviour to punish rolling (delayed swings, tracking after a
  roll). Considered and left for later.
- No change to the co-op wire: it never carried stamina (see Constraints).

## Anti-goals

- **No dodge limit.** No cooldown, no count, no slower third dodge. The
  owner turned that down explicitly.
- No new bar that drains from attacking, running or dodging under another
  name.
- No mashing dodge into permanent invulnerability. Today stamina is the only
  thing that prevents it: a dodge returns straight to `free`, and its
  invulnerability (`ifr`, 0.26 to 0.32 s) covers most of the roll (`dur`,
  0.26 to 0.46 s). The warp dodge (`dur` 0.26, `ifr` 0.3) is invulnerable
  for longer than it lasts. With stamina gone and nothing else changed,
  mashing would make the player untouchable.

## Constraints

- All damage to the player still goes through `hurtPlayer`; the guard and
  the dodge are judged there as now.
- The co-op wire (`06c`) carries no stamina, so `COOP_V` stays 8. The host
  copy's proxy player (`06d`, the `cls` event) copies `maxStam` and `stam`
  from `makePlayer`; it copies the new fields instead. `COOP_BUILD` changes
  by itself.
- Per-run state is cleared in `resetRun()` and in `respawn` (`zones.md`).
- Input is read with `held` and `hit` only (`input.md`).
- Every number below is a first guess for the owner to tune, like the rest
  of the game's numbers.

## Approaches

Four ways to replace stamina were considered:

1. **A posture bar for the player.** Only blocked hits fill it, it drains
   when the player stops taking them, and a full bar breaks the guard.
   Attacking, dodging and sprinting are free. It mirrors the enemies'
   posture.
2. **No bar; commitment limits the player.** Attacks commit to their
   recovery (already in the move data), and the dodge is made to limit
   itself.
3. **One bar for defence only.** Dodge and block draw on it; attacks and
   sprint are free. The smallest change, but the bar stays.
4. **A bar that aggression fills.** Hits, perfect dodges and parries refill
   it. It keeps a bar, but one that rewards what the score rewards.

The owner picked 1 and 2 together. For the dodge, 2 first proposed a slow,
invulnerability-free third dodge in quick succession; the owner did not want
dodge limiting. Four alternatives for the dodge followed:

- **A. A recovery tail.** Each dodge ends with a short window in which the
  player can be hit and cannot dodge again, cancellable into an attack.
- **B. Invulnerability only at the start.** A narrow window at the start;
  past it, the dodge only moves the player.
- **C. A rewarded perfect dodge.** It skips the tail and opens a short
  counter window.
- **D. Enemies that punish rolling.** Left for later: work on every enemy.

The owner picked A, B and C together.

A review found that the Riftwalker's dash attack, invulnerable throughout,
could chain with the dodge around the tail. Four answers were put to the
owner: trim its invulnerability to the dodge's 0.15 s; forbid a dodge out of
a dash attack started from a dodge (close to the dodge limiting the owner
refused); let only the tail turn into an attack (slows every class); or
leave it. The owner picked the trim.

## The design

### Stamina goes

`p.stam`, `p.maxStam`, `p.stamDelay`, the class field `stam`, every move's
`stam` and every dodge's `cost` are removed. Nothing checks `p.stam > 0`
any more: starting a move, starting a dodge, raising the guard and
sprinting are always allowed when the state allows them. Sprint runs for as
long as it is held. The `free` argument of `startMove` and `startDodge` keeps
only what it does beyond skipping stamina (for `startDodge`, starting while
rooted).

The Tanker's Berserk halved the stamina cost of moves. That part goes; it
keeps its damage, its life steal and its armour. (Builder's call to leave it
there; the owner may want something in its place after playing.)

### Guard posture

A new pool per player, `p.posture` from 0 to `p.maxPosture`. A class's
`maxPosture` is its old `stam` value (100 to 120), so heavier classes still
soak more.

- **A blocked hit** adds `raw * c.blockMul`, exactly what it took from
  stamina before: the Healer's field still costs the most to hold, the
  Tanker's shield the least. Chip damage to health is unchanged. God mode
  adds nothing.
- **A parry** takes 20 off (today it gives back 10 stamina). The Fortress
  buff turns every blocked hit into a parry, so it never fills.
- **Draining:** after 0.9 s without a blocked hit, posture drains at 38 a
  second outside the guard and 12 a second while guarding. These are the old
  refill rates, so a block held through a barrage stays dangerous, and
  stepping out of the guard recovers fastest.
- **The guard breaks** when a block takes posture to `maxPosture` or more:
  the same `gbreak` state as now (1.0 s, "GUARD BROKEN", the rumble). On
  leaving it, posture is set to half of `maxPosture`, so the bar stays a
  threat for a moment.
- It is cleared to 0 in `resetRun()` and in `respawn`.

### The dodge

Each class's dodge becomes `{ dist, dur, ifr, tail }`. `cost` goes.

- **B. Invulnerability at the start.** `ifr` becomes 0.15 s for every class,
  the warp dodge included, set at the start of the dodge as now
  (`p.iframe = d.ifr`). The rest of the dodge only moves the player.
- **A. The tail.** When the dodge's movement ends, the player enters a new
  state, `dtail`, for `tail` seconds (0.15 for every class). In it the
  player stands, can be hit as normal, and cannot dodge, guard, heal or use
  a tool. A light attack cancels it into the class's dash attack and a heavy
  attack into the heavy, as a light press late in a dodge already does
  today. A dodge or guard pressed in the tail is buffered and starts when it
  ends.
- **C. The perfect dodge.** A hit that lands in the invulnerable window is a
  perfect dodge, as today (the slow-down, 15 focus, "PERFECT DODGE",
  `G.run.dodge`). It now also:
  - skips the tail: the dodge ends in `free`, not `dtail`;
  - opens a counter window, `p.pdT`, of 0.8 s. The first hit the player
    lands on an enemy in it does twice its posture damage to that enemy and
    shows sparks in the class colour. The window closes on that hit or when
    it runs out. It is cleared in `resetRun()` and `respawn`.

  The narrower invulnerable window makes a perfect dodge harder to earn than
  today, and the tail makes mashing dodge cost time.
- **The cancels stay.** A light press late in a dodge (`k > 0.72`) still
  starts the dash attack without passing through the tail, and an attack's
  recovery can still be cancelled into a dodge. For most classes this loop
  is fair, since the dash attack has no invulnerability. The Riftwalker's
  dash attack, `vstep`, has `ifr: 0.3` over its whole 0.24 s wind-up and
  swing, which would let dodge, `vstep`, dodge keep it untouchable about 70%
  of the time. **The owner chose to trim it:** `vstep`'s `ifr` becomes 0.15,
  the dodge's rule, leaving the loop safe about 55% of the time. The
  Tanker's `trush` (`ifr` 0.42) is a tool with charges and stays as it is.
- **Dodges the player did not press.** `startDodge(..., true)` is also
  started by the Ranger's Leap Shot (which then sets `p.iframe = 0.36`) and
  by a gate's "no" answer. These keep their own invulnerability and get no
  tail, and they never count as a perfect dodge or open the counter window:
  only a dodge started from the player's own press (`doAct("dodge")`) does.
  Without this, Leap Shot's 0.36 s would make perfect dodges easy for one
  class. (The builder's call, told to the owner.)

### What the player sees

- **The HUD bar** (`#stBar`, `08_hud.js`) becomes the posture bar. It fills
  from empty as hits are blocked, in a bone or amber colour instead of moss
  green, and its outline turns blood red at 75% or more. It fades out when
  posture is 0 and in when it rises, so most of the time it is gone.
- **The class card** (`09_main.js`) says "Guard" and the class's
  `maxPosture` where it said "Stamina".
- The controller's sprint latch (`08d_pad.js`) no longer clears on empty
  stamina; it still clears when the stick rests or play stops.

### Other places that read stamina

- God mode (`frontend/src/dev/10_dev.js`) keeps posture at 0 instead of stamina full.
- The host copy's `cls` event copies `maxPosture` and `posture`.
- The D-enemy mash presses already cost no stamina; nothing changes there.

## Testing

- Update every test that reads or sets `p.stam`: coop-\*, t1, t2, t3, t4,
  t6, t8, t16, t23, t24, t25, t26, t27, t32, t33, t34, t36, t40, t41, t42.
  Most set it high to keep a fight going; those lines simply go.
- New steps, in t6 (player states):
  - attacking, a heavy, dodging and a long sprint leave nothing drained, and
    each can start again straight away;
  - blocking hits fills posture by `raw * blockMul`, a parry takes 20 off,
    and posture drains at the two rates after 0.9 s;
  - a full bar breaks the guard, and leaving `gbreak` leaves half;
  - a dodge is invulnerable for 0.15 s only, a hit after that lands, a
    dodge ends in `dtail` for 0.15 s, and a dodge pressed in the tail waits;
  - a light attack in the tail starts the dash attack;
  - a perfect dodge skips the tail, and the next hit within 0.8 s doubles
    the enemy's posture damage, once;
  - the Riftwalker's `vstep` is invulnerable for 0.15 s only;
  - a Leap Shot or a gate's dodge has no tail and never counts as a perfect
    dodge.
- Run the player row (t6, t36), input and controller (t16, t17, t18), dev
  (t26, t26-build), co-op (coop-\*, t27, t32) and every test touched above.
- Screenshots: the HUD with the posture bar empty (hidden), partly full and
  at 75% or more, on desktop and on an iPhone SE.

## Notes to write

- `player.md`: the guard posture, the dodge's window, tail and perfect
  dodge counter; remove stamina throughout.
- `controller.md`: the sprint latch line.
- `dev-menu.md`: god mode's posture.
- `coop.md`: the lines that list stamina among what a player keeps on their
  own page.
- `status.md`: the branch, and a note that the iPhone SE overlap with the
  stamina bar now shows only when posture is visible.

## Left to the builder

- Field names, provided they are not declared twice across `frontend/src/`.
- The exact bone or amber colour and the fade timing of the bar.
- How the `dtail` state draws (it may reuse the end pose of the dodge).
- The sparks of the counter hit.
