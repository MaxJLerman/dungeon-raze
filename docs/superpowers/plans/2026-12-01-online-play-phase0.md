# Online Play Phase 0 (Measure) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the page a connection log the owner can copy out, emit the co-op host copy as a module, and build the two throwaway room servers (Node and Durable Object) whose measurements decide where co-op rooms will run.

**Architecture:** The wire gains a round-trip echo (a stamp in the page's state, echoed in the snapshot). A new core file keeps 10-second windows of link statistics and the client feeds it. `frontend/build.mjs` writes `frontend/dist/host.mjs` beside the page. A throwaway `spike/` folder wraps that module in one small room driver with a Node shell and a Durable Object shell, and a load script prints the hosting gate's pass marks.

**Tech Stack:** The game's own JavaScript (`frontend/src/*.js`, one function scope, no imports), Node 22, Playwright page tests through `frontend/test.mjs`, `ws` 8 for the Node spike, Wrangler 4 for the Durable Object spike.

**Spec:** `docs/superpowers/specs/2026-12-01-online-play-design.md` (Phase 0 only). Background figures: `research_notes/Fullstack revitalisation/online_play.md`.

**Not in this plan:** the owner's real-network sessions (Task 7 writes their sheet), the adaptive draw delay (planned only if the phone session shows more than about two holds a minute), and Phases 1 to 4.

**One departure from the spec:** the spec's spike has two real pages in a room. A page cannot yet lead a room as a socket client (that is Phase 3), so the spike's leader is a script and one real page joins as the friend. The gate's numbers come from scripted players either way.

## Global Constraints

- Read `CLAUDE.md` and, before editing, the notes file of every system touched: `docs/notes/coop.md` for all of `06c`, `06d`, `07c`, `08e`; `docs/notes/zones.md` for screens; `docs/notes/dev-menu.md` for `frontend/src/dev/`.
- `node frontend/build.mjs` after every source change. The page that runs is `frontend/dist/index.html`.
- All `frontend/src/*.js` share one function scope: declare each name once across `frontend/src/`. No imports or exports in `frontend/src/`.
- Files `01` to `06` load with no DOM, no `window`, nothing at top level that touches the screen. The host copy may name nothing from files `07` on (`frontend/tests/t26-build.mjs` enforces it).
- Clipboard calls start from a click handler and a refusal is caught.
- Put what changes in the system's notes file in the same commit as the code.
- Commits carry no `Co-Authored-By` or `Claude-Session` trailers. Never write a plain plaque code anywhere.
- Work on a branch `feat/online-phase0`, not on `main`.
- Everything under `spike/` is throwaway: no tests beyond the runs named here, and nothing in `frontend/src/` or `frontend/tests/` may import from it.
- Deploying anything to Cloudflare is the owner's step. Do not run `wrangler deploy` or `wrangler login`.

## Review Focus

1. **Clipboard refused** (no permission, insecure context): the button shows "Copy failed" and nothing throws; the log is still reachable through `DF.linkLog.export()`. Test in Task 4.
2. **Tab hidden, then shown:** the log shows one long snapshot gap and `hidden` and `visible` events, not gaps of zero. Wall-clock time is used for that reason. Test in Task 2 (gap) and Task 3 (events).
3. **A stale or wrapped echo:** an echo held 255 ms or more gives no round-trip sample, and a stamp that wrapped past 65,535 ms still gives the right one. Tests in Tasks 1 and 2.
4. **A long session:** the log keeps at most 360 windows (an hour) and drops the oldest. Test in Task 2.
5. **Storage refused or full** (private browsing): saving the log fails silently and the run ends normally. Test in Task 3.

---

### Task 1: The round-trip echo on the wire

**Files:**
- Modify: `frontend/src/06c_coopwire.js` (`COOP_V`, `coopStateEncode`, `coopStateDecode`, `coopSnapEncode`, `coopSnapDecode`, the layout comments)
- Modify: `frontend/src/06d_coophost.js` (`recv`'s STATE branch, `snap(px)`, the proxy made in `join`)
- Modify: `frontend/tests/lib/coop.mjs` (`fakeClient.at`)
- Test: `frontend/tests/coop-wire.mjs`, `frontend/tests/coop-host.mjs`
- Notes: `docs/notes/coop.md` (**The wire**)

**Interfaces:**
- Produces: `coopStateEncode(p, stamp = 0)`: 25 bytes, the old 23 then `stamp` u16 at offset 23. `coopStateDecode(buf)` also returns `stamp`.
- Produces: `coopSnapEncode(t, ack, players, enemies, echo = 0, held = 255)`: header 13 bytes, the old 10 then `echo` u16 at 10 and `held` u8 at 12; records follow at 13. `coopSnapDecode(buf)` also returns `echo` and `held`.
- Produces: `COOP_V = 8`.
- Meaning: `stamp` is the page's wall clock in ms, low 16 bits. `echo` is the stamp of the last state the host took from that page. `held` is the ms between taking that state and sending this snapshot, capped at 255; 255 also means "no state yet".

- [ ] **Step 1: Write the failing wire tests** in `frontend/tests/coop-wire.mjs`, in that file's `check` style:

```js
check("a state carries its stamp", () => {
  const b = W.stateEncode(player, 54321);
  return b.byteLength === 25 && W.stateDecode(b).stamp === 54321 && W.stateDecode(W.stateEncode(player)).stamp === 0;
});
check("a snapshot carries the echo and the held time", () => {
  const s = W.snapDecode(W.snapEncode(1.5, 7, players, enemies, 54321, 33));
  const d = W.snapDecode(W.snapEncode(1.5, 7, players, enemies));
  return s.echo === 54321 && s.held === 33 && d.echo === 0 && d.held === 255 && s.players.length === players.length && s.en.length === enemies.length;
});
check("the wire version is 8", () => host.v === 8);
```

Use the file's existing fixtures for `player`, `players`, `enemies` and `W` (`host.wire`).

- [ ] **Step 2: Write the failing host tests** in `frontend/tests/coop-host.mjs`:

```js
check("a snapshot echoes the last state's stamp", () => {
  const a = fakeClient(h, 1, "fighter");
  a.at(0, 0, { stamp: 1234 }); run(h, 0.1);
  return a.snap.echo === 1234 && a.snap.held <= 50;
});
check("a silent page's echo is marked stale", () => {
  run(h, 1);            // no state for a second
  return a.snap.held === 255;
});
check("a page that has sent no state gets held 255", () => {
  const b = fakeClient(h, 2, "mage", { at: false }); run(h, 0.1);
  return b.snap.held === 255;
});
```

- [ ] **Step 3: Run both to see them fail**

Run: `node frontend/build.mjs && node frontend/tests/coop-wire.mjs && node frontend/tests/coop-host.mjs`
Expected: the new checks FAIL; the old ones pass.

- [ ] **Step 4: Implement.** In `06c` extend both codecs as in Interfaces and set `COOP_V = 8` with a comment saying why. In `06d`: the proxy gets `echo: 0, echoStep: -1`; `recv`'s STATE branch sets `px.echo = st.stamp; px.echoStep = S.step`; `snap(px)` passes `px.echo` and `held = px.echoStep < 0 ? 255 : Math.min(255, Math.round((S.step - px.echoStep) * COOP.STEP * 1000))`. In `frontend/tests/lib/coop.mjs`, `at(x, z, extra)` passes `extra.stamp` as the second argument of `stateEncode`.

- [ ] **Step 5: Run the co-op suite**

Run: `node frontend/build.mjs && for t in coop-wire coop-host coop-warden coop-caves coop-healer; do node frontend/tests/$t.mjs || break; done && node frontend/tests/t26-build.mjs`
Expected: all pass. Fix any test that pinned the old sizes (23, 10) to the new ones (25, 13).

- [ ] **Step 6: Update `docs/notes/coop.md`** (**The wire**: the two new fields, the sizes, `COOP_V` 8) and commit.

```bash
git add frontend/src/06c_coopwire.js frontend/src/06d_coophost.js tests docs/notes/coop.md
git commit -m "feat: the snapshot echoes the page's state stamp, for a round trip"
```

---

### Task 2: The link log

**Files:**
- Create: `frontend/src/07g_linklog.js`
- Modify: `frontend/src/09_main.js` (the `DF` object: add `linkLog`)
- Test: `frontend/tests/t44.mjs` (new)
- Notes: `docs/notes/coop.md` (new section **The link log**), `README.md` (test table row for t44)

**Interfaces:**
- Produces, all times in wall-clock ms:
  - `linkLogReset(kind)`: starts a new log; `kind` is `"socket"`, `"worker"` or `"fake"`.
  - `linkLogSnap(ms, echo, held)`: one snapshot arrived.
  - `linkLogFrame(ms, dtMs, holding, waiting)`: one drawn frame; `holding` true when the drawn time is past the newest snapshot; `waiting` true while "Waiting for the host" shows.
  - `linkLogJump(ms)`, `linkLogBuf(n)`, `linkLogEvent(ms, kind, why = "")`.
  - `linkLogExport()` returns `{ v: 1, build, kind, ua, began, windows, open, events }`.
  - `linkLogSave()`, `linkLogLast()`: `localStorage` key `dr.linklog`; both swallow every error and `linkLogLast` returns `null` on any.
  - `LINKLOG = { WIN: 10000, KEEP: 360, EVENTS: 200 }`.
- A window (and `open`, the unfinished one) is `{ t, snaps, rtt, gap, holds, holdMs, holdMax, jumps, frame, slow, waitMs, buf }`: `t` seconds since the log began; `rtt` `[p50, p95]` or `null` with no sample; `gap` `[p50, p95, p99, max]` of snapshot inter-arrival or `null`; `frame` `[p50, p99]`; `slow` frames over 25 ms; all ms rounded to integers.
- `DF.linkLog = { reset, snap, frame, jump, buf, event, export, save, last }` mapping to the functions above.

Rules the tests do not show: a round-trip sample is `((ms - echo) & 0xffff) - held`, taken only when `held < 255` and the result is from 0 to 10,000. Percentiles are nearest-rank on the window's sorted samples: `a[Math.min(n - 1, Math.ceil(p * n) - 1)]`. A hold is a run of consecutive `holding` frames; it counts in the window where it began, and its `dtMs` add to `holdMs` of the window each frame falls in. A window closes on the first call whose `ms` is 10,000 or more past its start, and `linkLogSave()` runs then.

- [ ] **Step 1: Write the failing tests** as the first steps of `frontend/tests/t44.mjs` (a default-exported array of `{ name, eval }` like `frontend/tests/t27.mjs`; each `eval` returns `{ pass }`):

```js
{ name: "gaps and percentiles", eval: () => { const L = DF.linkLog; L.reset("fake");
    for (let i = 0; i <= 100; i++) L.snap(i * 50, 0, 255);
    const o = L.export().open; return { pass: o.snaps === 101 && o.gap[0] === 50 && o.gap[3] === 50 && o.rtt === null, o }; } },
{ name: "a hidden tab shows as one long gap", eval: () => { const L = DF.linkLog; L.reset("fake");
    L.snap(0, 0, 255); L.snap(50, 0, 255); L.snap(5050, 0, 255);
    return { pass: L.export().open.gap[3] === 5000 }; } },
{ name: "round trip from the echo, wrapped and stale", eval: () => { const L = DF.linkLog; L.reset("fake");
    L.snap(65500, 65370, 30);  // 130 less the 30 held: 100
    L.snap(65616, 65530, 6);   // the clock's low 16 bits wrapped past the stamp: 86 less 6: 80
    L.snap(66000, 500, 255);   // stale: no sample
    const r = L.export().open.rtt; return { pass: r && r[0] === 80 && r[1] === 100, r }; } },
{ name: "holds are runs of holding frames", eval: () => { const L = DF.linkLog; L.reset("fake");
    const f = (ms, h) => L.frame(ms, 16, h, false);
    f(0, false); f(16, true); f(32, true); f(48, false); f(64, true); f(80, false);
    const o = L.export().open; return { pass: o.holds === 2 && o.holdMs === 48 && o.holdMax === 32, o }; } },
{ name: "windows close at 10 s and the log keeps 360", eval: () => { const L = DF.linkLog; L.reset("fake");
    for (let w = 0; w < 400; w++) L.snap(w * 10000, 0, 255);
    const x = L.export(); return { pass: x.windows.length === 360 && x.windows[359].t === 3980 && x.v === 1 && typeof x.build === "string" }; } },
```

- [ ] **Step 2: Run to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t44.mjs node frontend/test.mjs smoke`
Expected: FAIL, `DF.linkLog` is undefined.

- [ ] **Step 3: Implement `frontend/src/07g_linklog.js`** to the Interfaces block, keep events to the last `LINKLOG.EVENTS`, and add `linkLog` to `DF` in `09_main.js`.

- [ ] **Step 4: Run to see them pass**, then `node frontend/tests/t26-build.mjs` (the host copy must not name the new functions).

- [ ] **Step 5: Notes and commit.** `docs/notes/coop.md` gets **The link log** (what each field means, the rules above), `README.md` a t44 row.

```bash
git add frontend/src/07g_linklog.js frontend/src/09_main.js frontend/tests/t44.mjs docs/notes/coop.md README.md
git commit -m "feat: a link log of round trip, snapshot gaps, holds and frame time"
```

---

### Task 3: Feed the log from the client

**Files:**
- Modify: `frontend/src/07c_coopclient.js` (`coopClear`, `coopBegin`, `coopEnd`, `coopRefuse`, `coopSnap`, `coopFrame`, `coopEnemies`, `coopSocketLink`)
- Test: `frontend/tests/t44.mjs`
- Notes: `docs/notes/coop.md` (**The client**, **The link log**)

**Interfaces:**
- Consumes: Task 1's `stamp`, `echo`, `held`; Task 2's functions.
- Produces: `coopWall()` returns `G.manual ? CC.now * 1000 : performance.now()`, so tests that drive the simulation by hand get a deterministic clock.
- Produces: `CC.snapT`, the newest snapshot's host time, `-1` after `coopClear`.

Where each call goes:
- `coopBegin`: `linkLogReset(kind)` with `link.viaRelay ? "socket" : link.solo ? "fake" : "worker"`, then `linkLogEvent(coopWall(), "begin")`.
- `coopFrame`: the state is sent as `coopStateEncode(G.player, Math.floor(coopWall()) & 0xffff)`; every frame while `CC.link` calls `linkLogFrame(coopWall(), dt * 1000, holding, waiting)` with `holding = NET.live && CC.rt >= 0 && CC.snapT >= 0 && CC.rt > CC.snapT` and `waiting` the same condition `coopHud` uses to show `#coopWait`.
- `coopSnap(s)`: sets `CC.snapT = s.t` and calls `linkLogSnap(coopWall(), s.echo, s.held)`.
- `coopEnemies`: `linkLogJump(coopWall())` in the branch that sets `CC.rt = target` when `CC.rt >= 0` before it (a real jump, not the first fix).
- `coopEnd(why)` and `coopRefuse(why)`: `linkLogEvent(coopWall(), "end" | "refuse", why)` then `linkLogSave()`, before the link is cleared.
- `coopSocketLink`: on each send, `linkLogBuf(ws.bufferedAmount)`.
- A `visibilitychange` listener (added once, in the page only, where `07c` adds its other listeners) logs `"hidden"` or `"visible"` while `CC.link` is set.

- [ ] **Step 1: Write the failing tests**, appended to `frontend/tests/t44.mjs`. Use the helper `frontend/tests/t27.mjs` sets up as `window.__co` (copy its setup step):

```js
{ name: "a clean fake link logs its round trip and no holds", eval: () => { const co = window.__co; DF.G.manual = true;
    co.solo({ ping: 100, jitter: 0, loss: 0 }); co.run(25);
    const x = DF.linkLog.export(), w = x.windows[1];
    return { pass: x.kind === "fake" && x.windows.length >= 2 && w.rtt[0] >= 80 && w.rtt[0] <= 150 && w.gap[0] >= 40 && w.gap[0] <= 60 && w.holds === 0 && x.events[0].kind === "begin", w }; } },
{ name: "a lossy link logs holds", eval: () => { const co = window.__co; DF.G.manual = true;
    co.solo({ ping: 200, jitter: 20, loss: 0.05 }); co.run(25);
    const w = DF.linkLog.export().windows; return { pass: w[0].holds + w[1].holds > 0 && w[1].gap[3] > w[1].gap[0], w }; } },
{ name: "ending a run saves the log, and a full store does not throw", eval: () => { const co = window.__co; DF.G.manual = true;
    co.solo({ ping: 50 }); co.run(2);
    const set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("full"); };
    let threw = false; try { DF.coopEnd("left"); } catch (e) { threw = true; }
    Storage.prototype.setItem = set;
    const ev = DF.linkLog.export().events; return { pass: !threw && DF.net() === null && ev[ev.length - 1].kind === "end" && ev[ev.length - 1].why === "left" }; } },
{ name: "hiding the page is logged", eval: () => { const co = window.__co; DF.G.manual = true; co.solo({ ping: 50 }); co.run(1);
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
    const k = DF.linkLog.export().events.map((e) => e.kind); return { pass: k.includes("hidden") && k.indexOf("visible") > k.indexOf("hidden") }; } },
```

If `DF` has no `coopEnd`, add it beside `DF.net`. If the dial's `solo` options are named otherwise, use the names in `frontend/src/dev/20_lagdial.js`. The round-trip bounds assume the dial's `ping` is a round trip; if it is one way, assert 160 to 250.

- [ ] **Step 2: Run to see them fail**, with the command of Task 2 Step 2.

- [ ] **Step 3: Implement** as the list above says.

- [ ] **Step 4: Run** `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t44.mjs node frontend/test.mjs smoke`, then the co-op page tests: `for t in t27 t28; do SCRIPT=$PWD/frontend/tests/$t.mjs node frontend/test.mjs smoke || break; done && SCRIPT=$PWD/frontend/tests/t29.mjs node frontend/test.mjs title`, then `node frontend/tests/coop-e2e.mjs`.
Expected: all pass.

- [ ] **Step 5: Notes and commit.**

```bash
git add frontend/src/07c_coopclient.js frontend/src/09_main.js frontend/tests/t44.mjs docs/notes/coop.md
git commit -m "feat: the co-op client feeds the link log"
```

---

### Task 4: Copying the log out

**Files:**
- Modify: `frontend/index.tpl.html` (`#scr-pause`, the room screen that `openMenu("coop")` shows)
- Modify: `frontend/src/08e_coopui.js` (`coopUiInit`, `coopHud`, `coopRoomOpen`)
- Test: `frontend/tests/t44.mjs`
- Notes: `docs/notes/coop.md` (**The link log**), `docs/notes/zones.md` (the pause and room screens' buttons)

**Interfaces:**
- Consumes: `linkLogExport()`, `linkLogLast()`.
- Produces: `<button id="pauseLog" type="button">Copy connection log</button>` in its own `<div id="pauseLogRow" hidden>` in `#scr-pause` after `#pauseInvite`, shown by `coopHud` during a co-op run. `<button id="roomLog" type="button" hidden>Copy last connection log</button>` on the room screen, shown by `coopRoomOpen` when `linkLogLast()` is not `null`.
- Produces: `coopLogCopy(btn, log)`: writes `JSON.stringify(log)` to the clipboard from the click, sets the button's text to `Copied` or `Copy failed` for 1.5 s, then back. It follows `#pauseCopy`'s handler for the catch.

- [ ] **Step 1: Write the failing tests**, appended to `frontend/tests/t44.mjs`:

```js
{ name: "the pause screen offers the log in a co-op run only", eval: () => { const co = window.__co; DF.G.manual = true;
    if (DF.net()) DF.coopEnd("left"); DF.HUD.update();
    const before = document.getElementById("pauseLogRow").hidden;
    co.solo({ ping: 50 }); co.run(1); DF.HUD.update();
    return { pass: before === true && document.getElementById("pauseLogRow").hidden === false }; } },
{ name: "copying puts the log's JSON on the clipboard", eval: async () => { let got = null;
    navigator.clipboard.writeText = async (t) => { got = t; };
    const b = document.getElementById("pauseLog"); b.click(); await new Promise((r) => setTimeout(r, 50));
    const x = JSON.parse(got); return { pass: x.v === 1 && Array.isArray(x.windows) && b.textContent === "Copied" }; } },
{ name: "a refused clipboard says so and does not throw", eval: async () => {
    navigator.clipboard.writeText = async () => { throw new Error("denied"); };
    const b = document.getElementById("pauseLog"); let threw = false; try { b.click(); } catch (e) { threw = true; }
    await new Promise((r) => setTimeout(r, 50)); return { pass: !threw && b.textContent === "Copy failed" }; } },
{ name: "the room screen offers the last saved log", eval: () => { DF.coopEnd("left"); DF.openMenu("coop");
    return { pass: document.getElementById("roomLog").hidden === false }; } },
```

Use `DF`'s existing names for the HUD update and for opening a menu if they differ.

- [ ] **Step 2: Run to see them fail.**

- [ ] **Step 3: Implement** the markup and the three changes in `08e`.

- [ ] **Step 4: Run** t44, then the screen and controller tests: `for t in t8 t9 t16 t17 t30 t34 t35 t43; do SCRIPT=$PWD/frontend/tests/$t.mjs node frontend/test.mjs smoke || break; done` (use each test's own mode from its notes file where it is not `smoke`), then `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`.
Expected: all pass. Take `frontend/shots/t44-pause-log.png` of the pause screen in a co-op run and look at it.

- [ ] **Step 5: Notes and commit.**

```bash
git add frontend/index.tpl.html frontend/src/08e_coopui.js frontend/tests/t44.mjs docs/notes
git commit -m "feat: copy the connection log from the pause and room screens"
```

---

### Task 5: The host copy as a module, and a bench

**Files:**
- Modify: `frontend/build.mjs`
- Create: `frontend/tools/host-bench.mjs`
- Test: `frontend/tests/t26-build.mjs`
- Notes: `docs/notes/coop.md` (**The host copy**), `CLAUDE.md` (**Rules of the build**: one line saying every build also writes `frontend/dist/host.mjs`)

**Interfaces:**
- Produces: `frontend/dist/host.mjs` (beside the page; beside `--out`'s file when that is given), whose whole text is

```js
export const build = "<COOP_BUILD>";
export function makeHost(localStorage, document, window, navigator) {
<hostSrc>
}
```

  with `hostSrc` the same string the page embeds as `COOP_HOST_SRC`. `makeHost()` returns what `coopMakeHost()` returns. The page still embeds `COOP_HOST_SRC`; removing it is Phase 3.
- Produces: `node frontend/tools/host-bench.mjs [--steps 3600] [--rooms 10]` prints the lines of section 9 of the research notes: step ms (mean, p50, p99, max) and bytes a second for a solo small cave and a big cave for two (seed 99, players at the start and five rooms along the path), and memory per room over `--rooms` more big-cave rooms when run with `--expose-gc`.

- [ ] **Step 1: Write the failing checks** in `frontend/tests/t26-build.mjs`, in its style:

```js
// after each build into its temp dir
const mod = await import(pathToFileURL(join(dir, "host.mjs")).href + "?" + Date.now());
ok("the build writes the host module", typeof mod.makeHost === "function");
ok("the module's stamp is the page's", mod.build === pageStamp && mod.makeHost().build === pageStamp);
ok("a dev and a release build write the same host module", readFileSync(join(devDir, "host.mjs"), "utf8") === readFileSync(join(relDir, "host.mjs"), "utf8"));
```

- [ ] **Step 2: Run** `node frontend/tests/t26-build.mjs`. Expected: the three new checks FAIL.

- [ ] **Step 3: Implement** the write in `frontend/build.mjs`.

- [ ] **Step 4: Run** `node frontend/build.mjs && node frontend/tests/t26-build.mjs`. Expected: PASS.

- [ ] **Step 5: Write `frontend/tools/host-bench.mjs`** from the script in section 9 of the research notes, importing `makeHost` from `frontend/dist/host.mjs` and `fakeClient` from `frontend/tests/lib/coop.mjs`.

Run: `node --expose-gc frontend/tools/host-bench.mjs --steps 600 --rooms 2`
Expected: exit code 0, a "two, big cave" line with a p99 under 5 ms on this machine, and a memory line.

- [ ] **Step 6: Notes and commit.**

```bash
git add frontend/build.mjs frontend/tools/host-bench.mjs frontend/tests/t26-build.mjs docs/notes/coop.md CLAUDE.md
git commit -m "feat: the build writes the host copy as a module, with a bench"
```

---

### Task 6: The Node room spike (throwaway)

**Files:**
- Create: `spike/README.md`, `spike/room.mjs`, `spike/sock-client.mjs`, `spike/node-server.mjs`, `spike/load.mjs`
- Modify: `package.json` (`devDependencies`: `"ws": "^8.21.0"`)

**Interfaces:**
- Consumes: `makeHost` and `build` from `frontend/dist/host.mjs`.
- Produces `spike/room.mjs`: `makeRoom({ makeHost, now, every, cancel })` returns `{ open(send) -> pid | 0, message(pid, data), close(pid), stats() }`.
  - The room calls `host.start({ hub: true })` once. The first open seat is 1, the next 2, a third gets 0. `message` passes an `ArrayBuffer` to `host.recv(pid, buf)`; the page's own hello makes the host join it. `close` calls `host.leave(pid)`. `host.send = (pid, buf) => seat's send(buf)`.
  - It ticks with `every(fn, 1000 / 60)` only while a seat is open, handing `host.tick(Math.min(dt, 0.25))` with `dt` from `now()`. When `dt` is 0 it counts the tick in `zero` and ticks `1 / 60`.
  - `stats()` returns `{ born, ticks, zero, gap: [p50, p99, max], sent, seats }`: `gap` over the last 36,000 tick intervals in ms, `sent` bytes.
- Produces `spike/sock-client.mjs`: `sockClient(url, cls)` resolves to the same object `fakeClient` in `frontend/tests/lib/coop.mjs` returns (`pid, world, snap, nsnap, events, arrive(), at(x, z, extra), ev(name, ...args)`) over a WebSocket, plus `close()` and `closed` (a promise of the close code).
- Produces `spike/node-server.mjs`: port 8790. `POST /new` returns `{ code }`; `GET /room/CODE` upgrades; `GET /stats` returns `{ build, rooms: { CODE: stats }, mem: process.memoryUsage() }`. CORS and frame limits as `relay/worker.js` has them (16,384 bytes, binary only).
- Produces `spike/load.mjs`: `node spike/load.mjs --url http://127.0.0.1:8790 --rooms 2 --minutes 30`. For each room: a leader and a friend by `sockClient`; the leader sends `ev("travel", "cave", 99)`, both `arrive()`; 30 times a second the leader reports the world's spawn and the friend the fifth node of the path, positions taken from a local `makeHost()` started with `{ seed: 99, gate: "cave", two: true }`. Every 10 s it prints one line per room from the stats. At the end it prints the gate's marks, each PASS or FAIL: tick interval p99 at or under 25 ms; longest interval under 250 ms; `zero` equal to 0; no room reset (no socket closed early and `born` unchanged).

- [ ] **Step 1: Write the four files and the README** (what the spike is for, that it is throwaway, how to run each part, the pass marks).

- [ ] **Step 2: Run it for two minutes**

Run: `npm install && node frontend/build.mjs && (node spike/node-server.mjs & echo $! > /tmp/dr-spike.pid) && sleep 1 && node spike/load.mjs --url http://127.0.0.1:8790 --rooms 2 --minutes 2; kill $(cat /tmp/dr-spike.pid)`
Expected: stats lines with 188 enemies' worth of snapshots flowing (`sent` rising by several kB a second per room), and four PASS marks.

- [ ] **Step 3: Join as a real page.** With the server running and one `node spike/load.mjs --rooms 1 --minutes 5 --leader-only` room printed with its code, open `frontend/dist/index.html` served on localhost (as `frontend/tests/coop-e2e.mjs` serves it), run `DF.coopRelay("ws://localhost:8790")` in the console and join with the code. Expected: the page enters the big cave as player 2 and enemies move. Record in `spike/README.md` what was seen, and anything the page refused.

`--leader-only` leaves seat 2 free for the page; add it to `load.mjs`.

- [ ] **Step 4: Commit.**

```bash
git add spike package.json package-lock.json
git commit -m "spike: a room server in Node around the host module (throwaway)"
```

---

### Task 7: The Durable Object room spike, and the session sheet

**Files:**
- Create: `spike/do/worker.js`, `spike/do/wrangler.toml`
- Create: `docs/notes/online-play.md`
- Modify: `CLAUDE.md` (the notes table: a row for online play; **Decisions already made**: the owner's decisions of 2026-12-01), `docs/notes/status.md`, `spike/README.md`

**Interfaces:**
- Consumes: `makeRoom` from `spike/room.mjs`, `makeHost` and `build` from `frontend/dist/host.mjs`, `spike/load.mjs`.
- Produces `spike/do/worker.js`: the same three routes as the Node shell, with `GET /stats/CODE` per room. Class `SpikeRoom` accepts sockets with `server.accept()` (no hibernation API, since the room ticks), and gives `makeRoom` `now: () => performance.now()`, `every: setInterval`, `cancel: clearInterval`.
- Produces `spike/do/wrangler.toml`: `name = "dr-room-spike"`, `main = "worker.js"`, a binding `SPIKE` to class `SpikeRoom`, and a migration with `new_sqlite_classes = ["SpikeRoom"]`, following `relay/wrangler.toml`.
- `spike/load.mjs` reads `/stats/CODE` when `/stats` answers 404.

- [ ] **Step 1: Write the worker and the toml.**

- [ ] **Step 2: Run it locally for two minutes**

Run: `cd spike/do && npx wrangler dev --port 8791 --ip 127.0.0.1` in the background (as `frontend/tests/lib/relay.mjs` starts the relay), then `node spike/load.mjs --url http://127.0.0.1:8791 --rooms 2 --minutes 2`.
Expected: stats lines and the four marks printed. Local `wrangler dev` advances its clock freely and enforces no limits, so these marks only prove the code runs; say so in `spike/README.md`.

- [ ] **Step 3: Write `docs/notes/online-play.md`.** It holds:
  - What Phase 0 is for and the two gates with their pass marks, copied from the spec.
  - **The owner's sessions**, as a sheet: for each of the four sessions in the spec (two computers in two homes for 20 minutes through a boss; a phone on mobile data as the friend; the host hiding its tab for 10 s, 1 minute and 6 minutes; a phone switching Wi-Fi to mobile data mid-fight), who does what, where to press **Copy connection log** on each page afterwards, and where to paste the JSON (`reports/online-sessions/<date>-<n>-<host|friend>.json`). Reading rule from the notes: under about 2 holds a minute, each under 100 ms, the WebSocket is fine; more, the adaptive delay is built and the session repeated; still over about 6 a minute, the transport question reopens.
  - **The Durable Object run**, for the owner: `cd spike/do && npx wrangler deploy`, then `node spike/load.mjs --url https://dr-room-spike.<subdomain>.workers.dev --rooms 2 --minutes 30`, then once more with `--rooms 3`, then a deploy during a run to see what a live room does, then `npx wrangler delete`. What cannot be read from inside (CPU per tick, isolate memory) and where it is on the Cloudflare dashboard. Whether it ran on the Free plan.
  - **The home box day**: `node frontend/tools/host-bench.mjs` on the box, `node spike/node-server.mjs` behind a quick tunnel (`cloudflared tunnel --url http://localhost:8790`, which gives a throwaway `trycloudflare.com` address and needs no domain and no account; the named tunnel on the owner's domain comes when the box serves real rooms), `spike/load.mjs` against the tunnel's hostname from another network, and the four facts to write down (CPU and memory, upload speed at the busiest hour, whether the router's WAN address matches the public one, the round trip through the tunnel against the relay's).
  - An empty **Results** table for both gates.

- [ ] **Step 4: Update `CLAUDE.md`, `docs/notes/status.md` and `spike/README.md`.** `CLAUDE.md`'s table gets a row "Online play: the link log, the host module, the room spike, Phase 0 sessions (`07g`, `tools/`, `spike/`) | `online-play.md`, `coop.md` | coop-\*, t26-build, t27, t28, t29, t44". **Decisions already made** gets: rooms are capped at two players and stay co-op; co-op rooms move to a server (Durable Object first, the owner's home Linux box as staging and fallback) and solo stays simulated on the page and supervised by the server; the single hosted page and the no-dependency rule are retired for the full build; the design is `docs/superpowers/specs/2026-12-01-online-play-design.md`.

- [ ] **Step 5: Run the whole co-op and build suite once more**

Run: `node frontend/build.mjs && for t in coop-wire coop-host coop-warden coop-caves coop-healer coop-relay coop-e2e t26-build; do node frontend/tests/$t.mjs || break; done && for t in t27 t28 t44; do SCRIPT=$PWD/frontend/tests/$t.mjs node frontend/test.mjs smoke || break; done && SCRIPT=$PWD/frontend/tests/t29.mjs node frontend/test.mjs title`
Expected: all pass.

- [ ] **Step 6: Commit.**

```bash
git add spike docs CLAUDE.md
git commit -m "spike: the room in a Durable Object, and the Phase 0 session sheet"
```

---

## After this plan

The branch ends with a pull request. Merging it publishes the link log to the Pages site, which the owner's sessions need. The owner then runs the sessions, the Durable Object run and the home box day from `docs/notes/online-play.md`. Their results decide the two gates, and Phase 1's plan is written from them.
