# Glowcap Grove: the first D gate

Project 2 of `2026-11-29-gate-rooms-design.md`. That design's roster gives
the Grove one line ("a glowing mushroom forest underground; spore puffers,
root crawlers; a mother fungus; spore clouds that blind") and says every
idea in it is for the gate's own project to settle with the owner. This
document is that settling.

## Intent

Moving the sewer to E left D empty, so a player's progress stops at E. The
Grove is the first D gate, and the first time a rank means anything.

**The theme is an attack on the player's sight (owner).** Everything in the
Grove takes away some of what the player can see:
- spores that blot the screen;
- enemies that pass for scenery;
- an alarm mushroom that must be spotted first;
- a twisty layout full of things that rise from the floor and hang from
  the ceiling.

It obscures. It does not blind outright: the player can always see their
own character and use every control.

**D is harder than E (owner).** The Grove sets how much harder, for every
later D gate, and the pattern for C and up.

## How it is built: two branches (owner's choice, B)

1. **This branch, `feat/glowcap-grove`.** It builds:
   - the place and its level builder;
   - the ink blots;
   - the spore puffer, the root crawler, the wailcap and the lurkcap;
   - the overgrown cave types;
   - the per-rank difficulty table.

   The Grove is reached from the dev menu's "Enter a gate" only. Its
   `GATES` entry stays `live: false`, so D's corridor stays sealed, a
   release build cannot reach it, and nothing counts as a clear.
2. **The next branch.** It builds the mother fungus and her bad trip (below).
   The Grove's entry becomes `live: true`, which opens D's corridor
   (`rankOpen`), and runs are cleared and recorded as for any gate.

The owner plays the Grove from the dev menu after this branch and judges the
blots, the snare and the layout before the boss is built.

The approaches considered for the staging:
- **A.** One branch for the whole gate. It was turned down: it is a long
  wait before anything can be played.
- **B.** Chosen.
- **C.** Three or more branches, as the sewer took. It was turned down as
  slower overall.

## Goals

- A D gate that looks, sounds and plays unlike the cave and the sewer, built
  around obscured sight.
- Every new enemy is designed so the others make it worse (below,
  **How the pieces work together**).
- A per-rank difficulty table that any gate of a rank inherits.
- A layout the owner can walk and judge from the dev menu.

## Non-goals (this branch)

- The mother fungus, the bad trip, D opening, clears and records of the Grove.
- Co-op. The Grove is solo, like the sewer (`two: false`). `COOP.GATES`
  is unchanged.
- Twists. The roster lists sealed and waves for the Grove; they come with
  project 3.
- Rewards per rank. Score already pays more for tougher enemies, since a hit
  pays the health it takes; nothing else is added.
- A third fighter of the Grove's own (the "capling"). It is kept for later,
  if the Grove feels samey once played.

## Anti-goals: what would make it fail even if it works

- **Losing the player's own character.** This could come from:
  - a prop between the camera and the player;
  - a blot over the middle of the screen in every fight;
  - the camera fighting the root curtains.

  Obscured is the aim; unfair is the failure.
- **Blots over the controls.** On a phone the buttons, the stick, health,
  stamina, the score and the pause button stay visible and usable through
  any blot (owner: "the controls can still be touched and used").
- **Copied names.** The ideas from the D&D fungus article are adapted, and
  none of its names are used: myconid, shrieker, gas spore, violet fungus
  and necrohulk stay out of the game. The series rule holds as before.
- **A sponge.** D harder by health alone, so fights only get longer.
- **The dropped class.** The shadow necromancer stays out. The mother
  fungus's servants are a question for the next branch, asked then.

## Constraints

These come from CLAUDE.md and the notes:
- **The host copy.** Every file matching `^0[1-6]` is also part of the
  co-op host copy, so the level builder and the enemy behaviour have no
  DOM. The blots are drawn in a file from `07` on.
- **The world's shape.** Every world generator returns the same shape.
  Seeded generators draw in a fixed order, and t22 holds their hashes. The
  cave's and the sewer's hashes must not change; t22 gains the Grove's.
- **Enemy rules:**
  - damage goes through `hitEnemy` and `hurtPlayer`, and holds through
    `grabPlayer`;
  - every enemy move goes through `eStep`;
  - behaviour one type has is a hook in `EBEH`, not a branch in
    `enemyUpdate`;
  - a way of targeting skips falling, hidden or aloft enemies and respects
    `safe` and the dummy.
- **Run state.** New per-run state is cleared in `resetRun()`, and in
  `respawn` if it must not outlive a death (the blots must not).
- **Input.** Game code reads input only through `held` and `hit`.
- **Single player.** With `DEV` and `NET` both `null` the game is the plain
  single-player game.
- **No assets.** Everything is generated in code, with no images or models.
- **Notes.** A new notes file, `docs/notes/grove.md`, gets its own row in
  CLAUDE.md's table. Notes go in the same commit as the code they describe.

## Approaches considered for the level (owner chose A)

- **A. Its own generator, as the sewer has.** Chosen. A `genGrove` in new
  files: the layout in one, the dressing in another, and the view in a
  third if it needs one. It shares the cave's builders (`planGraph`,
  `linkGraph`, `marchWalls`, `fieldFns`, `cutPieces`). The cave and the
  sewer stay untouched, and the Grove is free to twist.
- **B. A Grove option on `genWorld`.** Less code, but the cave's seed order
  and hashes would have to be fenced off at every step, and the two stay
  tangled.
- **C. A new kind of layout.** Dropped: glades and tunnels already fit.

## The place

- **Glades and root tunnels**, bigger than an E gate: a 5 by 5 plan (25
  glades against the cave's 16), sized by the rank table (below), with rest
  points (shrines) spaced as the cave's are, so a longer run has more of
  them. It is drawn in pieces (`cutPieces`), as the big cave for two is.
- **Twistier than the cave (owner).** Tunnels bend more, and glades have
  alcoves and side pockets. There are more corners to hide behind, both for
  enemies waiting round a bend and for a player slipping up on a pack: the
  game's ambush bonus already rewards that.
- **From the floor (owner):** giant stalks and tall caps.
  - Stalks are solid, like the sewer's pillars. They are in the walkable
    field, so they block movement, sight and shots, and give cover.
  - Tall caps are scenery only.
- **From the ceiling (owner):** curtains of roots and hanging fungus.
  Scenery only, as the curtains are walked through. Together these break up
  the view across a glade, so a player sees glimpses of enemies, not the
  whole room.
- **See-through near the camera (my call).** A prop between the camera and
  the player fades to see-through, so the player never loses their own
  character. It still hides what lies beyond it. How it fades is left to the
  builder; that it does is not.
- **Light.** It comes mostly from the mushrooms. The caps glow blue-green
  through the vertex glow byte the crystals use, not many lamps, so phones
  keep up. The rest is dark, under its own `ENV_GROVE` (fog, ambient) in
  `GATE_ENV`. The player reads a room by its glow, which is why a cloud
  matters.
- **Sound.** Wet and muffled: drips, a slow creak of stalks, the puff of a
  pod. It is generated in `04_audio.js` as the rest is.
- **The end of a run (this branch only).** The heart glade, at the end of
  `path`, is where the mother fungus will live. It holds the exit, which
  opens once the heart glade's pack is dead. It is not a clear: no
  `clearGate`, no record. The next branch replaces this with the boss.
  - *My call:* only enemies that can be hit count toward that pack. A
    crawler under the floor and a lurkcap not yet revealed do not, so a
    player is never stuck hunting an enemy they cannot find.
  - *My call:* the exit shows the solo win screen (`G.state = "win"`), with
    no record. In this branch only the dev menu reaches it.

## The ink blots (owner)

- **The idea is from Mario Kart's ink (owner).** Dark blots splat across
  the game view, drift and fade over a few seconds.
- **Drawn over the world and under the HUD.** They never cover the
  controls, health, stamina, the score, the boss bar or the pause button,
  on any device. They are per page and per player.
- **The causes:** a puffer's spray landing on the player, and standing in a
  spore cloud.
- **A cap on cover (my call).** Blots cover at most a share of the screen
  at once (a first guess of 35 percent), and the centre is hit less than the
  edges, so the player is pressured but still able to play. A new blot when
  at the cap refreshes the oldest instead.
- **Clearing.** A death clears them (`respawn`), and so do leaving the gate
  and `resetRun()`.
- **Reduced motion.** Under reduced motion they do not drift, and they fade
  without animating.
- **The numbers** (count, size, life, cap) are guesses, to be tuned after
  the owner plays.

## The enemies

All are new `EDEF` types with hooks in `EBEH`. Names are working titles.

- **Spore puffer** (owner: C). Slow and bulbous.
  - **Its attack:** a visible swell, then a cone of spores ahead of it. A
    hit does small damage and blots.
  - **Its death:** it leaves a smaller spore cloud in `G.clouds`, the
    sewer bloater's cloud system, as a cloud kind that blots as well as, or
    instead of, ticking damage.
  - **Dealing with it:** dodge or guard the spray, then step out of its
    death cloud or knock it away first.
- **Root crawler** (owner: B, a snare).
  - **Under the floor:** it is `hidden`, and a ripple in the moss shows
    where it is.
  - **The snare:** it surfaces under the player and roots their legs. The
    player cannot move, dodge or sprint, but can turn, attack and guard.
  - **Breaking free:** a hit on the crawler cuts the player free, as does a
    time limit (a first guess of 2 s).
  - **Between snares:** it sinks again.
  - **It is a snare, not a hold:** the player can fight while snared. How
    it fits the player states in `player.md` is for the builder, within
    that file's rules.
  - *My call:* "cannot move" rather than "walks slowly", since a snare
    roots.
- **Wailcap** (owner, after the D&D shrieker). A mushroom that never
  attacks and never moves.
  - **The scream:** if it sees the player it starts screaming after a short
    wind-up (a first guess of 1 s). Killing it during the wind-up stops it.
    Once screaming, it wakes every enemy in its glade, which hunt the player.
  - **Its look:** it glows differently from the scenery caps, so a careful
    player can spot it.
- **Lurkcap** (owner, after the violet fungus).
  - **Hidden:** it looks like one of the glowing caps and stands among the
    real ones. It is `hidden` until the player comes close.
  - **The attack:** it lashes out twice, then stays revealed and fights
    rooted in place. It barely moves.
  - **Before it is revealed:** targeting and lock-on skip it, as for any
    hidden enemy.
- **Overgrown husks, brutes and spitters** (owner, after the elephant
  fungus).
  - **The base:** the cave's three types with fungus growing on them: a new
    colour and caps on their backs. They fight exactly as in the cave.
  - **Clinging on:** the first killing blow leaves one standing on a
    sliver of health (`hpFloor`). It sags and glows while it clings (my
    call), so the player knows one more hit finishes it.
  - **Once only:** any later damage kills it.
  - **The dummy:** it never has this.

### How the pieces work together

- **A crawler and a puffer.** A crawler roots the player beside a puffer:
  cut free, or fight half-blind?
- **A wailcap.** Missing one wakes a glade, whose puffers blot the player
  while its overgrown fighters close in.
- **A lurkcap.** Every glowing cap is suspect.

Packs mix the overgrown types with the Grove's specials. Which rooms hold
what is left to the builder, with every glade holding at least one special
and the heart glade the hardest pack.

## D is harder: the per-rank table (owner: C)

- **The table.** One table, `RANK_SCALE`, keyed by rank. E is identity, so
  the cave and the sewer play as now and their hashes do not move.
- **D, a first guess:**
  - health ×1.25;
  - damage ×1.2;
  - wind-ups ×0.9, so quicker;
  - one more enemy allowed to attack at once (`takeToken`'s 2 becomes 3);
  - packs about a fifth bigger;
  - a bigger dungeon: a 5 by 5 plan instead of E's 4 by 4.

  All of these are guesses, tuned after play.
- **Bigger as well as harder (owner).** A rank up must feel worth the
  step, and harder enemies alone may not be enough to feel. So the table
  also sets a dungeon's size, and each rank's gates are bigger than the rank
  below's. A gate's generator reads its plan size from the table, as it
  reads pack size.
- **Health, damage and wind-ups** come through the run's enemy table:
  `G.edef`, which co-op already uses for two.
- **The attack limit** comes from the run's rank.
- **Pack size** is handed to the gate's generator.
- **Co-op.** Co-op only opens E, so the rank table and co-op's table for
  two never stack yet. The builder makes them compose (rank first, then two)
  so a later D gate for two works.
- **Scope.** The rank table applies to every gate of the rank, not to the
  Grove alone.

## The next branch: the mother fungus (outline only)

- **Rooted in the heart glade.** The fight is about her growths and
  clouds, not chasing her.
- **Her power is the bad trip (owner's idea).** Her spores make the world
  lie:
  - enemies look bigger, darker and wrong;
  - colours warp;
  - false shapes flicker at the edges.

  Only what is seen changes: hitboxes stay true. It needs a toned-down form
  under reduced motion.
- **Ideas from the article, to ask the owner then:**
  - pulling the player into her body and healing from it (after the
    necrohulk);
  - turning the fallen into servants (after the sovereign). This is close
    to the dropped necromancer, so ask first.
- **D opens.** Then the Grove's entry becomes live, D's corridor opens, and
  runs are cleared and recorded.

## Dev menu

- "Enter a gate" already lists the Grove.
- **Building it.** `GATE_GEN.grove = genGrove` and `GATE_ENV.grove =
  ENV_GROVE`, so entering it builds the Grove.
- **Coming back.** A return from it lands at the hall's spawn while D is
  sealed (project 1's fix).
- **No other dev switches in this branch.** A blot switch, for example, is
  not needed: the dev menu's god mode and a test hook cover play.

## Tests

- **t22.** Hashes of Groves 1, 7 and 99. The cave's and the sewer's hashes
  stay unchanged.
- **A new world test.** It checks:
  - every glade can be reached;
  - a path from the start to the heart glade;
  - stalks are solid and curtains are not;
  - rest points;
  - the spawn checks;
  - the build time and triangle count against the sewer's and the big
    cave's, and the pieces drawn per view;
  - the plan size from the rank table (5 by 5 for D).
- **A new enemy test, through the simulation (`DF.sim`)**, for each type:
  - the puffer's swell, spray, blot and death cloud;
  - the crawler's ripple, snare (no move, dodge or sprint; attack and guard
    work), cutting free and the time limit;
  - the wailcap's wind-up, being killed in it, and waking its glade only;
  - the lurkcap hidden from targeting until revealed, then two strikes;
  - the overgrown cling, once only, never on the dummy;
  - the rank table: D's numbers applied, E's unchanged, the token limit 3 in
    D.
- **Blots.** It checks:
  - the cap;
  - nothing over the HUD or touch controls, on the iPhone SE and one big
    phone;
  - cleared on death and on leaving;
  - reduced motion.
- **The see-through rule.** A prop between the camera and the player is
  faded.
- **Screenshots** of a glade, a tunnel, the heart glade, a blotted screen on
  desktop and on a phone, and each new enemy. Screenshots are the only check
  on looks.

## Left to the builder

- The Grove's numbers: plan spacing, bend counts, prop densities, the glow
  colours, the fog. They are tuned from screenshots.
- How props fade near the camera, and how blots are drawn (a canvas or the
  renderer).
- The enemies' bodies, built from primitives in `05b_dbodies.js` or a new
  file, as the sewer's are.
- How the snare fits the player states, within `player.md`'s rules.
- Pack composition per glade, within the rules above.
- Names in code (type ids, files), declared once across `frontend/src/`.
