# Environment art and lightweight world rendering for DungeonRaze (as of 1 December 2026)

Notes on method. Read on 1 December 2026. Every claim carries one of these marks:

- **[source]** read on the page linked beside it in this session.
- **[snippet]** seen only in a search result's summary, the page itself not read.
- **[repo]** read in this repository (the notes file or source file is named).
- **[inferred]** my reasoning from the above; not measured, not read anywhere.
- **[memory]** background knowledge, not verified this session.

Refused reads, left refused: OpenGameArt returned HTTP 403 on both pages tried, so its three CC0 candidates are known from search snippets only. Two Sketchfab blog pages and one PlayCanvas manual page came back empty. Reddit and Fandom were not tried. 16 web searches were used.

This file does not repeat `research_notes/Multiplayer and engine options/web_3d_engines.md` (engines, clustered lighting in Babylon 9 and PlayCanvas, draw-call ceilings) or `asset_pipeline_blender.md` section 8 and 11 (KayKit Dungeon, Synty, glTF compression). Where it touches them it adds what they left as gaps.

---

## 1. Where the worlds stand today (read in the repo)

- **One generator shape, one mesh.** Each gate is a scalar field on a one-metre grid; walls come from marching squares on it, floor and ceiling are sheets over the same cells, and one function, `fieldAt`, drives collision, sight, routes and the camera. `[repo: docs/notes/world.md]`
- **The mesh is a triangle soup** of positions (float32 x 3), a colour (4 bytes, square-root encoded, alpha is glow) and one material byte per vertex, with no index buffer and no normals: the shader takes the normal from screen-space derivatives. `[repo: src/03_world.js meshSink, src/02_gl.js]` That is 17 bytes a vertex, so a 255,000-triangle Grove is about 13 MB on the GPU. `[inferred, arithmetic]`
- **Materials are bands of the material byte**: 0 plain, 1 brick, 2 water, 3 prop. Brick courses, mortar, missing bricks and moving water are drawn by the fragment shader from world position, with no texture. `[repo: docs/notes/rendering.md]`
- **Eight point lights a frame**, chosen on the CPU by `buildLights()` and looped over per pixel in the one lit shader. Fog is one colour with `1 - exp(-(d * fogD)^2)`. `[repo: src/02_gl.js lines 154 to 179, rendering.md]`
- **Pieces and a potentially visible set already exist.** The sewer, the big cave and the Grove are cut by `cutPieces` into one piece per room and per stretch of tunnel; each piece is a contiguous vertex range with a list `sees` of the pieces visible from it, worked out from sampled sight lines. A frame draws what the camera's and the player's pieces see, inside the fog distance (`w.cut`, 59.6 to 71.5 m) and the view. The small cave and the hall are drawn whole. `[repo: world.md, sewer.md, grove.md]`
- **Triangle budget.** The cap for any frame is the whole of small cave 99: 81,835 triangles. Busiest measured frames: sewer about 27,900 (a full turn inside the fog could need 54,200), big cave 28,073, Grove about 30,200. Whole worlds: big cave 179,663 to 210,583, Grove about 255,000 of which props are about 83,000. `[repo: world.md, sewer.md, grove.md]`
- **How long generation takes today.**
  - Big cave: about 700 ms on a page (headless Chromium on the development machine), "nearly all of it the sight lines". The co-op host copy skips the sight lines and takes 60 to 120 ms in Node. t31's limit is 2 s and its aim 800 ms. `[repo: world.md, coop.md]`
  - Grove: about 450 to 550 ms, "most of it the sight lines". `[repo: grove.md]`
  - Small cave, sewer and hall: no figure in the notes read. `[repo, absence]`
  - No phone has been measured for build time or frame rate. `[repo: sewer.md known problems, rendering.md]`
- **When it runs.** A gate's seed is drawn with `Math.random()` at the moment of entry (`enterCave`). The trip fades to black over 0.4 s (`TRANS_HALF`), builds the world synchronously at full black, uploads it with one `bufferData` per attribute (`R.setWorld`) and fades in over 0.4 s. `[repo: src/06_game.js 2553 to 2616, src/02_gl.js 216 to 236]` So today's hitch is hidden by black but is a real main-thread stall of half a second or more, longer on a phone. `[inferred]`
- **Co-op agreement.** The host (a Web Worker running the embedded copy of files `01` to `06`) and each page build the same world from the seed, and a page refuses a world whose `coopWorldSum` (FNV-1a over the mesh positions only) differs from the host's. `[repo: coop.md, src/06c_coopwire.js 138]`

---

## 2. Free prop and modular kits

### Takeaway
Three authors cover nearly everything with CC0 files: **Kay Lousberg (KayKit)**, **Quaternius** and **Kenney**. They suit the hall, the library and the ossuary dressing well, the fungus forest partly, and the sewer poorly: no verified CC0 low-poly sewer kit was found. None of the pages states triangle counts. In every zone a kit should supply props that sit on generated rock and floor, never walls, because the walls are the collision.

### Kit table

Licence text is quoted from the page. "n/s" means not stated on the page read.

| Zone | Kit and author | Page | Licence as quoted | Formats | Pieces | Triangles, textures | Beside generated rock? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hall, any dungeon | KayKit Dungeon Remastered, Kay Lousberg | https://kaylousberg.itch.io/kaykit-dungeon-remastered | "Free for personal and commercial use, no attribution required. (CC0 Licensed)" | FBX, GLTF, OBJ | 200 free, 275+ in the paid Extra tier ($7.95 on the main page) | Triangles n/s ("Low poly optimized models"); "a single gradient atlas texture (1024x1024)", can go down to 128 | Yes for the props (chests, barrels, chairs, tables, crates, traps, banners; 1.1 adds tavern pieces and beds). Its walls, floors and stairs would replace the field, so leave them. `[source]` |
| Ossuary, cave | KayKit Halloween Bits, Kay Lousberg | https://kaylousberg.itch.io/halloween-bits | "Free for personal and commercial use, no attribution required. (CC0 Licensed)", and "please don't resell unmodified copies or claim them as your own" | OBJ, FBX, GLTF | 60+ free, 30+ more at $3.95 | Triangles n/s; same single 1024 gradient atlas | Yes. Page images name gravestones, a mausoleum, skulls; Poly Pizza lists Kay Lousberg's "Skull", "Skull Candle", "Post With Skull", "Coffin", "Gravestone", "Grave". `[source]` |
| Ossuary, cave | Graveyard Kit, Kenney | https://kenney.nl/assets/graveyard-kit | "CC0 License" | n/s on the page (Poly Pizza shows Kenney models as "OBJ/GLTF format") | "90 assets", version 5.0, 17 October 2025 | n/s | Yes as scatter. Contents are not listed in text on the page (tags: graveyard, halloween, horror, monster, spooky). `[source]` |
| Ossuary, ruins | Ultimate Modular Ruins Pack, Quaternius | https://quaternius.com/packs/ultimatemodularruins.html | "CC0", "free to use in personal and commercial projects" | FBX, OBJ, Blend | 90 | Triangles n/s; marked textured | Partly: broken columns and arches as set pieces inside chambers; not its walls. `[source]` |
| Hall, dungeon | Modular Dungeon Pack, Quaternius | https://quaternius.com/packs/medievaldungeon.html | "CC0" | FBX, OBJ, Blend | 41 ("barrels, torches, potions and modular wall pieces") | Triangles n/s; marked untextured | Yes for the props. Untextured packs carry flat material colours, the easiest kind to bake into vertex colours. `[source]`, last clause `[inferred]` |
| Hall, dungeon | Modular Dungeons Pack, Quaternius | https://quaternius.com/packs/modulardungeon.html | "CC0" | FBX, OBJ, Blend | 48 | Triangles n/s; marked untextured | Mostly structure; little to use beside the field. `[source]` |
| Hall | Medieval Village MegaKit, Quaternius | https://quaternius.com/packs/medievalvillagemegakit.html | CC0, "Free to use in personal, educational and commercial projects" | FBX, OBJ, glTF (Blend in the paid Source tier) | 304; "A portion of the kit is completely free" | Triangles n/s | Timber, doors, windows, stairs as trim for the hall and rank rooms. Which part is free was not established. `[source]` |
| Hall | Castle Kit, Kenney | https://kenney.nl/assets/castle-kit | "CC0 License" | n/s | "75 assets", version 2.0, 27 March 2024 | n/s | Some props; its walls are tile pieces. `[source]` |
| Hall, dungeon | Modular Dungeon Kit, Kenney | https://kenney.nl/assets/modular-dungeon-kit | "CC0 License" | n/s | "40 assets", version 2.1, 24 February 2026 | n/s | Tile-based structure (tags: dungeon, modular, tiles): replaces, does not sit beside. `[source]` |
| Hall, dungeon | Mini Dungeon, Kenney | https://kenney.nl/assets/mini-dungeon | "CC0 License" | n/s | "30 assets", version 2.0, 29 July 2026 | n/s | A few props. `[source]` |
| Library, hall | Fantasy Props MegaKit, Quaternius | https://quaternius.com/packs/fantasypropsmegakit.html | CC0, "Free to use in personal, educational and commercial projects" | FBX, OBJ, glTF (Blend in Source) | 211; "A portion of the kit is completely free" | Triangles n/s ("low poly counts"); "all 200 models use just 4 texture sets" | Yes, the best library source: categories are furniture, tools, weapons, books, potions, breakables. Poly Pizza lists Quaternius's "Bookcase with Books" and "Open Book". `[source]` |
| Library | Furniture Kit, Kenney | https://kenney.nl/assets/furniture-kit | "CC0 License" | n/s | "140 assets", released 20 October 2018 | n/s | A few pieces: Poly Pizza lists Kenney's "Bookcase Closed Wide" and "Books". The kit is modern household furniture (tags: furniture, interior, table, chair, bed). `[source]` |
| Library | KayKit Furniture Bits, Kay Lousberg | https://kaylousberg.itch.io/furniture-bits | "Free for personal and commercial use, no attribution required. (CC0 Licensed)" | OBJ, FBX, GLTF | 50+ free, 20 more at $3.95 | Triangles n/s; single 1024 gradient atlas | Weak fit: beds, sofas, lamps, for "life simulation games". `[source]` |
| Fungus forest | Stylized Nature MegaKit, Quaternius | https://quaternius.com/packs/stylizednaturemegakit.html | "CC0" | FBX, OBJ, glTF (Blend in Source) | 116 ("40 Tree models, 35 plants and flowers, 27 rocks"); a portion free | Triangles n/s; "All models are textured", leaves swap between 7 varieties | Rocks, logs and plants yes. Mushrooms are not named on the page, though Poly Pizza lists Quaternius's "Mushroom" and "Mushroom Laetiporus", which I take to be from it. `[source]`, last clause `[inferred]`. Leaf cards probably need alpha testing, which the renderer lacks and phones dislike (section 3). `[inferred]` |
| Fungus forest | Ultimate Stylized Nature Pack, Quaternius | https://quaternius.com/packs/ultimatestylizednature.html | "CC0" | FBX, OBJ, Blend, glTF | 63 | Triangles n/s; "seamless textures and normal maps" | Rocks and stumps only; the texturing is the wrong look. `[source]` |
| Fungus forest | Nature Kit, Kenney | https://kenney.nl/assets/nature-kit | "CC0 License" | n/s | "330 assets", released 29 April 2020 | n/s | Rocks, stumps, logs. Mushrooms are not named on the page; I recall the kit has them `[memory]`, and Poly Pizza lists a Kenney "Mushroom" as "OBJ/GLTF format, Public Domain (CC0)". `[source]` |
| Fungus forest | KayKit Forest Nature Pack, Kay Lousberg | https://kaylousberg.itch.io/kaykit-forest | "Free for personal and commercial use, no attribution required. (CC0 Licensed)" | FBX, GLTF, OBJ | 100+ free (trees, rocks, bushes, grass), 200+ at $4.99 | Triangles n/s; single 1024 gradient atlas | Rocks and bushes; no mushrooms mentioned. `[source]` |
| Sewer | Modular Sewer Assets, Simon (simlo) | https://simlo.itch.io/modular-sewer-assets | "Available under CC0 public domain license." | One `.blend`, 21 MB | n/s | Triangles n/s; textures from ambientCG (photographic) | Poor: tunnel pieces would replace the field, the look is textured not faceted, and it needs Blender to export. `[source]` |
| Any | Poly Pizza (aggregator) | https://poly.pizza | Per model; the one page read says "OBJ/GLTF format, Public Domain (CC0)" | OBJ, GLTF | Search pages list models by Kenney, Quaternius, Kay Lousberg, Poly by Google, J-Toastie and others | n/s | Useful for single props the kits lack: pipes and ducts by J-Toastie, "Manhole", "Pipes Panel" by Quaternius, "Pile of Bones" by Zsky, "Stalactites & gems". Check each model's licence line; some are CC-BY. `[source]` for the listings, `[memory]` for CC-BY being present |

Seen only in search snippets, pages refused (403), so unverified: OpenGameArt "Low Poly Mushroom Kit" (CC0, five species, a 54.8 MB zip), OpenGameArt "sewer" (CC0, pipes and tunnels, a 256 px low-resolution variant), OpenGameArt "Modular_Sewer_System" (CC0, 2015, a commenter says it lacks wall detail). `[snippet]`

### Excluded, and why

| Kit | Why excluded |
| --- | --- |
| Retro Dungeons: The Sewers, ZerinLABS, https://zerinlabs.itch.io/retro-dungeons-the-sewers | $12.99, custom licence: "You may not redistribute it or resell this package or any of its components." The nearest sewer kit in style (243 structural meshes, 54 props, "150polys per object on average", four 256 px atlases). `[source]` |
| PSX Sewer Pack, Break Even Games (Tillion), https://tillion.itch.io/psx-sewer-pack | $4, custom: "Assets cannot be redistributed or resold even if modified." 103 models, 25 textures, FBX. `[source]` |
| Dungeon Catacombs 3D, Venturon, https://venturon.itch.io/dungeon-catacombs-3d | $5, custom: "No reselling, sharing, or redistributing the source files". The only catacomb kit found (burial niches, sarcophagi, bones; FBX and GLB). `[source]` |
| Low-poly stylized mushrooms, 3mrys, https://3mrys.itch.io/low-poly-stylized-mushrooms | Custom licence, no redistribution "even if modified"; 16 species, `.blend` and `.glb`, one texture. `[source]` |
| Low Poly Cemetery Tomb Pack (EmacEArt, Godot store) | Free but redistribution as files prohibited. `[snippet]` |
| Synty POLYGON, Unity Asset Store kits, CGTrader, TurboSquid and Fab "Royalty Free" listings | Proprietary licences. The earlier notes record Unity's guidance that users must not be able to extract raw asset files. |
| Poly Haven | CC0, but scanned photoreal assets: the wrong look. `[memory]` |

A browser build serves its meshes in a form anyone can save, so a licence that forbids redistributing the files is a practical problem here and not only a rule of this brief. CC0 and CC-BY have no such problem; CC-BY needs a credits screen. `[inferred]`

### How a kit would sit beside the generated rock `[inferred, from the repo's design]`

- **Bake at build time, not load at run time.** A dev-only Node step reads each chosen glTF, turns its atlas or material colour into a colour per vertex (KayKit's faces each sample a flat cell of one gradient atlas; untextured Quaternius packs have flat material colours), scales to metres, and writes quantised typed arrays into the page beside `COOP_HOST_SRC`. No loader, no texture, no network request, and the single hosted page keeps working.
- **The faceted look comes free.** The shader ignores authored normals and smoothing groups, so props by three authors read as one style once their colours are remapped to the zone's palette at bake time. `[repo: rendering.md]` for the normals.
- **Placement stays seeded.** The dressing pass picks prop id, position, yaw and scale from its own stream, as `dressGrove` and the sewer's `Rd` do, and writes through `meshSink`. `[repo: grove.md, sewer.md]`
- **Collision stays honest.** A prop that should block must write a round footprint into the field (as stalks and pillars do); everything else must be small enough to walk through.
- **Budget.** Frames today draw about 28,000 to 30,000 world triangles against a cap of 81,835, so roughly 50,000 triangles of dressing in view are available before the cap moves. `[repo figures, inferred headroom]`
- **Sewer and Grove need generated pieces more than kits.** The sewer already makes its ribs, pipes, grates, lamps, brick heaps and plinths in code, and the Grove's caps carry a glow value per vertex that no kit mushroom has. `[repo: sewer.md, grove.md]`

### Gaps
- No page states triangle counts. Downloading the free tiers and running `gltf-transform inspect` would settle it; the brief forbade downloads.
- Which models are in the free tier of the three Quaternius MegaKits was not established.
- Kenney's pages do not list file formats or contents in text.

---

## 3. Techniques that add visible detail at low cost

### Takeaway
The cheapest large gains are all at generation time, because this renderer's worlds are static vertex-coloured meshes: bake occlusion and the static lights into the colour bytes, vary the colour by height, slope and wetness, and add more dressing into the pieces. Per-frame cost for those is nothing or triangles only. The per-pixel work worth adding is small: procedural rock bands in the shader, the same way brick is done, and a better fog formula. Clustered lighting, impostors and WebGPU are not worth their cost at this scene size.

### Ranked by gain against effort, for the worlds as generated today

| # | Technique | Gain in look | Frame cost | Effort here |
| --- | --- | --- | --- | --- |
| 1 | Bake ambient occlusion and static lights into vertex colour at generation | Large: depth in every corner, every crystal and lamp lights its own surroundings | None | Low to medium |
| 2 | Vary colour by height, slope, wetness and noise at generation; stains and moss as baked "decals" | Large: kills the flat, plain look | None | Low |
| 3 | Dense dressing from a baked prop library, batched into pieces (instanced where one prop repeats) | Large | Triangles only; no new draw calls if batched | Medium |
| 4 | Procedural rock and soil detail in the fragment shader by material byte | Medium to large up close | A few multiplies and one or two hash calls per pixel | Low to medium |
| 5 | Fog with depth: height term and light-tinted in-scattering; additive shafts and motes in the existing effects pass | Medium to large: air and scale | One division per pixel; a few blended quads | Low |
| 6 | A light list per piece in place of eight for the whole frame | Medium: far rooms through a tunnel mouth are lit | A few uniform uploads per piece drawn | Low |
| 7 | Near and far vertex ranges per piece (cheap LOD) | None by itself; pays for 3 | Saves triangles | Low |
| 8 | Per-vertex flat lighting for the world on weak phones | None; a speed lever | Moves eight lights from pixels to vertices | Medium |
| 9 | Triplanar or biplanar detail texture | Medium | 2 to 3 texture reads per pixel | Medium, and adds the game's first world texture |
| 10 | Portals to tighten the visible set | Small: a PVS already exists | Saves some triangles | Medium |
| 11 | Clustered or tiled lighting | Small at eight lights | Float render targets or per-frame textures | High |
| 12 | Impostors | None at a 60 to 72 m fog cut | Adds blended overdraw | High |

### Cited findings and what they mean here

**1. Baked occlusion and light in vertex colour.**
- For blocky worlds, occlusion at a vertex comes from the three cells touching it (two sides and a corner), giving four levels; it "carries little cost besides a modest increase in mesh construction time" and is "view independent". A quad whose four values are not planar should have its diagonal flipped or the shading looks lopsided. `[source: 0fps, https://0fps.net/2013/07/03/ambient-occlusion-for-minecraft-like-worlds/]`
- Angry Birds Go! (Exient, a shipped mobile game) baked environment lighting into vertex colour for two reasons, "Low storage footprint" and "It suited the angular look of the cartoon art style", and read the nearest environment vertex as cheap indirect light for a kart. `[source: SIGGRAPH 2015 talk notes, section 5]`
- Here it is easier than in a voxel game: the field value is already an approximate distance to the nearest wall, so occlusion at a floor or ceiling vertex is a function of `fieldAt` there, and a wall vertex darkens toward its foot and its top. Static lights (`world.lights`: crystals, lamps, braziers, glade lights) can be summed into the colour with the shader's own falloff `(1 - d / r)^2` and a `world.los` test for shadowing. `triC` already takes a colour per corner. `[inferred; repo: world.md, src/02_gl.js 156, src/03_world.js triC]`
- Two things to respect. The Warden for two's dark phase dims crystals through `uGlow` and the light list `[repo: rendering.md]`, so baked light should go in its own byte multiplied by a uniform, not into RGB, or the room cannot go dark. And baked light does not breathe: keep the pulse on halos and glow. `[inferred]`
- It changes colour bytes, so t22, t31 and the Grove's hashes need new gold values once; `coopWorldSum` covers positions only, so the co-op checksum does not move. `[repo: coop.md; inferred]`

**2. Colour variation and baked decals.**
- Angry Birds Go!'s far geometry is "rendered with a simple shader that requires no texture samples, just a fog algorithm", and the change "from high frequency colour information to low frequency is much less perceptible to the human eye than a change in form". `[source: SIGGRAPH 2015 talk notes]` Vertex colour alone carries a scene.
- A stylized WebGL castle (95,000 triangles, Kenney assets) uses no textures on static geometry: a colour index per vertex into a 32-colour palette set by uniforms, so themes swap by changing uniforms. `[source: https://dev.to/keaukraine/stylized-castle-webgl-demo-1k29]` A palette index in place of RGB would let one gate be recoloured per rank or twist for nothing. `[inferred]`
- For this game: tint by height (strata bands), by slope (dust on flats, dark under overhangs), by `waterAt` (damp rims, algae lines in the sewer), by distance to a shrine or the boss, with seeded noise. Stains, scorch and moss patches are "decals" painted into the vertices they cover at generation. A moving decal (blood, a slam's scorch) can reuse `R.blob`, which already darkens the ground in the effects pass. `[inferred; repo: rendering.md for R.blob]`
- The one limit is vertex density: floor cells are one metre, so a baked stain cannot be sharper than that without subdividing the cells it covers. `[inferred]`

**3. Batched and instanced props.**
- "If you have 1000 sprites to paint, try to do it as a single drawArrays() or drawElements() call", and drawing from "static, unchanging VAOs is faster". `[source: MDN WebGL best practices, https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices]`
- Without instancing each object costs its uniform calls and a draw ("If we were drawing 400 objects that would be 2800 WebGL calls"); with it, two calls for all of them, one to upload the matrices and one `drawArraysInstanced`. `[source: https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html]`
- The castle demo merges all static objects "into 2 large meshes to reduce the amount of draw calls" and holds 90 fps on a Pixel 7a with a 2048 shadow map. Its static vertex is 12 bytes: half-float position, byte normal, one colour-index byte. `[source: keaukraine]`
- The world mesh here is already the ideal case: props are written into their piece, so they cost no draw call at all `[repo]`. Keep that for dressing. Add an instanced path to `R` only for a prop repeated hundreds of times (the Grove's props are about 83,000 triangles, most of them its thousand small caps, each stored in full today), where it saves memory and build time and lets far instances be dropped. `[inferred]`
- Half-float or int16 positions and an index buffer would cut the 17-byte vertex to 9 or 10 and shrink uploads; 2_10_10_10 packing was found too coarse for large merged meshes ("1 meter per 1 km"). `[source: keaukraine; inferred for this repo]`

**4. Procedural detail in the shader.**
- Triplanar mapping costs three texture reads per pixel; "reading textures is very costly relative to performing arithmetic and logic operations". Biplanar takes two reads for a look that is "very similar" except near diagonal normals. `[source: Inigo Quilez, https://iquilezles.org/articles/biplanar/]`
- The game has no world texture and its hosted page cannot load images, so the cheaper route is the one brick already takes: arithmetic on world position, chosen by material byte. New bands for rock (strata lines, a crack mask, grain), soil and bone are a few lines each. `[repo: rendering.md for the band rule; inferred]`
- Slow Roads, a shipped procedural browser game, builds "custom shaders combining multiple textures to bring the detail" over simple generated geometry, and generates textures on the client. `[source: https://web.dev/case-studies/slow-roads]` If a texture is ever wanted, generate a small tiling noise in code and sample it biplanar; mipmaps add about 33% memory. `[source: MDN for the 33%; inferred]`
- Keep any new branch out of the Grove's `discard` path: PowerVR's guide says "avoid the use of the discard operation" because alpha-tested primitives "cannot write data to the depth buffer until the fragment shader has executed", and to submit opaque, then alpha-tested, then blended. `[source: https://docs.imgtec.com/starter-guides/powervr-architecture/html/topics/rules/do-not-use-discard.html]` Arm lists conditional discard among the features that force late depth testing on Mali. `[snippet: Arm blog, February 2026]` The repo already compiles two lit programs for this reason. `[repo: rendering.md]` It also means kit foliage that needs alpha cut-outs should be left out.

**5. Fog and shafts.**
- Fog colour can lean toward a light's colour by the angle between the view ray and the light, "without actually doing any multipass or render to texture"; extinction and in-scattering can have separate falloffs per channel; and fog whose density falls with height has a closed form that adds "no more than one division to the original formula". `[source: Inigo Quilez, https://iquilezles.org/articles/fog/]`
- Here: a ground mist term in caves and over sewer water, and fog tinted toward the nearest strong light (a crystal's red near the boss, cap blue-green in a glade). Both are edits to two lines of the lit shader. `[inferred; repo: src/02_gl.js 178]`
- Fake shafts are the standard cheap trick: a cone or quad, unlit, additive, alpha faded along its length and by view angle, softened where it meets geometry; it breaks if the player can stand inside it. `[snippet: Godot Shaders "Spatial Light Shaft", Unity tutorials]` The sewer's boss cavern already lists `world.shafts` and the effects pass is additive `[repo: world.md, rendering.md]`, so shafts under grates, through cap gills and from the hall's high windows fit the existing pass. Keep them few and large: blended layers are overdraw, which tile-based phone GPUs cannot remove. `[inferred from the PowerVR guidance]`

**6. Lights: per-piece lists, not clusters.**
- Babylon 9's clustered lighting needs a 64 by 64 tile grid, 16 depth slices and, on WebGL 2, additive blending into a float render target in batches of 23 lights; its example is 1,000 lights. `[source: https://doc.babylonjs.com/features/featuresDeepDive/lights/clusteredLighting]` PlayCanvas fills a 3D grid on the CPU every frame into a texture, 255 lights by default. `[source: https://developer.playcanvas.com/user-manual/graphics/lighting/clustered-lighting/]`
- Both solve hundreds of lights in open view. This game shows a handful per room and already cuts the world by rooms. The fitting version is a list of up to eight lights per piece, built once at generation (the lights whose reach touches the piece's box), uploaded before that piece's draw, with the moving lights (lamp, boss, flashes) in the first slots. With technique 1 the static lights are baked and the eight slots serve moving lights only. `[inferred]`

**7. LOD by vertex order.**
- Android's guide: keep triangles above about 10 pixels, halve triangles per LOD level, and skip LOD for objects already low in triangles; a 64-bit phone demo ran 210,000 triangles a frame at about 30 fps. `[source: https://developer.android.com/games/optimize/geometry]`
- Savanna Sam, a shipped three.js game, uses one two-level swap for "most level objects and terrain chunks". `[source: three.js forum]` Angry Birds Go!'s far LOD keeps the geometry and drops the texture, so there is "no silhouette pop". `[source: SIGGRAPH 2015 notes]`
- Here: write each piece's structure first and its small dressing last, and draw the shorter range for pieces beyond some distance. No second mesh, no pop of walls. `[inferred; repo: pieces are vertex ranges]`

**8. Vertex lighting on weak phones.**
- Arm's material in Android's guide says vertices are expensive on mobile, but the present shader runs an eight-light loop for every pixel at up to 1.5 times device pixel ratio `[repo]`, which on a phone is millions of loop runs a frame against about 90,000 vertices. Since faces are flat, the light sum could be computed once per triangle in the vertex shader with a face normal stored per vertex and a `flat` varying. This is a speed option to hold in reserve until a phone is measured. `[inferred]`

**10. Portals and the visible set.**
- A potentially visible set moves the work offline so the frame only looks up a list; its costs are storage, preprocessing time and that it cannot handle fully dynamic scenes; a conservative set never drops a visible triangle but draws extra. `[source: https://en.wikipedia.org/wiki/Potentially_visible_set]`
- Angry Birds Go! splits each track into sections by hand and stores, per section, the visibility and LOD of every other section; it also flies a camera along the route at build time and deletes faces never seen, for "a 10 - 20% reduction in faces". `[source: SIGGRAPH 2015 notes]`
- The repo's `sees` lists are exactly this, conservative by design `[repo: sewer.md]`. Two cheap additions: cut the small cave and the hall into pieces too, and try the route-camera face cull on ceilings and wall backs that no walkable point can see. `[inferred]`

**WebGPU.** Nothing above needs it. Its gains are in CPU overhead for many draws and in compute (earlier notes), and these worlds draw tens of pieces. iOS has it only from Safari 26 (earlier notes). `[inferred]`

### Gaps
- No frame time has been measured on any phone, so the order of 4, 5 and 8 on weak devices is a guess.
- The fake-shaft sources were search snippets.
- No source was read on decals for a forward renderer without alpha-blended meshes.

---

## 4. Generating out of sight

### Takeaway
Today's half-second build under a black fade is mostly sight-line work that the picture does not need in order to be correct. The recommended path is: decide the seed early, build in the Worker that already exists, hand the arrays over by transfer, and let the visible-set lists arrive late. Streaming a gate room by room is possible but only worth it once gates outgrow memory or a two-second build.

### Cited findings

- **Transfer, do not copy.** A 32 MB `ArrayBuffer` took 302 ms to send to a worker and back by structured clone and about 6.6 ms as a transferable; the sender's buffer is emptied. `[source: https://developer.chrome.com/blog/transferable-objects-lightning-fast]`
- **Shared memory is not available on GitHub Pages.** `SharedArrayBuffer` needs COOP and COEP response headers; GitHub Pages cannot set them (the request thread's only official-sounding reply, 10 July 2023, says "No ETA at the moment", and people were still asking on 25 October 2026), and the workaround is a service worker that reloads the page. `[source: https://github.com/orgs/community/discussions/13309]`, workaround `[snippet]`. So plan on transferables. One TypeScript voxel engine does share chunk buffers across workers, which is the design this hosting rules out. `[source: https://dev.to/lucasdamianjohnson/how-i-made-multi-threaded-voxel-engine-in-typescript-1e8f]`
- **Spread main-thread work.** Any task over 50 ms is a long task. `scheduler.yield()` is in Chrome 129, Edge 129 and Firefox 142 and not in Safari; fall back to `setTimeout`. Yield against a deadline, not after every small job. `[source: https://web.dev/articles/optimize-long-tasks]`
- **Engines time-slice uploads.** Unity loads only an asset's header in one frame and "can stream the binary data to the GPU over subsequent frames" through a fixed ring buffer. `[source: Unity manual, async upload pipeline]` three.js offers `initTexture()` because waiting for first render "can cause noticeable lags due to decode and GPU upload overhead". `[source: https://threejs.org/docs/pages/WebGLRenderer.html]`
- **Shader warm-up.** Compile all shaders, then link all programs, then check; never query compile status unless the link fails, because "querying compile status is a synchronous call, which breaks pipelining". `KHR_parallel_shader_compile` gives a non-blocking completion query, is "Limited availability", and takes "the same total wall time". `[source: MDN best practices; https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile]` three.js's `compileAsync()` resolves "when the given scene can be rendered without unnecessary stalling due to shader compilation". `[source: three.js docs]`
- **Blocking calls to keep out of play.** `getError`, `getParameter`, `checkFramebufferStatus` and `readPixels` flush or finish and round-trip to the GPU process; "even basic requests can take as long as 1ms". `[source: MDN best practices]`
- **A shipped procedural browser game.** Slow Roads generates the road's midline "far ahead of the player's arrival" so the detail can be scheduled, spreads "the heavy computation over a period of time", pools and recycles old pieces, pre-allocates everything used in the loop because small allocations "snowball" at 60 Hz, and does not use workers yet. Its first environment takes 3.2 s on average; 52% of players hold above 55 fps. `[source: https://web.dev/case-studies/slow-roads]`
- **Other browser voxel projects** do all chunk meshing in a worker, or keep it on the main thread and cap the chunks meshed between frames. `[snippet]`
- **Compressed formats.** Meshopt's vertex codec decodes at 3 to 6 GB/s and gets 2 to 4 times over already-quantised data; its index codec reaches about 1 byte a triangle. `[source: https://github.com/zeux/meshoptimizer]` gltfpack does not support Draco and its meshopt output needs a WebAssembly decoder loaded. `[source: https://meshoptimizer.org/gltf/]` PNG, JPEG and WebP all expand to full size on the GPU (a 4096 square with mipmaps is 90 MB) while KTX2 with Basis stays 4 to 8 times smaller and uploads 4 to 8 times faster. `[source: https://www.donmccurdy.com/2024/02/11/web-texture-formats/]`
- **Phones.** WebGL has no call to ask how much video memory exists; budget low and handle `webglcontextlost`. `[source: MDN best practices]` iOS Safari long warned "Total canvas memory use exceeds the maximum limit (384 MB)"; the bug was closed as fixed in June 2023. `[source: https://bugs.webkit.org/show_bug.cgi?id=195325]` Reports from 2025 describe context loss on iOS 18 during buffer uploads on iPhone 11 and 12 Pro but not 13 Pro or 14 Pro. `[snippet: WebKit bug reports]` The earlier notes give 100 to 200 draw calls as the low-end phone target.

### Options for this game `[inferred from the repo unless marked]`

**A. As today.** Random seed at entry, synchronous build at full black, one upload. Simple; stalls the page for the whole build; the stall grows with D-rank sizes and on phones.

**B. Build ahead in the Worker (recommended first step).**
- Choose the seed when the gate becomes likely, not when it is entered: on walking into a rank's room, or for the gate whose arch the player is nearest. Nothing about a run depends on the seed being drawn late. `[repo: enterCave draws it as a default argument]`
- The generators already load in a Worker: the host copy is files `01` to `06`, which hold `genWorld`, `genSewer`, `genGrove` and `cutPieces`, and `cutPieces` "touches `R` nowhere". `[repo: CLAUDE.md, world.md]` A solo page can start the same source as a build worker.
- What crosses the boundary must be data: `pos`, `col`, `mat`, the field `F`, water `Wt`, pieces, nodes, edges, spawns, lights. The world's functions (`fieldAt`, `los`, `route`, `resolve`, `addRock`) are closures and cannot be posted, so `fieldFns` has to be rebuilt on the page from the transferred arrays. That is the one refactor: each generator returns plain data, and one function on each side wraps it. "Every world generator returns the same shape" helps: one wrapper serves all four. `[repo rule; inferred work]`
- Entry then costs a transfer (milliseconds), the wrap and the upload.

**C. Late visible sets (recommended with B).**
- The `sees` lists are what make the build slow, and the picture is correct without them: with no list, draw every piece inside `w.cut` and the view. For the sewer that worst case is measured, 54,200 triangles for a full turn, under the 81,835 cap. `[repo: sewer.md]` For the big cave and the Grove the same figure is not in the notes and must be measured before relying on it.
- So: the worker returns layout and mesh first (the host's build without sight lines is 60 to 120 ms in Node `[repo]`), the player enters, and the worker then posts each piece's `sees` as it finishes, nearest the start first. A piece with no list yet uses the distance rule.
- The co-op host already runs without `sees` and the checksum ignores them `[repo: coop.md]`, so this changes nothing on the wire.

**D. Sliced upload.**
- Allocate each buffer at full size once, then `bufferSubData` piece ranges over several frames, start room first, a millisecond or two a frame; `drawWorld` skips pieces not yet uploaded. Pieces are already contiguous ranges of one buffer. `[repo: src/02_gl.js drawWorld]`
- Needed only if a 13 MB upload proves to hitch on a phone or if option E is taken. Under a black fade one upload is fine. Unmeasured.

**E. Streaming by rooms (later, if gates grow).**
- Build the whole graph and field up front: it is cheap, and collision, routes, spawns and co-op all need it. Mesh and dress each piece only when the player is within a room or two of it along the graph, in the worker, and free pieces far behind.
- This needs each piece's dressing to draw from its own stream, `rng(hash(seed, piece))`, in place of one stream consumed in a fixed order. That restates the rule "seeded generators draw in a fixed order" per piece and resets every gold hash once.
- Memory stays bounded and entry time stops growing with gate size. It is the largest change of the five.

**F. Shader warm-up.** Two lit programs and the effects program exist today `[repo]`. If material bands or a vertex-lit variant multiply the programs, compile and link them all at page load, poll with `KHR_parallel_shader_compile` where present, and draw one hidden triangle with each before the menu shows, so no first use lands in a fight.

**G. Asset formats.** With kits baked into the page as quantised arrays (section 2), none of Draco, meshopt or KTX2 is needed: there are no textures, and a library of 200 props at a few hundred triangles each is one or two megabytes before the host's gzip or Brotli. `[inferred, arithmetic]` Each of the three would add a WebAssembly decoder to a page that today has no dependencies.

### Co-op: agreeing on the world

- **What holds today.** Same seed, same code (a host refuses another `COOP_BUILD`), and a checksum over mesh positions. `tests/coop-caves.mjs` compares Node, Chromium, Firefox and WebKit by checksum on one machine. `[repo: coop.md]`
- **The risk.** The generators call `Math.sin`, `Math.cos`, `Math.atan2`, `Math.hypot` and `Math.pow` (counted in `src/03*.js`: for example 12 `sin`, 8 `cos` and 15 `hypot` in `03_world.js`). `[repo]` "Many Math functions have a precision that's implementation-dependent... Even the same JavaScript engine on a different OS or architecture can give different results!" `[source: MDN, Math]` Rapier's JavaScript guide gives the same warning for its otherwise deterministic physics: `Math.sin` and `Math.cos` "may give different results on different platforms". `[source: https://rapier.rs/docs/user_guides/javascript/determinism/]` V8 uses its own fdlibm port, Firefox moved toward fdlibm in 2021, and a Mozilla bug counted at least seven distinct results on Android; a Codeberg issue on a physics project found Node and Chrome hashing differently over 20,000 `sin` and `cos` samples while `Math.sqrt` agreed. `[snippet]`
- The repo's test covers four engines on one CPU and OS. A phone joining a laptop is not covered. The failure is safe (the page refuses the world) but it would lock that pairing out of co-op. `[inferred]`
- **Fix 1, own trigonometry in the generators.** Write `sin`, `cos`, `atan2`, `hypot` and `pow` for `01_math.js` from add, multiply, divide and `Math.sqrt` only, which IEEE 754 defines exactly, and use them in every generator. One reset of the gold hashes. This is the standard answer for seeded worlds. `[inferred; Rapier's page for the principle]`
- **Fix 2, send the layout.** On a checksum mismatch the host sends the field and graph and the page meshes from them. A field is one float per square metre, so tens to a few hundred kilobytes, to be checked against the relay's message cap. More code, and it hides the divergence instead of removing it. `[inferred]`
- **With B and C** nothing changes: the page still builds the same mesh, only on another thread, and `sees` was never in the checksum.
- **With E** the checksum must move from the mesh to the layout (field and graph), since the mesh no longer exists whole at entry. The host never draws, so it could then skip meshing altogether. Only what is in the field has to agree across players; dressing that blocks nothing could differ without harm, though keeping it seeded costs nothing. `[inferred]`

### Gaps
- No measurement exists of build time, upload time or worker start-up on a phone.
- No source gave a per-frame millisecond budget for `bufferSubData`; the one or two milliseconds above is a starting guess.
- The no-`sees` triangle count for the big cave and the Grove is not in the notes.
- JavaScriptCore's current maths library behaviour was not confirmed from a source.

---

## 5. Shipped games that look detailed on a small budget

- **Angry Birds Go! (Exient, mobile, 2013).** Initial download capped at 100 MB, four APIs and "countless handsets". Environments assembled from a library of assets; a hand-split potentially visible set; lighting and albedo baked into vertex colour; far sections drawn in one call with "no texture samples, just a fog algorithm"; faces never seen from the route removed at build time (10 to 20% fewer); a shader LOD index of 1 to 4 per device; per-scene uniforms compiled in as constants. `[source: Simon Benge, "Technology Driving Angry Birds Go!", SIGGRAPH 2015 talk notes, community.arm.com]`
- **Slow Roads (anslo, browser, three.js).** Endless generated scenery: simple procedural geometry, detail from custom shaders, tiles at several levels of detail with full detail only in "the narrow corridor directly flanking the route", generation scheduled ahead and spread over frames, pooled pieces, no allocation in the loop, user settings for the measured bottlenecks. `[source: https://web.dev/case-studies/slow-roads]`
- **Cartoon Castle 3D (keaukraine, WebGL demo and Android live wallpaper).** Kenney kit assets, 95,000 triangles, no textures on static geometry, a 32-colour palette by uniform, two merged static meshes, linear vertex fog, one 2048 shadow map updated at half rate, 2.2 MB download, 90 fps on a Pixel 7a. An app, not a game, but the closest published match to this game's constraints. `[source: https://dev.to/keaukraine/stylized-castle-webgl-demo-1k29]`
- **Savanna Sam (browser, Steam and Android, three.js).** Blender to Draco-compressed GLB, a modified toon shader, cascaded shadows and a two-level LOD swap. No numbers given. `[source: https://discourse.threejs.org/t/3d-action-browser-game-made-with-three-js-savanna-sam/81902]`
- **Not usable:** Narrow One's interview covers only that it runs on three.js with levels built in Blender `[source: https://poki.com/blog/pelican-party-creators-of-narrow-one]`; the RuneLite GPU pages and the 117 HD repository page say nothing about how Old School RuneScape stores or lights its geometry `[source]`; HDOS's blog lists point lights, bloom, distance fog and extended view distance as what makes that client look better, without method. `[source: https://hdos.dev/dev-blog/blog-introduction]`

The common thread across the first three: static geometry merged into few draws, colour and light in the vertices, fog doing the far distance, visibility decided ahead of time, and no texture reads where vertex colour will do. This game already has four of those five; the missing one is light and occlusion in the vertices. `[inferred]`

---

## 6. Sources

Kits
- https://kaylousberg.itch.io/kaykit-dungeon-remastered
- https://kaylousberg.itch.io/halloween-bits
- https://kaylousberg.itch.io/furniture-bits
- https://kaylousberg.itch.io/kaykit-forest
- https://kaylousberg.com/game-assets
- https://quaternius.com/ and its pack pages: fantasypropsmegakit, stylizednaturemegakit, ultimatestylizednature, ultimatemodularruins, modulardungeon, medievaldungeon, medievalvillagemegakit (all under https://quaternius.com/packs/)
- https://kenney.nl/assets/modular-dungeon-kit, /graveyard-kit, /nature-kit, /furniture-kit, /mini-dungeon, /castle-kit and https://kenney.nl/support
- https://poly.pizza (searches for mushroom, skull, sewer, pipe, bookshelf, stalagmite; model page https://poly.pizza/m/A2rwQyfqYG)
- https://simlo.itch.io/modular-sewer-assets
- https://zerinlabs.itch.io/retro-dungeons-the-sewers
- https://tillion.itch.io/psx-sewer-pack
- https://venturon.itch.io/dungeon-catacombs-3d
- https://3mrys.itch.io/low-poly-stylized-mushrooms
- Refused (403): https://opengameart.org/content/low-poly-mushroom-kit, https://opengameart.org/node/186811

Techniques
- https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- https://0fps.net/2013/07/03/ambient-occlusion-for-minecraft-like-worlds/
- https://iquilezles.org/articles/fog/
- https://iquilezles.org/articles/biplanar/
- https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html
- https://doc.babylonjs.com/features/featuresDeepDive/lights/clusteredLighting
- https://developer.playcanvas.com/user-manual/graphics/lighting/clustered-lighting/
- https://docs.imgtec.com/starter-guides/powervr-architecture/html/topics/rules/do-not-use-discard.html
- https://developer.android.com/games/optimize/geometry
- https://en.wikipedia.org/wiki/Potentially_visible_set

Out of sight
- https://developer.chrome.com/blog/transferable-objects-lightning-fast
- https://github.com/orgs/community/discussions/13309
- https://web.dev/articles/optimize-long-tasks
- https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile
- https://threejs.org/docs/pages/WebGLRenderer.html
- https://docs.unity.com/en-us/engine/current/manual/materials-and-shaders/textures/texture-loading/loading-textureand-mesh-data-introduction/data
- https://github.com/zeux/meshoptimizer and https://meshoptimizer.org/gltf/
- https://www.donmccurdy.com/2024/02/11/web-texture-formats/
- https://bugs.webkit.org/show_bug.cgi?id=195325
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math
- https://rapier.rs/docs/user_guides/javascript/determinism/
- https://dev.to/lucasdamianjohnson/how-i-made-multi-threaded-voxel-engine-in-typescript-1e8f

Shipped work
- Simon Benge (Exient), "Technology Driving Angry Birds Go!", SIGGRAPH 2015 notes: https://community.arm.com/cfs-file/__key/communityserver-blogs-components-weblogfiles/00-00-00-20-66/siggraph2015_2D00_mmg_2D00_simon_2D00_notes.pdf
- https://web.dev/case-studies/slow-roads
- https://dev.to/keaukraine/stylized-castle-webgl-demo-1k29
- https://discourse.threejs.org/t/3d-action-browser-game-made-with-three-js-savanna-sam/81902
- https://poki.com/blog/pelican-party-creators-of-narrow-one
- https://hdos.dev/dev-blog/blog-introduction
