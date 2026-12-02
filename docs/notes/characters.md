# Characters: figures as the simulation sees them

## The room server holds no figure

Before this branch the co-op host copy built a drawn figure for every enemy (`makeEnemyFig`)
and the simulation read two values off it: its scale and its eye colour. Stage 0
of the character pipeline took the figure off the host. These are what the room
weighed before anything changed (`node --expose-gc tools/host-bench.mjs`), main at 43a1e24:

```
solo, small cave, at start       | enemies 47 | build 77 ms | step ms mean 0.028 p50 0.024 p99 0.101 max 1.836 | to each: 1045 B/s
two, big cave, start + 5 rooms   | enemies 188 | build 122 ms | step ms mean 0.350 p50 0.327 p99 0.585 max 2.631 | to each: 6405 B/s and 6485 B/s
10 more big-cave rooms: heapUsed +446.2 MB (44.6 a room), arrayBuffers +131.1 MB (13.1 a room), rss +604 MB
```

After the host copy leaves the figure files out (`^0[1-46]`, `build.mjs`) and `fig`
is `null` there, the same bench on the same machine (feat/figures-off-host, three
runs):

```
solo, small cave, at start       | enemies 47 | build 82 ms | step ms mean 0.029 p50 0.024 p99 0.109 max 2.094 | to each: 1045 B/s
two, big cave, start + 5 rooms   | enemies 188 | build 128 ms | step ms mean 0.359 p50 0.332 p99 0.651 max 2.482 | to each: 6170 B/s and 6484 B/s
10 more big-cave rooms: heapUsed +416.8 MB (41.7 a room), arrayBuffers +131.1 MB (13.1 a room), rss +555 MB
```

The other two runs gave solo p50 0.024 and 0.024 ms, two p50 0.334 and 0.346 ms, and
41.7 MB of heap a room each.

- Memory: a room is 2.9 MB of heap lighter (44.6 to 41.7 MB) and the host copy
  is 102 KiB of source smaller. Nearly all of that is the figure a room no
  longer builds; the wire is as it was.
- Step time: the same as before (p50 0.024 and 0.33 ms, against 0.024 and 0.327).

## The scale and the eye colour

- Each `EDEF` entry has `sc` (the figure's scale) and `eye` (`[r, g, b]`, the
  colour of the spark a hit or a death throws). The simulation reads `e.def.sc`
  and `e.def.eye`, never `e.fig`. The figure builders keep their own values and
  `tests/t45.mjs` holds the two together, in `EDEF`, `rankDefs("D")` and
  `coopTwoDefs()`.
- The derived tables are `Object.create` on the entry and `overgrow` spreads it,
  so they inherit both fields. Do not set them there.

## `fig` and `figFor`

- `fig` on a player or an enemy is an ordinary data property, set where the
  object literal is made: `makePlayer`, `setClass` and `makeEnemy` (`06_game.js`)
  write `fig: figFor("player", id)` or `fig: figFor("enemy", type)`. The two
  `cls` handlers (`06d_coophost.js`, `coopMateCls` in `07c_coopclient.js`)
  copy `n.fig` off the fresh `makePlayer(...)` they made.
- `figFor(kind, id)` is `FIGS ? FIGS[kind](id) : null`. `FIGS` (`let FIGS = null;`
  in `02_gl.js`, so it is declared before any user) holds the builders, `{ player:
makePlayerFig, enemy: makeEnemyFig }`, and `05_figures.js` sets it as its last
  line. Where that file is not loaded (the co-op host copy) `FIGS` stays `null`,
  so `figFor` and every `fig` there are `null`. **Only `figFor` reads `FIGS`**, and no
  file of `01` to `04` or `06` names a `05*` function: add a figure kind by adding
  a key to `FIGS`, not by naming a builder in the simulation.
- The simulation never reads `fig` (it reads `e.def.sc` and `e.def.eye`, above).
  Only the drawing code does, and that runs only on a page.
- `tests/t45.mjs` checks that an enemy is made with its figure and built once
  and that the property is plain data, and a class change. `tests/t26-build.mjs`
  checks the null `FIGS` (a room's enemies and players have no figure).

## Why `fig` is not an accessor

A first version made `fig` a getter built on the first read (`lazyFig`, an
`Object.defineProperty` per object). It gave every enemy and player its own
hidden class and made the host step about three times slower (solo p50 0.024 to
0.073 ms, two 0.327 to 1.145 ms), on the page as well. The host builds no figure
without it, so do not try it again.

## The `figures` setting

`OPT.figs` (`06_game.js`, saved whole with the other options) chooses what a
figure is drawn as. Its three values are `null` (not chosen), `"rigged"` and
`"blocks"`. The three functions live in `07k_rig.js`, page code only, and are on `DF`:

- `figsDefault(dev)` is `"rigged"` when `dev` is truthy and `"blocks"` otherwise.
- `figsOn()` is `(OPT.figs || figsDefault(DEV)) === "rigged"`. So a choice wins,
  and with none a dev build (`DEV` set, `dev-menu.md`) draws rigged figures and a
  release build blocks. **`figsOn` is the one place core reads `DEV` for this**
  and the later crowd branch of `render` is the other; nothing else asks.
- `figsFromUrl(search)` sets `OPT.figs` and saves when `search` holds `figs=rigged`
  or `figs=blocks`, and ignores any other value, an empty one included. `boot`
  calls it with `location.search` right after `loadOpt()`, so an address beats a
  saved choice and is saved in its turn.
- No menu control exists yet: only the address sets the choice. `loadOpt` reads
  `figs` back, accepting only `"rigged"` and `"blocks"` (any other saved value
  leaves `OPT.figs` as it was), so a choice made by an address is remembered by
  the page. Boot loads the saved options first and then the address, so the
  address wins over the saved value.
- With `blocks` the page requests nothing from `assets/`; `t46` holds that with
  `window.__assetHits()`.

## How tests open the page

`test.mjs` serves `dist/` with `node:http` on a free port of `127.0.0.1` (port 0,
so it never meets another server) and opens `/index.html?figs=<FIGS>`, because a
page on `file:` cannot fetch the model files of `assets/`. `build.mjs` copies
`assets/` to `dist/assets/` when the folder exists (and removes a stale
`dist/assets/` when it does not), so `npm run dev` and Pages serve it too.

- `FIGS` is `blocks` unless set: `FIGS=rigged` asks for rigged figures and
  `FIGS=default` adds no parameter, so `figsOn` follows `figsDefault`. Every
  existing script runs under `blocks` and is not edited.
- `FILE=1` opens `file://.../dist/index.html` as the harness did before. `t29` and `t30` assert
  what a page on `file:` does (co-op refused, the room screen's message), so they
  run with `FILE=1`; `t30-nogl.mjs` opens `file://` by its own code.
- The route lets through `file:` and the server's own origin and aborts the
  rest. `window.__assetHits()` is async in the page (a Playwright binding):
  `await` it. It counts the requests the server saw for a path under `/assets/`
  (a 404 too), which is how a script shows that nothing was asked for.
- The page now has an `http:` origin, so `devHost` and the co-op room screen see
  `127.0.0.1` and not a file. `tests/t26-build.mjs` checks that
  `dist/assets/manifest.json` is there exactly when `assets/manifest.json` is.

## The phone baseline

Stage 1 changes what a figure costs to draw, so the phone's frame times are taken
before it. The dev menu's frame test (`dev-menu.md`) does it: three scenes of
30 s each after 3 s to settle (the hall, the small cave and the big cave, each
cave from seed 99 with the player on the route node with the most enemies near
it), about 100 s in all.

To run it:

1. `node build.mjs && npm run dev`, on a machine on the same network as the phone.
2. Open `http://<this machine's address>:8000` on the phone (a private address,
   which `devHost` accepts), in landscape.
3. Dev menu, Frame test. Keep the screen on and the tab in front for the whole
   run: a hidden tab gets no frames and its row says so.
4. Copy the table and the pixel ratio, canvas size and build under it.

Conditions that change the numbers, so set them the same each time:

- The phone's auto-lock set to Never for the run. The test takes about 100 s
  and touching the screen to keep it awake steers the camera.
- Low power mode or battery saver off.
- Landscape, with hands off the screen.
- The same browser each time, with the tab in front.

Run it twice and write down both: enemies' timers are random, so the spread
between two runs is part of the baseline. A row marked "(paused)" or "(tab
hidden)" is thrown away and the test run again.

A build that holds the screen's refresh reads one refresh period (16.7 ms at
60 Hz) for every frame, so spare capacity does not show: a median at the refresh
period means "at least this fast", not "just this fast". Read the 95th
percentile and the triangles to see how near the limit it is; the shortest gap
shows which refresh cap was in force.

The cave scenes stand where the most enemies are within 25 m (walls ignored), a
spot fixed by the seed. The design named cave 99's heaviest view (81,835
triangles) and the cave row happens to read that number, but the Triangles
column is to be read against the spot, not against that figure.

### The baseline, 2026-12-02

The owner's OnePlus 13 in Brave, build `3a37f7c6`, pixel ratio
4, canvas 1188x540 (the page caps its own ratio at 1.5). The first table is
the day's third attempt; an earlier one had the hall and cave rows marked
"(paused)" and was thrown away.

| Scene | Median ms | 95th percentile ms | Shortest ms | Frames | Triangles | Draws | Enemies | Near |
| ----- | --------- | ------------------ | ----------- | ------ | --------- | ----- | ------- | ---- |
| hall  | 16.6      | 16.7               | 16.4        | 1809   | 11944     | 23    | 1       | 0    |
| cave  | 16.6      | 16.7               | 16.4        | 1809   | 81835     | 52    | 47      | 4    |
| big   | 16.6      | 16.7               | 16.4        | 1809   | 5233      | 103   | 142     | 7    |

How to read it:

- The phone held a 60 Hz cap in every scene without one missed frame: 1,809
  frames in 30 s is all of them, and the 95th percentile is the median. Cave
  99's heaviest view cost it nothing it could show.
- So this baseline says "at least 60", not how much is spare. A missed frame
  will show as a 95th percentile of 33.3 ms, never as 17 or 18, since a gap
  is a whole number of refreshes.
- Stage 1's pass mark against it (design, section 9) comes to: still 16.6 and
  16.7 in all three scenes with the stand-in crowd on.
- Triangles and draws are the last frame's and move with the fight: `big` read
  13,974 triangles and 238 draws in a headless run of the same scene. Do not
  compare those two columns between runs.
- To learn the spare capacity, Stage 1's frame test should also report the
  time spent inside each frame's own work (script time), which is not capped
  by the refresh. Time on the graphics chip cannot be read from a page on
  most phones.

A second run the same day. The owner paused once in the hall on purpose, the
row was marked "(paused)" as it should be, and it is left out:

| Scene | Median ms | 95th percentile ms | Shortest ms | Frames | Triangles | Draws | Enemies | Near |
| ----- | --------- | ------------------ | ----------- | ------ | --------- | ----- | ------- | ---- |
| cave  | 16.6      | 16.7               | 16.4        | 1808   | 81835     | 113   | 47      | 4    |
| big   | 16.6      | 16.7               | 16.4        | 1809   | 14809     | 239   | 142     | 7    |

The two runs agree to the frame: there is no spread to speak of at this load.

## The model reader

`gltfParse(buf)` (`src/07i_gltf.js`, page code only, not in the host copy) reads a glTF
binary (`.glb`) from an `ArrayBuffer`. It uses no DOM and no WebGL, so a Node test evaluates
it with `src/01_math.js` before it, as `tests/t48-gltf.mjs` does. It returns:

```js
{ joints: [{ name, parent /* index or -1 */, t, r, s }],   // the skin's joints, in the skin's order
  ibm: Float32Array /* joints x 16 */ | null,
  meshes: [{ name, tris, attrs: { POSITION, TEXCOORD_0, JOINTS_0, WEIGHTS_0 }, index, image }],
  clips: { [name]: { fps, frames, dur, rot, hip } } }
```

- An attribute is `{ data, size, type, norm, stride }`: a typed array of the accessor's own
  component type (`type` is the WebGL enum, `5126` for float), never converted. `data` is a
  view onto the file's buffer where its offset suits the type and a copy where it does not.
  **`stride`** is the buffer view's `byteStride` in bytes, or 0 when the elements are tightly
  packed (a stride equal to the element's size reads as 0). For a strided attribute `data`
  runs from the first element to the end of the last, so component `k` of element `i` is
  `data[i * stride / bytesPerComponent + k]` (with stride 0, `data[i * size + k]`), and
  `stride` and `type` pass straight to `vertexAttribPointer`. A stride smaller than the
  element or not a multiple of the component's size throws. Only a vertex attribute may be
  strided: a `byteStride` under the inverse bind matrices, an index or a clip throws. `index` is `Uint16Array` or `Uint32Array`. `image` is
  `{ bytes, mime }` (the bytes a view of the file) or `null` when the material has no
  base-colour texture. A mesh with several primitives gives one entry for each, with the
  mesh's name.
- The subset: one skin (a second throws; with none, every node is a joint, in file order),
  triangle primitives with those four attributes, one base-colour image in a buffer view per
  material (`texture.source`, else the `EXT_texture_webp` source), and animations of joint
  rotations (`FLOAT`, or normalised `SHORT` or `BYTE`) plus a translation on at most one
  joint, all channels on one shared, evenly spaced input, `LINEAR` or `STEP`. Anything else
  throws an `Error` that names it, as do a bad magic number, an extension in
  `extensionsRequired` other than `KHR_mesh_quantization` and `EXT_texture_webp`, and any
  length that runs past the buffer. Extra attributes are ignored.
- A clip's `rot` is `Float32Array` of frames, then joints, then x y z w, whatever the output
  type. A joint the clip does not drive holds its rest rotation (its node's `rotation`) in
  every frame. Samples are returned as stored, never resampled.
- **A clip of one frame** has no spacing to read a rate from, so it reads `fps` 30, `frames`
  1 and `dur` 0. The asset step always writes 30, so this is wrong only if another rate is
  ever written. Otherwise `fps` is `1 / spacing`, rounded when it is within 0.001 of a whole
  number, and `dur` is `(frames - 1) / fps`.
- **`hip` is travel, not position.** A file holds the translation track as glTF does, the
  joint's absolute local translation. `hip` is `Float32Array` of frames x 3: that track minus
  the rest translation of the joint it drives (its node's `translation`), so it is how far
  the joint has moved from rest. The reader takes whichever joint has a translation channel
  (it is `pelvis` in the real files) and does not look at its name; two joints with one
  throw. A clip with no translation channel has `hip` null.

## The asset library (`ASSETS`)

`ASSETS` (`src/07i_gltf.js`, below `gltfParse`, page code only) fetches the
files of `assets/` and holds them for the page's life.

- `ASSETS.want(kind, name)`, `kind` `"body"` or `"clips"`, returns
  `"loading"`, `"ready"` or `"failed"`. The first call for anything fetches
  `assets/manifest.json` (with `cache: "no-cache"`, once); each name's file is
  fetched the first time it is wanted once the manifest is in (names wanted
  while it comes are fetched when it arrives). The files are named by their
  hash, so they are fetched with the browser's default caching.
- **A file that does not arrive** (an HTTP error, a network failure), **does
  not parse** (`gltfParse` throws, an image will not decode) or **has no entry
  or no `file`** in the manifest is `"failed"` for the page's life, with one
  `console.warn` naming it (a warning, not an error: the harness fails a run on
  a logged error), and is never asked for again. A manifest that fails fails
  everything wanted, now and later. On `file:` `want` returns `"failed"` at
  once and fetches nothing, so a page opened from a file draws block figures.
- **A body that fails while loading frees what it made.** Every image decode is
  waited for together (`Promise.allSettled`), so a bad image never leaves a
  rejection unhandled (which would log an error); if any decode fails, or a
  texture or mesh upload throws, every decoded bitmap is closed and every
  texture and mesh the body made is deleted (`SKIN.free`) before it is marked
  `"failed"`. `SKIN.mesh` and `SKIN.tex` delete their own half-made objects
  when they throw.
- `ASSETS.body(name)` is `null` until `"ready"`, then `{ joints /* names */,
  parent /* Int16Array, -1 for the root */, rest /* per joint { t, r, s } */,
  ibm /* Float32Array, nJ x 16, a copy */, hip /* the manifest's */, nJ,
  map, hipJ, lods: { [lod]: [skin meshes] } }` (`map` and `hipJ` are in "The clip player"). A mesh named `main:cloth` goes in
  `lods.main`; the stand-in's are named `near` and `far`. Every mesh is
  uploaded by `SKIN.mesh` and every image by `SKIN.tex` once, before the body
  is `"ready"`: the Tanker's `lods.main` holds 5 meshes (cloth, arm skin,
  head, brows, eyes) of 15,999 triangles in all, and the stand-in's two levels
  share one texture (an image is decoded once per place in the file).
  Images are decoded with `createImageBitmap` (`colorSpaceConversion: "none"`,
  `premultiplyAlpha: "none"`). These belong to `ASSETS` and are shared by
  every figure that draws them.
- `ASSETS.clips(set)` is `null` until `"ready"`, then `{ [name]: clip }`, each
  clip as `gltfParse` gives it plus `loop` from the manifest. **The set's `hip`**
  (the pelvis rest height its clips were written for; a later task rescales
  pelvis travel by `body.hip / set.hip`) is on the same object under the key
  `ASSETS.HIP`, a `Symbol`: no clip's name can be it, and `Object.keys` and
  `for ... in` list the clips alone. Read it as `ASSETS.clips("core")[ASSETS.HIP]`.
- `ASSETS.pending()` is the number of fetches under way, each counted until
  its name is settled (`"ready"` or `"failed"`, so decoding and uploading
  count). `ASSETS.manifest` is the parsed manifest or `null`; tests add
  entries to it.

## The skinned draw (`SKIN`)

`SKIN` (`src/07j_skin.js`, page code only) uploads and draws skinned meshes;
the program and the joint texture are in `rendering.md`, "The skinned program".

- `SKIN.mesh(parsedMesh, tex)` uploads one mesh of `gltfParse`'s and returns
  `{ vao, n /* indices */, tris, tex, ix /* the index type */, bufs }`. Each
  attribute goes to `vertexAttribPointer` with its own `size`, `type`, `norm`
  and `stride` (position 0, UV 4, joints 5, weights 6): the bodies' positions
  are strided shorts, and reading them as packed would scramble the body. A
  mesh with no image gets a white 1 x 1 texture.
- `SKIN.tex(bitmap)` returns an `SRGB8_ALPHA8` texture, mipmapped.
- `SKIN.free(meshes, texs)` deletes meshes (vertex array and `bufs`) and
  textures made by the two above, never the shared white one.
- `SKIN.queue(meshes, mats, nJ, rim, em)` queues a figure for this frame:
  `mats` is `nJ x 16` floats, each joint's world x joint x inverse bind. There
  is **no bind pose with identity joint matrices**: the positions are
  quantised to the file's box and only the inverse bind matrices undo that.
  Returns `false`, queuing nothing, once `SKIN_MAX` (256) figures are queued.
- `SKIN.flush()` draws and empties the queue; `render()` calls it.

`tests/t50.mjs` (run with `FIGS=rigged` in `hub` mode) holds `ASSETS` and
`SKIN`: nothing asked of `assets/` before a body is wanted; the Tanker
`"ready"` with 53 joints and its five meshes; the rest pose (its own helper:
each joint's rest world from the `rest` locals down the `parent` chain, times
its inverse bind, premultiplied by a place beside the player) drawn with one
draw per mesh and 15,999 figure triangles; two requests (manifest and body); a
missing file, a file that is not a glTF binary and an entry with no file each
`"failed"` and asked for once (or never); a clip set with its loops and `HIP`;
each queued figure drawn under the trip it was queued under, the frame's trip
put back; the 257th `queue` refused with the frame still drawn; and two
bodies that fail while loading, served by a stand-in `fetch` from the Tanker's
own bytes (`badimg`, its images after the first zeroed past 16 bytes, so the
file parses and they do not decode; `meshfail`, the file whole with
`SKIN.mesh` made to throw on the third mesh), each `"failed"` with one warning,
no logged error or unhandled rejection, `pending()` back to 0, and every
texture, vertex array and buffer made deleted (none made for `badimg`; 5, 2
and 10 made and deleted for `meshfail`). The count of `main` meshes is read
from the committed file by the test. Look at
`shots/rig-rest.png`.

## The clip player

`src/07h_clip.js` (page code only, not in the host copy; no clock, DOM or GL, so
`tests/t49-clip.mjs` evaluates it in Node after `src/01_math.js`) turns a clip and a
time into joint rotations, blends and masks poses, and turns a pose into the matrices
`SKIN.queue` wants. A pose is a flat array of joints x 4 (x, y, z, w). Every function
writes into `o` and returns it. `clipSample`, `poseBlend`, `poseMask` and `poseMats`
allocate nothing per call (they run for every figure every frame).

- `Quat` (not `Q`: `Q` is a local in `03d_sewerdress.js` and `06c_coopwire.js`, and a
  name is declared once across `src/`): `mul(o, a, b)`, `inv(o, a)`, `nlerp(o, a, b, k)`,
  `fromEuler(o, rx, ry, rz)` and `toMat(o, q, t, s)`. Quaternions are `[x, y, z, w]`.
  **`mul` is the Hamilton product with `b` applied first**, the same as `qmul` in
  `tools/assets/lib/mat.mjs`. **`fromEuler` is `M4.trs`'s rotation**: Y, then X, then Z,
  as `Ry * Rx * Rz` (a test compares them). `toMat` is `M4.trs`'s layout, column-major,
  translate, then rotate, then scale (`t` and `s` optional). `nlerp` goes the shorter way
  round (a negated `b` gives the same result) and normalises. `o` may be an input of
  `mul`, `inv` and `nlerp`.
- `clipSample(clip, t, loop, rot, hip)`: the two frames either side of `t`, `nlerp`ed
  joint by joint; the joint count is `clip.rot.length / (frames * 4)`. A loop wraps `t`
  by `dur` (the clip is sampled whole: a loop's last frame closes it, see "Clips");
  otherwise `t` is held in `[0, dur]`. **`NaN` reads as 0.** On a clip that does not loop
  `+Infinity` is the last frame and `-Infinity` the first; on a loop either infinity reads
  as 0 (there is no phase to recover). **The wrap is clamped.** `t - floor(t / dur) * dur`
  can come out a rounding error below 0 (or above `dur`): `t = 0.19999999999999998` with
  `dur = 2/30` did, and read before the array (a `NaN` hip, a one-frame pop of every joint)
  until the result was clamped to `[0, dur]` after the wrap. The lower frame is kept in
  `[0, frames - 1]` and the upper is `min(lower + 1, frames - 1)`, whatever the rounding, so
  no index is outside the arrays (`t49-clip` sweeps 100,000 accumulated times and every
  multiple of `dur` up to 1000, an ulp either way). **A clip of one frame** (`fps` 30, `dur`
  0: `stand`) is frame 0 at any `t`, with no division by `dur`. `hip` is the clip's travel,
  interpolated; a clip with none (`null` or empty) gives zeros.
- `clipTime(marks, wind, act, rec, t)`: `marks = [start, hit, end]` in the clip's seconds.
  Before `wind` it runs `start` to `hit`, then `hit` to `end` over `act + rec`, held at
  `end`. A `wind` of 0 starts at `hit`; a `t` that is `NaN` or negative reads as 0, so the
  result is finite and in `[start, end]` for any `t`.
- `poseBlend(o, a, b, k)` `nlerp`s joint by joint; `poseMask(o, a, b, mask)` takes `b`
  where `mask[j]` is set (1) and `a` elsewhere. `o` may be `a` or `b`.
- `poseMats(body, rot, hip, rootM, world, skin)` fills `world` (each joint's world matrix,
  `rootM` times the chain of locals) and `skin` (`world * ibm`, what `SKIN.queue` takes).
  A joint's local is its rest translation and rest scale with the rotation from `rot`.
  **The joints may be in any order**: nothing in `gltfParse` puts a parent before its
  child (the skin's order is kept), so `poseMats` resolves a parent first by walking up,
  and throws on a body whose parents loop. `hip` is added to the rest translation of
  joint `body.hipJ`, already scaled by `body.hip / clipHip` by the caller (`poseMats`
  does no scaling). It does not read the joints' rest rotations: the clip carries every
  joint's rotation, an undriven one at its rest.
- **`map` and `hipJ`** are two fields `makeBody` adds to a body. A clip is written on the
  53 house joints in house order (`ASSETS.manifest.joints`), but the stand-in has 23 of
  them, and not the first 23 (the fingers sit between `hand_l` at 10 and `clavicle_r` at
  26). `body.map` is an `Int16Array` of `nJ`: each body joint's index in the manifest's
  list, by exact name (the Tanker's is the identity; the stand-in's `map[11]` is 26). A
  body joint the list lacks, or a manifest with no `joints` list, makes the body fail to load. `poseMats` reads joint `j`'s
  rotation at `rot[map[j] * 4]`, straight through when `map` is absent. `body.hipJ` is
  the body's index of `pelvis`, or -1 (the clip's `hip` belongs to the joint named
  `pelvis`; the parsed clip does not name it). Both are held by `tests/t50.mjs`.

## A rigged figure

`src/07k_rig.js` (page code only) draws a player's figure, and a co-op mate's, as a
rigged body. The block figure stays: `makePlayerFig` builds it, `posePlayer` poses it
every frame, its pose drives the rig, and it is what is drawn whenever the rig cannot be.

- **`RIG_LOOKS`**, by class id, a list of looks (only look 0 exists): `{ body, lod,
  clips, sc, sockets, gear() }`. Only the Tanker has one; every other class draws
  blocks. `clips` are the sets the look needs (`core`, `tankerclips`); `sc` scales the
  block root's matrix for the rig (1 for the Tanker: its hood top is 1.865 m, the block
  Tanker's head box top 1.882 m, and its fist middle hangs at 0.874 m against the block's
  0.877 m).
- **`rigDraw(f, ent, rim, draw)`** is the one call that replaces `R.drawNode(f.root,
  rim)` (`draw` true) and `R.placeNode(f.root)` (`draw` false) for a player or a mate,
  after `posePlayer`; `render` calls it at its three places. With `figsOn()` false, the
  figure hidden (`f.root.vis`), no look for `ent.clsId`, or the look's body or any clip
  set not `"ready"` (it calls `ASSETS.want` for each, every frame, so the files are
  fetched the first time the class is drawn) it does exactly what the old call did and
  returns `false`. Else: `R.placeNode(f.root)`; the rig's root is `f.root.m` times
  `sc`; `rigPose` fills the pose; `poseMats` the matrices; each socket's world matrix is
  written into the block node of its name; and, drawing, `SKIN.queue` takes the body with
  `rim` and the block torso's emissive (`f.torso.em`: the hit flash, the guard's parry
  glow and Fortress carry over; the gear's parts get the same added to their own) and
  each socket's gear is drawn with `R.drawNode(gear, rim, socketMatrix)`. If the queue
  is full it draws the block figure and returns `false`; else `true`.
- **What a figure owns**: `f.rig`, made the first time it is drawn rigged (`rigMake`):
  `{ look, body, meshes, rot, hip, world, skin, gear, sock, ... }`, its arrays and its
  gear nodes. The body, its meshes and textures and the clips are `ASSETS`'s and shared,
  so a class change (`setClass` builds a new figure) makes a new rig and uploads nothing
  (`t50` counts it). `rigDraw`, `rigPose` and `rigFallback` allocate nothing per frame.
- **The fallback** (`rigFallback(f, rig)`; `rigPose(f, ent, rig)` calls it for every
  state in this stage). Seven block nodes drive seven joints: `hips -> pelvis`, `chest
  -> spine_02`, `headN -> Head`, `armR -> upperarm_r`, `armL -> upperarm_l`, `legR ->
  thigh_r`, `legL -> thigh_l`. A driven joint's rotation in the figure is its block
  node's (the product of the block's local rotations from `hips` down, each
  `Quat.fromEuler` of its `r`, so the same turn `M4.trs` gives it) times that joint's
  own in `stand`; its local is that with its parent's taken out. Every other joint keeps
  its local from `stand`, with `RIG_BEND` (`elbow` 0.25, `knee` 0.15 radians, guesses)
  added at `lowerarm_*` (the forearm forward) and `calf_*` (the calf back), each a turn
  about the figure's X as the body stands (`inv(S) Rx S`, `S` the joint's turn in
  `stand`), so a raised block arm carries a bent elbow with it. The pelvis is its
  `stand` place plus `(hips.p - [0, f.o.leg, 0]) x body.hip / f.o.leg`, turned into its
  parent's frame (the root joint is turned -90 degrees about X). The block root is not
  part of the pose: its matrix places the rig, so the death's tilt and lift, the seize's
  move, the spin's yaw and the water's sink all carry over. With every block angle at
  rest the pose is `stand` exactly (`t50` holds it within 1e-4).
- **Sockets.** A socket is a joint and an origin (`at`, in the joint's own axes; the
  joint itself without it). Its axes are the figure's own while the body stands in
  `stand` (its matrix is the joint's world times `at`, times the joint's turn in
  `stand` undone), so a socket named as a block node has that node's rest frame and gear
  built with `makePlayerFig`'s numbers hangs as it did (the mace runs along `handR`'s
  +Z). The Tanker's: `handR` and `handL` at `hand_r` and `hand_l`, `at` the middle of
  the fist, 0.09 m out along the hand's +Y and 0.03 m to the palm side, which is the
  hand's -X on the right and +X on the left (the house's two hands have the same axes
  in `stand`; the fist's vertices average -0.024, 0.08 on the right and 0.025, 0.08 on
  the left); `armL` and `armR` at the elbows (`lowerarm_*`); `headN` at `Head` (the
  neck's top, not the head's middle as on the block); `chest` at `spine_02`, the joint
  the block chest drives, so the cape follows the chest's lean and twist.
- **The read-back rule.** Each socket's world matrix is written into the block node of
  the same name (`f.handR.m` and so on), so everything that reads a figure's nodes back
  through `R.nodePos` follows the rigged body: `f.tips` (the mace head's glow, 0.72 m
  along `handR`'s +Z), the grapple's line from `handR`, `drawVeil`'s lines and
  `drawMendFx`'s book (the Healer, which has no look yet). A node that is not a socket
  (`hips`, `legR`, `legL`, `book`) keeps the block figure's matrix, which
  `R.placeNode(f.root)` still works out.
- **The Tanker's gear** (`gear()`), code-built: the mace in the right fist (the block's
  numbers), the tower shield on the outside of the left forearm with its gold boss (its
  middle 0.12 m below the elbow, at the height the block's hung), a closed box helm over
  the hood (0.30 x 0.33 x 0.36 m, centred 0.116 m above `Head`, the box the hood
  measures in `stand`) with its dark visor slit and gold crest, and the cape from the top
  of the back on `chest`, whose pivot copies `f.cape.r` each frame.
- **The face.** The textured shader reads only the image's RGB, and the asset step drops
  alpha anyway (`decode`). The brows and eyes are shaped geometry, not cards: in a
  close-up (`shots/rig-tanker-face.png`, helm and shield hidden) the eyes read as eyes
  and the brows as pale grey brows, with no rectangle round either, so no alpha test was
  added. The helm covers the face in play.
- **Tests.** `tests/t50.mjs` (`FIGS=rigged`, `hub`) after the skinned steps: the player
  made a Tanker; drawn rigged (five skinned draws, 15,999 figure triangles, the block
  root never drawn, the frame's triangles the body's more than under `blocks` and its
  draws the blocks' less the block figure's parts, plus the gear's parts and the body's
  meshes: a block figure adds draws and no triangles); the fallback (a block arm raised
  to -pi/2 puts `hand_r` 0.48 m ahead of `upperarm_r` and 0.07 m higher, a block leg at
  -1 puts `foot_l` 0.67 m ahead of `thigh_l`, the rest pose `stand` but for the bends,
  each exactly `RIG_BEND`, and the block hips lowered 0.2 m lowering the pelvis by
  0.2 x 0.9491 / 0.92); every joint matrix finite in 29 states and moves; the read-backs
  (`handR` and `handL` within 0.095 m of their joints, the mace's tip 0.72 m out, the
  mace on the figure's right, the shield's arm and the head exactly their joints); a
  class change (Review Focus 2: the Assassin draws blocks, the Tanker again is rigged at
  once with no request, texture, vertex array or buffer made); and the shots
  `rig-tanker-idle`, `rig-tanker-guard`, `rig-tanker-t1-hit`, `rig-tanker-dead` and
  `rig-tanker-face`. Run it again with `MISSING=1` for Review Focus 1 in a fresh page: the
  manifest's Tanker file pointed at one that is not there, the Tanker drawn as blocks,
  one warning, no error, the file asked for once (`shots/rig-tanker-missing.png`).
  `tests/t51.mjs` (`FILE=1`, `hub`): on `file:` with `figs` rigged the Tanker is drawn
  as blocks with no rig, nothing queued and no error (`shots/rig-file-blocks.png`).

## The asset step

`tools/assets/build.mjs` (run by hand, never by `build.mjs`) makes the model files
the page fetches. It reads raw downloaded packs from `vendor/packs/` (git-ignored)
and writes `assets/`, which is committed because CI cannot download the packs.
`tools/assets/README.md` has its files and every choice with its reason.

```bash
npm run assets               # writes assets/, deletes any file the manifest no longer names
npm run assets -- --check    # builds in memory; exits 1 naming each committed file that would change
```

Both print the numbers below every run. The output is deterministic: a second
`--check` after a write exits 0, and twice in a row exits 0 both times.

**What it reads.** Only the files listed in `tools/assets/sources.json` (each with
its pack, its licence, `CC0-1.0`, and where it came from); it stops on any other.
Today: `Male_Ranger.gltf` (the outfit and the house skeleton) and
`Superhero_Male_FullBody.gltf` (the head), their `.bin`, and five base-colour
PNGs; for clips, `UAL1_Standard.glb` and `UAL2_Standard.glb` (the animation
libraries, the files without root motion), Mesh2Motion's `strafe-left.glb`,
`strafe-right.glb` and `walk-backwards.glb`, and `Female_Ranger.gltf` with its
`.bin`, read only for the carry's check ("Clips"). A source is named by its file
name without the extension, `.gltf` or `.glb`. The packs are data: the step
parses their JSON and copies numbers and pixels out, and runs nothing in them.

**What it writes.** `assets/manifest.json`, `assets/CREDITS.md` (from
`sources.json`), one glTF binary per body of `BODIES` and one per clip set of
`CLIPS` (`tools/assets/recipes.mjs`), each named `<name>.<first 8 hex of the
sha256 of its bytes>.glb`:

```js
{ v: 1, joints: [/* the 53 house names */],
  bodies: { tanker:  { file, bytes, joints: 53, hip, lods: { main: tris } },
            standin: { file, bytes, joints: 23, hip, lods: { near: tris, far: tris } } },
  clips: { core: { file, bytes, hip, clips: { idle: { dur, frames, loop }, /* ... */ } },
           tankerclips: { /* ... */ }, zombie: { /* ... */ } } }
```

A clip set's `hip` is the pelvis rest height its clips were written for (the
Tanker's, 0.9491 m); see "Clips".

A body file is in `gltfParse`'s subset: one skin of the house joints in house
order; one mesh of one primitive per level of detail and material, named
`<lod>:<material>`, or `<lod>` when an atlas leaves one material; `POSITION`,
`TEXCOORD_0`, `JOINTS_0` and `WEIGHTS_0` only, quantised
(`KHR_mesh_quantization`: positions and UVs normalised `UNSIGNED_SHORT`, joints
`UNSIGNED_BYTE`, weights normalised `UNSIGNED_BYTE` summing to 255); base colour
only, WebP (`EXT_texture_webp`), in the file. **Positions are strided**: three
shorts padded to 8 bytes (`byteStride: 8`), because glTF wants every vertex
attribute element on a 4-byte boundary; the other attributes are 4 bytes an
element and tightly packed. Every view starts on a multiple of 4, so every
accessor starts on a multiple of its component's size. `t47` checks these rules
on each file. **The position quantisation is in
the inverse bind matrices**: a stored position is 0 to 1 on each axis of the
file's box, and `ibm` maps it to the joint's space, so `world x ibm` skins it
correctly but `ibm` is not the plain inverse of a joint's bind matrix. Read a
joint's rest from the nodes (each joint's node is its rest pose, which is its
bind pose), never from `ibm`.

**The house skeleton** is `Male_Ranger`'s skin without its 12 tip joints: 53
joints in file order, `root, pelvis, spine_01, spine_02, spine_03, neck_01,
Head`, the left arm and hand (`clavicle_l, upperarm_l, lowerarm_l, hand_l`, then
`index, middle, pinky, ring, thumb`, each `_01` to `_03`), the same for the
right, then `thigh, calf, foot, ball` left and right. The 30 finger joints are
the names matching `/^(thumb|index|middle|ring|pinky)_/`; the other 23 are a
stand-in's. Each joint's bind rotation and position come from the skin's inverse
bind matrices, never its nodes. **The rebind** gives every body the house
rotations: each joint keeps its own bind position and takes the house's bind
rotation; the inverse bind matrices and the nodes' local offsets are recomputed;
vertices and weights are not touched (a tip's weights go to its parent, which
moves nothing). A part from another file (the head) is carried onto the body's
joints (each vertex through that file's inverse bind and the body's bind); where
the two files put a joint in the same place, as they do for the spine, neck and
head, it does not move.

**Bodies.** A recipe's parts are merged onto the first part's rebound skeleton
(parts must put every joint within 1 mm of each other). The head is cut from the
full body by weight: a triangle goes with the head when each of its vertices
gives more than half its weight to `neck_01` and `Head`; this takes the eyes and
eyebrows too. Hands are cut the same way below the wrist, but only when the
parts have none: the Ranger's arms have hands, so the full body's are not used.
For `"nofingers"` the fingers are first posed into a loose fist (`fistPose`,
`FIST` in `lib/skeleton.mjs`: the palm faces (finger) x (thumb) on the left and
the reverse on the right, each finger joint bends toward it by 40, 55 and 35
degrees, the thumb 15, 25 and 20, guesses), every vertex skinned through that
pose, and the finger weights given to the hand of their side. Then the whole
body is welded and simplified as one mesh to each level's budget.

**Images** are cut to the part their UVs use (with a margin), so the head gets
the pixels of its image and not a quarter of them; UVs past 0 to 1 (the eyes)
read the image as repeating, so every UV in a file is inside 0 to 1. The cloth
(the parts' material with the most triangles) has its hue moved by the gallery's
rule; skins are not touched. `atlas` packs the cut images side by side, top
aligned, in one image.

### What it made, 2026-12-02

The rebind, measured every run (Step 4 of the plan's Task 3):

| File | Vertex moved by the rebind | Joint off the house after | Before, the most off (degrees) |
| --- | --- | --- | --- |
| `Male_Ranger` | 8.3e-13 mm | 2.4e-6 degrees | none |
| `Superhero_Male_FullBody` | 8.7e-13 mm | 2.4e-6 degrees | thumbs 13.37, clavicles 2.55, other fingers 2.32 |

The design's table missed the thumbs: the full body's are 13.4 degrees off the
outfit's. Its other two numbers (clavicle 2.5, first finger 2.3) agree. The full
body puts the spine, neck and head where the outfit does, and its arms 20 mm and
legs 24 mm elsewhere, which the head does not use.

The rebind's own numbers are near zero by construction (a joint's rest is its
bind, so skinning at rest returns each vertex), so they show only that the new
local offsets and inverse bind matrices agree. **The proof is the read-back**,
also run every time: each written file, skinned at rest through its own nodes,
inverse bind matrices and quantised positions, lands within 0.0198 mm (Tanker)
and 0.0190 mm (stand-in) of the positions it was given, under one quantisation
step (0.027, 0.029 and 0.006 mm on X, Y and Z), with its joints within 5e-6
degrees of the house. The step throws if either is exceeded.

| Body | Level | Triangles (budget) | Simplifier's error | Boundary edges before, after, new |
| --- | --- | --- | --- | --- |
| `tanker` | `main` | 15,999 (16,000) | 0.0008 | 514, 379, 0 |
| `standin` | `near` | 2,776 (3,000) | 0.0226 | 514, 108, 0 |
| `standin` | `far` | 800 (800) | 0.0498, two passes | 514, 14, 0 |

The merged body is 31,578 triangles (the outfit's 26,982 and 4,596 of head, eyes
and brows). The error is relative to the body's size (about 2 m), so 0.0226 is
about 4 cm: what `near` lost first are the loose buckles, rivets and brow tufts
the first pass prunes. Boundary edges are counted with vertices made one by
position (so a UV seam is not one); "new" counts boundary edges with an end that
was not on a boundary before, which a crack would make, and there are none.
`far` takes the second pass (UV seams inside one image may collapse), which
leaves 215 of its 800 triangles spanning two UV islands: expect smeared texture
on the far stand-in.

| File | Bytes | Joints | Images |
| --- | --- | --- | --- |
| `tanker.<hash>.glb` | 542,956 | 53 | five: cloth 1024 x 1024, arm skin 411 x 699, brows 285 x 1024, eyes 288 x 199, head 1024 x 748 |
| `standin.<hash>.glb` | 185,888 | 23 | one atlas, 1755 x 512 |

All of `assets/` is 0.69 MB. The Tanker stands as the game expects: Y up, feet
at Y 0 (its lowest point, the boot soles, at -0.004 m), facing +Z, right arm at
negative X, in metres, with nothing above the root joint. It is 1.865 m tall
to the top of the hood, and its box is X -0.899 to 0.899 (the arms out),
Y -0.004 to 1.865, Z -0.206 to 0.167. `hip` (the pelvis's rest height) is
0.9491 m on both bodies.

**Looks** (`shots/rig-rest.png` and the `rig-tanker-*` shots from `t50` show
these colours in the hall's light). The cloth's peak hue is 95 degrees (the
jacket and hood); the trousers and sleeves are a second, much darker green at
120 to 145 degrees (lightness about 0.1). The recipe's `hue` is `{ to: 42,
reach: 55, keep: 0.25, sat: 1.5, light: 1.25 }`: every saturated pixel within
55 degrees of the peak goes to 42 degrees plus a quarter of its distance from
the peak, its saturation times 1.5 and lightness times 1.25 (`recolour`,
`tools/assets/lib/texture.mjs`), which takes 47.4% of the cloth image's
pixels. The jacket and hood read mustard gold and the trousers and sleeves a
dark olive brown. **Before** (the gallery's rule, 40 degrees and a plain hue
move to 45, 36.5% of the pixels) the jacket read olive-gold and khaki and the
trousers and sleeves stayed green, so in the hall, where the helm, shield and
cape cover the jacket, the Tanker read as green; that was judged on screen in
Task 7 of the plan. The skin, leather (inside the warm band 8 to 50 degrees)
and metal do not change. The eyebrows come out pale grey: the pack's hair image is
grey, made to be tinted by its own shader, and the step does not tint it.

**On a fresh machine**, `vendor/packs` is the folder holding
`quaternius-inbox/<pack folder>/...` and `mesh2motion/...` as the paths in
`sources.json` name them. Download the four Quaternius packs (free, Standard,
from quaternius.com: the outfits, the base characters and Universal Animation
Library 1 and 2) and unzip them there, and put the three Mesh2Motion clips from
its public GitHub repository (github.com/Mesh2Motion/mesh2motion-app, CC0) under
`mesh2motion/human/animations/`, or on the owner's machine link the gallery's copy:
`mkdir -p vendor && ln -s ../.superpowers/model-gallery/assets vendor/packs`.
Then `npm run assets -- --check` exits 0. `npm run assets -- --raw <dir>`
reads them from anywhere else.

`tests/t47-assets.mjs` checks the committed output and needs no packs:
`node tests/t47-assets.mjs`.

## Clips

`CLIPS` (`tools/assets/recipes.mjs`) names each output clip, its set (the file
it goes in) and its source: `parts` played one after another (`file` is the
source's file name without the extension, `clip` the animation in it, `from`
and `to` cut it in seconds), `mirror` to swap left and right, `loop` for a
cycle. The code is `tools/assets/lib/clips.mjs`.

**The carry** (`carry(source, clip, house)`). A source's bind pose comes from
its skin's inverse bind matrices, never its nodes. For each frame and each house
joint, parents first: the source joint's rotation in the skeleton's own space
(the product of joint locals from the root joint down; nothing above the root
joint may carry a transform, and the step throws if one does) times the inverse
of the source's bind rotation for that joint times the house bind rotation is
the joint's world rotation; its local rotation is that with the parent's taken
out. So a source standing in its bind pose puts the house in its bind pose, and
a joint the source turns by some rotation in the world turns by the same one on
the house. Joints match by name without regard to case (Mesh2Motion spells
`Head` as `head`); a source joint with no house joint is dropped (the tips,
`head_leaf`); the `root` keeps its bind (its track is dropped; a turn of the
source's root still reaches the pelvis through the product); the 30 finger
joints hold the stand-in's fist (`fistPose`, `lib/skeleton.mjs`) in every
frame of every clip. **The pelvis** travels from its bind position by the
source's travel times `house hip / source hip` (0.9491 / 0.9167 for both
libraries), and the file holds its absolute local translation, so `gltfParse`'s
`hip` is that travel. Scale channels are not read (the libraries key scales of
1).

**Resampling.** Every source is sampled at 30 fps over its length, `frames =
round(dur x 30) + 1`, with the frames spread over the whole source length so
the first and last frames are the source's own: the animation libraries are
already 30 fps and come through key for key. A clip marked `wrap` is sampled
over its length and one source step more (below): Mesh2Motion's 24 fps loops,
keyed from 0 to 0.9583 s, are a 1.0 s cycle and become 31 frames over exactly
1.0 s, at the source's own speed. `LINEAR` keys blend
(rotations by slerp) and a `STEP` key is held. Mesh2Motion's files key each
track sparsely, each on its own input; that is read as written.

**Joining, cutting, mirroring, loops.** Joined parts share a frame when the
next starts where the last ended (every joint within a degree, the pelvis
within 1 cm), otherwise they follow a frame apart. `from` and `to` cut the
sampled span. `mirror` gives each joint its twin's turn from bind reflected in
X = 0 (a quaternion's y and z negated) and reflects the pelvis's travel;
checked by hand on the walk, every joint lands within 0.0 mm of its twin's
reflected position and mirroring twice returns the walk within 4e-6 degrees (the
house bind is symmetric to 0.00 mm). No clip of the first table is mirrored.

**Loops come in three kinds**, told apart by comparing each channel's wrap gap
(its last key to its first) with the key steps either side of it:

- *Closed*: the last key is a copy of the first (gap 0). Nothing to do.
- *Wrapping*: the last key is one ordinary step short of the first, which comes
  again a step later; the gap decelerates or accelerates smoothly between the
  steps either side. Mesh2Motion's three are this kind. The recipe marks them
  `wrap: true`; each channel then runs on from its last key to its first one
  source step later (each channel on its own input, so a sparse track blends
  over its own last span), the clip is sampled over that whole period and its
  last frame is its first. The step checks the flag both ways: it stops if any
  channel's wrap gap (degrees or mm a second) is outside 0.25 to 1.25 of its
  slower and faster neighbouring step's (within 0.01), and if a `wrap` clip
  would still need more than 1e-3 (a quaternion component, or a metre of the
  pelvis) of the spreading below. Both stops were tried: marking `idle` wrap
  stops on the head, and breaking the wrap sampling stops on `strafe_l`.
- *Discontinuous*: the last key is not where the first is, nor one ordinary
  step from it. The difference (per joint, and the pelvis's) is spread over the
  last six frames, growing to all of it at the last, which is then made the
  first exactly.

A clip's rotations are
kept on one side of the sphere frame to frame (q and -q are the same turn), so a
`LINEAR` blend goes the short way; the test compares a loop's ends up to sign.

**`stand`** is made, not read: the house bind pose with each upper arm turned by
the shortest rotation that lays upperarm to lowerarm along -Y, each thigh along
thigh to calf, the fingers in the fist. One frame (`dur` 0, read at 30 fps). On
the Tanker's body the hands hang 0.000 m from the shoulders in X and 0.015 m in
Z: the forearm in the bind pose is all but in line with the upper arm.

**A clip file** holds the 53 house joints as nodes at the Tanker's bind locals,
one skin of them in house order with their inverse bind matrices (the plain
inverses, no quantisation; no mesh), and one animation per clip, named as the
game calls it. Every channel of a clip shares one input (frames 1/30 s apart).
The pelvis has a `FLOAT` translation channel; every joint but the root has a
rotation channel, the fingers included, as normalised `SHORT` (1/32767 a
component, under 0.01 degrees), one buffer view per clip holding them all,
joint after joint. `SHORT` halves the rotations; all in `FLOAT` would still fit
the budget. The JSON is 41% of `core` (one accessor, sampler and channel per
joint and clip); Pages serves it compressed.

### The clips, 2026-12-02

| Set | Clip | Source | Frames | Seconds | Loop |
| --- | --- | --- | --- | --- | --- |
| `core` | `stand` | made | 1 | 0 | |
| `core` | `idle` | UAL1 `Idle_Loop` | 76 | 2.5 | yes |
| `core` | `walk` | UAL1 `Walk_Loop` | 41 | 1.3333 | yes |
| `core` | `jog` | UAL1 `Jog_Fwd_Loop` | 29 | 0.9333 | yes |
| `core` | `sprint` | UAL1 `Sprint_Loop` | 21 | 0.6667 | yes |
| `core` | `strafe_l` | Mesh2Motion `strafe-left`, wrapped | 31 | 1.0 | yes |
| `core` | `strafe_r` | Mesh2Motion `strafe-right`, wrapped | 31 | 1.0 | yes |
| `core` | `back` | Mesh2Motion `walk-backwards`, wrapped | 31 | 1.0 | yes |
| `core` | `roll` | UAL1 `Roll` | 45 | 1.4667 | |
| `core` | `hit` | UAL1 `Hit_Chest` | 11 | 0.3333 | |
| `core` | `knock` | UAL2 `Hit_Knockback` | 26 | 0.8333 | |
| `core` | `death` | UAL1 `Death01` | 73 | 2.4 | |
| `core` | `consume` | UAL2 `Consume` | 41 | 1.3333 | |
| `tankerclips` | `sword_a` | UAL2 `Sword_Regular_A` (14 frames) then `_Rec` (30), on a shared frame | 43 | 1.4 | |
| `tankerclips` | `sword_b` | UAL2 `Sword_Regular_B` (17) then `_Rec` (32), on a shared frame | 48 | 1.5667 | |
| `tankerclips` | `sword_c` | UAL2 `Sword_Regular_C` | 61 | 2.0 | |
| `tankerclips` | `shield_idle` | UAL2 `Idle_Shield_Loop` | 76 | 2.5 | yes |
| `tankerclips` | `shield_block` | UAL2 `Sword_Block` | 38 | 1.2333 | |
| `tankerclips` | `shield_bash` | UAL2 `Shield_OneShot` | 26 | 0.8333 | |
| `tankerclips` | `shield_dash` | UAL2 `Shield_Dash` | 34 | 1.1 | |
| `tankerclips` | `shield_break` | UAL2 `Idle_Shield_Break` | 33 | 1.0667 | |
| `zombie` | `z_idle` | UAL2 `Zombie_Idle_Loop` | 41 | 1.3333 | yes |
| `zombie` | `z_walk` | UAL2 `Zombie_Walk_Fwd_Loop` | 41 | 1.3333 | yes |

`shield_idle` is marked a loop although the plan's table did not say so: its
source is one. The seams of the two joined strikes differ by 0.16 and 0.49
degrees.

| File | Bytes |
| --- | --- |
| `core.<hash>.glb` | 339,024 (13 clips, 14.8 s) |
| `tankerclips.<hash>.glb` | 247,748 (8 clips, 11.7 s) |
| `zombie.<hash>.glb` | 69,024 (2 clips, 2.67 s) |

The Tanker's first download (`tanker`, `core`, `tankerclips`) is 1,129,728
bytes, 1.08 MB of its 3 MB; all of `assets/` is 1.32 MB.

**The loops, sorted** (the wrap gap in the source's keys, against the steps
before and after it):

| Clip | Kind | Wrap gap, and the steps either side |
| --- | --- | --- |
| `walk`, `z_walk` | closed | 0 |
| `strafe_l`, `strafe_r` | wrapping | calf 5.11 degrees between steps of 10.14 and 1.67; thigh 2.73 between 5.69 and 1.46; pelvis rotation 0.385 between 1.07 and 0.385; pelvis translation 1.95 mm between 4.40 and 4.50 |
| `back` | wrapping | calf 6.84 between 13.00 and 0.70; thigh 3.95 between 8.01 and 1.05; pelvis rotation 0.471 between 1.30 and 0.471; pelvis translation 1.47 mm between 4.40 and 1.47 |
| `idle`, `shield_idle` | discontinuous | head 0.39 against steps of 0.03 to 0.14 (their arms and spine close on an ordinary step, their pelvis translation too) |
| `jog`, `sprint` | discontinuous | the left upper and lower arm 0.50 and 0.65, the rest (the pelvis included) closed; in `jog` that is one step's size, but a wrap would stall every closed joint for a step |
| `z_idle` | discontinuous | `clavicle_l` 1.27 against 0.29, `upperarm_l` 1.26 against 0.56 and 0.58; the rest closed |

Before this was seen, Mesh2Motion's three were spread like the rest: a 0.9667 s
cycle with one source step cut out (3.3% fast), and the last six frames of the
calf bent by up to 6.9 degrees. Now they close with no spreading. The most
spreading any clip takes is `z_idle`'s 1.27 degrees over its last 0.2 s; every
other loop with a gap passed the test's 1e-3 only because it was spread.

**Step 4, the carry's proof, run every time** (`npm run assets` prints it and
throws past 0.01 degrees). A made-up clip holds each source in its own bind pose,
built from its inverse bind matrices, and is carried. Fingers are left out: they
hold the fist whatever the source does.

| Source | With the bind correction, local and world | Without it, local | Without it, world | Source hip |
| --- | --- | --- | --- | --- |
| UAL1 and UAL2 | 3.0e-6 and 2.4e-6 degrees | 17.07 (`neck_01`) | 11.12 (`spine_03`) | 0.9167 m |
| Mesh2Motion (all three files) | 3.0e-6 and 2.4e-6 | 12.70 (`upperarm_r`) | 12.38 (`clavicle_l`) | 0.9167 m |
| `Female_Ranger` | 2.4e-6 and 3.0e-6 | 8.44 (`Head`) | 7.82 (`neck_01`) | 0.9318 m |

The pelvis lands on the house's rest within 1e-27 mm. Set the correction off in
`carry` and the step stops on the first source. The "without, in the world"
column is each file's bind difference from `Male_Ranger`, which the design's
table measured: its neck 6.0, foot 4.1, spine 3.1 for the libraries agree, but
it missed `spine_03` at 11.1 degrees (and the thumbs at 6.6); Mesh2Motion's
clavicle 12.4 and neck 11.6 and the female neck 7.8 agree (Mesh2Motion's
second and third index joints are 14.1 off, the fingers that are not carried).
A local error is larger than the world one where a joint and its parent are off
in different directions. **A real track agrees:** the libraries' `A_TPose`
clip, frame 0, carried, lands every joint within 0.00 degrees of the house
bind in the world, and 11.12 degrees off without the correction (checked by
hand).

**Checked by hand on the Tanker's body** (joint positions from its rest
offsets, the committed clips read with `gltfParse`), and drawn as stick figures
from the front, the side and above:

- `walk`: the balls of the feet stay 0.02 to 0.04 m up on the planted foot and
  rise to 0.18 m in the swing, alternating, 0.4 m ahead and behind; the pelvis
  bobs 0.90 to 0.95 m; the arms swing against the legs. It reads as a walk.
- `sword_a`: `hand_r` peaks at 17.0 m/s at 0.23 s (the source's own figure,
  with longer arms, at 18.9), above 13 m/s from 0.20 to 0.27 s, then the
  recovery settles to rest by 1.4 s. The left hand moves 6 to 9 m/s in the
  first 0.13 s: a deep lunge.
- `strafe_l`: the feet cross and uncross in X between -0.21 and 0.13 m in a
  staggered stance (left foot 0.24 m ahead, right 0.25 m behind), as the source
  stands; the head stays at least 0.65 m above the pelvis.
- In every clip but `roll` (head below the pelvis mid-roll), `knock` and
  `death` (lying down) the head stays at least 0.33 m above the pelvis. Feet
  dip under Y 0 only where the source's own do: `strafe_r` 0.016 m,
  `sword_c` 0.006, and in `knock` the left hand's fingers go 0.10 m down (the
  source's 0.10).

**Hit marks.** `node tools/assets/marks.mjs <set> <clip>` prints each frame's
speed of `hand_r` and `hand_l` in m/s on the Tanker's body, from committed
files only.
