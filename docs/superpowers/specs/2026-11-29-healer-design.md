# The Healer

Design agreed with the owner on 2026-11-29. Read `CLAUDE.md` first for the
conventions, then `docs/notes/player.md` (the recipe for adding a class),
`enemies.md`, `hidden-classes.md` (the rules every new way of hitting or
targeting an enemy follows), `score.md` (the combo meter), `rendering.md`,
`touch.md`, `controller.md` and `zones.md` (the class cards). The lore
behind it is on branch `docs/solo-leveling-lore-reference` (PR #37),
`reports/Solo Leveling lore reference/09_characters_and_fighting_styles.md`,
section "Healer".

This is stage 1 of two. Stage 1 is the whole class in single player. Stage 2
is co-op, designed and built after stage 1 is played; its outline is at the
end so that stage 1 leaves room for it.

The branch is `feat/healer`, stacked on `feat/library` (PR #44, itself on
#43 and #42), because the class is built around the combo meter that
`feat/score-combo` added. When those merge, this branch is rebased on `main`.

## Why

`CLAUDE.md` recorded the healer as left out because "it has no role in a
solo game". The owner has now asked for one that is worth playing alone and
with a partner: its abilities are mostly healing itself and those near it,
and stealing life from enemies, and its own attacks are about defending
itself. The look is in the spirit of the Solo Leveling healer Min Byung-gyu:
a mace and a spell book, healing, buffs, and a stand-still invisibility under
which he can still cast.

What makes it viable alone is a **guardian spirit** that deals damage on the
healer's behalf, and strikes first at anything about to attack the healer,
so a hit never lands to break the combo.

In Solo Leveling healers do not summon; summoning is mage magic, and the
summons people remember are the main character's shadows. The guardian is
original to this game and must read as a spirit of the healer's own power,
never as a raised dead thing (the shadow-necromancer class was dropped by the
owner).

## Goals

1. **A sixth base class, the Healer**, pickable from the main menu like the
   five others, with the kit below, on desktop, touch and controller.
2. **The guardian spirit**, the class's Ability: it fights the healer's
   target and strikes first at anything winding up an attack on the healer.
3. **The force field**, the class's guard: a translucent sphere round the
   healer in place of a weapon block.
4. **Stillness**, the class's trait: standing still turns the healer
   invisible, and it can keep casting while invisible.
5. **Mend**, the class's tool: a heal over time with a damage-taken buff, on
   the healer and anyone near.

## Non-goals

- **Co-op for the Healer.** Stage 2. In stage 1 the Healer cannot play online,
  the same way the hidden classes cannot: the room screen's existing line
  says so and the page plays a base class instead (`coopBaseCls`, below).
- **A revive or a downed state.** The owner said no. A player who reaches
  zero health dies as today.
- Any change to the other eight classes, the controls, the bindings or the
  touch and pad layouts.
- Enemies that attack the guardian, or that know about Stillness.

## Anti-goals

- **Anything owned.** No name, likeness, signature move or skill name from
  Solo Leveling. "Healer" is a generic class name; the other five base
  classes are named after the same generic hunter types.
- **A summon that looks raised from the dead**, or like a shadow soldier.
- **A healer that plays itself.** The guardian's hits must not grow the
  combo or the score (the owner's choice), and the healer standing invisible
  must not be able to clear a cave by waiting while the guardian works.
- **A class that cannot die alone.** Every heal and every protection here has
  a limit: a cooldown, a charge, a focus cost or a weakness.

## Constraints

- Single function scope across `frontend/src/`; declare each name once.
  `node frontend/build.mjs` after every change.
- Everything in `06_game.js` (and anything else matching `^0[1-6]`) is in
  the co-op host copy: no DOM, no `window`. Drawing goes in `05_figures.js`
  and `07_render.js`.
- No assets: the figure, the book, the sphere and the guardian are built from
  the renderer's primitives and effects.
- The renderer draws solid meshes and **additive** effects (`R.sprite`,
  `R.ribbon`, `R.ring`) and darkening blobs. It has no alpha-blended mesh.
  The sphere, the guardian and the invisible healer must be drawn with what
  exists, or with a new blend path added to the effects pass (builder's
  choice, `rendering.md` updated either way).
- Every hit on an enemy goes through `hitEnemy`, every hit on the player
  through `hurtPlayer`. A new way of hitting or targeting skips a falling,
  hidden or aloft enemy and respects `safe` and the dummy.
- Game code reads input only with `held(action)` and `hit(action)`.
- Stage 1 changes nothing on the wire (`COOP_V` stays as it is).

## Approaches

Three were considered with the owner.

1. **Two stages, solo then co-op (chosen).** The whole class in single
   player first, then the co-op parts: the mend message to the partner, the
   invisible flag in the player record, the guardian's hits sent to the host,
   and the guardian's first strike working from the late enemy states a page
   receives. Chosen because the project's next step is the owner's verdict on
   how combat feels, which stage 1 gives sooner, and because most of the risk
   is in stage 2 and should not hold the class up.
2. **One project, one pull request.** Co-op designed alongside from the
   start, but a large change across game, figures, renderer, wire and host,
   and longer before anything can be played.
3. **Several agents in parallel.** Nearly all of it lands in `06_game.js`
   (`CLASSES`, `playerUpdate`, `hurtPlayer`, `hitEnemy`), so the pieces would
   collide, and the project notes keep parallel work for after the owner's
   verdict on combat.

## The kit

Every number is a first guess, to be tuned by play. Each is a named field so
it can be tuned in one place (on the class entry, or a `HEALER` table beside
`HOLD` and the others, builder's choice).

| Slot | What it does |
| --- | --- |
| Look | A robed figure, a mace in the right hand, an open spell book in the left whose pages glow faintly |
| Attack | Three-hit mace chain: short, sturdy blows. Each hit steals life |
| Guard | Force field: a translucent sphere round the healer, blocking from every side |
| Parry | A perfect block flashes the sphere, heals a little and readies a counter |
| Heavy | Book slam: shoves the enemies in front back and hurts their posture |
| Dash | Sprint attack: a short charge behind a flare of the sphere (builder's design within this) |
| Tool | Mend, 3 charges: a heal over time and a damage-taken buff on the healer and anyone near |
| Ability | Guardian spirit: fights for the healer for a while |
| Trait | Stillness: stand still and fade from sight; casting does not break it |

Health about 110, stamina 100, walk and run as the Tanker's or between it and
the Fighter's, the usual three flasks and the usual dodge. The kit lines on
the class card say all of the above in the voice of the existing lines.

### Attack: the mace

- Three moves in `MOVES` (`chain`), so `chainLen` is 3 and the combo's tier
  lengths are the usual ones. Damage between the Tanker's and the Fighter's,
  good posture damage, a narrow-to-middling arc, a short lunge.
- **Life steal:** each mace hit heals the healer 6% of the damage it dealt
  (the Fighter's Berserk steals 15%, so this is a steady trickle, not a
  burst). Taken after the multipliers, like Berserk's.

### Guard: the force field

- Holding guard raises a translucent sphere round the healer (the owner's
  choice; there is no weapon or book block). The guard state, its stamina
  and its guard break are the usual ones in `hurtPlayer`.
- **It blocks from every side** (`guardArc` all round). To pay for that,
  each blocked hit costs more stamina than other classes' blocks
  (`blockMul` above 1) and lets more through (`chip` above the usual 0.1 to
  0.12). An unblockable attack (`atk.unb`) still goes through it as it goes
  through any guard.
- **Parry.** A perfect block (the usual `parry` window) flashes the sphere,
  heals the healer 8 health and opens a **counter** for 1 second: the next
  mace swing in that time becomes a counter move, about 1.6 times the damage
  of the swing it replaces, stealing 25% of its damage in place of 6%.
  The parry's usual effects (focus, the attacker's recoil) stay.
- The sphere is drawn while the guard is held, about 1.2 m round the body's
  middle, faint enough that the figure reads through it, brighter for an
  instant on each blocked hit and brightest on a parry. Screenshots decide
  the look.

### Heavy: the book slam

- A wide cone in front (about 2.4 m, about 2 radians), low damage, high
  posture damage and a strong knockback away from the healer. It is for
  making room, not for killing. It can use `blast` or a melee move with a
  large knock, builder's choice.

### Tool: Mend

- Three charges (`tool.max` 3). They refill the way every class's tool does
  (rest points, kills). That may prove too generous for a heal; it is a first
  guess to watch in tuning.
- Using it is a short read from the book, about 0.6 s, in which the healer
  is rooted but can be hit. At the end it lands on **the healer and anyone
  within 6 m**: in stage 1, only the healer.
- **Heal:** a third of the target's full health over 4 seconds. It does not
  stop for a hit, and a second Mend on a target already mending restarts the
  4 seconds with the larger of the two remainders, so two charges never add.
- **Buff:** for the same 4 seconds the target takes about 30% less damage
  from every hit, applied in `hurtPlayer` before the class armour.
  Stored on the player as its own field, not in `p.buff`, because `p.buff`
  holds one of Berserk or Fortress and future classes in co-op may combine.
- Once landed, a Mend finishes wherever the target goes.
- **On a near-dead partner** (stage 2): a Mend that reaches a partner under a
  quarter of their health heals them to full over the same 4 seconds. Never
  on the healer itself, so a solo healer gets no free saves on top of its
  flasks. Stage 1 must lay Mend out so this is one extra case on the
  receiving side.

### Ability: the guardian spirit

**What it is.** A tall, featureless figure of pale light that floats at the
healer's right shoulder. It is drawn from additive effects (sprites and
ribbons) or the new blend path; it must never look like a body raised from
the dead. It has no health and no collision, enemies never target it and
nothing hurts it.

**Calling it.** The Ability costs about 50 focus. The guardian lasts 15
seconds, then fades. It cannot be called while one is out. A death, a
respawn, a trip to the hall and `resetRun` dismiss it. Calling it does not
break Stillness.

**What it attacks.** Every 1.1 seconds or so it strikes once, reaching the
target with a short dash and returning to the shoulder. Its target is, in
order:

1. the enemy the healer is locked on to, if within 6 m of the healer;
2. else the last enemy the healer hit, if within 6 m;
3. else the nearest enemy that is hunting the healer within 5 m.

Each skips anything a new way of targeting must skip: falling, hidden,
aloft, `safe`. Each strike is about 8 damage and some posture through
`hitEnemy`. The training dummy in the hall can be struck and behaves as
it does for any hit.

**The first strike.** This is the owner's ask: the guardian must not wait
until something has hit the healer. Each step it looks for an enemy within
4 m of the healer that has **started the wind-up of an attack on the
healer** (state `wind`, or the wind-up of a grab). When it finds one and its
first-strike cooldown (2.5 s) is clear, it drops whatever it was doing and
strikes that enemy at once.

- Against an ordinary enemy (`poise` 0 or 1) the strike **cancels the
  wind-up**: the enemy goes to its flinch or recoil and its attack never
  lands. This is new: today a `poise` 1 enemy in `wind` does not flinch
  (`hitFlinches`). The cancel is a flag on the guardian's hit, not a change
  to `hitFlinches` for everything else.
- Against a boss (`poise` 2: the Warden, the crocodile) the strike only
  damages. The wind-up goes on, so a boss is never trivial.
- The cooldown means it stops one attacker in 2.5 seconds; in a pack, the
  rest are the healer's to deal with.
- **Already held:** if a grab has landed, the guardian strikes the holder,
  and for a non-boss holder that strike ends the hold as the holder's own
  stagger would.
- It does not stop shots.

The D enemies with their own behaviour hooks (`EBEH`) need checking one by
one for what "the wind-up of an attack on the healer" is for each (the eel
under the water, the siren's call, the grabber's grab). A type whose attack
has no wind-up the guardian can see is simply not intercepted; list which in
the notes.

**Its hits and the combo** (the owner's choice: option 1). A guardian hit
is a new kind of hit, `o.ward` (name the builder's), with these rules in
`score.md` terms:

- it **fills the meter** (`meter = 1`), so the combo does not drain while the
  guardian fights, the way a hit on a brood mother's rat does today;
- it **counts no combo hit and pays no points**, and a kill it makes pays
  no kill bonus, the way a `foe` kill pays none;
- it gives **no focus**, so the guardian cannot pay for the next guardian;
- it gets no multiplier (ambush, backstab, Berserk, the Riftwalker's bonus),
  no hit-stop and no shake; sparks and a soft sound are fine;
- **life steal:** 20% of the damage it deals heals the healer.

**While the healer is invisible** (Stillness, below) the guardian only makes
first strikes: it does not go hunting, so the healer cannot hide while it
clears the cave. Its hits do not tell the enemy where the healer is: a
guardian hit on an enemy while the healer is hidden does not wake it toward
the healer or set its last-seen spot.

### Trait: Stillness

- **Fading.** After about 1.5 seconds standing still, the healer fades from
  sight. Standing still means no move input. Turning on the spot, the camera,
  being pushed and the lock are allowed.
- **What keeps it** (the owner's ask: casting that is not strenuous and does
  not move much): reading Mend, calling the guardian, drinking a flask,
  turning on the spot.
- **What breaks it:** walking or running (a keyboard has no slow step, so
  any walk breaks it on every device), a dodge, any mace swing, the heavy,
  the dash, raising the force field (a glowing sphere gives the healer
  away), an execution, a grab, and any hit that takes health. It also ends
  on death, respawn, a trip and `resetRun`. Breaking it starts the 1.5
  seconds again from the next still moment.
- **What enemies do.** While the healer is hidden no regular enemy can see
  them: `canSee(e)` is false, and the idle enemy's wake-up check in
  `enemyUpdate` (front cone and close range) does not wake it. An enemy that
  was hunting loses sight and moves on to `search` and, in time, gives up, as
  it does when the player goes round a corner. An attack already wound up
  still comes down where it was aimed.
- **Every sense, not only sight** (builder's call, made in the design).
  Stillness hides the healer from every way an enemy finds or aims at the
  player, not only `canSee` and the idle wake-up: the D types' own triggers
  in `EBEH` (the grabber's hidden-post trigger, the eel's in-the-water
  check and any other), and every `alertE` with no waking enemy that reads
  `G.player` for a last-seen spot (the brood mother's new rats, among
  others). Where such a wake-up would set a last-seen spot to the hidden
  healer, it uses the waker's own last-seen spot instead, or none. Bosses
  and arena enemies are the only exception (below). Each hook touched, and
  any left alone with the reason, is listed in `d-enemies.md`, and t24
  gains a check that a still healer in the sewer is not found by sight.
  "Enemies that know about Stillness", the non-goal, means no special
  reactions to it, not that some senses ignore it.
- **Being found** (the lore's weakness: he dies the moment he is found). A
  searching enemy goes to the last-seen spot, which is often where the healer
  stands. The owner's choice: an enemy whose body comes within touching
  distance of the hidden healer finds them, and Stillness breaks. So
  Stillness is mostly a way not to start a fight, or to cast while enemies
  are busy elsewhere; it is no sure way out of one.
- **Bosses are not fooled.** In the boss chamber the boss knows where the
  player is, as today; Stillness changes nothing there, and an arena
  enemy (`inArena`) is not fooled either.
- **The combo:** Stillness does not touch the meter. It drains as usual while
  aware enemies are near (`scoreFighting`), unless the guardian's first
  strikes refill it.
- **The look.** The healer must still be visible to its own player. Hidden,
  the figure is drawn as a faint shimmer (for example, the solid figure not
  drawn and a few additive sprites along its outline), with a small "Hidden"
  line or mark on the HUD (and on the touch HUD). Fading in and out takes
  about a quarter of a second. Screenshots decide the look.
- The flag is named for what it is (`p.veil` or similar), never `hidden`,
  which already means a hidden class and a hidden enemy.

## The class card and the menus

- The healer is the sixth base class: no `hidden` flag, shown in every
  class picker. `.cards` is a grid of five to a row (`zones.md`), so with six
  base classes one card sits alone on a second row, and with the three
  hidden classes open there are nine. The builder checks the main menu's
  picker, the room screen's picker and the phone-on-its-side scrolling line
  on desktop and on the devices in `frontend/tests/devices.mjs`, and changes the grid
  only if screenshots show it reads badly.
- **Co-op in stage 1:** the healer cannot play online yet. `coopBaseCls`
  (`08e`) maps it to a base class as it maps a hidden one, the room picker
  leaves it out as it leaves the hidden classes out, and the room screen's
  existing line ("The Healer cannot play online yet, so you play the ...")
  covers it. This is undone in stage 2.
- **Run records** (`feat/run-records`, `score.md`): a record's class key
  gains one more class alone. The count of keys the ledger keeps a best for
  (13 today: eight classes alone and the five base classes for two) becomes
  14, and `RUNS_KEEP`, `t35` and the library's shelf counts are checked
  against it.

## Testing

Run what the notes ask for the systems touched: t6 (player), t10, t11, t12
and t24 (enemies and D enemies), t9, t11 and t22 (rendering), t13, t14,
t15 and t19 (touch), t16 and t17 (controller), t18 and t21 (classes and
codes), t26 and t26-build, and the score and library tests on the base
branch. Add a healer case to `frontend/tests/t6.mjs` (the recipe's step 6) and a new
test script for the guardian and Stillness that, at least:

1. **Life steal.** A mace hit heals the healer 6% of what it dealt; a guardian
   hit heals 20%.
2. **Force field.** A hit from behind the healer is blocked; a parry heals 8
   and the next swing is the counter.
3. **Mend.** A third of full health over 4 s; less damage taken for 4 s; two
   Mends do not add.
4. **First strike.** A husk (poise 0) and a poise-1 enemy winding up at the
   healer within 4 m are struck and do not land their attack; the combo is
   unbroken. A second attacker inside 2.5 s is not stopped. A boss's wind-up
   is damaged but not cancelled. A grab wind-up is cancelled.
5. **Combo rule.** Guardian hits fill the meter, add no combo hit and no
   points, and a kill by the guardian pays no bonus; the guardian gives no
   focus.
6. **Stillness.** After 1.5 s still, an idle enemy in front within sight does
   not wake; a hunting one goes to `search`. Reading Mend and calling the
   guardian keep it; a step, a swing and the force field break it. A boss
   in its chamber is not fooled.
7. **Hidden guardian.** While hidden the guardian makes first strikes only,
   and its hit does not set the enemy's last-seen spot.
8. **Online.** The room picker leaves the Healer out and the page plays a
   base class.

Screenshots: the figure idle and attacking; the force field held, on a
block and on a parry; the guardian at the shoulder and mid-strike; the
healer hidden, on desktop and on a phone; the class card in each picker.

## Notes to write

In the same commits as the code: `player.md` (the class, its states and
fields, Stillness, Mend's buff in `hurtPlayer`), `enemies.md` (the
guardian's hit, the cancel, Stillness and `canSee`, which D types it cannot
intercept), `score.md` (the guardian's hit), `rendering.md` (the sphere,
the guardian, the hidden look, any new blend path), `zones.md` (six base
cards), and `CLAUDE.md`'s line "Healer class left out", which becomes a line
saying the Healer was added at the owner's request on 2026-11-29 and its
co-op is stage 2.

## Stage 2, co-op (outline only)

Designed after stage 1 is played. What it will need, so stage 1 leaves room:

- **Mend reaches the partner.** Each page owns its own player's health, so
  the healer's page sends a mend to the partner's page through the host, and
  the partner's page applies it, the near-death full heal included when it
  is under a quarter of its health on arrival.
- **The invisible flag** in the player record on the wire, so the host's
  `canSee` and wake-up checks treat a hidden player as unseen.
- **Guardian hits** proposed to the host the way the player's shots are.
- **The first strike from late states.** A page sees an enemy's wind-up a
  little after the host does, so the interception has to allow for that,
  maybe by letting the host cancel the wind-up from the proposal.
- The room picker and `coopBaseCls` let the Healer in; records keep a best
  for it for two.

## Left to the builder

- Every number above, within the intent of each.
- How the counter is represented (a separate move, or a flag on the chain's
  next move).
- How the sphere, the guardian and the hidden healer are drawn, and whether
  a blend path is added.
- The dash's exact design.
- Where the guardian's state lives (`G.ward` or a field on the player), as
  long as `resetRun` and `respawn` clear it.
