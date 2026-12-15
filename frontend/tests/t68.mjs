// The wall run: the catch and its refusals, the curve and the distance at 30, 60
// and 120 steps a second, the kick, the chain (no ladder, not the same wall),
// each way out, moving walls, hits, every class and the jump off
// (docs/notes/height.md, "The wall run").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t68.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep:
//   WALL(run, h)        the long wall, x 1 to 3 and z 0 to 20, h (6) m high, its
//                       faces run ("x0", the one at x = 1 facing -x) runnable
//   go(cls, yaw, hz, o) a sprint at yaw, the stick held that way, from x -4 (o.x)
//                       and z 1 (o.z) in the world o.list (the long wall), that
//                       jumps o.d (1) m short of the face at x = o.face (1), which
//                       faces -x (o.dir 1) or +x (o.dir -1), walking with o.walk; o.n seconds
//                       (3) at most, o.each(log) before every step, false ends it.
//                       Returns the log: catches ({ y, x, z, o, s, t, b }), the steps
//                       in "wall" after each catch ({ t, y, o, x, z }), the let-gos
//                       ({ t, o, x, y, z }, at the moment of letting go) and the
//                       states seen
//   midair(cls, x, y, z, yaw)   the player in the air at rest there, the stick
//                       held toward yaw
const K = `
  const J = DF.JUMP, WR = DF.WALLRUN, HZ = [30, 60, 120], LEAP = (4 * J.h) / J.air;
  const step = (hz = 60) => run(1 / hz, null, hz), still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump", "dodge"]) up(a); };
  const WALL = (run = "x0", h = 6) => [2, h, 10, 2, h, 20, null, run ? { run } : undefined];
  const curve = (y0, t) => y0 + WR.vy * t - (WR.g * t * t) / 2;
  const go = (cls, yaw, hz = 60, o = {}) => {
    still(); world(o.list || [WALL()]); DF.setClass(cls); p = G.player; at(o.x ?? -4, 0, o.z ?? 1, yaw); p.state = "free";
    const log = { catches: [], steps: [], offs: [], states: new Set(), hz };
    const off = DF.SFX.wallOff;
    DF.SFX.wallOff = () => { log.offs.push({ t: p.wall && p.wall.t, o: p.wall && p.wall.o, x: p.x, y: p.y, z: p.z }); off(); };
    down("fwd"); if (!o.walk) down("sprint"); let jumped = false, was = false;
    try {
      for (let i = 0; i < (o.n || 3) * hz; i++) {
        if (o.each && o.each(log) === false) break;
        const face = o.face ?? 1, gap = (o.dir ?? 1) > 0 ? face - p.r - p.x : p.x - p.r - face;
        if (!jumped && !p.air && gap <= (o.d ?? 1)) { tap("jump"); jumped = true; }
        step(hz); log.states.add(p.state);
        const on = p.state === "wall" && !!p.wall;
        if (on && !was) log.catches.push({ y: p.y, x: p.x, z: p.z, o: p.wall.o, s: p.wall.s, t: p.wall.t, b: w.blocks.indexOf(p.wall.b) });
        else if (on) log.steps.push({ t: p.wall.t, y: p.y, o: p.wall.o, x: p.x, z: p.z, c: log.catches.length - 1 });
        was = on;
      }
    } finally { DF.SFX.wallOff = off; still(); }
    return log;
  };
  const midair = (cls, x, y, z, yaw) => { still(); DF.setClass(cls); p = G.player; at(x, y, z, yaw); p.air = true; p.state = "air"; down("fwd"); };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("a run", `
    const c = {}, out = {};
    for (const hz of HZ) {
      const L = go("tanker", Math.PI / 4, hz, { d: 1.5 }), k = L.catches[0], off = L.offs[0];
      let worst = 0; for (const s of L.steps) if (s.c === 0) worst = Math.max(worst, Math.abs(s.y - curve(k.y, s.t)));
      const gone = off && off.z - k.z;
      out[hz] = { catches: L.catches.length, y: k && k.y, s: k && k.s, worst, t: off && off.t, gone, want: k && k.s * WR.t };
      c["caught " + hz] = L.catches.length === 1 && k.t === 0 && k.s >= p.cls.walk && k.s <= p.cls.run && near(k.x, 1 - p.r, 1e-9);
      c["curve " + hz] = L.steps.length >= WR.t * hz - 1 && worst <= 0.01;
      c["off at its time " + hz] = !!off && near(off.t, WR.t, 1e-6) && near(gone, k.s * WR.t, 0.05);
      // it falls and lands, free
      run(2, null, hz); c["lands " + hz] = !p.air && p.state === "free" && p.y === 0 && p.wall === null && p.wallChain === null;
    }
    c.same = Math.abs(out[30].gone - out[120].gone) <= 0.05 && Math.abs(out[60].gone - out[120].gone) <= 0.05;
    return all(c, { out });`),
  step("straight in", `
    const c = {}, out = {};
    for (const hz of HZ) { const L = go("tanker", Math.PI / 2, hz); out[hz] = [...L.states]; c["none " + hz] = L.catches.length === 0 && !L.states.has("wall"); }
    return all(c, { out });`),
  step("at a slant", `
    // the stick forward alone, the camera behind, jumped at the wall 1 m short of it at 25 to 65 degrees off running along
    // it, walking or sprinting: every class takes the wall (the stick's slant is the rule, the run then goes at a walk or more)
    const c = {}, out = {};
    for (const id of Object.keys(DF.CLASSES)) for (const walk of [false, true]) { const miss = [];
      for (const deg of [25, 35, 45, 55, 65]) { const L = go(id, (deg * Math.PI) / 180, 60, { walk, n: 4 }), k = L.catches[0]; if (!k || k.s < p.cls.walk - 1e-9) miss.push(deg); }
      const n = id + (walk ? " walking" : " sprinting"); c[n] = miss.length === 0; if (miss.length) out[n] = miss; }
    still(); DF.setClass("tanker"); p = G.player;
    return all(c, { out });`),
  step("unmarked", `
    const c = {};
    for (const hz of HZ) { const L = go("tanker", Math.PI / 4, hz, { list: [WALL(null)] }); c["none " + hz] = L.catches.length === 0 && !L.states.has("wall"); }
    return all(c);`),
  step("ledge first", `
    // a 2.4 m wall, its top in reach, jumped at at 45 degrees: met near the top of the jump (1.5 m
    // off), or close by (0.1, 0.3 and 0.6 m off), where the face is met low and rising fast
    const c = {}, out = {};
    for (const hz of HZ) for (const d of [1.5, 0.6, 0.3, 0.1]) {
      const L = go("tanker", Math.PI / 4, hz, { list: [WALL("x0", 2.4)], d, n: 1.5, each: () => p.state !== "hang" });
      out[d + " " + hz] = [...L.states]; c["hang " + d + " " + hz] = p.state === "hang" && !L.states.has("wall"); }
    return all(c, { out });`),
  step("rising", `
    // a body rising fast along a runnable wall, flush with it and the stick into it: every ask
    // while it rises faster than JUMP.grabV is refused, the first once it is slower takes
    const c = {}, out = {}, E = DF.AIRMOVES.find((m) => m.state === "wall"), c0 = E.catch, GRAV = (8 * J.h) / J.air ** 2;
    for (const hz of HZ) {
      const asks = [];
      E.catch = (q, ix, iz, dt) => { const v = q.vy - GRAV * dt, got = c0(q, ix, iz, dt); if (q === p) asks.push({ v, got }); return got; };
      try { world([WALL()]); midair("tanker", 0, 0.5, 5, Math.PI / 4); p.x = 1 - p.r; p.vx = 1; p.vz = p.cls.run; p.topV = Math.hypot(p.vx, p.vz); p.vy = 6;
        run(0.5, () => !p.wall, hz); } finally { E.catch = c0; still(); }
      const fast = asks.filter((a) => a.v > J.grabV), first = asks.find((a) => a.v <= J.grabV);
      out[hz] = { asks: asks.length, fast: fast.length, at: first && first.v };
      c["refused fast " + hz] = fast.length >= 3 && fast.every((a) => !a.got);
      c["taken slow " + hz] = !!first && first.got && p.state === "wall";
    }
    return all(c, { out });`),
  step("near the end", `
    // the face must go on WALLRUN.first (1 m) the way of the run from where it is met, covering the body over that metre:
    // met 1.2 m from its end it takes, 0.8 m from it never, either way along; a runnable post 0.5 m wide never; a top
    // that covers the body as it is met but not the curve's rise over the metre does not take at once, one 0.4 m over the
    // head does. Each flight starts a step's travel short of the place it is met at.
    const c = {}, out = {};
    const fly = (list, left, way, hz, s = 0.4) => { world(list); DF.setClass("tanker"); p = G.player; const v = p.cls.run, b = w.blocks[0],
        z = way > 0 ? b.z1 - left - v / hz : b.z0 + left + v / hz;
      midair("tanker", 0, 2, z, way > 0 ? Math.PI / 4 : (3 * Math.PI) / 4); p.x = 1 - p.r; p.vx = 1; p.vz = way * v; p.topV = Math.hypot(p.vx, p.vz); p.vy = 0;
      let k = null; const seen = () => { if (p.wall && !k) k = { left: way > 0 ? b.z1 - b.z0 - p.wall.o : p.wall.o, y: p.y }; };
      run(s, seen, hz); seen(); still(); return k; };
    const post = [[2, 6, 5, 2, 6, 0.5, null, { run: "x0" }]];
    for (const hz of HZ) {
      const r = { up12: fly([WALL()], 1.2, 1, hz), up08: fly([WALL()], 0.8, 1, hz), down12: fly([WALL()], 1.2, -1, hz), down08: fly([WALL()], 0.8, -1, hz),
        post0: fly(post, 0.5, 1, hz), post1: fly(post, 0.25, 1, hz), post2: fly(post, 0.5, -1, hz),
        low: fly([WALL("x0", 2 + J.body + 0.1)], 5, 1, hz, 1 / hz), high: fly([WALL("x0", 2 + J.body + 0.4)], 5, 1, hz, 1 / hz) };
      out[hz] = r;
      c["1.2 m " + hz] = !!r.up12 && !!r.down12 && near(r.up12.left, 1.2, 0.01) && near(r.down12.left, 1.2, 0.01);
      c["0.8 m " + hz] = !r.up08 && !r.down08;
      c["post " + hz] = !r.post0 && !r.post1 && !r.post2;
      c["over the metre " + hz] = !r.low && !!r.high;
    }
    return all(c, { out });`),
  step("too fast a fall", `
    const c = {}, out = {};
    const drop = (vy, hz) => { world([WALL()]); midair("tanker", 0, 2, 5, Math.PI / 4); p.x = 1 - p.r; p.vx = 1; p.vz = p.cls.run; p.topV = Math.hypot(p.vx, p.vz); p.vy = vy;
      let caught = false; run(0.4, () => { caught = caught || p.state === "wall"; }, hz); still(); return caught; };
    for (const hz of HZ) { out[hz] = [drop(-(WR.fallV + 0.5), hz), drop(-(WR.fallV - 1.5), hz)]; c["fast " + hz] = out[hz][0] === false; c["slow " + hz] = out[hz][1] === true; }
    return all(c, { out });`),
  step("kick", `
    const c = {}, out = {};
    for (const hz of HZ) {
      let kick = null, s = 0; const jmp = DF.SFX.jump;
      DF.SFX.jump = () => { if (!kick && s) kick = { vx: p.vx, vz: p.vz, vy: p.vy, st: p.state, held: !!p.wall, leapt: p.leapt }; jmp(); };
      try { go("tanker", Math.PI / 4, hz, { n: 2, each: () => { if (p.wall) s = p.wall.s; if (p.wall && p.wall.t >= 0.5 - 1e-9 && !kick) tap("jump"); } }); } finally { DF.SFX.jump = jmp; }
      out[hz] = { kick, s };
      c["kick " + hz] = !!kick && near(kick.vz, s, 0.05) && near(kick.vx, -WR.push, 0.05) && kick.vy === LEAP && kick.st === "air" && !kick.held && kick.leapt;
    }
    return all(c, { out });`),
  step("no ladder", `
    const c = {}, out = {};
    // two rows of runnable walls 5.3 m apart, face to face (A's faces at x = -2.65 facing +x, B's at
    // x = 2.65 facing -x), each row of blocks with 1 m gaps, so that no wall is met twice; the tanker
    // put on the first A at 3 m, at a run, kicks at once off each wall, the stick along the kick,
    // so the flight is not steered. Each block is centred where its catch comes along the rows.
    DF.setClass("tanker"); p = G.player;
    const D = 5.3, R = p.r, run_ = p.cls.run, tau = (D - 2 * R) / WR.push;
    for (const hz of HZ) {
      const half = run_ * (tau + 1 / hz), list = [];
      for (let k = 0; k < 8; k++) list.push(k % 2 ? [D / 2 + 1, 6, 2 + k * half, 2, 6, 2 * half - 1, null, { run: "x0" }] : [-D / 2 - 1, 6, 2 + k * half, 2, 6, 2 * half - 1, null, { run: "x1" }]);
      world(list); midair("tanker", -D / 2 + R, 3, 2, -Math.PI / 4); p.vx = -1; p.vz = run_; p.topV = Math.hypot(p.vx, p.vz); p.vy = 0;
      const ks = []; let was = null;
      run(9, () => {
        const r = p.wall;
        if (r && r.t > 0) { cam.yaw = Math.atan2(r.tx * r.s + r.nx * WR.push, r.tz * r.s + r.nz * WR.push); tap("jump"); }
        if (r && r !== was) ks.push({ y: p.y, b: w.blocks.indexOf(r.b) });
        was = r;
      }, hz);
      still();
      const ys = ks.map((k) => k.y);
      out[hz] = { ys: ys.map((y) => +y.toFixed(3)), bs: ks.map((k) => k.b), end: p.y };
      c["chains " + hz] = ks.length >= 3 && ks.every((k, i) => k.b === i);
      c["never higher " + hz] = ys.every((y, i) => i === 0 || y <= ys[i - 1] + 0.001);
      c["down " + hz] = ks.length > 0 && p.y < ys[0] && !p.air;
    }
    // the rule itself: a chain whose last run started under the feet refuses, one over them takes
    const chain = (y0) => { world([WALL()]); midair("tanker", 0, 2, 5, Math.PI / 4); p.x = 1 - p.r; p.vx = 1; p.vz = p.cls.run; p.topV = p.cls.run; p.vy = 0;
      p.wallChain = { y: y0, faces: [] }; step(); const got = p.state === "wall"; still(); return got; };
    out.rule = [chain(1.5), chain(2.5)]; c.over = out.rule[0] === false; c.under = out.rule[1] === true;
    return all(c, { out });`),
  step("same wall", `
    const c = {}, out = {};
    // A runs z 0 to 7.6 and B, as runnable, from 7.9: the ranger caught on A at a run, let go 0.67 s in (about z 7),
    // pushes at A again as it falls past its end, and then meets B
    const A = [2, 6, 3.8, 2, 6, 7.6, null, { run: "x0" }], B = [2, 6, 13.95, 2, 6, 12.1, null, { run: "x0" }];
    for (const hz of HZ) {
      still(); world([A, B]); midair("ranger", 0, 2, 1, Math.PI / 4); p.x = 1 - p.r; p.vx = 1; p.vz = p.cls.run; p.topV = Math.hypot(p.vx, p.vz); p.vy = 0;
      const caught = []; let rel = 0, idle = 0, chainY = null;
      for (let i = 0; i < 2 * hz; i++) {
        if (rel === 0 && p.wall && p.wall.t >= 0.67 - 1e-9) { up("fwd"); rel = 1; chainY = p.wallChain.y; }
        else if (rel === 1) { down("fwd"); rel = 2; }
        // in the air beside A once more, the stick into it, as low as the chain allows and falling slowly enough
        if (rel === 2 && !p.wall && p.state === "air" && p.z < 7.6 && p.y <= chainY + 0.001 && p.vy >= -WR.fallV) idle++;
        const was = !!p.wall; step(hz); if (p.wall && !was) caught.push(w.blocks.indexOf(p.wall.b));
      }
      still(); out[hz] = { caught, idle };
      c["not A again " + hz] = caught[0] === 0 && idle >= 1 && caught.filter((b) => b === 0).length === 1;
      c["B takes " + hz] = caught.length === 2 && caught[1] === 1;
    }
    // wallSame: the same face, a block that carries it on, one apart and one on another face
    const [a, b, d, e] = DF.makeBlocks([[2, 6, 10, 2, 6, 20], [2, 6, 25, 2, 6, 10], [2, 6, 31, 2, 6, 1], [6, 6, 10, 2, 6, 20]]);
    c.wallSame = DF.wallSame({ b: a, nx: -1, nz: 0 }, { b: a, nx: -1, nz: 0 }) && DF.wallSame({ b: a, nx: -1, nz: 0 }, { b, nx: -1, nz: 0 })
      && !DF.wallSame({ b: a, nx: -1, nz: 0 }, { b: d, nx: -1, nz: 0 }) && !DF.wallSame({ b: a, nx: -1, nz: 0 }, { b: a, nx: 1, nz: 0 }) && !DF.wallSame({ b: a, nx: -1, nz: 0 }, { b: e, nx: -1, nz: 0 });
    return all(c, { out });`),
  step("let go", `
    const c = {}, out = {};
    const how = { release: () => up("fwd"), away: () => { cam.yaw = -Math.PI / 4; }, along: () => { cam.yaw = 0; }, dodge: () => tap("dodge") };
    for (const hz of HZ) for (const [k, f] of Object.entries(how)) {
      let done = 0, st = null;
      go("tanker", Math.PI / 4, hz, { n: 1.5, each: () => { if (done === 1) { st = { s: p.state, held: !!p.wall, buf: p.buf, air: p.air }; return false; } if (p.wall && p.wall.t >= 0.3 - 1e-9) { f(); done = 1; } } });
      out[k + hz] = st; c[k + " " + hz] = !!st && st.s === "air" && !st.held && st.air && st.buf === null;
    }
    return all(c, { out });`),
  step("state taken", `
    // a state taken by anything else (a broken guard) ends the move at the next step: the record goes and the body falls
    const c = {};
    go("tanker", Math.PI / 4, 60, { n: 1.5, each: () => !(p.wall && p.wall.t >= 0.3 - 1e-9) });
    c.on = p.state === "wall" && !!p.wall;
    p.state = "gbreak"; p.t = 0; step();
    c.gone = p.wall === null && p.air && p.state === "gbreak" && !DF.airMoveHeld(p);
    run(2); c.lands = !p.air && p.y === 0 && p.wall === null;
    return all(c);`),
  step("moving wall", `
    const c = {}, out = {};
    const walls = { along: { ax: "z", amp: 0.5, per: 4 }, away: { ax: "x", amp: 1, per: 3 } };
    for (const hz of HZ) for (const [k, mv] of Object.entries(walls)) {
      let room = true, place = true, kept = true, k0 = null, n = 0;
      const L = go("tanker", 0.61, hz, { list: [[2, 6, 10, 2, 6, 20, mv, { run: "x0" }]], n: 2.5, each: () => {
        const b = w.blocks[0];
        if (p.wall) { n++; if (!k0) k0 = { o: p.wall.o };
          place = place && near(p.x, b.x0 - p.r, 1e-9) && near(p.z - b.z0, p.wall.o, 1e-9);
          kept = kept && near(p.wall.o - k0.o, p.wall.s * p.wall.t, 1e-6);
          room = room && DF.roomAt(w, p.x, p.z, p.y, p.r - 0.002, J.body - 0.002); } } });
      out[k + hz] = { catches: L.catches.length, n, off: L.offs[0] && L.offs[0].t };
      c[k + " " + hz] = L.catches.length === 1 && n >= 0.5 * hz && place && kept && room;
    }
    return all(c, { out });`),
  step("a hit", `
    const c = {}, out = {}, E = DF.EDEF;
    // a real husk's swipe, from beside the wall, lands mid-run: the run ends and the player falls and lands free
    let e = null, hp = 0, mid = null;
    go("tanker", Math.PI / 4, 60, { n: 3, each: () => {
      if (!e && p.wall && p.wall.t >= 0.3 - 1e-9) { G.projs = []; e = DF.makeEnemy({ type: "husk", x: p.x - 1.1, z: p.z + 0.6, yaw: 0, node: -1 }); G.enemies = [e];
        e.aware = true; e.atk = e.def.atks.swipe; e.state = "act"; e.t = 0; e.hitDone = false; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); p.iframe = 0; G.grabGrace = 0; hp = p.hp; }
      if (e && e.hitDone && !mid) { mid = { st: p.state, held: !!p.wall, air: p.air, lost: hp - p.hp }; G.enemies = []; } } });
    run(2); out.husk = mid;
    c.husk = !!mid && mid.lost > 0 && !mid.held && mid.st !== "wall" && mid.air && !p.air && p.state === "free" && p.y === 0;
    // a dot hit leaves the run going
    let dot = null;
    go("tanker", Math.PI / 4, 60, { n: 1.5, each: () => { if (!dot && p.wall && p.wall.t >= 0.3 - 1e-9) { p.iframe = 0; const r = DF.hurtPlayer(2, null, { dmg: 2, px: p.x - 1, pz: p.z, dot: true }); dot = { r, st: p.state, held: !!p.wall }; }
      else if (dot && !dot.after) dot.after = { st: p.state, held: !!p.wall }; } });
    out.dot = dot; c.dot = !!dot && dot.r === "hit" && dot.st === "wall" && dot.held && dot.after.st === "wall" && dot.after.held;
    // an enemy body kept overlapping a runner (put 0.3 m ahead of them before each step, its height
    // meeting theirs): they stay p.r out from the face, at the run's place, whatever separate would do
    let pushed = 0, off = 0, steps = 0, put = null; e = null;
    go("tanker", Math.PI / 4, 60, { n: 1.5, each: () => {
      const b = w.blocks[0];
      if (put && p.wall) { steps++; if (!near(p.x, b.x0 - p.r, 1e-9) || !near(p.z - b.z0, p.wall.o, 1e-9)) off++; }
      put = null;
      if (p.wall) { if (!e) { e = DF.makeEnemy({ type: "husk", x: p.x - 0.1, z: p.z + 0.3, yaw: 0, node: -1 }); G.enemies = [e]; }
        e.state = "idle"; e.cd = 99; e.atk = null; e.x = p.x - 0.1; e.z = p.z + 0.3; e.kx = e.kz = 0; p.iframe = 99; put = { x: e.x, z: e.z };
        if (Math.hypot(p.x - e.x, p.z - e.z) < p.r + e.r && p.y < e.def.top) pushed++; } } });
    G.enemies = [];
    out.separate = { steps, off, overlapped: pushed }; c.separate = steps >= 20 && off === 0 && pushed >= steps;
    return all(c, { out });`),
  step("every class", `
    const c = {}, out = {};
    for (const id of Object.keys(DF.CLASSES)) { const L = go(id, Math.PI / 4, 60, { d: 1.5 }), k = L.catches[0], off = L.offs[0];
      out[id] = k && off && [k.s, off.t, off.z - k.z];
      c[id] = L.catches.length === 1 && !!off && near(off.t, WR.t, 1e-6) && near(off.z - k.z, k.s * WR.t, 0.05); }
    still(); DF.setClass("tanker"); p = G.player;
    return all(c, { out });`),
  // the stripe: a runnable face has a band of its own, glowing, and a plain one none; seen from 6 m or so
  step("look", `
    const c = {}, a = DF.blockWorld({ list: [[0, 3, 0, 2, 3, 4]] }), b = DF.blockWorld({ list: [[0, 3, 0, 2, 3, 4, null, { run: "x0" }]] });
    const glows = (m) => { let n = 0; for (let i = 3; i < m.col.length; i += 4) if (m.col[i] === ((DF.BLOCK_LOOK.runGlow * 255) | 0)) n++; return n; };
    c.band = b.col.length === a.col.length + 2 * 3 * 4 * 2 && glows(b) === glows(a) + 6;
    still(); world([[-1.5, 3, 4, 2, 3, 4, null, { run: "x1 z0" }], [2.5, 3, 4, 2, 3, 4]]); DF.setClass("tanker"); p = G.player; at(0.5, 0, -2, 0);
    cam.pitch = 0.25; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render();
    return all(c, { a: a.col.length, b: b.col.length, ga: glows(a), gb: glows(b) });`, "t68-stripe"),
  step("off", `
    const c = {};
    DF.setJump(false);
    try { world([WALL()]); midair("tanker", 0, 2, 5, Math.PI / 4); p.x = 1 - p.r; p.vx = 1; p.vz = p.cls.run; p.topV = p.cls.run; p.vy = 0;
      let caught = false; run(0.5, () => { caught = caught || p.state === "wall" || !!p.wall; }); c.none = !caught; }
    finally { DF.setJump(true); still(); }
    return all(c);`),
];
