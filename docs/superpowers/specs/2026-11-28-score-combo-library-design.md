# Score, combo and the library

A project, built in three stages. Date: 2026-11-28.

## Intent

Fighting well earns nothing today. A run counts its time, kills and deaths,
shows them once on the win screen and throws them away. The owner wants:

- a score for hitting enemies, with a combo that multiplies it while the
  player lands hits and takes no damage;
- the score and the multiplier on screen, with an animation each time the
  multiplier goes up a tier;
- a record of every finished run, read in a library off the hall, so old
  runs can be browsed and compared.

Why: the score will later feed rewards and unlocks, and when an endless mode
is built the owner wants to compete with a co-op partner on score. So the
rules have to hold up against farming from the start, and in co-op each
player has their own score and sees the other's.

## Goals

- Points for damage dealt and for kills, multiplied by a combo multiplier.
- The multiplier doubles a tier at a time. Each tier takes twice as many
  clean hits as the one before, starting from the length of the class's
  light chain.
- Taking damage loses the whole combo. A meter drains while no hit lands and
  drops one tier when it empties. It does not drain out of combat.
- Score, multiplier, hit count and meter on the HUD, left under the health
  bars, with a tier-up animation.
- In co-op each player has their own score and both show on both screens.
- Leaving a run before its boss is dead asks first, since the score is
  lost.
- Every cleared run is recorded. The last 50 are kept, and the best run of
  each gate, class and mode for good.
- A library room behind the arrival point in the hall, reached by a short
  corridor, with a lectern that opens the ledger: a screen to browse runs
  and compare any two.

## Non-goals

- Rewards, unlocks or anything bought with score. Later work reads the
  records this builds.
- Endless mode. The score must not assume a gate, but nothing here builds it.
- Leaderboards, sharing a record, or sending records anywhere. Records stay
  in the browser, like the settings.
- Balancing classes against each other on score. Every number is a first
  guess for a playtest.
- Deleting or editing records from the ledger.
- A record of a run that was abandoned. **Owner:** leaving for the hall or
  the main menu before the boss is dead records nothing.

## Anti-goals

- A score that can be farmed. Dying and killing the same enemies again, the
  brood mother's endless rats and the training dummy must all pay nothing
  extra.
- A combo that can be parked. It must not survive a fight the player has
  stopped fighting.
- A damaged or missing record store taking the settings, bindings or unlocks
  with it, or stopping the game from loading.
- The co-op hall differing between the host and the two pages. A page
  refuses a world whose mesh checksum differs (`coopWorldSum`).

## What the project already fixes

Found while designing. The notes files named hold the detail.

- All damage to enemies goes through `hitEnemy`, kills through `kill`, damage
  to the player through `hurtPlayer`. Those are the only places the score
  needs to watch. (`player.md`)
- A solo death respawns every enemy (`respawn` calls `spawnEnemies`, which
  walks `G.world.spawns` in order). A co-op death respawns none. (`zones.md`,
  `coop.md`)
- Two fights make enemies without end. The brood mother replaces every rat
  that dies, and a rat she made carries `born`. Old Sluicejaw's fight drops a
  bloater every few seconds for as long as it lasts, and those carry
  `fromFall`. Neither is in the world's spawn list. (`d-enemies.md`,
  `crocodile.md`)
- A block is not free. `hurtPlayer` takes a share of the damage off the
  player's health on every block (`chip`, 0.08 to 0.2 of it), for every
  class but the Tanker, whose `chip` is 0. (`player.md`)
- The Assassin's light chain is four hits. The other seven classes have
  three. The class can be changed from the pause screen in the middle of a
  run, solo and in co-op.
- In co-op a page proposes its hits to the host and shows its own guess. The
  host never judges damage to a player; that player's page does. The host's
  `kill` event says whose event caused the kill. (`coop.md`)
- The host copy is the files matching `^0[1-6]`, and they must load with no
  DOM. (`CLAUDE.md`, `coop.md`)
- `DEV.noSave()` already says when a run must leave no trace (a dev jump or
  god mode), and `kill` already asks it before saving a cleared grade.
  (`dev-menu.md`)
- Touch positions come only from `touchLayout`. In co-op the partner's
  health bar already sits just under the player's bars. (`touch.md`)
- The hall is one room, 30 m by 34 m, its field 36 by 40 from (-18, -20).
  The player arrives at (0, -10) facing +Z with the gates ahead on the north
  wall, so the wall behind them is z = -17. `frontend/tests/t22.mjs` holds a hash of
  the hall. (`zones.md`, `world.md`)

## Approaches

The owner left how it is built to the designer. These are the designer's
picks.

**Who keeps score in co-op.**

- **A. Each page scores its own player (chosen).** A page already knows the
  hits it showed, the kills the host credits to it and every injury to its
  own player. It sends its score and multiplier with its player state and the
  other page shows them. Cost: a page pays itself for a hit the host may
  refuse, so a co-op score can be a little generous. The once-only cap below
  bounds it.
- **B. The host scores both.** One authority, but the host cannot know when
  a combo breaks without the pages telling it, so the combo would live on
  the page anyway and the score would be split across two machines.
- **C. Pages score and the host checks.** More wire and more tests for a
  game played between two friends. Dropped.

**How a run's numbers are gathered.**

- **A. Running counters at the places hits, kills and injuries already pass
  through (chosen).** Small, cheap to save and easy to test.
- **B. A log of every event, with the numbers worked out at the end.** New
  breakdowns could be added later without playing again, but a run's log is
  thousands of entries, and 50 of them would not fit in the browser's
  storage comfortably.

**Where records are saved.**

- **A. Their own storage key (chosen).** A record store that will not parse
  is treated as empty and the settings are untouched. Saving the settings
  does not rewrite 50 records.
- **B. Inside the settings save, `dungeon-raze.v2`.** One key, but every
  settings change rewrites every record and one bad record risks them all.

## The design

Lines marked **Owner** were decided by the owner. Everything else is the
designer's call and open to correction.

### Stage 1: score and combo

**Points.**

- A hit pays the health it actually takes off an enemy, after every
  multiplier the hit already has (ambush, backstab, berserk, the Riftwalker's
  bonus), never more than the enemy had left. **Owner:** points come from
  damage, with a bonus per kill.
- A kill pays a bonus on top: a share of the enemy's full health, more for a
  boss. An execution pays the health it removes and the bonus.
- Both are multiplied by the combo multiplier in force before the hit lands.
- **Owner: an enemy pays once per run.** Each enemy's damage points stop at
  its full health and its kill bonus is paid once, however often it comes
  back after a death. The key is its place in the world's spawn list solo
  and its host id in co-op. A death costs no points.
- These pay nothing and count nothing: the training dummy, damage over time
  (`o.dot`), and a hit an enemy refuses (hidden, safe, falling, blocked).
- **An enemy the world's spawn list did not place** pays no points and no
  kill bonus: the brood mother's rats (`born`), Old Sluicejaw's fall
  bloaters (`fromFall`) and anything made in the middle of a fight later. A
  hit on one refills the meter but adds no combo hit, so they keep a combo
  alive and can never grow it.
- **An enemy that has paid all its damage points** (it was killed, and came
  back after a solo death) is treated the same way: a hit on it refills the
  meter and adds no combo hit. Otherwise a player could die, build a
  multiplier on enemies worth nothing and carry it to fresh ones.
- **A boss is the exception.** A hit on a boss always counts as a combo hit,
  paid out or not, so a boss fought again after a death still shows a combo
  and its kill bonus is not stuck at ×1. Building a multiplier on a boss is
  never free of risk.

**Combo hits and tiers.**

- **Owner:** one attack counts as one combo hit, however many enemies or
  pellets it lands on. An attack is a swing, a shot or volley, a thrown
  tool, a special or an explosion. It counts the first time it damages an
  enemy that can still pay damage points, or a boss.
- **Owner:** the multiplier starts at ×1 and doubles each tier. With `N` the
  number of moves in the class's light chain, tier `k` (×2 to the power `k`)
  needs `N × (2^k - 1)` hits in the combo:

  | Multiplier | ×2 | ×4 | ×8 | ×16 | ×32 |
  | --- | --- | --- | --- | --- | --- |
  | Assassin (4) | 4 | 12 | 28 | 60 | 124 |
  | Other classes (3) | 3 | 9 | 21 | 45 | 93 |

- There is no top tier. The lengthening tiers are the cap.

**The meter.**

- **Owner:** the meter drains over time so a combo cannot be kept without
  fighting. Each combo hit fills it.
- **Owner:** an empty meter drops one tier, not the whole combo. The hit
  count goes back to the start of the tier below (to zero from ×1, which
  hides the combo) and the meter fills again.
- **Owner:** it does not drain out of combat. In combat means a living enemy
  that is aware of this player is within `SCORE.near` of them.
- It also does not drain while no such enemy can be hit (all of them hidden,
  safe, aloft or falling), so a boss that goes under water or seals itself
  away does not cost a tier.

**What breaks it.**

- **Owner:** taking damage breaks the whole combo: hit count to zero,
  multiplier to ×1. The score stays. That includes damage over time, a
  hold's ticks and the hit that kills.
- **Owner:** a parry and a perfect dodge keep it.
- **Owner: a blocked hit keeps it too, chip and all, unless the chip
  kills.** The other reading, that any health lost breaks it, would leave
  the Tanker the only class able to guard without losing a combo.
- So the rule to build is: the combo breaks when `hurtPlayer` takes health
  off the player by any hit that was not blocked or parried, and on death.
- Changing class in the middle of a run breaks it, because the tier lengths
  change.

**Co-op.**

- **Owner:** each player has their own score and combo, and each screen
  shows both.
- Each page scores its own player (approach A). A hit is paid when the page
  shows it. A kill is paid to the player the host's `kill` event names. A
  finish the page takes back (`coopTakeBack`) takes its points back too.
- A page sends its score and multiplier with its player state, and the host
  passes them on with the other player's record. That changes the wire, so
  `COOP_V` goes to 5.
- The host computes no score and holds no combo. A friend who joins a run
  under way starts at zero.

**The HUD.**

- **Owner:** left, under the health bars. From the top: the bars and items
  as today, the partner's health bar in co-op, then:
  - `SCORE` as a small dim label over the number, which counts up to its new
    value over a fraction of a second.
  - In co-op a dim line under it: `ALLY 8,420 ×2`, the multiplier in cyan.
  - The combo block, shown only while the combo has a hit: the multiplier in
    the display font, with the hit count (`12 HITS`) and the next tier
    (`NEXT ×8 AT 28`) in a row to its right, and the meter as a thin bar
    beneath, about 150 px wide at 720p, in the style of the other bars.
- **Owner:** the multiplier is about two thirds of the first mockup's size:
  44 px at 720p.
- The multiplier and meter take the tier's colour: bone at ×1, `--vein` at
  ×2, `--ember` at ×4, a hotter orange (`#ff7a3c`) from ×8 up.
- The score shows in a dungeon only, never in the hall.
- **Tier up (owner approved the mockup):** the multiplier punches in from
  about twice its size over half a second with a glow, a thin streak runs
  across the block, and the message area says `COMBO ×4` in the tier's
  colour.
- **Tier drop:** the multiplier slides in quietly at its new value. No
  message.
- **Break:** the block turns `--blood`, shakes, falls and fades over 0.7 s,
  and the message area says `COMBO BROKEN`. The red flash is the one a hit
  already gives.
- With reduced motion on, numbers and colours change and nothing punches,
  shakes or falls.
- A short sound on a tier up and on a break, made in code like the rest.
- **Touch.** The phone layout gets its own box for the score and combo from
  `touchLayout`, clear of the move stick, the bars and the partner's bar. It
  may be more compact than the desktop block (one row). It is not a copy of
  the desktop position.
- **The win screen** adds the score and the highest multiplier to the line
  it shows. In co-op, where there is no win screen, the message area says
  both final scores when the party arrives back in the hall.

### Stage 2: run records and the ledger

**A run** is one visit to a gate's dungeon, from arriving to leaving. Its
numbers are per-run state, cleared in `resetRun` and kept across a death.

**When a record is written.** **Owner: only a cleared run is recorded.** A
run is cleared once its boss is dead, and its record is written when the
player then leaves the dungeon, by any way out: the exit gate, Return to
base, Exit to main menu, or in co-op the swap back to the hall or the room
ending. A run left before the boss is dead records nothing, whichever way
it is left, and its score is lost. Nothing is recorded in the hall or while
`DEV.noSave()` is true. A run lost by closing the tab is not recorded, the
boss dead or not.

**Leaving a run asks first.** **Owner:** abandoning a run asks "are you
sure?". Return to base and Exit to main menu, from the pause screen and
from the death screen, ask before they act whenever the player is in a
dungeon whose boss is alive. The question is a small screen in the manner
of the gate's question: the heading `Abandon the run?`, one line under it,
`Its score will not be recorded.`, and two buttons, `Abandon` and `Keep
fighting`. Abandon does what the button did before. Keep fighting goes back
to the screen the question came from. It asks nothing in the hall or once
the boss is dead, since nothing is lost there. In co-op the host's Return
to base still takes both players, so its line reads `Both of you go back
and the score is not recorded.`; a friend's Exit asks with the first line.
A press already on its way must not answer it, as with the gate's question.

**What a record holds (owner approved the list in the mockup).**

- Headline: date and time it ended, gate, class (the one the run ended
  with), solo or co-op, run time, score, and in co-op the partner's class
  and final score.
- Combo: highest multiplier reached, longest combo (the highest hit count
  reached), times the combo broke.
- Fighting: kills, attacks landed, damage dealt, damage taken, parries,
  perfect dodges, deaths. Attacks per kill is worked out from two of these.
- Kills by enemy type.
- Boss: time to kill from the fight starting, damage taken in the fight,
  deaths to it, best multiplier held during it.
- A version number and a mode field (`gate` for now), so endless mode and
  later changes can add to the store without breaking it.

**What is kept.** **Owner:** the last 50 records, and the best run for good.
Best means the highest-scoring run of each gate, class and mode
(solo and co-op apart, since a dungeon for two is bigger and harder).
Dropping the oldest never drops a best.

**Where.** Its own key in `localStorage`, with every read and write guarded
as `saveOpt` is. A store that is missing, unreadable or of an unknown
version is treated as empty and never throws. Where storage is refused (the
hosted single page may refuse it) records last for the session.

**The ledger screen.** A new game state and screen, opened only from the
lectern and closing back to play. It is not one of `MENUS`. Solo the game
stands still under it as under pause.

- **Owner: no title and no subheading.**
- Left column: filter chips (`ALL GATES`, then one per gate that has a
  record), then the runs, newest first. A row shows the gate's letter in a
  box, the class (with `co-op` when it was), the date, `Best` in amber
  where it is one, and the score.
- Right column, for the run picked: the gate, the class as the heading, date, run time, solo or co-op, the score large at the right with
  the partner's under it. Then four sections in two columns: Combo and
  Fighting on the left, Kills by enemy (a bar per type) and Boss (named) on
  the right. Back at the bottom.
- **Comparing (owner approved).** `COMPARE WITH THIS RUN` pins the run on
  show. Every other run then shows, beside each number, how it differs from
  the pinned one: an arrow for up or down, green where this run is better,
  red where worse, grey where neither is better (attacks landed, damage
  dealt). The pinned row is marked in the list. The button on the pinned run
  reads `UNPIN`. The pin is not saved.
- With no records it says so in one line.
- It works with mouse, keyboard, controller and touch. Where the two columns
  do not fit (a phone on its side) the list and the run are shown one at a
  time.

### Stage 3: the library

**Owner:** a room like a library, off the hall, behind the player as they
arrive, at the end of a corridor about two seconds' walk long.

- **The door** is in the south wall, in line with the arrival point. A label
  over it reads `LIBRARY`, drawn as the gates' labels are.
- **The corridor** is 10 m long (two seconds at the slowest walk) and as
  wide as a gate, with a brazier half way.
- **The room** is 16 m wide and 12 m deep with a ceiling lower than the
  hall's, built from the hall's stone and braziers with timber shelves. No
  enemies, and the training dummy stays in the hall.
- **Six sets of shelves, one per gate,** each with the gate's letter on a
  dark board above it, lit cyan for an open gate and grey for a sealed one.
  Going round from the left of the door as the player walks in: E and D on
  the left wall, C and B on the back wall, A and S on the right wall.
- **Owner: every record kept is a book on its gate's shelves, and a book's
  colour is the class that was played.** Books fill the eye-level shelf
  first. A gate with no records has bare shelves.
- **The lectern** stands in the middle on a rug with the ledger open on it,
  lit so it draws the eye, a standing brazier either side further back. A
  table and bench to one side are dressing.
- **Reading it.** Near the lectern and facing it, the prompt reads `READ THE
  LEDGER` and Interact opens the ledger screen, on every input the plaques
  work with.
- **Both halls have it.** The room, corridor, shelves and furniture are part
  of the hall for solo and co-op alike, so the host and both pages build the
  same mesh. **The books are not part of the hall's mesh:** they depend on
  the save. They are drawn apart from it and made again each time the hall
  is entered. In co-op each player sees their own books and reads their own
  ledger.
- The hall's field grows south to hold it. `genHub` keeps returning every
  field it returns today, and the hash in `frontend/tests/t22.mjs` changes once.

## Numbers, all first guesses

| Name | Value | Meaning |
| --- | --- | --- |
| points per health | 10 | so a run reads in thousands |
| kill bonus | half the enemy's full health | boss: all of it |
| `drain` | 5 s | a full meter to empty, in combat |
| `near` | 30 m | an aware enemy this close is combat |
| records kept | 50 | plus the bests |

They belong in one table (suggested `SCORE`) beside the other tuning tables.

## Tests and notes

- A new script for the score: tiers at 4, 12 and 28 for the Assassin and 3,
  9 and 21 for a three-hit class; one attack through three enemies is one
  hit; the drain drops one tier and stops out of combat and while nothing
  can be hit; an unblocked hit breaks it, and a parry, a perfect dodge and a
  block with chip (on a class whose `chip` is not 0) do not; after a solo
  death the same enemies pay nothing and add no combo hit but refill the
  meter, and the boss still adds hits; the dummy, `born` rats, fall bloaters
  and damage over time pay nothing.
- A script for records: written on leaving a cleared run by each way out,
  not written for a run left with the boss alive (to the hall, to the main
  menu, from the death screen) or under `DEV.noSave()`; the 50 and the
  bests; a store that will not parse.
- The leaving question: asked from pause and from the death screen with the
  boss alive, on each input; Abandon leaves and Keep fighting returns to
  the screen it came from; not asked in the hall or with the boss dead; the
  co-op host's wording.
- Screenshots of the HUD at a tier up and a break, the ledger with and
  without a pin, and the library, on the desktop page and the smallest
  phone. Screenshots are the only check on how these look.
- Co-op: both scores on both pages, a kill paid to the right player, the
  new wire version refused by an old page.
- The existing scripts for what is touched: t6, t8, t9, t13 to t19, t22,
  t26-build, t30 and the co-op set.
- A new notes file for the score, combo, records and ledger, with a row in
  `CLAUDE.md`, and the library and the new state in `zones.md`.

## Left to the builder

- How an attack is told apart from the next, so that one counts once.
- The names of the state, screen, table and storage key, and the record's
  field names.
- Where the code lives, within the rules: the score and the records' logic
  may sit in the host copy's files only if they load with no DOM and never
  run on the host; the HUD and the ledger screen belong with the other
  screens.
- How the books are drawn apart from the hall's mesh, and their exact
  colours (the class's main figure colour is the intent).
- The phone layout's box and whether it is one row.
- The ledger's keys and buttons on keyboard and controller, following the
  other screens.
- The sounds.
- The exact sizes of the shelves, lectern and furniture, the corridor's
  width, and the camera's behaviour in the corridor.
- How the boss fight's start is timed (the moment the boss is first seen is
  the intent).
- The order of work inside each stage. Stage 2's screen can be opened by
  tests alone until stage 3 gives it a lectern.

## Mockups

Made during the design and approved by the owner. They are on the owner's
machine only, under `.superpowers/brainstorm/3443-1795868513/content/`,
which git ignores: `ledger-hud.html` (the ledger as approved and the HUD as
approved), `library-inside.html` (the corridor plan and the room) and
`hud-placement.html` (the first HUD mockup with its three placements). They
are fragments for the brainstorm server and need it to show properly. The
ledger mockup still shows `Cleared` and `Abandoned` on its rows and a boss
"Not reached."; the owner dropped abandoned runs afterwards, so those are
not built.
