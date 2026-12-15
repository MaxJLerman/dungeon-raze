// Hazards (docs/notes/height.md, "Obstacle pieces"): the list in every world's shape;
// blades: hit and missed at any rate, once in a while, in every state the player
// may be in, rollers in threes, starting over, a pause, and how they are drawn; guns
// and their shots; and wind: how far it pushes at any rate, and what it must not touch.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t72.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t72-blades.png (a blade and a roller beside a plain
// block: both must look dangerous, and the block not), t72-cannon.png (a cannon about to
// fire, its ball in the air, and an arrow's gun) and t72-gust.png (a gust's warning).
import { jstep } from "./lib/jump.mjs";

// go(hazards, list, opts) enters a world with those hazards, its blocks one far off
// unless given, the keys let go and the class opts.cls (the Tanker). roll(x, z, v, len,
// more) is a blade half in the floor, its axle along x, that streams along z from z at
// v. tick(hz) one step. gun(shot, more) fires along z from 6 m behind 0, 0, at 0.5 s and
// every 2 s from then. gust(more) is wind to +x in a box round 0, 0, its first gust at
// 1.25 s and one every 5 s. blown(s) is how many seconds of full wind a gust has been
// by s seconds from its start, written out again from the table. flying(y) puts the
// player in the air there.
const K = `
  const HZ = [20, 30, 60, 120], J = DF.JUMP;
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "jump", "guard"]) up(a); };
  const far = [[0, 1, 36, 1, 1, 1]];
  const go = (hazards, list = far, opts = {}) => { still(); world(list, { hazards, ...opts }); DF.setClass(opts.cls || "tanker"); p = G.player; return w.hazards; };
  const roll = (x, z, v = 5, len = -24, more = {}) => ({ kind: "blade", x, y: 0, z, r: 0.7, wide: 0.3, axle: "x", mv: { kind: "stream", ax: "z", len, v }, ...more });
  const tick = (hz = 60) => run(1 / hz, null, hz);
  const knock = () => Math.hypot(p.kx, p.kz);
  const gun = (shot, more = {}) => ({ kind: "gun", shot, x: 0, y: 1, z: -6, yaw: 0, every: 2, ph: 0.25, lv: 0, ...more });
  const gust = (more = {}) => ({ kind: "wind", x0: -15, x1: 15, y0: -5, y1: 40, z0: -30, z1: 30, dx: 1, dz: 0, ph: 0.25, ...more });
  const blown = (s) => { const { blow: b, ramp: r } = DF.WIND; if (s <= 0) return 0; if (s >= b) return b - r; if (s < r) return (s * s) / (2 * r); if (s <= b - r) return s - r / 2; return b - r - (b - s) ** 2 / (2 * r); };
  const flying = (x, y, z) => { at(x, y, z); p.air = true; p.state = "air"; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("shapes", `
    const c = {}, none = (v) => Array.isArray(v.hazards) && v.hazards.length === 0;
    c.cave = none(DF.genWorld(1)); c.big = none(DF.genWorld(1, true)); c.sewer = none(DF.genSewer(2)); c.grove = none(DF.genGrove(1)); c.hall = none(DF.genHub());
    c.blocks = none(DF.blockWorld({})); c.course = none(DF.genCourse());
    // what a world is given is copied, and what it leaves out is filled in
    const given = roll(1, 10), [h] = DF.blockWorld({ list: far, hazards: [given] }).hazards;
    c.filled = h.mv.deep === 1.4 && h.mv.sink === DF.STREAM.sink && h.mv.ph === 0 && h.mv.v1 === 5 && h.kb === DF.BLADE.kb && h.dmg === 0 && given.mv.deep === undefined && given.at === undefined;
    c.at = h.at.x === 1 && near(h.at.y, -1.4, 1e-9) && h.at.z === 10;
    const [q] = DF.blockWorld({ list: far, hazards: [{ ...roll(1, 10), mv: undefined, kb: 4, dmg: 3 }] }).hazards; c.own = q.mv === null && q.kb === 4 && q.dmg === 3 && q.at.y === 0;
    // every kind has what steps it
    c.kinds = Object.values(DF.HAZARDS).every((k) => typeof k.reset === "function" && typeof k.step === "function");
    return all(c);`),
  step("blade moves", `
    // a stream and a sway along both axes, each where mvAt says at any rate
    const c = {}, out = {};
    for (const hz of HZ) { const hs = go([roll(5, 10), { ...roll(-5, 0), axle: "z", mv: { ax: "x", amp: 2, per: 3 } }, { ...roll(9, 3), mv: null }]); at(0, 0, -20); run(2.3, null, hz);
      const m = DF.mvAt(hs[0].mv, w.blockT), s = 2 * Math.sin((Math.PI * 2 * w.blockT) / 3);
      c["stream " + hz] = near(hs[0].at.z, 10 + m.d, 1e-9) && near(hs[0].at.z, -1.5, 0.01) && near(hs[0].at.y, m.dy, 1e-9) && hs[0].at.x === 5;
      c["sway " + hz] = near(hs[1].at.x, -5 + s, 1e-9) && hs[1].at.y === 0 && hs[1].at.z === 0; c["still " + hz] = hs[2].at.x === 9 && hs[2].at.z === 3; }
    return all(c, out);`),
  step("blade hits", `
    const c = {}, out = {};
    for (const hz of HZ) for (const way of [-1, 1]) for (const x of [0, 0.5]) {
      const [h] = go([roll(0, -10 * way, 5, 24 * way)]); at(x, 0, 0, 0.4); const hp = p.hp, k = way + " " + x + " " + hz; let hit = null;
      run(4, () => { if (p.state === "hit") { hit = { z: h.at.z, kx: p.kx, kz: p.kz, t: w.blockT }; return false; } }, hz); out[k] = hit;
      // met as its edge reaches the body, within a step
      c["hit " + k] = !!hit && p.hp === hp && hp === p.maxHp && near(hit.z * way, -(0.7 + p.r), 5 / hz + 1e-6) && Math.abs(hit.z) <= 0.7 + p.r + 1e-9;
      c["along " + k] = !!hit && hit.kz * way > 5 && Math.abs(hit.kx) < 1e-6;
      run(0.5, null, hz); c["moved " + k] = p.z * way > 0.5 && near(p.x, x, 1e-6); }
    return all(c, out);`),
  step("blade met at speed", `
    // a thin one and a sprint at it, so fast that the two close by more in a step than both are wide: asked only where a step ends
    // they would pass each other, at any of 40 starts spread over one step's closing
    const c = {}, out = {}, R = 0.12;
    for (const hz of HZ) { let n = 0, miss = 0; const v = 1.5 * hz, step = (v + DF.CLASSES.riftwalker.run) / hz;
      for (let i = 0; i < 40; i++) { const [h] = go([roll(0, 10 + (i * step) / 40, v, -24, { r: R, y: 0.5, mv: { kind: "stream", ax: "z", len: -24, v, sink: 0.01 } })], far, { cls: "riftwalker" }); at(0, 0, 0); down("fwd"); down("sprint"); let hit = false;
        run(2, () => { if (p.state === "hit") hit = true; return !hit && p.z < h.at.z + 4; }, hz); n++; if (!hit) miss++; }
      out[hz] = { n, miss, step, wide: 2 * (p.r + R) }; c[hz] = miss === 0; c["past in a step " + hz] = step > 2 * (p.r + R); }
    still(); DF.setClass("tanker");
    // put on its far side it has not been met on the way there
    const [h] = go([{ ...roll(0, 0), mv: null }]); at(0, 0, -3); tick(); at(0, 0, 3); tick(); tick(); c.put = p.state === "free" && h.cd === 0;
    return all(c, out);`),
  step("through a rift", `
    // a still blade half way between two ends 12 m apart: a dodge, a sprint or a walk in at one and out at the other has not met it
    const c = {}, out = {};
    for (const hz of HZ) for (const how of ["dodge", "sprint", "walk"]) { const [h] = go([{ ...roll(0, 7), mv: null, wide: 4 }], far, { cls: "riftwalker" }); at(0, 0, 0); G.run.dodge = 0; G.slowT = 0;
      const ends = [DF.openRift(0, 1, 0, 0), DF.openRift(0, 13, 0, 0)].every((e) => typeof e === "object"); let least = Infinity, over = false;
      down("fwd"); if (how === "sprint") down("sprint"); if (how === "dodge") tap("dodge");
      run(1, () => { least = Math.min(least, Math.abs(p.z - 7)); over = p.z > 10; return !over; }, hz); still(); const k = how + " " + hz;
      out[k] = { z: +p.z.toFixed(2), least: +least.toFixed(2), dodge: G.run.dodge, slow: G.slowT, cd: h.cd, st: p.state }; c[k] = ends && over && least > 2 && G.run.dodge === 0 && G.slowT === 0 && h.cd === 0 && p.state !== "hit"; }
    DF.setClass("tanker"); return all(c, out);`),
  step("blade misses", `
    const c = {}, out = {};
    for (const hz of HZ) {
      // a jump as it comes
      const [h] = go([roll(0, 10)]); at(0, 0, 0); let hit = 0, over = 0;
      while (h.at.z > 2) tick(hz); tap("jump"); run(1.2, () => { if (p.state === "hit") hit++; if (Math.abs(h.at.z) < 0.2 && p.y > 0.7) over++; }, hz);
      out["jump " + hz] = [hit, over]; c["jump " + hz] = hit === 0 && over > 0 && h.at.z < -2 && !p.air && knock() === 0;
      // beside its span, and as near inside it
      for (const [off, want] of [[0.05, false], [-0.05, true]]) { const [b] = go([roll(0, 10)]); at(0.15 + p.r + off, 0, 0); let met = false; run(3, () => { met = met || p.state === "hit"; }, hz); c["beside " + off + " " + hz] = met === want && b.at.z < -2; }
      // under one hung over the head, and on a floor over one
      go([roll(0, 10, 5, -24, { y: 2.6 })]); at(0, 0, 0); let low = 0; run(3, () => { if (p.state !== "free") low++; }, hz); c["under " + hz] = low === 0;
      go([roll(0, 10)], [[0, 1, 0, 4, 0.2, 4]]); at(0, 1, 0); low = 0; run(3, () => { if (p.state !== "free") low++; }, hz); c["over " + hz] = low === 0 && p.y === 1; }
    return all(c, out);`),
  step("once", `
    // a still blade the player is kept in: no more than once in 0.8 s, and no less often than that by more than a step
    const c = {}, out = {};
    for (const hz of HZ) { const [h] = go([{ ...roll(0, 0), mv: null }]), hits = []; at(0.2, 0, 0.3); const hp = p.hp, real = DF.SFX.hurt; DF.SFX.hurt = () => { hits.push(w.blockT); };
      try { run(4, () => { p.x = 0.2; p.z = 0.3; }, hz); } finally { DF.SFX.hurt = real; }
      const gaps = hits.slice(1).map((t, i) => t - hits[i]); out[hz] = gaps.map((g) => +g.toFixed(3)); c[hz] = gaps.length >= 3 && gaps.every((g) => g >= 0.8 - 1e-6 && g <= 0.8 + 2 / hz + 1e-6) && p.hp === hp;
      // and off it, to the side they are on
      go([{ ...roll(0, 0), mv: null }]); at(0, 0, 0.9); tick(hz); tick(hz); c["side " + hz] = p.kz > 5 && near(p.kx, 0, 1e-9); go([{ ...roll(0, 0), mv: null }]); at(0, 0, -0.9); tick(hz); tick(hz); c["other side " + hz] = p.kz < -5; }
    // two blades are two
    const two = go([{ ...roll(0, 0), mv: null }, { ...roll(0, 0.2), mv: null }]); at(0, 0, 0.3); tick(); c.two = two.every((h) => h.cd > 0);
    return all(c, out);`),
  step("every state", `
    const c = {}, out = {}, gone = () => !p.hang && !p.wall && !p.rope;
    const flung = (k, hz) => { let st = null, n = 0; run(1.5, () => { if (!st && p.state === "hit") st = { air: p.air, gone: gone(), hp: p.hp === p.maxHp }; if (st && p.state === "air") n++; }, hz); out[k + " " + hz] = { st, n, end: p.state }; c[k + " " + hz] = !!st && st.air && st.gone && st.hp && n > 0; };
    for (const hz of HZ) {
      // hanging 6 m up, along a wall and on a rope, a blade at their height coming by
      let [h] = go([roll(0, 8, 5, -24, { y: 5, axle: "z", wide: 1, x: -8, z: -1, mv: { kind: "stream", ax: "x", len: 24, v: 8 } })], [[0, 6, 2, 6, 1, 4]]);
      at(0, 4.7, -p.r - 0.02); p.air = true; p.state = "air"; down("fwd"); for (let i = 0; i < hz / 2 && p.state !== "hang"; i++) tick(hz); still(); const hung = p.state === "hang"; flung("hang", hz); c["hang " + hz] = c["hang " + hz] && hung;
      go([roll(0.5, 18, 5, -24, { y: 4, wide: 2 })], [[2, 9, 10, 2, 9, 20, null, { run: "x0" }]]); at(1 - p.r - 0.02, 4, 2, Math.PI / 4); p.air = true; p.state = "air"; p.vz = p.cls.run; p.vx = 1; p.topV = p.cls.run; w.hazards[0].mv.v1 = w.hazards[0].mv.v = 12; down("fwd"); tick(hz); tick(hz); const ran = p.state === "wall"; flung("wall", hz); still(); c["wall " + hz] = c["wall " + hz] && ran;
      go([roll(0, 6, 8, -24, { y: 5 })], far, { ropes: [{ x: 0, y: 12, z: 0, len: 6 }] }); at(0, 4.5, 0); p.air = true; p.state = "air"; tick(hz); const held = p.state === "rope"; flung("rope", hz); c["rope " + hz] = c["rope " + hz] && held;
      // a dodge through it, whenever it is begun: met while the dodge is safe, it is a perfect dodge and goes by, and met after
      // it is a hit. At least a tenth of a second of moments is safe.
      let perfect = 0, both = 0, neither = 0;
      for (let d = 1.15; d < 2.6; d += 0.1) { [h] = go([roll(0, 10)]); at(0, 0, 0); while (h.at.z > d) tick(hz); G.run.dodge = 0; down("fwd"); tap("dodge"); let hit = 0; run(0.6, () => { if (p.state === "hit") hit++; }, hz); still();
        if (G.run.dodge && hit) both++; else if (G.run.dodge && p.z > h.at.z + 0.7) perfect++; else if (!hit) neither++; }
      out["dodge " + hz] = { perfect, both, neither }; c["dodge " + hz] = both === 0 && neither === 0 && perfect >= 6;
      // a guard turned to it: a parry if it has just gone up, a block if not; turned away it is a hit
      for (const [k, yaw, wait, want] of [["parry", 0, 0.05, "parry"], ["block", 0, 1, "block"], ["from behind", Math.PI, 1, "hit"]]) {
        [h] = go([roll(0, 10)]); at(0, 0, 0, yaw); const t = (10 - 0.7 - p.r) / 5 - wait, par = () => G.run.parry; run(t, null, hz); down("guard"); const n = par(); let st = []; run(wait + 0.2, () => { if (!st.includes(p.state)) st.push(p.state); }, hz);
        const got = par() > n ? "parry" : p.posture > 0 || st.includes("hit") ? (st.includes("hit") ? "hit" : "block") : knock() > 0 ? "block" : "none"; still(); out[k + " " + hz] = [got, st, p.kz];
        c[k + " " + hz] = got === want && p.hp === p.maxHp && h.cd > 0 && (want === "parry" || p.z < 0); }
      // dead, and in god mode
      for (const k of ["dead", "god"]) { [h] = go([roll(0, 10)]); at(0, 0, 0); if (k === "dead") p.state = "dead"; else DF.DEV.god = true;
        try { run(1.4, () => { p.t = 0; }, hz); out[k + " " + hz] = [p.x, p.z, p.state]; run(1.1, () => { p.t = 0; }, hz); } finally { if (k === "god") DF.DEV.god = false; }
        c[k + " " + hz] = p.x === 0 && p.z === 0 && knock() === 0 && p.state === (k === "dead" ? "dead" : "free") && h.cd === 0 && h.at.z < -2; G.state = "play"; } }
    return all(c, out);`),
  step("enemies are let be", `
    const [h] = go([roll(0, 10)]); at(20, 0, 0); const e = DF.makeEnemy({ type: "husk", x: 0, z: 0, yaw: Math.PI, node: -1 }); G.enemies = [e]; let n = 0; const hp = e.hp; run(3, () => { if (e.state !== "idle") n++; });
    G.enemies = []; return all({ n: n === 0, hp: e.hp === hp, there: e.x === 0 && e.z === 0, by: h.at.z < -2 });`),
  step("roller", `
    // three rollers as wide as a corridor of 5 m, gap apart, at 4 m/s, and one sprint jump at them, taken at every 1/20 s over
    // the time they take to come one gap, up to the moment the first would hit: one of the three hits it whenever it is. 1 m apart, a jump does clear them
    const c = {}, out = {}, three = (gap, z = 12) => [0, 1, 2].map((i) => roll(0, z + i * gap, 4, -60, { wide: 5, mv: { kind: "stream", ax: "z", len: -60, v: 4, sink: 0.01 } }));
    const jumps = (cls, gap, hz = 60) => { let clear = 0, n = 0;
      const v = DF.CLASSES[cls].run + 4;
      for (let d = 1.2; d < 1.2 + (gap * v) / 4; d += v / 20) { const hs = go(three(gap), far, { cls }); at(0, 0, 0); p.state = "free"; let hit = false, off = 0; down("fwd"); down("sprint");
        // on until they have landed past the last, or been hit
        run(4, () => { if (!off && hs[0].at.z - p.z <= d) { tap("jump"); off = 1; } if (p.air) off = 2; if (p.state === "hit") hit = true; return !hit && !(off === 2 && !p.air && p.z > hs[2].at.z + 1.1); }, hz);
        n++; if (!hit) clear++; }
      still(); return { n, clear }; };
    for (const cls of ["assassin", "ranger", "tanker"]) { const r = (out[cls] = jumps(cls, 3)); c["jump " + cls] = r.clear === 0 && r.n >= 14; const one = jumps(cls, 1); out[cls + " closer"] = one; c["closer " + cls] = one.clear > 0; }
    // a wall beside them: its run passes over all three, still ahead as it caught
    for (const hz of [30, 60, 120]) { const hs = go(three(3, 7), [[3.5, 6, 10, 2, 6, 40, null, { run: "x0" }]]);
      at(0.4, 0, 0, Math.PI / 7); p.state = "free"; let hit = false, ran = null, jumped = false; down("fwd"); down("sprint");
      run(3, () => { if (!jumped && 2.5 - p.r - p.x <= 1.2) { tap("jump"); jumped = true; } if (p.state === "wall" && !ran) ran = { ahead: hs.filter((h) => h.at.z > p.z).length }; if (p.state === "hit") hit = true; return !hit && !(ran && !p.air); }, hz); still();
      out["wall " + hz] = { ran, hit, z: +p.z.toFixed(2), last: +hs[2].at.z.toFixed(2) }; c["wall run " + hz] = !!ran && ran.ahead === 3 && !hit && p.z > hs[2].at.z + 0.7; }
    DF.setClass("tanker"); return all(c, { out });`),
  step("heard", `
    // once each time it comes by, and never from far off
    const c = {}, real = DF.SFX.blade; let n = 0; DF.SFX.blade = () => { n++; };
    try { for (const hz of HZ) { n = 0; let [h] = go([roll(6, 10)]); at(1, 0, 0); run(9.6, null, hz); c["by " + hz] = n === 0; go([roll(2, 10)]); n = 0; at(0, 0, 0); run(4.7, null, hz); c["once " + hz] = n === 1; run(4.8, null, hz); c["again " + hz] = n === 2; } } finally { DF.SFX.blade = real; }
    return all(c, { n });`),
  step("starts over", `
    const c = {}, hs = go([roll(0, 10), { ...roll(3, 0), mv: null }]); at(0, 0, 0); run(1.9); at(3, 0, 0); run(0.1); c.moved = hs[0].at.z < 1 && hs[1].cd > 0 && p.state === "hit";
    at(0, 0, -20); DF.blocksReset(w); c.reset = w.blockT === 0 && hs[0].at.z === 10 && near(hs[0].at.y, -1.4, 1e-9) && hs[0].cd === 0 && hs[1].cd === 0;
    // and through the rules of the test world, as a fall does: the one that starts over in the step meets nobody on the way
    w.courses = []; w.midKill = -3; G.course = { at: null, rise: null, trap: null }; run(2); at(0, -4, 5); p.air = true; p.state = "air"; const me = p; tick(); p = G.player; c.new = p !== me; run(0.2); c.safe = p.state === "free" && p.x === 0 && p.z === 0 && hs[0].at.z > 8.9;
    // the stream's own start over sweeps nobody between its end and its start
    const [h] = go([roll(0, 10)]); at(0, 0, -20); run(4.75); at(0, 0, -2); let hit = 0, turned = 0; run(0.3, () => { if (h.at.turn) turned++; if (p.state === "hit") hit++; }); c.turn = turned > 0 && hit === 0;
    return all(c);`),
  step("pause", `
    const [h] = go([roll(0, 10)]); at(0, 0, 0); run(1.81); const snap = () => JSON.stringify([w.blockT, h, p.x, p.y, p.z, p.kz, p.state]), was = snap();
    G.manual = false; DF.show("pause"); await new Promise((r) => setTimeout(r, 1000)); const is = snap(); G.manual = true; DF.show("play"); run(0.1);
    return { pass: was === is && snap() !== was, was };`),
  step("drawn", `
    // each blade is turned about its own middle, and every other mesh drawn after it is only moved
    const c = {}, gl = DF.R.gl, dm = DF.R.drawMesh, um = gl.uniformMatrix4fv, log = []; let spin, seen = null;
    const hs = go([roll(2, 10), { ...roll(-2, 4), axle: "z", mv: null }], [[0, 1, 6, 1, 1, 1, { ax: "y", amp: 0.2, per: 3 }]]); at(0, 0, -2, 0); run(1.2); for (let i = 0; i < 120; i++) DF.camUpdate(1 / 60);
    gl.uniformMatrix4fv = function (u, t, m) { seen = Array.from(m); return um.apply(gl, arguments); };
    DF.R.drawMesh = (...a) => { dm(...a); log.push({ spin: a[4], at: a.slice(1, 4), m: seen }); }; try { DF.render(); DF.render(); } finally { DF.R.drawMesh = dm; delete gl.uniformMatrix4fv; }
    const flat = (m) => m.slice(0, 12).join() === "1,0,0,0,0,1,0,0,0,0,1,0", to = (q) => q.at.every((v, i) => near(v, q.m[12 + i], 1e-4));
    const turned = log.filter((q) => q.spin), plain = log.filter((q) => !q.spin); c.blades = turned.length === 4 && turned.every((q) => to(q) && !flat(q.m)); c.plain = plain.length >= 2 && plain.every((q) => to(q) && flat(q.m));
    c.middle = turned.some((q) => near(q.at[2], hs[0].at.z, 1e-9) && q.at[0] === 2); c.axes = turned.some((q) => q.m[0] === 1) && turned.some((q) => q.m[10] === 1);
    // a turn: each column of length 1 and square to the others
    c.square = turned.every(({ m }) => [0, 4, 8].every((a) => near(m[a] ** 2 + m[a + 1] ** 2 + m[a + 2] ** 2, 1, 1e-5)) && near(m[0] * m[4] + m[1] * m[5] + m[2] * m[6], 0, 1e-5) && near(m[4] * m[8] + m[5] * m[9] + m[6] * m[10], 0, 1e-5));
    return all(c, { n: log.length });`),
  // seen at a slant, from the left on the screen: a plain block, a blade and behind them a roller, all half in the floor but the block
  { ...step("look at the blades", `
    go([{ ...roll(-1.4, 2.6), mv: null }, { ...roll(0, 5.4), mv: null, wide: 5 }], [[1.2, 1, 2.6, 1.2, 1, 1.2]]); at(1.4, 0, -1, -0.45); cam.pitch = 0.4; run(0.5); for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render();
    return { pass: p.state === "free" && w.hazards.length === 2 };`, "t72-blades"), wait: 1500 },
  // ---- guns ----
  step("gun's clock", `
    const c = {}, out = {};
    // the clock at which each shot is first seen, over s seconds of steps of dt(i)
    const fired = (s, dt) => { const seen = new Set(), at = []; for (let i = 0; w.blockT < s - 1e-9; i++) { DF.update(dt(i)); for (const q of G.projs) if (!seen.has(q)) { seen.add(q); at.push(w.blockT); } } return at; };
    const within = (got, want, step) => got.length === want.length && got.every((t, i) => t >= want[i] - 1e-6 && t <= want[i] + step + 1e-6);
    for (const hz of HZ) { go([gun("arrow", { z: -30 })]); at(20, 0, 0); const got = (out[hz] = fired(10, () => 1 / hz)); c[hz] = within(got, [0.5, 2.5, 4.5, 6.5, 8.5], 1 / hz); }
    // steps of any length, and a gun so quick that a step passes more than one of its times: one for each
    go([gun("arrow", { z: -30, every: 0.7, ph: 0.3 })]); at(20, 0, 0); const odd = fired(60, (i) => 0.004 + 0.021 * Math.abs(Math.sin(i * 1.7))); c.odd = within(odd, Array.from({ length: 86 }, (_, n) => (n + 0.3) * 0.7).filter((t) => t <= w.blockT), 0.025);
    go([gun("arrow", { z: -30, every: 0.03, ph: 0 })]); at(20, 0, 0); c.quick = fired(1.005, () => 0.05).length === 35;
    // nothing for a time before the world began, nor at its very start
    for (const [ph, first] of [[0, 2], [0.9, 1.8], [1.25, 0.5], [-0.5, 1]]) { go([gun("arrow", { z: -30, ph })]); at(20, 0, 0); c["ph " + ph] = within(fired(2.1, () => 1 / 60).slice(0, 1), [first], 1 / 60); }
    // what is fired: one of the game's own shots, along the gun's yaw, as its table says
    for (const k of ["arrow", "ball"]) { const K = DF.GUN[k]; go([gun(k, { x: 3, y: 2, z: 4, yaw: Math.PI / 2, lv: 1, ph: 0.001 })]); at(-20, 0, 0); run(0.1); const [q] = G.projs; c[k] = q.kind === k && q.own === "e" && q.src === null && q.lv === 1 && q.dmg === 0 && q.kb === K.kb && q.hr === K.r && near(q.vx, K.v, 1e-9) && near(q.vz, 0, 1e-9) && q.y === 2 && near(q.z, 4, 1e-9) && q.x > 3; }
    return all(c, { out });`),
  step("gun's flash", `
    const c = {}, f = DF.gunWarn, [a, b] = go([gun("arrow"), gun("ball")]); at(20, 0, 0);
    // 0 until warn seconds before each shot, up evenly to 1 as it is fired, and dark again at once
    c.arrow = f(a, 0.05) === 0 && near(f(a, 0.3), 0.5, 1e-6) && f(a, 0.4999) > 0.99 && f(a, 0.5001) === 0 && f(a, 2) === 0 && near(f(a, 2.3), 0.5, 1e-6);
    c.ball = f(b, 1.6) === 0 && near(f(b, 2.1), 0.5, 1e-6) && f(b, 2.4999) > 0.99 && f(b, 2.5001) === 0;
    return all(c);`),
  step("shots", `
    const c = {}, out = {};
    for (const hz of HZ) { const far = {};
      for (const k of ["arrow", "ball"]) { go([gun(k)]); at(0, 0, 0); const hp = p.hp; let hit = null; run(2.2, () => { if (p.state === "hit" && !hit) hit = { kx: p.kx, kz: p.kz, t: w.blockT, left: G.projs.length }; }, hz); far[k] = p.z;
        // met as it comes within its reach of them, within a step either way, and gone with the hit
        const want = 0.5 + (6 - DF.GUN[k].r) / DF.GUN[k].v; out[k + " " + hz] = { ...hit, z: p.z, want };
        c[k + " " + hz] = !!hit && hit.kz > 4 && Math.abs(hit.kx) < 1e-6 && p.hp === hp && hit.left === 0 && hit.t > want - 1 / hz - 1e-6 && hit.t < want + 2 / hz + 1e-6 && near(p.x, 0, 1e-6) && p.z > 0.3; }
      c["further " + hz] = far.ball > far.arrow * 1.5;
      for (const k of ["arrow", "ball"]) { const r = DF.GUN[k].r;
        // a hair inside its reach and outside it, whenever in a step it goes by: so it is asked along its way
        let on = 0, off = 0; for (let i = 0; i < 12; i++) for (const s of [-0.03, 0.03]) { go([gun(k, { ph: 0.25 + (i / 12) * (1 / hz / 2) })]); at(r + s, 0, 0); let met = false; run(1.6, () => { met = met || p.state === "hit"; }, hz); if (met) s < 0 ? on++ : off++; }
        out["edge " + k + " " + hz] = [on, off]; c["edge " + k + " " + hz] = on === 12 && off === 0;
        // a block in the way, and the muzzle flush with the face of one
        go([gun(k)], [[0, 3, -3, 3, 3, 0.4]]); at(0, 0, 0); let met = false; run(1.9, () => { met = met || p.state !== "free"; }, hz); c["block " + k + " " + hz] = !met && G.projs.length === 0;
        go([gun(k)], [[0, 3, -7, 3, 3, 2]]); at(0, 0, 0); run(1.9, () => { met = met || p.state === "hit"; }, hz); c["flush " + k + " " + hz] = met; }
      // an arrow 1 m up goes under the feet at the top of a jump taken 0.35 s before it comes
      go([gun("arrow")]); at(0, 0, 0); let low = false, under = 0; const jumpAt = 0.5 + 6 / 18 - 0.35; run(jumpAt, null, hz); tap("jump"); run(0.8, () => { if (p.state === "hit") low = true; for (const q of G.projs) if (Math.abs(q.z) < 0.9 && p.y > 1) under++; }, hz); c["jump " + hz] = !low && under > 0 && !p.air; }
    return all(c, { out });`),
  step("shots and walls", `
    // ten moments of firing spread over a step of 1/20 s and more, each in a world of its own: how many hit the player at (0, y, 0)
    const c = {}, out = {}, back = -(p.r + 0.005);
    const hits = (g, list, hz, y = 0) => { let n = 0; for (let i = 0; i < 10; i++) { go([{ ...g, ph: 0.25 + i * 0.0037 }], list.length ? list : far); at(0, y, 0); let hit = false; run(1.7, () => { hit = hit || p.state === "hit"; return !hit; }, hz); if (hit) n++; } return n; };
    const want = (name, n, k) => { out[name] = n; c[name] = n === k; };
    for (const hz of HZ) for (const k of ["ball", "arrow"]) { const id = " " + k + " " + hz;
      // the player's back 5 mm off a wall the shot flies straight at
      for (const t of [0.2, 0.4]) want("behind " + t + id, hits(gun(k), [[0, 3, back - t / 2, 4, 3, t]], hz), 0);
      want("no wall" + id, hits(gun(k), [], hz), 10);
      // over a wall lower than it flies, and by the open end of one: nothing is between
      want("over a low one" + id, hits(gun(k), [[0, 0.8, back - 0.1, 4, 0.8, 0.2]], hz), 10);
      want("past its end" + id, hits(gun(k, { x: 0.3 }), [[-2.5, 3, back - 0.1, 4, 3, 0.2]], hz), 10);
      // standing on a block the shot skims, at its very top and a little over it
      for (const y of [1, 1.05]) for (const lv of [0, 1]) want("on top " + y + " " + lv + id, hits(gun(k, { y, lv }), [[0, 1, 0, 3, 1, 20]], hz, 1), 10); }
    // a ball that flies along a thin wall at the player's side: none while the wall lasts, and met where it ends by them
    for (const hz of HZ) { const g = gun("ball", { x: -0.8 }); want("along " + hz, hits(g, [[-0.6, 3, 0, 0.2, 3, 12]], hz), 0); want("out from behind " + hz, hits(g, [[-0.6, 3, -3.2, 0.2, 3, 6]], hz), 10); want("along nothing " + hz, hits(g, [], hz), 10); }
    return all(c, { out });`),
  step("shots parried", `
    // a husk between the gun and the player: the gun's shot goes by it and hurts nothing, and once parried it is the player's, flies back and hits it
    const c = {}, out = {};
    for (const hz of HZ) for (const k of ["arrow", "ball"]) { go([gun(k)]); at(0, 0, 0, Math.PI); const e = DF.makeEnemy({ type: "husk", x: 0, z: -3, yaw: Math.PI, node: -1 }); G.enemies = [e]; const hp = e.hp, keep = () => { e.x = 0; e.z = -3; e.state = "idle"; e.t = 0; };
      const comes = 0.5 + (6 - DF.GUN[k].r) / DF.GUN[k].v; run(comes - 0.08, keep, hz); const by = e.hp === hp && G.projs.length === 1 && G.projs[0].z > -3; down("guard"); const n = G.run.parry; let back = null;
      run(0.6, () => { if (e.hp === hp) keep(); const q = G.projs[0]; if (q && q.own === "p" && !back) back = { vx: q.vx, vz: q.vz, kind: q.kind }; }, hz); still(); out[k + " " + hz] = { by, back, hp: [hp, e.hp], st: p.state, posture: p.posture };
      c[k + " " + hz] = by && G.run.parry === n + 1 && !!back && back.vz < -20 && Math.abs(back.vx) < 1e-6 && e.hp < hp && p.hp === p.maxHp; G.enemies = []; }
    return all(c, { out });`),
  step("shots in every state", `
    const c = {}, out = {};
    for (const hz of HZ) {
      // hanging 6 m up, an arrow along the wall throws them off it
      go([gun("arrow", { x: -8, y: 5, z: -0.5, yaw: Math.PI / 2, ph: 0.6, lv: 4 })], [[0, 6, 2, 6, 1, 4]]); flying(0, 4.7, -p.r - 0.02); down("fwd"); for (let i = 0; i < hz / 2 && p.state !== "hang"; i++) tick(hz); still(); const hung = p.state === "hang"; let off = null; run(2, () => { if (!off && p.state === "hit") off = { air: p.air, hang: !!p.hang }; }, hz);
      c["hang " + hz] = hung && !!off && off.air && !off.hang && p.hp === p.maxHp;
      // a block, and a guard turned away
      for (const [k, yaw] of [["block", Math.PI], ["from behind", 0]]) { go([gun("ball")]); at(0, 0, 0, yaw); down("guard"); let hit = false; run(1.5, () => { hit = hit || p.state === "hit"; }, hz); still(); c[k + " " + hz] = hit === (k !== "block") && p.z > 0.1 && p.hp === p.maxHp && (k !== "block" || p.posture >= 0); }
      // a dodge across it, whenever it is begun: perfect, or a hit, or clear of it, and never perfect and then hit by the same one
      for (const k of ["arrow", "ball"]) { let perfect = 0, both = 0; const comes = 0.5 + (6 - DF.GUN[k].r) / DF.GUN[k].v;
        for (let d = 0.02; d < 0.3; d += 0.02) { go([gun(k)]); at(0, 0, 0, Math.PI); run(comes - d, null, hz); G.run.dodge = 0; down("fwd"); tap("dodge"); let hit = 0; run(0.8, () => { if (p.state === "hit") hit++; }, hz); still(); if (G.run.dodge && hit) both++; else if (G.run.dodge) perfect++; }
        out["dodge " + k + " " + hz] = { perfect, both }; c["dodge " + k + " " + hz] = both === 0 && perfect >= 2; }
      // dead, and in god mode
      for (const k of ["dead", "god"]) { go([gun("ball")]); at(0, 0, 0); if (k === "dead") p.state = "dead"; else DF.DEV.god = true; try { run(1.8, () => { p.t = 0; }, hz); } finally { if (k === "god") DF.DEV.god = false; } c[k + " " + hz] = p.x === 0 && p.z === 0 && knock() === 0 && p.state === (k === "dead" ? "dead" : "free"); G.state = "play"; } }
    return all(c, { out });`),
  // ---- wind ----
  step("gust", `
    const c = {}, out = {}, { v, blow, ramp, ground } = DF.WIND;
    c.table = v === 2.5 && blow === 1.5 && ramp === 0.3 && ground === 0.5;
    for (const hz of HZ) {
      // on the ground over a whole gust, and at each moment of it as far as the gust has blown
      go([gust()]); at(0, 0, 0); let worst = 0; run(3.5, () => { worst = Math.max(worst, Math.abs(p.x - ground * v * blown(w.blockT - 1.25))); }, hz);
      out["ground " + hz] = [p.x, worst]; c["ground " + hz] = near(p.x, ground * v * (blow - ramp), 0.02) && near(p.x, 1.5, 0.02) && worst < 0.02 && p.z === 0 && p.state === "free";
      // calm until the next, which pushes as far again
      run(2.7, null, hz); const calm = p.x; run(2, null, hz); c["again " + hz] = near(calm, 1.5, 0.02) && near(p.x, 3, 0.04);
      // in the air for the whole of it
      go([gust()]); at(0, 0, 0); run(1.2, null, hz); flying(0, 28, 0); run(1.65, null, hz); out["air " + hz] = [p.x, p.y]; c["air " + hz] = p.air && near(p.x, v * (blow - ramp), 0.02) && near(p.x, 3, 0.02) && p.vx === 0 && p.topV === 0;
      // its own speed and way, and two at once
      go([gust({ v: 1, dx: 0, dz: -1, every: 4, ph: 0.5 }), gust()]); at(0, 0, 0); run(3.9, null, hz); c["two " + hz] = near(p.x, 1.5, 0.02) && near(p.z, -0.6, 0.02); }
    // none that would have begun before the world did, or at its start
    for (const [ph, first] of [[0, 5], [0.9, 4.5], [-0.8, 1]]) { go([gust({ ph })]); at(0, 0, 0); let t = null; run(5.5, () => { if (t === null && p.x > 0) t = w.blockT; }); c["ph " + ph] = t !== null && near(t, first, 0.05); }
    return all(c, { out });`),
  step("gust's warning", `
    const c = {}, f = DF.windWarn, [h] = go([gust()]); at(0, 0, 0);
    c.first = near(f(h, 0.75), 0.5, 1e-6) && f(h, 1.2499) > 0.99 && f(h, 1.26) === 0; c.next = f(h, 5.2) === 0 && near(f(h, 5.75), 0.5, 1e-6) && f(h, 6.3) === 0;
    // nothing is pushed while it warns
    run(1.24); c.still = p.x === 0; return all(c);`),
  step("gust and jump", `
    const c = {}, out = {};
    // one sprint jump along +z at 1.5 s: how far it went from its take-off to the moment its feet are back at 0 (worked out from the last
    // step in the air, as a flight of a whole number of steps ends in either of two by a rounding), the speed it left at and the speed it came down with
    const g = (8 * J.h) / J.air ** 2;
    const leap = (hazards, hz, list = far) => { go(hazards, list); at(0, 0, 0); run(0.8, null, hz); down("fwd"); down("sprint"); run(0.7, null, hz); const x = p.x, z = p.z; tap("jump"); tick(hz); const topV = p.topV; let vs = 0, q = null; while (p.air) { vs = Math.max(vs, Math.abs(p.vx), Math.abs(p.vz - topV)); q = { x: p.x, y: p.y, z: p.z, vy: p.vy, t: w.blockT }; tick(hz); } still();
      const left = (q.vy + Math.sqrt(q.vy ** 2 + 2 * g * q.y)) / g, h = hazards[0], blew = h ? DF.WIND.v * (blown(q.t + left - 1.25) - blown(q.t - 1.25)) : 0;
      return { x: q.x - x + (h ? h.dx * blew : 0), z: q.z - z + topV * left + (h ? h.dz * blew : 0), topV, end: p.topV, vs, t: q.t + left, vx: p.vx, vz: p.vz }; };
    for (const hz of HZ) { const calm = leap([], hz), push = DF.WIND.v * (blown(calm.t - 1.25) - blown(0.25));
      for (const [k, dx, dz] of [["across", 1, 0], ["behind", 0, 1], ["against", 0, -1]]) { const q = leap([gust({ dx, dz })], hz); out[k + " " + hz] = [q.x - calm.x, q.z - calm.z, push];
        c[k + " " + hz] = push > 1.5 && near(q.x - calm.x, dx * push, 0.02) && near(q.z - calm.z, dz * push, 0.02) && q.topV === calm.topV && q.end === calm.end && near(q.t, calm.t, 1e-6); c["speed " + k + " " + hz] = q.vs < 1e-9 && near(q.vx, calm.vx, 1e-9) && near(q.vz, calm.vz, 1e-9); }
      // walking off an edge in a gust, the fall begins at the walk's own speed, and ends with it
      const off = (hazards) => { go(hazards, [[0, 4, -10, 30, 1, 26]]); at(0, 4, -0.6); run(1.6, null, hz); p.z = -0.6; down("fwd"); for (let i = 0; i < hz && !p.air; i++) tick(hz); const v = [p.topV, p.vx, p.vz]; still(); tick(hz); tick(hz); return [...v, p.vx, p.vz]; };
      const a = off([]), b = off([gust({ dx: 0, dz: 1 })]); out["edge " + hz] = [a, b]; c["edge " + hz] = b[1] === 0 && a[0] > 3 && near(b[0], a[0], 0.02) && near(b[2], a[2], 0.02) && near(b[4], a[4], 0.02);
      // blown back and into a wall at their side with no stick held, a flight keeps the whole of its own speed along it and gets none off it
      go([gust({ dx: 0.6, dz: -0.8 })], [[1.5, 30, 10, 2, 30, 60]]); at(0, 0, 0); run(1.6, null, hz); flying(0.5 - p.r - 0.02, 12, 0); p.vz = p.topV = 4; let keep = true; const t0 = w.blockT - 1.25; run(0.8, () => { keep = keep && near(p.vz, 4, 1e-6) && Math.abs(p.vx) < 1e-9; }, hz); c["wall " + hz] = keep && p.air && near(p.z, 3.2 - 0.8 * 2.5 * (blown(w.blockT - 1.25) - blown(t0)), 0.01) && near(p.x, 0.5 - p.r, 0.02); }
    return all(c, { out });`),
  step("gust holds off", `
    const c = {}, out = {}, from = { ph: 0.01, every: 50 };
    // the wind's box put out of the way and back, so that they take hold in still air
    const aside = (v) => w.hazards.forEach((q) => { q.y0 = v ? 100 : -5; q.y1 = v ? 101 : 40; });
    for (const hz of HZ) {
      // hanging, along a wall and on a rope, each step as it is in still air
      const same = (k, set, s) => { const ways = [[], [gust({ ...from, dx: 0.6, dz: 0.8 })]].map((hz_) => { set(hz_); const way = []; run(s, () => { way.push([p.state, p.x, p.y, p.z, p.vx, p.vz].join()); }, hz); still(); return way; }); out[k + " " + hz] = ways[0].at(-1); c[k + " " + hz] = ways[0].join() === ways[1].join() && ways[0].length > 5; return ways[1]; };
      const h = same("hang", (z) => { go(z, [[0, 6, 2, 6, 1, 4]]); run(0.5, null, hz); flying(0, 4.7, -p.r - 0.02); down("fwd"); aside(true); for (let i = 0; i < hz / 2 && p.state !== "hang"; i++) tick(hz); aside(false); still(); }, 1.2); c["hung " + hz] = h.every((q) => q.startsWith("hang"));
      const a = same("wall", (z) => { go(z, [[2, 9, 10, 2, 9, 20, null, { run: "x0" }]]); run(0.7, null, hz); at(1 - p.r - 0.005, 4, 2, Math.PI / 4); p.air = true; p.state = "air"; p.vz = p.cls.run; p.vx = 1; p.topV = p.cls.run; down("fwd"); aside(true); for (let i = 0; i < 5 && p.state !== "wall"; i++) tick(hz); aside(false); }, 0.5); c["ran " + hz] = a.every((q) => q.startsWith("wall"));
      const r = same("rope", (z) => { go(z, far, { ropes: [{ x: 0, y: 12, z: 0, len: 6 }] }); run(0.5, null, hz); flying(0, 4.5, 0); aside(true); tick(hz); aside(false); }, 1.2); c["roped " + hz] = r.every((q) => q.startsWith("rope"));
      // outside its box on each side, over it and under it, and just inside
      for (const [k, x, y, z, want] of [["left", -3.1, 0, 0, 0], ["right", 3.1, 0, 0, 0], ["before", 0, 0, -3.1, 0], ["past", 0, 0, 3.1, 0], ["in", 0, 0, 2.9, 1]]) { go([gust({ ...from, x0: -3, x1: 3, z0: -3, z1: 3, y0: 0, y1: 4 })]); at(x, y, z); run(2.2, null, hz); c[k + " " + hz] = near(p.x - x, 1.5 * want, 0.02); }
      go([gust({ ...from, y0: 0, y1: 2.9 })], [[0, 3, 0, 20, 0.4, 20]]); at(0, 3, 0); run(2.2, null, hz); c["over " + hz] = p.x === 0; go([gust({ ...from, y0: 2, y1: 9 })]); at(0, 0, 0); run(2.2, null, hz); c["under " + hz] = p.x === 0;
      // rooted to the ground, as no knock moves them either
      go([gust(from)]); at(0, 0, 0); run(2.2, () => { p.root = 1; p.rootBy = {}; }, hz); c["rooted " + hz] = p.x === 0; p.root = 0; p.rootBy = null; }
    return all(c, { out });`),
  step("no edge creep", `
    const c = {}, out = {}, strong = { ph: 0.01, every: 50, v: 6 };
    // never in a block but by a lip, nor under the floor
    const clear = () => DF.roomAt(w, p.x, p.z, p.y + J.step, p.r - 0.005, J.body - J.step) && p.y >= -1e-6;
    for (const hz of HZ) {
      // blown off an edge from a stand they fall, all the way down, at no speed of their own
      go([gust(strong)], [[-5, 3, 0, 10, 3, 10]]); at(-0.8, 3, 0); let ok = true, fell = false, v = 0; run(3, () => { ok = ok && clear(); fell = fell || p.air; v = Math.max(v, p.topV, Math.hypot(p.vx, p.vz)); }, hz); out["edge " + hz] = [p.x, p.y, p.state, v]; c["edge " + hz] = ok && fell && p.y === 0 && p.x >= p.r - 0.005 && p.state === "free" && !p.air && v < 1e-6;
      // and blown only to the edge they stand, or fall, but never hang between
      for (let i = 0; i < 6; i++) { go([gust({ ...strong, v: 2.5 })], [[-5, 3, 0, 10, 3, 10]]); at(-1.32 - i * 0.05, 3, 0); ok = true; run(3.5, () => { ok = ok && clear(); }, hz); c["rim " + i + " " + hz] = ok && !p.air && p.state === "free" && (p.y === 3 ? p.x <= J.foot + 1e-6 : p.y === 0 && p.x >= p.r - 0.005); }
      // at a wall, in a corner, at the world's edge, and in the air at one: up to it and no further
      go([gust(strong)], [[3, 4, 0, 2, 4, 10]]); at(1, 0, 0); ok = true; run(2.2, () => { ok = ok && clear(); }, hz); c["wall " + hz] = ok && near(p.x, 2 - p.r, 0.02);
      go([gust({ ...strong, dx: 0.6, dz: 0.8 })], [[3, 4, 0, 2, 4, 10], [0, 4, 3, 10, 4, 2]]); at(1, 0, 1); ok = true; run(2.2, () => { ok = ok && clear(); }, hz); c["corner " + hz] = ok && near(p.x, 2 - p.r, 0.02) && near(p.z, 2 - p.r, 0.02);
      go([gust({ ...strong, x1: 60 })]); at(38.5, 0, 0); run(2.2, null, hz); c["world " + hz] = w.fieldAt(p.x, p.z) >= p.r - 0.02;
      go([gust(strong)], [[3, 30, 0, 2, 30, 10]]); run(0.5, null, hz); flying(1.2, 25, 0); ok = true; run(1.3, () => { ok = ok && clear(); }, hz); c["air at a wall " + hz] = ok && near(p.x, 2 - p.r, 0.02); }
    return all(c, { out });`),
  // ---- both ----
  step("guns and wind start over", `
    const c = {}, hs = go([gun("ball", { z: -20 }), gust()]), fresh = JSON.stringify(hs); at(5, 0, 0); run(2); c.moved = G.projs.length === 1 && p.x > 5.5 && JSON.stringify(hs) !== fresh;
    DF.blocksReset(w); c.reset = w.blockT === 0 && JSON.stringify(hs) === fresh;
    // through the rules of the test world, as a fall does, in the middle of a gust and with a ball in the air
    w.courses = []; w.midKill = -3; G.course = { at: null, rise: null, trap: null }; at(5, 0, 0); G.projs = []; run(1.9); const had = G.projs.length; at(0, -4, 5); p.air = true; p.state = "air"; const me = p; tick(); p = G.player;
    c.over = had === 1 && p !== me && G.projs.length === 0 && p.x === 0 && p.z === 0; let shot = null, blew = null; run(1.4, () => { if (shot === null && G.projs.length) shot = w.blockT; if (blew === null && p.x > 0) blew = w.blockT; }); c.again = near(shot, 0.5, 0.02) && near(blew, 1.25, 0.03);
    // and leaving, or dying
    run(0.3); const full = G.projs.length; DF.respawn(); p = G.player; w = G.world; c.died = full === 1 && G.projs.length === 0 && w.blockT === 0 && JSON.stringify(w.hazards) === fresh;
    return all(c, { shot, blew, had, full });`),
  step("guns and wind in a pause", `
    const c = {}, real = { ...DF.SFX }; let n = 0; go([gun("ball", { z: -20 }), gust()]); at(0, 0, 0); for (const k of ["gust", "cannon", "arrow"]) DF.SFX[k] = () => { n++; };
    try { run(1.9); const snap = () => JSON.stringify([w.blockT, w.hazards, G.projs, p.x, p.z]), was = snap(), heard = n; c.before = heard > 0 && p.x > 0 && G.projs.length === 1; G.manual = false; DF.show("pause"); await new Promise((r) => setTimeout(r, 1200)); c.still = snap() === was && n === heard; G.manual = true; DF.show("play"); run(0.2); c.on = snap() !== was && n > heard; } finally { G.manual = true; Object.assign(DF.SFX, { gust: real.gust, cannon: real.cannon, arrow: real.arrow }); }
    return all(c);`),
  step("guns and wind heard", `
    const c = {}, out = {}, keep = {}, n = {}; for (const k of ["gust", "cannon", "arrow"]) { keep[k] = DF.SFX[k]; DF.SFX[k] = () => { n[k].push(w.blockT); }; }
    const hear = (x, y, hz) => { for (const k in keep) n[k] = []; go([gun("ball", { z: 0 }), gun("arrow", { z: 0, ph: 0.5 }), gust({ x0: -2, x1: 2, z0: -2, z1: 2, y0: 0, y1: 3 })], [[x, y, 0, 8, 0.5, 8]]); at(x, y, 0); run(4.9, () => { p.x = x; }, hz); return n; };
    try { for (const hz of HZ) {
      const q = hear(-15, 0.5, hz); c["shots " + hz] = q.cannon.length === 3 && q.arrow.length === 2; out[hz] = [q.gust.length, q.gust[0], q.gust.at(-1)];
      // from its warning until it is over, and neither in the calm
      c["gust " + hz] = q.gust.length > 3 && q.gust[0] >= 0.25 && q.gust[0] < 0.6 && q.gust.at(-1) > 2.3 && q.gust.at(-1) <= 2.75 + 1 / hz;
      // not from further than 20 m, to the side or overhead
      for (const [k, x, y] of [["far", -23, 0.5], ["above", 0, 25]]) { const f = hear(x, y, hz); c[k + " " + hz] = !f.gust.length && !f.cannon.length && !f.arrow.length; } } } finally { Object.assign(DF.SFX, keep); }
    return all(c, { out });`),
  step("a world without wind", `
    // no push at all from a world with no hazard, or with others only
    const c = {}; go([]); at(0, 0, 0); c.none = DF.windPush(w, p, 0, 2).join() === "0,0"; go([roll(9, 9), gun("ball")]); at(0, 0, 0); c.others = DF.windPush(w, p, 0, 2).join() === "0,0";
    // the whole of a gust, half of one, and any two parts make the whole
    go([gust()]); at(0, 0, 0); const f = (a, b) => DF.windPush(w, p, a, b)[0]; c.whole = near(f(0, 4), 1.5, 1e-9) && near(f(0, 2), 0.75, 1e-9) && near(f(0.3, 1.41) + f(1.41, 2.6) + f(2.6, 9), f(0.3, 9), 1e-9);
    return all(c);`),
  { ...step("look at a cannon", `
    // a cannon to the left firing to the right, a ball of its last shot on the way, and an arrow's gun on the far side
    go([gun("ball", { x: -4, y: 1.2, z: 5, yaw: Math.PI / 2, every: 1.15, ph: 0.6 }), gun("arrow", { x: 4.5, y: 1.2, z: 7, yaw: -Math.PI / 2, every: 1.15, ph: 0.35 })], [[-5, 2.2, 5, 1.2, 2.2, 1.6], [5.5, 2.2, 7, 1.2, 2.2, 1.6]]); at(0, 0, -1, 0); cam.pitch = 0.25; run(1.74); for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render();
    return { pass: G.projs.some((q) => q.kind === "ball") && DF.gunWarn(w.hazards[0], w.blockT) > 0.8, t: w.blockT };`, "t72-cannon"), wait: 1500 },
  { ...step("look at a gust", `
    go([gust({ x0: -6, x1: 6, z0: 0, z1: 9, y0: 0, y1: 4 })], [[3, 1, 5, 1.2, 1, 1.2]]); at(0, 0, 1, 0); cam.pitch = 0.25; run(1.05); for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render();
    return { pass: DF.windWarn(w.hazards[0], w.blockT) > 0.7 && p.x === 0 };`, "t72-gust"), wait: 1500 },
];
