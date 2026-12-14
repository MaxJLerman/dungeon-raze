// The rope swing: the catch and its refusals, pumping, the same swing at 30, 60
// and 120 steps a second, letting go by Jump and by Dodge, the same rope not
// caught again at once, blocks in the swing's way, a hit, a pause, every class
// and the jump off (docs/notes/height.md, "The rope").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t69.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep:
//   ROPE1               the brief's rope, { x: 0, y: 8, z: 4, len: 5 }
//   angle()             the hands' angle off straight down, from the rope held
//   hangOn(cls, rope, d, list, hz)   a world with that rope (and blocks), the
//                       player at rest in the air with the hands d under its
//                       top, and one step: returns whether the rope took them
//   swingAt(a)          the hands put a rad off straight down toward +x, at rest
//   go(cls, hz, o)      a sprint along +z from z -4 (o.z) at x o.x (0), that jumps
//                       o.from (3) m short of the rope; o.walk walks instead, with no
//                       jump. o.n seconds (2.5). Returns { caught, states }
//   lcg(seed)           a seeded random, 0 to 1
const K = `
  const J = DF.JUMP, RP = DF.ROPE, HZ = [30, 60, 120];
  const step = (hz = 60) => run(1 / hz, null, hz), still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump", "dodge"]) up(a); };
  const ROPE1 = { x: 0, y: 8, z: 4, len: 5 };
  const angle = () => { const r = p.rope; return Math.atan2(Math.hypot(r.x - r.r.x, r.z - r.r.z), r.r.y - r.y); };
  const hangOn = (cls, rope, d, list = [], hz = 60) => {
    still(); world(list, { ropes: [rope] }); DF.setClass(cls); p = G.player;
    at(rope.x, rope.y - d - RP.hands, rope.z, 0); p.air = true; p.state = "air"; step(hz); return p.state === "rope" && !!p.rope; };
  const swingAt = (a) => { const r = p.rope; r.x = r.r.x + r.d * Math.sin(a); r.y = r.r.y - r.d * Math.cos(a); r.z = r.r.z; r.vx = r.vy = r.vz = 0; };
  const go = (cls, hz = 60, o = {}) => {
    const R = o.rope || ROPE1;
    still(); world(o.list || [], { ropes: [R] }); DF.setClass(cls); p = G.player; at(o.x ?? 0, 0, o.z ?? -4, 0); p.state = "free";
    down("fwd"); if (!o.walk) down("sprint");
    let jumped = false, caught = null; const states = new Set();
    try {
      for (let i = 0; i < (o.n || 2.5) * hz; i++) {
        if (!o.walk && !jumped && !p.air && R.z - p.z <= (o.from ?? 3)) { tap("jump"); jumped = true; }
        step(hz); states.add(p.state);
        if (!caught && p.rope) caught = { t: i / hz, y: p.y, d: p.rope.d };
      }
    } finally { still(); }
    return { caught, states: [...states] };
  };
  const lcg = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("catch", `
    const c = {}, out = {};
    for (const hz of HZ) {
      const a = go("tanker", hz), b = go("tanker", hz, { walk: true, n: 3 }), s = go("tanker", hz, { x: 1 });
      out[hz] = { jump: a.caught, walk: b.states, side: s.states };
      c["jump " + hz] = !!a.caught && a.caught.d >= 0 && a.caught.d <= ROPE1.len;
      c["walk under " + hz] = !b.caught && !b.states.includes("rope") && p.z > ROPE1.z + 1;
      c["1 m aside " + hz] = !s.caught && !s.states.includes("rope");
    }
    // the hands take the rope on its line, at the height they came to, and the swing has no part along the rope
    still(); world([], { ropes: [ROPE1] }); DF.setClass("tanker"); p = G.player;
    at(0.3, 2, 4, 0); p.air = true; p.state = "air"; p.vx = 0; p.vz = 2; p.vy = 1; p.jumpT = 0.1; p.buf = "dodge"; p.wallChain = { y: 9, faces: [] };
    step(); const r = p.rope;
    out.held = r && { x: r.x, y: r.y, z: r.z, d: r.d, vx: r.vx, vy: r.vy, vz: r.vz };
    c.held = !!r && p.state === "rope" && r.x === 0 && r.z === 4 && near(r.y, p.y + RP.hands, 1e-9) && near(r.d, ROPE1.y - r.y, 1e-9) && near(r.vy, 0, 1e-9) && near(r.vz, 2, 1e-9);
    c.forgets = p.jumpT === 0 && p.buf === null && p.wallChain === null;
    step(); c.stays = p.state === "rope";
    // the end of the rope: hands under it are not taken
    still(); world([], { ropes: [ROPE1] }); at(0, ROPE1.y - ROPE1.len - RP.hands - 0.2, 4, 0); p.air = true; p.state = "air"; p.vy = -1; step();
    c["under its end"] = !p.rope;
    still(); return all(c, { out });`),
  step("the top", `
    // hands at the rope's very top, or nearer it than ROPE.top (0.5 m), are not taken, so nobody hangs there with nothing to
    // swing on: a body let fall from the top, the stick pushed, takes the rope ROPE.top or more under it and swings
    const c = {}, out = {}, R = { x: 0, y: 10, z: 0, len: 8 };
    for (const hz of HZ) {
      const o = { d0: hangOn("tanker", R, 0, [], hz), d03: hangOn("tanker", R, 0.3, [], hz), d06: hangOn("tanker", R, 0.6, [], hz) };
      c["refused " + hz] = !o.d0 && !o.d03 && o.d06;
      hangOn("tanker", R, 0, [], hz); cam.yaw = Math.PI / 2; down("fwd"); let k = null;
      run(1, () => { if (p.rope && !k) k = { d: p.rope.d }; }, hz);
      o.fell = k; o.a = p.rope && angle(); still(); out[hz] = o;
      c["under it " + hz] = !!k && k.d >= RP.top - 1e-9 && k.d < RP.top + 0.3 && o.a > 0.05;
    }
    return all(c, { out });`),
  step("pump", `
    const c = {}, out = {}, R = { x: 0, y: 10, z: 0, len: 8 };
    for (const hz of HZ) {
      // with the swing: the stick along the flat velocity, the way of the first push from rest (+x)
      c["held " + hz] = hangOn("tanker", R, 3, [], hz);
      cam.yaw = Math.PI / 2; down("fwd");
      const peaks = []; let last = 0, grow = false, most = 0, creaks = 0; const creak = DF.SFX.ropeCreak;
      DF.SFX.ropeCreak = () => { creaks++; creak(); };
      try { run(4, () => { const s = Math.hypot(p.vx, p.vz); if (s > 0.3) cam.yaw = Math.atan2(p.vx, p.vz);
        const a = angle(); if (grow && a < last) peaks.push(last); grow = a >= last; last = a; most = Math.max(most, a); }, hz); }
      finally { DF.SFX.ropeCreak = creak; still(); }
      out["with " + hz] = { peaks: peaks.map((a) => +a.toFixed(3)), most, creaks };
      // a creak at each peak past 0.6 rad, and none at a smaller one
      c["creaks " + hz] = creaks === peaks.filter((a) => a > 0.6).length && creaks >= 2;
      c["builds " + hz] = peaks.length >= 3 && peaks[0] < 1 && peaks.every((a, i) => i === 0 || a > peaks[i - 1] + 0.01 || peaks[i - 1] >= RP.maxA - 0.01);
      c["reaches the top " + hz] = peaks.some((a) => a >= RP.maxA - 0.01) && most <= RP.maxA + 0.01;
      // against the swing: a swing of 1 rad, the stick against the flat velocity
      hangOn("tanker", R, 3, [], hz); swingAt(1); cam.yaw = -Math.PI / 2; down("fwd");
      let a1 = 0, low = null;
      run(4, (i) => { const s = Math.hypot(p.vx, p.vz); if (s > 0.3) cam.yaw = Math.atan2(-p.vx, -p.vz);
        a1 = Math.max(a1, angle()); }, hz);
      // the swing that is left: the most of the angle over the next second, still braking
      run(1, () => { const s = Math.hypot(p.vx, p.vz); if (s > 0.3) cam.yaw = Math.atan2(-p.vx, -p.vz); low = Math.max(low ?? 0, angle()); }, hz);
      still();
      out["against " + hz] = { start: a1, after: low };
      c["brakes " + hz] = near(a1, 1, 0.01) && low < 0.2 && p.state === "rope";
      // the camera keeps the level the feet hang at straight down, not the swing's
      DF.camUpdate(1 / hz); c["camera " + hz] = cam.lv === DF.ropeRestY(p) && cam.lv === R.y - p.rope.d - RP.hands;
    }
    return all(c, { out });`),
  step("rates", `
    // flying at 6 m/s along +x into the rope's reach just before 1/30 s, so the catch comes at 1/30 s at every
    // rate; then the stick along the flat velocity, decided each 1/30 s
    const c = {}, out = {}, R = { x: 0, y: 8, z: 0, len: 5 }, v = 6;
    for (const hz of HZ) {
      still(); world([], { ropes: [R] }); DF.setClass("tanker"); p = G.player;
      at(-(p.r + RP.reach + v * 0.031), 2, 0, Math.PI / 2); p.air = true; p.state = "air"; p.vx = v; p.topV = v;
      const k = hz / 30; let caughtAt = null;
      run(3 + 1 / 30, (i) => {
        if (p.rope && caughtAt === null) caughtAt = i / hz;
        if (p.rope && i % k === 0) { if (Math.hypot(p.vx, p.vz) > 0.3) cam.yaw = Math.atan2(p.vx, p.vz); down("fwd"); } }, hz);
      still();
      out[hz] = p.rope && { at: caughtAt, x: p.rope.x, y: p.rope.y, z: p.rope.z, a: angle() };
    }
    c.held = HZ.every((hz) => !!out[hz]);
    c["caught together"] = c.held && HZ.every((hz) => near(out[hz].at, 1 / 30, 1e-9));
    c.swung = c.held && Math.hypot(out[60].x, out[60].z) > 0.5;
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    c.same = c.held && d(out[30], out[120]) <= 0.01 && d(out[60], out[120]) <= 0.01;
    return all(c, { out, d3060: c.held && d(out[30], out[120]), d60: c.held && d(out[60], out[120]) });`),
  step("release", `
    const c = {}, out = {}, R = { x: 0, y: 10, z: 0, len: 8 };
    for (const hz of HZ) {
      c["held " + hz] = hangOn("tanker", R, 6, [], hz); swingAt(1);
      // Jump as the hands pass under the top
      let rec = null, off = null, prev = p.rope.x; const jmp = DF.SFX.jump;
      DF.SFX.jump = () => { if (!off) off = { vx: p.vx, vy: p.vy, vz: p.vz, x: p.x, z: p.z, st: p.state, held: !!p.rope, leapt: p.leapt }; jmp(); };
      try { run(3, () => { if (off) return false; if (p.rope && !rec && Math.sign(p.rope.x) !== Math.sign(prev)) { rec = { vx: p.rope.vx, vy: p.rope.vy, vz: p.rope.vz }; tap("jump"); } if (p.rope) prev = p.rope.x; }, hz); }
      finally { DF.SFX.jump = jmp; }
      run(3, () => p.air, hz);
      const flat = rec && Math.hypot(rec.vx, rec.vz), far = off && Math.hypot(p.x - off.x, p.z - off.z), jump = p.cls.run * J.air;
      out[hz] = { rec, off, flat, far, jump };
      c["speed " + hz] = !!off && near(Math.hypot(off.vx, off.vz), flat, 0.05) && near(off.vy - rec.vy, RP.hop, 1e-9) && off.st === "air" && !off.held && off.leapt && flat > 5;
      c["further " + hz] = !!off && !p.air && p.state === "free" && far > jump;
    }
    return all(c, { out });`),
  step("same rope", `
    const c = {}, out = {};
    for (const hz of HZ) {
      hangOn("tanker", ROPE1, 1, [], hz); run(0.3, null, hz);
      let offAt = null, back = null; const off = DF.SFX.ropeOff;
      DF.SFX.ropeOff = () => { if (offAt === null) offAt = { i: -1, held: !!p.rope }; off(); };
      let i = 0; tap("dodge");
      try { run(1, () => { if (offAt && offAt.i < 0) offAt.i = i; if (offAt && !back && p.rope) back = i; i++; }, hz); } finally { DF.SFX.ropeOff = off; }
      // offAt.i is the step after the one that let go; back the step after the one that caught
      const gap = offAt && back !== null ? (back - offAt.i) / hz : null;
      out[hz] = { gap };
      c["not at once " + hz] = gap !== null && gap >= RP.letGo - 1e-6;
      c["then caught " + hz] = gap !== null && gap <= RP.letGo + 1 / hz + 1e-6 && p.state === "rope";
    }
    still(); return all(c, { out });`),
  step("swing into blocks", `
    // the rope at 0 with a wall 2 m to +x and a slab to -z, its underside 4 m up; hands 4 m under the top
    const c = {}, out = {}, R = { x: 0, y: 9, z: 0, len: 6 }, list = [[2.5, 10, 0, 1, 10, 20], [-1.6, 4.5, -4, 7, 0.5, 5]];
    for (const hz of HZ) {
      c["held " + hz] = hangOn("tanker", R, 4, list, hz);
      const rnd = lcg(hz); let bad = 0, inside = 0, held = 0, wall = false, slab = false, n = 0;
      run(6, (i) => {
        if (i % Math.round(hz / 4) === 0) { const s = Math.hypot(p.vx, p.vz), a = rnd() < 0.6 && s > 0.3 ? Math.atan2(p.vx, p.vz) : rnd() * 2 * Math.PI; cam.yaw = a; down("fwd"); }
        n++;
        if (!DF.roomAt(w, p.x, p.z, p.y, p.r - 0.002, J.body - 0.002)) bad++;
        if (DF.blockGap(w, p.x, p.y + RP.hands, p.z) < -0.002 || DF.blockGap(w, p.x, p.y, p.z) < -0.002) inside++;
        if (p.rope) held++;
        wall = wall || p.x + p.r >= 2 - 0.05;
        slab = slab || (p.z - p.r < -1.5 + 0.05 && p.y + RP.hands > 4 - 0.3);
      }, hz);
      still();
      out[hz] = { n, bad, inside, held, wall, slab };
      c["room " + hz] = bad === 0 && inside === 0 && held === n;
      c["met them " + hz] = wall && slab;
    }
    return all(c, { out });`),
  step("a hit", `
    const c = {}, out = {};
    c.held = hangOn("tanker", { x: 0, y: 10, z: 0, len: 8 }, 3); swingAt(0.8); run(0.2);
    p.iframe = 0; const hp = p.hp, r = DF.hurtPlayer(10, null, { dmg: 10, px: p.x - 1, pz: p.z });
    out.after = { r, st: p.state, rope: !!p.rope, air: p.air, lost: hp - p.hp };
    c.thrown = r === "hit" && !p.rope && p.state !== "rope" && p.air && hp - p.hp > 0;
    run(3); c.lands = !p.air && p.state === "free" && p.y === 0 && p.rope === null;
    // a dot hit leaves the swing going
    hangOn("tanker", { x: 0, y: 10, z: 0, len: 8 }, 3); swingAt(0.8); run(0.2); p.iframe = 0;
    const d = DF.hurtPlayer(2, null, { dmg: 2, px: p.x - 1, pz: p.z, dot: true }); step();
    c.dot = d === "hit" && p.state === "rope" && !!p.rope;
    return all(c, { out });`),
  step("pause", `
    const c = {}, out = {}, R = { x: 0, y: 10, z: 0, len: 8 };
    const at1 = (pause) => { hangOn("tanker", R, 3); swingAt(0.8); run(0.3); return pause; };
    // the same swing twice, one paused for 2 s after 0.3 s, then 0.7 s more
    at1(); run(0.7); const twin = { ...p.rope };
    at1(); const r = p.rope, x0 = r.x, me = JSON.stringify([r.x, r.y, r.z, r.vx, r.vy, r.vz, p.x, p.y, p.z]);
    G.manual = false; DF.show("pause"); await new Promise((res) => setTimeout(res, 2000)); G.manual = true; DF.show("play");
    c.still = p.rope === r && JSON.stringify([r.x, r.y, r.z, r.vx, r.vy, r.vz, p.x, p.y, p.z]) === me && p.state === "rope";
    run(0.7);
    out.after = { x: p.rope && p.rope.x, y: p.rope && p.rope.y, twin: [twin.x, twin.y] };
    c.goesOn = !!p.rope && near(p.rope.x, twin.x, 1e-9) && near(p.rope.y, twin.y, 1e-9) && near(p.rope.z, twin.z, 1e-9) && Math.abs(twin.x - x0) > 0.1;
    return all(c, { out });`),
  step("every class", `
    const c = {}, out = {};
    for (const id of Object.keys(DF.CLASSES)) { const a = go(id); out[id] = a.caught; c[id] = !!a.caught; }
    still(); DF.setClass("tanker"); p = G.player;
    return all(c, { out });`),
  step("off", `
    const c = {};
    DF.setJump(false);
    try { const caught = hangOn("tanker", ROPE1, 1); let ever = caught; run(0.5, () => { ever = ever || !!p.rope || p.state === "rope"; }); c.none = !ever; }
    finally { DF.setJump(true); still(); }
    return all(c);`),
];
