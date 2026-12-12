# Glowcap Grove (a D gate, `grove`)

The first D gate: glades joined by twisting root tunnels, with giant stalks.
The design is `docs/superpowers/specs/2026-11-29-glowcap-grove-design.md`,
and its boss's `docs/superpowers/specs/2026-11-30-pale-mother-design.md`;
the shared builders, the field and the shape every generator returns are in
`world.md`. Its `GATES` entry is `live: true` (not `two`), so D's corridor opens once an
E gate is cleared (`zones.md`, **D opens**) and it can be cleared and recorded.

## Layout (`genGrove` in `03f_grove.js`, numbers in `GROVE`)

- **Plan.** `planGraph` and `linkGraph`, as the cave, on a square grid whose
  side is the rank's `rankScale(rank).plan` (D: 5 by 5, so 25 glades), read
  at call time from `gateDef("grove").rank`, so `DF.genGrove(seed)` works on
  its own. Glades are circles, `GROVE.rMin` to `rMin + rVar` across (10 to
  14 m radius), `SP` 50 m apart with `jit` 16; the start's radius is
  `startR`, the heart's `heartR` (15).
- **Kinds.** Every node has `kind`: `"start"` (node 0), `"heart"` (the plan's
  last node, the end of `path`), `"rest"` (`path[3]`, `path[6]` ... while the
  index is below `path.length - 1`) or `"glade"`. No node is `"room"` or
  `"boss"`. `world.boss` is the heart's node (its kind stays `"heart"`, so
  the minimap does not draw it red): the heart glade is the Pale Mother's
  chamber, with `G.inBoss` (in within its `r`, 15, out past `r` and
  `PURSUIT.bossPad`), the boss bar and her reset on leaving
  (`d-enemies.md`, **The Pale Mother**). `world.heart` is
  `{ node, x, z, r }` of the heart glade, as before.
- **Root tunnels** (`groveLine`). Each edge's `pts` runs from one glade's
  centre to the other's, about 2.5 m apart, each point `{ x, z, r }` with `r`
  swelling by `tunVar` round `tunR` (3.1). Straight out to a mouth 1 m past
  the rim, turned 0.35 to 0.75 rad off the line between the glades; a
  Catmull-Rom curve through 2 to 4 bends, each swung 6 to 9 m to alternate
  sides of the line between the mouths (at most `swayCap` of the gap
  between bends); then straight in. Over seeds 1, 7 and 99 the mean of a
  tunnel's length over the distance between its glades is 1.45 against the
  cave's 1.29.
- **Alcoves.** Every glade but the start and the heart has 1 to 3 pockets
  off its rim, `n.alcoves: [{ x, z, r }]`: discs of radius 3 to 4.5 whose
  centre stands `alcoveOut` (0.75) of a radius past the rim, leaving a neck
  about 4 m wide. One keeps 3 m from every other glade, 1.5 m from every
  other alcove and 2 m of rock from every tunnel point outside its own
  glade, so it never breaks into another way through. A glade with none
  after 48 tries (four or five tunnels, about 1 glade in 90) tries 48 more
  of radius 3 that may open onto the first 4 m of a tunnel past its rim
  (one of its own mouths). Over seeds 1 to 150 every such glade has one.
  The start and the heart have `alcoves: []`.
- **The field.** Glades, tunnels and alcoves go into `F` with `max`, then
  noise (two `vnoise` octaves, about ±0.8), then the stalks with `min`.
  `world.F` is returned for tests; game code does not read it.
- **Stalks.** Solid columns, `world.stalks: [{ x, z, r }]`, radius 1.1 to
  1.7, each centred on a grid point and written into `F` as a hole (`F` the
  least of what is there and the distance to the circle less `r`, over a
  box wide enough that the field has no step), as the sewer's piers are. So
  they block movement, sight, routes, shots and the camera with no reader
  knowing of them, and `marchWalls` draws their footprint. Every glade
  tries 2 to 4. Each keeps `walk` (2.2 m) to the wall and to other stalks,
  is out of each lane into its glade (the outer `lane`, 35%, of the line
  from the middle to a mouth, clear by the tunnel's radius, and to an
  alcove, clear by the alcove's), 3 m from every shrine, from where the
  player lands and from the heart's middle, where she stands. Spawns
  are placed after them and keep 1.5 m off. About 2.4 to 3.2 a glade.
- **Rest points.** `shrines[0]` is the lit start, 3.5 m from the centre of
  node 0, where the player lands; then one in each rest glade in path order,
  2 m from its centre. Rest glades hold no enemies.
- **Spawns: the Grove's packs.** The Grove's own types only
  (`d-enemies.md`): the overgrown husk, brute and spitter and the four
  specials, the spore puffer, the root crawler, the wailcap and the
  lurkcap. A fight glade is one of kind `"glade"` or the heart.
  - **Size.** Each glade of kind `"glade"` takes one of the cave's packs
    (`CAVE_PACKS` in `03_world.js`), picked by its depth as a share of the
    deepest glade's plus 0 or 1, its size the pack's length times the
    rank's `pack` (D 1.2) rounded up (so 2, 3 and 4 become 3, 4 and 5; a
    plain rounding left the Grove's mean per glade under 1.2 times the
    cave's). Over Groves 1, 7 and 99 a fight glade holds 3.79 on average,
    the cave's rooms 3.0 over caves 1, 7 and 99.
  - **Specials.** At the front of a pack: a wailcap in every third glade of
    kind `"glade"` in node order (the first, the fourth ...), and one of the
    puffer, the crawler and the lurkcap (an even draw) in every other glade
    and in a wailcap's glade of four or more. So every fight glade holds a
    special and more than a third a wailcap.
  - **The rest** are the overgrown types of the cave pack's members, in
    order and repeated (`husk` to `ohusk` and so on), as many as are left.
  - **The heart** holds the Pale Mother alone: `{ type: "mother", x, z,
    yaw, node, kind: "boss" }` at its node's middle, facing the previous
    node of `path` (the way in, as the cave's Warden faces), pushed last
    after the tunnel posts as the Warden is. Her fighters come with stage 2
    (a later stage of the build). Before her, the heart took the hardest
    pack and `heartUpdate` opened the exit when it was dead.
  - **Tunnel posts.** Each tunnel, with an even chance, takes a post at its
    middle point (`node` -1): a crawler or an overgrown husk, evenly. About
    16 a Grove, half of them crawlers. A post is in no glade, so neither the
    heart's exit nor a wailcap's scream counts it.
  - **Placing.** A member stands where `fieldAt` is at least 1.2 after
    `resolve`, 1.5 m clear of every stalk and 2 m of every shrine, or is
    left out after 30 tries (glade members at a random spot of the glade's
    middle 0.2 to 0.65 of its radius, a post at its point only). Specials
    are placed first. Spawns carry `{ type, x, z, yaw, node }` (hers
    `kind` too).
- **The draw streams.** Everything above draws from `Rn = rng(seed)`, in the
  order plan, tunnels, alcoves, stalks, spawns. The mesh draws nothing.
  The dressing (`dressGrove`, below) draws from its own stream,
  `rng((seed * 7919 + 17) >>> 0)` as the sewer's `Rd`, so it never moves the
  layout or the spawns (it reads the spawns, to put caps by lurkcaps).
- **The mesh**: floor and ceiling sheets over the
  field as the cave's, walls from `marchWalls` in rows leaning in to meet
  the ceiling, the stalks' walls pale (`GROVE_STALK`), the rest in moss and
  soil, and the cave's shrine plinth at each rest point. The ceiling is
  `ceil.base + ceil.rise * sqrt(field + 0.5)`, at most `ceil.top`, so it
  rises to 9 to 10 m over a glade's middle and dips to meet each stalk,
  which then reads as a column flaring into the roof. All of it is plain
  (material 0); the props, written after it, are `MAT.PROP`.
- **Pieces.** It is drawn in pieces, as the big cave (`world.md`):
  `cutPieces` with each glade's circle, `e.pts` as a tunnel's line,
  `GROVE.piece` (`runs` 6, `reach` 6, `pad` 3, `sample` 3, `edge` 2), a
  sight line that counts walls `slack` (0.5 m) thinner than `world.los`,
  and `sees: !COOP_HEADLESS_HERE`. `world.cut` is `groveCut()`,
  `GROVE.piece.fog` over the fog of `GATE_ENV.grove` (`ENV_GROVE`, 59.6 m).
  The props are cut with the rest. Whole, a Grove is about 255,000
  triangles with its props (seeds 2, 5 and 9; 173,000 before them, of which
  the props are about 83,000, most of them the thousand small caps); the
  busiest frame along the way to the heart on seeds 2, 5 and 9 drew about
  30,200 (24,800 before the props; cave 99 whole is 81,835).
- **Build time.** About 450 to 550 ms (`genGrove(11)` in headless Chromium),
  most of it the sight lines.

## The look (`dressGrove` in `03g_grovedress.js`, numbers in `GROVE_DRESS`)

The theme is an attack on sight: glades are read by the glow of their caps,
the gaps between are dark but not black, and props break up the view across
a glade so a player sees glimpses, not the whole room.

- **Props** (`world.props`, `[{ kind, x, z, r, h }]`). Mesh only: none is in
  `F`, so they block nothing (movement, sight, routes, shots, the camera) and
  are walked through. Every triangle of one is written with `MAT.PROP`, so
  the see-through rule thins it out between the camera and the player
  (`rendering.md`). `r` is a cap's head radius, a curtain's or a hanging
  fungus's spread; `h` is the height of the free end: a cap's or a tall
  cap's top, a curtain's or a hanging fungus's lowest point. Kinds:
  - `"cap"`: a small glowing cap, head 0.22 to 0.55 m, 0.35 to 1.1 m high:
    a stem and a dome in a `GROVE_GLOW` colour, its gills glowing most. In
    clusters of 3 to 6 within 1.2 m: 4 to 7 by each glade's walls (where the
    field is 0.5 to 2.5), one in every alcove, 0 to 3 at each stalk's foot,
    one in half the tunnels, and 3 or 4 round every `"lurkcap"` spawn
    (Ruling P1 of the plan: lurkcaps stand among caps), 0.9 to 1.7 m off
    it, each on open floor and 0.1 m clear of the stalks as any cap, a spot
    that is not being tried again up to four times a cap. So every lurkcap
    has a cap within 2 m (t38). About 1,000 a Grove.
  - `"tall"`: a tall cap, 2.5 to 4 m (and at least 1 m under the roof), its
    head 0.9 to 1.6 m across with its stem nearly under it. 3 to 5 a glade,
    5 to 7 in the heart, where the field is at least 1.2.
  - `"curtain"`: a ring of root strips from the roof (0.4 m into it) down to
    a ragged edge, the lowest strip's bottom 0.6 to 1 m over the floor (`h`)
    and the rest up to 0.35 m higher, their tips pale. The strips overlap,
    so from any side a curtain hides what is behind it. 0.8 to 1.3 m across,
    2 to 4 a glade, 3 to 4 in the heart, and one in about a third of the
    tunnels, where the field is at least its radius and 0.4 more.
  - `"hang"`: hanging fungus, 3 to 6 thin tendrils from the roof, each with
    a glowing bulb at its end, none lower than 2.6 m. 2 to 4 a glade, one in
    about a third of the tunnels.

  Tall caps and curtains keep 0.4 m from stalks and 0.5 m from each other,
  2.5 m from shrines and from where the player lands, and 3 m from the
  heart's middle, where she stands. No curtain rings a wailcap: each
  wailcap's spawn is 0.5 m or more beyond every curtain's radius
  (`WAIL_CLEAR`; before, 5 of 97 over Groves 1 to 12 stood inside one). The start and the rest glades take
  half the tall caps and curtains (at least one each). Every prop stands
  where `fieldAt` is above 0.
- **Glow.** `GROVE_GLOW` is the caps' palette: four blue-green linear
  colours, each with the glow (0.6 to 1) its vertices carry in the alpha
  byte, as the cave's crystals. A dome's top carries 0.7 of it, the gills all
  of it, a stem a quarter. Task 6's lurkcap is drawn in these colours while
  it hides.
- **Light.** `ENV_GROVE` (`06_game.js`, in `GATE_ENV`) is the Grove's air,
  a first guess: ambient `[0.05, 0.08, 0.09]`, fog `[0.01, 0.03, 0.035]`,
  `fogD` 0.036 (the cave's ambient is about twice as bright and its fog
  0.03). Each glade has one light (`world.lights`), the heart two, under its
  biggest tall caps' heads in their colour, `i` 1.15 and `r` 13, breathing
  as a crystal's; `buildLights` takes the nearest as for any world. Each
  cluster of caps by a wall or in an alcove has a halo 0.5 m up (`s` 1.1) in
  one of its caps' colours (`world.halos`), drawn as the cave's crystals'.
  Looked at (`grove_glade`, `grove_heart`, `grove_tunnel`, and
  `iphone-se-grove_glade`): the caps and the far halos read in the dark,
  the floor round the player is lit by the lamp, the tunnels fall away to
  dark green-grey, not black. The stalks are pale and the lamp washes them
  when close; nothing was tuned past the first guesses.

## Sound

- Every world has `sounds`: `null`, or `"grove"` for the Grove.
  `groveSoundsUpdate(dt)` (`06_game.js`, from `update` beside
  `dripsUpdate`) plays, while `G.world.sounds === "grove"`, `SFX.creak()`
  (a stalk: a run of low sawtooth rasps falling in pitch over a narrow
  noise), `SFX.drip()` (the sewer's drip, dry, as the Grove has no echo) and
  `SFX.puff()` (a pod: a soft low-passed burst of noise and a low thump),
  each at random times, `GROVE.sound` of them a second on average (creak
  0.1, drip 0.6, puff 0.08). Each step draws afresh, so there is no state to
  clear. All three are quiet; none has been heard by a person yet.

## The exit (`bossFell`, `openGate` in `06_game.js`)

- The exit is the boss's, as in the cave and the sewer: the Pale Mother's
  death (`kill`, then `bossFell`) clears the gate (`clearGate("grove")`,
  unless a dev run or god mode), sets `G.bossDead`, opens the gate where she
  stood (`openGate()`, at `G.world.boss`, the heart's middle) and says
  "THE PALE MOTHER FALLS". Stepping into it is the solo exit
  (`playerUpdate`): `runEnd()` records the cleared run (gate `"grove"`, rank
  `"D"`), then `G.state = "win"`.
- The first branch's `heartUpdate` (the exit opening once the heart's pack
  was dead, never a clear) is gone.
- A death after the exit opened leaves it open (`respawn` does not touch
  `G.gate`), and `spawnEnemies` leaves her out once `G.bossDead`.

## Blots (`06f_blots.js` the rules, `08g_blots.js` the drawing, numbers in `BLOT`)

Spores blot the screen as ink does in Mario Kart: dark splats over the game
view, never over the HUD or the touch controls. Only `blotPlayer(n)` makes
one: the spore puffer's spray calls it with 2 on a hit, and a spore cloud
with 1 each tick the player is inside (`d-enemies.md`).

- **State.** `G.blots: [{ x, y, y1, r, t, seed }]`. `x` and `y` are shares of
  the screen's width and height (0 to 1), `y1` the lowest `y` it drifts to
  (where it was put plus `drift * life`), `r` a share of its shorter side,
  `t` the age in seconds. So a resize or a turn of a phone keeps each blot where
  it was on the screen, and only the canvas changes size. `G.view` (`{ w, h }`,
  set by `drawBlots` each frame, 16 by 9 until then) is the screen's shape
  for the rules; `G.rm` is `RM` (`09_main.js` sets both, `DF.setRM` too),
  which `06f` cannot read: it is in the host copy, with no DOM and no `RM`.
- **`BLOT`** (all guesses): `cap` 0.35, `clear` 0.2, `rMin` 0.09, `rMax`
  0.16, `life` 4 s, `fade` 1.5 s (the last of the life), `drift` 0.02 (of
  the screen's height a second, downward).
- **The cap.** `blotCover()` is the sum of `PI * r * r` in shorter-side
  squares. The screen is never smaller than that square, so it is never less
  than the share truly covered and holding it at `cap` holds the cap (a
  drawn splat fills about 0.5 to 0.6 of its disc, so it reads as 0.12 or
  less of the screen at the cap, and fading blots count in full). A blot
  that would take it over refreshes the oldest (`t = 0`, same place).
  `blotPlayer` returns how many it added or refreshed.
- **Placement.** A centre that stays at least `clear` shorter sides from
  the screen's middle over its whole life (Ruling R7): `blotNear(x, y)` is
  the nearest the centre comes as it drifts straight down from `y` to
  `y + drift * life` (an end, or level with the middle if it passes it),
  and `blotPlace` keeps only a place where that is `clear` or more. It is
  taken by a trial that keeps a place more often the further out it is, so
  the edges are hit more than the middle. It uses `Math.random`. A refreshed
  blot lives a second life where it is, but drifts no lower than its `y1`,
  so it never nears the middle either. The share is of the screen's shape
  when it was put: a turn of a phone after that can bring a blot nearer.
- **When it does nothing.** `blotPlayer` returns 0 in god mode and unless
  `G.state === "play"`.
- **Life.** `blotsUpdate(dt)`, from `update` beside `cloudsUpdate`, ages
  them, drifts `y` down to `y1` unless `G.rm`, and drops them at `life`. `update`
  runs only in play, so a pause holds them, with no timer of their own.
- **Clearing.** `G.blots = []` in `resetRun()` (a new run, and the hall,
  since `enterHub` calls it) and in `respawn()`.
- **Drawing.** `drawBlots()` runs every frame from `frame()` after
  `HUD.update`, whatever the state, so the blots show under the pause screen.
  `#blots` is a `<canvas class="vig">` between `#vigW` and `#hud` (absolute,
  no z-index, `pointer-events: none`, opacity 1), so it is over the world,
  under every HUD block and `#touch` (z-index 3) and under `#fade` and the
  screens. With no blots it is 0 by 0 and `hidden` (it starts so in the
  page), so the cave, the sewer, the hall, the title and a Grove with none
  pay for no layer. With some it is shown and sized to
  `round(innerWidth * dpr)` by the same for the height, `dpr` being
  `devicePixelRatio` capped at 1.5 as `R.resize` caps the game's, whenever
  that changes, and cleared and redrawn each frame. A splat is drawn from its `seed`: a body
  of 11 to 16 points with spikes and dips, joined by curves, and 3 to 6
  droplets, all inside `r`. The colour is `rgba(6, 12, 8, 0.92 * fade)`,
  dark green-black. Do not use `#fade` for anything like this: it sits
  above the HUD.
- **Tests** (`frontend/tests/t39.mjs`, smoke; also `DEVICE=iphone-se` and
  `DEVICE=iphone-16-pro-max`): the cap holds and the oldest is refreshed
  in place; the middle is spared over 20 fresh fills, at the start, at
  `y1` and over the path between, and three fills run to the end of life;
  a refreshed blot drifts no lower than its `y1`; they are gone after
  `life`; a death, a new run and the hall clear them; a pause, a dead
  state and god mode add none; reduced motion holds them still; a pause
  (the Escape key on real frames) holds them and play after it ages them; the
  layer's place in the DOM and its style; the canvas holds blots, within the
  cap, at the capped ratio, and is 0 by 0 and hidden with none; with none it
  is 0 by 0 and hidden in the cave, the sewer, the hall, the title and the
  Grove; a phone turned and turned back keeps the
  canvas to the window and each blot's `x`, `y` and `r` (phones only). Look
  at `frontend/shots/t39-blots.png` and the two `-t39-blots.png` phone copies: the
  HUD, the stick, the buttons and the pause button sit on top of the blots.
- **Known.** The blots' look and every number are guesses; none has been
  played. The rotate step also puts a phone through the portrait pause.

## The bad trip (`tripUpdate` in `06h_mother.js`, drawn by `07f_trip.js`)

The Pale Mother's spores make the world lie: in her fight, what the player
sees warps more with each stage of hers, and a spore burst that hits spikes
it. What can be hit and what hits stays true. The drawing is in
`rendering.md` ("The bad trip"); her side is in `d-enemies.md`.

- **State.** `G.trip = { base, spike, k }`, each 0 to 1, declared in `G` and
  cleared in `resetRun()` (a new run, the hall, the main menu) and in
  `respawn()` (a death ends it at once).
- **`tripUpdate(dt)`**, from `update` after `lanesUpdate`. While her fight
  is on (`motherOf()` alive and `aware`, and `G.inBoss`), `base` moves
  toward `MOTHER.tripBase[phase]` (`[0, 0.15, 0.35, 0.55, 0.75]`) at
  `1 / tripFade` a second, and `spike` falls by `MOTHER.spike / spikeLife` (0.4 / 4)
  a second. Otherwise (she is dead, reset by leaving her chamber, or
  asleep) both fall to 0 at `1 / tripFade` a second, so the trip is gone
  within `tripFade` (2 s) and starts again from 0 on coming back. `k` is
  `min(1, base + spike)`, and 0 unless `G.state === "play"` (so the dead
  screen draws none). `update` runs only in play and on the dead screen, so
  a pause holds it where it was.
- **The spike.** `tripSpike()` (her burst on a hit) adds `MOTHER.spike`
  (0.4), never past `1 - base`; nothing in god mode.
- **`tripAmount()`** is `G.trip.k`, which `render()` reads.
- **What it shows.** The world and the enemies turn in hue and grow more
  saturated with `k`, the hue drifting slowly; enemies are drawn darker and
  up to 1.4 times larger, pulsing, with brighter eyes, on screen only; false
  shapes of the Grove's types flicker at the sides of the view, never in its
  middle third. The player, a mate, the HUD and the touch controls are drawn
  true. A lurkcap still hidden among its caps is drawn as the caps are (its
  hue turned, never darker or larger), so the trip does not give it away. Under reduced motion the hue holds still, figures are larger without
  pulsing and there are no false shapes.
- **Tests** (`frontend/tests/t42.mjs`, smoke and `DEVICE=iphone-se`): the base by
  stage (0 out of her chamber), a burst's spike of 0.4 gone after 4 s, two
  in stage 4 capped at `k` 1, god mode taking none; `k` at 0 within 2 s of
  leaving and of her death and at once on `respawn`; a puffer drawn at 1.28
  to 1.4 times `o.sc` at `k` 1 with `o.sc` and its root's `s` unchanged
  after, the Fighter's swing reaching it at its true radius and not at 1.3
  times it, its name tag where it was; the player drawn with `uTrip` 0
  while the world and the puffer are not; a hidden lurkcap drawn at the
  world's hue with no dark and at `o.sc`, and once shown darker and larger
  as the puffer; 10 s of real frames at `k` 1 with
  every false shape out of the middle third, none in `G.enemies`, the lock
  never on one and the minimap's pixels the same with and without them;
  reduced motion (none, a still hue, no pulse); and, with `k` 1 and the
  player swallowed, the hall (`enterHub`) and the main menu (`toTitle`)
  drawing with `uTrip` 0 and `#swallow` hidden on the next frame. Look at
  `frontend/shots/t42-stage1` to `t42-stage4` (the warp deepening, her larger and
  darker, the player unchanged), `t42-spike`, `t42-rm` and
  `iphone-se-t42-phone` (`k` 1: the HUD, the controls and the player
  true).
- **Known.** Every number is a first guess, set by screenshots only; nobody
  has played through it.

## Enemies

The Grove's own types are in `d-enemies.md` ("Glowcap Grove's enemies"):
the spore puffer and its spore cloud, which blot through `blotPlayer`, and
the root crawler, whose snare roots the player (`player.md`, **Roots**),
the wailcap, whose scream wakes its glade, the lurkcap, which hides among
the caps, and the overgrown husk, brute and spitter, which cling on to 1
health once. Tests: `frontend/tests/t40.mjs`. The packs are above (**Spawns**).

Its boss, the Pale Mother, rooted in the heart glade, is in `d-enemies.md`
("The Pale Mother"; her design is
`docs/superpowers/specs/2026-11-30-pale-mother-design.md`). Tests:
`frontend/tests/t41.mjs`.

## Tests

- `frontend/tests/t38.mjs` (smoke): `SCRIPT=$PWD/frontend/tests/t38.mjs node frontend/test.mjs smoke`.
  It checks 25 glades all reachable with the heart at the end of `path`
  and `boss` the heart's node; the three new fields on every world; tunnels that twist
  more than the cave's (mean length ratio over seeds 1, 7 and 99 more than
  the cave's plus 0.05, every tunnel at least 4 points); alcoves, stalks
  (solid, blocking sight across their centre, clear of spawns and shrines,
  at least 2 a glade on average), rest points and spawns (open floor, the
  Grove's types, in fight glades or tunnels, none in the start or rest
  glades, the heart holding the Pale Mother alone) over seeds 1, 5, 7
  and 99; the packs over seeds 1, 7 and 99 (a special in every fight glade,
  wailcaps in at least a third, every lurkcap within 2 m of a cap, some
  tunnel posts crawlers, no cave type, and a mean a fight glade at least 1.2
  times the cave's over caves 1, 7 and 99: 3.73 against 3.0); the build
  under 2 s; every point the camera can see in a drawn piece (seeds 2, 5 and
  9); no frame over cave 99's triangles; her death opening the exit where
  she stood, the win screen, `G.bossDead` and one record. Her fight is
  `frontend/tests/t41.mjs` (`d-enemies.md`). The dressing's steps: props over seeds 1, 5, 7 and 99
  (every one on open floor, at least 3 tall caps and 2 curtains in every
  glade and the heart, curtains' bottoms 0.6 to 1 m, tall caps 2.5 to 4 m,
  `MAT.PROP` in the mesh); no wailcap inside a curtain (Groves 1 to 12);
  caps round a lurkcap (`DF.dressGrove` on Grove 5
  with one added to its spawns); the see-through rule behind a curtain and
  from inside a tall cap's head, and only the Grove using the lit program
  with the see-through discard (`rendering.md`); `sounds` on every world;
  and, with `GROVE.sound` raised to 5 a second for 4 s, each sound played in
  the Grove and none in the cave. Look at `frontend/shots/grove_top.png` (the field from above:
  floor green by depth, stalks white, alcove centres cyan, spawns red,
  shrines amber, the heart blue; north is up), `frontend/shots/grove_glade.png` (the
  glade with the most stalks), `frontend/shots/grove_tunnel.png` (along the
  longest tunnel), `frontend/shots/grove_heart.png` (into the heart glade from its
  south edge, empty: she is moved off with every other enemy),
  `frontend/shots/grove_curtain.png` (a curtain between the camera
  and the player, thinned out round the line between them) and
  `frontend/shots/grove_inside.png` (the camera inside a tall cap's head: the head
  round the eye is thinned out over the whole view, a fine haze of its
  colour over a scene that reads through it), and their `iphone-se-`
  copies (`DEVICE=iphone-se`, the whole of t38, which passes there too).
- `frontend/tests/t53.mjs` (`FIGS=rigged`, smoke): the rigged Tanker (`characters.md`,
  "A rigged figure") in Grove 5, whose world draws with the see-through
  program, drawn rigged with every joint matrix finite and no error, and
  under a trip of 0.75 with the frame's trip put back round the skinned
  flush and the body itself drawn true, as the block player is. Seen on
  2026-12-02 (`frontend/shots/rig-grove.png`, `rig-grove-trip.png`): the body is lit
  by the glade's lights as the floor round it is (its front in shade
  against the warm light behind it, its boots lit), not black and not full
  bright; under the trip the walls, floor and caps turn
  in hue and a false shape flickers at the side, while the Tanker, its helm,
  shield and mace keep their colours, as the player must.
- `frontend/tests/t22.mjs` holds `GOLD` hashes of Groves 1, 7 and 99 (mesh, colours,
  materials, spawns, pieces, lights and halos): "Grove layouts keep their
  hashes". Change them only for a change meant to alter the Grove, and say
  so in the commit.

## Known problems

- None of it has been played by hand. Every number in `GROVE` was set by
  tests and screenshots only.
- How hard the packs are, and whether a wailcap in a third of the glades
  is too many, nobody has played.
- Every number of the look (`GROVE_GLOW`, `GROVE_DRESS`, `ENV_GROVE`) and
  of the sounds is a first guess, set by screenshots only.
- An alcove placed by the fallback may open onto one of its own glade's
  tunnel mouths.
