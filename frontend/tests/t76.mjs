// The Lava Tower as it is seen and heard, its climb on the screen, and no class abilities in
// it (docs/notes/height.md, "The Lava Tower").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t76.mjs node frontend/test.mjs smoke
// Also on the phones: DEVICE=<id> (frontend/tests/devices.mjs), or all with
// JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t76.mjs, where the lines' places
// among the buttons and the dimmed buttons are read too.
// Then look at frontend/shots/t76-foot.png (from the foot, the lava 8 m down between the
// stones: the timer, the section and the lava's distance clear of everything),
// t76-lava-near.png (under 4 m: its line is red), t76-lava-far.png (from landing 2, all five
// lines, the lava plainly further down) and t76-down.png (straight down from landing 2: lava
// told from a section's floor at a glance, as far as the fog). On the smallest phone too.
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

// tower(n, opts, more) enters a tower of n sections made as the first is, more(i) laid over
// each, and returns w.tower. put(i) is the player, as a send-back may have made
// them anew, at rest on the landing i. heard(f) is f()
// with every sound counted in place of made: { name: times }. hud() draws the HUD and reads
// the five lines, "" for one not shown. best(secs) keeps a climb with those times as the best.
const K = COURSE + `
  let C = G.climb; const HZ = [30, 60, 120], ALL = Object.keys(DF.CLASSES), $ = (id) => document.getElementById(id);
  const draw = () => new Promise((r) => requestAnimationFrame(r));
  const listOf = (n, more = () => ({})) => Array.from({ length: n }, (_, i) => ({ ...DF.TOWER_SECTIONS[0], id: "s" + i, name: i + 1 + " Stones", ...more(i) }));
  const tower = (n, opts, more) => { still(); DF.enterTower(opts, DF.genTower(listOf(n, more))); DF.show("play"); cur(); C = G.climb; return w.tower; };
  const put = (i) => { cur(); const q = w.tower.lands[i]; at(q.pad.x, q.y, q.pad.z, q.pad.yaw); p.state = "free"; p.vx = p.vz = 0; };
  const fresh = () => { DF.enterCourse(); cur(); DF.climbsDrop(); };
  const tally = () => { const was = Object.entries(DF.SFX).filter(([, v]) => typeof v === "function"), n = {}; for (const [k] of was) DF.SFX[k] = () => { n[k] = (n[k] || 0) + 1; }; return { n, end: () => { for (const [k, v] of was) DF.SFX[k] = v; } }; };
  const heard = (f) => { const s = tally(); try { f(); } finally { s.end(); } return s.n; };
  const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const LINES = ["climbT", "climbSplit", "climbBest", "climbSec", "climbLava"];
  const hud = () => { DF.HUD.update(1 / 60); return Object.fromEntries(LINES.map((k) => [k, seen($(k)) ? $(k).textContent : ""])); };
  const best = (secs) => DF.climbEnd({ began: 1e12, lay: DF.TOWER.lay, at: secs.length, t: secs.reduce((a, b) => a + b, 0), secs: secs.map((t, i) => ({ id: "s" + i, t, backs: 0 })), cls: ["tanker"], live: false, done: true, practice: false });
  const B = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, !!v]));
  // a gun and a rope of section 4 alone, beside where that section begins
  const gun4 = (i) => i === 3 ? { build: (c, from, to) => { DF.TOWER_SECTIONS[0].build(c, from, to); c.rope(3, -8, 8, 6); c.hazard({ kind: "gun", shot: "arrow", u: 3, v: -8, y: 1, yaw: 0, every: 2, ph: 0.5 }); } } : {};
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
const look = (name, body, pitch) => ({
  ...step("look at " + name, `${body} cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render(); const n = DF.R.stats.draws; return { pass: n <= 120, draws: n };`, "t76-" + name),
  wait: 1500,
});

export default [
  step("the screen", `
    const c = {}, out = {}; if (!$("climb") || !$("climbMore")) return { pass: false, why: "no #climb" };
    fresh(); tower(3); let h = hud(); out.foot = h;
    c.foot = h.climbT === "0:00.0" && h.climbSplit === "" && h.climbBest === "" && h.climbSec === "Section 1 of 3" && h.climbLava === "Lava 8 m";
    fresh(); best([300, 200, 273.2]); tower(3); C.t = 751.46; C.at = 1; C.split = 3.24; C.lava.y = p.y - 12.7; h = hud(); out.set = h;
    c.set = h.climbT === "12:31.4" && h.climbSplit === "+3.2" && h.climbBest === "Best 12:53.2" && h.climbSec === "Section 2 of 3" && h.climbLava === "Lava 12 m";
    const colour = (id) => getComputedStyle($(id)).color, behind = colour("climbSplit"); C.split = -3.16; c.ahead = hud().climbSplit === "-3.2" && colour("climbSplit") !== behind;
    // red under LAVA.warn, and not at it
    const cold = colour("climbLava"); C.lava.y = p.y - DF.LAVA.warn; hud(); c.cold = colour("climbLava") === cold; C.lava.y += 0.01; c.hot = hud().climbLava === "Lava 3 m" && colour("climbLava") !== cold;
    // the score and the boss bar are not shown in it, with a boss awake beside the player
    c.others = !seen($("score")) && !seen($("boss"));
    DF.enterCourse(); cur(); h = hud(); out.after = h; c.course = Object.values(h).every((v) => v === "");
    DF.enterHub(); cur(); h = hud(); c.hub = Object.values(h).every((v) => v === ""); DF.enterCourse(); cur();
    return all(B(c), out);`),
  step("the difference", `
    // at each landing, the time less the best climb's at that landing, for LAVA.split seconds of play
    const c = {}, out = {}; if (DF.LAVA.split !== 5) return { pass: false };
    for (const hz of HZ) { fresh(); best([10, 20, 30]); tower(3); C.live = true; C.secs[0].t = 13; put(1); step(hz); let h = hud(); out[hz] = [h.climbSplit];
      c["behind " + hz] = C.at === 1 && near(C.split, 3, 2 / hz) && /^[+]3[.]0$/.test(h.climbSplit); let n = 0; while (C.split !== null && n < 999) { step(hz); n++; } out[hz].push(n / hz); c["gone " + hz] = near(n / hz, 5, 2 / hz) && hud().climbSplit === "";
      C.live = true; C.secs[1].t = 15; put(2); step(hz); h = hud(); out[hz].push(h.climbSplit); c["ahead " + hz] = h.climbSplit === "-2.0" || h.climbSplit === "-1.9"; }
    // none with no best, nor in a practice; the last landing is measured against the best that was
    fresh(); tower(2); C.live = true; C.secs[0].t = 5; put(1); step(); c.none = C.at === 1 && C.split === null;
    fresh(); best([10, 20]); tower(2, { practice: true }); C.live = true; C.secs[0].t = 5; put(1); step(); c.practice = C.at === 1 && C.split === null;
    fresh(); best([10, 20]); tower(2, {}); C.live = true; C.secs[0].t = 5; C.secs[1].t = 20; C.at = 1; put(2); step(); const h = hud(); out.top = [h, G.msgs.map((m) => m.text)];
    c.top = C.done && /^-(5[.]0|4[.]9)$/.test(h.climbSplit) && h.climbSec === "The top" && h.climbBest === "Best " + h.climbT && G.msgs.some((m) => m.text === h.climbT) && G.msgs.some((m) => m.text === "Best climb");
    fresh(); best([1, 2]); tower(2); C.live = true; C.secs[0].t = 5; C.secs[1].t = 20; C.at = 1; put(2); step(); c.slower = C.done && !G.msgs.some((m) => m.text === "Best climb") && G.msgs.some((m) => m.text === DF.climbClock(C.t, true));
    fresh(); tower(3); C.live = true; put(1); step(); c.banner = G.msgs.some((m) => m.text === "2 Stones");
    fresh(); return all(B(c), out);`),
  step("no abilities", `
    const c = {}, out = {}, LISTS = Object.keys(G).filter((k) => Array.isArray(G[k]) && !["msgs", "parts", "drips", "enemies"].includes(k));
    const shot = () => JSON.stringify([p.state, p.focus, p.tool, p.buf, p.buff, !!G.ward, p.x, p.y, p.z, ...LISTS.map((k) => k + G[k].length)]);
    for (const id of ALL) { DF.setClass(id); fresh(); tower(2); p = G.player; p.focus = 100; run(0.2); const was = shot(); let same = true, at0 = "";
      for (const keys of [["tool"], ["special"], ["tool", "special"]]) { for (const k of keys) down(k); run(2, () => { for (const k of keys) tap(k); if (shot() !== was) { same = false; at0 = at0 || shot(); } }); for (const k of keys) up(k); run(0.1); if (shot() !== was) { same = false; at0 = at0 || shot(); } }
      c["off " + id] = same; if (!same) out[id] = [was, at0];
      // the rest of what they can do
      const did = {}, act = (k, s) => { p.state = "free"; p.buf = null; p.root = 0; run(0.4); tap(k); let ok = false; run(0.5, () => { ok = ok || p.state === s; }); run(2); return ok; };
      did.light = act("light", "attack"); did.heavy = act("heavy", "attack") ; put(0); did.dodge = act("dodge", "dodge"); put(0); p.hp = p.maxHp / 2; did.heal = act("heal", "heal") && p.hp > p.maxHp / 2;
      down("guard"); tap("guard"); run(0.3); did.guard = p.state === "guard" || p.state === "parry"; out[id + " guard"] = p.state; up("guard"); run(0.5);
      put(0); const e = DF.makeEnemy({ type: "husk", x: p.x + 2 * Math.sin(p.yaw), z: p.z + 2 * Math.cos(p.yaw), yaw: 0, node: -1, lv: p.y }); G.enemies.push(e); tap("lock"); step(); did.lock = p.lock === e; G.enemies.length = 0; p.lock = null;
      c["on " + id] = Object.values(did).every(Boolean); if (!c["on " + id]) out[id + " did"] = did;
      // in the Yard both work again: the same presses change something
      DF.enterCourse(null, "yard"); cur(); p.focus = 100; run(0.2);
      for (const k of ["tool", "special"]) { p.state = "free"; p.buf = null; const b4 = shot(); let moved = false; tap(k); run(1, () => { moved = moved || shot() !== b4; }); c[k + " back " + id] = moved; run(1.5); } }
    DF.setClass("tanker"); fresh(); return all(B(c), out);`),
  step("dimmed", `
    // the tool's pips, the focus bar and, under touch, both buttons are dimmed in it, and nothing says READY; as they were outside it
    const c = {}; DF.setClass("tanker"); fresh(); tower(1); p.focus = 100; hud(); await draw(); const hint = $("hint"), btn = (a) => DF.TOUCH.on ? document.querySelector('.btn[data-act="' + a + '"]') : null;
    const dim = () => $("knives").classList.contains("empty") && $("foF").parentNode.classList.contains("empty"), name = DF.CLASSES.tanker.special.name;
    c.dim = dim() && !/READY/i.test($("blinkR").textContent) && !$("foF").classList.contains("ready");
    if (hint) c.hint = !hint.textContent.includes(name.toLowerCase());
    if (DF.TOUCH.on) { DF.TOUCH.update(0); c.btns = ["tool", "special"].every((a) => !btn(a) || btn(a).classList.contains("empty")) && !btn("light").classList.contains("empty"); }
    DF.enterCourse(); cur(); p.focus = 100; hud(); c.back = !dim() && /READY/i.test($("blinkR").textContent) && $("foF").classList.contains("ready"); if (hint) c.hintBack = hint.textContent.includes(name.toLowerCase());
    if (DF.TOUCH.on) { DF.TOUCH.update(0); c.btnsBack = ["tool", "special"].every((a) => !btn(a) || !btn(a).classList.contains("empty")); }
    return all(B(c));`),
  step("only what is near", `
    const c = {}, out = {};
    for (const hz of HZ) { fresh(); tower(6, {}, gun4); let g = w.hazards.find((h) => h.kind === "gun"); c.sec = g.sec === 3;
      // brought beside the player on the foot, so that only its section keeps it quiet
      const home = { x: g.x, y: g.y, z: g.z }; Object.assign(g, { x: p.x + 6, y: p.y + 1, z: p.z + 6, lv: p.y }); let most = 0;
      const n = heard(() => run(9, () => { most = Math.max(most, G.projs.length); }, hz)); out[hz] = [most, n]; c["far " + hz] = most === 0 && Object.keys(n).length === 0 && g.shots === Math.floor(w.blockT / 2 - 0.5) + 1;
      // the same gun with the player at landing 4: its next at its time, and one
      Object.assign(g, home, { lv: w.tower.lands[3].y }); C.at = 3; put(3); const due = (Math.floor(w.blockT / 2 - 0.5) + 1.5) * 2; let t = null, made = 0, old = new Set(G.projs);
      const s = heard(() => run(due - w.blockT + 1, () => { for (const q of G.projs) if (!old.has(q)) { old.add(q); made++; t = t ?? w.blockT; } }, hz)); for (const q of G.projs) if (!old.has(q)) made++;
      out[hz].push(made, t, due, s); c["near " + hz] = made === 1 && t >= due - 1e-6 && t <= due + 2 / hz; }
    // a rope of it, brought beside the player too, is drawn as they are at landing 3 (the section before its own) and not from landing 1 or the foot. Counted with the rope and without
    tower(6, {}, gun4); const r0 = w.ropes[0], ropes = w.ropes; c.ropeSec = ropes.length === 1 && r0.sec === 3; const ropeDraws = (i) => { C.at = i; put(i); C.at = i; Object.assign(r0, { x: p.x + 3 * Math.sin(p.yaw), y: p.y + 6, z: p.z + 3 * Math.cos(p.yaw) }); cam.pitch = 0.2; for (let k = 0; k < 60; k++) DF.camUpdate(1 / 60); return [ropes, []].map((l) => { w.ropes = l; DF.render(); return DF.R.stats.draws; }).reduce((a, b) => a - b); };
    const rd = [0, 1, 2, 3].map(ropeDraws); out.ropes = rd; c.ropes = rd[0] === 0 && rd[1] === 0 && rd[2] > 0 && rd[3] > 0;
    tower(6); const q = (sec) => ({ sec }); c.rule = [0, 1, 2, 3, 4, 5].map((i) => { C.at = i; return [0, 1, 2, 3, 4, 5].filter((s) => DF.towerNear(q(s))).join(""); }).join() === "01,012,123,234,345,45" && DF.towerNear({});
    // what is drawn is of those alone
    const drawn = (i) => { C.at = i; put(0); C.at = i; cam.pitch = 0.2; for (let k = 0; k < 60; k++) DF.camUpdate(1 / 60); DF.render(); return DF.R.stats.draws; }; const a = drawn(0), b = drawn(5); out.draws = [a, b]; c.drawn = a > b;
    DF.enterCourse(); cur(); c.none = DF.towerNear(q(9)) && DF.noKit() === false;
    return all(B(c), out);`),
  step("signs", `
    // the name of each section, seen from its landing and not from 36 m over or under it; the same in a world of any kind
    const c = {}, out = {}; fresh(); const T = tower(9); const names = () => DF.HUD.labelsOn().map((l) => l.text), sign = (i) => w.labels.find((l) => l.text === T.secs[i].name);
    for (const i of [0, 4, 8]) { tower(9, { at: i }); for (let k = 0; k < 120; k++) DF.camUpdate(1 / 60); c["on " + i] = names().includes(T.secs[i].name); const l = sign(i); // the camera stays, so that only the height can hide it
      for (const o of [-4, 4]) if (w.tower.lands[i + o]) { put(i + o); Object.assign(p, { x: l.x - 2, z: l.z }); c[i + " from " + (i + o)] = !names().includes(l.text); } }
    const l = { x: 0, y: 3, z: 3, text: "SIGN", range: 14, rank: null }; for (const [y, on] of [[0, true], [8, true], [13, false], [36, false]]) { world([[0, y, 0, 4, 1, 4]].filter(() => y), { labels: [l], ceil: 60 }); at(0, 0, -2); cam.py = cam.lv = 0; for (let k = 0; k < 120; k++) DF.camUpdate(1 / 60); at(0, y, 0); c["plain " + y] = names().includes("SIGN") === on; }
    fresh(); return all(B(c), out);`),
  step("the lava's sounds", `
    const c = {}, out = {}; fresh();
    // none from the foot, where the lava waits further off than it is heard, at any rate of steps
    for (const hz of HZ) { tower(2); c["far " + hz] = heard(() => run(2, null, hz)).lava === undefined; }
    // the rumble on its own: the lava held at a distance by a landing as high over it
    const held = (d) => { const ks = [], was = DF.SFX.lava; DF.SFX.lava = (k) => ks.push(k); for (let i = 0; i < 120; i++) { w.blockT += 1 / 60; C.lava.y = p.y - d; DF.lavaHeard(p, 1 / 60); } DF.SFX.lava = was; return ks; };
    const ks = [7, 6, 5, 3, 1, 0.1].map(held); out.ks = ks.map((k) => [k.length, k[0]]);
    c.quiet = ks[0].length === 0 && ks[1].length === 0; c.louder = ks.slice(2).every((k, i, a) => k.length >= 7 && k.length <= 9 && k[0] > 0 && k[0] <= 1 && (i === 0 || k[0] > a[i - 1][0]));
    // once as it catches them, and not for a squeeze or a fall
    tower(2); const n = heard(() => { C.live = true; C.lava.y = p.y; C.lava.on = true; step(); }); out.burn = n; c.burn = n.burn === 1 && C.secs[0].backs === 1;
    fresh(); return all(B(c), out);`),
  step("a pause", `
    // 60 frames of the page paused, the lava at their feet and the timer on: no sound, no time
    const c = {}, out = {}; fresh(); tower(3); C.live = true; C.at = 1; put(1); C.lava.on = true; C.lava.y = p.y - 2; const ctl = heard(() => run(1)); out.ctl = ctl; c.control = ctl.lava >= 3; put(1); C.lava.y = p.y - 2;
    DF.show("pause"); const was = [C.t, C.lava.y, w.blockT, G.t], s = tally(); G.manual = false; for (let i = 0; i < 60; i++) await draw(); G.manual = true; s.end(); out.n = s.n;
    c.quiet = Object.keys(s.n).length === 0; c.still = [C.t, C.lava.y, w.blockT, G.t].join() === was.join(); DF.show("play"); fresh(); return all(B(c), out);`),
  step("still", `
    // under reduced motion the lava has no bubble: the sheet is drawn and nothing among the effects
    const c = {}, out = {}; fresh(); tower(1); const n = {}; for (const k of ["sprite", "ring", "blob"]) { const was = DF.R[k]; n[k] = 0; DF.R[k] = (...a) => { n[k]++; return was(...a); }; n["_" + k] = was; }
    const go = (on) => { DF.setRM(on); for (const k of ["sprite", "ring", "blob"]) n[k] = 0; let s = 0; const mesh = DF.R.drawMesh; DF.R.drawMesh = (...a) => { s++; return mesh(...a); }; G.t += 1; C.lava.y = p.y - 2; DF.drawTowerLava(); DF.R.drawMesh = mesh; return [s, n.sprite + n.ring + n.blob]; };
    cam.pitch = 0.6; for (let i = 0; i < 200; i++) DF.camUpdate(1 / 60); DF.render(); const was = G.rm; out.on = go(true); out.off = go(false); DF.setRM(was); for (const k of ["sprite", "ring", "blob"]) DF.R[k] = n["_" + k];
    c.sheet = out.on[0] === 1 && out.off[0] === 1; c.none = out.on[1] === 0; c.some = out.off[1] > 10; fresh(); return all(B(c), out);`),
  step("no room taken", `
    // every line inside the screen, over no other and under no button, at the longest texts there are
    const c = {}, out = {}; fresh(); best([4000, 2000]); const T = tower(2); C.at = 1; C.t = 5999.9; C.split = 1234.5; C.lava.y = p.y - 99; hud(); if (DF.TOUCH.on) DF.TOUCH.update(0); await draw(); await draw(); hud();
    const reads = (n) => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, hits = (a, b) => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5;
    const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return box(r); }, lines = LINES.map((k) => text($(k)));
    out["lines" + n] = lines.map((q) => q.map(Math.round).join()); out["size" + n] = [innerWidth, innerHeight];
    c["inside" + n] = lines.every((q) => q[0] >= 0 && q[1] >= 0 && q[2] <= innerWidth && q[3] <= innerHeight && q[2] > q[0]); c["apart" + n] = lines.every((q, i) => lines.every((r, j) => i === j || !hits(q, r)));
    const others = [...document.querySelectorAll(".btn, svg .pause, #map, #hpF, #foF, #heals, #knives, #blinkR, #hint")].filter(seen); const under = (out["under" + n] = others.filter((e) => lines.some((q) => hits(q, box(e)))).map((e) => e.id || e.dataset.act)); c["clear" + n] = under.length === 0; };
    reads("");
    // the smallest a phone's page gets, where the row is beside the vitals and short: a climb's usual texts
    if (DF.TOUCH.on && innerWidth < 900) { if (document.fullscreenElement) { await document.exitFullscreen(); await draw(); await draw(); } const W = innerWidth, H = innerHeight; DF.TOUCH.fakeInsets = { l: 24, r: 24, t: 0, b: 0 }; await __viewport(498, 280); DF.show("play"); for (let i = 0; i < 4; i++) await draw(); C.t = 1511.4; C.lava.y = p.y - 12; hud(); DF.TOUCH.update(0); await draw(); hud(); reads(" small"); c.side = $("climb").classList.contains("side"); DF.TOUCH.fakeInsets = null; await __viewport(W, H); for (let i = 0; i < 4; i++) await draw(); }
    fresh(); return all(B(c), out);`),
  step("the sign and the lines", `
    // on each landing, as the camera stands when it is begun at, the sign of the section that begins there (its letters as the page paints them) is clear of every line of the climb and its plate, with all five lines there
    const c = {}, out = {}; fresh(); const g = document.createElement("canvas").getContext("2d"), best_ = DF.TOWER_SECTIONS.map((q) => q.id); DF.climbEnd({ began: 1e12, lay: DF.TOWER.lay, at: best_.length, t: 773.2, secs: best_.map((id) => ({ id, t: 773.2 / best_.length, backs: 0 })), cls: ["tanker"], live: false, done: true, practice: false });
    for (const i of best_.keys()) { still(); DF.enterTower({ at: i }); DF.show("play"); cur(); C = G.climb; C.t = 751.4; C.split = 3.2; for (let k = 0; k < 240; k++) DF.camUpdate(1 / 60); hud(); if (DF.TOUCH.on) DF.TOUCH.update(0); await draw(); hud(); DF.render();
      const text = w.tower.secs[i].name, l = DF.HUD.labelsOn().find((q) => q.text === text); if (!l) { out[i] = "no sign"; c["sign " + i] = false; continue; } g.font = "600 13px " + getComputedStyle(document.body).fontFamily; const [x, y] = DF.R.toScreen(l.x, l.y, l.z), W = g.measureText(text.toUpperCase()).width + text.length * 13 * 0.14, S_ = [x - W / 2, y - 16, x + W / 2, y];
      const unseen = LINES.filter((k) => !seen($(k))); c["all five " + i] = LINES.length === 5 && unseen.length === 0; if (unseen.length) out["unseen " + i] = unseen;
      const over = LINES.filter((k) => { const r = $(k).getBoundingClientRect(); return S_[0] < r.right && S_[2] > r.left && S_[1] < r.bottom && S_[3] > r.top; }); out[i] = [S_.map(Math.round).join(), Math.round($("climbSec").getBoundingClientRect().right), over.join()]; c["clear " + i] = over.length === 0; }
    fresh(); return all(B(c), out);`),
  step("a fallen player", `
    const c = {}; fresh(); tower(2); DF.show("dead"); c.tower = seen($("deadTower")) && $("deadTower").textContent.includes("last landing you reached") && !seen($("deadSub")); DF.show("play");
    DF.enterCourse(); cur(); DF.show("dead"); c.other = !seen($("deadTower")) && seen($("deadSub")); DF.show("play"); return all(B(c));`),
  step("the dev row", `
    const c = {}, out = {}, N = DF.TOWER_SECTIONS.length, bs = [...document.querySelectorAll("[data-dev-tower]")]; out.names = bs.map((b) => b.textContent); if (!bs.length) return { pass: false, why: "no row" };
    c.row = bs[0].textContent === "Lava Tower" && DF.TOWER_SECTIONS.every((s, i) => bs[i + 1] && bs[i + 1].textContent === s.name) && bs.length === N + 1; c.after = [...document.querySelectorAll('[data-dev-world="yard"]')].pop().parentNode.nextElementSibling === bs[0].parentNode;
    for (const [i, b] of bs.entries()) { fresh(); b.click(); cur(); C = G.climb; const at_ = Math.max(0, i - 1), q = w.tower && w.tower.lands[at_].pad; c["b" + i] = C && C.practice === true && C.at === at_ && near(p.x, q.x) && near(p.z, q.z) && p.y === q.y && G.state === "play"; }
    fresh(); return all(B(c), out);`),
  look("foot", `fresh(); tower(6); run(1);`, 0.3),
  look("lava-near", `fresh(); best([60, 60, 60, 60, 60, 60]); tower(6); C.live = true; C.at = 1; C.secs[0].t = 64; put(1); run(2); C.split = 3.2; C.lava.y = p.y - 3.2;`, 0.35),
  look("lava-far", `fresh(); best([60, 60, 60, 60, 60, 60]); tower(6); C.live = true; C.at = 2; C.secs[0].t = 52; C.secs[1].t = 56.4; put(2); run(2); C.split = -8.3; C.lava.y = p.y - 16;`, 0.45),
  look("down", `fresh(); tower(6); C.live = true; C.at = 2; put(2); run(1); at(p.x - 2.7, p.y, p.z, -Math.PI / 2); C.lava.y = p.y - 10;`, 1.1),
];
