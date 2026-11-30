# The Pale Mother: the Grove's boss, and D opens

The second branch of Glowcap Grove
(`2026-11-29-glowcap-grove-design.md`, "How it is built", stage 2). The
first branch built the place, the blots and its enemies, reachable from the
dev menu only. This one builds the boss and opens D.

## Intent

The Grove's theme is an attack on the player's sight. Its boss carries the
theme furthest: her spores make the world lie (the **bad trip**, the owner's
idea). Once she can be killed, the Grove is a real gate: `live: true`, D's
corridor in the hall opens, and runs are cleared and recorded.

The owner set the shape of the fight: **at every 25% of her health she
gains one attack, and the fight gets more frantic at each stage.**

## Goals

- A boss fight of four stages, each adding one attack and speeding up the
  rest.
- The bad trip: what the player sees lies more as she weakens, and her
  spores spike it. What is hit and what hits stays true.
- D opens: the Grove becomes live and is cleared and recorded like the cave
  and the sewer.

## Non-goals

- **Co-op.** The Grove stays solo (`two: false`). In co-op D's arch stays
  shut, as `archOpen` already makes it.
- **Twists** (sealed, waves). They come with project 3. The heart glade is
  not sealed for the fight.
- **Rewards per rank.**
- **A full-screen effects pass.** The trip is built in the existing shaders
  (Approaches, below).

## Anti-goals: what would make it fail even if it works

- **Unfair lies.** The trip must never change what can be hit or what hits
  the player. An enemy drawn bigger is hit and hits at its true size. A false
  shape never hurts and is never a target.
- **Losing the player's own character.** At its worst the trip never hides
  the player's own figure, and never the HUD or the touch controls. This is
  the same rule as the blots.
- **The dropped class.** Nothing dead gets back up. Her fighters grow fresh
  out of the floor (owner: A). The shadow necromancer stays out.
- **A sponge.** Each stage changes how she fights, not only how long.
- **Copied names.** Nothing from the D&D fungus article (myconid,
  sovereign, necrohulk, shrieker and the rest), and nothing from the series
  the game takes its inspiration from.

## Constraints

From CLAUDE.md and the notes, as for the first branch:
- **The host copy.** Files `^0[1-6]` load in Node and a Worker, so they
  hold no DOM. The trip's drawing goes in `07` and on.
- **Enemy rules.**
  - Damage to her goes through `hitEnemy`, and to the player through
    `hurtPlayer`.
  - The swallow goes through `grabPlayer`.
  - Her moves and her growths' moves go through `eStep`.
  - Her behaviour is hooks in `EBEH`.
  - The new targeting skips falling, hidden and aloft enemies and respects
    `safe` and the dummy.
- **Run state.** New per-run state (the trip, her stage) is cleared in
  `resetRun()`. Through `respawn`, a death resets the fight, as Sluicejaw's
  does (`crocReset`).
- **Hashes.** The cave's and the sewer's t22 hashes must not change. The
  Grove's may, since the heart's spawns change.
- **The plain game.** With `DEV` and `NET` null this is the single-player
  game. A release build has no dev menu.
- **Phones keep up.** No new full-screen pass and no new canvas layer while
  the trip is off.
- **Notes.** In `grove.md`, `d-enemies.md` and `rendering.md` (the trip),
  with `zones.md` for D opening. Notes go in the same commit as the code.

## Approaches

**The bad trip (owner chose A).**
- **A. Inside the existing shaders.** Chosen. One shared trip amount warps
  colour and darkens in the shaders that already draw the world and the
  figures. Enemy figures are drawn larger, on screen only. The false shapes
  are figures with no body behind them, drawn at the edge of view. There is
  no extra pass, so phones keep up, as the Grove's see-through props did.
  It cannot wobble or warp the whole image.
- **B. A CSS filter on the game canvas.** Turned down: it gives one flat
  tint that cannot single out enemies, and some phones pay for it every
  frame.
- **C. A full-screen effects pass.** Turned down: the most work and the
  most phone cost, and it changes how every world is drawn.

**Her stages (my call).**
- **She uses the existing boss marks.** `hitEnemy` already has general
  boss marks (`def.marks`, `e.phase`, a roar), which the Warden for two
  uses. She uses them too, with `marks: [0.75, 0.5, 0.25]`, so her boss
  bar shows the three notches.
- **Her line is her own.** The roar's line, now hard-coded as "The Warden
  burns hotter", becomes a line of each boss's own.
- **Her health holds at each mark**, as Sluicejaw's does. If the shared
  marks do not yet hold health, a hold is added to them, for bosses that
  ask for it.
- **The others are unchanged.** Sluicejaw keeps its own phases
  (`ownPhases`), with no notches and no change. The Warden's behaviour and
  its co-op tests stay as they are.

**Her servants (owner: A).** Fresh fighters grow out of the floor. The
other choices were the fallen rising overgrown (turned down: the
necromancer's idea on the enemy's side) and no servants (turned down: a
rooted boss with no adds is static).

**Her healing (owner: A).** She swallows the player and heals while she
holds them. The other choices were healing from her growths, both, and
neither.

**What sets off the trip (owner: C).** A background trip deepens with each
stage, and a spore burst that hits spikes it. The other choices were bursts
only (a good player barely sees it) and stages only (it cannot be avoided).

**The fourth attack (owner).** Root ripples in lanes, from all four sides.
The owner turned down spore rain, then chose lanes over full-width walls.

## The boss

**The Pale Mother** (name: my call, open to the owner).
- **Kill line.** `fell`: "THE PALE MOTHER FALLS".
- **Place.** She is rooted in the middle of the heart glade, where the exit
  stood. She never moves from that spot. The heart glade becomes the Grove's boss
  chamber: `world.boss` is set, with the chamber rules the other bosses
  have (`G.inBoss`, the boss bar).
- **The heart's pack.** She starts alone. Her fighters come with stage 2.
- **Look (proposal).** A great pale fungal body, about 4 m tall.
  - A bell cap with a skirt of gills, with glowing veins in the Grove's
    teal that pulse with her attacks.
  - Roots spread into the floor around her.
  - It is built from primitives like every figure.
  - It must read clearly as a boss through the trip.
- **Health (first guess).** 900, before D's table. At D's ×1.25 that is
  1125, against Sluicejaw's 800 in E.
- **Hits and stagger.** She can be hit from every side. She has poise like
  the other bosses, so a light hit does not stagger her.
- **Facing (my call).** She turns slowly to face the player, slower than
  they can circle. Getting behind her for a backstab is possible but brief.
- **Leaving her chamber (my call, as the other bosses do).**
  - **She resets.** A player who steps out of the chamber mid-fight resets
    her to full health and stage 1.
  - **Her growths wither,** with no score.
  - **The trip fades out** over about 2 s and does not follow the player
    into the Grove. It starts again from 0 when they come back.
- **A death.** It resets her through `respawn`, which rebuilds every
  enemy.

### The four stages

Each mark (75%, 50%, 25%) holds her health, as Sluicejaw's do, so burst
damage cannot skip a stage. At each mark:
- she rears back and screams for about a second, with no damage either way;
- the trip steps deeper;
- the new attack is added;
- every attack she already has speeds up.

| Her health | Attacks |
| --- | --- |
| 100–75% | spore burst, root sweep |
| 75–50% | + her growths |
| 50–25% | + the swallow |
| 25–0% | + root lanes |

**More frantic each stage.** These are first guesses.
- **Timing.** Her wind-ups and the gaps between attacks are 15% shorter at
  each stage.
- **Growths.** At most 2 stand at once in stage 2, 3 in stage 3 and 4 in
  stage 4.
- **The swallow.** It comes more often in stage 4 than in stage 3.
- **Root lanes.** They come faster within stage 4, and later as two waves
  (below).

### Her attacks

- **Spore burst (all stages).**
  - She aims a spore burst at the player's spot, telegraphed by her cap
    swelling.
  - A hit hurts and blots, through `blotPlayer`.
  - It spikes the trip (below).
  - A guard or a dodge stops all three, as with the puffer's spray.
  - Stalks give cover.
- **Root sweep (all stages).**
  - Roots lash in a ring close around her, telegraphed by the ground
    cracking.
  - Standing next to her is not safe.
  - A dodge or stepping out stops it.
- **Her growths (from 75%).**
  - She shudders. Fighters push up out of the floor in the chamber, mostly
    puffers and crawlers, sometimes a wailcap.
  - They use their own `EDEF`, on D's table.
  - They rise over about a second, and cannot be hit or hit back while
    rising.
  - They follow the cap per stage.
  - **Score (my call).** Growths follow the rule for everything spawned
    mid-fight, as with the brood mother's rats and Sluicejaw's bloaters:
    they pay no score and add no combo hits, but a hit on one keeps the
    combo meter full. This means an endless supply of them cannot be
    farmed.
  - A growth is not a `safe` enemy. It belongs to her chamber (`inArena`),
    as the fall bloaters do.
  - When she dies, every growth withers (dies with no score), and the
    chamber is clear.
- **The swallow (from 50%).**
  - **The tell.** A thick root creeps across the floor toward the
    player, slow and plainly drawn, about 1.5 s. A dodge across it or
    stepping out of its path escapes.
  - **Caught.** If it reaches the player it seizes them through
    `grabPlayer`, dragging them into her.
  - **Inside her.** While held, the view closes to a dim, veined ring round
    the player's figure, which stays visible.
  - **A real threat (owner).** These are first guesses.
    - **Struggling is slower.** It works at half speed, with each dodge
      press counting 0.175 s instead of `HOLD.mash`'s 0.35 s.
    - **She lets go at 5 s.** `grabPlayer`'s `max` is 5, so a player who
      mashes is out in about 2 to 3 s.
    - **She heals** 3% of her health a second while she holds the player.
    - **She hurts the player** a little through the hold's `dps`. First
      guess: 4 a second.
    - Each swallow is worth up to about 15% of her health, so dodging the
      root matters.
    - She heals only from the moment the player is inside her, not while
      the root drags them in.
  - **The hold's options.** The swallow passes `grabPlayer`'s own `max` and
    `mash`. This is the first D grab to do so.
  - **Rules.** God mode and the existing hold rules apply. She cannot heal
    past the start of her current stage, so a swallow cannot undo a mark.
- **Root lanes (from 25%).**
  - **The tell.** She shudders. Four furrows bulge along the floor about
    12 m out, ahead of the player, behind and to each side as the camera
    sees them, each in line with the player's spot.
  - **The lanes.** Each is about as wide as the player, and races in
    along its line toward that spot.
  - **Escaping.** Stepping out of the cross escapes. A dodge as a lane
    arrives carries the player through.
  - **What a hit does.** It hurts and does not snare (the snare stays the
    crawler's).
  - **Later in the stage.** The lanes come faster. Then they come in two
    waves, the second aimed at where the player moved to.
  - **Walls.** Lanes stop at walls and stalks.

## The bad trip

A trip amount from 0 to 1, with two parts:
- **A base** that steps up at each stage. First guesses: 0.15 in stage 1,
  then 0.35, 0.55 and 0.75.
- **A spike** that a spore burst hitting the player adds (+0.4), fading over
  about 4 s.

The trip is the base plus the spike, capped at 1. It starts at 0 when the
player first enters her chamber.

What it shows:
- **Enemies look bigger, darker and wrong.** At full trip, figures are drawn
  up to about 1.4× and darkened, with eyes glowing brighter. That covers
  her growths and her. Hit sizes, name tags and health bars stay true.
- **Colours warp.** The world and figures shift hue and saturation with the
  trip, slowly drifting.
- **False shapes flicker at the edges.** Dark figures of Grove types appear
  near the edges of view for a moment, then fade. They are never in the
  middle third of the screen, never targets, never on the minimap, and they
  never make a sound.

What it never does:
- change what can be hit or what hits;
- hide the player's own figure (it is drawn true);
- touch the HUD or the touch controls.

**Reduced motion.** The colours shift without drifting, figures are drawn
larger without pulsing, and there are no false shapes.

**When it ends.** It ends when she dies, when the player dies (with
`respawn`), and on leaving (`resetRun`).

## When she dies

- **The fall.** "THE PALE MOTHER FALLS". Her growths wither. The trip fades
  out over about 2 s.
- **The exit.** It opens where she stood (`bossFell`, `openGate`),
  replacing the first branch's heart exit, which goes.
- **The record.** `G.bossDead` is set, so the run is cleared
  (`clearGate("grove")`) and recorded as for the cave and the sewer. Its
  books go on D's shelves in the library.
- **D opens.** The Grove's entry in `GATES` becomes `live: true`. D's
  corridor opens by the existing rule (`rankOpen`: a live gate, and any E
  gate cleared). In co-op it stays shut (`two: false`).
- **Docs.** CLAUDE.md's "Where the project stands" and `status.md` record
  that D is open.

## Dev menu

- **Jump to a boss** lists the Grove (`DEV_BOSSES`). It starts at the rest
  point before the heart.
- **A way to set her stage**, to look at each stage and the trip without
  fighting down to it. This is the builder's choice of control in the dev
  menu.

## Tests

New scripts, run in `smoke` mode:
- **Her place and her stages.**
  - She is in the heart, as the boss, and never moves.
  - The marks hold her health.
  - Each mark adds its attack and shortens the timings.
  - She can be hit from every side.
  - Her death opens the exit, withers the growths and records a cleared
    run.
- **Each attack.**
  - Spore burst: a hit, a guard, a dodge, a stalk.
  - Root sweep.
  - Growths: they rise, they are not hittable while rising, the cap holds,
    and they wither.
  - Swallow: the tell, the dodge, a seize through `grabPlayer`, healing
    capped at the stage's start, breaking free, god mode, a death while
    held.
  - Root lanes: four from four sides, stepping out, a dodge through, two
    waves, walls stopping them.
  - Leaving the chamber: she resets, her growths wither, and the trip
    fades.
- **The trip.**
  - The base steps up at each stage, the spike adds and fades, and the
    cap holds.
  - Figures are drawn larger while hit sizes stay true.
  - False shapes stay out of the middle and are never targets.
  - Reduced motion's form.
  - It is cleared by death, leaving and her death.
- **D opens.**
  - Clearing the Grove saves it.
  - D's corridor opens once an E gate is cleared too.
  - D's arch opens solo and stays shut in co-op.
  - The library shelves the Grove's book.
  - The ledger names the Grove.
- **Screenshots:**
  - each stage at its trip;
  - the swallow from inside;
  - the root lanes' tell;
  - reduced motion;
  - a phone (`DEVICE=iphone-se`) at full trip, with the HUD and controls
    clear.

Existing scripts to rerun:
- t22: only the Grove's hashes move.
- t25: Sluicejaw is unchanged after the shared marks.
- t8 and t9: the hall with D open.
- t34 and t35: records and the library.
- t38 and t40: the Grove. These must be rewritten where they pin the first
  branch's heart: no boss, the heart's pack, the heart exit, no record and
  D sealed.
- t32 and coop-warden: the Warden for two, after the marks change.
- t26 and t26-build.
- t30.

## Left to the builder

- Her figure's details, within the look above.
- Every number marked "first guess".
- How the trip's colour warp and enlarged figures are drawn, within the
  constraint of no new pass.
  - There is no per-figure scale or tint uniform today: tint is set per
    node as it is drawn, and scale lives on a figure's root node.
  - `06` reads a figure's `o.sc` for spark heights, so the trip must not
    scale through it.
- Where false shapes spawn in the world so they land at the edges of view.
- How the shared marks are factored, provided Sluicejaw is unchanged.
- The dev menu's stage control.
