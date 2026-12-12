// The jump's switch, its keys and its controller button (docs/notes/height.md):
// the tables with it on and off, what an old save gives, what a save made with
// it on holds, the Controls screen, the class screen's Test world button and
// the dev menu's button.
// Run with: node frontend/build.mjs && JUMP=1 SCRIPT=$PWD/frontend/tests/t54.mjs node frontend/test.mjs title
// Every step returns an object with a boolean `pass`.
const HELP = `
  const { G, BIND, PAD_BIND } = DF, KEY = "dungeon-raze.v2";
  const q = (s) => document.querySelector(s);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // today's keys, which is what "b" holds in a save made without the jump
  const B0 = { fwd: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", sprint: "ShiftLeft", light: "Mouse0", heavy: "KeyF",
    guard: "Mouse2", dodge: "Space", lock: "KeyQ", special: "KeyV", tool: "KeyR", heal: "KeyE", mute: "KeyM", interact: "KeyG" };
  const P0 = { light: "P:5", heavy: "P:7", guard: "P:4", special: "P:6", dodge: "P:1", sprint: "P:10", lock: "P:11", heal: "P:2",
    tool: "P:3", mute: null, interact: "P:5" };
  const load = (o = {}) => { localStorage.setItem(KEY, JSON.stringify({ b: { ...B0, ...o.b }, o: {}, pv: 2, p: P0, ...o.top })); DF.loadOpt(); };
  const saved = () => JSON.parse(localStorage.getItem(KEY));
  const keys = () => [BIND.dodge, BIND.jump];
  // no key on two actions, and none without one
  const sound = () => { const v = Object.values(BIND); return new Set(v).size === v.length && v.every((k) => typeof k === "string" && k); };
  const fresh = () => { localStorage.removeItem(KEY); DF.setJump(true); q("#btnDefaults").click(); };
  const all = (c) => ({ pass: Object.values(c).every(Boolean), c });
`;
const step = (name, body, extra = {}) => ({
  name,
  ...extra,
  eval: `(async () => { ${HELP} try { ${body} } finally { fresh(); } })()`,
});

export default [
  step("the jump is on as the page opens, with its defaults", `
  const c = {};
  c.build = DF.jumpBuild() === true && DF.jumpOn() === true;
  c.keys = DF.DEFAULT_BINDS.jump === "Space" && DF.DEFAULT_BINDS.dodge === "KeyC";
  c.bound = eq(keys(), ["KeyC", "Space"]) && sound();
  c.pad = DF.DEFAULT_PAD.jump === "P:0" && DF.PAD_LAYOUTS.shoulder.jump === "P:0" && DF.PAD_LAYOUTS.face.jump === "P:0";
  c.padBound = PAD_BIND.jump === "P:0" && DF.padLayout() === "shoulder";
  const at = DF.ACTIONS.findIndex(([a]) => a === "dodge");
  c.listed = eq(DF.ACTIONS[at + 1], ["jump", "Jump"]);
  // asked for twice, it is still listed once
  DF.setJump(true);
  c.once = DF.ACTIONS.filter(([a]) => a === "jump").length === 1;
  return all(c);`),
  step("there is no jump in co-op, though its keys stay", `
  const was = G.manual; G.manual = true;
  const before = DF.jumpOn();
  const r = DF.coopSolo({ seed: 99 });
  const during = [DF.net() !== null, DF.jumpOn(), DF.jumpBuild()];
  DF.enterHub(); DF.show("title"); G.manual = was;
  return { pass: before === true && eq(during, [true, false, true]) && DF.jumpOn() === true, before, during, refused: r && r.refused };`),
  step("off puts back today's tables", `
  DF.setJump(false);
  const c = {};
  c.build = DF.jumpBuild() === false && DF.jumpOn() === false;
  c.binds = eq(DF.DEFAULT_BINDS, B0) && eq(BIND, B0);
  c.pad = eq(DF.DEFAULT_PAD, P0) && !("jump" in DF.PAD_LAYOUTS.face) && !("jump" in PAD_BIND);
  c.actions = !DF.ACTIONS.some(([a]) => a === "jump") && DF.ACTIONS.length === 15;
  return all(c);`),
  step("an old save", `
  const c = {}, got = {};
  for (const [b, want] of [
    [{ dodge: "Space" }, ["KeyC", "Space"]],
    [{ dodge: "KeyB" }, ["KeyB", "Space"]],
    [{ dodge: "Space", heavy: "KeyC" }, ["KeyX", "Space"]],
    [{ dodge: "KeyB", heavy: "Space" }, ["KeyB", "KeyC"]],
    [{ dodge: "Space", heavy: "KeyC", tool: "KeyX" }, ["KeyZ", "Space"]],
  ]) {
    load({ b });
    const k = JSON.stringify(b);
    got[k] = keys();
    c[k] = eq(keys(), want) && sound() && Object.keys(b).every((a) => a === "dodge" || BIND[a] === b[a]);
  }
  // the plaques release's pair is moved first, as it always was
  load({ b: { dodge: "KeyB", interact: "Space" } });
  c.plaques = eq(keys(), ["KeyC", "Space"]) && BIND.interact === "KeyG";
  // C, X, Z and B all taken: still no action without a key, or sharing one
  load({ b: { heavy: "KeyC", tool: "KeyX", heal: "KeyZ", lock: "KeyB", dodge: "Space" } });
  got.full = keys(); c.full = sound() && BIND.jump === "Space";
  load({ b: { heavy: "KeyC", tool: "KeyX", heal: "KeyZ", lock: "KeyB", special: "Space", dodge: "KeyV" } });
  got.fuller = keys(); c.fuller = sound() && BIND.dodge === "KeyV";
  return { ...all(c), got };`),
  step("there and back", `
  const c = {};
  DF.setBind("jump", "KeyX");
  DF.setJump(false);
  c.off = BIND.dodge === "Space" && !("jump" in BIND);
  DF.setJump(true);
  c.on = BIND.jump === "KeyX" && BIND.dodge === "KeyC";
  // a setting saved while it is off does not lose them
  DF.setJump(false); DF.saveOpt(); DF.setJump(true);
  c.kept = eq(keys(), ["KeyC", "KeyX"]);
  // nor the jump's controller button, unless another action took it
  DF.setPadBind("tool", "P:13"); DF.setPadBind("jump", "P:12");
  DF.setJump(false); DF.saveOpt(); DF.setJump(true);
  c.pad = PAD_BIND.jump === "P:12" && DF.padLayout() === "custom";
  // and the remembered custom set is still the one in use
  c.padSet = DF.PAD_SAVE.custom.jump === "P:12";
  DF.setJump(false); DF.setPadBind("heal", "P:12"); DF.setJump(true);
  c.padTaken = PAD_BIND.heal === "P:12" && PAD_BIND.jump === "P:0";
  // a key given to another action while it is off stays that action's, and
  // the one that falls does not take the key the other wants
  DF.setJump(false); DF.setBind("heavy", "KeyC"); DF.setJump(true);
  c.clash = BIND.heavy === "KeyC" && eq(keys(), ["KeyZ", "KeyX"]) && sound();
  return { ...all(c), keys: keys(), pad: PAD_BIND.jump };`),
  step("a save made with the jump on reads right without it", `
  const c = {};
  DF.setBind("dodge", "KeyB");
  let s = saved();
  c.b = eq(s.b, B0);
  c.j = eq(s.j, { dodge: "KeyB", jump: "Space" });
  // Space given to another action: Dodge may not share it
  DF.setBind("tool", "Space");
  s = saved();
  c.free = s.b.tool === "Space" && s.b.dodge === "KeyB" && !("jump" in s.b) && new Set(Object.values(s.b)).size === 15;
  c.jump = BIND.jump === "KeyR";
  DF.setJump(false);
  c.off = BIND.tool === "Space" && BIND.dodge === "KeyB" && sound();
  // Reset to defaults while it is off forgets the keys it had
  q("#btnDefaults").click();
  c.reset = eq(BIND, B0) && !("j" in saved());
  DF.setJump(true);
  c.back = eq(keys(), ["KeyC", "Space"]);
  return { ...all(c), b: s.b };`),
  step("a damaged pair of keys counts as none", `
  const c = {};
  for (const [k, j] of Object.entries({ none: null, text: "KeyX", half: { dodge: "KeyX" }, number: { dodge: 4, jump: "KeyX" } })) {
    load({ top: { j } }); c[k] = eq(keys(), ["KeyC", "Space"]);
  }
  load({ top: { j: { dodge: "KeyX", jump: "KeyX" } } }); c.same = BIND.dodge === "KeyX" && sound();
  load({ top: { j: { dodge: "KeyX", jump: "KeyT" } } }); c.good = eq(keys(), ["KeyX", "KeyT"]);
  return all(c);`),
  step("old pad sets", `
  const c = {};
  // a layout gains the jump and stays the layout
  load(); c.shoulder = PAD_BIND.jump === "P:0" && DF.padLayout() === "shoulder";
  load({ top: { p: { ...P0, light: "P:2", interact: "P:2", heavy: "P:3", heal: "P:5", tool: "P:7" } } });
  c.face = PAD_BIND.jump === "P:0" && DF.padLayout() === "face";
  // a set that uses Cross keeps it, and the jump has no button
  load({ top: { p: { ...P0, interact: "P:0" } } });
  c.custom = PAD_BIND.jump === null && PAD_BIND.interact === "P:0" && DF.padLayout() === "custom";
  c.remembered = DF.PAD_SAVE.custom.jump === null;
  // from before the layouts: the old default moves, and any other set that
  // uses Cross keeps it too
  load({ top: { pv: undefined, p: { ...P0, interact: "P:0" } } });
  c.oldDefault = PAD_BIND.jump === "P:0" && PAD_BIND.interact === "P:5" && DF.padLayout() === "shoulder";
  load({ top: { pv: undefined, p: { ...P0, interact: "P:0", heal: "P:12" } } });
  c.oldCustom = PAD_BIND.jump === null && PAD_BIND.interact === "P:0" && PAD_BIND.heal === "P:12";
  load({ top: { pv: undefined, p: { ...P0, interact: "P:13" } } });
  c.oldFree = PAD_BIND.jump === "P:0" && PAD_BIND.interact === "P:13";
  return all(c);`),
  step("the screens", `
  const c = {}, label = () => { const t = q('#padDraw text[data-code="P:0"]'); return t ? t.textContent.replace(/\\s+/g, " ").trim() : null; };
  const row = () => q('#binds [data-act="jump"]');
  DF.show("title"); DF.openMenu("controls");
  c.row = !!row() && row().textContent === "Space" && q('#binds [data-pact="jump"]').textContent === "A";
  c.dodge = q('#binds [data-act="dodge"]').textContent === "C";
  q("#tabLayout").click();
  c.on = label() === "A Jump";
  DF.setJump(false);
  c.off = label() === "A Jump (not built yet)" && !row() && q('#binds [data-act="dodge"]').textContent === "Space";
  DF.setJump(true);
  c.again = label() === "A Jump" && !!row();
  DF.show("title");
  return { ...all(c), label: label() };`),
  // How to play's Jump line and the hint line at the bottom of the play
  // screen name the bound keys, the jump only with it on, Dodge always by its key
  step("How to play and the hint line", `
  const c = {}, got = {}, line = () => q("#howJump");
  const names = (s) => [...line().querySelectorAll(s)].map((e) => e.textContent.trim());
  const howto = () => { DF.show("title"); DF.openMenu("howto"); const l = line();
    return l && !l.hidden && l.getClientRects().length > 0 ? { kb: names(".lk-mouse"), touch: names(".lk-touch"), ps: names(".lk-pad .ps"), xb: names(".lk-pad .xb") } : null; };
  const hint = () => { DF.HUD.hint(); return q("#hint").textContent; };
  got.on = howto(); got.hintOn = hint();
  c.on = eq(got.on, { kb: ["Space", "C"], touch: ["the Jump bar", "the Dodge button"], ps: ["✕", "○"], xb: ["A", "B"] });
  c.hintOn = got.hintOn.includes(" · C dodge · Space jump · ");
  // rebound, the line follows the keys
  DF.setBind("dodge", "KeyX"); DF.setBind("jump", "KeyB"); DF.setPadBind("jump", "P:3");
  got.moved = howto(); got.hintMoved = hint();
  c.moved = eq(got.moved, { kb: ["B", "X"], touch: ["the Jump bar", "the Dodge button"], ps: ["△", "○"], xb: ["Y", "B"] });
  c.hintMoved = got.hintMoved.includes(" · X dodge · B jump · ");
  // off, no line and no jump in the hint, and Dodge on its own key again
  DF.setJump(false);
  got.off = howto(); got.hintOff = hint();
  c.off = got.off === null && !line().textContent.includes("Space") && !got.hintOff.includes("jump") && got.hintOff.includes(" · Space dodge · ");
  DF.setBind("dodge", "KeyZ");
  got.hintOffMoved = hint();
  c.offMoved = got.hintOffMoved.includes(" · Z dodge · ") && howto() === null;
  // in a co-op run the jump does nothing, so neither names it
  DF.setJump(true);
  const was = G.manual; G.manual = true;
  DF.coopSolo({ seed: 99 });
  got.coop = [howto(), hint().includes("jump")];
  DF.enterHub(); DF.show("title"); G.manual = was;
  c.coop = eq(got.coop, [null, false]);
  DF.show("title");
  return { ...all(c), got };`),
  step("the dev menu's button", `
  const b = q("#devJump"), c = {};
  DF.setJump(false); DF.show("title"); DF.setJump(true); DF.openMenu("dev");
  // the menu draws its labels as it shows (a MutationObserver)
  await null;
  c.shown = !!b && b.getClientRects().length > 0 && b.textContent === "Jump: on";
  b.click(); c.off = DF.jumpBuild() === false && b.textContent === "Jump: off";
  b.click(); c.on = DF.jumpBuild() === true && b.textContent === "Jump: on";
  DF.show("title");
  return all(c);`),
  step("the class screen's Test world button", `
  const b = q("#btnCourse"), c = {}, was = G.manual;
  G.manual = true;
  DF.show("title"); q("#btnSolo").click();
  c.shown = b.getClientRects().length > 0 && b.textContent === "Test world";
  DF.setJump(false); c.offHidden = b.hidden;
  DF.setJump(true); c.onShown = !b.hidden;
  b.click();
  c.inCourse = G.zone === "course" && G.state === "play" && !!G.course && G.course.at === null;
  DF.enterHub(); DF.show("title");
  // from the pause screen the class screen has no way forward
  DF.openMenu("class"); c.pauseHidden = b.hidden;
  DF.show("title"); G.manual = was;
  return all(c);`),
  // for the eye: the Controls screen and the pad drawing with the jump
  step("the pictures", `DF.show("title"); DF.openMenu("controls"); q("#tabLayout").click(); await new Promise((r) => setTimeout(r, 300));
  return { pass: DF.jumpBuild() };`, { shot: "jump-controls-pad" }),
  step("How to play's picture", `DF.show("title"); DF.openMenu("howto"); await new Promise((r) => setTimeout(r, 300));
  return { pass: !q("#howJump").hidden };`, { shot: "jump-howto" }),
];
