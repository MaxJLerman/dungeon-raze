// Hazards (docs/notes/height.md, "Obstacle pieces"): the list in every world's shape,
// and blades: hit and missed at any rate, once in a while, in every state the player
// may be in, rollers in threes, starting over, a pause, and how they are drawn.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t72.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t72-blades.png (a blade and a roller beside a plain
// block: both must look dangerous, and the block not).
import { jstep } from "./lib/jump.mjs";

// go(hazards, list, opts) enters a world with those hazards, its blocks one far off
// unless given, the keys let go and the class opts.cls (the Tanker). roll(x, z, v, len,
// more) is a blade half in the floor, its axle along x, that streams along z from z at
// v. tick(hz) one step. hits() wraps what a hit answers, each kept with the clock.
const K = `
  const HZ = [20, 30, 60, 120], J = DF.JUMP;
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "jump", "guard"]) up(a); };
  const far = [[0, 1, 36, 1, 1, 1]];
  const go = (hazards, list = far, opts = {}) => { still(); world(list, { hazards, ...opts }); DF.setClass(opts.cls || "tanker"); p = G.player; return w.hazards; };
  const roll = (x, z, v = 5, len = -24, more = {}) => ({ kind: "blade", x, y: 0, z, r: 0.7, wide: 0.3, axle: "x", mv: { kind: "stream", ax: "z", len, v }, ...more });
  const tick = (hz = 60) => run(1 / hz, null, hz);
  const knock = () => Math.hypot(p.kx, p.kz);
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
];
