# Characters: figures as the simulation sees them

## The room server holds no figure

Before this branch the co-op host copy built a drawn figure for every enemy (`makeEnemyFig`)
and the simulation read two values off it: its scale and its eye colour. Stage 0
of the character pipeline took the figure off the host. These are what the room
weighed before anything changed (`node --expose-gc frontend/tools/host-bench.mjs`), main at 43a1e24:

```
solo, small cave, at start       | enemies 47 | build 77 ms | step ms mean 0.028 p50 0.024 p99 0.101 max 1.836 | to each: 1045 B/s
two, big cave, start + 5 rooms   | enemies 188 | build 122 ms | step ms mean 0.350 p50 0.327 p99 0.585 max 2.631 | to each: 6405 B/s and 6485 B/s
10 more big-cave rooms: heapUsed +446.2 MB (44.6 a room), arrayBuffers +131.1 MB (13.1 a room), rss +604 MB
```

After the host copy leaves the figure files out (`^0[1-46]`, `frontend/build.mjs`) and `fig`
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
  `frontend/tests/t45.mjs` holds the two together, in `EDEF`, `rankDefs("D")` and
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
- `frontend/tests/t45.mjs` checks that an enemy is made with its figure and built once
  and that the property is plain data, and a class change. `frontend/tests/t26-build.mjs`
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
  and the crowd branch of `render` ("The stand-in crowd") is the other; nothing else asks.
- `figsFromUrl(search)` sets `OPT.figs` and saves when `search` holds `figs=rigged`
  or `figs=blocks`, and ignores any other value, an empty one included. `boot`
  calls it with `location.search` right after `loadOpt()`, so an address beats a
  saved choice and is saved in its turn.
- No menu control exists yet: only the address sets the choice. `loadOpt` reads
  `figs` back, accepting only `"rigged"` and `"blocks"` (any other saved value
  leaves `OPT.figs` as it was), so a choice made by an address is remembered by
  the page. Boot loads the saved options first and then the address, so the
  address wins over the saved value.
- With `blocks` the page requests nothing from `frontend/assets/`; `t46` holds that with
  `window.__assetHits()`.

## How tests open the page

`frontend/test.mjs` serves `frontend/dist/` with `node:http` on a free port of `127.0.0.1` (port 0,
so it never meets another server) and opens `/index.html?figs=<FIGS>&jump=0`
(`jump=0` goes when `JUMP` is set, `height.md`), because a
page on `file:` cannot fetch the model files of `frontend/assets/`. `frontend/build.mjs` copies
`frontend/assets/` to `frontend/dist/assets/` when the folder exists, so `npm run dev` and Pages
serve it too. **It never removes a folder.** Before copying it removes only
what a previous copy put in the target's `assets/`: the files that copy's
`manifest.json` names, the manifest and `CREDITS.md`, and of those only a
regular file directly inside the folder (a name with a slash, a backslash or a
`%`, or `.` or `..`, is skipped, and so is a folder or a link). So stale hashed
files go and anything else there stays, and a build with no `frontend/assets/` leaves no
manifest to serve. When the target's `assets/` is the source itself (`--out
index.html` at the repository's root, however it is spelt: another case or a
firmlink on macOS) it removes and copies nothing; the two folders are compared
by device and inode, since a real path keeps the case it was given. A target
`assets` that is not a folder stops the build before anything is written.
Dotfiles are never copied. `frontend/tests/t26-build.mjs`
holds all of this in temporary folders: never try it on the repository.

- `FIGS` is `blocks` unless set: `FIGS=rigged` asks for rigged figures and
  `FIGS=default` adds no `figs`, so `figsOn` follows `figsDefault`. Every
  existing script runs under `blocks` and is not edited. Since every page a
  script opens carries `?figs=blocks` (or `rigged`), `figsFromUrl` saves a
  settings record at boot in every run: the first-run path, where nothing is
  saved and nothing chosen, is exercised only under `FIGS=default`.
- `FILE=1` opens `file://.../dist/index.html` as the harness did before. `t29` and `t30` assert
  what a page on `file:` does (co-op refused, the room screen's message), so they
  run with `FILE=1`; `t30-nogl.mjs` opens `file://` by its own code.
- The route lets through `file:` and the server's own origin and aborts the
  rest. `window.__assetHits()` is async in the page (a Playwright binding):
  `await` it. It counts the requests the server saw for a path under `/assets/`
  (a 404 too), which is how a script shows that nothing was asked for.
- The page now has an `http:` origin, so `devHost` and the co-op room screen see
  `127.0.0.1` and not a file. `frontend/tests/t26-build.mjs` checks that
  `frontend/dist/assets/manifest.json` is there exactly when `frontend/assets/manifest.json` is.

## The phone baseline

Stage 1 changes what a figure costs to draw, so the phone's frame times are taken
before it. The dev menu's frame test (`dev-menu.md`) does it: four scenes of
30 s each after 3 s to settle (the hall, the small cave, the big cave, each cave
from seed 99 with the player on the route node with the most enemies near it, and
the test world at the tower's pad, `course`), about 130 s in all. The baseline of
2026-12-02 was taken before the `course` scene was added, on the first three.

To run it:

1. `node frontend/build.mjs && npm run dev`, on a machine on the same network as the phone.
2. Open `http://<this machine's address>:8000` on the phone (a private address,
   which `devHost` accepts), in landscape.
3. Dev menu, Frame test. Keep the screen on and the tab in front for the whole
   run: a hidden tab gets no frames and its row says so.
4. Copy the table and the pixel ratio, canvas size and build under it.

Conditions that change the numbers, so set them the same each time:

- The phone's auto-lock set to Never for the run. The test takes about 130 s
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
- Stage 1's pass mark against it (design, section 9) comes to a median of at
  most 19.1 ms (16.6 times 1.15) and a 95th percentile under 33 ms in all three
  scenes with the stand-in crowd on. Since the baseline sat at the refresh cap,
  a median of 16.6 passes and says only "at least 60"; see "The phone
  measurement".
- Triangles and draws are the last frame's and move with the fight: `big` read
  13,974 triangles and 238 draws in a headless run of the same scene. Do not
  compare those two columns between runs.
- To learn the spare capacity, Stage 1's frame test should also report the
  time spent inside each frame's own work (script time), which is not capped
  by the refresh. Time on the graphics chip cannot be read from a page on
  most phones. It now does: the Script ms column ("The stand-in crowd").

A second run the same day. The owner paused once in the hall on purpose, the
row was marked "(paused)" as it should be, and it is left out:

| Scene | Median ms | 95th percentile ms | Shortest ms | Frames | Triangles | Draws | Enemies | Near |
| ----- | --------- | ------------------ | ----------- | ------ | --------- | ----- | ------- | ---- |
| cave  | 16.6      | 16.7               | 16.4        | 1808   | 81835     | 113   | 47      | 4    |
| big   | 16.6      | 16.7               | 16.4        | 1809   | 14809     | 239   | 142     | 7    |

The two runs agree to the frame: there is no spread to speak of at this load.

### The phone measurement

Stage 1 ends here, and the owner makes it. It is the baseline's three scenes again with the
Tanker rigged and the stand-in crowd on, on the same phone, and its numbers are in the
tables below: **it passed on 2026-12-02** ("The result"). Stage 2's plan is written after
them (design, section 9), because a failed mark would have changed the budgets it spends.
The steps stay as the way to run it again.

**To run it** (the OnePlus 13 in Brave, as the baseline):

1. On this machine: `node frontend/build.mjs && npm run dev`. A plain build is needed: a
   `--release` build has no dev menu and draws blocks. The server is Python's, on port 8000,
   serving `frontend/dist/`, so `frontend/assets/` comes with it.
2. On the phone, on the same network and in landscape, open
   `http://<this machine's address>:8000/?figs=rigged`. A plain build draws rigged figures
   without the `?figs=rigged`, unless an earlier run of the page saved `blocks`; the address
   sets the choice and saves it, so it is certain.
3. Play, pick the Tanker. Open the dev menu (the Dev button on the pause screen). Press
   Stand-in crowd until it reads "on". Then Frame test. The switch is off on every page
   load and never saved, so after a reload it must be switched on again. The last line
   tells the two apart: `crowd off` with no note means the switch was off; `crowd off`
   with a note in brackets means it was on and no stand-in was drawn.
4. Plug the phone in, set auto-lock to Never and battery saver off, and take your hands off the
   screen for about 130 s (30 s a scene, 3 s to settle, and the scene's files first). The
   table appears on the dev screen. Copy it, with the line under it, or take a screenshot.
5. Check the build on the last line against the stamp `node frontend/build.mjs` printed in step 1
   (`co-op build` and 8 hex characters). The phone may show an older page it kept from
   the same address. If they differ, close the tab and open the address again with a new
   value on the end, `?figs=rigged&v=2` (any value not used before), or clear the site's
   data in the browser's settings, and run again.
6. Do it twice, the second time with the page still open (its files are then already in).
   Write both down: enemies' timers are random. If the page is reloaded between the two,
   switch the crowd on again (step 3).

**The pass mark** (from the baseline of 2026-12-02, whose three scenes all read 16.6 and
16.7): in each of the three scenes a **median of at most 19.1 ms** (16.6 times 1.15) and a
**95th percentile under 33 ms**. Both are guesses and the owner may change them. The
fourth scene, `course` (added with the jump, `height.md`), is outside this mark: its row is
read on its own.

**First, the refresh rate.** The baseline's phone capped every frame at one 60 Hz refresh,
16.6 ms, and its Shortest ms read 16.4. Confirm Shortest ms reads about 16.4 again. If it
reads about 8.3 (120 Hz) or 11.1 (90 Hz), the phone ran at another refresh rate, and the
19.1 and 33 marks and "16.6 less the median" below mean something else: report the run as it
is, with the rate noted beside the table, and do not judge it against the marks.

**Read Script ms for headroom.** At 60 Hz the display caps a frame at 16.6 ms, so the median
and shortest gaps cannot show spare capacity: a median of 16.6 says "at least 60 frames a
second", not how much is to spare. Script ms is the median and 95th percentile of the time the page's
own work took each frame (simulation, drawing calls and HUD), which the refresh does not cap,
so read the headroom there: 16.6 less the median. It leaves out time on the graphics chip,
which a page cannot read, so a small Script ms alongside a missed frame means the chip, not
the script, is the limit. Triangles and Draws are the last frame's and move with the fight.

**What a healthy run looks like**, so a bad one is not mistaken for a good one:

- The line under the table ends `figures rigged, crowd on`. If it says `blocks` or `crowd off`,
  the run does not count: write the line down beside the table and run again. A note in
  brackets says why when rigged figures or the crowd were asked for and not drawn; `crowd off`
  with no note means the switch was off (step 3).
- No row is marked `(files failed)`, `(files not ready)`, `(paused)` or `(tab hidden)`. A
  failed file would show block numbers under a rigged name; a paused or hidden row reads faster
  than the truth.
- The hall row shows no stand-ins (a dash) and 1 enemy (the training dummy), with Figure tris
  15,999 (the Tanker alone).
- The cave and big rows show stand-ins. A headless frame test on the build of 2026-12-02
  (`b226c1bd`) read `11+0` in the cave and `12+10` in the big cave (12 near and 10 far, each
  `near+far`, the last frame of a timed row, after the crowd had walked for the row's
  seconds); the phone's view may differ a little, since the enemies move. (`t52`'s table
  under "The stand-in crowd" reads 12 near and 3 far in the big cave: that is one frame
  just after the scene is entered, not the end of a timed row.) Figure tris is then
  15,999 + 2,776 for each near stand-in + 800 for each far one (46,535 and 57,311 in that
  run), so the column can be checked against the Stand-ins one. **When the cell reads
  `min-max`** (the count changed during the row: an enemy walked into or out of view), it
  does not say how many were near and far on the last frame, which is the frame Figure
  tris is from, so the sum cannot be checked exactly. Check instead that Figure tris lies
  between 15,999 + 800 x min and 15,999 + 2,776 x max, and that Figure tris less 15,999 is
  2,776 x n + 800 x f for some n of at most 12.
- The cave row's Enemies read 47 and the big row's 142, with Near 4 and 7, as in the
  baseline: the same crowd is being measured. Triangles read higher than the baseline's, since
  the rigged figures are more triangles than blocks (the headless cave drew 46,535 of figure
  triangles): that is the cost being measured.

**The result, 2026-12-02: passed.** The owner's OnePlus 13 in Brave, build `0aea91a5` (the
stamp `node frontend/build.mjs` printed), two runs without a reload. Script ms is `median / 95th`. The
Near column was off the right edge of both screenshots and is left blank.

| Scene | Median ms | 95th ms | Shortest ms | Frames | Script ms | Triangles | Figure tris | Stand-ins | Draws | Enemies | Near |
| ----- | --------- | ------- | ----------- | ------ | --------- | --------- | ----------- | --------- | ----- | ------- | ---- |
| hall  | 16.6      | 16.7    | 16.4        | 1809   | 1.9 / 2.6 | 27943     | 15999       | -         | 23    | 1       |      |
| cave  | 16.6      | 16.7    | 16.4        | 1809   | 3.5 / 4.9 | 128370    | 46535       | 11+0      | 25    | 47      |      |
| big   | 16.6      | 16.7    | 16.4        | 1809   | 4.7 / 6.6 | 71285     | 57311       | 12+10     | 51    | 142     |      |

Run 1, the last line: pixel ratio 4, canvas 1188x540, build 0aea91a5, figures rigged, crowd on.
Notes: no row marked.

| Scene | Median ms | 95th ms | Shortest ms | Frames | Script ms | Triangles | Figure tris | Stand-ins | Draws | Enemies | Near |
| ----- | --------- | ------- | ----------- | ------ | --------- | --------- | ----------- | --------- | ----- | ------- | ---- |
| hall  | 16.6      | 16.7    | 16.5        | 1809   | 1.8 / 2.5 | 27943     | 15999       | -         | 23    | 1       |      |
| cave  | 16.6      | 16.7    | 16.4        | 1809   | 3.2 / 4.4 | 128370    | 46535       | 11+0      | 25    | 47      |      |
| big   | 16.6      | 16.7    | 16.4        | 1809   | 4.8 / 6.6 | 70485     | 56511       | 21-22     | 50    | 142     |      |

Run 2, the last line: pixel ratio 4, canvas 1188x540, build 0aea91a5, figures rigged, crowd on.
Notes: no row marked.

How to read it:

- **Both runs pass in every scene**: a median of 16.6 against a mark of 19.1, and a 95th
  percentile of 16.7 against 33. The frame times are the baseline's to the tenth, and 1,809
  frames in 30 s is every refresh: not one frame was missed with the Tanker rigged and up to
  22 stand-ins drawn.
- The refresh rate is the baseline's: Shortest ms reads 16.4 (16.5 once), so the marks apply.
- The runs are healthy by the list above. The last line ends `figures rigged, crowd on` with
  the build that was made. The hall shows a dash, 1 enemy and 15,999 figure triangles. The
  sums hold: 15,999 + 11 x 2,776 = 46,535 in the cave, 15,999 + 12 x 2,776 + 10 x 800 =
  57,311 in the big cave of run 1, and run 2's 56,511 is 12 near and 9 far, inside its
  `21-22`. Enemies read 47 and 142. Triangles less Figure tris is 11,944 in the hall and
  81,835 in the cave, the baseline's world triangles exactly.
- **Headroom, as far as a page can read it.** The page's own work took a median of 4.8 ms
  and a 95th percentile of 6.6 ms in the heaviest scene (the big cave: the Tanker, 12 near
  stand-ins and 9 or 10 far), so about 10 ms of each 16.6 ms frame is not script even at
  the 95th percentile. Time on the graphics chip cannot be read, but no frame was missed
  with 128,370 triangles in the cave, so the chip kept up too. How much it has to spare is
  not known: like the baseline, this says "at least 60".
- What it does not say: the baseline was taken before the Script ms column existed, so the
  phone's script time with block figures is not known and the rigged figures' share of the
  4.8 ms cannot be given. The frame test's `figs=blocks` rows on the same phone would give
  it, if a later stage needs the number.
- **The budgets stand.** Nothing here asks for a lever from the design's section 9 (the far
  body for players, 512 px textures, fewer near enemies, posing far figures every third
  frame), so Stage 2 is planned on Stage 1's budgets: 12 near stand-ins, far ones posed
  every other frame, and bodies of the Tanker's size.

The looks below are still the owner's to judge; the numbers do not wait on them.

**What to look at and say in words**, since no test can. While the frame test runs, watch the
cave and big scenes (the player stands still), and say whether:

- the stand-ins read as a crowd of walking figures, and how the far ones (800 triangles, with
  part of their texture smeared) look beside the near;
- the stand-ins' eyes float a little above and behind their heads (known: the eyes are sprites
  at the block head, which stands upright where the walk hunches the head forward);
- the Tanker, from behind in the game's camera, reads as gold: the jacket is mostly hidden
  behind the shield, which is block-sized, so whether it "reads as the gold Tanker" is the
  owner's call; and whether the cape, which shows as a dark rectangle, is acceptable.

Then play the Tanker for a few minutes in the hall and a cave, and say how each move reads
against how it hits (the clips are fitted to the timings, not the other way round):

- `t1` (the chain's first strike): the mace stands overhead at mid-active and for most of the
  recovery, since the clip is for a sword;
- `t2` holds the mace out to the right and then snaps to idle;
- `tbash` and `trush`: the wind-ups barely move, and `trush` carries the shield flat ahead like
  a slab;
- `t3`: the wind-up roofs the shield over the helm;
- the roll: it always rolls forward, whatever the direction of the dodge;
- the feet slide in the lunges (`tbash`'s 2.6 m, `trush`'s 8 m) and at full run;
- the guard while strafing: it is not on the contact sheet, so how it looks is unseen;
- the dead pose: the mace stands upright beside the body;
- whether the figure's feel in a fight is as good as the blocks': the clips are new and the
  timing is the simulation's, so a hit may land at a moment that looks wrong.

The eyebrows are untinted grey (Stage 2's carry); the helm hides them in play.

## The model reader

`gltfParse(buf)` (`frontend/src/07i_gltf.js`, page code only, not in the host copy) reads a glTF
binary (`.glb`) from an `ArrayBuffer`. It uses no DOM and no WebGL, so a Node test evaluates
it with `frontend/src/01_math.js` before it, as `frontend/tests/t48-gltf.mjs` does. It returns:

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

`ASSETS` (`frontend/src/07i_gltf.js`, below `gltfParse`, page code only) fetches the
files of `frontend/assets/` and holds them for the page's life.

- `ASSETS.want(kind, name)`, `kind` `"body"` or `"clips"`, returns
  `"loading"`, `"ready"` or `"failed"`. The first call for anything fetches
  `frontend/assets/manifest.json` (with `cache: "no-cache"`, once); each name's file is
  fetched the first time it is wanted once the manifest is in (names wanted
  while it comes are fetched when it arrives). The files are named by their
  hash, so they are fetched with the browser's default caching.
- **A file that does not arrive** (an HTTP error, a network failure), **does
  not parse** (`gltfParse` throws, an image will not decode) or **has no entry
  or no `file`** in the manifest is `"failed"` for the page's life, with one
  `console.warn` naming it (a warning, not an error: the harness fails a run on
  a logged error), and is never asked for again. A manifest that fails fails
  everything wanted, now and later. **What is checked of the manifest:** it must
  be `v` 1 with `bodies` and `clips` objects, else it fails; an entry must have
  a `file` and a `hip` that is a positive finite number (a ratio of two hips
  scales pelvis travel), else it fails asking nothing. A body that fails because
  the skinned program would not build ("The skinned draw") fails without a
  warning of its own: `SKIN` has warned once for all of them. On `file:` `want` returns `"failed"` at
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

`SKIN` (`frontend/src/07j_skin.js`, page code only) uploads and draws skinned meshes;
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
- `SKIN.ready()` builds the skinned program and the joint texture, once;
  `makeBody` calls it before it uploads anything. If they will not build the
  skinned draw is dead for the page's life (`SKIN.dead()`), with one warning,
  and every body fails ("When the program will not build" in `rendering.md`).
- `SKIN.queue(meshes, mats, nJ, rim, em)` queues a figure for this frame:
  `mats` is `nJ x 16` floats, each joint's world x joint x inverse bind. There
  is **no bind pose with identity joint matrices**: the positions are
  quantised to the file's box and only the inverse bind matrices undo that.
  Returns `false`, queuing nothing, once `SKIN_MAX` (256) figures are queued,
  or while the skinned draw is dead.
- `SKIN.begin()` empties the queue as a frame begins (`render()` calls it after
  `R.begin()`), so a frame that threw before its flush carries nothing over. A
  test that queues does it inside the frame, from a wrapped `SKIN.flush`.
- `SKIN.flush()` draws and empties the queue; `render()` calls it. It never
  throws out of a frame: a throw inside empties the queue, puts the program
  and the trip back and kills the skinned draw, with one warning.

`frontend/tests/t50.mjs` (run with `FIGS=rigged JUMP=1` in `hub` mode) holds `ASSETS` and
`SKIN`: nothing asked of `frontend/assets/` before a body is wanted; the Tanker
`"ready"` with 53 joints and its five meshes; the rest pose (its own helper:
each joint's rest world from the `rest` locals down the `parent` chain, times
its inverse bind, premultiplied by a place beside the player) drawn with one
draw per mesh and 15,999 figure triangles; two requests (manifest and body); a
missing file, a file that is not a glTF binary and an entry with no file each
`"failed"` and asked for once (or never); a clip set with its loops and `HIP`;
each queued figure drawn under the trip it was queued under, the frame's trip
put back; the 257th `queue` refused with the frame still drawn; rows left in
the queue outside a frame not drawn by the next; an entry with no `hip`, or a
`hip` that is not a number, `"failed"` asking nothing; and two
bodies that fail while loading, served by a stand-in `fetch` from the Tanker's
own bytes (`badimg`, its images after the first zeroed past 16 bytes, so the
file parses and they do not decode; `meshfail`, the file whole with
`SKIN.mesh` made to throw on the third mesh), each `"failed"` with one warning,
no logged error or unhandled rejection, `pending()` back to 0, and every
texture, vertex array and buffer made deleted (none made for `badimg`; 5, 2
and 10 made and deleted for `meshfail`). The count of `main` meshes is read
from the committed file by the test. Look at
`frontend/shots/rig-rest.png`. Run it again with `BADSHADER=1` (a fresh page whose
`R.litProg` throws for the skinned program only): the Tanker's body
`"failed"`, its clip sets `"ready"`, `SKIN.dead()`, the Tanker drawn as blocks
in ten frames each with draws, exactly one warning and no logged error
(`frontend/shots/rig-tanker-badshader.png`).

## The clip player

`frontend/src/07h_clip.js` (page code only, not in the host copy; no clock, DOM or GL, so
`frontend/tests/t49-clip.mjs` evaluates it in Node after `frontend/src/01_math.js`) turns a clip and a
time into joint rotations, blends and masks poses, and turns a pose into the matrices
`SKIN.queue` wants. A pose is a flat array of joints x 4 (x, y, z, w). Every function
writes into `o` and returns it. `clipSample`, `poseBlend`, `poseMask` and `poseMats`
allocate nothing per call (they run for every figure every frame).

- `Quat` (not `Q`: `Q` is a local in `03d_sewerdress.js` and `06c_coopwire.js`, and a
  name is declared once across `frontend/src/`): `mul(o, a, b)`, `inv(o, a)`, `nlerp(o, a, b, k)`,
  `fromEuler(o, rx, ry, rz)` and `toMat(o, q, t, s)`. Quaternions are `[x, y, z, w]`.
  **`mul` is the Hamilton product with `b` applied first**, the same as `qmul` in
  `frontend/tools/assets/lib/mat.mjs`. **`fromEuler` is `M4.trs`'s rotation**: Y, then X, then Z,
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
  `pelvis`; the parsed clip does not name it). Both are held by `frontend/tests/t50.mjs`.

## A rigged figure

`frontend/src/07k_rig.js` (page code only) draws a player's figure, and a co-op mate's, as a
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
  figure hidden (`f.root.vis`), no look for `ent.clsId`, the look's body or any clip
  set not `"ready"` (it calls `ASSETS.want` for each, every frame, so the files are
  fetched the first time the class is drawn), or a look that fails `rigCheck`, it does
  exactly what the old call did and returns `false`. Else: `R.placeNode(f.root)`; the rig's root is `f.root.m` times
  `sc`; `rigPose` fills the pose; `poseMats` the matrices; each socket's world matrix is
  written into the block node of its name; and, drawing, `SKIN.queue` takes the body with
  `rim` and the block torso's emissive (`f.torso.em`: the hit flash, the guard's parry
  glow and Fortress carry over; the gear's parts get the same added to their own) and
  each socket's gear is drawn with `R.drawNode(gear, rim, socketMatrix)`. If the queue
  is full it draws the block figure and returns `false`; else `true`.
- **A look is checked against its files** (`rigCheck(look, clsId)`, on `DF`) once,
  the first time its files are all `"ready"`: its level of detail must be in its
  body and hold a mesh, `stand` must be in one of its sets, and every clip the
  class's `RIG_CLIPS` table names must be in one of them (`rigClipOf`, by own key).
  A look that fails is drawn as blocks for the page's life, with one warning naming
  why (`RIG_CHECKED` keeps each look's answer). So `rigMake` trusts the files: a
  file made by another version of the asset step draws blocks, never a frame that
  throws.
- **What a figure owns**: `f.rig`, made the first time it is drawn rigged (`rigMake`):
  `{ look, body, meshes, rot, hip, world, skin, gear, sock, ... }`, its arrays and its
  gear nodes. The body, its meshes and textures and the clips are `ASSETS`'s and shared,
  so a class change (`setClass` builds a new figure) makes a new rig and uploads nothing
  (`t50` counts it). `rigDraw`, `rigPose` and `rigFallback` allocate nothing per frame.
- **The fallback** (`rigFallback(f, rig)`; `rigPose(f, ent, rig)` calls it for a state
  or move with no clip, "Clips and moves"). Seven block nodes drive seven joints: `hips -> pelvis`, `chest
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
  part of the pose: on the fallback its matrix places the rig whole, so the death's tilt
  and lift, the seize's move, the spin's yaw and the water's sink all carry over (on a
  clip only its place, yaw, scale and sink do, "Clips and moves"). With every block angle at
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
  the same name (`f.handR.m` and so on), so everything that reads a socket node back
  through `R.nodePos` follows the rigged body: `f.tips` (the mace head's glow, 0.72 m
  along `handR`'s +Z), the grapple's line from `handR`, and `drawVeil`'s lines between
  socket nodes (the head, arms, hands and chest). The socket matrices are written after
  `R.placeNode(f.root)` has worked out the whole block figure, so every other node keeps
  the block figure's matrix: the nodes that are not sockets (`hips`, `legR`, `legL`, so
  the veil's lines to the hips) and **the children of socket nodes** (the block mace
  under `handR`, `f.book` under `handL`, `f.orb`, `f.pistols`), so `drawMendFx`'s book
  is the block book's place (the Healer has no look yet; a class that gets one moves
  such a child onto its socket's gear).
- **The Tanker's gear** (`gear()`), code-built: the mace in the right fist (the block's
  numbers), the tower shield on the outside of the left forearm with its gold boss (its
  middle 0.12 m below the elbow, at the height the block's hung), a closed box helm over
  the hood (0.30 x 0.33 x 0.36 m, centred 0.116 m above `Head`, the box the hood
  measures in `stand`) with its dark visor slit and gold crest, and the cape from the top
  of the back on `chest`, whose pivot copies `f.cape.r` each frame.
- **The face.** The textured shader reads only the image's RGB, and the asset step drops
  alpha anyway (`decode`). The brows and eyes are shaped geometry, not cards: in a
  close-up (`frontend/shots/rig-tanker-face.png`, helm and shield hidden) the eyes read as eyes
  and the brows as pale grey brows, with no rectangle round either, so no alpha test was
  added. The helm covers the face in play.
- **Tests.** `frontend/tests/t50.mjs` (`FIGS=rigged JUMP=1`, `hub`) after the skinned steps: the player
  made a Tanker; drawn rigged (five skinned draws, 15,999 figure triangles, the block
  root never drawn, the frame's triangles the body's more than under `blocks` and its
  draws the blocks' less the block figure's parts, plus the gear's parts and the body's
  meshes: a block figure adds draws and no triangles); the fallback (a block arm raised
  to -pi/2 puts `hand_r` 0.48 m ahead of `upperarm_r` and 0.07 m higher, a block leg at
  -1 puts `foot_l` 0.67 m ahead of `thigh_l`, the rest pose `stand` but for the bends,
  each exactly `RIG_BEND` and each the right way (at rest `hand_r` 0.074 m ahead of
  `lowerarm_r`, `foot_l` 0.119 m behind `calf_l`), and the block hips lowered 0.2 m
  lowering the pelvis by 0.2 x 0.9491 / 0.92); every joint matrix finite in 32 states
  and moves; the clips' steps ("Clips and moves"); the read-backs
  (`handR` and `handL` within 0.095 m of their joints, the mace's tip 0.72 m out, the
  mace on the figure's right, the shield's arm and the head exactly their joints); a
  class change (Review Focus 2: the Assassin draws blocks, the Tanker again is rigged at
  once with no request, texture, vertex array or buffer made); and the shots
  `rig-tanker-idle`, `rig-tanker-guard`, `rig-tanker-t1-hit`, `rig-tanker-dead` and
  `rig-tanker-face`; a look whose `lod` is not in its body (a copy of the Tanker's
  look put in its place) drawing blocks with one warning naming the level and no
  error, and the real look rigged again at once; and, last, since it ends the
  skinned draw for the page, a `drawElements` that throws inside the flush: no
  throw out of `render`, one warning, the trip put back, and ten frames of the
  Tanker as blocks (`frontend/shots/rig-tanker-flushfail.png`). Run it again with
  `MISSING=1` for Review Focus 1 in a fresh page: the
  manifest's Tanker file pointed at one that is not there, the Tanker drawn as blocks,
  one warning, no error, the file asked for once (`frontend/shots/rig-tanker-missing.png`).
  `frontend/tests/t51.mjs` (`FILE=1`, `hub`): on `file:` with `figs` rigged the Tanker is drawn
  as blocks with no rig, nothing queued and no error (`frontend/shots/rig-file-blocks.png`).
  `frontend/tests/t53.mjs` (`FIGS=rigged`, `smoke`): the rigged Tanker in Glowcap Grove, whose
  world draws with the see-through program, and under the bad trip, where the player
  is drawn true; what the shots showed is in `grove.md`, "Tests".

## The asset step

`frontend/tools/assets/build.mjs` (run by hand, never by `frontend/build.mjs`) makes the model files
the page fetches. It reads raw downloaded packs from `frontend/vendor/packs/` (git-ignored)
and writes `frontend/assets/`, which is committed because CI cannot download the packs.
`frontend/tools/assets/README.md` has its files and every choice with its reason.

```bash
npm run assets               # writes frontend/assets/, deletes any file the manifest no longer names
npm run assets -- --check    # builds in memory; exits 1 naming each committed file that would change
```

Both print the numbers below every run. The output is deterministic: a second
`--check` after a write exits 0, and twice in a row exits 0 both times.

**What it reads.** Only the files listed in `frontend/tools/assets/sources.json` (each with
its pack, its licence, `CC0-1.0`, and where it came from); it stops on any other.
Today: `Male_Ranger.gltf` (the outfit and the house skeleton) and
`Superhero_Male_FullBody.gltf` (the head), their `.bin`, and five base-colour
PNGs; for clips, `UAL1_Standard.glb` and `UAL2_Standard.glb` (the animation
libraries, the files without root motion), Mesh2Motion's `strafe-left.glb`,
`strafe-right.glb` and `walk-backwards.glb`, and `Female_Ranger.gltf` with its
`.bin`, read only for the carry's check ("Clips"). A source is named by its file
name without the extension, `.gltf` or `.glb`. The packs are data: the step
parses their JSON and copies numbers and pixels out, and runs nothing in them.

**What it writes.** `frontend/assets/manifest.json`, `frontend/assets/CREDITS.md` (from
`sources.json`), one glTF binary per body of `BODIES` and one per clip set of
`CLIPS` (`frontend/tools/assets/recipes.mjs`), each named `<name>.<first 8 hex of the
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

The two bodies together are 0.69 MB (all of `frontend/assets/` is 1.32 MB with the clips, "Clips"). The Tanker stands as the game expects: Y up, feet
at Y 0 (its lowest point, the boot soles, at -0.004 m), facing +Z, right arm at
negative X, in metres, with nothing above the root joint. It is 1.865 m tall
to the top of the hood, and its box is X -0.899 to 0.899 (the arms out),
Y -0.004 to 1.865, Z -0.206 to 0.167. `hip` (the pelvis's rest height) is
0.9491 m on both bodies.

**Looks** (`frontend/shots/rig-rest.png` and the `rig-tanker-*` shots from `t50` show
these colours in the hall's light). The cloth's peak hue is 95 degrees (the
jacket and hood); the trousers and sleeves are a second, much darker green at
120 to 145 degrees (lightness about 0.1). The recipe's `hue` is `{ to: 42,
reach: 55, keep: 0.25, sat: 1.5, light: 1.25 }`: every saturated pixel within
55 degrees of the peak goes to 42 degrees plus a quarter of its distance from
the peak, its saturation times 1.5 and lightness times 1.25 (`recolour`,
`frontend/tools/assets/lib/texture.mjs`), which takes 47.4% of the cloth image's
pixels. The jacket and hood read mustard gold and the trousers and sleeves a
dark olive brown. **Before** (the gallery's rule, 40 degrees and a plain hue
move to 45, 36.5% of the pixels) the jacket read olive-gold and khaki and the
trousers and sleeves stayed green, so in the hall, where the helm, shield and
cape cover the jacket, the Tanker read as green; that was judged on screen in
Task 7 of the plan. The skin, leather (inside the warm band 8 to 50 degrees)
and metal do not change. The eyebrows come out pale grey: the pack's hair image is
grey, made to be tinted by its own shader, and the step does not tint it.

**On a fresh machine**, `frontend/vendor/packs` is the folder holding
`quaternius-inbox/<pack folder>/...` and `mesh2motion/...` as the paths in
`sources.json` name them. Download the four Quaternius packs (free, Standard,
from quaternius.com: the outfits, the base characters and Universal Animation
Library 1 and 2) and unzip them there, and put the three Mesh2Motion clips from
its public GitHub repository (github.com/Mesh2Motion/mesh2motion-app, CC0) under
`mesh2motion/human/animations/`, or on the owner's machine link the gallery's copy:
`mkdir -p vendor && ln -s ../.superpowers/model-gallery/assets frontend/vendor/packs`.
Then `npm run assets -- --check` exits 0. `npm run assets -- --raw <dir>`
reads them from anywhere else.

`frontend/tests/t47-assets.mjs` checks the committed output and needs no packs:
`node frontend/tests/t47-assets.mjs`.

## Clips

`CLIPS` (`frontend/tools/assets/recipes.mjs`) names each output clip, its set (the file
it goes in) and its source: `parts` played one after another (`file` is the
source's file name without the extension, `clip` the animation in it, `from`
and `to` cut it in seconds), `mirror` to swap left and right, `loop` for a
cycle. The code is `frontend/tools/assets/lib/clips.mjs`.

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
| `core` | `jump_start` | UAL1 `Jump_Start` (added 2026-12-11, the jump) | 41 | 1.3333 | |
| `core` | `jump_loop` | UAL1 `Jump_Loop` | 76 | 2.5 | yes |
| `core` | `jump_land` | UAL1 `Jump_Land` | 39 | 1.2667 | |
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

The Tanker's first download is its three files, `tanker`, `core` and `tankerclips`,
1,129,728 bytes, and the manifest's 4,066 bytes before them: 1,133,794 bytes in all
(the figure "Budgets, measured" gives), 1.08 MB of its 3 MB; all of `frontend/assets/` is 1.32 MB.

**The jump's three clips (2026-12-11)** made `core` 435,984 bytes (16 clips, 19.9 s;
+96,960, 95,513 gzipped against 71,118) and the manifest 4,384 (+318): the Tanker's first
download is 1,231,072 bytes (1.17 MB of 3 MB) and all of `frontend/assets/` 1,486,638 (1.42 MB,
+97,278). Measured on the Tanker's body: `jump_start` opens in a take-off crouch (the
pelvis at 0.54 m), is off the ground by frame 2 and tucked by frame 8 (0.27 s), the arms
up, and settles slowly into `jump_loop`'s first frame, which its last frame is (0 apart);
`jump_loop` is a held tuck (the hands 1.31 to 1.37 m, the lower ball -0.08 m), closed;
`jump_land` touches down with the legs straight (the pelvis 0.96 m), is deepest at frame
6 (0.45 m), back up at frame 24 (0.91 m) and settles the arms by its end, the balls 0.01
to 0.06 m up throughout.

**`ClimbUp_1m` is not used (a ruling, 2026-12-11).** The design named UAL2's
`ClimbUp_1m` for the hang and the climb. It is a running hop up a 1 m step, made to
repeat: its last frame is its first, the `_RM` file's root goes 1 m up and 1.676 m on in a
straight line, and frame 0 is mid-stride, the left foot planted ahead, the right leg 0.87 m
behind, the hands at 1.10 and 1.13 m (a settled hang needs them 1.6 m over the feet). No
frame has both hands up. No pack in `frontend/vendor/packs` has a hang or a mantle (UAL1 and 2,
Mesh2Motion's 31, KayKit's), so the hang and the climb stay on the fallback ("Clips and
moves") and a clip for them waits for the character pipeline's Stage 2.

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

**Hit marks.** `node frontend/tools/assets/marks.mjs <set> <clip>` prints each frame's
speed of `hand_r` and `hand_l` in m/s on the Tanker's body, from committed
files only.

## Clips and moves

`frontend/src/07k_rig.js` holds, by class id, what a rigged figure plays: `RIG_CLIPS` (the
clips), `RIG_FALLBACK` (what stays on the fallback pose, each with its reason) and
`RIG_FADE`, all three on `DF`. `rigPose(f, ent, rig)` reads them every frame. The
simulation is not touched: every timing, reach and damage is as it was, and the
picture follows them.

**The Tanker's table, as built (2026-12-02).** Marks are `[start, hit, end]` in the
clip's seconds, set from `node frontend/tools/assets/marks.mjs tankerclips <clip>` (it prints
each frame's speed of `hand_r` and `hand_l` on the Tanker's body): `hit` is the frame
the hand that hits is fastest, `hand_r` for the mace moves and the shield hand
`hand_l` for the two shield moves. The speed-ups are clip seconds played per second of
the move, the wind-up's (`hit - start` over `wind`) and then the act's and recovery's
(`end - hit` over `act + rec`); `t50` prints them.

| Move | Clip | Marks (frames at 30 fps) | Fastest hand | Wind-up | Act and recovery |
| --- | --- | --- | --- | --- | --- |
| `t1` | `sword_a` | 0, 7, 42 (the end) | `hand_r` 16.98 m/s | 1.46 | 2.78 |
| `t2` | `sword_b` | 0, 7, 16 (its strike's end) | `hand_r` 16.75 m/s | 1.46 | 0.71 |
| `t3` | `sword_c` | 0, 19, 60 (the end) | `hand_r` 19.95 m/s | 2.44 | 2.36 |
| `tbash` | `shield_bash` | 0, 2, 25 (the end) | `hand_l` 7.28 m/s | 0.37 | 1.47 |
| `trush` | `shield_dash` | 0, 1, 33 (the end) | `hand_l` 7.90 m/s | 0.56 | 1.62 |

| State | Clip | Layer | Length it is stretched onto |
| --- | --- | --- | --- |
| `free` | locomotion: `idle`, `walk`, `jog`, `sprint`, `strafe_l`, `strafe_r`, `back` | whole body | the walk phase (below) |
| `dodge` | `roll` | whole body | the dodge's own `ddur`, else `cls.dodge.dur` (0.44 s: 3.33 times the clip's speed) |
| `guard` | `shield_idle` (a loop) | upper, over locomotion | none: the guard's time, `guardT` |
| `parry` | `shield_idle` | upper | none |
| `hit` | `hit` | upper | 0.34 s |
| `gbreak` | `shield_break` | whole body | 1.0 s |
| `heal` | `consume` | upper | 0.9 s |
| `dead` | `death` | whole body | none: its own 2.4 s, then its last frame |
| `air` | `jump_start`, then `jump_loop` | whole body | none: the start from the take-off, then the loop (below) |
| a landing, in `free` and `guard` | `jump_land`, its first 0.8 s (frames 0 to 24) | whole body, the guard's clip over its arms | 0.2 s (`RIG_CLIPS.tanker.land`) |

The lengths of `hit`, `gbreak` and `heal` are literals in `playerUpdate`, so the table
copies them with a comment. The dodge's is the entity's own `ddur` when it is a
positive number (the simulation and `posePlayer` time the dodge by it; a mate carries
its class's), else the class's `dodge.dur`. A `len` is a number or a function of the
class and the entity.

**The fallback list** (`RIG_FALLBACK.tanker`): `held` (no free clip: being seized, the
arms thrown up against the grip, and the Warden's seize lifts the block root to its
chest), `execute` (no free clip: the finishing blow's lunge and strike), and `hang` and
`climb` (no hang or mantle clip in the packs: "Clips", the ruling on `ClimbUp_1m`; the
block's `ledgePose` puts the hands at the edge, within 0.15 m of its top on the rig), and `wall` and `rope`
(a ruling, 2026-12-14, the same: no pack has a wall run or a rope swing; the block's `wallPose` and
`ropePose` of `07m_moves.js` are drawn, root and all, as `ledgePose` is). A state or
move of a class that is in neither table (a plaque's `inspect`, another class's
`blink`) is on the fallback too, and so is every state of a class with no table. **A key
of `RIG_FALLBACK` is a state's name, or `attack:<id>` for a move** (`attack:execute`
would be the form if the finishing blow were a move; it is a state). `rigPose` does not
read the list: it is the record of what stays on the fallback and why, and `t50`'s table
step holds every move and state to be on a clip or on it, never both.

**Changed from the plan's first choices, after looking:**

- **The guard is `shield_idle`, not `shield_block`.** `shield_block` is UAL2's
  `Sword_Block`: a sword parry that draws the shield arm back (the shield's middle
  goes to 0.24 m behind the body) and returns to rest by 1.0 s, so it neither puts the
  shield forward nor holds. `shield_idle` holds the shield across the chest, its face
  forward (`frontend/shots/sheet-tanker-guard.png`). It loops, on `guardT`.
- **So idle is `idle`, not `shield_idle`.** With the guard on `shield_idle`, an idle
  on it too would make the guard invisible. `idle` carries the shield at the side and
  the guard raises it.
- **`parry` is on the guard's clip, not the fallback.** The simulation has no parry
  state: a parry is the guard inside its window (`guardT <= parryWin`), which is the
  first 0.28 s of every guard. On the fallback each guard would open in the block
  pose and change to the clip at 0.28 s. The block figure has no parry pose either
  (only the glow, which carries over through the torso's emissive). `rigPose` keys the
  window as `parry`, so a parry clip, when there is one, needs only its entry.
- **`t2` ends at frame 16, the end of `Sword_Regular_B`'s strike**, not at the clip's
  end. At the end the middle of the active window falls in the follow-through, the
  mace out to the figure's right and 0.37 m behind it, and the tip check below fails.
  At frame 16 the mace sweeps through during the active window and the move ends
  holding it out to the right, which is exactly where `sword_c` (`t3`) starts: the
  chain runs on without a jump. Left alone, the free state blends it back over
  `RIG_FADE`. `t1` is not cut that way: its end mark is `sword_a`'s last frame (42),
  the end of its recovery, so a `t2` begun after it starts `sword_b` from frame 0 and
  blends from wherever `t1` was over `RIG_FADE`.

**What `rigPose` does**, in order:

- **Its key.** `state`, then for `attack` the move (an entry only if `MOVES` has it and
  the table does), for `guard` the parry window, and whether a landing plays. The key changes, or the time in the
  state goes back (a state begun again: a second hit, the guard pressed again), and a
  blend starts (below).
- **A move**: its clip at `clipTime(marks, wind, act, rec, t)`, so the clip's hit frame
  is drawn as the active window opens, whatever the clip's length.
- **A state with an entry**: its clip at `t / len x dur` when it has a `len`, else at
  `t` (held at the end, or wrapped if the clip loops); the guard's time is `guardT`.
  `upper: true` puts it on the joints from `spine_01` down the tree (spine, neck, head,
  clavicles, arms, hands, fingers; the mask is made once per body from the names and
  parents, `rig.upper`) and leaves the pelvis, its travel and the legs to locomotion.
- **Locomotion** (`free`, and under an upper clip). The moving clips share one phase,
  `ent.walk / 2 pi` of a cycle, so the feet keep the simulation's own step: `walk`
  advances 2.1 radians a metre, one cycle every 3 m. Speed `s` against the class's
  `walk` and `run`: `walk` up to half the walk speed, `walk` to `jog` from there to the
  walk speed, `jog` to `sprint` from there to the run speed; and below half the walk
  speed `idle` (on `G.t`) blends in, all `idle` at rest. Facing one way and moving
  another (a lock held, or the guard, which faces the lock or the camera rather than
  the way it moves) the legs take `strafe_l`, `strafe_r` or `back` by the travel
  (`vx`, `vz`) against the facing; a diagonal blends the two neighbours, so 45 degrees
  to the right is half forward and half `strafe_r`. The three forward clips start on
  the same step (the left foot ahead at phase 0), so they blend cleanly. Wading needs
  no layer: `walk` already follows the slowed speed.
- **The air** (`states.air` has a `start`): a flight a jump began (`ent.leapt`) plays
  `jump_start` from the take-off, then `jump_loop` from the start's end, the seam exact.
  The take-off is told by the speed left, `(leapV() - vy) / gravity()`, as `airPose` tells
  it, since a hit in mid-jump begins `"air"` again; a block's rise in the take-off reads as
  0. A flight no jump began (a walk off an edge, a ledge let go of) plays the loop alone, at
  the state's time, as the block figure has no crouch for it either.
- **A landing** is seen when `landT` rises since the last draw (a landing sets it to
  `LAND.t`, 0.12 s, too short for the clip; a step down off a lip sets nothing). For
  `land.len` (0.2 s) of `G.t` after, in `free` or `guard` and on the ground, the landing's
  first `land.to` seconds (0.8 s: the crouch and the rise back up) are stretched onto it,
  4 times their speed, so it ends standing rather than at the crouch's bottom. It takes
  the whole body in place of locomotion; the guard's clip still goes over its arms. It is
  part of the blend's key (`rig.kLand`), so it fades in and out over `RIG_FADE`: the feet,
  tucked 0.14 m up at a jump's end, come down over that fade. `rig.landS` is the seconds
  into it, -1 with none; `rig.onClip` says whether the last pose was a clip's.
- **No entry**: `rigFallback`.
- **The root (Review Focus 5).** On a clip the rig's root is `M4.trs` of the block
  root's place and yaw (`f.root.r[1]`), its scale times the look's `sc`, and the water's
  sink (`sinkInWater` run on a scratch node at the root's place, so the rule is the
  block's own), with no tilt and no lift. Its height is `bodyY` (the feet, with a step's
  smoothing) plus, while the block figure eases off a ledge, `f.ledge.dy`, how far
  `ledgeEase` drew it off that (a let-go falls from where the hang was drawn, the climb's
  end eases in, and the rig never rises off the block figure). So in the air and landing
  the root is at `p.y`; on a ledge the rig is on the fallback, whose root is the block
  root whole, let down to the arms' length. `posePlayer` tilts the block root -pi/2 and
  lifts it 0.16 m for a death; the death clip lies the body down itself, so taking the
  block root whole would lay it down twice. On the fallback the block root is used
  whole. The block nodes that are not sockets keep the tilted block matrices.
- **The blend at a change.** The pose last drawn (`rig.rot` and `rig.hip`) is copied
  and the new pose is blended from it over `RIG_FADE` (0.08 s, a guess) of `G.t`,
  counted from that last draw, so the first frame after a change is already a fifth of
  the way. The blend's factor is held in `[0, 1]`, so a clock that went back never
  carries the pose past the old one, and a clock that went back before the fade's
  start ends the fade (its start is set to `-Infinity`): else the old pose would be
  held until the clock caught up. **The rule for a stale pose:** a change blends only
  when the last draw was on an earlier clock and no more than `RIG_STALE` (0.25 s)
  before. It was 0.05 s, and that turned blends off on a slow phone: `frame()` caps a
  frame at 0.05 s of clock, run as two steps, so below about 20 fps the last draw was
  exactly 0.05 s back, and the two steps' sum rounds past 0.05 on about two frames in
  five. A figure that was hidden, off screen or just made for longer, a pause, or a
  change with the clock standing still (a test that sets a state and draws) takes its
  new pose at once. The blend is on `G.t` only, never wall time. The root is not
  blended.
- Nothing is allocated per frame: the scratch poses (`pA`, `pB`, `from`) and the key
  are the rig's, the clips are found by name once in `rigMake` (`rig.cl`, each with its
  set's pelvis-travel scale, `body.hip / set hip`).

**A co-op mate** is drawn by the same `rigDraw` with the mate's record (`coopMate`,
`07c_coopclient.js`). What it carries: `state`, `t`, `move` (null unless `MOVES` has
it), `speed`, `yaw`, `guardT` and `sprint` from the wire; `walk`, counted on the page
from the speed; `cls`, `clsId`, `parryWin` and `lock: null` from `makePlayer`; `vx`
and `vz` stay 0. So a mate has no lock and no velocity: its legs are always forward
locomotion (no strafe, a guard on the move walks forward), and everything else plays
as the player's. Every field `rigPose` reads is checked for a number, so a missing
one is 0, never `NaN`. `t27` passes with `FIGS=rigged` as without; its mate bot is a
Fighter or an Assassin (never the Tanker: `coopMateBot` picks the first of
`fighter`, `assassin`, `tanker` that is not the page's class), so its mates draw
blocks. Made a Tanker by hand (a probe, not committed), the mate drew rigged and
finite in `free` at 4.8 and 7.2 m/s, `guard`, `attack` with `t1` and with a
Fighter's move (the fallback), `dodge`, `hit`, `dead` and `held`.

**Known problems** (seen on the contact sheet):

- The roll always rolls forward, as the block figure always crouched: a dodge with no
  input goes backwards, and one with a lock goes sideways, under a forward roll.
- `shield_dash` (`trush`) holds the forearm straight ahead, and the tower shield runs
  along the forearm, so it lies ahead of the Tanker as a flat slab rather than facing
  forward. `sword_c` (`t3`) raises both hands over the head in its wind-up, so the
  shield lies flat above the helm for a moment. Neither reads as broken; both would be
  better with the shield held at the hand (Stage 2's gear).
- `shield_bash` (`tbash`) is a small shield punch with the legs standing, so the bash's
  2.6 m lunge slides the standing feet; `trush`'s 8 m slides `shield_dash`'s crouch.
  At run speed the sprint's own stride is longer than the 3 m a cycle the walk phase
  gives it, so the feet slide a little.
- The swing clips are made for a sword, so the mace's head ends where a blade's tip
  would: in `t1`'s follow-through the mace stands overhead (its tip 2 m up) for most
  of the recovery, and in the dead pose it stands upright beside the body.
- `t2` ends holding the mace out to the right, where `t3` starts, and the free state then
  blends it back to idle over `RIG_FADE`, so after a lone `t2` it reads as held out and
  then snapped back. The wind-ups of `tbash` and `trush` barely move (the clips are
  short punches). A guard while strafing is not on the contact sheet.
- The jacket's gold is mostly hidden at the game's distance: the helm, the block-sized
  shield and the cape cover it, so whether the Tanker "reads as gold" is the owner's
  call. The cape shows as a dark rectangle. The eyebrows are untinted grey.
- The jump's clips are made for empty hands: in the air the tower shield on the forearm
  flies out flat with the arm, and in the landing's crouch the mace head and the shield's
  foot come near the floor. A jump's flight is 0.7 s, so only about the first half of
  `jump_start` (1.33 s) is seen in a hop; the loop shows in longer falls.
- Hanging and climbing are the block figure's poses on the rigged body (`ledgePose` through
  the fallback): the arms straight, no grip of the fingers, and the climb is the block's
  lean and raised knee, not a mantle. They wait for a clip (Stage 2). So do the wall run and
  the rope swing (`wallPose`, `ropePose`; `t50`'s table step holds `wall` and `rope` to the
  fallback list).

**Tests.** `frontend/tests/t50.mjs` (`FIGS=rigged JUMP=1`, `hub`; without `JUMP=1` the jump's steps
pass as skipped), after the finite-matrices step:
the table (every move the Tanker can start, its chain from `cls.chain` along `next`,
`cls.heavy`, `cls.dash` and `trush`, as `attack:<id>`, and the states `free`, `dodge`,
`guard`, `parry`, `hit`, `held`, `gbreak`, `heal`, `execute`, `dead`, each on a clip or
on the fallback and never both, every clip named in a set; it prints the fallback
list); the marks (`0 <= start < hit < end <= dur` and `clipTime` at `wind` is `hit`;
it prints the speed-ups); the tip is where the hit is (in the middle of each move's
active window the mace's tip, `R.nodePos(f.handR, 0, 0, 0.72)`, or for `tbash` and
`trush` the shield's middle, is ahead of the player and within `range + 0.5`
horizontally: `t1` 0.23 m ahead, `t2` 1.14, `t3` 0.58, `tbash` 0.41, `trush` 0.64);
death lies down once (at the clip's end every joint above -0.1 m, the lowest the root
joint at 0, `Head` at 0.155 m, the rig's root untilted and unlifted while the block
root is tilted -pi/2); the feet keep step (at run speed the pose at walk phase `x`
and `x + 2 pi` agree within 1e-4, and half a cycle on differs); the layers (guard on
the move: the legs and the pelvis's travel exactly locomotion's, the upper joints
exactly `shield_idle` at `guardT`); and the blend (a change a frame after the last draw
is between the two poses, `RIG_FADE` later it is the new pose, and a change after a
second unseen, or with the clock standing still, is the new pose at once). The table
and the finite-matrices step take in `air`, `hang` and `climb` (32 states and moves).
After the hall's shots, the jump's steps (they need `JUMP=1`, pass as skipped without
it, and enter worlds of blocks): the clips (`air` is `jump_start` then `jump_loop`, the seam 0 up
to sign; the landing `jump_land` for 0.2 s; `hang` and `climb` on `RIG_FALLBACK` with a
reason naming `ClimbUp_1m`, on no clip, and no `climb_up` in the sets); the air set by
hand (a jump 0.03, 0.25, 1.0 and 1.6 s after its take-off is the start's or the loop's
pose within 1e-4, a walk-off fall the loop's at the state's time, the root at `p.y`
within 0.01); a real jump (41 steps in the air and 12 landing, every one on a clip, the
root at `p.y` within 0.01, the lower ball within 0.06 m of the floor once the landing's
fade is done and between -0.02 and 0.15 m before it, the pelvis down to 0.48 m, then
`free` on locomotion); and a ledge of 2.8 m (hanging and climbing on the fallback, the
rig's root the block root's, let down 0.52 m under `p.y`, both hands 0.14 m under the top
and 0.21 m off the face; the climb's end and a let-go on clips, the rig's root within
1e-4 of the block root's every step).

`frontend/tests/t50-sheet.mjs` (`FIGS=rigged JUMP=1`, `smoke`) is the contact sheet: the Tanker alone
in cave 99 (its enemies taken away) at the game's camera distance, `sheet-tanker-<pose>`
three quarters from the mace side for `idle`, `run`, each move's `-wind` (0.6 of the
wind-up), `-hit` (at `wind`) and `-rec` (half the recovery), `guard`, `dodge`, `hit`,
`gbreak`, `heal` and `death`, and `<move>-hit-cam` from the game's own camera behind
the player. Each step asserts only that the pose was drawn rigged with finite
matrices; the judgement is by eye. What they showed on 2026-12-02: the idle with the
shield at the side and the mace forward; the run leaning into a sprint; `t1`'s wind-up
a deep crouch behind the thrust shield with the mace back, its hit the mace low ahead
and to the right in a lunge; `t2`'s hit the mace ahead and to the left in a backhand,
its recovery the mace held out to the right; `t3`'s hit the mace coming down ahead of
the helm, its recovery bent over the mace held low ahead; `tbash` the shield brought across in front;
`trush` a crouched charge with the shield flat ahead (above); the guard with the
shield across the chest, its face and boss forward; the dodge upside down mid-roll; the
hit the head thrown back; the guard break the shield flung out to the left; the heal
the shield arm raised to the mouth; the death lying on its back on the floor, neither
sunk nor floating. Nothing clips through the shield arm.

Run with `JUMP=1` the sheet also takes the jump (2026-12-11): `jump-<tau>` 1 m up, 0.03,
0.15, 0.35 and 0.6 s after a take-off, `fall` (a walk-off's loop), `land-<s>` 0.02, 0.06,
0.12 and 0.18 s into a landing, and in a world of one 2.8 m wall a real catch:
`hang`, `climb` (0.22 s in) and each `-cam` from behind. What they showed: the take-off
upright with the knees still bent, then the legs tucked and the arms flung up and out
with the mace and shield, the same tuck in the fall; the landing with both feet on the
floor, a deep crouch at 0.06 s with the mace head and the shield's foot near the floor,
rising by 0.12 s and nearly standing, head bowed, at 0.18 s; hanging (the fallback) with
both arms straight up to the edge, the hands at the rim, the body flat to the wall and
the legs hanging; climbing bent over the edge with a knee brought up. Nothing pops
between the states: the air's start blends from the stand, the landing from the tuck.

**Recipe: add a clip for a move** (Stage 2 follows this for each class):

1. Find the clip in a set the look loads (`RIG_LOOKS[cls][0].clips`), or add it to
   `CLIPS` in `frontend/tools/assets/recipes.mjs` and run `npm run assets` ("Clips").
2. `node frontend/tools/assets/marks.mjs <set> <clip>`. `hit` is the frame the hand that hits is
   fastest (the weapon hand; the shield hand for a shield move). `start` is where the
   wind-up begins (0 unless the clip opens with something else) and `end` where it is
   back at rest, or where the next move of the chain's clip begins if the move chains.
3. Add `moves[<id>] = { clip, marks }` to the class's `RIG_CLIPS` entry and take the
   move off `RIG_FALLBACK` if it is there.
4. Run `t50` (or the class's own steps): the marks step, and the tip step, which fails
   when the middle of the active window is in a follow-through behind the body or out
   of reach; move `end` earlier (or `hit`, to the next fastest frame) until it passes.
5. Take the contact sheet and look at the wind-up, hit and recovery. If no marks make
   it read, put the move on `RIG_FALLBACK` with the reason.
6. A state is the same with `states[<state>] = { clip, upper, len }`: `upper` for a
   state the legs keep walking through, `len` when the state has a fixed length in
   the simulation (read it from the class where the code keeps it there). A `start`
   clip plays first, timed by the state's own clock (as `air`'s take-off is).

## The stand-in crowd

Stage 1 ends with a measurement on the owner's phone (design, sections 7 and 9): can
it hold its frame time with the rigged Tanker and a crowd of rigged enemies on
screen? Real rigged enemies are Stage 3's, so a dev switch draws a stand-in crowd:
the dev menu's Stand-in crowd (`devCrowd`, `DEV.crowd`, `dev-menu.md`). It is a
measuring instrument, so what it counts is what was drawn. The code is the end of
`frontend/src/07k_rig.js`; the switch and its button are dev.

- **Which enemies.** `RIG_UPRIGHT` (on `DF`): `husk`, `brute`, `spit`, `drowned`,
  `ohusk`, `obrute`, `ospit` and `warden`, the types that stand on two legs. In
  `render`'s enemy loop, with `DEV && DEV.crowd` and `figsOn()`, an enemy that is
  drawn (`e.vis`), not hidden, not the dummy, of one of those types and with a
  figure is drawn as the stand-in; everything else in the loop is as it was. That
  test is one function, `rigStandIn(e)` (on `DF`): `render`, `rigCrowdPick`, the
  frame test's count and `t52` all call it. `e.vis` is worked out for
  every enemy first, by the same rule, so the nearest can be picked before drawing.
- **What is drawn.** The body `standin` (23 joints, one material, one image), level
  `near` (2,776 triangles) or `far` (800), playing `z_walk` of the set `zombie`, a
  loop, at `G.t` plus a phase from the enemy's index (`i x 0.618` of a cycle), its
  pelvis travel scaled by `body.hip / set hip` (`rigHipK`, which `rigMake` uses too). Its root is the block root's placed
  matrix, `e.fig.root.m`: `poseEnemy` still poses the block figure, then
  `R.placeNode(e.fig.root)` places it (under the bad trip with the trip's scale, as
  `tripDraw` would), and the stand-in is drawn on that root. So the enemy's place,
  yaw, scale (a brute bigger than a husk, the Warden bigger still), water sink, fall
  through a hole, height aloft and death tilt all carry over, and every node the eyes,
  tags, glows and effects read back is placed as the block figure's would be. Its rim
  is `e.fig.rim` and its emissive the block torso's (the hit flash and the wind-up
  glow). It walks whatever the enemy does: it stands in for a cost, not a look.
- **Near and far.** `rigCrowdPick(list, cam)` runs once a frame before the loop. It
  sets `RIG_STAT` to 0 (with the crowd off too, when `render` passes no list) and
  counts the frame; with a list it marks the `RIG_NEAR` (12) drawn upright enemies
  nearest the camera (on the ground plane) by writing this frame's number in
  `e.fig.crowdN`, with no allocation (a fixed insertion list). It returns the frame's
  number. `rigCrowd(e, near, frameNo, i)` draws one: a near figure is posed every
  frame; a far one when `(frameNo + i) % 2 === 0`, or when its joints are older than
  the last frame (just made, or not drawn last frame), and otherwise queues the joints
  it has.
- **A far figure follows its enemy.** What a figure keeps is its joints' skin matrices
  with the root left out (`loc`: `poseMats` run with an identity root), and every
  frame, posed or not, the queued matrices are the root now times `loc`, joint by
  joint. So between posings its joints are a frame old but its place, turn and scale
  are this frame's; the skin matrices with the root in would have left it a step
  behind. `t52` moves an enemy 1 m between a posed and an unposed frame and every
  joint moves exactly 1 m.
- **What a figure owns.** `e.fig.crowd`, made the first time the enemy is drawn as
  the stand-in: `{ body, loc /* nJ x 16 */, i, ph, poseF }`, 1.5 KB. `i` is the index
  it was first drawn at, so its phase and parity stay when the list shifts (enemies
  that are gone are filtered out of `G.enemies`). It lives on the block figure, which
  lives on the enemy: a dead enemy filtered out, a world swapped by `resetRun` or a
  new run takes it with them, and nothing has to clear it. The pose, the joint chain
  and the matrices queued are scratch shared by every figure (`SKIN.queue` copies
  them at once). Nothing is allocated per frame.
- **`RIG_STAT`** `{ near, far, posed }` (on `DF`): the figures queued at each level
  this frame, and those whose joints were worked out this frame. A figure counts only
  when `SKIN.queue` took it.
- **The fallback.** `rigCrowd` returns `false`, drawing and counting nothing, until
  the body and the set are `"ready"` (it calls `ASSETS.want` for both, so the first
  frame with the crowd on fetches them), for a figure whose root is hidden, and when
  `SKIN.queue` is full (`SKIN_MAX`, 256 rows): the loop then draws the block figure
  as before, so a figure past the last row is never drawn with another's joints
  (Review Focus 3).
- **The frame test** (`dev-menu.md`) gains Script ms (`R.stats.js`, the wall time of
  the whole `frame()` call: the page's own work, which the refresh does not cap),
  Figure tris and Stand-ins (the stand-ins its timed frames drew, `12+3`), waits for a
  rigged scene's files before timing it (after the scene has been drawn once, so its
  figures have asked), marks a row whose files failed "(files failed)" and one whose
  files did not come "(files not ready)", and says on its last line what the rows
  drew, not what was asked: `figures rigged` only if the player was skinned in every
  timed frame, `crowd on` only if every row with upright enemies in view drew
  stand-ins, with a note when the drawing differs from the settings, and the scenes
  whose files were not ready named at the end. So a failed stand-in file can never
  be read as a crowd, nor a late one as a scene with no upright enemy. Run it with
  the crowd on for Stage 1's measurement; the pass mark is in "The phone
  measurement".

What `t52` printed in headless SwiftShader (the cave at `devFrameScene("cave")`, the
big cave at `devFrameScene("big")`; one frame each, just after the scene is entered, so the
counts move with the fight, and the frame times mean nothing there). The phone sheet's `12+10`
for the big cave is the end of a timed frame-test row, not this first frame:

| Scene | Near | Far | Posed, two frames | Figure tris | Draws, crowd on / off | Skinned draws, on / off |
| --- | --- | --- | --- | --- | --- | --- |
| cave | 11 | 0 | 11 + 11 | 46,535 | 25 / 113 | 16 / 5 |
| big | 12 | 3 | 14 + 13 | 51,711 | 42 / 159 | 20 / 5 |

**Seen** (`frontend/shots/crowd-cave.png`, `frontend/shots/crowd-big.png`, and a probe lining a husk, a
brute, a spitter and the Warden up side by side, and one in the sewer): every upright
enemy is a stand-in walking hunched with its arms forward, none in its rest pose, at
its own scale (the brute larger than the husk, the spitter a little smaller, the
Warden far larger), feet on the floor; the sewer's rats, brood mothers, bloater and
siren stay block figures and its drowned are stand-ins. **Known problem:** the eyes
are sprites at the block head (`f.headN`), which stands upright where the zombie walk
hunches its head forward, so the eyes float a little above and behind the stand-in's
head. A measuring rig only; Stage 3's enemies bring their own heads.

**Tests.** `frontend/tests/t52.mjs` (`FIGS=rigged`, `smoke`): cave 99 as the Tanker with the
crowd on, standing where `devFrameScene("cave")` stands, once the files are in: near
at most 12; near and far the upright enemies with `e.vis`; two renders posing
`2 near + far` within 1; figure triangles within `16000 + 12 x 3000 + far x 800`;
fewer draws with the crowd on than off; no upright enemy drawn as blocks; with the
crowd off, only the player's five skinned draws. A far figure moved 1 m between a
posed and an unposed frame moves every joint 1 m. A joint texture filled to five
rows from the end draws five stand-ins and the rest as block figures, each refused
once. The same in the big cave, the queue never refusing. The frame test on a rigged
cave with the crowd (figure triangles and skinned draws in the row, the last line
`figures rigged, crowd on`; its Stand-ins what `RIG_STAT` shows for the scene, and
its figure triangles the Tanker's plus `sNear` near and `sFar` far stand-ins', read
from the bodies); the stand-in body held at `"failed"` (the row timed, marked
"(files failed)", no stand-ins, the line `crowd off` with its note); figures at
blocks with the switch on (the line `figures blocks, crowd off` with the note); the
Tanker's body held at `"failed"` (the row timed and marked "(files failed)", the line
`figures blocks (rigged was asked for: files failed ...`); and the cave and the big
cave whose files are still coming after a wait shortened to 0.5 s (`ASSETS.pending`
held at 1, put back in a `finally`; `devFrameTest`'s `files` option) not timed, each
marked "(files not ready)", and the last line ending `files not ready in cave, big,
not timed`, never "no upright enemy in view". Its full joint texture fills the rows
from a wrapped `SKIN.queue` inside the frame, since a frame begins with the queue
empty. Shots `crowd-cave` and `crowd-big`.

## Budgets, measured

The design's budgets (section 9, all guesses) against what the committed files hold, on
2026-12-02, build `b226c1bd`. Bytes are file sizes (`wc -c`, `ls -l`) and MB are 2^20 bytes.
Triangles are the manifest's, which `t47-assets` holds against the files and which an
independent count of each file's index accessors agreed with (15,999 across the Tanker's
five meshes, 2,776 and 800 in the stand-in's two). Image sizes were read from each file's
WebP images.

| Thing | Budget | Measured | Inside or over |
| --- | --- | --- | --- |
| The Tanker's triangles | 16,000 | 15,999 (`main`: cloth 14,180, arm skin 486, brows 119, eyes 174, head 1,040) | inside |
| The Tanker's joints | 53 | 53 | inside |
| The Tanker's textures | two or three, at most 1024 px | five images, none past 1024 on a side: cloth 1024 x 1024, arm skin 411 x 699, brows 285 x 1024, eyes 288 x 199, head 1024 x 748 | the size inside; **the count over**: 5 materials, so 5 draws a Tanker. The design's "two or three" was a guess; 5 draws is under the 13 to 22 of a block player. Stage 2 decides whether to pack the small ones |
| The stand-in near, triangles | 3,000 | 2,776 | inside |
| The stand-in far, triangles | 800 | 800 | inside, at the budget |
| The stand-in's joints | 23 | 23 | inside |
| The stand-in's texture | one 512 px image | one image, an atlas of the cut images, 1755 x 512 (48,244 bytes as WebP), shared by both levels | the count inside; **the width over** (1755 against 512, 3.4 times the pixels of 512 x 512). Accepted for a measuring rig; Stage 3 makes the real enemy bodies |
| Near enemies drawn at once | 12 | `RIG_NEAR` is 12; `t52` reads at most 12 in both caves | inside. Off-screen upright enemies may take near slots, so a measurement is slightly pessimistic |
| The Tanker's first download | 3 MB | manifest 4,066 + `tanker` 542,956 + `core` 339,024 + `tankerclips` 247,748 = 1,133,794 bytes, 1.08 MB. A local run (`frontend/dist/` over http, the harness's server, which does not compress) transferred 1,134,994 bytes for the same four files, 300 bytes each more for headers | inside, at about a third of the budget |
| Everything in `frontend/assets/` | 12 MB | 1,389,360 bytes, 1.32 MB (the two bodies 728,844, the three clip sets 655,796, the manifest and credits 4,720) | inside, at about a ninth |

Both byte rows are as of 2026-12-02; since the jump's clips (2026-12-11) they are
1,231,072 and 1,486,638 bytes (the next paragraph, and "Clips").

Since the jump's clips (2026-12-11): `core` 435,984 and the manifest 4,384, so the
Tanker's first download is 1,231,072 bytes (1.17 MB, about two fifths of its budget) and
all of `frontend/assets/` 1,486,638 (1.42 MB); "Clips" has the measure. The rest below is as it
was measured on 2026-12-02.

The bytes of each file: `tanker` 542,956, `standin` 185,888, `core` 339,024, `tankerclips`
247,748, `zombie` 69,024, `manifest.json` 4,066, `CREDITS.md` 654. Gzip at its default level
(`gzip -c`, not a transfer: Pages serves its own compression) takes `tanker` to 304,504,
`core` to 71,118, `tankerclips` to 60,809 and the manifest to 775, so a compressed
first download would be about 437,000 bytes; the budget is met on file size alone. The
crowd's two extra files (`standin` and `zombie`) were transferred only when the crowd was on:
the whole of `frontend/assets/` as a page fetched it with the crowd on was 1,390,506 bytes.

The numbers that decide Stage 1 (frame times on a phone) are not here: see "The phone
measurement".

## Known gaps

Found by the reviews of Stage 1 and left for later, each with the file and what to do. None
of them is known to break anything today. Fixed in the final pass and so not here: the
page build deleting a folder it did not make, a skinned program that will not build, the
frame test's reasons, the manifest and the look checked, one stand-in test, dotfiles in
`frontend/assets/`, `--raw` with no folder, `frontend/test.mjs`'s undecodable path, `t26` assuming a look,
and the notes on `lit.u`, `attack:<id>` and `t1`'s end mark.

**The reader** (`frontend/src/07i_gltf.js`, `frontend/tests/t48-gltf.mjs`):

- `gltfParse`'s bounds checks trust the file's numbers: a negative `byteOffset`, a missing
  `byteLength` (it reads `NaN`) and a `count` that is not a whole number pass. Check each is a
  non-negative integer before using it.
- A channel with no `target` throws a `TypeError`, not the parser's own `Error` naming it.
  Check `ch.target` and throw the parser's message.
- `clips` is a plain `{}`: an animation named `constructor` or `__proto__` would meet the
  prototype. Make it `Object.create(null)`, and the same for `rig.cl` in `07k_rig.js`.
- A file with no skin makes every node a joint (a guess no real file uses). Throw instead,
  or say in the notes why not.
- Index values are not checked against the vertex count; an index past it draws garbage.
  Check the largest index once per primitive.
- `t48` matches error messages with loose regular expressions, and does not test the clamp of
  a normalised `SHORT` at -32768 or an animation input that does not start at 0.

**The asset step** (`frontend/tools/assets/`, `frontend/tests/t47-assets.mjs`):

- `t47` cannot detect wrong `JOINTS_0` indices (the rest pose hides them). Add a check that
  each vertex's heaviest joint is near it.
- The atlas has no gutter between tiles and the sampler repeats, so the far stand-in shows
  seams. Add a gutter in `pack` (`lib/texture.mjs`) or clamp.
- Images are resized in gamma space (`lib/texture.mjs`). Resize in linear light.
- The quantisation guard in `frontend/build.mjs` (the read-back's limit) is twice the real bound. Set
  it to one step.
- `hip` is the pelvis's height above Y 0 while the soles sit at -0.004 m. Ground the body or
  say which height `hip` means wherever it is used.
- The border bitmask in `lib/body.mjs` breaks past 31 groups (a 32-bit integer). Use a set.
- One hand-weighted vertex at a cuff stops the hands being cut from the full body
  (`lib/body.mjs`, the hands rule). Cut by a share of vertices, not any one.
- Step 4 cannot detect the product order of the carry (S x B^-1 x H against B^-1 x S x H). Add
  the constant bone-offset check on one real clip of each source to the checks run every time.
- Mirror and cut have no automated check. Add one before a recipe uses them.
- A cut is stretched in time by up to half a frame, which moves a hit mark. Snap `from` and
  `to` to whole frames of the source.
- Scale channels are skipped without a check. Throw when a scale key is not 1.
- Nothing asserts that the stand-in's fist and the clips' fist come from the same skeleton.
  Compare the two `fistPose` results.
- `recolour`'s parameters have no unit test, and its band default is 0.1111 where the
  gallery's is 0.11 (its comment calls them the gallery's). Test it and settle the default.
- `sources.json` holds no hash of each raw file, so a changed download is not noticed. Add a
  sha256 for each and check it on read.
- The recipe key `hands` is unused by every recipe. Remove it or use it.
- The clips `shield_block`, `knock` and `z_idle` are shipped and never played. Drop them or
  give them a use.

**The run-time** (`frontend/src/07i_gltf.js` to `frontend/src/07k_rig.js`):

- A body wanted before `R.init` fails for the page's life (no context: `SKIN.ready` throws
  and the body is `"failed"`). Nothing wants one that early today; guard `want` or retry.
- The fallback's `standHip` (`rigMake`) is not scaled by the clip set's pelvis-travel scale.
  It is 1 for the Tanker; scale it when a look's body and clips differ in `hip`.
- `rigCrowd`'s `i` argument matters only on a figure's first draw (its phase and parity are
  kept). Say so at the call or drop it after.
- Upright enemies off screen can take near slots (`rigCrowdPick` reads `e.vis`, which is
  distance only). Accepted: it makes a measurement a little pessimistic.
- The eye and wind-up sprites sit at the block figure's nodes, above and behind the
  stand-ins' hunched heads. Stage 3's enemies bring their own heads and sockets.
- There is no WebGL context-loss handling (there was none before): the bodies, their
  textures and the skinned program are not made again when a lost context comes back.
- A fetch that fails once leaves block figures until the page is reloaded. By design.
- `uTex` in `FS_LIT`'s `TEX` branch (`frontend/src/02_gl.js`) has a fragment shader's default sampler
  precision, `lowp`, so a phone that honours it may band the body's dark colours. Declare it
  `highp sampler2D`: the line is inside `#ifdef TEX`, so a frame with no skinned draw stays
  byte for byte. (A Task 5 review item that the final review did not carry.)

**The tests:**

- `t49-clip` does not test `Quat.nlerp` with `k` outside 0 to 1 or with opposite inputs.
- No test reaches the "manifest has no joints list" message in `makeBody`.
- `t51` cannot show it passes for the right reason: it calls `ASSETS.want` itself.
- `t50` puts the camera's distance and pitch back as literals (5.6, 0.3). Save and restore
  them.
- No test pins the strafe side or the diagonal blend in `rigLoco`, a co-op mate with missing
  fields drawn rigged (only an uncommitted probe checked a Tanker mate), or the fallback
  keeping the block root whole.
- No test pins the reason for `RIG_STALE` being 0.25 (two frames 0.025 s apart expecting a
  blend, as a slow phone's are).
- No test draws hidden or dead upright enemies with the crowd on.
- No committed screenshot shows a creature staying a block figure among stand-ins, or near
  against far detail side by side.
- The frame test's Stand-ins cell shows the last frame's split when the count held and the
  split varied.

**The harness** (`frontend/test.mjs`, `frontend/tests/t46.mjs`):

- `t46`'s `__assetHits() === 0` has no positive control. Fetch `/assets/__probe` once and
  expect 1.
- `frontend/test.mjs`'s MIME table lacks `.webp`, `.svg`, `.css` and `.wasm`.
- `t46.mjs` line 59 is indented wrongly.
