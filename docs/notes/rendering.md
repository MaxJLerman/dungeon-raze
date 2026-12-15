# Rendering

## Renderer (`R` in `02_gl.js`)

- `R.resize` sizes the game's canvas at `devicePixelRatio` capped at 1.5.
  Any other full-screen canvas takes the same cap and keeps no backing store
  while it has nothing to show: the Grove's ink blots (`#blots`, `grove.md`)
  are 0 by 0 and `hidden` with none.
- One lit shader for everything solid. Normals are computed per pixel from
  screen-space derivatives, which gives the faceted look and makes triangle
  winding irrelevant.
- Up to eight point lights per frame, chosen in `buildLights()` in
  `07_render.js`: the player's lamp first, then shrines, gate, flashes, the
  boss (not while it is hidden), then the world's lights nearest a point
  7 m ahead of the player along the camera's yaw (crystals, the sewer's
  lamps, the hall's braziers and portals). **In the hall** (`w.hub`) a light
  is ranked by how far its reach falls short of that point (distance less
  radius), not by distance: the hall's braziers reach 17 m and its wash 22,
  the library's lights 8 to 10 and an open portal's 15, and by distance the
  library's corridor brazier would crowd the hall's own out at the arrival
  point. Ranked so, every one of the hall's own lights (four braziers and
  the wash) is drawn at the arrival point facing the portals, and the
  library's own in the library (t35). A world may give `areaAt(x, z)` and
  its lights an `area`, and then the lights of the player's own area rank
  first; no world does since the rank rooms went.
  Every other world ranks by distance as before, so its pictures do not
  change. `DF.buildLights` runs it for a test, which can wrap
  `DF.R.setLights` to see the list.
- A world's halos (`w.halos`, `{ x, y, z, c, s }`) that are not a lamp's
  are each drawn as a glow of size 1.9 at its point, scaled by `s / 1.5`
  (the cave's crystals and the hall's braziers have `s` 1.5). In the hall a
  halo is a flame too: four sprites rising from 0.1 under its `y`, scaled
  the same way (a brazier's `y` 1.3).
- `uToon` switches characters to three-step lighting. The world uses smooth
  wrapped lighting.
- Effects go through `R.sprite`, `R.ribbon`, `R.ring` and `R.blob`. They are
  batched and drawn after the solid pass: blobs darken the ground, everything
  else is additive. `R.blob(x, z, s, a, yaw, len, y)` takes an optional
  heading, a stretch along it (an ellipse `len` times as long as wide) and
  a height (0.12 by default). What is the player's is drawn at their height
  (`bodyY`) and their shadow on what is below them (`height.md`). An enemy is
  drawn on its level: `e.lv` is added to its root after its pose, and to its
  shadow, wading, stagger glow and ring and the lock's ring (`height.md`,
  "Enemies on their level").
- **The Healer's force field** (`07_render.js`, with the player's buff
  auras). While `p.cls.counter` and the player is in `guard`, or
  `p.shieldFx > 0`, a sphere of radius 1.2 m centred 1 m up in `c.col`:
  a ribbon rim in the camera's plane (`R.cam.rx..uz`, so it is always
  round), five latitude `R.ring`s, seven drifting sprites on the skin and
  one faint sprite across it. Additive only, no new blend path, alphas low
  so the figure reads through it. Brightness is `p.shieldFx` or, while
  guarding, 0.45 faded in over 0.12 s, whichever is more. Looks: `frontend/shots/t36-guard.png`,
  `t36-block.png`, `t36-parry.png`, `t36-hall-field.png`.
- **The Healer's Mend** (`drawMendFx` in `07_render.js`, called from
  `render()` for the player unless dead; `posePlayer`'s `mend` case). While
  reading (state `mend`) the book is held up open before the face and green
  motes rise off its page, a sprite glowing at the page and a ring at the
  feet closing in as the read goes on. While `p.mend` runs: a green ring and
  a soft sprite pool at the feet, pulsing, and seven motes rising round the
  body, all fading over the Mend's last 0.5 s. Additive sprites and rings
  only. Looks: `frontend/shots/t36-mend-read.png`, `t36-mend-heal.png`.
- **The Healer's guardian** (`drawWard` in `07_render.js`, called from
  `render()` after `drawMendFx`). While `G.ward` is out: a tall featureless
  figure of pale light (`wardPale(c.col)`, the class colour washed toward
  white) standing at `G.ward.x, z`, floating `G.ward.y` with a slow bob, 2.3 m
  tall. Its silhouette is three camera-facing `R.ribbon` strips of one width
  profile (a wisp at the foot, a robe, shoulders, a neck), widest and
  faintest outside, plus a soft fill of sprites down the body, a glowing head
  sprite, a chest glow, six motes rising and a faint `R.flat` pool on the
  floor. During a strike `G.ward.x, z` carry the dash (out over its first
  30%, back over the rest, stopping `e.r + 0.35` short of the target); it
  leans toward the target and a streak runs from its chest to the target's
  middle over the first 55% of the dash. It fades in over `HEALER.fadeT`
  after the call and out over the last `fadeT` of its time. Additive only,
  no mesh, so it never reads as a body. Looks: `frontend/shots/t36-ward.png` (at the
  shoulder), `t36-ward-strike.png`, `t36-ward-first.png` (a husk's swing
  stopped).
- **The Healer's Stillness** (`drawVeil` in `07_render.js`, called from
  `render()` after `drawMendFx`). The renderer has no alpha-blended mesh, so
  the fade is a cut with a shimmer over it: `render()` draws the solid
  figure while `p.veilK` is under 0.5 and, past it, only works out the
  figure's matrices with `R.placeNode(root)` (in `02_gl.js`: `drawNode`'s
  walk with nothing drawn, so `R.nodePos` can still be read). `drawVeil`
  draws, at `veilK` strength, three motes drifting along each of the
  outline's lines (`VEIL_LINES`, cached on the figure as `f.veilL`: across
  the head and its crown, the shoulders, both arms, the mace, the robe's
  sides and hem) in the class colour, twinkling, and one faint sprite over
  the body; the weapon tips' glow is not drawn while hidden, and the blob
  shadow falls to 30%. The fade takes `HEALER.fadeT` each way. Additive
  only. Looks: `frontend/shots/t36-fading.png` (veilK 0.33: solid, the HUD mark up),
  `t36-hidden.png`, `t36-hidden-sewer.png` and their `iphone-se-` copies.
- **The partner as a Healer** (co-op, `coopMate` in `07c_coopclient.js`,
  the mates' loop in `render()`). A mate whose class is the Healer is drawn
  as the player is, from what the wire carries: its body solid, or only
  placed (`R.placeNode`) once `m.veilK` reaches 0.5, so the partner always
  sees a hidden healer as the shimmer and never nothing; `drawField(m)`
  while its state is `"guard"` (`p.shieldFx` is never set for a mate, so no
  block or parry flash), `drawMendFx(m)` from `m.mend` or its `"mend"` state
  (the book is at its hand, as `posePlayer` poses it), `drawVeil(m)`, and
  `drawWard(m, m.wardAt, m.wardK)` while `m.wardK > 0`, the guardian at
  `wardHome(m)`, its right shoulder, with a bob and no dash (a mate's
  strike is its host's, not drawn). `drawField(p)` is the player's force
  field taking the player, as `drawWard(p, W, k)` takes the healer, its
  place and how far it has faded in (the page's own passes `G.ward` and the
  fade from `W.t`); the page's own look is unchanged. The mate's blob shadow
  falls with `veilK` as the player's does. `coopMate` moves `veilK`,
  `wardK` and the Mend count-down every frame whether or not a snapshot has
  come (`coop.md`). `frontend/tests/t36.mjs` ("partner: ...") wraps `R.sprite`,
  `R.ring`, `R.drawNode` and `R.placeNode` to log what the real frames draw,
  sets the scripted mate's state through `r.mate.p` (the bot's own player:
  `state`, `guardT`, `veil`, `wardOut`) so the host's proxy and the
  snapshot carry it, and takes `frontend/shots/healer-mate-field.png` (the sphere
  round the mate, the Fighter beside it), `healer-mate-veil.png` (motes
  along an outline and the marker, no body), `healer-mate-ward.png` (a pale
  figure at the mate's right) and `healer-mate-mend.png` (the green pool
  and motes).
- **Aftershock rings** (`G.waves`, the Warden for two's slam, `coop.md`) are
  drawn straight from the list, not from `G.rings`: in the effects pass after
  the rings, `R.ring` from `rr - band / 2` to `rr + band / 2` at height 0.2 in
  `RED`, where `rr` is `waveR(w)` (`06_game.js`, `(t - o.wait) *
  o.speed`), the radius `wavesUpdate` judges, so what is drawn is where it
  hurts. Nothing is
  drawn before `o.wait`. `frontend/tests/t32.mjs` takes `frontend/shots/t32-wave.png`.
- **The Warden for two's seize** (`coop.md`). `atkPose` style `"seize"`:
  the wind-up throws both arms wide (Z out to 1.35 rad, a little forward),
  the act sweeps them in together. `poseEnemy`'s `"hold"` case, only for a
  holder whose `atk.kind` is `"seize"` (D's holders keep their own poses):
  right arm raised, left arm across its chest. A player held by such a
  holder (this player through `p.hold.by`, a mate through `m.heldBy`, set
  by the host's `held` event) is drawn in `posePlayer` with its root moved
  to just in front of the holder's chest (half its depth plus the player's
  depth and 0.15 m) and raised so the two chests meet, facing it; the
  player's own position, its blob shadow and its camera stay on the floor
  in front. `frontend/tests/t32.mjs` takes `frontend/shots/t32-seize-wind.png` and
  `frontend/shots/t32-held.png`.
- **The seal's heaps** (`coop.md`) are `G.chunks` entries that carry their
  own `ends`: `drawChunks` heaps them from one end to the other (3.27 m)
  in place of 0.95 m either side of the centre, so the 24 meet end to end
  with no gap; the crocodile's chunks have no `ends` and are drawn as
  before. Their warning is `drawDust`'s, which reads a chunk's own `warn`,
  `rockR` and `fallR` when it has them and `CROC`'s otherwise: a seal
  capsule carries `WARDEN2.seal`'s `warn` and `rock`, and a ring 0.2 m
  outside the rock (`sealChunk`), so tuning the seal moves its warning and
  tuning the crocodile does not (today both come to 1.4 s, 1.4 m and 1.6 m,
  so the look is unchanged). `frontend/tests/t32.mjs` takes
  `frontend/shots/t32-warn.png` and `frontend/shots/t32-ring.png`.
- **The dark of the Warden for two's last phase** (`coop.md`).
  `darkK(f)` (`06b`) is `1 + (f - 1) * G.dark.v`, which is 1 whenever
  `G.dark.v` is 0, so the hall, the sewer and a solo cave draw as they
  always did. `WARDEN2.dark` has three floors, each applied in `07_render.js`
  by `darkK`: `floor` 0.12 for the cave's crystals (`darkMul()`: the strength
  of every light from `world.lights` in `buildLights`, the alpha of the
  non-lamp halo sprites, and, through `R.env.glow` and uniform `uGlow`, the
  glow a world vertex carries in its alpha byte, `glow=vC.a*uGlow`, before
  the water's own glow is added); `amb` 0.12 for the cave's ambient light
  (`R.env.ambK`, which `R.begin` multiplies into `uAmb`); and `lamp` 0.25
  for the player's own lamp, the first light of `buildLights`. Not dimmed:
  the Warden's light, the exit gate's, shrines and flashes, shots, rings,
  sparks, the aftershock ring, the dust warnings, the HUD, and the fog
  colour (already near black). Figures draw with glow 0, so `uGlow` does not
  touch them, but they are lit by the ambient light and the lamp and so
  darken with them.
  **Why three.** The first build dimmed only the crystals, as the spec said,
  and the sealed frame came out only 2 to 4% darker: the cave's red
  crystals weigh little in luminance, and what lights the cave is the
  player's lamp (1.55, radius 20) and the ambient light, which the gamma
  lifts. Even a crystal floor of 0 left 94%. So the room only reads as dark
  when those two go down too.
  **How the values were found** (screenshots from the door spot, 9 m from
  the Warden, and a mean over the canvas with the Warden out of view). With
  the sealed frame at full light as the baseline, `amb` and `lamp` of 0.4
  and 0.4 gave 67% of it, 0.25 and 0.3 gave 60%, 0.15 and 0.2 gave 51%. The
  chosen 0.12 and 0.25 give 57% of the frame before the seal (the heaps of
  rock add a little light, so that baseline is lower), with the brightest
  tenth of the Warden's wind-up frame at 82% of the lit one. Looked at: the
  Warden's raised arms in the slam wind-up and the wide arms of the seize
  read clearly at 8 to 9 m by its own red glow; the player's figure shows
  against the lamp-lit floor, which is lit a few metres round it; the rubble
  wall can be made out from 3 m. The player's own body is dark teal and
  reads mostly by its rim and the lamp, so do not go much lower on `lamp`.
  The test moves with these numbers: `lamp` 0.3 with `amb` 0.2 measured
  62.5% of the frame before the seal and fails t32's 60% check.
  `frontend/tests/t32.mjs` reads the
  canvas in the same task as the draw (it wraps `R.end` and copies the
  canvas to a 2D one; the drawing buffer is not kept), checks the sealed
  frame is under 60% of the frame before the seal and the Warden's
  wind-up frame's brightest tenth at least 70%, and takes `frontend/shots/t32-dark`
  and `frontend/shots/t32-lit`.
- **The roar pose** (`poseEnemy`'s `"roar"`) fills the roar's own length,
  `def.roarT[phase]` (the Warden for two's phase 4 roar is 2.2 s), and 1.2 s
  for a definition without it.
- **Materials.** The world mesh has one material byte per vertex, a fourth
  attribute (`aMat`, location 3). `MAT` in `03_world.js` names the values:
  0 plain, `MAT.BRICK` 1, `MAT.WATER` 2, `MAT.PROP` 3. `meshSink` takes a `mat` argument on
  `tri` and `triC` and returns `M` beside `P` and `C`. The cave and the hall
  write 0 everywhere (`world.mat` is `null` or all zero), so they draw as they
  always did. The fragment shader draws brick (courses, mortar, per-brick
  shade, dark and missing bricks) and moving water from world position and
  `uTime`, which `R.env.t` sets from the game clock. Missing and dark bricks
  are the shader's, not geometry (the walls stay straight). A mesh with no
  material reads plain. **Each material is tested as a band**, water
  `vMat > 1.5 && vMat < 2.5` and brick `vMat > 0.5 && vMat < 1.5`, so a
  higher byte is never read as either: a new material takes the next byte
  and its own band. Before `MAT.PROP` the tests were `> 1.5` and `> 0.5`,
  and a prop would have drawn as water.
- **See-through props** (`MAT.PROP`, the Grove's scenery, `grove.md`). The
  renderer has no alpha-blended mesh, so a prop between the camera and the
  player is thinned out, not faded: a fragment of material 3 whose
  distance to the segment from `uSeeA` (the camera) to `uSeeB` (the player,
  1.1 m over their feet) is under `uSeeR` (`SEE_R`, 1.1 m), with its projection `t` on the
  segment between 0 and 1 (so not behind the camera or past the player),
  keeps one pixel of each 2 by 2 square of `gl_FragCoord` and discards the
  other three. The player shows through; what lies behind the prop and off
  that line stays hidden. 1.1 m is about how far the player's box reaches
  from the line at the player's end, so every pixel of a prop that falls on
  the player is in the tube, and the tube narrows in screen space toward
  the player. The test comes after the normal is worked out from
  `dFdx`/`dFdy`, which are not defined past a discard. `R.setSee(a, b)`
  (`{ x, y, z }` each) sets the segment and `R.begin` uploads it, so it is
  set before `begin`: `render()` calls it each frame with `R.cam` and the
  player. `R.seeOff = true` turns the rule off (it uploads `uSeeR` 0), for
  tests. The camera itself inside a prop (Review Focus 4 of the Grove's
  plan) is covered too: the prop's faces in front of it are on the line.
  Only world vertices carry a material, so figures and effects never thin
  out. **Two lit programs (the Grove's Ruling R1).** A `discard` in a
  program can cost every draw of it its early depth test or hidden-surface
  removal on tile-based phone GPUs, so the lit shader is compiled twice from
  one source: `litPlain` without the block, and `litSee` with
  `#define SEE`, which the block sits under (`#ifdef SEE`). `R.setWorld`
  picks once per world: `litSee` only when the world's `mat` holds a
  `MAT.PROP` or `MAT.BLOCK` byte (the Grove, a world of blocks), `litPlain`
  otherwise (the cave, the big cave, the sewer, the hall), and every draw of the frame (world and block figures)
  uses the one picked; a skinned figure draws with its own program, built
  without `SEE` ("The skinned program"). The uniforms are the same in both;
  the frame's uniforms upload the segment only when the program has `uSeeR`. `R.seeing` says which is in use,
  for tests. The Grove's own draws still pay the cost; nothing measured it
  on a phone yet. `frontend/tests/t38.mjs` checks the pick ("only a world with props
  draws with the see-through program").
  `frontend/tests/t38.mjs` ("a curtain between the camera and the player lets the
  player show", "the camera inside a prop is still see-through") pins the
  camera (by wrapping `R.setCam`), the lights (`R.setLights`) and the
  segment (`R.setSee`) to those of the frame drawn with the player, reads
  that frame and one with the player 40 m off (t32's `R.end` canvas copy),
  and counts the pixels of the player's projected box that differ by more
  than 24 in a channel: with the rule on 0.32 (behind a curtain) and 0.39
  (from inside a tall cap's head), with it off 0 and 0.007. About 0.43 is
  the most it could be, the share of that box the figure covers, so the
  rule shows about three quarters of the figure. Look at
  `frontend/shots/grove_curtain.png` and `frontend/shots/grove_inside.png` (with the camera
  inside a prop, all of it near the eye is in the tube, so the whole view
  wears a fine haze of the prop's colour; the scene and the player read
  through it).
- **Blocks** (`MAT.BLOCK`, 4, `03h_blocks.js`) have their own band in the same
  program (`vMat > 3.5`) and their own rule, as a player stands on them and runs
  beside them:
  - **The inside of a block is never drawn** (`gl_FrontFacing`), so a camera in one
    sees out of it, and no wall flashes up as it passes through. So every face of
    one must go round anticlockwise seen from outside. Drawn both ways, the inside
    filled the view. `blockFaces(sink, b)` writes a block's faces so; use it for any
    new block mesh.
    A block with `pad` has the middle of its top in `BLOCK_LOOK.pad`, glowing
    (`padGlow`), inside the usual rim; `07l_blocks.js` passes `pad` to a mover's mesh.
    A face named in `run` (a wall run's) has a band of `BLOCK_LOOK.run`, glowing
    (`runGlow`), along the middle third of its height under the rim, in place of that
    much of its side; `07l_blocks.js` passes `run` too.
  - **Moving blocks** are not in the world's mesh (it cannot move). `drawBlocks`
    (`07l_blocks.js`, called once in `render` after `drawWorld`) gives each its own
    mesh, made once per world with `blockFaces` at the place it was given (`b.base`), through
    `R.mesh(pos, col, mat)`, and draws it with `R.drawMesh(m, x, y, z)` moved to
    where its clock puts it: the world's program and uniforms, so the material, the
    turning and the see-through rule are the still blocks'. `R.freeMesh` frees them
    when the world changes. A world whose blocks all move gets one empty triangle of
    `MAT.BLOCK` in its mesh, as that byte is what picks the see-through program.
    `drawRise` draws the test world's rising floor the same way (`height.md`).
  - **The obstacle pieces** (`07n_pieces.js`, `drawPieces`, called beside `drawBlocks`, meshes
    made and freed with the movers' by `blockDraws`). A falling stone is an ordinary
    mover until it is set off; then it is drawn from a second mesh (`STONE_LOOK`: a dark
    top, hot rim and glowing cracks), shaken by up to 0.04 m until it goes, with an
    `R.flat` over it, and cools over 1.2 s. Every door, **a fake too, though it is a still
    block**, is left out of the world's mesh and made by `doorMeshes` (`DOOR_LOOK`), so the
    two cannot differ, and doors of one size share their meshes: the leaf with a handle on each broad side, a frame that stays
    where the door was, and the two in one for a door that is shut. So a door is one draw, and two for the half second it moves (`drawDoor`). Of one that is down only the frame is drawn. All of it is `MAT.BLOCK`
    (`boxFaces` writes a plain box with the right turning). First guesses.
  - **Streams** (`streamFaces` in `07n_pieces.js`, `STREAM_LOOK`, first guesses) are movers like the rest, one draw each, but made in a look of their own, whatever world they are in:
    **what goes by is dark plates with a pale rim and broad pale chevrons** on every side but the under one, pointing the way it goes. On the front they point down and on the
    back up, as a mark on the ground does to the eye. They lie 0.02 m off the plates, less than the 0.05 m a sunk stream is under the ground. No still block, door, hot stone or blade is dark with pale marks: keep it so.
  - **Blades** (`w.hazards`, `bladeMesh` and `drawBlade` in `07n_pieces.js`, `BLADE_LOOK`) are drawn with them:
    **what hits is red-hot metal**, here teeth whose points glow on a dark body, a long one in rings 0.5 m wide. The
    mesh has its middle at 0 and is drawn with `R.drawMesh`'s fifth value, `spin` (`{ ax: "x" | "z", a }`), which
    turns it by `a` about that axis through its own 0, right-handed; left out, the mesh is only moved, from a
    matrix of its own. Its turning comes from the blocks' clock. `R.flat`s along it light the ground under it.
  - **Guns and wind** (`07n_pieces.js`, `GUN_LOOK`, `WIND_LOOK`, first guesses): `gunMesh` is a dark barrel with a red-hot lip, its muzzle
    at 0, and `drawGun` grows a flash in it by `gunWarn`. A cannon's ball (`drawBall`, called by the shots' loop in `07_render.js`
    for the kind `"ball"`) is a solid red-hot sphere of `R.drawNode` in its own glow. Wind (`drawWind`) is 14 to 70 ribbons turned to the
    camera, placed by the blocks' clock, so they stand still in a pause: short and dim for the warning, long and bright while it blows.
  - **Lava and doorways** (`07n_pieces.js`, `LAVA_LOOK`, `WAY_LOOK`, first guesses), of the worlds of courses, made with the pieces' meshes. `lavaMesh` is
    one mesh, so one draw: a flat glowing sheet, plates of dark crust 0.04 m over it, their corners from `hash2`, and sides of rock. `drawLava` moves it up and down by
    0.03 m, and 14 small embers rise at most 1.6 m from it, so they stay under the tops 3 m over it. Its red is kept well off the yellow of a top's rim. It has no
    material of its own (0), as it never hides the player. `drawWay` is a frame of pale blue stone, with no leaf or handle, round `portalGlow` (`07_render.js`),
    which is what the hall's open portals are drawn with (`drawPortal`): **that glow means a way through, and nothing else may wear it.**
  - **The Lava Tower's lava** (`drawTowerLava`, `07o_tower.js`, `TOWER_LOOK`) is the same `lavaMesh` with its own look, in the colours of `RISE_LOOK`: one mesh, made with the world's pieces (`BLOCK_DRAW.sheet`), drawn at `G.climb.lava.y`, so one draw. It runs 64 m past the edge of the world, where the fog has it: ending at the edge it looked like a tray.
    It goes on under the core, which hides it, so there is no seam to flicker. Its plates are 4 m across and do not move, so how big they look says how far down it is. It is drawn 0.02 m high, so a block's top level with it does not flicker, and with material 0, so the see-through rule never thins it.
    Bubbles are sprites, blobs and rings (no draws of their own), one at most in each 3 m square with its own clock from `hash2` and `G.t`, most within 8 m of the player and none past 28 m. With reduced motion there are none.
  - **Ropes and the pad's flash** (`07m_moves.js`, called in `render` beside `drawBlocks`):
    a rope is a column of thin lit boxes (`part("box")`, `R.drawNode`, set up per frame from
    a `WeakMap` of nodes per rope), not a mesh, as it bends; the flash is two `R.ring`s and
    an `R.flat` on the pad's top. Neither is in the see-through rule. Their numbers are
    `ROPE_LOOK` and `PADFX`, first guesses; the poses are `WALLPOSE` and `ROPEPOSE`
    (`height.md`, "What is seen and heard").
  - What hides the player is thinned as a prop is: what the line of sight to them
    passes within 1.1 m over and under their middle and 0.7 m to each side.
  - `R.setSee(a, b, k)`: `k` (`cam.thin`, 0 if not given) adds the prop's own tube
    round the segment, `k` of its radius. It is 1 while a block is on the line to the
    eye or within 0.3 m of the camera, eased, so that a face the camera nears opens
    up wide. At rest clear of blocks it is 0: with the tube always on, a wall beside the player was
    full of holes.
  - Nothing at or under the feet is thinned (or under the camera, if that is lower),
    nor anything further off on the flat than the player. So the ground they stand
    on stays whole.
  - `frontend/tests/t59.mjs` ("the player shows through a block") wants a quarter of the
    player's own pixels in every frame; about half is the least measured.
- **The bad trip** (the Pale Mother's, `grove.md`; `07f_trip.js`). One amount
  `k` (0 to 1, `tripAmount()`, `G.trip.k` from `tripUpdate` in
  `06h_mother.js`) warps what is drawn, inside the lit shader: no new pass,
  no CSS filter, no third program. `FS_LIT` has three uniforms, so `litPlain`
  and `litSee` both have them: `uTrip`, `uTripHue` (radians) and `uTripDark`.
  After the rim and before the tone map, while `uTrip > 0`, `c` is turned
  round the grey axis by `uTripHue × uTrip` (Rodrigues' rotation about
  `(1,1,1)/√3`) and its saturation raised by `0.5 × uTrip` about its
  luminance (clamped at 0); then, while `uTripDark > 0`, it is multiplied by
  `1 - 0.6 × uTripDark`. Both are uniform branches, so at 0 every pixel is
  what it was bit for bit: hashes of whole frames of the hall, cave 99, a
  cave with posed enemies, sewer 3 and Grove 5 with no trip were the same
  before and after the change. **Phones:** at 0 the cost is three uniform
  uploads per `R.trip` call (five or six a frame) and two branches not taken;
  the warp itself is a few multiplies per pixel and runs only in her fight.
  `R.trip(k, hue, dark)` sets the three on the program bound now (the
  world's lit program, or the skinned one inside `SKIN.flush`, below), valid
  between `begin()` and `end()`; `begin()` sets all three to 0 and
  `R.useProg` puts the current three on every program it binds.
  `R.tripV` holds the last values set: `SKIN.queue` notes them, and tests read
  them (t42 wraps `R.drawNode` and `R.drawWorld` to read it at each draw). **The order in `render()`**, with
  `k = tripAmount()` and the hue `tripHue(G.t)` (`0.9 + 0.35 sin(0.3 t)`,
  0.9 under `G.rm`; 0 with no trip):
  - the world: `R.trip(k, hue, 0)`;
  - the player and a mate: `R.trip(0, 0, 0)`, drawn true;
  - the enemies: `R.trip(k, hue, 0.45 k)`, each through `tripDraw(e, k)`
    (but a hidden one drawn in disguise, the lurkcap among its caps, at
    `R.trip(k, hue, 0)` through `tripDraw(e, 0)`: as the world's caps, its
    hue turned, never darker or larger, so the trip does not give it away;
    shown, it is drawn as the rest),
    which sets its root's `s` to `tripScale(e, k) × o.sc` (`1 + 0.4 k (0.85
    + 0.15 sin(3 t + e.ph))`, `1 + 0.4 k` under `G.rm`) around
    `R.drawNode` and puts the old `s` back. **`o.sc` is never written** (it
    is read by hits, blocks, steps and shots), so a figure drawn up to 1.4
    times larger is hit and hits at its true size, and name tags and bars
    (`def.top`) stay where they were. `R.nodePos` follows the larger figure
    for that frame, so its eyes, wind-up glow and core sit on it. The
    wind-up glow's `k` is `e.t / (a.wind × stageTempo(e))` (`enemies.md`,
    **Boss flags**), so its "lands now" flash (from `k` 0.8) peaks as the
    wind-up ends in every stage;
  - the false shapes (`drawTripGhosts`) after the enemies, at
    `R.trip(k, hue, 1)`;
  - every other `drawNode` (mines, rifts, rubble): `R.trip(k, hue, 0)`.
  - Eye sprites (the effects pass) are drawn at alpha × `(1 + k)`.
  **False shapes** (`tripGhosts`, `{ type, x, z, yaw, t }`, `TRIP_GHOST`).
  `tripGhostsStep(k)`, once a frame in `render()` after the camera is set,
  ages them by the game's clock (`G.t`, so a pause holds them), drops one at
  `life` (1.2 s) or once the camera brings it into the middle third, and,
  while `k > 0.3` and not `G.rm`, adds one after a random gap of 0.3 to
  0.9 s, at most 3: on open floor (`fieldAt` ≥ 0.8) in sight of the player,
  6 to 14 m from the camera, 0.35 to 0.95 rad off its yaw, its point 1 m up
  on screen (`R.toScreen`) inside the screen's sides and, with the points
  1 m to each side of it across the view (`R.cam.rx`, `rz`), all on one side
  of the middle third (`|x - 0.5| > 1/6` of the width), so no part of a
  broad body such as a brute's reaches in (`tripSide`). The same test drops
  one the camera has turned toward. With no trip or under `G.rm` there are none. Each is
  drawn from one cached `makeEnemyFig` of its type (a puffer, crawler,
  wailcap or overgrown husk, brute or spitter; not the lurkcap), with no rim,
  shrinking out over its last 0.4 s. They are never in `G.enemies`, so no
  lock, hit, minimap or sound ever finds them. Looks: `frontend/shots/t42-stage1`
  to `t42-stage4`, `t42-spike`, `t42-rm` and `iphone-se-t42-phone`.
- `R.setWorld(pos, col, mat, pieces)` uploads the world and frees the one it
  replaces. A cave or the sewer uploads `G.world`'s own arrays (`newRun`).
  **The hall uploads more than its world:** `enterHub` calls it after
  `resetRun` with `G.world.pos` and `G.world.col` and the library's books
  (`hubBooks(runsAll())`, `zones.md`) appended, in new arrays (`mat` stays
  `null`, and would get a zero byte per book vertex if the hall had one), or
  `G.world`'s arrays alone with no records. So what is drawn in the hall is
  not `G.world.pos`: the books exist only in the upload, and `G.world`
  stays what `genHub` returned. Code that needs the drawn mesh reads the
  books from `hubBooks` again; nothing does today. `R.drawWorld(ids)` draws the whole world when `ids` is `null` or
  the world has no pieces, otherwise only those pieces (ranges of the
  vertices). `R.stats` is `{ draws, tris, figTris, skinDraws, js }`, the first four reset in `begin` each
  frame (`js` is the milliseconds the last whole `frame()` call took, set at its end in
  `09_main.js` and never reset, for the frame test, `dev-menu.md`), so `R.stats.tris` after a frame is the world triangles that frame drew
  and the skinned figures' (block figures count toward `draws` only, effects
  toward neither). `figTris` and `skinDraws` are the skinned share of `tris`
  and `draws`, so the frame test's Triangles and Draws stay whole-frame counts. `R.boxVisible(box)`
  tests `[x0, y0, z0, x1, y1, z1]` against the view of the current frame.
  `render()` passes `R.drawWorld` the ids from `visiblePieces`, which keeps
  the pieces within the world's own `w.cut` metres of the camera. The sewer
  and the big co-op cave are drawn by pieces; the small cave and the hall
  have `pieces: null` and `cut: 0` and are drawn whole.
- `R.nodePos(node, x, y, z)` returns a world position on a figure, valid after
  that figure has been drawn in the current frame.
- `R.drawNode(root, rim, pm)` and `R.placeNode(root, pm)` take an optional
  parent matrix `pm` for the root (identity when left out), so a part can hang
  from a matrix that is not a node's: a rigged body's gear is drawn so, on its
  socket's matrix.
- **The player's and a mate's figure are drawn through `rigDraw(f, ent, rim,
  draw)`** (`07k_rig.js`, `characters.md`, "A rigged figure"), at the three places
  `render` drew or placed them: it is `R.drawNode(f.root, rim)` or
  `R.placeNode(f.root)` exactly unless the figure can be drawn rigged, and then
  queues the body for `SKIN.flush`, draws its gear on sockets and writes the
  sockets into the block nodes, so `R.nodePos` follows the body. The logic
  round the calls (Stillness's half fade, a dead mate, an away mate's missing
  rim, the trip at 0) is as it was.
- `R.toScreen(x, y, z)` projects to CSS pixels for HUD elements.
- **Labels** (`R.label`, `R.tex`, `R.freeTex`; the hall's and the library's,
  `zones.md`, "Labels"). `R.tex(canvas)` makes an image of a 2D canvas,
  premultiplied (`{ t, w, h }`); `R.label(im, x, y, z, ax, ay, a)` queues it
  for this frame at a point, `ax`, `ay` the share of its width and height
  from its top left that sits on the point, at most 32 a frame. `end()`
  draws them after the effects with their own small program (`VS_LBL`,
  `FS_LBL`): a card facing the screen, its own size in the canvas's pixels
  (the image is painted at the canvas's pixel ratio), the point snapped to a
  whole pixel so the text is as sharp as the page's, blended over what is
  drawn, depth tested and writing no depth. Every corner takes one depth,
  that of the point moved 0.3 m toward the camera: so a body or a wall in
  front hides it, and the board a letter hangs on does not (the library's
  boards lean out, and their tops stand nearer than the letter's point: at
  the point's own depth the upper half of C, D and E was cut off). In the
  co-op host copy (`02`), but only page code calls them. Looks:
  `frontend/shots/lbl-lib-back.png`, `lbl-lib-side.png`, `lbl-hall.png`, `lbl-hall-near.png`
  (taken by hand, not by a test script).

## The skinned program (`07j_skin.js`)

A rigged body (`characters.md`) is drawn by its own program, built from the lit
fragment shader, so it is lit, tooned, rimmed, fogged and tripped as a block
figure is.

**The seam in `R`** (`02_gl.js`, part of the co-op host copy, so nothing in it
touches a canvas until `init`), and nothing more:

- `FS_LIT` has a `#ifdef TEX` branch: `uniform sampler2D uTex; in vec2 vUV;`
  and the base colour multiplied by `texture(uTex, vUV).rgb`. Without the
  define it compiles to what it did; `litPlain` and `litSee` do not define it.
- `R.litProg(vs, defs)` builds `{ p, u }` from the vertex source `vs` and
  `FS_LIT` with a `#define` for each name in `defs`, put after the precision
  line. `litSee` is now `litProg(VS_LIT, ["SEE"])`, the same text as before.
- `R.useProg(pr)` is the only way the program changes in a frame. It binds
  `pr`, or the world's lit program (`litPlain` or `litSee`) for `null`, gives
  it the frame's uniforms (`frameUniforms`: the camera, the lights, ambient,
  fog, time, glow and the see-through segment, the block `begin` wrote) the
  first time it is bound in the frame (each program notes the frame number it
  last got them in), and the current trip values every time. `begin()` bumps
  the frame number, zeroes `R.tripV` and calls `useProg(null)`; `end()` binds
  the effects program, which `R.trip` then writes nothing to.
- `R.gl` is the context, `null` before `init`.
- `R.stats.figTris` and `R.stats.skinDraws`, and the parent matrix of
  `drawNode` and `placeNode` (above).

**The draw.** `VS_SKIN` reads position (location 0), UV (4), joints (5) and
weights (6) with the file's own types: positions normalised `UNSIGNED_SHORT`
with a stride of 8, so a vertex is only meaningful after skinning (the
quantisation is folded into the inverse bind matrices); joints `UNSIGNED_BYTE`
read as floats and rounded; weights normalised bytes. Each joint matrix is
already world × joint × inverse bind, so the vertex shader has no model
matrix: the world position is the weighted sum of four joint matrices times the
position. `vC` is white with no glow (`uGlow` touches no figure), `vMat` 0.
The joint matrices live in one `RGBA32F` texture 256 texels wide (four a joint,
so at most 64 joints) and `SKIN_MAX` (256) high, one row a figure, read with
`texelFetch` (core WebGL2; filters `NEAREST`, no extension asked for). The
sampler is `highp`, since a vertex shader's default for samplers is `lowp`.
Base-colour images are `SRGB8_ALPHA8`, mipmapped, unflipped (glTF's UV origin is
the image's top left), so the shader reads them in linear light as it works.

`SKIN.queue(meshes, mats, nJ, rim, em)` copies `mats` into the frame's next row
and notes `rim`, `em` and `R.tripV`; past `SKIN_MAX` rows it returns `false`
and queues nothing, and the caller draws its block figure (never with another
figure's joints). `render()` calls `SKIN.begin()` right after `R.begin()`,
which empties a queue a frame left behind (a `render` that threw before its
flush), so rows are never carried into the next frame; a test that queues
must queue inside the frame (wrap `SKIN.flush` and queue before calling the
real one). `render()` calls `SKIN.flush()` just before `R.end()`, after
every solid draw: it uploads the rows used in one `texSubImage2D`, binds the
skinned program (`R.litProg(VS_SKIN, ["TEX"])`) with
`R.useProg`, sets `uToon` 1, and draws the queue grouped by mesh (one VAO and
texture bind per mesh, then a draw per item that holds it, with that item's
row, rim, emissive and trip: `R.trip` is called only when the item's values
differ from those set). Each draw adds to `draws`, `tris`, `skinDraws` and
`figTris`. It ends by putting back the trip values it found, calling
`R.useProg(null)` and emptying the queue, so every draw after it behaves as
before. An empty queue does nothing at all.

**When the program will not build, or a flush throws.** Every run before the
phone was SwiftShader, so a real driver may refuse `VS_SKIN`. The program and
the joint texture are built by `SKIN.ready()`, which `makeBody` (`07i_gltf.js`)
calls before it uploads anything of the first body, inside a `try`. If it
throws, the skinned draw is dead for the page's life: one `console.warn`
(`skin: the skinned draw failed ...`, never an error), every body then fails
to load without a second warning (the library's error is marked `quiet`),
`SKIN.queue` returns `false`, and `rigDraw` and `rigCrowd` draw block figures
through their usual paths. `flush()` never throws out of a frame: if anything
in it throws it empties the queue, unbinds the vertex array and texture, puts
back the trip values and `R.useProg(null)`, and dies the same way.
`SKIN.dead()` says which. `ready()` throws (and stays alive) only when there is
no context yet. `t50` holds both (`FIGS=rigged`, with `JUMP=1` for its jump steps,
which pass as skipped without it): `BADSHADER=1` (the build refused: the Tanker
in blocks, one warning, no error, ten frames drawn) and its last step (a draw
that throws inside the flush).

**Nothing may call `R.drawWorld` or `R.drawNode` while the skinned program is
bound.** Both write their uniforms to `lit.u`, the world's lit program, not to
the program bound now, so a call between `R.useProg(prog)` and
`R.useProg(null)` would draw with the skinned program and the world's uniform
locations. `flush()` draws only its own meshes, and `R.drawNode` for the gear
runs before it.

**A frame with no skinned draw is what it was, byte for byte.** Hashes of
whole frames (hall and cave 99, `G.t` 5, the camera pinned, `toDataURL` read in
the same task as the draw) were the same before and after the seam, under
`blocks` and `rigged` and drawn by `DF.render` (`render` is on `DF` for this).

**Cost.** One program switch and back per frame with a skinned figure in it
(the frame's uniforms are uploaded once more), one texture upload of the rows
used, and a draw per mesh per figure: five for the Tanker (its five materials),
one for a stand-in.

`frontend/tests/t50.mjs` (`FIGS=rigged JUMP=1`, `hub`) queues the Tanker in its rest pose
beside the player and takes `frontend/shots/rig-rest.png`: the Ranger outfit, mustard-gold
jacket and hood, dark olive-brown trousers and sleeves, brown boots and belt, a textured face and
hands with fingers, in a T pose, lit and fogged like the hall, no holes or
stretched triangles.

## Known problems

- The camera can pass through characters at close range.
