# Controller Layouts and a Sound Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two controller layouts a player can pick on a new tab of the Controls screen, with a drawn controller that labels every button, and a sound button on the main menu.

**Architecture:** A layout is a plain table of bindings beside `DEFAULT_PAD` in `06_game.js`; picking one copies it into `PAD_BIND`, and which one is in use is worked out by comparing. The drawing is an SVG string built by a pure function in `08d_pad.js` from the live `PAD_BIND`. The Controls screen keeps one game state and gains two panes. Sound becomes a saved option that the button, the M key and a pad's mute binding all flip through one function.

**Tech Stack:** Plain JavaScript concatenated into one function scope, one HTML template, Playwright test scripts driven through `window.DF`.

**Spec:** `docs/superpowers/specs/2026-11-29-controller-layouts-design.md`. Read it first; this plan does not repeat its reasons.

## Global Constraints

- Read before editing: `docs/notes/input.md`, `controller.md`, `zones.md` (main menu, screens), `touch.md` (the Controls screen under touch), `hidden-classes.md`.
- `node frontend/build.mjs` after every source change. The page under test is `frontend/dist/index.html`.
- All `frontend/src/*.js` share one function scope: declare a name once across `frontend/src/`.
- `06_game.js` and `04_audio.js` are in the co-op host copy: no DOM, no `window`, nothing from a file of `07` on. `node frontend/tests/t26-build.mjs` checks it.
- Game code reads input with `held(action)` and `hit(action)` only.
- Everything is generated in code or inlined. No image files, no dependencies.
- Never commit a plain plaque code. `frontend/tests/codes.local.json` is a link to the owner's ignored file; do not print or copy it.
- Notes go in the same commit as the code they describe.
- Commits carry no `Co-Authored-By: Claude` or `Claude-Session` trailers.
- Tests run as `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/<t>.mjs node frontend/test.mjs <mode>`; a phone as `DEVICE=<id> SCRIPT=... node frontend/test.mjs <mode>`. Screenshots land in `frontend/shots/` and must be looked at.

## Review Focus

Conditions the spec implies that a player will meet. Each has a test in the task named.

1. A saved custom set that is not a table of valid codes (hand-edited or from a later build): it is dropped, nothing throws, the bindings still load. (Task 1)
2. Sound muted before the first click or key, then audio starts: it stays silent. (Task 3)
3. A phone with the Controller layout tab open has its pad unplugged: the screen falls back to the Bindings pane with the touch settings, and nothing is stranded. (Task 2)
4. A custom set with D-pad directions, View or Create and the touchpad bound, and with an action unbound: the drawing labels the bound ones, skips the unbound action and does not throw. (Task 2)
5. The pad family changes while the tab is open (a second pad pressed): the box text, the glyphs and the labels all change together. (Task 2)

---

### Task 1: Layout tables, the shared pair, custom memory and saves

**Files:**
- Modify: `frontend/src/06_game.js` (the bindings block at 105-175, `saveOpt`, `loadOpt`, `setPadBind`)
- Modify: `frontend/src/09_main.js` (`#btnDefaults` handler, the `DF` export list)
- Modify: `frontend/tests/t16.mjs`, `frontend/tests/t18.mjs`
- Modify: `docs/notes/input.md`, `docs/notes/controller.md`

**Interfaces:**
- Produces, all in `06_game.js` and all on `DF`:
  - `DEFAULT_PAD`: the Shoulder attacks table. `interact` is `"P:5"`; no action holds `"P:0"`.
  - `PAD_LAYOUTS = { shoulder: DEFAULT_PAD, face: {...} }`, in that order. Face: `light "P:2"`, `interact "P:2"`, `heavy "P:3"`, `guard "P:4"`, `special "P:6"`, `dodge "P:1"`, `sprint "P:10"`, `lock "P:11"`, `heal "P:5"`, `tool "P:7"`, `mute null`.
  - `PAD_SAVE = { custom: null }`: the remembered custom table, or `null`.
  - `padLayout(): "shoulder" | "face" | "custom"`: compares `PAD_BIND` with each table over the keys of `DEFAULT_PAD`.
  - `applyPadLayout(id): boolean`: copies the table into `PAD_BIND` and saves. `"custom"` copies `PAD_SAVE.custom` and returns `false`, changing nothing, when there is none. Never touches `BIND` or `OPT`.
  - `setPadBind(a, code)`: same signature, new rules below.

- [ ] **Step 1: Write the failing tests in `frontend/tests/t16.mjs`**

Change `EXPECT.interact` to `"P:5"`. Add these steps after "saving", each ending `reset()`; `reset` must also set `DF.PAD_SAVE.custom = null`.

```js
step("the two layouts", `
  const L = DF.PAD_LAYOUTS, face = { light: "P:2", interact: "P:2", heavy: "P:3", guard: "P:4", special: "P:6", dodge: "P:1", sprint: "P:10", lock: "P:11", heal: "P:5", tool: "P:7", mute: null };
  const same = (a, b) => Object.keys(DF.DEFAULT_PAD).every((k) => a[k] === b[k]);
  const keysWere = JSON.stringify(DF.BIND), optWas = JSON.stringify(DF.OPT);
  const c = { order: Object.keys(L).join() === "shoulder,face", def: L.shoulder === DF.DEFAULT_PAD, face: same(L.face, face),
    free: !Object.values(L.shoulder).includes("P:0") && !Object.values(L.face).includes("P:0"),
    dpad: ![12, 13, 14, 15].some((i) => Object.values(L.shoulder).concat(Object.values(L.face)).includes("P:" + i)),
    starts: DF.padLayout() === "shoulder" };
  c.applied = DF.applyPadLayout("face") === true && same(DF.PAD_BIND, face) && DF.padLayout() === "face" && DF.PAD_BIND !== L.face;
  c.saved = JSON.parse(localStorage.getItem("dungeon-raze.v2")).p.light === "P:2";
  c.keyboard = JSON.stringify(DF.BIND) === keysWere && JSON.stringify(DF.OPT) === optWas;
  c.back = DF.applyPadLayout("shoulder") && DF.padLayout() === "shoulder";
  c.noCustom = DF.applyPadLayout("custom") === false && DF.padLayout() === "shoulder";
  reset(); return { pass: Object.values(c).every(Boolean), c };`),
step("attack and interact share a button and no other pair can", `
  const B = DF.PAD_BIND, c = {};
  DF.setPadBind("heal", "P:5"); c.third = B.heal === "P:5" && B.light === "P:2" && B.interact === "P:2";
  reset(); DF.setPadBind("light", "P:3"); c.together = B.light === "P:3" && B.interact === "P:3" && B.tool === "P:5";
  reset(); DF.setPadBind("interact", "P:1"); c.eitherWay = B.interact === "P:1" && B.light === "P:1" && B.dodge === "P:5";
  reset(); DF.setPadBind("interact", "P:0"); c.splits = B.interact === "P:0" && B.light === "P:5";
  DF.setPadBind("interact", "P:7"); c.plainSwap = B.interact === "P:7" && B.heavy === "P:0" && B.light === "P:5";
  DF.setPadBind("interact", "P:5"); c.rejoin = B.interact === "P:5" && B.light === "P:5" && B.heavy === "P:0";
  // any run of rebinds: the only two actions on one button are attack and interact
  reset(); let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) >>> 0) % n, acts = Object.keys(B), bad = [];
  for (let i = 0; i < 400; i++) {
    DF.setPadBind(acts[rnd(acts.length)], DF.PAD_CODES[rnd(DF.PAD_CODES.length)]);
    const by = {}; for (const a of acts) if (B[a]) (by[B[a]] = by[B[a]] || []).push(a);
    for (const k in by) if (by[k].length > 1 && by[k].sort().join() !== "interact,light") bad.push([i, k, by[k]]);
  }
  c.onlyPair = bad.length === 0;
  reset(); return { pass: Object.values(c).every(Boolean), c, bad: bad.slice(0, 3) };`),
step("a custom set is remembered", `
  const c = {}, snap = () => JSON.stringify(DF.PAD_BIND);
  c.none = DF.PAD_SAVE.custom === null;
  DF.setPadBind("heal", "P:12"); const mine = snap();
  c.custom = DF.padLayout() === "custom" && JSON.stringify(DF.PAD_SAVE.custom) === mine && DF.PAD_SAVE.custom !== DF.PAD_BIND;
  DF.applyPadLayout("face"); c.kept = DF.padLayout() === "face" && JSON.stringify(DF.PAD_SAVE.custom) === mine;
  c.restored = DF.applyPadLayout("custom") === true && snap() === mine;
  DF.saveOpt(); Object.assign(DF.PAD_BIND, DF.DEFAULT_PAD); DF.PAD_SAVE.custom = null; DF.loadOpt();
  c.reloaded = snap() === mine && JSON.stringify(DF.PAD_SAVE.custom) === mine;
  DF.applyPadLayout("face"); DF.saveOpt(); DF.PAD_SAVE.custom = null; DF.loadOpt();
  c.reloadedUnderLayout = DF.padLayout() === "face" && JSON.stringify(DF.PAD_SAVE.custom) === mine;
  DF.openMenu("controls"); document.getElementById("btnDefaults").click();
  c.forgotten = DF.padLayout() === "shoulder" && DF.PAD_SAVE.custom === null && JSON.parse(localStorage.getItem("dungeon-raze.v2")).pc === null;
  DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
step("saves from before the layouts, and saves that are damaged", `
  const old = { ...DF.DEFAULT_PAD, interact: "P:0" }, c = {};
  const load = (save) => { localStorage.setItem("dungeon-raze.v2", JSON.stringify({ b: DF.BIND, o: DF.OPT, ...save })); Object.assign(DF.PAD_BIND, DF.PAD_LAYOUTS.face); DF.PAD_SAVE.custom = { light: "P:1" }; DF.loadOpt(); return { ...DF.PAD_BIND }; };
  let b = load({ p: old }); c.oldDefault = DF.padLayout() === "shoulder" && b.interact === "P:5" && DF.PAD_SAVE.custom === null;
  b = load({ p: { ...old, heal: "P:12" } }); c.oldCustom = b.interact === "P:0" && b.heal === "P:12" && b.light === "P:5" && DF.padLayout() === "custom" && DF.PAD_SAVE.custom.heal === "P:12";
  b = load({ p: { light: "P:5" } }); c.oldSparse = DF.padLayout() === "shoulder";
  b = load({ pv: 2, p: old }); c.chosenCross = b.interact === "P:0" && DF.padLayout() === "custom";
  const face = { ...DF.PAD_LAYOUTS.face }; delete face.tool;
  b = load({ pv: 2, p: face }); c.missingFromFace = b.tool === "P:7" && DF.padLayout() === "face";
  for (const pc of ["x", 4, [], { light: "bogus" }, { light: "P:9" }]) { b = load({ pv: 2, p: DF.DEFAULT_PAD, pc }); if (DF.PAD_SAVE.custom !== null || DF.padLayout() !== "shoulder") c.badCustom = false; }
  c.badCustom = c.badCustom !== false;
  reset(); DF.saveOpt(); return { pass: Object.values(c).every(Boolean), c };`),
```

Add `PAD_CODES` to the `DF` list in `09_main.js` for the third of these.

- [ ] **Step 2: Write the failing test in `frontend/tests/t18.mjs`**

Change line 25's pad expectation to `DF.DEFAULT_PAD.interact === "P:5"`. Add a step after the existing pad step (the one that binds Interact to `P:13`), using that step's fake pad shape:

```js
step("on a pad the attack button inspects at a plaque and does not swing", `
  const pad = (i) => [{ index: 0, connected: true, mapping: "standard", id: "fake", axes: [0, 0, 0, 0], timestamp: performance.now(),
    buttons: Array.from({ length: 18 }, (_, k) => ({ pressed: k === i, value: k === i ? 1 : 0 })) }];
  const press = (i) => { navigator.getGamepads = () => pad(i); DF.sim(2 / 60, () => DF.PAD.poll(1 / 60)); navigator.getGamepads = () => pad(-1); DF.sim(0.6, () => DF.PAD.poll(1 / 60)); };
  const c = {};
  for (const [id, btn] of [["shoulder", 5], ["face", 2]]) {
    DF.applyPadLayout(id); DF.enterHub(); ${stand}
    press(btn); c[id + "Opens"] = p.state === "inspect";
    press(btn); c[id + "Closes"] = p.state === "free" && G.insp === null;
    p.x = 0; p.z = -10; DF.sim(0.05); press(btn); c[id + "Swings"] = p.state === "attack" || p.comboT > 0 || p.state !== "free";
  }
  DF.applyPadLayout("shoulder"); navigator.getGamepads = () => []; DF.PAD.poll(0);
  return { pass: Object.values(c).every(Boolean), c };`),
```

Read the neighbouring steps first and match how they restore the page; adjust the "swings" check to whatever those steps use to see an attack.

- [ ] **Step 3: Run both to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t16.mjs node frontend/test.mjs smoke` and `SCRIPT=$PWD/frontend/tests/t18.mjs node frontend/test.mjs hub`
Expected: "default bindings" and the new steps fail; exit code 1.

- [ ] **Step 4: Implement in `frontend/src/06_game.js`**

- The tables, `PAD_SAVE`, `padLayout`, `applyPadLayout` as in Interfaces.
- `setPadBind(a, code)`. Let `old = PAD_BIND[a]`, `pair` be the other of `light` and `interact` (none for any other action), `shared` be true when `pair` holds `old` and `old` is not null, and `holders` be every other action that holds `code`.
  - `pair` holds `code`: set `a` alone. Nobody moves.
  - `holders` is empty: set `a` alone.
  - Otherwise: every holder takes `old`, `a` takes `code`, and when `shared`, `pair` takes `code` too.
  - Then, if `padLayout()` is `"custom"`, `PAD_SAVE.custom` becomes a copy of `PAD_BIND`. Save.
  - A `code` of `null` only unbinds `a`. Binding an unbound action (`mute`) onto a held button still leaves the holders unbound, as today; that is not changed here.
- `saveOpt` also writes `pc: PAD_SAVE.custom` and `pv: 2`.
- `loadOpt`, replacing the pad loop. A value is *held* when the save has that key and it is `null` or in `PAD_CODES`.
  - No `pv`: `OLD` is `DEFAULT_PAD` with `interact: "P:0"`. Each action takes its held value, else `OLD`'s. If the result equals `OLD` exactly, take `DEFAULT_PAD` instead.
  - `pv === 2`: `base` is the first table in `PAD_LAYOUTS` that every held value agrees with, else `DEFAULT_PAD`. Each action takes its held value, else `base`'s.
  - Then `PAD_SAVE.custom`: with `pv === 2` and a `pc` that is a plain object in which every key of `DEFAULT_PAD` is held, a copy of those keys; otherwise a copy of `PAD_BIND` when `padLayout()` is `"custom"`; otherwise `null`.
  - A save with no `p` leaves `PAD_BIND` alone and sets `PAD_SAVE.custom = null`.
- `#btnDefaults` in `09_main.js` sets `PAD_SAVE.custom = null` before it saves.

- [ ] **Step 5: Run the tests to see them pass**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t16.mjs node frontend/test.mjs smoke`, `SCRIPT=$PWD/frontend/tests/t18.mjs node frontend/test.mjs hub`, `node frontend/tests/t26-build.mjs`
Expected: `all passed` for each. An older t16 or t18 step that fails only because Interact left Cross is updated to the new default, not worked around.

- [ ] **Step 6: Notes, then commit**

`input.md`: Interact's pad default, the shared pair and why the press is read correctly. `controller.md`: `PAD_LAYOUTS`, `padLayout`, `applyPadLayout`, `PAD_SAVE`, the three rebind cases, `pc` and `pv` in the save, the old-save rule.

```bash
git add frontend/src/06_game.js frontend/src/09_main.js frontend/tests/t16.mjs frontend/tests/t18.mjs docs/notes/input.md docs/notes/controller.md
git commit -m "feat: two controller layouts, with interact on the attack button"
```

---

### Task 2: The Controller layout tab and the drawing

**Files:**
- Modify: `frontend/index.tpl.html` (`#scr-controls` markup near 2322, styles near 1777 and 1865-1925)
- Modify: `frontend/src/08d_pad.js` (after `padName`)
- Modify: `frontend/src/09_main.js` (`renderControls`, `openMenu`, the Controls click listener, the `DF` list)
- Modify: `frontend/tests/t16.mjs`, `frontend/tests/t17.mjs`
- Modify: `docs/notes/controller.md`, `docs/notes/touch.md`

**Interfaces:**
- Consumes: `PAD_LAYOUTS`, `PAD_SAVE`, `padLayout()`, `applyPadLayout(id)`, `PAD_BIND`, `ACTIONS`, `padName(code, fam)`, `PAD.fam`.
- Produces:
  - `padDrawSvg(bind, fam, layout): string` in `08d_pad.js`, on `DF`: the whole `<svg class="paddraw" viewBox="-40 84 980 304">`. Pure: no DOM, no globals but `ACTIONS` and `padName`.
  - Markup: `#ctlTabs` holding `#tabBinds` and `#tabLayout`; `#paneBinds` (class `pane`) wrapping everything `#scr-controls` holds today between the heading and the Back row; `#paneLayout` (class `pane`) holding `#layouts` and `#padDraw`. Layout boxes are `button[data-layout="shoulder|face|custom"]` inside `#layouts`.
  - `ctlTab` in `09_main.js`: `"binds"` or `"layout"`. `openMenu("controls")` sets it to `"binds"`.

**The drawing's rules** (geometry is in the spec; keep those coordinates):
- Every `<text>` label carries `data-code="P:n"` (the D-pad's shared label `data-code="dpad"`), and every button shape `data-btn="P:n"`.
- A button's label is the names of the actions bound to it, in `ACTIONS` order, joined with ` · `. Names are the `ACTIONS` labels except `heal` is "Flask" and `mute` is "Sound". Its key name is `padName(code, fam)`.
- Left stick: "Move", right stick: "Look", each followed by ` · press <name> to sprint` / `to lock on` for those two actions and ` · press <name> for <label, lower case>` for any other bound to `P:10` or `P:11`.
- A shape whose button holds `light` or `heavy` gets class `atk`.
- Nothing bound to a button: no label. Except, when `layout` is not `"custom"`: `P:0` reads "Jump (not built yet)" and the D-pad reads "Empty, kept for later abilities", both with class `soft`.
- Bound D-pad directions: one line each, stacked in the left column around y 205, 22 apart, named by `padName` ("D-pad up").
- `P:8` and `P:17` when bound: a line each, centred at x 450, y 345 and 367, with no leader.
- Face buttons show their glyph for `fam` inside the circle.

- [ ] **Step 1: Write the failing tests in `frontend/tests/t16.mjs`**

Add before "pad fight shot". `PS` is the DualSense id that file already uses.

```js
step("the controller layout tab", `
  const q = (s) => document.querySelector(s), shown = (e) => !!e && e.getClientRects().length > 0;
  const lab = (code) => { const t = q('#padDraw text[data-code="' + code + '"]'); return t ? t.textContent.replace(/\\s+/g, " ").trim() : null; };
  const c = {};
  DF.show("title"); DF.openMenu("controls");
  c.opensOnBindings = shown(q("#binds")) && !shown(q("#padDraw")) && q("#tabBinds").classList.contains("on");
  q("#tabLayout").click();
  c.switched = !shown(q("#binds")) && shown(q("#padDraw svg")) && q("#tabLayout").classList.contains("on") && !shown(q("#btnDefaults")) && shown(q("#scr-controls [data-back]"));
  const box = (id) => q('#layouts [data-layout="' + id + '"]');
  c.boxes = box("shoulder").classList.contains("on") && !box("face").classList.contains("on") && box("custom").disabled;
  c.boxText = box("shoulder").textContent.includes("Strike with RB and RT.") && box("face").textContent.includes("Strike with X and Y.");
  c.noGames = !/god of war|jedi|in the style/i.test(q("#scr-controls").textContent) && !/pauses\\./i.test(q("#paneLayout").textContent);
  c.shoulder = lab("P:5") === "RB Attack · Interact" && lab("P:7") === "RT Heavy attack" && lab("P:2") === "X Flask" && lab("P:3") === "Y Class tool" && lab("P:6").endsWith("LT") && lab("P:4").startsWith("Guard and parry");
  c.empty = lab("P:0") === "A Jump (not built yet)" && lab("dpad").startsWith("Empty, kept for later abilities");
  c.sticks = lab("P:10").startsWith("Move · press LS to sprint") && lab("P:11").endsWith("Look · press RS to lock on");
  const atk = () => [...document.querySelectorAll("#padDraw .atk")].map((e) => e.dataset.btn).sort().join();
  c.amber = atk() === "P:5,P:7";
  box("face").click();
  c.picked = DF.padLayout() === "face" && box("face").classList.contains("on") && lab("P:2") === "X Attack · Interact" && lab("P:5") === "RB Flask" && atk() === "P:2,P:3";
  c.stillThere = G.state === "controls" && shown(q("#padDraw svg"));
  DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
step("the drawing follows the pad family and a custom set", `
  const q = (s) => document.querySelector(s);
  const lab = (code) => { const t = q('#padDraw text[data-code="' + code + '"]'); return t ? t.textContent.replace(/\\s+/g, " ").trim() : null; };
  const c = {};
  DF.show("title"); DF.openMenu("controls"); q("#tabLayout").click();
  pads(mk({ id: PS, b: { 12: 1 } })); tick(2); pads(mk({ id: PS })); tick(2);
  c.ps = lab("P:5") === "R1 Attack · Interact" && lab("P:0") === "✕ Jump (not built yet)" && q('#layouts [data-layout="face"]').textContent.includes("Strike with Square and Triangle.") && q('#layouts [data-layout="shoulder"]').textContent.includes("Strike with R1 and R2.");
  // a custom set: D-pad, Create and the touchpad bound, an action unbound
  DF.setPadBind("heal", "P:12"); DF.setPadBind("tool", "P:8"); DF.setPadBind("dodge", "P:17"); DF.PAD_BIND.guard = null; DF.renderControls();
  const all = q("#padDraw").textContent;
  c.custom = DF.padLayout() === "custom" && q('#layouts [data-layout="custom"]').classList.contains("on") && !q('#layouts [data-layout="custom"]').disabled;
  c.customDraw = /D-pad up/.test(all) && /Flask/.test(all) && /Create/.test(all) && /Touchpad/.test(all) && !/Guard and parry/.test(all) && !/not built yet|kept for later/.test(all);
  q('#layouts [data-layout="shoulder"]').click(); c.away = DF.padLayout() === "shoulder" && !q('#layouts [data-layout="custom"]').disabled;
  q('#layouts [data-layout="custom"]').click(); c.back = DF.padLayout() === "custom" && DF.PAD_BIND.heal === "P:12";
  // a pure function: it draws a table it is handed, and an empty one
  c.pure = DF.padDrawSvg({}, "xbox", "custom").startsWith("<svg") && DF.padDrawSvg(DF.PAD_LAYOUTS.face, "ps", "face").includes("Attack · Interact");
  pads(mk()); tick(2); DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
step("a pad reaches the tabs and picks a layout", `
  const q = (s) => document.querySelector(s), c = {};
  const press = (i) => { pads(mk({ b: { [i]: 1 } })); tick(2); pads(mk()); tick(3); };
  DF.show("title"); DF.openMenu("controls"); pads(mk()); tick(2);
  DF.PAD.setFocus(q("#tabLayout")); press(0);
  c.tab = q("#tabLayout").classList.contains("on") && q("#padDraw svg") !== null;
  DF.PAD.setFocus(q('#layouts [data-layout="face"]')); press(0);
  c.picked = DF.padLayout() === "face" && DF.PAD.focus === q('#layouts [data-layout="face"]') && DF.PAD.focus.isConnected;
  c.reach = DF.PAD.focusables().includes(q("#tabBinds")) && DF.PAD.focusables().includes(q('#layouts [data-layout="shoulder"]')) && !DF.PAD.focusables().includes(q('#layouts [data-layout="custom"]'));
  press(1); c.back = G.state === "title";
  reset(); return { pass: Object.values(c).every(Boolean), c };`),
```

Add three shot steps beside "pad controls shot": the tab on Shoulder attacks with an Xbox pad (`"pad-layout-xbox"`), on Face attacks with a DualSense (`"pad-layout-ps"`), and on a custom set (`"pad-layout-custom"`). Expose `renderControls` on `DF`.

- [ ] **Step 2: Write the failing test in `frontend/tests/t17.mjs`**

Read the file for its helpers, then add, with its fake pad attached and after its Controls shot:

```js
// the layout tab on a phone with a pad: it fits across, and is gone with the pad
const tab = document.getElementById("tabLayout"), shown = (e) => e.getClientRects().length > 0;
tab.click(); await draw();
const scr = document.getElementById("scr-controls"), svg = document.querySelector("#padDraw svg");
const px = parseFloat(getComputedStyle(svg.querySelector("text")).fontSize) * svg.getBoundingClientRect().width / 980;
c.fits = scr.scrollWidth <= scr.clientWidth + 1 && svg.getBoundingClientRect().right <= innerWidth + 1;
c.readable = px >= 11;
// shot "phone-pad-layout" here
window.__pads = []; DF.PAD.poll(0); await draw();
c.fallsBack = !shown(document.getElementById("ctlTabs")) && !shown(document.getElementById("padDraw")) && shown(document.getElementById("tset"));
```

Run it on the smallest device in `frontend/tests/devices.mjs` as well as `oneplus-13`.

- [ ] **Step 3: Run to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t16.mjs node frontend/test.mjs smoke`
Expected: the three new steps fail on a missing `#tabLayout`.

- [ ] **Step 4: Implement**

- `padDrawSvg` in `08d_pad.js`, from the rules above and the spec's geometry.
- Markup and styles in `frontend/index.tpl.html`. `.pane { display: contents }` and `.pane[hidden] { display: none }` so the screen's column layout is unchanged. Tabs are text buttons with an ember underline on the one that is on. A layout box is a menu button with its name and one line under it; `.on` is filled bone; the Custom box has a dashed border while disabled. Drawing colours: outline bone, leaders and key names dim, `atk` ember, `soft` dim. No text under the drawing.
- Under touch with no pad (`body.touch:not(.padc)`), `#ctlTabs` and `#paneLayout` are not displayed and `#paneBinds` is, whatever `ctlTab` says.
- `renderControls`: sets the tab classes and the panes' `hidden` from `ctlTab`, and hides `#btnDefaults` on the layout tab (Reset to defaults belongs to Bindings; Back shows on both); fills `#layouts` and `#padDraw` from `padLayout()`, `PAD_SAVE.custom`, `PAD.fam`; keeps the pad focus on a layout box across the rebuild, as it does for `data-pact`. Box lines: Shoulder is `"Strike with " + padName("P:5") + " and " + padName("P:7") + "."`; Face is "Strike with Square and Triangle." for `ps` and "Strike with X and Y." otherwise; Custom is "Your own bindings.". The Custom box is disabled when `PAD_SAVE.custom` is null.
- The Controls click listener: a tab sets `ctlTab` and renders; a layout box calls `applyPadLayout`, then `renderControls()` and `renderPicker()`.

- [ ] **Step 5: Run the tests and look at the shots**

Run: t16 `smoke`; t17 on `oneplus-13` and the smallest device; t13 to t15 and t19 through `node frontend/tests/touch-all.mjs` as `touch.md` says for a change to the Controls screen under touch.
Expected: `all passed`. Open `frontend/shots/pad-layout-xbox.png`, `pad-layout-ps.png`, `pad-layout-custom.png`, `pad-controls.png` and the phone shots: no label overlaps another or the drawing, nothing is clipped, the Bindings tab looks as it did. If the phone label is under 11px, raise the SVG text size under a narrow-screen media query until it passes and still does not overlap.

- [ ] **Step 6: Notes, then commit**

`controller.md`: the two panes, `ctlTab`, `padDrawSvg` and its rules, what is hidden under touch. `touch.md`: the tab under touch.

```bash
git add frontend/index.tpl.html frontend/src/08d_pad.js frontend/src/09_main.js frontend/tests/t16.mjs frontend/tests/t17.mjs docs/notes/controller.md docs/notes/touch.md
git commit -m "feat: a controller layout tab with a drawn controller"
```

---

### Task 3: The sound button

**Files:**
- Modify: `frontend/src/04_audio.js` (`init`, a new `set`)
- Modify: `frontend/src/06_game.js` (`OPT`, `loadOpt`)
- Modify: `frontend/src/09_main.js` (boot, the play keydown handler, a click handler, the `DF` list)
- Modify: `frontend/src/08d_pad.js:438-442` (the pad's mute)
- Modify: `frontend/index.tpl.html` (`#scr-title`, styles near 1309)
- Modify: `frontend/tests/t16.mjs`, `frontend/tests/t30.mjs`
- Modify: `docs/notes/zones.md`, `docs/notes/controller.md`, `README.md` (t30's line)

**Interfaces:**
- Produces:
  - `SFX.set(v: boolean)`: sets the flag and, if audio has started, the master gain (0.5 or 0). `SFX.init` starts the gain from the flag. `SFX.toggle()` stays and still returns the new state.
  - `OPT.sound: boolean`, default `true`, loaded when it is a boolean.
  - `setSound(v)` and `toggleSound()` in `09_main.js`, on `DF`: set `OPT.sound`, call `SFX.set`, save, and redraw the button. The only callers of `SFX.set` outside boot.
  - `#btnSound` inside `#scr-title`, outside its `.row`: `aria-pressed` is `"true"` when sound is on, class `off` when it is off, and its text is "Sound on" or "Sound off".

- [ ] **Step 1: Write the failing tests**

In `frontend/tests/t30.mjs`, after "main menu":

```js
step("the sound button", `
  const b = id("btnSound"), c = {}, saved = () => JSON.parse(localStorage.getItem("dungeon-raze.v2")).o.sound;
  const r = b.getBoundingClientRect(), h = $("#scr-title h1").getBoundingClientRect();
  c.there = shown(b) && b.textContent.trim() === "Sound on" && b.getAttribute("aria-pressed") === "true" && !b.classList.contains("off") && !!b.querySelector("svg");
  c.corner = innerWidth - r.right <= 40 && r.top <= 60 && r.right <= innerWidth && r.top >= 0;
  c.clearOfTitle = r.bottom < h.top || r.left > h.right;
  c.fourStill = [...document.querySelectorAll("#scr-title .row button")].filter((x) => x.id !== "btnDev" && shown(x)).length === 4;
  if (!DF.TOUCH.on) c.size = getComputedStyle(b).fontSize === "18px" && getComputedStyle(b).paddingLeft === "14px" && getComputedStyle(b).paddingTop === "7px";
  else c.target = r.height >= 44;
  b.click(); c.off = DF.OPT.sound === false && saved() === false && b.textContent.trim() === "Sound off" && b.classList.contains("off") && b.getAttribute("aria-pressed") === "false" && G.state === "title";
  // a reload keeps it, and audio starting does not undo it
  DF.OPT.sound = true; DF.loadOpt(); c.reloaded = DF.OPT.sound === false;
  DF.setSound(false); DF.SFX.init(); c.staysQuiet = DF.SFX.gain() === 0 || DF.SFX.gain() === null;
  DF.setSound(true); c.on = DF.OPT.sound === true && saved() === true && b.textContent.trim() === "Sound on" && (DF.SFX.gain() === 0.5 || DF.SFX.gain() === null);
  for (const v of ["no", 1, null]) { localStorage.setItem("dungeon-raze.v2", JSON.stringify({ o: { ...DF.OPT, sound: v } })); DF.OPT.sound = false; DF.loadOpt(); if (DF.OPT.sound !== true) c.badSave = false; }
  c.badSave = c.badSave !== false; DF.setSound(true);
  return all(c);`),
```

`SFX.gain()` is a small read-only test hook returning the master gain's value, or `null` before audio has started.

In `frontend/tests/t16.mjs`: rewrite "the sound button works from a pad once bound" to count flips of `DF.OPT.sound` instead of stubbing `SFX.toggle`, and add:

```js
step("a pad reaches the sound button on the main menu", `
  const b = document.getElementById("btnSound"), c = {};
  DF.show("title"); pads(mk()); tick(2); pads(mk({ b: { 13: 1 } })); tick(2); pads(mk()); tick(2);
  c.opensOnSolo = DF.PAD.focus === document.getElementById("btnSolo");
  pads(mk({ b: { 12: 1 } })); tick(2); pads(mk()); tick(2); c.upReaches = DF.PAD.focus === b;
  pads(mk({ b: { 0: 1 } })); tick(2); pads(mk()); tick(3); c.pressed = DF.OPT.sound === false && G.state === "title";
  DF.setSound(true); reset(); return { pass: Object.values(c).every(Boolean), c };`),
step("the M key flips the saved sound setting in play", `
  stage(); const c = {};
  window.dispatchEvent(new KeyboardEvent("keydown", { code: DF.BIND.mute, key: "m" })); c.off = DF.OPT.sound === false && document.getElementById("btnSound").textContent.trim() === "Sound off";
  window.dispatchEvent(new KeyboardEvent("keydown", { code: DF.BIND.mute, key: "m", repeat: true })); c.noRepeat = DF.OPT.sound === false;
  window.dispatchEvent(new KeyboardEvent("keydown", { code: DF.BIND.mute, key: "m" })); c.on = DF.OPT.sound === true;
  DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
```

The first of those two opens the screen the way the neighbouring pad menu steps do; match them if the opening focus needs a tick to settle.

- [ ] **Step 2: Run to see them fail**

Run: `node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t30.mjs node frontend/test.mjs title` and t16 `smoke`
Expected: the new steps fail on a missing `#btnSound`.

- [ ] **Step 3: Implement**

- `04_audio.js`: `init` uses `on ? 0.5 : 0`; `set(v)`; `gain()`.
- `06_game.js`: `OPT.sound`, and its line in `loadOpt`.
- `09_main.js`: `setSound`, `toggleSound`; after `loadOpt()` at boot, `SFX.set(OPT.sound)` and draw the button; `#btnSound` click calls `toggleSound()`; the play keydown calls `toggleSound()` where it called `SFX.toggle()`.
- `08d_pad.js`: the pad's mute calls `toggleSound()`.
- `frontend/index.tpl.html`: the button, a speaker in inline SVG with two waves, and a stroke through it shown only under `.off`. Position absolute at `top: max(18px, env(safe-area-inset-top))`, `right: max(20px, env(safe-area-inset-right))`; body font, 18px, padding 7px 14px, letter-spacing 0.03em, the speaker 1.25em; border and colours are the menu button's own. It comes after the `.row` in the markup so the screen still opens on Play solo.

- [ ] **Step 4: Run the tests and look at the shots**

Run: t30 in `title` mode on the desktop and with `DEVICE=iphone-se`, and on the smallest device if that is another; t16 `smoke`; t9 and t35.
Expected: `all passed`. Open `frontend/shots/title.png` and the phone's: the button is in the corner, clear of the title and of the notch inset.

- [ ] **Step 5: Notes, then commit**

`zones.md`: the button on the main menu, `OPT.sound`, `setSound`. `controller.md`: the pad's mute goes through `toggleSound`. README: t30's line gains the sound button.

```bash
git add frontend/src/04_audio.js frontend/src/06_game.js frontend/src/08d_pad.js frontend/src/09_main.js frontend/index.tpl.html frontend/tests/t16.mjs frontend/tests/t30.mjs docs/notes/zones.md docs/notes/controller.md README.md
git commit -m "feat: a sound button on the main menu, saved between visits"
```

---

### Task 4: The backlog note and the full sweep

**Files:**
- Modify: `docs/notes/status.md` (backlog 7 and the per-branch record), `CLAUDE.md` only if a status line there is now wrong

- [ ] **Step 1: Update `status.md`**

Backlog 7: on a pad both layouts keep Cross or A free for the jump and Interact is on the attack button, so the "near a plaque the same button inspects instead" caveat no longer applies to the jump. Add this branch to the per-branch record in that file's own form.

- [ ] **Step 2: Run everything the CLAUDE.md table names for what changed**

Run, each expecting `all passed`: `node frontend/tests/t26-build.mjs`; t16, t17 (`oneplus-13`), t18 (`hub`), t19 through `touch-all.mjs` (`hub`), t13 to t15 through `touch-all.mjs`, t6, t8, t9, t20, t21, t22, t30 (`title`, desktop and `iphone-se`), t34, t35, and the co-op scripts `coop-*`, t27, t28, t29, because the host copy's sources changed.

- [ ] **Step 3: Check both builds**

Run: `node frontend/build.mjs --release && node frontend/tests/t26-build.mjs`, then `node frontend/build.mjs`.
Expected: both pass, and the release page has the tab and the button.

- [ ] **Step 4: Commit**

```bash
git add docs/notes/status.md
git commit -m "docs: controller layouts in the status notes"
```
