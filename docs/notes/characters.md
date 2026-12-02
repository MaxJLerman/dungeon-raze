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

- An attribute is `{ data, size, type, norm }`: a typed array of the accessor's own component
  type (`type` is the WebGL enum, `5126` for float), never converted. `data` is a view onto the
  file's buffer where its offset suits the type and a copy where it does not. A buffer view
  with a `byteStride` throws. `index` is `Uint16Array` or `Uint32Array`. `image` is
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
