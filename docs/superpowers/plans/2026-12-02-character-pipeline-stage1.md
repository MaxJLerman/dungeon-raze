# Character pipeline, Stage 1: foundations and a rigged Tanker

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Tanker is drawn as a rigged, textured body that plays clips in step with the simulation, a dev switch draws every upright enemy as a rigged stand-in, and the frame test can measure both on the owner's phone against the baseline of 2026-12-02.

**Architecture:** A Node asset step (`frontend/tools/assets/`, run by hand) turns the raw packs into committed glTF binaries under `frontend/assets/`, all on one house skeleton. The page fetches them when a rigged figure is first drawn. A skinned variant of the lit program draws them from a joint-matrix texture, and a clip player that is a pure function of the simulation's state poses them. The block figure is kept: it is still posed every frame, it supplies the fallback pose and the read-back nodes, and it is what is drawn whenever files are missing or the `figures` setting says `blocks`.

**Tech Stack:** The game's own JavaScript (`frontend/src/*.js` in one scope, no imports, no run-time dependency), WebGL2, `frontend/build.mjs`, Playwright through `frontend/test.mjs`, Node. The asset step alone uses npm dev dependencies (glTF-Transform, meshoptimizer and sharp are expected; the builder chooses).

**Spec:** `docs/superpowers/specs/2026-12-01-character-pipeline-design.md`, sections 1 to 4, 6 (the Tanker's row), 9 to 14, and Stage 1 of section 12.

## Global Constraints

- Read the notes file of every system before editing it (`CLAUDE.md`, "Read before you change code"): `characters.md` and `rendering.md` for all of it, `player.md` for the pose code, `dev-menu.md`, `enemies.md` for the crowd, `coop.md` for the host copy.
- `node frontend/build.mjs` after every source change. All `frontend/src/*.js` share one scope: declare a name once across `frontend/src/` (grep for a new name before adding it).
- The host copy is the files matching `^0[1-46]`. No rig, loader, clip or figure code goes in them. New page code lives in `frontend/src/07h_clip.js`, `frontend/src/07i_gltf.js`, `frontend/src/07j_skin.js` and `frontend/src/07k_rig.js`. The only edits to host-copy files are the ones this plan names (`02_gl.js`, one field in `06_game.js`).
- The game's run-time code has no dependency. Only `frontend/tools/assets/` may import npm packages, and every one is pinned to an exact version in `package.json`.
- Fights play exactly as today: no move's timing, reach or damage changes. Nothing changes on the co-op wire and `COOP_V` stays. `t22`'s hashes stay.
- With `figures` at `blocks` the page draws exactly what it draws today and requests nothing from `frontend/assets/`. A release build defaults to `blocks`.
- Existing test scripts run with `blocks` and are not edited, except where this plan names one.
- Raw packs are never committed. Every source file is CC0 and is listed in `frontend/tools/assets/sources.json`. `.superpowers/model-gallery/` is read-only reference: read its pages, never import from them, and do not touch port 8765.
- Budgets (spec section 9, all guesses): a player's body 16,000 triangles and 53 joints with 1024 px textures; a stand-in 3,000 triangles near and 800 far with 23 joints and one 512 px image; 12 near enemies; 3 MB for the Tanker's first download; 12 MB for all of `frontend/assets/`.
- Nothing outside `frontend/src/dev/` names anything declared there. Core reads `DEV` only where `dev-menu.md` lists, and this plan adds two places: `figsOn` and the crowd branch of `render`.
- Notes go in the same commit as the code they describe. Screenshots are the only check on looks: take them and look at them.
- Commits carry no `Co-Authored-By` or `Claude-Session` trailer. Never write a plain plaque code anywhere.
- The pre-commit hook refuses a commit unless `gh`'s active account is MaxJLerman (`gh auth switch --user MaxJLerman`).
- Do not push or deploy.

## Review Focus

1. **A file that does not arrive** (a 404, a cut-off file, a manifest entry with no file). The figure stays a block figure, the file is asked for once in the page's life, and no frame throws. Test in Task 5 (`ASSETS`) and Task 7 (the figure).
2. **A class changed mid-run.** After `setClass` the new class's figure is drawn (rigged if it has a look, blocks if not), going back to the Tanker is rigged again at once, and no mesh or texture is uploaded twice. Test in Task 7.
3. **More rigged figures in a frame than the joint texture has rows** (256). The extra ones are drawn as block figures, never with another figure's joints. Test in Task 5 (`SKIN.queue` returns `false`) and Task 9.
4. **A clip asked for at a time that is not a time**: a move with `wind` 0, a time past the end, a negative time, `NaN`. `clipTime` and `clipSample` return a finite pose inside the clip. Test in Task 6.
5. **A pose applied twice.** `posePlayer` tilts and lifts the block root for a death; a death clip lies the body down as well. A state on a clip takes the block root's place, facing, scale and water sink only. Test in Task 8.

---

### Task 1: The page is tested over http, and the `figures` setting

**Files:**
- Modify: `frontend/test.mjs`, `frontend/build.mjs`, `frontend/src/06_game.js` (`OPT`), `frontend/src/09_main.js` (boot, `DF`), `frontend/tests/t26-build.mjs`
- Create: `frontend/src/07k_rig.js`, `frontend/tests/t46.mjs`
- Notes: `docs/notes/characters.md`, `docs/notes/dev-menu.md`, the test table in `README.md`

**Interfaces:**
- Produces, `frontend/test.mjs`: serves `frontend/dist/` with `node:http` on a free port of `127.0.0.1` and opens `/index.html?figs=<FIGS>`. `FIGS` defaults to `blocks`; `FIGS=rigged` asks for rigged figures; `FIGS=default` adds no parameter. `FILE=1` opens `file://` as today. The route lets through `file:` and the server's own origin and aborts everything else. `window.__assetHits()` returns how many requests the page has made for a path starting `/assets/`.
- Produces, `frontend/build.mjs`: every build copies `frontend/assets/` to `frontend/dist/assets/` when `frontend/assets/` exists (so `npm run dev` and Pages serve it).
- Produces, `OPT.figs`: `null` (not chosen), `"rigged"` or `"blocks"`.
- Produces, `frontend/src/07k_rig.js`: `figsDefault(dev)` returns `"rigged"` when `dev` is truthy and `"blocks"` otherwise. `figsOn()` returns `(OPT.figs || figsDefault(DEV)) === "rigged"`. `figsFromUrl(search)` sets `OPT.figs` and calls `saveOpt()` when `search` holds `figs=rigged` or `figs=blocks`, and ignores any other value. Boot calls `figsFromUrl(location.search)` after the saved options are loaded.

- [ ] **Step 1: Write `frontend/tests/t46.mjs`** (mode `hub`), failing. Steps: `figsDefault(null) === "blocks"` and `figsDefault({}) === "rigged"`; under the harness's default `OPT.figs === "blocks"`, `figsOn() === false` and `__assetHits() === 0` after `DF.sim(1)`; `figsFromUrl("?figs=xyz")` and `figsFromUrl("")` leave `OPT.figs` alone; `figsFromUrl("?a=1&figs=rigged")` sets `"rigged"` and the saved options hold it; restore `"blocks"`; `location.protocol === "http:"`.
- [ ] **Step 2: Run it:** `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t46.mjs node frontend/test.mjs hub`. Expected: fails on `figsDefault`.
- [ ] **Step 3: Build the harness, the copy, the setting and the three functions.** Add `figsDefault`, `figsOn`, `figsFromUrl` to `DF`.
- [ ] **Step 4: Add to `frontend/tests/t26-build.mjs`:** after either build, `frontend/dist/assets/manifest.json` exists exactly when `frontend/assets/manifest.json` does.
- [ ] **Step 5: Run `t46` (passes), then every page script in `README.md`'s test table in its usual mode, one after another, and `DEVICE` runs of `t14` through `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`.** Expected: each ends `all passed`. A script that passed on `file://` and fails on http is a harness defect to fix here, not a script to edit. Also run `node frontend/tests/t26-build.mjs` and the `coop-*` scripts.
- [ ] **Step 6: Notes and commit.** `characters.md` gains "The `figures` setting" (the three values, the default rule, the address parameter, that no menu control exists yet) and "How tests open the page" (`FIGS`, `FILE`). `dev-menu.md` lists `figsOn` as a place core reads `DEV`.

```bash
git add -A && git commit -m "feat: the figures setting, and tests open the page over http"
```

### Task 2: A reader for the glTF binaries

**Files:**
- Create: `frontend/src/07i_gltf.js`, `frontend/tests/t48-gltf.mjs`

**Interfaces:**
- Produces: `gltfParse(buf)` where `buf` is an `ArrayBuffer`, returning

```js
{ joints: [{ name, parent /* index or -1 */, t: [x,y,z], r: [x,y,z,w], s: [x,y,z] }],  // the skin's joints, in the skin's order
  ibm: Float32Array /* joints × 16 */ | null,
  meshes: [{ name, tris,
             attrs: { POSITION, TEXCOORD_0, JOINTS_0, WEIGHTS_0 },   // each { data /* typed array view */, size, type /* GL enum */, norm }
             index: Uint16Array | Uint32Array,
             image: { bytes: Uint8Array, mime } | null }],
  clips: { [name]: { fps, frames, dur, rot: Float32Array /* frames × joints × 4 */, hip: Float32Array /* frames × 3 */ | null } } }
```

  It reads only what the asset step writes: one skin, triangle primitives with those four attributes in any component type glTF allows (passed through, never converted), one base-colour image per material held in a buffer view, and animations whose channels are joint rotations plus the `pelvis` translation, sampled on one shared, evenly spaced input. A clip's `rot` is dense (frame, then joint, then x y z w) whatever the output accessor's type. It throws an `Error` naming what it met on anything else: a bad magic number, a second skin, an extension in `extensionsRequired` other than `KHR_mesh_quantization` and `EXT_texture_webp`, a length that runs past the buffer.
- The file must load in Node as it stands (no DOM names at top level), so that Node tests can evaluate it.

- [ ] **Step 1: Write `frontend/tests/t48-gltf.mjs`** (Node, in the style of `frontend/tests/t26-build.mjs`). It evaluates `frontend/src/01_math.js` and `frontend/src/07i_gltf.js` in one `Function` and builds a tiny file in memory: two joints (`a`, and `b` its child at +1 Y), one triangle with all four attributes (positions as `Float32`, joints as `Uint8`, weights as normalised `Uint8`), a four-byte image, and one clip of three frames at 30 fps that turns `a` about Y by 0, 90 and 180 degrees. Checks: joint names, parents and `t`; `ibm.length === 32`; `tris === 1`; `attrs.WEIGHTS_0.norm === true`; `image.mime`; the clip's `frames === 3`, `dur` within 1e-6 of `2/30`, and frame 1 of joint 0 within 1e-4 of `(0, 0.70711, 0, 0.70711)`; a file cut ten bytes short throws; a wrong magic number throws.
- [ ] **Step 2: Run:** `node frontend/tests/t48-gltf.mjs`. Expected: fails, `gltfParse` is not defined.
- [ ] **Step 3: Write `gltfParse`.**
- [ ] **Step 4: Run it again (passes), then `node frontend/build.mjs && node frontend/tests/t26-build.mjs`** (the host copy still names nothing new).
- [ ] **Step 5: Commit.**

```bash
git add -A && git commit -m "feat: a reader for the game's glTF binaries"
```

### Task 3: The asset step: the house skeleton, bodies and textures

**Files:**
- Create: `frontend/tools/assets/build.mjs`, `frontend/tools/assets/sources.json`, `frontend/tools/assets/recipes.mjs`, `frontend/tools/assets/lib/skeleton.mjs`, `frontend/tools/assets/lib/body.mjs`, `frontend/tools/assets/lib/texture.mjs`, `frontend/tools/assets/lib/write.mjs`, `frontend/tools/assets/README.md`, `frontend/tests/t47-assets.mjs`
- Create (output, committed): `frontend/assets/manifest.json`, `frontend/assets/CREDITS.md`, `frontend/assets/tanker.<hash>.glb`, `frontend/assets/standin.<hash>.glb`
- Modify: `package.json` (dev dependencies at exact versions; script `"assets": "node frontend/tools/assets/build.mjs"`)
- Notes: `docs/notes/characters.md`

**Where the raw packs are.** The script reads from `--raw <dir>`, else `frontend/vendor/packs/` (`frontend/vendor/` is already git-ignored). On this machine make it a link: `ln -s ../.superpowers/model-gallery/assets frontend/vendor/packs`. The files this task reads, relative to that root:

- `quaternius-inbox/Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/Male_Ranger.gltf` (the house skeleton and the Tanker's outfit, with its `.bin` and the `T_Ranger_BaseColor.png` and `T_Regular_Male_Dark_BaseColor.png` beside it)
- `quaternius-inbox/Universal Base Characters[Standard]/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf` (the head and the hands)

**Interfaces:**
- Produces, `sources.json`: a list of `{ "path", "pack", "licence": "CC0-1.0", "from" }`, `from` being the address the pack's own licence or readme file gives (or `research_notes/Fullstack revitalisation/`). The script refuses to read a file that is not listed.
- Produces, `lib/skeleton.mjs`: `houseSkeleton(doc)` returns `{ names /* 53, tips dropped, file order */, parent, bindWorld /* rotation and position of each joint from the skin's inverse bind matrices */ }` from `Male_Ranger`; `rebind(doc, house)` rewrites a body so that each joint keeps its own position and takes the house orientation, with the inverse bind matrices and the children's offsets recomputed and vertices and weights untouched. Bind poses are read from inverse bind matrices, never from node transforms.
- Produces, `recipes.mjs`:

```js
export const BODIES = {
  tanker:  { parts: ["Male_Ranger"], head: "Superhero_Male_FullBody", hands: "Superhero_Male_FullBody",
             lods: { main: 16000 }, joints: "full", tex: 1024, hue: { to: 45 } },
  standin: { like: "tanker", lods: { near: 3000, far: 800 }, joints: "nofingers", tex: 512, atlas: true },
};
```

  `hue` is the gallery's `recolour` (`.superpowers/model-gallery/page/index.html:177`) ported: the cloth's dominant hue is moved to `to` degrees; skin tones are left alone. `45` is a first value for gold and is the builder's to adjust on screen in Task 7.
- Produces, a body file: one skin of the house joints in house order (53, or the 23 that are not finger joints for `"nofingers"`, their weights given to the hand and the fingers posed into a loose fist first); one mesh per material and per level of detail, named `<lod>` or `<lod>:<material>`; no normals, tangents or vertex colours; quantised attributes; base colour only, WebP, held in the file. `atlas: true` packs the materials' images side by side into one image and moves the UVs, so the body has one material.
- Produces, `frontend/assets/manifest.json`:

```js
{ v: 1, joints: [/* the 53 house names */],
  bodies: { tanker:  { file, bytes, joints: 53, hip /* rest height of pelvis, metres */, lods: { main: tris } },
            standin: { file, bytes, joints: 23, hip, lods: { near: tris, far: tris } } },
  clips: {} }
```

  A file's name is `<name>.<first 8 hex of the sha256 of its bytes>.glb`. A file no longer named by the manifest is deleted by the step.
- Produces, the command: `npm run assets` writes; `npm run assets -- --check` builds in memory and exits 1 naming each committed file that would change.
- Consumes: `gltfParse` (Task 2), in the test only.

- [ ] **Step 1: Write `frontend/tests/t47-assets.mjs`** (Node, reads only committed files, needs no raw packs). Checks: every file in `frontend/assets/` except `manifest.json` and `CREDITS.md` is named by the manifest and the other way round; each name's hash matches its bytes; `manifest.joints` has 53 names starting `root, pelvis, spine_01`; `gltfParse` reads each body, and its joint names are the manifest's in order (for `standin`, the manifest's with every name matching `/^(thumb|index|middle|ring|pinky)_/` left out, 23 in all); each level's triangles are at most its budget and at least half of it; every joint index is below the joint count and every vertex's weights sum to 1 within 2/255; each image is WebP; `bodies.standin` has exactly one image across both levels; every `licence` in `sources.json` is `CC0-1.0`; `CREDITS.md` names every `pack`; all of `frontend/assets/` is at most 12 MB.
- [ ] **Step 2: Run:** `node frontend/tests/t47-assets.mjs`. Expected: fails, no manifest.
- [ ] **Step 3: Write the step and run `npm run assets`.** Cut the head and the hands from the full body by joint weight (a triangle goes with the head when all three of its vertices are weighted mostly to `neck_01` or `Head`; hands likewise below the wrist) and leave the hands out if the outfit's arms already have them. Simplify after merging, so the budget covers the whole body.
- [ ] **Step 4: Check the rebind in Node, by hand, and record the numbers in `characters.md`:** for `Male_Ranger` and for `Superhero_Male_FullBody` (clavicle 2.5 degrees off before), every vertex's skinned rest position after `rebind` is within 0.1 mm of where it was, and every joint's bind orientation is the house one within 0.01 degrees.
- [ ] **Step 5: Run `node frontend/tests/t47-assets.mjs` (passes) and `npm run assets -- --check` twice (exits 0 both times: the output is deterministic).**
- [ ] **Step 6: Notes and commit.** `characters.md` gains "The asset step": what it reads and writes, the house skeleton, the two commands, how to fill `frontend/vendor/packs` on a fresh machine, and each output's measured triangles and bytes.

```bash
git add -A && git commit -m "feat: the asset step, and the Tanker's body and a stand-in on the house skeleton"
```

### Task 4: The asset step: clips

**Files:**
- Create: `frontend/tools/assets/lib/clips.mjs`, `frontend/tools/assets/marks.mjs`, `frontend/assets/core.<hash>.glb`, `frontend/assets/tankerclips.<hash>.glb`, `frontend/assets/zombie.<hash>.glb`
- Modify: `frontend/tools/assets/recipes.mjs`, `frontend/tools/assets/build.mjs`, `frontend/tools/assets/sources.json`, `frontend/tests/t47-assets.mjs`, `frontend/assets/manifest.json`, `frontend/assets/CREDITS.md`
- Notes: `docs/notes/characters.md`

**Sources**, relative to the raw root: `quaternius-inbox/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb`, `quaternius-inbox/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb` (the files without `_RM`), and `mesh2motion/human/animations/{strafe-left,strafe-right,walk-backwards}.glb` (24 fps, `EXT_meshopt_compression`, `Head` spelt `head`, one extra `head_leaf`).

**Interfaces:**
- Produces, `recipes.mjs`: `CLIPS`, one entry per output clip, `{ set, name, parts: [{ file, clip, from?, to? }], mirror?, loop? }`. `parts` are played one after another (so a strike and its recovery become one clip), `from` and `to` cut a take in seconds, `mirror` swaps left and right. First table:

| Set | Output clip | Source |
| --- | --- | --- |
| `core` | `stand` | made, not read: one frame, see below |
| `core` | `idle`, `walk`, `jog`, `sprint` (loops) | UAL1 `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop` |
| `core` | `strafe_l`, `strafe_r`, `back` (loops) | Mesh2Motion `strafe-left`, `strafe-right`, `walk-backwards` |
| `core` | `roll`, `hit`, `knock`, `death`, `consume` | UAL1 `Roll`, `Hit_Chest`, UAL2 `Hit_Knockback`, UAL1 `Death01`, UAL2 `Consume` |
| `tankerclips` | `sword_a`, `sword_b` | UAL2 `Sword_Regular_A` then `Sword_Regular_A_Rec`; `Sword_Regular_B` then `Sword_Regular_B_Rec` |
| `tankerclips` | `sword_c` | UAL2 `Sword_Regular_C` |
| `tankerclips` | `shield_idle`, `shield_block`, `shield_bash`, `shield_dash`, `shield_break` | UAL2 `Idle_Shield_Loop`, `Sword_Block`, `Shield_OneShot`, `Shield_Dash`, `Idle_Shield_Break` |
| `zombie` | `z_idle`, `z_walk` (loops) | UAL2 `Zombie_Idle_Loop`, `Zombie_Walk_Fwd_Loop` |

- Produces, `lib/clips.mjs`: `carry(source, clipName, house)` returns `{ fps: 30, frames, rot, hip }` on the house joints. For each frame and each joint, parents first: the joint's rotation in the source skeleton's own space (the product of joint locals from the skeleton's root joint down, leaving out any node above it such as `Armature`), times the inverse of the source's bind rotation for that joint, times the house bind rotation; the local rotation is that with the parent's result taken out. Source bind rotations come from the source file's inverse bind matrices. The source is sampled at 30 fps over its length (`frames = round(dur × 30) + 1`), so Mesh2Motion's clips are resampled, and a `STEP` track is held, not blended. Joints are matched by name without regard to case; a source joint with no house joint is dropped; the `root` joint's track is dropped. Finger tracks are dropped: fingers hold the loose fist of the stand-in in every clip. The pelvis's travel from its rest position is scaled by `house hip height / source hip height`.
- Produces, the `stand` clip: the house bind pose with each upper arm turned by the shortest rotation that lays the line from `upperarm` to `lowerarm` along -Y, and each thigh likewise along the line from `thigh` to `calf`. It is the pose that matches a block figure at rest.
- Produces, the manifest: `clips: { core: { file, bytes, hip, clips: { idle: { dur, frames, loop }, … } }, tankerclips: …, zombie: … }`. A clip file holds the 53 joints as nodes and one glTF animation per clip.
- Produces, `node frontend/tools/assets/marks.mjs <set> <clip>`: prints, for each frame of a committed clip, the speed in m/s of `hand_r` and `hand_l` on the house body. Task 8 sets hit marks from it.
- The worked reference for the carry is `.superpowers/model-gallery/page/clips.html` (it reads `skeleton.boneInverses`).

- [ ] **Step 1: Extend `frontend/tests/t47-assets.mjs`.** For every clip in the manifest: `gltfParse` finds it with 53 joints in house order, `frames === round(dur × 30) + 1`, every quaternion has length 1 within 1e-3, and a loop's last frame equals its first within 1e-3. In `stand`, `hand_r` lies within 0.03 m in X and Z of `upperarm_r` and below it, and the same on the left (compute joint positions from the Tanker body's rest offsets). `tanker` plus `core` plus `tankerclips` is at most 3 MB.
- [ ] **Step 2: Run it.** Expected: fails, no clips.
- [ ] **Step 3: Write `carry`, the joiner, the cutter, the mirror and `stand`, and run `npm run assets`.**
- [ ] **Step 4: Check the carry in Node, by hand, and record the numbers in `characters.md`.** For each of the three source skeletons (UAL1's, Mesh2Motion's, and `Female_Ranger.gltf` treated as a source), a made-up clip that holds the source in its own bind pose carries to the house bind pose: every joint's local rotation within 0.01 degrees of the house's. This is the test that catches the 6 to 12 degree errors the design measured.
- [ ] **Step 5: Run `t47-assets` (passes) and `npm run assets -- --check` (exits 0).**
- [ ] **Step 6: Notes and commit.** `characters.md` gains "Clips": the carry rule, the table above as built, each set's bytes.

```bash
git add -A && git commit -m "feat: the asset step carries clips onto the house skeleton"
```

### Task 5: The renderer draws a skinned, textured mesh

**Files:**
- Modify: `frontend/src/02_gl.js`, `frontend/src/07i_gltf.js` (add `ASSETS`), `frontend/src/07_render.js` (`render` calls `SKIN.flush()` just before `R.end()`), `frontend/src/09_main.js` (`DF`)
- Create: `frontend/src/07j_skin.js`, `frontend/tests/t50.mjs`
- Notes: `docs/notes/rendering.md`, `docs/notes/characters.md`

**Interfaces:**
- Produces, `R` (`frontend/src/02_gl.js`), a seam and nothing more:
  - `FS_LIT` gains a `#ifdef TEX` branch: `uniform sampler2D uTex; in vec2 vUV;` and the base colour is multiplied by `texture(uTex, vUV).rgb`. Without the define the shader's text is what it is today.
  - `R.gl` (a getter, `null` before `init`). `R.litProg(vs, defs)` returns `{ p, u }` built from the vertex source `vs` and `FS_LIT` with a `#define` for each name in `defs`.
  - `R.useProg(pr)` binds `pr`, or the world's lit program for `null`, writes the frame's uniforms to it the first time it is bound in a frame (the block `begin()` writes today, moved into one function both use) and the current trip values every time.
  - `R.drawNode(root, rim, pm)` and `R.placeNode(root, pm)` take an optional parent matrix, identity when left out.
  - `R.stats.figTris` and `R.stats.skinDraws`, set to 0 by `begin()`. They are the skinned share: a skinned draw also adds to `R.stats.draws` and `R.stats.tris`, so the frame test's Triangles and Draws stay whole-frame counts.
- Produces, `DF.render`: `render` joins `window.DF` (it is not there today), so a test can draw one frame with `G.manual` set.
- Produces, `ASSETS` (`frontend/src/07i_gltf.js`): `ASSETS.want(kind, name)` with `kind` `"body"` or `"clips"` returns `"loading"`, `"ready"` or `"failed"` and starts the fetch the first time (the manifest once, with `cache: "no-cache"`, then the file). A file that failed is never asked for again. On `file:` it returns `"failed"` and fetches nothing. `ASSETS.body(name)` returns `null` or `{ joints /* names */, parent, rest /* per joint t, r, s */, ibm, hip, nJ, lods: { [lod]: [skin meshes] } }`. `ASSETS.clips(set)` returns `null` or `{ [name]: clip }` (the shape `gltfParse` gives, plus `loop`). `ASSETS.pending()` is the number of fetches under way. `ASSETS.manifest` is the parsed manifest or `null`. Images are decoded with `createImageBitmap` (`colorSpaceConversion: "none"`, `premultiplyAlpha: "none"`).
- Produces, `SKIN` (`frontend/src/07j_skin.js`): `SKIN_MAX = 256`. `SKIN.mesh(parsedMesh, tex)` uploads one mesh and returns `{ vao, n, tris, tex }`, passing each attribute's type and `norm` through to `vertexAttribPointer` (position at location 0, UV at 4, joints at 5, weights at 6). `SKIN.tex(bitmap)` returns a texture (`SRGB8_ALPHA8`, mipmapped). `SKIN.queue(meshes, mats, nJ, rim, em)` copies `mats` (`nJ × 16` floats, each already world × joint × inverse bind) into the frame's next row and notes `R.tripV`; it returns `false` and queues nothing once `SKIN_MAX` rows are taken. `SKIN.flush()` uploads the rows used in one call, draws the queue grouped by mesh with the program from `R.litProg(VS_SKIN, ["TEX"])` and `uToon` 1, adds to the four stats, ends with `R.useProg(null)` and empties the queue.
- The joint matrices live in one `RGBA32F` texture 256 texels wide (four per joint) and 256 high (one row per figure in the frame), read with `texelFetch`.

- [ ] **Step 1: Record today's frames.** Before editing: in a throwaway script (in `$CLAUDE_JOB_DIR/tmp` or the task's own scratch folder, not the repo), with `G.manual = true` and `G.t` set to 5, render the hall and cave 99 and print the SHA-256 of `canvas.toDataURL()` taken in the same task as the render. Keep the two hashes.
- [ ] **Step 2: Write `frontend/tests/t50.mjs`** (mode `hub`, run with `FIGS=rigged`), failing. Steps: wait until `ASSETS.want("body", "tanker") === "ready"` (a step with `wait`, then a check); `ASSETS.body("tanker").nJ === 53` and `lods.main.length` is 2 or 3; queue the body in its rest pose (identity joint matrices times a translation to a spot in view in the hall) inside a `render` and find `R.stats.skinDraws === lods.main.length` and `0 < R.stats.figTris <= 16000`; `__assetHits()` is 2 (the manifest and the body); a manifest entry added by the test, `ASSETS.manifest.bodies.ghost = { file: "ghost.00000000.glb" }`, gives `"failed"` once its fetch ends, and a second `want` adds no request; with 256 rows queued the 257th `SKIN.queue` returns `false` and the frame still draws. Screenshot `rig-rest`.
- [ ] **Step 3: Run:** `node frontend/build.mjs && FIGS=rigged SCRIPT=$PWD/frontend/tests/t50.mjs node frontend/test.mjs hub`. Expected: fails, `ASSETS` is not defined.
- [ ] **Step 4: Build the seam, `ASSETS` and `SKIN`.**
- [ ] **Step 5: Run `t50` (passes) and look at `frontend/shots/rig-rest.png`:** the Ranger outfit in gold with a head and hands, standing in its rest pose, lit and fogged like the hall around it, no holes, no stretched triangles.
- [ ] **Step 6: Run the throwaway script again: both hashes are what they were.** Then `t9`, `t11`, `t22`, `t35` (the renderer's scripts) and `node frontend/tests/t26-build.mjs`.
- [ ] **Step 7: Notes and commit.** `rendering.md` gains the seam and the skinned program; `characters.md` gains `ASSETS` and `SKIN`.

```bash
git add -A && git commit -m "feat: the renderer draws skinned, textured meshes from a joint texture"
```

### Task 6: The clip player

**Files:**
- Create: `frontend/src/07h_clip.js`, `frontend/tests/t49-clip.mjs`
- Modify: `frontend/src/09_main.js` (`DF`)

**Interfaces:**
- Produces (all pure, no clock, no DOM, loadable in Node):
  - `Q`: `mul(o, a, b)`, `inv(o, a)`, `nlerp(o, a, b, k)` (shortest way round, normalised), `fromEuler(o, rx, ry, rz)` (the rotation `M4.trs` builds from the same three angles), `toMat(o, q, t, s)`.
  - `clipSample(clip, t, loop, rot, hip)` fills `rot` (`joints × 4`) and `hip` (3) by blending the two frames either side of `t`. A loop wraps; otherwise `t` is held inside `[0, dur]`. A `t` that is not a number reads as 0.
  - `clipTime(marks, wind, act, rec, t)` with `marks = [start, hit, end]` in the clip's seconds: `start + (hit - start) × t / wind` while `t < wind`, then `hit + (end - hit) × (t - wind) / (act + rec)`, held at `end`. A `wind` of 0 starts at `hit`.
  - `poseBlend(o, a, b, k)` blends two `rot` arrays joint by joint; `poseMask(o, a, b, mask)` takes `b` where `mask[j]` is 1 and `a` elsewhere.
  - `poseMats(body, rot, hip, rootM, world, skin)` fills `world` (`joints × 16`, each joint's world matrix: `rootM` times the chain of locals, the pelvis's rest position plus `hip × body.hip / clipHip` scaling done by the caller) and `skin` (`world × ibm`).

- [ ] **Step 1: Write `frontend/tests/t49-clip.mjs`** (Node; evaluates `frontend/src/01_math.js` and `frontend/src/07h_clip.js`). Hand-worked values, all within 1e-4 unless said:
  - `Q.fromEuler(0.3, -0.7, 1.1)` turned into a matrix equals the rotation part of `M4.trs(o, 0,0,0, 0.3,-0.7,1.1, 1,1,1)` within 1e-6.
  - A clip of 2 joints and 3 frames at 30 fps whose joint 0 turns about Y by 0, 90 and 180 degrees: at `t = 1/60` joint 0 is `(0, 0.38268, 0, 0.92388)`; at `t = -1` it is frame 0; at `t = 99` without loop it is frame 2; with loop, `t = dur + 1/60` equals `t = 1/60`; `t = NaN` is frame 0.
  - `clipTime([0.2, 0.5, 1.4], 0.16, 0.1, 0.32, t)`: `0 → 0.2`, `0.08 → 0.35`, `0.16 → 0.5`, `0.37 → 0.95`, `0.58 → 1.4`, `5 → 1.4`; with `wind` 0, `0 → 0.5`; every result is finite.
  - `poseBlend` of the identity and 90 degrees about Y at 0.5 is 45 degrees about Y, and the same when the second quaternion is negated.
  - `poseMask` with mask `[0, 1]` takes joint 0 from `a` and joint 1 from `b`.
  - `poseMats` on a body of two joints, the second 1 m above the first, with joint 0 turned 90 degrees about Z: joint 1's world position is `(-1, 0, 0)`, and a rest vertex at `(0, 2, 0)` bound to joint 1 lands at `(-2, 0, 0)` through `skin`.
- [ ] **Step 2: Run:** `node frontend/tests/t49-clip.mjs`. Expected: fails, `Q` is not defined.
- [ ] **Step 3: Write the file.**
- [ ] **Step 4: Run it (passes), then `node frontend/build.mjs && node frontend/tests/t26-build.mjs`.**
- [ ] **Step 5: Commit.**

```bash
git add -A && git commit -m "feat: a clip player that is a pure function of clip and time"
```

### Task 7: A rigged figure: the fallback pose, sockets and the draw

**Files:**
- Modify: `frontend/src/07k_rig.js`, `frontend/src/07_render.js` (the player's and the mates' draw, lines near 1222 and 1231), `frontend/src/09_main.js` (`DF`), `frontend/tests/t50.mjs`
- Create: `frontend/tests/t51.mjs`
- Notes: `docs/notes/characters.md`, `docs/notes/rendering.md`, `docs/notes/player.md`

**Interfaces:**
- Consumes: `ASSETS`, `SKIN`, `R.drawNode(root, rim, pm)`, `R.placeNode`, `Q`, `clipSample`, `poseMats`, `figsOn`.
- Produces, `RIG_LOOKS`: by class id, a list of looks (only look 0 exists in this project):

```js
RIG_LOOKS.tanker = [{
  body: "tanker", lod: "main", clips: ["core", "tankerclips"], sc: 1,
  sockets: { handR: { joint: "hand_r", at: [/* fist middle */] }, handL: { joint: "hand_l", at: [/* fist middle */] },
             armL: { joint: "lowerarm_l" }, armR: { joint: "lowerarm_r" }, headN: { joint: "Head" }, chest: { joint: "spine_01" } },
  gear() { /* returns { handR: Nd, armL: Nd, headN: Nd, chest: Nd }: the mace, the shield, the box helm with its crest and visor, the cape */ },
}];
```

- **A socket** is a joint and an origin. Its axes are the figure's own axes while the body stands in `stand`, so a socket named as a block node has that node's rest frame: gear built with the numbers `makePlayerFig` uses hangs the same way (the mace runs along `handR`'s +Z). The fist's middle is 0.09 m out along the hand's +Y and 0.03 m to the palm side (spec section 3).
- Produces, `rigDraw(f, ent, rim, draw)`: the one call that replaces `R.drawNode(f.root, rim)` (`draw` true) and `R.placeNode(f.root)` (`draw` false) for a player or a mate, after `posePlayer`. With `figsOn()` false, no look for `ent.clsId`, or the look's body or clip sets not `"ready"` (it calls `ASSETS.want` for each), it does exactly what the old call did and returns `false`. Otherwise, with `f.root.vis` true: `R.placeNode(f.root)`; the rig's root matrix is `f.root.m` scaled by the look's `sc`; the pose comes from `rigPose(f, ent, rig)`; `poseMats` fills the rig's matrices; each socket's world matrix is written into the block node of the same name (`f.handR.m` and so on), so every read-back through `R.nodePos` and `f.tips` follows the rigged body; and when `draw`, the body is queued with `rim` and the block torso's emissive (`f.torso.em`, so the hit flash and Fortress glow carry over) and each socket's gear is drawn with `R.drawNode(gear, rim, socketMatrix)`. If `SKIN.queue` returns `false` it draws the block figure. Returns `true`.
- Produces, `f.rig`, made the first time a figure is drawn rigged: `{ look, body, rot, hip, world, skin, gear, sock }`. Bodies, textures and meshes belong to `ASSETS` and are shared; a figure owns only its arrays and its gear nodes.
- Produces, `rigPose(f, ent, rig)`: in this task it calls `rigFallback` for every state.
- Produces, `rigFallback(f, rig)`: `RIG_BEND = { elbow: 0.25, knee: 0.15 }` (radians, guesses). Seven block nodes drive seven joints: `hips → pelvis`, `chest → spine_02`, `headN → Head`, `armR → upperarm_r`, `armL → upperarm_l`, `legR → thigh_r`, `legL → thigh_l`. A driven joint's rotation in figure space is the block node's rotation in figure space (the product of the block's local rotations from `hips` down, each from `Q.fromEuler` of its `r`) times that joint's figure-space rotation in `stand`. Every other joint keeps its local rotation from `stand`, with `RIG_BEND` added at `lowerarm_*` and `calf_*`. The pelvis's position is its `stand` position plus `(hips.p - [0, f.o.leg, 0]) × body.hip / f.o.leg`. The block root is not part of this: its matrix places the whole rig.
- The cape's gear node copies `f.cape.r` each frame.

- [ ] **Step 1: Add steps to `frontend/tests/t50.mjs`** (still `FIGS=rigged`, mode `hub`), failing. Make the player a Tanker and wait for its files. Then:
  - `G.player.fig.rig` exists after a `render`, `R.stats.skinDraws >= 2`, `R.stats.figTris` is the body's `main` triangles, and the block body is not drawn (`R.stats.tris` is higher than the same frame with `OPT.figs = "blocks"` by `figTris` less the block Tanker's own body parts, within the gear's triangles).
  - A block figure posed by hand with `f.armR.r[0] = -Math.PI / 2` and passed through `rigFallback` and `poseMats` (root at the origin, no yaw) has `hand_r` at least 0.4 m in front of `upperarm_r` (+Z) and within 0.15 m of its height; `f.legL.r[0] = -1` puts `foot_l` in front of `thigh_l`; with every block angle at rest the pose is `stand` within 1e-4, apart from the elbows and knees.
  - Every matrix in `f.rig.skin` is finite after a `render` in each of: `free`, `attack` with each of `t1`, `t2`, `t3`, `tbash`, `trush` at `t` of 0, `wind`, `wind + act` and the move's end, `dodge`, `guard`, `hit`, `held`, `gbreak`, `heal`, `execute`, `dead`.
  - After a `render`, `R.nodePos(f.handR)` is within 0.2 m of the rig's `hand_r`, and `R.nodePos(f.handR, 0, 0, 0.72)` is 0.72 m from `R.nodePos(f.handR)` within 1e-3 times the root's scale.
  - Review Focus 2: `setClass("assassin")` draws blocks (`skinDraws === 0`); `setClass("tanker")` is rigged on the next `render` with `__assetHits()` unchanged.
  - Review Focus 1: with `ASSETS.manifest.bodies.tanker.file` pointed at a missing file in a fresh page (a second run of the script with an environment variable the step reads, or a reload), the Tanker is drawn as blocks and no error is logged.
  - Screenshots at game distance in the hall: `rig-tanker-idle`, `rig-tanker-guard`, `rig-tanker-t1-hit`, `rig-tanker-dead`.
- [ ] **Step 2: Write `frontend/tests/t51.mjs`** (mode `hub`, run with `FILE=1`): with `OPT.figs = "rigged"` and the Tanker picked, after two `render`s `ASSETS.want("body", "tanker") === "failed"`, `G.player.fig.rig` is not set, `R.stats.skinDraws === 0`, the block figure is drawn, and no error is logged.
- [ ] **Step 3: Run both.** Expected: `t50` fails on `fig.rig`; `t51` fails or passes by accident, and passes for the right reason after Step 4.
- [ ] **Step 4: Build `RIG_LOOKS`, `rigDraw`, `rigPose`, `rigFallback` and the gear, and switch the three draw sites in `render` to `rigDraw`.**
- [ ] **Step 5: Run `t50` and `t51` (pass). Look at the four screenshots:** the body follows the block pose in every one (guard raises the shield arm, the strike swings the mace arm, death lies down), the helm sits on the head, the shield on the left forearm, the mace in the right fist, nothing floats, and the figure is the block Tanker's height within a head (set the look's `sc` and the recipe's hue until it reads as the gold Tanker; a hue change is `npm run assets` and a commit of the new files).
- [ ] **Step 6: Run `t6`, `t36` (player), `t9`, `t11`, `t22`, `t35` (renderer), `t27`, `t28` (co-op draws mates) and `node frontend/tests/t26-build.mjs`.**
- [ ] **Step 7: Notes and commit.** `characters.md` gains "A rigged figure" (`rigDraw`, the fallback's seven pairs, sockets and the read-back rule, what a figure owns). `rendering.md` and `player.md` say that the player's draw goes through `rigDraw`.

```bash
git add -A && git commit -m "feat: the Tanker drawn rigged, posed from the block figure, its gear on sockets"
```

### Task 8: The Tanker's clips

**Files:**
- Modify: `frontend/src/07k_rig.js`, `frontend/tests/t50.mjs`, `frontend/src/09_main.js` (`DF`)
- Notes: `docs/notes/characters.md`, `docs/notes/player.md`

**Interfaces:**
- Consumes: `clipTime`, `clipSample`, `poseBlend`, `poseMask`, `node frontend/tools/assets/marks.mjs`.
- Produces, `RIG_CLIPS.tanker`:

```js
{ loco:   { idle: "shield_idle", walk: "walk", jog: "jog", sprint: "sprint", strafeL: "strafe_l", strafeR: "strafe_r", back: "back" },
  states: { dodge: { clip: "roll" }, guard: { clip: "shield_block", upper: true }, hit: { clip: "hit", upper: true },
            gbreak: { clip: "shield_break" }, heal: { clip: "consume", upper: true }, dead: { clip: "death" } },
  moves:  { t1: { clip: "sword_a", marks: [a, b, c] }, t2: { clip: "sword_b", marks }, t3: { clip: "sword_c", marks },
            tbash: { clip: "shield_bash", marks }, trush: { clip: "shield_dash", marks } } }
```

  These are first choices. The builder may swap a clip or send a state to the fallback after looking at it, and writes down why. Each `marks` is `[start, hit, end]` in the clip's seconds, `hit` being the frame the weapon hand (the shield hand for the two shield moves) is fastest, read from `marks.mjs`.
- Produces, `RIG_FALLBACK.tanker`: the written list of what stays on the fallback pose, each with its reason. It starts as `parry` (no free clip), `held` (no free clip), `execute` (no free clip).
- Produces, `rigPose(f, ent, rig)`, now complete:
  - **Attack:** the move's entry, at `clipTime(marks, m.wind, m.act, m.rec, ent.t)`, so the clip's hit frame is on screen when the simulation's active window opens.
  - **A state with an entry:** its clip at the time in state. `upper: true` puts the clip on the joints from `spine_01` up and leaves the legs to locomotion.
  - **Otherwise:** locomotion. Idle runs on `G.t`. The moving clips share one phase, `ent.walk / (2π)` of a cycle, so the feet keep the simulation's own step. Walk, jog and sprint blend on `ent.speed` against the class's `walk` and `run`. With a lock held, the legs take `strafe_l`, `strafe_r` or `back` by the direction of travel against the facing, a diagonal blending the two neighbours.
  - **No entry:** `rigFallback`.
  - **A change of state or move** blends from the pose held at the change over `RIG_FADE = 0.08` seconds of `G.t` (a guess).
  - **Review Focus 5:** on a clip, the rig's root is the block root's place, yaw, scale and water sink, with the tilt and the lift `posePlayer` gave the block root left out. On the fallback the block root is used whole.
- Wading needs no layer for the Tanker: the walk phase already follows the slowed speed. Firing on the move and the two-handed weapon rule are Stage 2's.

- [ ] **Step 1: Add steps to `frontend/tests/t50.mjs`**, failing:
  - **The table.** The list is every move the Tanker can start (its chain from `cls.chain` following `next`, `cls.heavy`, `cls.dash`, its tool's move `trush`) as `attack:<id>`, plus the states `free`, `dodge`, `guard`, `parry`, `hit`, `held`, `gbreak`, `heal`, `execute`, `dead`. Each is in `RIG_CLIPS.tanker` or in `RIG_FALLBACK.tanker` and none is in both. The step prints the fallback list.
  - **Marks.** For each move entry: `0 <= start < hit < end <= dur` of its clip, and `clipTime(marks, wind, act, rec, wind) === hit`. The step prints, per move, the clip seconds played per second of the move (how much faster than made).
  - **The tip is where the hit is.** For each move, at the middle of the active window after a `render`, the mace's tip (`R.nodePos(f.handR, 0, 0, 0.72)`), or the shield's centre for `tbash` and `trush`, is in front of the player (its offset from the player dotted with the facing is positive) and no further than the move's `range + 0.5`.
  - **Death lies down once.** `dead` at the clip's end: every joint is above -0.1 m, `Head` is below 0.6 m, and the rig's root matrix has no tilt (its Y axis is world up).
  - **Feet keep step.** With the player moving at its `run` speed, the pose at `walk` phase `x` equals the pose at `x + 2π` within 1e-4.
  - **Layers.** `guard` while moving: the legs' rotations equal locomotion's, the arms' equal the block clip's.
  - Finite matrices in every state, as in Task 7 (the step already exists; it must still pass).
- [ ] **Step 2: Run it.** Expected: the new steps fail.
- [ ] **Step 3: Build the table and the rest of `rigPose`; set every `marks` from `marks.mjs`.**
- [ ] **Step 4: Run `t50` (passes), then take the contact sheet:** a step that, at game distance in cave 99's light, screenshots `sheet-tanker-<pose>` for idle, run, each of the five moves at wind-up, hit and recovery, guard, dodge, hit, flask and death. Look at every one. A hit frame must show the weapon at the end of its swing in front of the body; the shield must face forward in guard; nothing may clip through the shield arm badly enough to read as broken. Swap a clip, move a mark or send a state to `RIG_FALLBACK` where one fails, and say so in the notes.
- [ ] **Step 5: Run `t6`, `t36`, `t9`, `t22` and `node frontend/tests/t26-build.mjs`.**
- [ ] **Step 6: Notes and commit.** `characters.md` gains "Clips and moves": the table as built with its marks, the fallback list with reasons, the speed-up of each move, and how to add a clip for a move (the recipe Stage 2 will follow).

```bash
git add -A && git commit -m "feat: the Tanker plays clips fitted to its moves"
```

### Task 9: The stand-in crowd, and a frame test that can measure it

**Files:**
- Modify: `frontend/src/07k_rig.js`, `frontend/src/07_render.js` (the enemy loop, near line 1255), `frontend/src/09_main.js` (`frame`, `DF`), `frontend/src/dev/10_dev.js`, `frontend/tests/t26.mjs`
- Create: `frontend/tests/t52.mjs`
- Notes: `docs/notes/characters.md`, `docs/notes/dev-menu.md`, `docs/notes/enemies.md`

**Interfaces:**
- Produces, `frontend/src/07k_rig.js`: `RIG_UPRIGHT = new Set(["husk", "brute", "spit", "drowned", "ohusk", "obrute", "ospit", "warden"])`, `RIG_NEAR = 12`, `RIG_STAT = { near: 0, far: 0, posed: 0 }` (this frame's counts, for tests). `rigCrowdPick(list, cam)` marks the `RIG_NEAR` drawn upright enemies nearest the camera as near. `rigCrowd(e, near, frameNo, i)` draws `e` as the stand-in: body `standin` at level `near` or `far`, clip `z_walk` from set `zombie` at `G.t` plus a phase fixed by `i`, root `e.fig.root.m` (so the enemy's own scale applies), rim `e.fig.rim`. A far figure is posed only when `(frameNo + i) % 2 === 0` and otherwise queues the matrices it has. It returns `false` (and the caller draws the block figure) until the files are `"ready"` or when `SKIN.queue` is full.
- Produces, `render`: when `DEV && DEV.crowd && figsOn()` and the enemy's type is in `RIG_UPRIGHT` and it is not the dummy, `poseEnemy(e)` still runs, then `rigCrowd` draws it and `R.placeNode(e.fig.root)` keeps its read-back nodes placed. Everything else in the loop is as today.
- Produces, `frontend/src/dev/10_dev.js`: `DEV.crowd` (false), `devCrowd(on)`, a button `#devCrowd` reading `Stand-in crowd: on` or `off`.
- Produces, `R.stats.js`: the milliseconds the last call of `frame()` took (`performance.now()` at its start and end; not reset by `begin()`).
- Produces, the frame test: each row gains `figTris`, `skinDraws`, `jsMed` and `jsP95` (the median and 95th percentile of `R.stats.js` over the timed frames); the table gains the columns "Script ms" (`jsMed / jsP95`) and "Figure tris"; a row that saw no frames shows a dash for Triangles and Draws too; the last line adds `figures rigged|blocks, crowd on|off`. Before timing a scene with `figsOn()`, the test runs frames until `ASSETS.pending() === 0`, for at most 10 seconds.

- [ ] **Step 1: Write `frontend/tests/t52.mjs`** (mode `smoke`, `FIGS=rigged`) and add to `frontend/tests/t26.mjs`, failing. `t52`: enter cave 99 as the Tanker with `devCrowd(true)` and stand where `devFrameScene("cave")` stands; once files are ready, after a `render`: `RIG_STAT.near <= 12`; `RIG_STAT.near + RIG_STAT.far` equals the number of enemies with `e.vis` whose type is in `RIG_UPRIGHT`; over two consecutive renders `posed` sums to `2 × near + far` within 1; `R.stats.figTris <= 16000 + 12 × 3000 + RIG_STAT.far × 800`; `R.stats.draws` is lower with the crowd on than off (a block enemy is a draw per part, a stand-in is one). The same in the big cave (`devFrameScene("big")`) with `SKIN.queue` never returning `false` (Review Focus 3: count the block-drawn upright enemies, expect 0). With `devCrowd(false)` the frame's `skinDraws` is the player's alone. Screenshots `crowd-cave` and `crowd-big`. `t26`: a frame-test row has finite `jsMed` and `jsP95` and numeric `figTris` and `skinDraws`; the no-frames row shows dashes in Triangles and Draws; the last line of the table names the figures setting and the crowd.
- [ ] **Step 2: Run both.** Expected: fail on `devCrowd` and on `jsMed`.
- [ ] **Step 3: Build it.**
- [ ] **Step 4: Run `t52` and `t26` (pass). Look at the two screenshots:** every upright enemy is a walking stand-in at its own scale, the nearest are visibly finer, none is in its rest pose, and rats and other creatures are still their block selves.
- [ ] **Step 5: Run `t10`, `t11`, `t12`, `t24` (enemies), `t22`, `t31`, `node frontend/tests/t26-build.mjs` and `FIGS=rigged` runs of `t6` and `t10` (the rigged Tanker through the fight scripts: they must pass, and a step that reads a block arm's angle is moved to the socket and noted, as spec section 10 says).**
- [ ] **Step 6: Notes and commit.** `dev-menu.md` gains the crowd switch, the new columns and the crowd branch of `render` as a place core reads `DEV`. `characters.md` gains "The stand-in crowd". `enemies.md` says what the switch replaces and that Stage 3 makes it real.

```bash
git add -A && git commit -m "feat: a stand-in crowd of rigged enemies, and the frame test measures it"
```

### Task 10: The record, the rules and the measurement sheet

**Files:**
- Modify: `CLAUDE.md`, `README.md`, `docs/notes/characters.md`, `docs/notes/status.md`, `docs/superpowers/specs/2026-12-01-character-pipeline-design.md` (only where the build departed from it)

- [ ] **Step 1: Measure the budgets and write them down.** In `characters.md`, a table of budget against measured for: the Tanker's triangles, joints and texture sizes; the stand-in's two levels; bytes of each file; the Tanker's first download (the manifest, `tanker`, `core`, `tankerclips`, transferred sizes from a local run); all of `frontend/assets/`. Mark each as inside or over.
- [ ] **Step 2: Write the measurement sheet in `characters.md`**, under "The phone measurement": on the OnePlus 13 in Brave, `node frontend/build.mjs && npm run dev`, open `http://<this machine's address>:8000`, pick the Tanker, Dev menu, turn "Stand-in crowd" on, "Frame test", twice, the phone plugged in and not touched. The pass mark from the baseline of 2026-12-02: in each of the three scenes a median of at most 19.1 ms (16.6 × 1.15) and a 95th percentile under 33 ms. An empty table for the two runs with the columns the frame test now shows. A line saying what is read from "Script ms": the display caps the frame time at 16.6 ms, so headroom shows only there.
- [ ] **Step 3: Rules.** `CLAUDE.md`, "Rules of the build": `frontend/assets/` is committed, is written only by `npm run assets` from raw packs that never enter the repo, and is copied beside the page by every build; the game's run-time still has no dependency and `frontend/tools/assets/` may have them. Its table row for figures names the new files and scripts (`t46`, `t47-assets`, `t48-gltf`, `t49-clip`, `t50`, `t51`, `t52`). "Where the project stands" says the Tanker is rigged behind the `figures` setting and the published page still shows blocks. "Primitive-built characters" is left as it is (spec section 14: it changes when the default does). `README.md`'s test table gains the seven scripts. `status.md` gains the branch's record and moves Stage 1 from the backlog.
- [ ] **Step 4: The design.** Where the build departed from the spec (a clip swapped, a state on the fallback, a budget missed, the seam in `02_gl.js`), correct the spec's text in place and say so in the commit.
- [ ] **Step 5: Run the full list once more on the final tree:** `node frontend/tests/t26-build.mjs`, `t47-assets`, `t48-gltf`, `t49-clip`, `t46`, `t50` and `t52` with `FIGS=rigged`, `t51` with `FILE=1`, and `t6`, `t9`, `t22`, `t26`, `t35`. Then `npm run assets -- --check` (exits 0).
- [ ] **Step 6: Commit.**

```bash
git add -A && git commit -m "docs: Stage 1's record, the asset rules and the phone measurement sheet"
```

The phone measurement itself is the owner's step. Its numbers go into the table of Step 2, and Stage 2's plan is written after them (spec section 9).
