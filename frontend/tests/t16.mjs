// Controller buttons on the desktop page: bindings, triggers, which input is
// active, the first press of a new pad, drift, unreadable pads.
// Run with: SCRIPT=$PWD/frontend/tests/t16.mjs node frontend/test.mjs smoke
// Every step returns an object with a boolean `pass`.
//
// A fake pad comes from window.__pads. G.manual stops the frame loop from
// polling, so each step polls the pads itself, once per simulated tick. An empty
// pad list is an unplugged pad, which pauses play, so a step that stays in play
// lets go of a button with pads(mk()).
const step = (name, body, shot) => ({
  name,
  shot,
  eval: `(async () => { const { G, cam, keys, taps } = DF; G.manual = true;
  const mk = (o = {}) => ({
    id: o.id || "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
    index: o.index || 0, connected: true, mapping: o.mapping ?? "standard", timestamp: performance.now(),
    buttons: Array.from({ length: 18 }, (_, i) => { const v = (o.b && o.b[i]) || 0; return { pressed: v > 0.1, value: v }; }),
    axes: o.axes || [0, 0, 0, 0],
    vibrationActuator: { playEffect(t, e) { window.__rumble.push([t, e]); return Promise.resolve("complete"); } },
  });
  const pads = (...list) => {
    window.__pads = list;
    if (!navigator.getGamepads || navigator.getGamepads.__fake !== true) {
      const f = () => window.__pads; f.__fake = true;
      Object.defineProperty(navigator, "getGamepads", { configurable: true, value: f });
    }
  };
  const tick = (n = 1) => DF.sim(n / 60, () => { DF.PAD.poll(1 / 60); });
  // one tick, returning what keys and taps held for the update that ran
  const seen = (code) => { let r = null; DF.sim(1 / 60, () => { DF.PAD.poll(1 / 60); r = { key: keys[code] === true, tap: taps[code] === true }; }); return r; };
  const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const reset = () => {
    Object.assign(DF.PAD_BIND, DF.DEFAULT_PAD); Object.assign(DF.BIND, DF.DEFAULT_BINDS);
    Object.assign(DF.OPT, { psens: 1, padHideTouch: true, rumble: true });
    if (DF.PAD_SAVE) DF.PAD_SAVE.custom = null;
    window.__rumble = []; DF.PAD.endRebind();
    pads(); tick(); DF.PAD.setActive(false);
  };
  const stage = () => { DF.newRun(99); DF.show("play"); const p = G.player, n = G.world.nodes.find((q) => q.kind === "room"); for (const o of G.enemies) o.x += 1000; p.x = n.x; p.z = n.z; p.yaw = 0; cam.yaw = 0; p.lock = null; DF.PAD.poll(0); return p; };
  reset();
  ${body} })()`,
});
const EXPECT = {
  light: "P:5", heavy: "P:7", guard: "P:4", special: "P:6", dodge: "P:1",
  sprint: "P:10", lock: "P:11", heal: "P:2", tool: "P:3", mute: null, interact: "P:5",
};
export default [
  step("default bindings", `
  const exp = ${JSON.stringify(EXPECT)};
  const c = { json: JSON.stringify(DF.PAD_BIND) === JSON.stringify(exp), copy: DF.PAD_BIND !== DF.DEFAULT_PAD }, bad = [];
  for (const [a, code] of Object.entries(DF.DEFAULT_PAD)) {
    if (!code) continue;
    const i = +code.slice(2);
    pads(mk({ b: { [i]: 1 } }));
    const s = seen(code);
    if (!(s.key && s.tap)) bad.push([a, code, s]);
    pads(mk()); tick(2);
    if (keys[code]) bad.push([a, code, "stuck"]);
  }
  c.bad = bad;
  return { pass: c.json && c.copy && bad.length === 0, c };`),
  step("triggers need half travel", `
  pads(mk({ b: { 7: 0.4 } })); tick(); const lo = keys["P:7"];
  pads(mk({ b: { 7: 0.6 } })); tick(); const hi = keys["P:7"];
  pads(mk({ b: { 6: 0.4 } })); tick(); const lo6 = keys["P:6"];
  pads(mk({ b: { 6: 0.6 } })); tick(); const hi6 = keys["P:6"];
  const fix = mk({ b: { 7: 0.4 } }); fix.buttons[7].pressed = true;
  pads(fix); tick(); const lied = keys["P:7"];
  return { pass: lo === false && hi === true && lo6 === false && hi6 === true && lied === false, lo, hi, lo6, hi6, lied };`),
  step("a pad press makes the pad active", `
  const c = {};
  pads(mk({ b: { 0: 1 } })); tick();
  c.press = DF.PAD.active === true && document.body.classList.contains("pad");
  pads(mk()); tick();
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" }));
  c.key = DF.PAD.active === false && !document.body.classList.contains("pad");
  pads(mk({ b: { 0: 1 } })); tick(2); pads(mk()); tick();
  window.dispatchEvent(new MouseEvent("mousemove", { movementX: 5 }));
  c.mouse = DF.PAD.active === false;
  pads(mk({ b: { 1: 1 } })); tick(); pads(mk()); tick();
  window.dispatchEvent(new MouseEvent("mousemove", { movementX: 0, movementY: 0 }));
  c.stillMouse = DF.PAD.active === true;
  window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" }));
  c.touch = DF.PAD.active === false;
  pads(mk({ b: { 1: 1 } })); tick(); pads(mk()); tick();
  window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse" }));
  c.mouseDown = DF.PAD.active === true;
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "AudioVolumeUp", key: "AudioVolumeUp" }));
  c.volume = DF.PAD.active === true;
  pads(mk({ axes: [0.9, 0, 0, 0] })); tick();
  const stickOn = DF.PAD.active === true;
  c.stick = stickOn;
  reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the first press of a new pad counts", `
  const p = stage(); pads(); tick();
  pads(mk({ b: { 5: 1 } }));
  const s = seen("P:5");
  tick(2);
  return { pass: s.tap === true && s.key === true && p.state === "attack", s, state: p.state };`),
  step("a released pad leaves nothing held", `
  const p = stage(); pads(mk({ b: { 4: 1 } })); tick(3);
  const held = DF.keys["P:4"] === true;
  pads(); tick(); const gone = DF.keys["P:4"] === false;
  return { pass: held && gone, held, gone };`),
  step("an idle drifting pad changes nothing", `
  const p = stage(); const yaw0 = cam.yaw, py = p.yaw, x0 = p.x, z0 = p.z;
  pads(mk({ axes: [0.15, -0.12, 0.14, 0.1] }));
  DF.keys[DF.BIND.fwd] = true;
  tick(60);
  DF.keys[DF.BIND.fwd] = false;
  const moved = Math.hypot(p.x - x0, p.z - z0);
  const c = { inactive: DF.PAD.active === false, body: !document.body.classList.contains("pad"), cam: cam.yaw === yaw0, moved: moved > 1, connected: DF.PAD.connected === true };
  return { pass: Object.values(c).every(Boolean), c, moved };`),
  step("a pad that can't be read", `
  const was = Object.getOwnPropertyDescriptor(navigator, "getGamepads");
  let err = null;
  try {
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => { throw new DOMException("blocked", "SecurityError"); } });
    tick(5);
  } catch (e) { err = "throw: " + e.message; }
  const throws = { connected: DF.PAD.connected === false, pads: DF.PAD.pads().length === 0 };
  try {
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: undefined });
    tick(5);
  } catch (e) { err = "missing: " + e.message; }
  const missing = { connected: DF.PAD.connected === false, pads: DF.PAD.pads().length === 0 };
  window.__pads = []; pads(); tick();
  return { pass: err === null && Object.values(throws).every(Boolean) && Object.values(missing).every(Boolean), err, throws, missing };`),
  step("family", `
  // X, not A: the step may start on a menu, where A presses a control
  pads(mk({ id: "054c-0ce6-DualSense Wireless Controller", b: { 2: 1 } })); tick(); const ps = DF.PAD.fam;
  pads(); tick();
  pads(mk({ b: { 2: 1 } })); tick(); const xb = DF.PAD.fam;
  pads(); tick();
  pads(mk({ id: "Wireless Controller (STANDARD GAMEPAD)", b: { 2: 1 } })); tick(); const ps2 = DF.PAD.fam;
  pads(mk()); tick(); const idle = DF.PAD.fam;
  return { pass: ps === "ps" && xb === "xbox" && ps2 === "ps" && idle === "ps", ps, xb, ps2, idle };`),
  step("standard mapping", `
  pads(mk()); tick(); const a = DF.PAD.std;
  pads(mk({ mapping: "" })); tick(); const b = DF.PAD.std;
  pads(mk(), mk({ mapping: "", index: 1 })); tick(); const two = DF.PAD.std;
  pads(); tick(); const none = DF.PAD.std;
  return { pass: a === true && b === false && two === false && none === true, a, b, two, none };`),
  step("two pads merge and the body flag follows", `
  pads(mk({ b: { 5: 1 } }), mk({ index: 1 })); tick();
  const a = keys["P:5"] === true, padc = document.body.classList.contains("padc");
  pads(mk(), mk({ index: 1, b: { 5: 1 } })); tick();
  const b = keys["P:5"] === true;
  pads(); tick();
  return { pass: a && b && padc && !document.body.classList.contains("padc") && keys["P:5"] === false, a, b, padc };`),
  step("dead zone and walk speed", `
  const p = stage();
  pads(mk({ axes: [0, -0.15, 0, 0] })); tick(); const z = DF.PAD.move.mag;
  pads(mk({ axes: [0, -0.6, 0, 0] })); tick(); const m = DF.PAD.move.mag;
  const dist = (ax) => { const q = stage(); pads(mk({ axes: [0, ax, 0, 0] })); const x0 = q.x, z0 = q.z; tick(60); const d = Math.hypot(q.x - x0, q.z - z0); pads(); tick(); return d; };
  const half = dist(-0.6), full = dist(-1.0), ratio = half / full;
  return { pass: z === 0 && Math.abs(m - 0.5) <= 0.01 && ratio > 0.4 && ratio < 0.6, z, m, half, full, ratio };`),
  step("right stick turns the camera", `
  const p = stage(); const r = {};
  pads(mk({ axes: [0, 0, 1, 0] })); const y0 = cam.yaw; tick(60); r.dyaw = cam.yaw - y0;
  DF.OPT.psens = 2; stage(); pads(mk({ axes: [0, 0, 1, 0] })); const y1 = cam.yaw; tick(60); r.dyaw2 = cam.yaw - y1;
  DF.OPT.psens = 1;
  stage(); cam.pitch = 0.3; pads(mk({ axes: [0, 0, 0, 1] })); tick(10); r.up = cam.pitch;
  DF.OPT.invY = true; stage(); cam.pitch = 0.3; tick(10); r.inv = cam.pitch; DF.OPT.invY = false;
  stage(); cam.pitch = 0.3; pads(mk({ axes: [0, 0, 0, -1] })); tick(120); r.low = cam.pitch;
  pads(mk({ axes: [0, 0, 0, 1] })); tick(240); r.high = cam.pitch;
  pads(); tick();
  const c = { yaw: Math.abs(r.dyaw + 3.0) <= 0.1, sens: Math.abs(r.dyaw2 - 2 * r.dyaw) <= 0.1, up: r.up > 0.3, inv: r.inv < 0.3, low: r.low >= -0.3 - 1e-9, high: r.high <= 1.15 + 1e-9 && r.high > 1.1 };
  return { pass: Object.values(c).every(Boolean), c, r };`),
  step("sprint latch", `
  const p = stage(); pads(mk({ axes: [0, -1, 0, 0] })); tick(5);
  const tapBtn = () => { pads(mk({ axes: [0, -1, 0, 0], b: { 10: 1 } })); tick(1); pads(mk({ axes: [0, -1, 0, 0] })); };
  const r = {};
  tapBtn(); tick(30); r.on = p.sprint === true && DF.PAD.sprint === true;
  pads(mk()); tick(); r.centre = DF.PAD.sprint === false;
  pads(mk({ axes: [0, -1, 0, 0] })); tick(5); tapBtn(); tick(30); r.again = DF.PAD.sprint === true;
  tapBtn(); tick(3); r.off = DF.PAD.sprint === false && p.sprint === false;
  tapBtn(); tick(5); r.back = DF.PAD.sprint === true;
  // sprint never runs out: ten seconds on, still latched and running
  tick(600); r.long = DF.PAD.sprint === true && p.sprint === true;
  pads(); tick(120);
  return { pass: Object.values(r).every(Boolean), r };`),
  step("a half push walks while latched", `
  const p = stage(); pads(mk({ axes: [0, -1, 0, 0] })); tick(3);
  pads(mk({ axes: [0, -1, 0, 0], b: { 10: 1 } })); tick(1); pads(mk({ axes: [0, -1, 0, 0] })); tick(5);
  const on = DF.PAD.sprint === true;
  pads(mk({ axes: [0, -0.5, 0, 0] })); tick(10);
  return { pass: on && p.sprint === false && DF.PAD.sprint === true, on, sprint: p.sprint, latch: DF.PAD.sprint, mag: DF.PAD.move.mag };`),
  step("dash attack from the latch", `
  const p = stage(); p.posture = 0; pads(mk({ axes: [0, -1, 0, 0] })); tick(3);
  pads(mk({ axes: [0, -1, 0, 0], b: { 10: 1 } })); tick(1); pads(mk({ axes: [0, -1, 0, 0] })); tick(40);
  pads(mk({ axes: [0, -1, 0, 0], b: { 5: 1 } })); tick(2);
  const want = DF.CLASSES[DF.OPT.cls].dash;
  return { pass: p.move === want, move: p.move, want };`),
  step("flick switches lock target", `
  const p = stage();
  const [a, b] = G.enemies; a.x = p.x - 2; a.z = p.z + 6; b.x = p.x + 2; b.z = p.z + 6; a.dead = b.dead = false;
  pads(mk({ b: { 11: 1 } })); tick(1); pads(mk()); tick(1);
  const first = p.lock;
  // count lock changes tick by tick
  let changes = 0, wheel = 0, last = p.lock;
  pads(mk({ axes: [0, 0, 0.9, 0] }));
  for (let i = 0; i < 10; i++) { DF.sim(1 / 60, () => { DF.PAD.poll(1 / 60); if (DF.mouse.wheel) wheel++; }); if (p.lock !== last) { changes++; last = p.lock; } }
  const afterFirst = p.lock;
  pads(mk()); tick(3);
  let changes2 = 0, wheel2 = 0;
  pads(mk({ axes: [0, 0, -0.9, 0] }));
  for (let i = 0; i < 10; i++) { DF.sim(1 / 60, () => { DF.PAD.poll(1 / 60); if (DF.mouse.wheel) wheel2++; }); if (p.lock !== last) { changes2++; last = p.lock; } }
  const c = { hadFirst: !!first, changes: changes === 1, wheel: wheel === 1, moved: afterFirst !== first && !!afterFirst, changes2: changes2 === 1, wheel2: wheel2 === 1, back: p.lock === first };
  return { pass: Object.values(c).every(Boolean), c, changes, wheel, changes2, wheel2 };`),
  step("an idle second pad does not cancel movement", `
  stage(); pads(mk({ index: 0 }), mk({ index: 1, axes: [0, -1, 0, 0] })); tick(2);
  const a = DF.PAD.move.mag;
  pads(mk({ index: 0, axes: [0, -1, 0, 0] }), mk({ index: 1 })); tick(2);
  const b = DF.PAD.move.mag;
  pads(mk({ index: 0 }), mk({ index: 1, axes: [0, 0, 1, 0] })); const y0 = cam.yaw; tick(10);
  const turned = cam.yaw < y0 - 0.3;
  return { pass: Math.abs(a - 1) < 0.01 && Math.abs(b - 1) < 0.01 && turned, a, b, turned };`),
  step("touch stick wins", `
  // right of the camera at yaw 0 is -X
  const p = stage(); const x0 = p.x, z0 = p.z;
  pads(mk({ axes: [0, -1, 0, 0] })); DF.TOUCH.move = { x: 1, y: 0, mag: 1 };
  tick(30); DF.TOUCH.move = { x: 0, y: 0, mag: 0 };
  const dx = p.x - x0, dz = p.z - z0;
  return { pass: dx < -1 && Math.abs(dz) < Math.abs(dx) * 0.3, dx, dz };`),
  step("Menu pauses and resumes", `
  stage(); tick(2);
  const c = { start: G.state === "play" };
  pads(mk({ b: { 9: 1 } })); tick(1); c.paused = G.state === "pause";
  pads(mk()); tick(2); c.stays = G.state === "pause";
  pads(mk({ b: { 9: 1 } })); tick(1); c.resumed = G.state === "play";
  pads(mk()); tick(2);
  pads(mk({ b: { 9: 1 } })); tick(1); pads(mk()); tick(2);
  c.again = G.state === "pause";
  pads(mk({ b: { 1: 1 } })); tick(1); c.backResumes = G.state === "play";
  pads(mk()); tick(2);
  c.noTap = taps["P:9"] !== true;
  return { pass: Object.values(c).every(Boolean), c, state: G.state };`),
  step("a held button is not seen again after a screen change", `
  stage(); tick(2);
  pads(mk({ b: { 9: 1 } })); tick(1);
  const c = { paused: G.state === "pause" };
  tick(20); c.holdsPause = G.state === "pause";
  pads(mk()); tick(2); c.stillPause = G.state === "pause";
  pads(mk({ b: { 9: 1 } })); tick(1); pads(mk()); tick(2);
  c.resumed = G.state === "play";
  // hold attack across a screen change: nothing is seen until it is let go
  pads(mk({ b: { 5: 1 } })); tick(1); c.sees = keys["P:5"] === true;
  G.player.state = "free";
  DF.show("pause"); tick(1); DF.play();
  let saw = false, tapped = false;
  for (let i = 0; i < 5; i++) { DF.sim(1 / 60, () => { DF.PAD.poll(1 / 60); if (keys["P:5"]) saw = true; if (taps["P:5"]) tapped = true; }); }
  c.muted = !saw && !tapped && G.player.state !== "attack";
  pads(mk()); tick(2);
  pads(mk({ b: { 5: 1 } })); const r = (() => { let t = null; DF.sim(1 / 60, () => { DF.PAD.poll(1 / 60); t = { key: keys["P:5"] === true, tap: taps["P:5"] === true }; }); return t; })();
  c.again = r.key && r.tap;
  return { pass: Object.values(c).every(Boolean), c, saw, tapped };`),
  step("unplugging pauses", `
  stage(); pads(mk({})); tick(3);
  const c = { was: DF.PAD.connected === true && document.body.classList.contains("padc") };
  pads(); tick(1);
  c.paused = G.state === "pause";
  c.gone = DF.PAD.connected === false && !document.body.classList.contains("padc");
  return { pass: Object.values(c).every(Boolean), c, state: G.state };`),
  step("unplugging while guarding leaves nothing held", `
  const p = stage(); pads(mk({ b: { 4: 1 } })); tick(10);
  const c = { guarding: p.state === "guard" && keys["P:4"] === true };
  pads(); tick(1);
  c.cleared = keys["P:4"] === false && G.state === "pause";
  DF.play(); tick(10);
  c.free = p.state !== "guard";
  return { pass: Object.values(c).every(Boolean), c, state: p.state };`),
  step("play from the pad skips pointer lock and tries fullscreen", `
  let lock = 0, fs = 0, err = null;
  const onErr = (e) => { err = String(e.message || e); };
  window.addEventListener("error", onErr); window.addEventListener("unhandledrejection", onErr);
  const cv = document.getElementById("c") || document.querySelector("canvas");
  const oLock = cv.requestPointerLock, oFs = document.documentElement.requestFullscreen;
  cv.requestPointerLock = () => { lock++; return Promise.reject(new Error("no")); };
  document.documentElement.requestFullscreen = () => { fs++; return Promise.reject(new Error("no")); };
  DF.show("title"); DF.PAD.setActive(true);
  DF.play();
  await draw();
  const c = { lock: lock === 0, fs: fs === 1, state: G.state === "play", err: err === null };
  // with no pad active, the pointer is locked and fullscreen is left alone
  DF.show("pause"); DF.PAD.setActive(false); lock = fs = 0; DF.play(); await draw();
  c.mouse = lock === 1 && fs === 0;
  cv.requestPointerLock = oLock; document.documentElement.requestFullscreen = oFs;
  window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onErr);
  DF.show("play"); G.noLock = false;
  return { pass: Object.values(c).every(Boolean), c, lock, fs, err };`),
  step("Esc and P pause without pointer lock", `
  stage();
  const c = { noLockEl: document.pointerLockElement === null };
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
  c.esc = G.state === "pause";
  DF.show("play");
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyP", key: "p" }));
  c.p = G.state === "pause";
  DF.show("play");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("leaving fullscreen pauses on desktop", `
  // fullscreen is real here, since headless Chromium grants it
  if (document.fullscreenElement) { await document.exitFullscreen(); await draw(); }
  stage();
  const c = { desktop: DF.TOUCH.on === false, none: !document.fullscreenElement };
  // an event with no change in fullscreen is no reason to pause
  document.dispatchEvent(new Event("fullscreenchange"));
  c.stray = G.state === "play";
  let real = false;
  try { await document.documentElement.requestFullscreen(); real = !!document.fullscreenElement; } catch (e) {}
  await new Promise((r) => setTimeout(r, 150));
  c.entered = G.state === "play";
  if (real) { await document.exitFullscreen(); await new Promise((r) => setTimeout(r, 200)); }
  else { c.skipped = true; c.paused = true; }
  if (real) c.paused = G.state === "pause";
  return { pass: Object.values(c).every(Boolean), c, real };`),
  step("audio is tried on pad presses", `
  stage(); tick(2);
  let n = 0; const o = DF.SFX.init; DF.SFX.init = function () { n++; return o.apply(this, arguments); };
  pads(mk({ b: { 5: 1 } })); tick(1);
  const first = n;
  tick(5); const held = n;
  DF.SFX.init = o;
  return { pass: first >= 1 && held === first, first, held };`),
  step("no camera turn while locked", `
  const p = stage();
  const [a] = G.enemies; a.x = p.x; a.z = p.z + 6; a.dead = false;
  pads(mk({ b: { 11: 1 } })); tick(1); pads(mk()); tick(1);
  const locked = !!p.lock;
  pads(mk({ axes: [0, 0, 0.5, 0] }));
  const y0 = cam.yaw; DF.PAD.poll(1 / 60);
  return { pass: locked && cam.yaw === y0, locked, y0, y1: cam.yaw };`),
  step("locking with the stick held does not flick", `
  const p = stage();
  const [a, b] = G.enemies; a.x = p.x - 2; a.z = p.z + 6; b.x = p.x + 2; b.z = p.z + 6; a.dead = b.dead = false;
  pads(mk({ axes: [0, 0, 0.9, 0] })); tick(3);
  pads(mk({ axes: [0, 0, 0.9, 0], b: { 11: 1 } })); tick(1);
  pads(mk({ axes: [0, 0, 0.9, 0] }));
  const first = p.lock;
  let changed = false, last = p.lock;
  for (let i = 0; i < 10; i++) { tick(1); if (p.lock !== last) changed = true; last = p.lock; }
  pads(mk()); tick(3);
  pads(mk({ axes: [0, 0, 0.9, 0] })); tick(3);
  const after = p.lock;
  return { pass: !!first && !changed && !!after && after !== first, hadFirst: !!first, changed, flicked: after !== first };`),
  step("a screen opens with its first control focused", `
  const c = {};
  for (const [scr, want] of [["pause", "btnResume"], ["dead", "btnRise"], ["title", "btnSolo"]]) {
    DF.show(scr); tick(1);
    c[scr] = !!DF.PAD.focus && DF.PAD.focus.id === want && DF.PAD.focus.classList.contains("padfocus");
  }
  // the class screen from pause opens on its first card; opened by Play
  // solo it opens on the way forward, since the cards come first
  DF.show("pause"); DF.openMenu("class"); tick(1);
  const first = document.querySelector("#scr-class .card");
  c.class = DF.PAD.focus === first && !!first;
  DF.show("title"); tick(1); DF.openMenu("class", "solo"); tick(1);
  c.classSolo = !!DF.PAD.focus && DF.PAD.focus.id === "btnPlay";
  // the room screen opens on Host a room, and an invite link's on Join
  const loc = { protocol: "http:", hostname: "localhost" };
  DF.coopLoc(loc); DF.coopRelay("ws://localhost:1");
  DF.show("title"); tick(1); DF.openMenu("coop"); tick(1);
  c.room = !!DF.PAD.focus && DF.PAD.focus.id === "coopHost";
  document.querySelector("#scr-coop [data-back]").click(); tick(1);
  DF.coopInvite("?room=ABCDEF"); tick(1);
  c.roomInvite = DF.G.state === "coop" && !!DF.PAD.focus && DF.PAD.focus.id === "coopJoin";
  document.querySelector("#scr-coop [data-back]").click(); tick(1);
  document.getElementById("coopCode").value = "";
  DF.coopLoc(null); DF.coopRelay("");
  // only one control carries the mark, and play clears it
  c.one = document.querySelectorAll(".padfocus").length === 1;
  DF.show("play"); tick(1);
  c.cleared = DF.PAD.focus === null && document.querySelectorAll(".padfocus").length === 0;
  // a focused control that is no longer shown does not keep focus
  DF.show("title"); tick(1);
  const was = DF.PAD.focus;
  DF.show("pause"); tick(1);
  c.moved = DF.PAD.focus !== was && DF.PAD.focus.closest(".scr").classList.contains("show");
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("focus moves by direction", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(2); };
  const ctr = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  // the class screen as the pause screen opens it: the cards come first
  DF.show("pause"); DF.openMenu("class"); DF.PAD.setActive(true); pads(mk()); tick(2);
  const c = {};
  const a = DF.PAD.focus, [ax, ay] = ctr(a);
  tap(15);
  const [bx] = ctr(DF.PAD.focus);
  c.right = DF.PAD.focus !== a && bx > ax;
  tap(14);
  c.left = DF.PAD.focus === a;
  tap(12);
  c.nothingUp = DF.PAD.focus === a;
  tap(13);
  const [, dy] = ctr(DF.PAD.focus);
  c.down = DF.PAD.focus !== a && dy > ay;
  tap(12);
  c.up = DF.PAD.focus === a;
  // the left stick moves it too
  pads(mk({ axes: [0.9, 0, 0, 0] })); tick(1); pads(mk()); tick(2);
  c.stick = DF.PAD.focus !== a && ctr(DF.PAD.focus)[0] > ax;
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the gate's menu by controller", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(2); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const scr = document.getElementById("scr-enter"), list = document.getElementById("enterList");
  const row = (id) => list.querySelector('.gaterow[data-gate="' + id + '"]');
  const inList = (e) => { const r = e.getBoundingClientRect(), b = list.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
  // six live test gates after E's four, for the length of the step
  const at = DF.GATES.indexOf(DF.rankGates("E").at(-1)) + 1, add = [...Array(6)].map((_, i) => ({ id: "t" + i, rank: "E", name: "Test Gate " + i, live: true, two: false, big: false }));
  DF.GATES.splice(at, 0, ...add); for (const g of add) DF.GATE_BY_ID[g.id] = g;
  const ask = async () => { const q = G.world.portals[0], o = DF.portalFront(q, -0.25), p = G.player; p.x = o.x; p.z = o.z; p.state = "free"; G.askOff = false;
    tick(6); for (let i = 0; i < 60 && !scr.classList.contains("show"); i++) await draw(); tick(2); return scr.classList.contains("show"); };
  const c = {};
  try {
    DF.resetCleared(); DF.enterHub(); DF.show("play"); DF.PAD.setActive(true); pads(mk()); tick(2);
    c.shown = await ask(); c.first = DF.PAD.focus === row("cave");
    tap(13); c.sewer = DF.PAD.focus === row("sewer");
    // the sealed rows are skipped
    tap(13); c.skips = DF.PAD.focus === row("t0");
    tap(13); c.t1 = DF.PAD.focus === row("t1") && inList(row("t1"));
    for (let i = 0; i < 12 && DF.PAD.focus && DF.PAD.focus.classList.contains("gaterow"); i++) tap(13);
    c.last = list.scrollTop > 0 && inList(row("t5"));
    if (DF.PAD.focus === document.getElementById("btnStay")) tap(14);
    c.random = DF.PAD.focus === document.getElementById("btnRandom");
    await sleep(420); tap(0); c.a = G.ask === null && !!G.trans && ["cave", "sewer", "t0", "t1", "t2", "t3", "t4", "t5"].includes(G.trans.gate);
    G.trans = null; G.fade = 0; DF.enterHub(); DF.show("play"); pads(mk()); tick(2);
    c.shown2 = await ask(); await sleep(420); tap(1); c.b = G.ask === null && G.state === "play" && G.player.state === "dodge" && !G.trans;
  } finally {
    DF.GATES.splice(at, 6); for (const g of add) delete DF.GATE_BY_ID[g.id];
    pads(mk()); tick(2); DF.PAD.setActive(false); DF.resetCleared(); DF.show("title");
  }
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the focus looks pressed, with no coloured outline", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(2); };
  const BONE = "rgb(232, 226, 212)", ABYSS = "rgb(5, 7, 12)";
  const look = (e) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, fg: s.color, ol: s.outlineStyle, olc: s.outlineColor }; };
  const pressed = (e) => { const l = look(e); return l.bg === BONE && l.fg === ABYSS && l.ol === "none"; };
  // a card, a layout box or a ledger row (more than a line of text) is drawn
  // with a bone edge and glow instead, keeping its own colours
  const glow = (e) => { const s = getComputedStyle(e); return s.backgroundColor !== "rgb(232, 226, 212)" && s.borderTopColor === "rgb(232, 226, 212)" && /rgba?\\(232, 226, 212[^)]*\\) 0px 0px 18px/.test(s.boxShadow); };
  const c = {}, look0 = {};
  // the main menu: the focused button is drawn as pressed, the others are not
  DF.show("title"); DF.PAD.setActive(true); pads(mk()); tick(2); await draw();
  const f0 = DF.PAD.focus; look0.title = look(f0);
  c.title = !!f0 && f0.tagName === "BUTTON" && pressed(f0);
  c.others = [...document.querySelectorAll("#scr-title button")].filter((b) => b !== f0 && b.getClientRects().length).every((b) => !pressed(b));
  // a class card
  DF.show("pause"); DF.openMenu("class"); pads(mk()); tick(2); await draw();
  const card = DF.PAD.focus; look0.card = card && look(card);
  c.card = !!card && card.classList.contains("card") && glow(card) && !pressed(card) && getComputedStyle(card).outlineStyle === "none";
  // a range or a checkbox keeps an outline, in the button's white
  DF.openMenu("controls"); pads(mk()); tick(2);
  const inp = [...document.querySelectorAll("#scr-controls input")].find((e) => e.getClientRects().length);
  if (inp) { DF.PAD.setFocus(inp); await draw(); const l = look(inp); look0.input = l; c.input = l.ol !== "none" && l.olc === BONE; } else c.input = true;
  DF.show("title"); pads(mk()); tick(2); DF.PAD.setActive(false);
  return { pass: Object.values(c).every(Boolean), c, look0 };`),
  step("with a pad in use only its focus is drawn, and a picked option is not drawn as the focus", `
  const BONE = "rgb(232, 226, 212)", ABYSS = "rgb(5, 7, 12)";
  const look = (e) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, fg: s.color, sh: s.boxShadow }; };
  const pressed = (e) => { const l = look(e); return l.bg === BONE && l.fg === ABYSS; };
  const glow = (e) => { const s = getComputedStyle(e); return s.backgroundColor !== "rgb(232, 226, 212)" && s.borderTopColor === "rgb(232, 226, 212)" && /rgba?\\(232, 226, 212[^)]*\\) 0px 0px 18px/.test(s.boxShadow); };
  const q = (s) => document.querySelector(s), c = {}, got = {};
  // the class screen from Play solo: the page's own focus left on the picked
  // card, as a redrawn list leaves it, after a key, so the browser marks it
  DF.show("title"); DF.openMenu("class"); pads(mk()); tick(2); await draw();
  const picked = q("#scr-class .card.on");
  await __key("Shift"); picked.focus();
  DF.PAD.setActive(true); DF.PAD.setFocus(q("#btnPlay")); await draw();
  // turning the pad on redraws the cards, and the page's focus goes to the new one
  const picked2 = q("#scr-class .card.on"); c.refocused = document.activeElement === picked2;
  c.marked = picked2.matches(":focus-visible"); got.picked = look(picked2); got.play = look(q("#btnPlay"));
  c.onlyPad = !pressed(picked2) && !glow(picked2) && pressed(q("#btnPlay"));
  // and no ring of the browser's own around it
  c.noRing = getComputedStyle(picked2).outlineStyle === "none";
  // the picked card keeps its mark, apart from the focus
  c.pickedMark = /88, 224, 255/.test(got.picked.sh);
  // a picked controller layout, not focused: marked as picked, not pressed
  DF.openMenu("controls"); pads(mk()); tick(2); q("#tabLayout").click(); await draw();
  const lay = q("#layouts button.on"), other = [...document.querySelectorAll("#layouts button:not(.on):not(:disabled)")][0];
  DF.PAD.setFocus(other); await draw(); got.lay = look(lay);
  c.layPicked = !!lay && !pressed(lay) && !glow(lay) && /88, 224, 255/.test(got.lay.sh) && glow(other);
  // the picked layout with the focus on it is drawn pressed, keeping its mark
  DF.PAD.setFocus(lay); await draw(); got.layF = look(lay);
  // the picked layout with the focus glows and keeps its vein bar
  c.layBoth = glow(lay) && /88, 224, 255/.test(got.layF.sh);
  q("#tabBinds").click(); DF.show("title"); pads(mk()); tick(2); DF.PAD.setActive(false);
  return { pass: Object.values(c).every(Boolean), c, got };`),
  step("every button reads clearly with the focus on it, on every screen, by pad and by keyboard", `
  const q = (s) => document.querySelector(s);
  const rgba = (c) => { const m = c.match(/[\\d.]+/g) || [0, 0, 0, 0]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // the colour behind an element inside the button: the nearest opaque-ish
  // background up to the button, laid over the button's own
  const behind = (e, btn) => { const stack = []; for (let n = e; n && n !== btn.parentElement; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) stack.push(c); }
    let col = [5, 7, 12]; for (let i = stack.length - 1; i >= 0; i--) col = over(stack[i], col); return col; };
  const glow = (e) => { const s = getComputedStyle(e); return s.backgroundColor !== "rgb(232, 226, 212)" && s.borderTopColor === "rgb(232, 226, 212)" && /rgba?\\(232, 226, 212[^)]*\\) 0px 0px 18px/.test(s.boxShadow); };
  const bad = [], counts = {};
  const audit = (scr, how) => {
    const list = DF.PAD.focusables().filter((e) => e.tagName === "BUTTON");
    counts[scr + "/" + how] = list.length;
    for (const b of list) {
      if (how === "pad") DF.PAD.setFocus(b, list, false); else b.focus({ preventScroll: true });
      const name = scr + "/" + how + ":" + (b.id || b.dataset.gate || b.dataset.cls || b.dataset.layout || b.textContent.trim().slice(0, 20));
      const bs = getComputedStyle(b), rich = b.matches(".lg-row, .card, .swrow, #layouts button");
      // a button of a line of text is drawn pressed; a ledger row, a class
      // card or a layout box glows instead, keeping its colours
      if (rich ? !glow(b) : bs.backgroundColor !== "rgb(232, 226, 212)") { bad.push(name + (rich ? " no glow " + bs.boxShadow : " bg " + bs.backgroundColor)); continue; }
      // nothing else on the screen is drawn as the focus is, a picked option included
      const twins = list.filter((o) => o !== b && (getComputedStyle(o).backgroundColor === "rgb(232, 226, 212)" || glow(o)));
      if (twins.length) bad.push(name + " drawn as the focus too: " + twins.map((o) => o.id || o.textContent.trim().slice(0, 14)).join(", "));
      const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        if (!t.textContent.trim()) continue;
        const el = t.parentElement, st = getComputedStyle(el);
        if (st.visibility === "hidden" || el.getClientRects().length === 0) continue;
        let op = 1; for (let n = el; n && n !== b.parentElement; n = n.parentElement) op *= +getComputedStyle(n).opacity;
        const bg = behind(el, b), fg = over(rgba(st.color), bg), r = ratio(fg, bg);
        if (op < 0.95 || r < 4.5) bad.push(name + " '" + t.textContent.trim().slice(0, 14) + "' " + st.color + " on " + bg.map(Math.round).join(",") + " ratio " + r.toFixed(2) + (op < 0.95 ? " opacity " + op : ""));
      }
    }
  };
  // the mouse rests over the screen's first button, as a still mouse may,
  // while the pad and then the keyboard (its Tab) move the focus
  const both = async (scr) => { await draw(); const f = DF.PAD.focusables().find((e) => e.tagName === "BUTTON");
    if (f) { const r = f.getBoundingClientRect(); await __mouse(r.left + r.width / 2, r.top + r.height / 2); }
    DF.PAD.setActive(true); audit(scr, "pad"); DF.PAD.setActive(false); DF.PAD.setFocus(null); await __key("Tab"); await draw(); audit(scr, "key"); await __mouse(2, 2); };
  const rec = (gate, cls, at, o = {}) => ({ v: 1, mode: "gate", at, gate, rank: (DF.gateDef(gate) || {}).rank, twist: null, cls, coop: false, mate: null, secs: 300, score: 1200, tier: 2, long: 6, broke: 1,
    kills: { rat: 3 }, landed: 20, dealt: 400, taken: 60, parry: 0, dodge: 0, deaths: 0, boss: null, ...o });
  pads(mk()); tick(2);
  try {
    DF.show("title"); await both("title");
    DF.openMenu("class"); await both("class");
    DF.show("title"); q("#btnSolo") && q("#btnSolo").click(); await draw(); if (q("#scr-class").classList.contains("show")) await both("class-solo");
    DF.show("title"); DF.openMenu("controls"); await both("controls-binds");
    q("#tabLayout").click(); await both("controls-layout"); q("#tabBinds").click();
    DF.show("title"); DF.openMenu("sound"); await both("sound");
    DF.show("title"); DF.openMenu("howto"); await both("howto");
    DF.show("title"); DF.openMenu("coop"); await both("coop");
    if (DF.DEV) { DF.show("title"); DF.openMenu("dev"); await both("dev"); }
    DF.runsDrop(); DF.runsAdd(rec("sewer", "fighter", Date.now() - 9e6, { score: 86485 })); DF.runsAdd(rec("cave", "assassin", Date.now() - 8e6, { score: 129390 }));
    DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); DF.ledgerOpen(); for (let i = 0; i < 30 && !q("#scr-ledger").classList.contains("show"); i++) await draw();
    await new Promise((r) => setTimeout(r, 420)); await both("ledger");
    DF.show("play"); DF.show("pause"); await both("pause");
    DF.show("dead"); await both("dead");
    DF.show("win"); await both("win");
    DF.show("abandon"); await both("abandon");
    DF.show("play"); DF.enterHub(); DF.show("play");
    const o = DF.portalFront(G.world.portals[0], -0.25); G.player.x = o.x; G.player.z = o.z; DF.sim(0.1);
    for (let i = 0; i < 30 && !q("#scr-enter").classList.contains("show"); i++) await draw(); await both("enter");
    DF.gateAnswer(false); DF.sim(1);
  } finally {
    DF.runsDrop(); DF.show("title"); pads(mk()); tick(2); DF.PAD.setActive(false);
  }
  return { pass: bad.length === 0 && Object.keys(counts).length >= 20, bad: bad.slice(0, 40), n: bad.length, counts };`),
  step("the mouse over a picked option deepens its blue and keeps its edge", `
  const q = (s) => document.querySelector(s), c = {}, got = {};
  const VEIN = "rgb(88, 224, 255)", DEEP = "rgba(30, 130, 175, 0.35)";
  const over = async (e) => { const r = e.getBoundingClientRect(); await __mouse(r.left + r.width / 2 + 3, r.top + r.height / 2); await __mouse(r.left + r.width / 2, r.top + r.height / 2); await draw(); };
  const deep = (k, e) => { const s = getComputedStyle(e); got[k] = { bg: s.backgroundColor, bd: s.borderTopColor, fg: s.color }; return s.backgroundColor === DEEP && s.borderTopColor === VEIN && s.color === "rgb(232, 226, 212)"; };
  const plain = (e) => getComputedStyle(e).backgroundColor !== DEEP;
  const rec = (gate, cls, at, o = {}) => ({ v: 1, mode: "gate", at, gate, rank: (DF.gateDef(gate) || {}).rank, twist: null, cls, coop: false, mate: null, secs: 300, score: 1200, tier: 2, long: 6, broke: 1,
    kills: { rat: 3 }, landed: 20, dealt: 400, taken: 60, parry: 0, dodge: 0, deaths: 0, boss: null, ...o });
  pads(mk()); tick(2); DF.PAD.setActive(false);
  try {
    DF.show("title"); DF.openMenu("class"); await draw();
    const card = q("#scr-class .card.on"); c.cardPlain = plain(card); await over(card); c.card = deep("card", card);
    // a card not picked still takes the plain hover
    const other = q("#scr-class .card:not(.on)"); await over(other); c.otherCard = getComputedStyle(other).backgroundColor === "rgb(232, 226, 212)";
    DF.openMenu("controls"); q("#tabLayout").click(); await draw();
    const lay = q("#layouts button.on"); await over(lay); c.layout = deep("layout", lay);
    c.laySub = getComputedStyle(lay.querySelector("span")).color !== "rgb(59, 67, 80)";
    q("#tabBinds").click();
    DF.runsDrop(); DF.runsAdd(rec("sewer", "fighter", Date.now() - 9e6)); DF.runsAdd(rec("cave", "assassin", Date.now() - 8e6));
    DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); DF.ledgerOpen(); for (let i = 0; i < 30 && !q("#scr-ledger").classList.contains("show"); i++) await draw();
    const row = q("#scr-ledger .lg-row.sel"); await over(row); c.row = deep("row", row);
    const chip = q("#scr-ledger .lg-chip.on"); await over(chip); c.chip = deep("chip", chip);
  } finally {
    await __mouse(2, 2); DF.runsDrop(); DF.show("title");
  }
  return { pass: Object.values(c).every(Boolean), c, got };`),
  step("holding repeats", `
  DF.show("controls"); pads(mk()); tick(2);
  let n = 0; const o = DF.PAD.step; DF.PAD.step = function (d) { n++; return o.call(this, d); };
  const hold = (ticks) => { n = 0; pads(mk({ b: { 13: 1 } })); tick(ticks); const r = n; pads(mk()); tick(3); return r; };
  const r = { a: hold(21), b: hold(23), c: hold(44) };
  DF.PAD.step = o;
  DF.show("title");
  return { pass: r.a === 1 && r.b === 2 && r.c === 5, r };`),
  step("one press of A on Play solo opens the class screen and goes no further", `
  const c = {};
  DF.show("title"); pads(mk()); tick(2);
  c.first = !!DF.PAD.focus && DF.PAD.focus.id === "btnSolo";
  // held through the screen change: it must not also press Enter the hall
  pads(mk({ b: { 0: 1 } })); tick(1);
  c.opened = G.state === "class" && DF.classFor() === "solo";
  tick(3);
  c.held = G.state === "class";
  pads(mk()); tick(2);
  c.released = G.state === "class" && !!DF.PAD.focus && DF.PAD.focus.id === "btnPlay";
  // a second press goes on into the hall
  pads(mk({ b: { 0: 1 } })); tick(1); pads(mk()); tick(2);
  c.second = G.state === "play";
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("A presses and B goes back", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(2); };
  const c = {};
  DF.show("title"); pads(mk()); tick(2);
  document.querySelector('#scr-title [data-open="howto"]').click(); tick(2);
  c.opened = G.state === "howto";
  tap(1);
  c.back = G.state === "title";
  // A on a button in a menu opens it
  DF.PAD.setFocus(document.querySelector('#scr-title [data-open="controls"]'));
  tap(0);
  c.press = G.state === "controls";
  tap(1);
  c.back2 = G.state === "title";
  // B does nothing on the title screen
  tap(1); c.title = G.state === "title";
  // B on the class screen a Play button opened goes back to the main menu
  DF.openMenu("class", "solo"); tick(2);
  c.classOpen = G.state === "class" && DF.PAD.focus && DF.PAD.focus.id === "btnPlay";
  tap(1); c.classBack = G.state === "title";
  // from pause, B resumes (Task 3) and Back returns to pause
  DF.show("pause"); tick(2);
  DF.PAD.setFocus(document.querySelector('#scr-pause [data-open="settings"]'));
  tap(0); c.fromPause = ["controls", "sound", "howto", "dev"].includes(G.state);
  tap(1); c.backPause = G.state === "pause";
  // the class screen: A on a card chooses it
  DF.openMenu("class"); tick(2);
  const was = DF.OPT.cls;
  const card = [...document.querySelectorAll("#scr-class .card")].find((e) => e.dataset.cls !== was);
  DF.PAD.setFocus(card);
  tap(0);
  c.class = DF.OPT.cls === card.dataset.cls;
  c.stillFocused = DF.PAD.focus && DF.PAD.focus.dataset.cls === card.dataset.cls && DF.PAD.focus.isConnected;
  DF.setClass(was); DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("ranges and checkboxes", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(2); };
  DF.show("controls"); pads(mk()); tick(2);
  const c = {}; const sens = document.getElementById("sens"), inv = document.getElementById("invY");
  DF.OPT.sens = 1; sens.value = 1; DF.OPT.invY = false; inv.checked = false;
  DF.PAD.setFocus(sens);
  tap(15);
  c.up = Math.abs(DF.OPT.sens - 1.05) < 1e-9 && DF.PAD.focus === sens;
  tap(14); tap(14);
  c.down = Math.abs(DF.OPT.sens - 0.95) < 1e-9;
  DF.PAD.setFocus(inv);
  tap(0); c.on = DF.OPT.invY === true && inv.checked;
  tap(0); c.off = DF.OPT.invY === false && !inv.checked;
  DF.OPT.sens = 1; sens.value = 1; DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, sens: DF.OPT.sens };`),
  step("focus never lands on a keyboard binding", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(1); };
  DF.show("controls"); pads(mk()); tick(2);
  const seenOn = []; let bad = 0;
  const chk = () => { if (DF.PAD.focus.matches("#binds button[data-act]")) bad++; };
  const n = document.querySelectorAll("#binds button[data-act]").length;
  for (let i = 0; i < 40; i++) { tap(13); chk(); }
  for (let i = 0; i < 40; i++) { tap(12); chk(); }
  for (const b of [14, 15, 13, 15, 12, 14]) { tap(b); chk(); }
  DF.show("title");
  return { pass: bad === 0 && n > 0, bad, n };`),
  step("the shoulders go round Settings' tabs", `
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(2); };
  const tabs = [...document.querySelectorAll("#setTabs [data-tab]")].map((b) => b.dataset.tab), c = {};
  DF.show("pause"); pads(mk()); tick(2);
  DF.openMenu("controls"); tick(2);
  // the tab opens with the pad on its trigger
  c.onTrigger = !!DF.PAD.focus && DF.PAD.focus.dataset.tab === "controls";
  tap(5); c.next = G.state === "sound" && DF.PAD.focus && DF.PAD.focus.dataset.tab === "sound";
  tap(5); c.next2 = G.state === "howto";
  tap(4); tap(4); c.prev = G.state === "controls";
  tap(4); c.wrap = G.state === tabs[tabs.length - 1];
  tap(5); c.wrapBack = G.state === "controls";
  // A on the sound tab's switch turns sound off
  tap(5); DF.PAD.setFocus(document.getElementById("sndMaster")); tap(0);
  c.switch = DF.OPT.sound === false && document.getElementById("sndMaster").getAttribute("aria-checked") === "false";
  DF.setSound(true);
  // B leaves Settings for pause; the shoulders do nothing there
  tap(1); c.back = G.state === "pause";
  tap(5); c.pause = G.state === "pause";
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, tabs };`),
  step("focus scrolls into view", `
  // the Controls tab scrolls with Settings, the screen around it
  const scr = document.getElementById("scr-settings");
  scr.style.height = "300px";
  DF.show("controls"); pads(mk()); tick(2);
  const tap = (b) => { pads(mk({ b: { [b]: 1 } })); tick(1); pads(mk()); tick(1); };
  const list = DF.PAD.focusables(), last = list[list.length - 1];
  for (let i = 0; i < 40; i++) tap(13);
  const r = DF.PAD.focus.getBoundingClientRect(), s = scr.getBoundingClientRect();
  // down the screen ends on its last row, at Back or at Reset to defaults beside it
  const c = { atLast: DF.PAD.focus === last || (DF.PAD.focus.matches("[data-back]") && DF.PAD.focus.parentNode === last.parentNode), scrolled: scr.scrollTop > 0, inside: r.top >= s.top - 1 && r.bottom <= s.bottom + 1 };
  scr.style.height = ""; DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, r: [r.top, r.bottom], s: [s.top, s.bottom] };`),
  step("A held on Resume does not attack", `
  const p = stage(); DF.PAD_BIND.light = "P:0"; pads(mk()); tick(2);
  DF.show("pause"); tick(2);
  const c = { onResume: DF.PAD.focus && DF.PAD.focus.id === "btnResume" };
  pads(mk({ b: { 0: 1 } })); tick(1);
  c.resumed = G.state === "play";
  let key = false, tapped = false;
  for (let i = 0; i < 5; i++) DF.sim(1 / 60, () => { DF.PAD.poll(1 / 60); if (keys["P:0"]) key = true; if (taps["P:0"]) tapped = true; });
  c.muted = !key && !tapped && p.state !== "attack";
  pads(mk()); tick(3);
  pads(mk({ b: { 0: 1 } })); tick(2);
  c.again = keys["P:0"] === true && p.state === "attack";
  pads(mk()); tick(3);
  reset();
  c.restored = DF.PAD_BIND.light === "P:5";
  return { pass: Object.values(c).every(Boolean), c, state: p.state };`),
  step("Menu on title and class does nothing", `
  reset(); const c = {}; let clicks = 0;
  const spy = () => { clicks++; }; document.addEventListener("click", spy, true);
  for (const scr of ["title", "class"]) {
    DF.show(scr); pads(mk()); tick(3);
    const before = G.state, f = DF.PAD.focus;
    pads(mk({ b: { 9: 1 } })); tick(3); pads(mk()); tick(3);
    c[scr] = G.state === before && DF.PAD.focus === f;
  }
  document.removeEventListener("click", spy, true);
  c.noClick = clicks === 0;
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, clicks };`),
  step("the Controller column", `
  reset(); DF.show("controls"); pads(mk()); tick(2);
  const btn = (a) => document.querySelector('#binds [data-pact="' + a + '"]');
  const rows = DF.G && [...document.querySelectorAll("#binds .bind")];
  const c = { rows: rows.length === 15 && rows.every((r) => r.querySelector("[data-pact]") && r.querySelector("[data-act]")) };
  c.light = btn("light").textContent === "RB";
  c.mute = btn("mute").textContent === "Unbound";
  c.moves = ["fwd", "back", "left", "right"].every((a) => btn(a).disabled && btn(a).textContent === "Left stick");
  c.rest = btn("sprint").textContent === "LS" && btn("heavy").textContent === "RT" && btn("dodge").textContent === "B";
  pads(mk({ id: "054c-0ce6-DualSense Wireless Controller", b: { 2: 1 } })); tick(2);
  c.ps = btn("light").textContent === "R1" && btn("dodge").textContent === "○" && btn("heavy").textContent === "R2";
  pads(); tick(); pads(mk({ b: { 2: 1 } })); tick(2);
  c.back = btn("light").textContent === "RB";
  pads(mk()); tick(2);
  c.names = [DF.padName("P:17", "xbox"), DF.padName("P:17", "ps"), DF.padName("P:12", "ps"), DF.padName("P:9", "ps"), DF.padName(null, "ps")].join("|") === "Share|Touchpad|D-pad up|Options|Unbound";
  c.keyName = DF.PAD.fam === "xbox";
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("rebinding a pad button", `
  reset(); DF.show("controls"); pads(mk()); tick(2);
  const btn = (a) => document.querySelector('#binds [data-pact="' + a + '"]');
  const c = {};
  DF.PAD.setFocus(btn("light"));
  pads(mk({ b: { 0: 1 } })); tick(2);
  c.waiting = DF.PAD.rebind === "light" && btn("light").textContent === "Press a controller button" && btn("light").classList.contains("wait");
  tick(4); c.heldNotBound = DF.PAD_BIND.light === "P:5" && DF.PAD.rebind === "light";
  pads(mk()); tick(3); c.stillWaiting = DF.PAD.rebind === "light";
  pads(mk({ b: { 3: 1 } })); tick(2);
  c.bound = DF.PAD_BIND.light === "P:3" && DF.PAD_BIND.tool === "P:5";
  c.done = DF.PAD.rebind === null && btn("light").textContent === "Y" && btn("tool").textContent === "RB";
  c.focus = DF.PAD.focus === btn("light") && DF.PAD.focus.isConnected;
  pads(mk()); tick(3);
  c.saved = JSON.parse(localStorage.getItem("dungeon-raze.v2")).p.light === "P:3";
  c.menuStill = G.state === "controls";
  // a button held through the wait is not read again as a menu press afterwards
  DF.PAD.setFocus(btn("heal"));
  pads(mk({ b: { 0: 1 } })); tick(2); pads(mk()); tick(2);
  pads(mk({ b: { 13: 1 } })); tick(2);
  c.dpad = DF.PAD_BIND.heal === "P:13" && DF.PAD.focus === btn("heal");
  pads(mk()); tick(3);
  DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("cancelling a pad wait", `
  reset(); DF.show("controls"); pads(mk()); tick(2);
  const btn = (a) => document.querySelector('#binds [data-pact="' + a + '"]');
  const c = {}, before = JSON.stringify(DF.PAD_BIND);
  DF.PAD.setFocus(btn("light"));
  pads(mk({ b: { 0: 1 } })); tick(2); pads(mk()); tick(3);
  c.started = DF.PAD.rebind === "light";
  pads(mk({ b: { 9: 1 } })); tick(2); pads(mk()); tick(3);
  c.menu = DF.PAD.rebind === null && JSON.stringify(DF.PAD_BIND) === before && btn("light").textContent === "RB" && G.state === "controls";
  // a click starts it, and a key cancels it
  btn("light").click(); tick(2);
  c.clicked = DF.PAD.rebind === "light";
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" }));
  c.key = DF.PAD.rebind === null && JSON.stringify(DF.PAD_BIND) === before && btn("light").textContent === "RB" && DF.BIND.fwd === "KeyW";
  // a wait ends when the screen does
  btn("light").click(); tick(2); DF.show("title"); tick(2);
  c.left = DF.PAD.rebind === null;
  reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a pad press cancels a key wait", `
  reset(); DF.show("controls"); pads(mk()); tick(2);
  const c = {}, kb = document.querySelector('#binds [data-act="light"]');
  kb.click();
  c.waiting = document.querySelector('#binds [data-act="light"]').textContent === "Press a key or mouse button";
  pads(mk({ b: { 2: 1 } })); tick(2); pads(mk()); tick(2);
  c.gone = document.querySelector('#binds [data-act="light"]').textContent === "Left click" && DF.BIND.light === "Mouse0";
  c.noPad = DF.PAD.rebind === null && DF.PAD_BIND.light === "P:5";
  // and a key wait started by a click cancels a pad wait
  document.querySelector('#binds [data-pact="light"]').click(); tick(2);
  document.querySelector('#binds [data-act="light"]').click();
  c.swapped = DF.PAD.rebind === null;
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
  DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("menu buttons keep working after rebinding", `
  reset(); const p = stage();
  DF.setPadBind("light", "P:0"); DF.setPadBind("dodge", "P:2");
  const c = { bound: DF.PAD_BIND.light === "P:0" && DF.PAD_BIND.dodge === "P:2" };
  pads(mk()); tick(2); DF.show("pause"); tick(2);
  pads(mk({ b: { 0: 1 } })); tick(2);
  c.resumed = G.state === "play";
  pads(mk()); tick(3);
  pads(mk({ b: { 0: 1 } })); tick(2);
  c.attack = p.state === "attack";
  pads(mk()); tick(3);
  DF.show("title"); DF.openMenu("controls"); pads(mk()); tick(2);
  pads(mk({ b: { 1: 1 } })); tick(2);
  c.back = G.state === "title";
  pads(mk()); tick(2);
  reset();
  return { pass: Object.values(c).every(Boolean), c, state: p.state };`),
  step("saving", `
  reset();
  DF.setPadBind("light", "P:3"); DF.OPT.psens = 1.5; DF.OPT.padHideTouch = false; DF.OPT.rumble = false;
  DF.saveOpt();
  Object.assign(DF.PAD_BIND, DF.DEFAULT_PAD); Object.assign(DF.OPT, { psens: 1, padHideTouch: true, rumble: true });
  DF.loadOpt();
  const c = { bind: DF.PAD_BIND.light === "P:3" && DF.PAD_BIND.tool === "P:5", psens: DF.OPT.psens === 1.5, hide: DF.OPT.padHideTouch === false, rumble: DF.OPT.rumble === false };
  const bad = {};
  for (const v of ["P:9", "P:16", "bogus", 4]) {
    localStorage.setItem("dungeon-raze.v2", JSON.stringify({ b: DF.BIND, p: { light: v, heavy: null }, o: { ...DF.OPT, psens: 9 } }));
    Object.assign(DF.PAD_BIND, DF.DEFAULT_PAD); DF.OPT.psens = 2;
    DF.loadOpt();
    bad[String(v)] = DF.PAD_BIND.light === "P:5" && DF.PAD_BIND.heavy === null && DF.OPT.psens === 1;
  }
  c.bad = Object.values(bad).every(Boolean);
  localStorage.setItem("dungeon-raze.v2", JSON.stringify({ b: DF.BIND, o: { ...DF.OPT, padHideTouch: "yes", rumble: 3 } }));
  DF.loadOpt(); c.flags = DF.OPT.padHideTouch === true && DF.OPT.rumble === true;
  reset(); DF.saveOpt();
  return { pass: Object.values(c).every(Boolean), c, bad };`),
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
  c.unknown = DF.applyPadLayout("nope") === false && DF.padLayout() === "shoulder";
  reset(); return { pass: Object.values(c).every(Boolean), c };`),
  step("attack and interact share a button and no other pair can", `
  const B = DF.PAD_BIND, c = {};
  DF.setPadBind("heal", "P:5"); c.third = B.heal === "P:5" && B.light === "P:2" && B.interact === "P:2";
  reset(); DF.setPadBind("light", "P:3"); c.together = B.light === "P:3" && B.interact === "P:3" && B.tool === "P:5";
  reset(); DF.setPadBind("interact", "P:1"); c.eitherWay = B.interact === "P:1" && B.light === "P:1" && B.dodge === "P:5";
  reset(); DF.setPadBind("interact", "P:0"); c.splits = B.interact === "P:0" && B.light === "P:5";
  DF.setPadBind("interact", "P:7"); c.plainSwap = B.interact === "P:7" && B.heavy === "P:0" && B.light === "P:5";
  DF.setPadBind("interact", "P:5"); c.rejoin = B.interact === "P:5" && B.light === "P:5" && B.heavy === "P:0";
  // an action with no button (Sound) bound onto a held one: the holders are
  // not left unbound, they go to the first button nothing holds
  reset(); DF.setPadBind("mute", "P:5"); c.muteOnPair = B.mute === "P:5" && B.light === "P:0" && B.interact === "P:0";
  reset(); DF.setPadBind("mute", "P:1"); c.muteOnOne = B.mute === "P:1" && B.dodge === "P:0" && B.light === "P:5" && B.interact === "P:5";
  reset(); B.guard = null; DF.setPadBind("guard", "P:0"); c.freeAlone = B.guard === "P:0" && Object.keys(B).filter((a) => !B[a]).join() === "mute";
  // any run of rebinds: the only two actions on one button are attack and
  // interact, and no rebind takes a button from an action that had one
  reset(); let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) >>> 0) % n, acts = Object.keys(B), bad = [], lost = [];
  for (let i = 0; i < 400; i++) {
    const had = acts.filter((a) => B[a]);
    DF.setPadBind(acts[rnd(acts.length)], DF.PAD_CODES[rnd(DF.PAD_CODES.length)]);
    const by = {}; for (const a of acts) if (B[a]) (by[B[a]] = by[B[a]] || []).push(a);
    for (const k in by) if (by[k].length > 1 && by[k].sort().join() !== "interact,light") bad.push([i, k, by[k]]);
    for (const a of had) if (!B[a]) lost.push([i, a]);
  }
  c.onlyPair = bad.length === 0; c.noneLost = lost.length === 0;
  reset(); return { pass: Object.values(c).every(Boolean), c, bad: bad.slice(0, 3), lost: lost.slice(0, 3) };`),
  step("a custom set is remembered", `
  const c = {}, snap = () => JSON.stringify(DF.PAD_BIND);
  c.none = DF.PAD_SAVE.custom === null;
  DF.setPadBind("heal", "P:12"); const mine = snap();
  c.custom = DF.padLayout() === "custom" && JSON.stringify(DF.PAD_SAVE.custom) === mine && DF.PAD_SAVE.custom !== DF.PAD_BIND;
  DF.applyPadLayout("face"); c.kept = DF.padLayout() === "face" && JSON.stringify(DF.PAD_SAVE.custom) === mine;
  c.restored = DF.applyPadLayout("custom") === true && snap() === mine && DF.PAD_BIND !== DF.PAD_SAVE.custom;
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
  // a save from a later build is not taken for one from before the layouts
  const mine = { ...DF.DEFAULT_PAD, heal: "P:12" };
  b = load({ pv: 3, p: old, pc: mine }); c.later = b.interact === "P:0" && DF.padLayout() === "custom";
  b = load({ pv: 3, p: DF.DEFAULT_PAD, pc: mine }); c.laterCustom = DF.padLayout() === "shoulder" && !!DF.PAD_SAVE.custom && DF.PAD_SAVE.custom.heal === "P:12";
  // a custom set saved before an action existed keeps the rest: the action
  // takes the default's button if the set leaves it free, and none if not
  const cut = (t, k) => { const o = { ...t }; delete o[k]; return o; }, pcOf = (pc) => { load({ pv: 2, p: DF.DEFAULT_PAD, pc }); return DF.PAD_SAVE.custom; };
  let s = pcOf(cut(mine, "tool")); c.pcFilled = !!s && s.tool === "P:3" && s.heal === "P:12" && Object.keys(s).join() === Object.keys(DF.DEFAULT_PAD).join();
  s = pcOf(cut({ ...DF.DEFAULT_PAD, heal: "P:3" }, "tool")); c.pcClash = !!s && s.tool === null && s.heal === "P:3";
  s = pcOf(cut(mine, "interact")); c.pcPair = !!s && s.interact === "P:5" && s.light === "P:5";
  s = pcOf(cut({ ...mine, light: "P:0", dodge: "P:5", lock: "P:1" }, "interact")); c.pcPairClash = !!s && s.interact === null && s.dodge === "P:5";
  // the bindings themselves follow the same rule: an action the save does not
  // hold never lands on a button the player gave to something else
  b = load({ pv: 2, p: cut({ ...DF.DEFAULT_PAD, heal: "P:3" }, "tool") }); c.pClash = b.tool === null && b.heal === "P:3";
  b = load({ pv: 2, p: cut({ ...DF.DEFAULT_PAD, heal: "P:12" }, "tool") }); c.pFilled = b.tool === "P:3" && b.heal === "P:12";
  // one that comes out as a layout is no custom set
  c.pcIsLayout = pcOf({}) === null && pcOf(cut(DF.DEFAULT_PAD, "tool")) === null && pcOf({ ...DF.PAD_LAYOUTS.face }) === null;
  b = load({}); c.noPads = DF.PAD_SAVE.custom === null;
  reset(); DF.saveOpt(); return { pass: Object.values(c).every(Boolean), c };`),
  step("Defaults resets the pad", `
  reset(); DF.setPadBind("light", "P:3"); DF.setPadBind("mute", "P:8");
  Object.assign(DF.OPT, { psens: 2.5, padHideTouch: false, rumble: false });
  DF.show("controls"); tick(2);
  document.getElementById("btnDefaults").click();
  const c = { bind: JSON.stringify(DF.PAD_BIND) === JSON.stringify(DF.DEFAULT_PAD), opts: DF.OPT.psens === 1 && DF.OPT.padHideTouch === true && DF.OPT.rumble === true };
  c.shown = document.getElementById("psens").value === "1" && document.getElementById("rumble").checked && document.getElementById("padHideTouch").checked;
  c.saved = JSON.parse(localStorage.getItem("dungeon-raze.v2")).p.light === "P:5";
  c.text = document.querySelector('#binds [data-pact="light"]').textContent === "RB";
  DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("settings controls", `
  reset(); DF.show("controls"); tick(2);
  const c = {}, $ = (id) => document.getElementById(id);
  const txt = (e) => e.textContent.replace(/\\s+/g, " ").trim();
  $("psens").value = "1.5"; $("psens").dispatchEvent(new Event("input", { bubbles: true }));
  c.psens = DF.OPT.psens === 1.5 && $("psensV").textContent === "1.50×";
  $("padHideTouch").checked = false; $("padHideTouch").dispatchEvent(new Event("change", { bubbles: true }));
  c.hide = DF.OPT.padHideTouch === false;
  $("rumble").checked = false; $("rumble").dispatchEvent(new Event("change", { bubbles: true }));
  c.rumble = DF.OPT.rumble === false;
  c.saved = JSON.parse(localStorage.getItem("dungeon-raze.v2")).o.psens === 1.5;
  const scr = txt($("scr-controls"));
  c.copy = ["Controller", "Camera speed (stick)", "Hide touch buttons while a controller is connected", "Vibration"].every((t) => scr.includes(t)) && txt(document.querySelector("#pset h2")) === "Controller" && txt(document.querySelector("#pset")).includes("Vibration");
  c.visible = ["psens", "padHideTouch", "rumble"].every((id) => $(id).getClientRects().length > 0);
  c.padonly = txt(document.querySelector(".padonly")) === "Choose a controller binding with ✕ or A, then press the button you want. Options or Menu cancels.";
  c.padonlyHidden = document.querySelector(".padonly").getClientRects().length === 0;
  pads(mk({ b: { 2: 1 } })); tick(2); pads(mk()); tick(2);
  c.sensLabel = document.querySelector('label[for="sens"] > span').innerText.trim().startsWith("Mouse sensitivity");
  c.padonlyShown = document.querySelector(".padonly").getClientRects().length > 0 && document.querySelector(".kbonly").getClientRects().length === 0;
  reset(); DF.saveOpt(); DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the unrecognised pad note", `
  reset(); DF.show("controls"); pads(mk({ mapping: "" })); tick(2);
  const n = document.getElementById("pnote"), c = {};
  c.shown = n.getClientRects().length > 0 && !n.hidden;
  c.text = n.textContent.replace(/\\s+/g, " ").trim() === "This browser doesn't fully recognise your controller, so buttons may be mixed up. Rebind them below. Chrome and Edge recognise the most controllers.";
  pads(mk()); tick(2);
  c.hidden = n.getClientRects().length === 0;
  pads(mk({ mapping: "" })); tick(2); pads(); tick(2);
  c.none = n.getClientRects().length === 0;
  DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("names", `
  const pn = DF.padName, kn = DF.keyName;
  const c = { a: pn("P:0", "xbox") === "A", cross: pn("P:0", "ps") === "✕", down: pn("P:13", "ps") === "D-pad down", none: pn(null) === "Unbound", rb: pn("P:5", "xbox") === "RB", options: pn("P:9", "ps") === "Options", share: pn("P:17", "xbox") === "Share", touchpad: pn("P:17", "ps") === "Touchpad" };
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); c.keyXbox = kn("P:5") === "RB";
  pads(mk()); tick(); pads(mk({ id: "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", b: { 2: 1 } })); tick(2); c.keyPs = kn("P:5") === "R1";
  c.keyboard = kn("Mouse0") === "Left click" && kn(null) === "Unbound";
  pads(mk()); tick();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the hint line follows the last input", `
  stage(); const hint = () => document.getElementById("hint").textContent;
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", c = {};
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw(); c.xbox = hint().startsWith("RB attack · RT heavy · LB guard");
  pads(mk()); tick(); pads(mk({ id: PS, b: { 2: 1 } })); tick(2); await draw(); c.ps = hint().startsWith("R1 attack · R2 heavy · L1 guard");
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" })); await draw();
  c.key = hint().startsWith("Left click attack");
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw(); c.back = hint().startsWith("RB attack");
  c.shown = document.getElementById("hint").getClientRects().length > 0;
  DF.TOUCH.setOn(true); await draw(); c.touchPad = DF.PAD.active && document.getElementById("hint").getClientRects().length > 0;
  DF.PAD.setActive(false); await draw(); c.touchHidden = document.getElementById("hint").getClientRects().length === 0;
  DF.TOUCH.setOn(false); pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw();
  DF.setPadBind("light", "P:3"); DF.openMenu("controls"); DF.show("play"); await draw();
  c.rebind = hint().startsWith("Y attack");
  pads(mk()); tick(); reset(); DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, h: hint() };`),
  step("the Execute prompt", `
  const p = stage(), e = G.enemies[0], c = {};
  e.x = p.x; e.z = p.z + 1.5; e.dead = false; e.state = "stagger"; e.t = 0; e.dur = 600; e.aware = true;
  const pr = () => document.getElementById("prompt").textContent.trim();
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw(); c.xbox = pr() === "RB Execute";
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" })); await draw();
  c.key = pr() === "Left click Execute";
  DF.TOUCH.setOn(true); await draw(); c.touch = pr() === "ATTACK Execute";
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw(); c.padOverTouch = pr() === "RB Execute";
  DF.TOUCH.setOn(false); pads(mk()); tick(); reset(); e.x += 1000; e.state = "idle"; DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, pr: pr() };`),
  step("the class kit", `
  const kit = () => { const b = [...document.querySelectorAll("#scr-class .kit b")].find((x) => x.textContent.startsWith("Tool")); return b ? b.querySelector("kbd").innerText.trim() : null; };
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", c = {};
  DF.openMenu("class"); await draw(); c.key = kit() === DF.keyName(DF.BIND.tool);
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw(); c.xbox = kit() === "Y";
  pads(mk()); tick(); pads(mk({ id: PS, b: { 2: 1 } })); tick(2); await draw(); c.ps = kit() === "△";
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" })); await draw(); c.back = kit() === DF.keyName(DF.BIND.tool);
  pads(mk()); tick(); reset(); DF.show("title");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("How to play names the pause button", `
  const line = () => [...document.querySelectorAll("#scr-howto li")].find((l) => l.textContent.includes("pauses")).innerText.replace(/\\s+/g, " ").trim();
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", c = {};
  DF.show("howto"); await draw(); c.key = line().includes("Esc pauses");
  pads(mk()); tick(); pads(mk({ id: PS, b: { 2: 1 } })); tick(2); await draw(); c.ps = line().includes("Options pauses") && !line().includes("Menu");
  pads(mk()); tick(); pads(mk({ b: { 2: 1 } })); tick(2); await draw(); c.xbox = line().includes("Menu pauses") && !line().includes("Options");
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" })); await draw(); c.back = line().includes("Esc pauses");
  pads(mk()); tick(); reset(); DF.show("title");
  return { pass: Object.values(c).every(Boolean), c, l: line() };`),
  step("every Controls control can be reached by the D-pad", `
  reset(); DF.show("controls"); pads(mk()); tick(2);
  const list = DF.PAD.focusables(), reach = new Set([DF.PAD.focus]), todo = [DF.PAD.focus];
  while (todo.length) {
    const e = todo.pop();
    for (const d of ["up", "down", "left", "right"]) {
      DF.PAD.setFocus(e); DF.PAD.nav(d);
      if (!reach.has(DF.PAD.focus)) { reach.add(DF.PAD.focus); todo.push(DF.PAD.focus); }
    }
  }
  const missed = list.filter((e) => !reach.has(e)).map((e) => e.id || e.dataset.pact || e.textContent);
  DF.show("title");
  return { pass: missed.length === 0 && list.length >= 17, missed, n: list.length };`),
  step("rumble on combat beats", `
  const p = stage(), e = G.enemies[0], c = {};
  pads(mk()); tick(); DF.PAD.setActive(true);
  e.x = p.x; e.z = p.z + 2; e.dead = false; e.aware = true; e.hp = e.def.hp = 1e6; e.state = "idle";
  const last = () => { const r = window.__rumble, a = r[r.length - 1]; return a ? [a[0], a[1].duration, a[1].strongMagnitude, a[1].weakMagnitude] : null; };
  const is = (d, s, w) => { const a = last(); return !!a && a[0] === "dual-rumble" && a[1] === d && a[2] === s && a[3] === w; };
  const fresh = () => { p.state = "free"; p.hp = p.maxHp = 1e6; p.posture = 0; p.iframe = 0; p.t = 0; window.__rumble = []; };
  fresh(); DF.hurtPlayer(10, e, {});
  c.hurt = window.__rumble.length === 1 && is(160, 0.7, 0.4);
  fresh(); p.state = "guard"; p.guardT = 0; p.yaw = 0; const r = DF.hurtPlayer(10, e, {});
  c.parry = r === "parry" && window.__rumble.length === 1 && is(90, 0, 0.9);
  fresh(); p.state = "guard"; p.guardT = 5; p.yaw = 0; p.posture = p.maxPosture - 1; const r2 = DF.hurtPlayer(10, e, {});
  c.gbreak = r2 === "block" && p.state === "gbreak" && window.__rumble.length === 1 && is(260, 1, 0.6);
  fresh(); DF.hitEnemy(e, 5, 0, { heavy: true, src: "melee" });
  c.heavy = window.__rumble.length === 1 && is(90, 0.5, 0.3);
  fresh(); DF.hitEnemy(e, 5, 0, { src: "melee" }); DF.hitEnemy(e, 5, 0, { heavy: true, src: "aoe" });
  c.lightQuiet = window.__rumble.length === 0;
  fresh(); DF.startExecute(e);
  c.execute = window.__rumble.length === 1 && is(220, 0.8, 0.5);
  fresh(); p.hp = 1; DF.hurtPlayer(50, e, {});
  c.death = p.state === "dead" && window.__rumble.length === 1 && is(500, 1, 1);
  e.hp = e.def.hp = 100; e.x += 1000; p.hp = p.maxHp; p.state = "free";
  DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c, rumble: window.__rumble };`),
  step("no rumble when off or inactive", `
  const p = stage(), e = G.enemies[0], c = {};
  e.x = p.x; e.z = p.z + 2; e.dead = false; e.aware = true;
  pads(mk()); tick();
  const hurt = () => { p.state = "free"; p.hp = p.maxHp; p.iframe = 0; DF.hurtPlayer(10, e, {}); };
  DF.PAD.setActive(true); DF.OPT.rumble = false; window.__rumble = []; hurt();
  c.off = window.__rumble.length === 0;
  DF.OPT.rumble = true; DF.PAD.setActive(false); hurt();
  c.inactive = window.__rumble.length === 0;
  DF.PAD.setActive(true); hurt();
  c.control = window.__rumble.length === 1;
  e.x += 1000; p.hp = p.maxHp; p.state = "free"; DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a missing or failing actuator", `
  const p = stage(), e = G.enemies[0], c = {};
  e.x = p.x; e.z = p.z + 2; e.dead = false; e.aware = true;
  const hurt = () => { p.state = "free"; p.hp = p.maxHp; p.iframe = 0; return DF.hurtPlayer(10, e, {}); };
  const A = [
    ["missing", undefined],
    ["throws", { playEffect() { throw new Error("no motor"); } }],
    ["rejects", { playEffect() { return Promise.reject(new Error("refused")); } }],
  ];
  for (const [name, act] of A) {
    const pad = mk(); pad.vibrationActuator = act;
    pads(pad); tick(); DF.PAD.setActive(true);
    try { c[name] = hurt() === "hit"; } catch (err) { c[name] = "threw " + err.message; }
    await draw();
  }
  e.x += 1000; p.hp = p.maxHp; p.state = "free"; DF.show("title"); reset();
  return { pass: Object.values(c).every((v) => v === true), c };`),
  step("unplugging hands the prompts back", `
  stage(); pads(mk({ b: { 0: 1 } })); tick(); pads(mk()); tick(2);
  const c = { was: DF.PAD.active === true };
  pads(); tick(1);
  c.off = DF.PAD.active === false && !document.body.classList.contains("pad");
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the sound button works from a pad once bound", `
  stage(); DF.setSound(true);
  const c = {}, saved = () => JSON.parse(localStorage.getItem("dungeon-raze.v2")).o.sound;
  pads(mk({ b: { 8: 1 } })); tick(2); pads(mk()); tick(2);
  c.unbound = DF.OPT.sound === true;
  DF.PAD_BIND.mute = "P:8";
  pads(mk({ b: { 8: 1 } })); tick(2); c.tapGone = taps["P:8"] !== true; pads(mk()); tick(2);
  c.once = DF.OPT.sound === false && saved() === false && document.getElementById("btnSound").textContent.trim() === "Sound off";
  pads(mk({ b: { 8: 1 } })); tick(2); pads(mk()); tick(2);
  c.twice = DF.OPT.sound === true && saved() === true && document.getElementById("btnSound").textContent.trim() === "Sound on";
  DF.show("title"); reset(); DF.setSound(true);
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a pad reaches the sound button on the main menu", `
  const b = document.getElementById("btnSound"), c = {};
  const press = (i) => { pads(mk({ b: { [i]: 1 } })); tick(2); pads(mk()); tick(3); };
  DF.show("pause"); DF.show("title"); DF.setSound(true); pads(mk()); tick(2);
  c.opensOnSolo = DF.PAD.focus === document.getElementById("btnSolo");
  // up from the top row is the corner button, and nothing else is up there
  DF.PAD.setFocus(document.getElementById("btnCoop")); press(12); c.upFromOnline = DF.PAD.focus === b;
  DF.PAD.setFocus(document.getElementById("btnSolo")); press(12); c.upFromSolo = DF.PAD.focus === b;
  press(0); c.pressed = DF.OPT.sound === false && G.state === "title" && b.textContent.trim() === "Sound off";
  press(0); c.again = DF.OPT.sound === true && DF.PAD.focus === b;
  press(13); c.downLeaves = DF.PAD.focus !== b && document.getElementById("scr-title").contains(DF.PAD.focus);
  DF.setSound(true); reset(); return { pass: Object.values(c).every(Boolean), c };`),
  step("the M key flips the saved sound setting in play", `
  stage(); DF.setSound(true); const c = {};
  const key = (o) => window.dispatchEvent(new KeyboardEvent("keydown", { code: DF.BIND.mute, key: "m", ...o }));
  key(); c.off = DF.OPT.sound === false && document.getElementById("btnSound").textContent.trim() === "Sound off";
  key({ repeat: true }); c.noRepeat = DF.OPT.sound === false;
  key(); c.on = DF.OPT.sound === true;
  window.dispatchEvent(new KeyboardEvent("keyup", { code: DF.BIND.mute, key: "m" }));
  DF.show("title"); reset(); DF.setSound(true); return { pass: Object.values(c).every(Boolean), c };`),
  step("a non-standard pad with an axis at rest off-centre is ignored until it centres", `
  const p = stage(); const pitch = cam.pitch;
  const odd = (ax) => mk({ mapping: "", id: "Wireless Controller (Vendor: 054c Product: 0ce6)", axes: ax });
  pads(odd([0, 0, 0, -1])); tick(30);
  const c = { still: cam.pitch === pitch, inactive: DF.PAD.active === false, noLook: DF.PAD.look.y === 0 && DF.PAD.look.x === 0 };
  pads(odd([0, 0, 0, 0])); tick(1);
  pads(odd([0, 0, 0, 1])); tick(10);
  c.moves = cam.pitch > pitch && DF.PAD.active === true;
  // an unplugged pad forgets what it has read
  pads(); tick(2); DF.show("play"); cam.pitch = pitch;
  pads(odd([0, 0, 0, -1])); tick(10);
  c.forgot = cam.pitch === pitch;
  // a standard pad is read at once
  DF.show("play"); cam.pitch = pitch; pads(mk({ axes: [0, 0, 0, 1] })); tick(10);
  c.standard = cam.pitch > pitch;
  pads(); tick(2); DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a key press or a click in play retries audio", `
  stage(); let n = 0; const orig = DF.SFX.init; DF.SFX.init = () => { n++; };
  const c = {};
  try {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" }));
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", key: "w" }));
    c.key = n >= 1;
    n = 0;
    document.querySelector("canvas").dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent("mouseup", { button: 0 }));
    c.click = n >= 1;
  } finally { DF.SFX.init = orig; }
  for (const k in taps) taps[k] = false;
  DF.show("title"); reset();
  return { pass: Object.values(c).every(Boolean), c, n };`),
  step("pad fight shot", `
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
  const p = stage(), e = G.enemies.find((q) => q.type === "husk") || G.enemies[0];
  e.x = p.x; e.z = p.z + 4; e.dead = false; e.aware = true; e.state = "idle"; e.hp = e.def.hp;
  p.yaw = 0; cam.yaw = 0; cam.pitch = 0.2; cam.px = p.x; cam.pz = p.z; cam.cd = 5.6;
  pads(mk({ id: PS, axes: [0, 0, 0.9, 0] })); tick(); pads(mk({ id: PS })); tick(); cam.yaw = 0;
  await draw(); await draw();
  const hint = document.getElementById("hint");
  const c = { active: DF.PAD.active === true, ps: DF.PAD.fam === "ps", hint: hint.getClientRects().length > 0 && hint.textContent.startsWith("R1 attack") };
  return { pass: Object.values(c).every(Boolean), c, h: hint.textContent };`, "pad-fight"),
  step("the controller layout tab", `
  const q = (s) => document.querySelector(s), shown = (e) => !!e && e.getClientRects().length > 0;
  const lab = (code) => { const t = q('#padDraw text[data-code="' + code + '"]'); return t ? t.textContent.replace(/\\s+/g, " ").trim() : null; };
  const c = {};
  DF.show("title"); DF.openMenu("controls");
  // an earlier step may have left a PlayStation pad's names
  pads(mk()); tick(2); pads(mk({ b: { 12: 1 } })); tick(2); pads(mk()); tick(2);
  c.opensOnBindings = shown(q("#binds")) && !shown(q("#padDraw")) && q("#tabBinds").classList.contains("on") && shown(q("#btnDefaults"));
  q("#tabLayout").click();
  c.switched = !shown(q("#binds")) && !shown(q("#sens")) && shown(q("#padDraw svg")) && q("#tabLayout").classList.contains("on") && !q("#tabBinds").classList.contains("on") && !shown(q("#btnDefaults")) && shown(q("#scr-controls [data-back]"));
  const box = (id) => q('#layouts [data-layout="' + id + '"]');
  c.boxes = box("shoulder").classList.contains("on") && !box("face").classList.contains("on") && box("custom").disabled && !box("custom").classList.contains("on");
  c.boxText = box("shoulder").textContent.includes("Strike with RB and RT.") && box("face").textContent.includes("Strike with X and Y.");
  c.noGames = !/god of war|jedi|in the style/i.test(q("#scr-controls").textContent) && !/pauses\\./i.test(q("#paneLayout").textContent);
  c.shoulder = lab("P:5") === "RB Attack · Interact" && lab("P:7") === "RT Heavy attack" && lab("P:2") === "X Heal" && lab("P:3") === "Y Class tool" && lab("P:1") === "B Dodge" && lab("P:6") === "Class ability LT" && lab("P:4") === "Guard and parry LB";
  c.empty = lab("P:0") === "A Jump (not built yet)" && lab("dpad") === "Empty, kept for later abilities D-pad";
  c.sticks = lab("P:10") === "Move · press LS to sprint Left stick" && lab("P:11") === "Right stick Look · press RS to lock on";
  const atk = () => [...document.querySelectorAll("#padDraw .atk")].map((e) => e.dataset.btn).sort().join();
  c.amber = atk() === "P:5,P:7";
  box("face").click();
  c.picked = DF.padLayout() === "face" && box("face").classList.contains("on") && !box("shoulder").classList.contains("on") && lab("P:2") === "X Attack · Interact" && lab("P:5") === "RB Heal" && atk() === "P:2,P:3";
  c.stillThere = G.state === "controls" && shown(q("#padDraw svg"));
  q("#tabBinds").click(); c.listFollows = shown(q("#binds")) && q('#binds [data-pact="heal"]').textContent === "RB";
  DF.show("title"); DF.openMenu("controls"); c.reopensOnBindings = shown(q("#binds")) && !shown(q("#padDraw"));
  DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
  step("the drawing follows the pad family and a custom set", `
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
  const q = (s) => document.querySelector(s);
  const lab = (code) => { const t = q('#padDraw text[data-code="' + code + '"]'); return t ? t.textContent.replace(/\\s+/g, " ").trim() : null; };
  const c = {};
  DF.show("title"); DF.openMenu("controls"); q("#tabLayout").click();
  pads(mk()); tick(2); pads(mk({ b: { 12: 1 } })); tick(2); pads(mk()); tick(2);
  c.xboxFirst = lab("P:5") === "RB Attack · Interact";
  pads(mk({ id: PS, b: { 12: 1 } })); tick(2); pads(mk({ id: PS })); tick(2);
  c.ps = DF.PAD.fam === "ps" && lab("P:5") === "R1 Attack · Interact" && lab("P:0") === "✕ Jump (not built yet)" && q('#layouts [data-layout="face"]').textContent.includes("Strike with Square and Triangle.") && q('#layouts [data-layout="shoulder"]').textContent.includes("Strike with R1 and R2.");
  c.glyphs = [...document.querySelectorAll("#padDraw .glyph")].map((e) => e.textContent).sort().join("") === ["✕", "○", "□", "△"].sort().join("");
  // a custom set: D-pad, Create and the touchpad bound, an action unbound
  DF.setPadBind("heal", "P:12"); DF.setPadBind("tool", "P:8"); DF.setPadBind("dodge", "P:17"); DF.PAD_BIND.guard = null; DF.renderControls();
  const all = q("#padDraw").textContent;
  c.custom = DF.padLayout() === "custom" && q('#layouts [data-layout="custom"]').classList.contains("on") && !q('#layouts [data-layout="custom"]').disabled;
  c.customDraw = lab("P:12") === "Heal D-pad up" && lab("P:8") === "Create Class tool" && lab("P:17") === "Touchpad Dodge" && !/Guard and parry/.test(all) && !/not built yet|kept for later/.test(all) && lab("P:0") === null && lab("P:2") === null;
  q('#layouts [data-layout="shoulder"]').click(); c.away = DF.padLayout() === "shoulder" && !q('#layouts [data-layout="custom"]').disabled && lab("P:0") === "✕ Jump (not built yet)";
  q('#layouts [data-layout="custom"]').click(); c.back = DF.padLayout() === "custom" && DF.PAD_BIND.heal === "P:12";
  // a pure function: it draws a table it is handed, and an empty one
  c.pure = DF.padDrawSvg({}, "xbox", "custom").startsWith("<svg") && DF.padDrawSvg(DF.PAD_LAYOUTS.face, "ps", "face").includes("Attack · Interact");
  // a stick press given to another action says so
  const d = document.createElement("div"); d.innerHTML = DF.padDrawSvg({ ...DF.DEFAULT_PAD, sprint: null, dodge: "P:10" }, "xbox", "custom");
  c.stickOther = d.querySelector('text[data-code="P:10"]').textContent.replace(/\\s+/g, " ").trim() === "Move · press LS for dodge Left stick";
  pads(mk()); tick(2); DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
  step("an attack on the D-pad is drawn in ember, and a label's button name has its own class", `
  reset(); DF.show("title"); DF.openMenu("controls"); document.querySelector("#tabLayout").click();
  DF.setPadBind("heavy", "P:12"); DF.renderControls();
  const arm = (code) => document.querySelector('#padDraw [data-btn="' + code + '"]'), st = (el) => getComputedStyle(el).stroke, c = {};
  c.arms = ["P:12", "P:13", "P:14", "P:15"].every((k) => !!arm(k));
  c.ember = c.arms && arm("P:12").classList.contains("atk") && st(arm("P:12")) === st(arm("P:5")) && st(arm("P:12")) !== "none";
  c.others = c.arms && ["P:13", "P:14", "P:15"].every((k) => !arm(k).classList.contains("atk") && st(arm(k)) === "none") && !arm("P:7").classList.contains("atk");
  // the name of the button in a label: not the class How to play styles
  c.names = document.querySelectorAll("#padDraw tspan.pname").length >= 8 && !document.querySelector("#padDraw .key");
  DF.show("title"); reset(); return { pass: Object.values(c).every(Boolean), c };`),
  step("a pad reaches the tabs and picks a layout", `
  const q = (s) => document.querySelector(s), c = {};
  const press = (i) => { pads(mk({ b: { [i]: 1 } })); tick(2); pads(mk()); tick(3); };
  DF.show("title"); DF.openMenu("controls"); pads(mk()); tick(2);
  DF.PAD.setFocus(q("#tabLayout")); press(0);
  c.tab = q("#tabLayout").classList.contains("on") && q("#padDraw svg") !== null;
  DF.PAD.setFocus(q('#layouts [data-layout="face"]')); press(0);
  c.picked = DF.padLayout() === "face" && DF.PAD.focus === q('#layouts [data-layout="face"]') && DF.PAD.focus.isConnected;
  const f = DF.PAD.focusables();
  c.reach = f.includes(q("#tabBinds")) && f.includes(q('#layouts [data-layout="shoulder"]')) && !f.includes(q('#layouts [data-layout="custom"]')) && !f.includes(q("#btnDefaults")) && !f.some((e) => q("#binds").contains(e));
  press(1); c.back = G.state === "title";
  reset(); return { pass: Object.values(c).every(Boolean), c };`),
  step("pad layout shot, xbox", `
  DF.show("title"); DF.openMenu("controls"); document.getElementById("tabLayout").click();
  pads(mk({ b: { 13: 1 } })); tick(2); pads(mk()); tick(2); await draw(); await draw();
  return { pass: DF.PAD.fam === "xbox" && DF.padLayout() === "shoulder" };`, "pad-layout-xbox"),
  step("pad layout shot, playstation", `
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
  pads(mk({ id: PS, b: { 13: 1 } })); tick(2); pads(mk({ id: PS })); tick(2);
  document.querySelector('#layouts [data-layout="face"]').click(); await draw(); await draw();
  return { pass: DF.PAD.fam === "ps" && DF.padLayout() === "face" };`, "pad-layout-ps"),
  step("pad layout shot, custom", `
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
  DF.setPadBind("heal", "P:12"); DF.setPadBind("tool", "P:15"); DF.setPadBind("lock", "P:8"); DF.setPadBind("dodge", "P:17"); DF.setPadBind("interact", "P:0"); DF.setPadBind("heavy", "P:13"); DF.renderControls();
  pads(mk({ id: PS })); tick(2); await draw(); await draw();
  return { pass: DF.padLayout() === "custom" };`, "pad-layout-custom"),
  step("pad controls shot", `
  const PS = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";
  DF.show("title"); DF.openMenu("controls"); pads(mk({ id: PS })); tick(); pads(mk({ id: PS, b: { 2: 1 } })); tick(2); pads(mk({ id: PS })); tick(2);
  await draw(); await draw();
  const c = { active: DF.PAD.active === true, focus: !!DF.PAD.focus && DF.PAD.focus.classList.contains("padfocus"), col: getComputedStyle(document.getElementById("binds")).display !== "none" };
  return { pass: Object.values(c).every(Boolean), c };`, "pad-controls"),
  { name: "leave the pad shots", eval: `(async () => { DF.PAD.setActive(false); window.__pads = []; DF.PAD.poll(0); DF.show("title"); return { pass: true }; })()` },
];
