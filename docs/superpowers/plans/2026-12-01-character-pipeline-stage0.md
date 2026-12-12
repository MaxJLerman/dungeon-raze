# Character pipeline, Stage 0: figures off the room server, and a frame test

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The co-op host copy builds no figure and holds no figure file, and the dev menu can time frames on a phone so that today's build gives a baseline.

**Architecture:** The two values the simulation reads from a figure move into the enemy table. An entity's `fig` becomes a property built on first read through a seam, `FIGS`, that only the page fills. The build then leaves the `05*` files out of the host copy. A dev-menu entry runs three fixed scenes and shows the median and 95th percentile frame time.

**Tech Stack:** The game's own JavaScript (`frontend/src/*.js` in one scope, no imports), `frontend/build.mjs`, Playwright through `frontend/test.mjs`, Node for the host tests.

**Spec:** `docs/superpowers/specs/2026-12-01-character-pipeline-design.md`, sections 5, 9 and 12 (Stage 0).

## Global Constraints

- Read the notes file of every system before editing it (`CLAUDE.md`, "Read before you change code"): `coop.md` (the host copy), `enemies.md`, `d-enemies.md`, `dev-menu.md`, `rendering.md`, and `zones.md` for `enterCave` and `enterHub`.
- `node frontend/build.mjs` after every source change. All `frontend/src/*.js` share one scope: declare a name once across `frontend/src/`.
- Nothing changes on the co-op wire. `COOP_V` stays. `t22`'s hashes stay.
- No move's timing, reach or damage changes. Every value moved is moved exactly.
- Nothing outside `frontend/src/dev/` names anything declared there.
- Core code reads `FIGS` only inside `lazyFig`.
- Notes go in the same commit as the code they describe.
- Commits carry no `Co-Authored-By` or `Claude-Session` trailer. Never write a plain plaque code anywhere.
- The pre-commit hook refuses a commit unless `gh`'s active account is MaxJLerman (`gh auth switch --user MaxJLerman`).
- Do not push, deploy or touch port 8765.

## Review Focus

1. **A class changed mid-run keeps the old class's figure.** After `setClass`, and after the co-op `cls` event on the host and on the client, the next read of `fig` is a new figure of the new class. Test in Task 2.
2. **A rank's or a pair's enemy table loses the moved values.** `rankDefs("D")[t].sc` and `coopTwoDefs()[t].sc` equal `EDEF[t].sc` for every type, and the same for `eye`. Test in Task 1.
3. **A type added later without `sc`** makes the walk rate `NaN` with no error. The all-types check in Task 1 fails on it, and the add-an-enemy recipe says so.
4. **A plain build reached from a public address shows the dev menu.** `devHost` is false for `8.8.8.8`, `172.32.0.1`, `192.169.0.1`, `10.evil.com` and `192.168.1.5.example.com`. Test in Task 4.
5. **A frame test that saw no frames** (a hidden tab) shows a dash, never `NaN`. `frameStats([])` returns `n: 0` with `null`s. Test in Task 4.

---

### Task 1: The enemy table holds scale and eye colour

**Files:**
- Modify: `frontend/src/06_game.js` (the `EDEF` literal near line 1570; reads at 3041, 3126, 3283, 5082, 5118, 5330, 5336, 5393)
- Modify: `frontend/src/06g_grovebeh.js` (`EDEF.puffer`, `.crawler`, `.wailcap`, `.lurkcap`), `frontend/src/06h_mother.js` (`EDEF.mother`), `frontend/src/06b_ebeh.js:187`
- Modify: `frontend/src/07c_coopclient.js:833`, `:1034`
- Modify: `frontend/src/09_main.js` (the `DF` exports)
- Create: `frontend/tests/t45.mjs`, `docs/notes/characters.md`
- Modify: `docs/notes/enemies.md`, `README.md` (test table), `CLAUDE.md` (a table row)

**Interfaces:**
- Produces: `EDEF[type].sc` (number) and `EDEF[type].eye` (`[r, g, b]`) for all 21 types. `e.def.sc` and `e.def.eye` on every enemy, on the host and on the page.

Values, read from today's figure builders:

| Type | `sc` | `eye` |
| --- | --- | --- |
| husk | 1 | `[1, 0.75, 0.2]` |
| rat | 1.2 | `[1, 0.3, 0.2]` |
| brood | 1.9 | `[1, 0.55, 0.3]` |
| drowned | 1.1 | `[0.5, 0.9, 0.8]` |
| bloater | 1 | `[0.7, 1, 0.35]` |
| eel | 1 | `[0.5, 0.95, 0.95]` |
| siren | 1.3 | `[0.55, 1, 0.9]` |
| grabber | 1 | `[0.95, 1, 0.45]` |
| brute | 1.45 | `[1, 0.4, 0.15]` |
| spit | 0.95 | `[1, 0.35, 0.6]` |
| warden | 2.15 | `[1, 0.2, 0.1]` |
| croc | 1.4 | `[1, 0.8, 0.25]` |
| dummy | 1 | `[0, 0, 0]` |
| puffer | 1 | `[0.85, 0.95, 0.3]` |
| crawler | 1 | `[0.95, 0.9, 0.55]` |
| wailcap | 1 | `[1, 0.45, 0.85]` |
| lurkcap | 1 | `[0.85, 1, 0.9]` |
| mother | 2 | `[0.65, 1, 0.88]` |

`ohusk`, `obrute` and `ospit` are spread copies of husk, brute and spit (`overgrow`) and take theirs from them.

- [ ] **Step 1: Record the room's weight before anything changes**

Run: `node frontend/build.mjs && node --expose-gc frontend/tools/host-bench.mjs`
Create `docs/notes/characters.md` with a heading "The room server holds no figure" and paste the three lines printed under "Before (main at 43a1e24)".

- [ ] **Step 2: Write the failing test `frontend/tests/t45.mjs`**

Follow `frontend/tests/t44.mjs` for the shape of a script. One step for now, run in `smoke` mode:

```js
step("the enemy table holds each type's scale and eye colour", `
  const bad = [];
  const same = (a, b) => Array.isArray(a) && a.length === 3 && a.every((v, i) => v === b[i]);
  const tables = [DF.EDEF, DF.rankDefs("D"), DF.coopTwoDefs()];
  for (const t of Object.keys(DF.EDEF)) {
    const f = DF.makeEnemyFig(t);
    for (const d of tables) if (!d[t] || d[t].sc !== f.o.sc || !same(d[t].eye, f.eye)) bad.push(t);
  }
  return { pass: Object.keys(DF.EDEF).length === 21 && bad.length === 0, bad };`),
```

Export `rankDefs`, `coopTwoDefs` and `makeEnemyFig` on `DF` in `frontend/src/09_main.js` if they are not there.

- [ ] **Step 3: Run it and see it fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t45.mjs node frontend/test.mjs smoke`
Expected: FAIL, `bad` lists all 21 types.

- [ ] **Step 4: Add `sc` and `eye` to every `EDEF` entry from the table above**

- [ ] **Step 5: Point the simulation at the table**

Replace `e.fig.o.sc` with `e.def.sc` and `e.fig.eye` with `e.def.eye` at every line listed under Files (in `06b_ebeh.js:187` the enemy is `e` too). After this, `grep -n "\.fig\b" frontend/src/06*.js` shows only the three constructor lines and `06d_coophost.js:771`.

- [ ] **Step 6: Run the tests**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t45.mjs node frontend/test.mjs smoke`, then `t10`, `t11`, `t12`, `t23`, `t24` and `t22` as `enemies.md` and `d-enemies.md` say.
Expected: all pass.

- [ ] **Step 7: Notes**

`enemies.md`, add-an-enemy recipe: a new type sets `sc` and `eye` in its `EDEF` entry, equal to its figure's, and `t45` holds the two together. `README.md`: a row for `t45`. `CLAUDE.md`: a row "Figures as the simulation sees them, the `FIGS` seam, the frame test | `characters.md` | t45, t26, t26-build".

- [ ] **Step 8: Commit**

```bash
git add -A src tests docs README.md CLAUDE.md
git commit -m "refactor: an enemy's scale and eye colour live in the enemy table"
```

### Task 2: A figure is built when it is first read

Superseded in part by commit 83d5f02: `lazyFig` made the host step about three times slower, and `fig` is a plain property set by `figFor`. See `docs/notes/characters.md`.

**Files:**
- Modify: `frontend/src/02_gl.js` (beside `Nd`), `frontend/src/05_figures.js` (last line), `frontend/src/06_game.js` (`makePlayer` near 2222, `setClass` near 2268, `makeEnemy` near 2318, and beside `let DEV = null`), `frontend/src/06d_coophost.js:759-772`, `frontend/src/07c_coopclient.js:1443`, `frontend/src/09_main.js` (the `DF` exports)
- Modify: `frontend/tests/t45.mjs`, `docs/notes/characters.md`

**Interfaces:**
- Consumes: Task 1's `e.def.sc` and `e.def.eye`.
- Produces:
  - `let FIGS = null;` in `frontend/src/02_gl.js`. `frontend/src/05_figures.js` ends with `FIGS = { player: makePlayerFig, enemy: makeEnemyFig };`.
  - `function lazyFig(o, kind, id)` in `frontend/src/06_game.js`: defines `o.fig` as a configurable, enumerable accessor and returns `o`. The getter builds `FIGS[kind](id)` on the first read and returns the same object after; with `FIGS` null it returns `null`. The setter replaces the kept figure. `kind` is `"player"` or `"enemy"`; `id` is a class id or an enemy type.

- [ ] **Step 1: Add the failing steps to `frontend/tests/t45.mjs`**

```js
step("an enemy's figure is built on the first read and kept", `
  const made = [], f0 = DF.FIGS.enemy;
  DF.FIGS.enemy = (t) => (made.push(t), f0(t));
  const e = DF.makeEnemy({ type: "husk", node: 0, x: 0, z: 0, yaw: 0 });
  const before = made.length, a = e.fig, b = e.fig, copy = { ...e };
  DF.FIGS.enemy = f0;
  return { pass: before === 0 && made.length === 1 && a === b && !!a.root && copy.fig === a, before, made };`),
step("a changed class gets a new figure of that class", `
  const p = G.player, was = p.clsId, f1 = p.fig;
  const other = was === "mage" ? "fighter" : "mage";
  DF.setClass(other);
  const f2 = p.fig, again = p.fig;
  DF.setClass(was);
  const f3 = p.fig;
  return { pass: f2 !== f1 && f2 === again && f3 !== f2 && !!f2.root && !!f3.root };`),
step("with no builders a figure reads null", `
  const keep = DF.FIGS.enemy; DF.FIGS.enemy = () => null;
  const e = DF.makeEnemy({ type: "husk", node: 0, x: 0, z: 0, yaw: 0 });
  const none = e.fig; DF.FIGS.enemy = keep;
  return { pass: none === null };`),
```

Export `FIGS`, `lazyFig`, `makeEnemy` and `setClass` on `DF` if they are not there.

- [ ] **Step 2: Run it and see it fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t45.mjs node frontend/test.mjs smoke`
Expected: FAIL (`DF.FIGS` is undefined).

- [ ] **Step 3: Add `FIGS` and `lazyFig`, and use them in the three constructors**

`makePlayer` and `makeEnemy` return `lazyFig({ ... }, kind, id)` with the `fig:` line gone. `setClass` drops `fig:` from its `Object.assign` and calls `lazyFig(p, "player", id)` after it.

- [ ] **Step 4: The two class-change handlers**

In `06d_coophost.js` (the `cls` event) and `07c_coopclient.js:1443`, drop `fig: n.fig` and call `lazyFig(px, "player", n.clsId)` on the object that was assigned to. Neither may read `n.fig`.

- [ ] **Step 5: Run the tests**

Run `t45`, then `t6`, `t22`, `t23`, `t24`, `t25`, `t28`, `t32`, `t36`, `t42` and every `frontend/tests/coop-*.mjs`, each as its notes file says.
Expected: all pass. A host-side test that read `fig` reads `def` in its place.

- [ ] **Step 6: Notes and commit**

`characters.md`: what `FIGS` is, that only `lazyFig` reads it, and that simulation code never reads `fig`.

```bash
git add -A src tests docs
git commit -m "refactor: a figure is built when the page first reads it"
```

### Task 3: The host copy leaves the figure files out

**Files:**
- Modify: `frontend/build.mjs:37-56`, `frontend/tests/t26-build.mjs`, `CLAUDE.md` ("Rules of the build"), `docs/notes/coop.md:20`, `docs/notes/characters.md`

**Interfaces:**
- Consumes: Task 2's `lazyFig`, which returns `null` where `FIGS` is null.
- Produces: the host copy is the files matching `^0[1-46]`. `HOST_MAY_NAME` holds `coopEnd` alone.

- [ ] **Step 1: Write the failing checks in `frontend/tests/t26-build.mjs`**

After the host module is imported:

```js
const hostText = fs.readFileSync(path.join(relDir, "host.mjs"), "utf8");
check("the host copy holds no figure file", !hostText.includes("function makeFigure") && !hostText.includes("EPOSE"));
const { fakeClient } = await import("./lib/coop.mjs");
const room = mod.makeHost();
room.start({ hub: true });
fakeClient(room, 1, "fighter").ev("travel", "cave", 99);
for (let i = 0; i < 120; i++) room.tick(1 / 60);
check(
  "a room's enemies have no figure",
  room.G.enemies.length > 0 && room.G.enemies.every((e) => e.fig === null && e.def.sc > 0),
);
```

Add the `05*` files to the `later` scan (`/^0[57-9].*\.js$/`), remove `setEm` and `sinkInWater` from `HOST_MAY_NAME`, and correct the comment above it.

- [ ] **Step 2: Run it and see it fail**

Run: `node frontend/tests/t26-build.mjs`
Expected: FAIL on "the host copy holds no figure file", as the `05*` files are still in the copy. "A room's enemies have no figure" already passes after Task 2 and is there to hold the rule.

- [ ] **Step 3: Change the filter in `frontend/build.mjs` to `/^0[1-46]/` and its comment**

- [ ] **Step 4: Run the host's tests**

Run: `node frontend/build.mjs && node frontend/tests/t26-build.mjs`, then every `frontend/tests/coop-*.mjs`, `t27`, `t28`, `t29`, `t44`.
Expected: all pass.

- [ ] **Step 5: Weigh the room again**

Run: `node --expose-gc frontend/tools/host-bench.mjs`. Paste the three lines into `characters.md` under "After", with the difference per room in a sentence.

- [ ] **Step 6: Notes and commit**

`CLAUDE.md` and `coop.md` say which files the host copy is (01 to 04 and 06; not 05, the figures) wherever they say `^0[1-6]`, and that a name from `05` or from `07` on must never run there.

```bash
git add -A frontend/build.mjs tests docs CLAUDE.md
git commit -m "build: the host copy leaves the figure files out"
```

### Task 4: The frame test

**Files:**
- Modify: `frontend/src/dev/10_dev.js`, `frontend/tests/t26.mjs`, `frontend/tests/t26-build.mjs`, `docs/notes/dev-menu.md`, `docs/notes/characters.md`

**Interfaces:**
- Produces, all in `frontend/src/dev/10_dev.js` and on `DF`:
  - `devHost(loc)`: as today, and also true for `http:` on a private IPv4 address: `10.x.x.x`, `172.16.x.x` to `172.31.x.x`, `192.168.x.x`, four numeric parts and nothing else.
  - `frameStats(ms: number[]) -> { n, med, p95, max }`: from a sorted copy, `med = s[floor(n * 0.5)]`, `p95 = s[min(n - 1, floor(n * 0.95))]`, each rounded to 0.1. An empty list gives `{ n: 0, med: null, p95: null, max: null }`.
  - `DEV_FRAME_SCENES = ["hall", "cave", "big"]`.
  - `devFrameScene(name) -> { scene, enemies, near }`: `hall` is `enterHub()`; `cave` is `enterCave("cave", 99)`; `big` is `enterCave("cave", 99, true)`. In a cave it sets `DEV.run`, turns god mode on, and stands the player on the node of `world.path` with the most living enemies within 25 m (the first such node on a tie), facing their mean position. `near` is that count.
  - `devFrameTest({ secs = 30, settle = 3, scenes = DEV_FRAME_SCENES } = {}) -> Promise<{ rows, dpr, w, h, ua, build }>`: for each scene it calls `devFrameScene`, plays, lets `settle` seconds pass, then collects the gaps between `requestAnimationFrame` timestamps for `secs` seconds. A row is `{ scene, enemies, near, tris, draws, hidden, ...frameStats(gaps) }`, `tris` and `draws` from `R.stats` on the last frame and `hidden` true if the tab was ever hidden. It ends in the hall with god mode off, keeps the result in `DEV.frames`, and shows it on the dev screen.
- A button `#devFrame` "Frame test (about 100 s)" on the dev screen, and a table `#devFrames` under it: a row per scene with median, 95th percentile, frames, triangles, draws and enemies, then the pixel ratio, the canvas size and the build stamp. A `null` shows as a dash.

- [ ] **Step 1: Write the failing steps in `frontend/tests/t26.mjs`**

Change the `devHost` step:

```js
const yes = [h("file:", ""), h("http:", "localhost"), h("http:", "127.0.0.1"), h("http:", "[::1]"),
  h("http:", "192.168.1.5"), h("http:", "10.0.0.7"), h("http:", "172.16.0.1"), h("http:", "172.31.255.2")];
const no = [h("https:", "maxjlerman.github.io"), h("http:", "8.8.8.8"), h("http:", "172.32.0.1"),
  h("http:", "172.15.0.1"), h("http:", "192.169.0.1"), h("http:", "10.evil.com"),
  h("http:", "192.168.1.5.example.com"), h("https:", "192.168.1.5")];
```

Add:

```js
step("frameStats reads a list of frame gaps", `
  const s = DF.frameStats(Array.from({ length: 100 }, (_, i) => 100 - i));
  const none = DF.frameStats([]);
  return { pass: s.n === 100 && s.med === 51 && s.p95 === 96 && s.max === 100 &&
    none.n === 0 && none.med === null && none.p95 === null && none.max === null, s, none };`),
step("a frame scene stands the player among the cave's enemies", `
  const a = DF.devFrameScene("cave"), big0 = G.world;
  const b = DF.devFrameScene("big");
  const god = DF.DEV.god, more = G.enemies.length > a.enemies;
  DF.devGod(false); DF.enterHub();
  return { pass: a.scene === "cave" && a.enemies > 0 && a.near > 0 && b.near > 0 && more && god && G.world !== big0, a, b };`),
step("a frame test returns a row a scene and shows it", `
  const r = await DF.devFrameTest({ secs: 0.2, settle: 0, scenes: ["hall"] });
  const row = r.rows[0], cells = $("#devFrames").textContent;
  return { pass: r.rows.length === 1 && row.scene === "hall" && row.n >= 1 && row.med > 0 &&
    !/NaN|undefined/.test(cells) && DF.DEV.god === false && typeof r.build === "string", row };`),
```

In `frontend/tests/t26-build.mjs`: the dev build has `devFrameTest`, the release build does not.

- [ ] **Step 2: Run and see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t26.mjs node frontend/test.mjs hub`
Expected: FAIL on the four steps.

- [ ] **Step 3: Implement the five names, the button and the table**

Model the scene on `devBigCave` and the standing and facing on `devMotherStage`. A refused pointer lock is already caught by `play()`.

- [ ] **Step 4: Run the tests**

Run `t26` (hub) and `node frontend/tests/t26-build.mjs`.
Expected: all pass.

- [ ] **Step 5: Notes and commit**

`dev-menu.md`: the wider `devHost` with its reason (a published copy is a release build and has no dev file, so only a plain build served on a home network gains the menu), and the frame test. `characters.md`: a section "The phone baseline" with how to run it (`node frontend/build.mjs && npm run dev`, then `http://<this machine's address>:8000` on the phone, Dev menu, Frame test, screen kept on), that a build holding the screen's refresh reads one refresh period so spare capacity does not show, and an empty table for the owner's numbers: scene, median, 95th percentile, triangles, enemies, phone, date.

```bash
git add -A src tests docs
git commit -m "dev: a frame test of three scenes, reachable from a phone on the home network"
```

---

## After the tasks

- Run once more on the finished branch: `t6`, `t10`, `t11`, `t12`, `t22` to `t29`, `t32`, `t36`, `t42`, `t44`, `t45`, `node frontend/tests/t26-build.mjs` and every `frontend/tests/coop-*.mjs`.
- **The owner's step, not a task:** run the frame test on the phone from this branch and fill the table in `characters.md`. Stage 1's last step compares against it.
