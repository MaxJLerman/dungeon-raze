// The Obstacle Yard (docs/notes/height.md, "The Obstacle Yard"): the lane's axes turned
// into the map's for every piece, the Yard's shape, the doorways between it and the test
// world, falling stones, bobbing platforms, every class through its courses, what a step
// and a frame of it cost, and the dev menu's buttons for it.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t73.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t73-yard.png (the middle from the spawn), t73-stones.png and
// t73-bob.png (each course from its pad: the pool must read as lava at a glance, and every
// stone stand out from it; nothing may tell a stone that falls from one that holds),
// t73-lava.png (from out on the stones) and t73-doorway.png (it must read as a way through,
// and not as a door of t71-doors.png).
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

// stonesOf(k) is the rows of the stones course: the blocks of its box by how far out they begin, the start first and the end
// last. gapOf(a, b) is the way between two blocks' footprints. wayTo(to) is the doorway of the world to that one.
const K = COURSE + `
  const gapOf = (a, b) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.z0 - a.z1, a.z0 - b.z1, 0));
  const inBox = (k, b) => b.x0 >= k.box.x0 - 1e-9 && b.x1 <= k.box.x1 + 1e-9 && b.z0 >= k.box.z0 && b.z1 <= k.box.z1;
  const stonesOf = (k) => { const rows = new Map(); for (const b of w.blocks) if (inBox(k, b)) { const x = +(b.mv ? b.base.x0 : b.x0).toFixed(3); rows.set(x, [...(rows.get(x) || []), b]); } return [...rows].sort((a, b) => a[0] - b[0]).map((r) => r[1]); };
  const wayTo = (to) => w.ways.find((q) => q.to === to);
  const ids = (v) => v.courses.map((k) => k.id).join();
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
const look = (name, body, pitch) => ({
  ...step("look at " + name, `${body} cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: true };`, "t73-" + name),
  wait: 1500,
});

export default [
  step("the lane's axes", `
    // one of every piece in a lane that runs each of the four ways: played for 2.5 s and seen from the lane, all are the same
    const seen = {}, out = {}, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [fx, fz] of dirs) { const kit = DF.courseKit(), L = DF.courseLane(3, -5, fx, fz); let at_ = null;
      kit.course("x", "X", L, 40, 8, -3, (c, s) => {
        const G1 = { kind: "gun", every: 2, ph: 1, y: 1 };
        at_ = {
          stream: [c.add(6, 8, -1, 1, 1, 0, { kind: "stream", ax: "u", len: 12, v: 2, v1: 4 }), c.add(20, 18, 3, 5, 1, 0, { kind: "stream", ax: "u", len: -12, v: 3 }), c.add(10, 12, -6, -5, 1, 0, { kind: "stream", ax: "v", len: 9, v: 3, ph: 0.2 }), c.add(30, 32, 6, 7, 1, 0, { kind: "stream", ax: "v", len: -9, v: 3 })],
          sway: [c.add(24, 26, -1, 1, 1, 0, { ax: "u", amp: 2, per: 7, ph: 0.1 }), c.add(24, 26, 3, 5, 1, 0, { ax: "v", amp: -2, per: 7 }), c.add(24, 26, -5, -3, 1, 0, { ax: "y", amp: 2, per: 7, ph: 0.3 })],
          drop: [c.add(34, 35, 0, 2, 1, 0, { kind: "fall" }), c.add(36, 37, 0, 2, 1, 0, { kind: "door" })],
          haz: [c.hazard({ kind: "blade", u: 14, v: 2, y: 0, r: 0.7, wide: 3, axle: "v", mv: { kind: "stream", ax: "u", len: -8, v: 3 } }), c.hazard({ kind: "blade", u: 14, v: -2, y: 0, r: 0.7, wide: 2, axle: "u", mv: { ax: "v", amp: 2, per: 5 } }), c.hazard({ kind: "blade", u: 16, v: 4, y: 0, r: 0.5, wide: 1, axle: "u" }),
            c.hazard({ ...G1, shot: "arrow", u: 5, v: -7, yaw: 0 }), c.hazard({ ...G1, shot: "ball", u: 6, v: -7, yaw: Math.PI / 2 }), c.hazard({ ...G1, shot: "ball", u: 7, v: 7, yaw: -0.4 }),
            c.hazard({ kind: "wind", u0: 1, u1: 9, v0: -2, v1: 5, y0: -1, y1: 6, du: 1, dv: 0, ph: 0.25 }), c.hazard({ kind: "wind", u0: 1, u1: 9, v0: -2, v1: 5, y0: 10, y1: 16, du: 0, dv: -1, ph: 0.25 })] };
        c.go(25, 0, at_.sway[0], "walk"); c.go(25, -4, at_.sway[2], "walk"); c.go(11, -5.5, at_.stream[2], "walk");
        c.mark("x", 1, s, at_.sway[1], 22, "X", { by: at_.sway[1] }); });
      w = DF.courseWorld(kit, { half: 60, floor: -12, ceil: 40, kill: -3 }, { spawn: { x: 0, z: 0, y: 0 }, ways: [] }); DF.enterBlocks(w); DF.show("play"); p = G.player;
      const back = (x, z) => [(x - 3) * fx + (z + 5) * fz, -(x - 3) * fz + (z + 5) * fx], vec = (x, z) => [x * fx + z * fz, -x * fz + z * fx], r3 = (q) => q.map((v) => +(v + 1e-9).toFixed(3) + 0);
      const boxOf = (b) => { const [a, c] = back(b.x0, b.z0), [d, e] = back(b.x1, b.z1); return r3([Math.min(a, d), Math.max(a, d), Math.min(c, e), Math.max(c, e), b.y0, b.y1]); };
      const all_ = [...at_.stream, ...at_.sway, ...at_.drop], got = { start: all_.map((i) => boxOf(w.blocks[i])) };
      // a point of the way on a moving block is where the clock's 0 has put it, in the same spot on the block
      got.way = kit.courses[0].way.slice(1).map((q) => { const [a, b] = back(q.x, q.z), o = boxOf(w.blocks[q.b]); return r3([a - o[0], b - o[2], q.y - o[5]]); });
      // the gusts blow from 1.25 s: what each pushes a player in the air in its box
      const [gx, gz] = L.at(4, 1); at(gx, 2, gz); p.air = true; got.low = r3(vec(...DF.windPush(w, p, 1.25, 2.25))); at(gx, 12, gz); p.air = true; got.high = r3(vec(...DF.windPush(w, p, 1.25, 2.25)));
      const [ox, oz] = L.at(10, 1); at(ox, 2, oz); p.air = true; got.out = r3(vec(...DF.windPush(w, p, 1.25, 2.25)));
      const [sx, sz] = L.at(2, 0); at(sx, 0, sz); G.projs = []; const shots = [];
      for (let i = 0; i < 150; i++) { DF.blocksStep(w, 1 / 60); DF.hazardsStep(1 / 60); while (G.projs.length) { const q = G.projs.shift(); shots.push([q.kind, ...r3([...back(q.x, q.z), q.y, ...vec(q.vx, q.vz)])]); } }
      got.shots = shots; got.later = all_.map((i) => boxOf(w.blocks[i]));
      got.blades = at_.haz.slice(0, 3).map((i) => { const h = w.hazards[i], [a, b] = vec(h.axle === "x" ? 1 : 0, h.axle === "z" ? 1 : 0); return [...r3([...back(h.at.x, h.at.z), h.at.y]), Math.abs(a) > 0.5 ? "u" : "v"]; });
      got.mark = kit.courses[0].marks[0].speed; seen[fx + " " + fz] = JSON.stringify(got); out.one = got; }
    const first = seen["1 0"], c = Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v === first]));
    // and what is seen from the first lane is what was asked for
    const g = out.one, mid2 = (b) => [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2], gone = (i) => { const a = mid2(g.start[i]), b = mid2(g.later[i]); return [b[0] - a[0], b[1] - a[1]]; };
    c.streams = gone(0)[0] > 4 && near(gone(0)[1], 0) && near(gone(1)[0], -7.5, 0.02) && near(gone(2)[0], 0) && gone(2)[1] !== 0 && near(gone(3)[1], -7.5, 0.02);
    c.way = JSON.stringify(g.way) === JSON.stringify([[1, 1, 0], [1, 1, 0], [1, 0.5, 0]]);
    c.ph = near(g.start[2][2], -6 + 9 * 0.2, 0.02);
    c.drop = JSON.stringify(g.start.slice(7)) === JSON.stringify(g.later.slice(7));
    c.axles = g.blades.map((b) => b[3]).join() === "v,u,u" && near(g.blades[0][0], 14 - 7.5, 0.05);
    // each gun fires at 2 s: along u, toward -v (a quarter turn from u, to the left as yaws go), and 0.4 off u the other way
    c.shots = g.shots.length === 3 && near(g.shots[0][4], DF.GUN.arrow.v) && near(g.shots[0][5], 0) && near(g.shots[1][4], 0) && near(g.shots[1][5], -DF.GUN.ball.v) && near(g.shots[2][4], DF.GUN.ball.v * Math.cos(0.4)) && near(g.shots[2][5], DF.GUN.ball.v * Math.sin(0.4));
    c.wind = g.low[0] > 1 && g.low[1] === 0 && g.high[0] === 0 && g.high[1] < -1 && g.out[0] === 0 && g.out[1] === 0;
    return all(c, { g });`),
  step("the Yard", `
    const c = {}, out = {}; w = DF.genYard(); const Y = DF.YARD_LOOK, keys = Object.keys(DF.blockWorld({}));
    c.shape = keys.every((k) => k in w) && JSON.stringify(Object.keys(DF.genCourse())) === JSON.stringify(Object.keys(w));
    c.order = ids(w) === YARD.join(); out.ids = ids(w);
    const m = w.blocks[0]; c.middle = m.x0 === -Y.mid && m.x1 === Y.mid && m.z0 === -40 && m.z1 === 40 && m.y1 === 0 && w.midKill === Y.kill && w.floorAt(0, 0) === Y.floor;
    // each course in its lane toward +x, none of it on the -x side, and all of it inside the world
    const Z = { corridor: -30, stones: -14, bridge: 0, maze: 16, bob: 32 };
    c.lanes = w.courses.every((k) => k.pad.z === Z[k.id] && k.pad.x === Y.mid + 2 && k.pad.y === 0 && k.kill === Y.kill && k.box.x0 === Y.mid && k.box.x1 < Y.half - 1);
    c.empty = w.blocks.every((b) => b.x0 >= -Y.mid) && w.labels.every((l) => l.x >= -Y.mid);
    // every way's point is on its block as it is at the clock's 0, and none of it is within a body of the pool
    c.ways = w.courses.every((k) => k.way.length > 2 && k.way.every((q) => { const b = w.blocks[q.b]; return near(q.y, b.y1, 1e-6) && q.x >= b.x0 && q.x <= b.x1 && q.z >= b.z0 && q.z <= b.z1; }));
    c.over = w.courses.every((k) => w.blocks.filter((b) => inBox(k, b)).every((b) => b.y1 > k.kill + 1 && (b.mv && b.mv.kind ? true : b.y0 - (b.mv ? b.mv.amp : 0) > k.kill)));
    // a sink of every stone is under the kill height, so nobody is left riding one
    c.sinks = DF.FALLER.depth > -Y.kill && -DF.FALLER.depth - 1 > Y.floor;
    c.lava = ["stones", "bob"].every((id) => DF.courseOf(w, id).lava === true);
    const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
    c.apart = w.courses.every((k, i) => !meet(k.box, m) && w.courses.every((q, j) => i === j || !meet(k.box, q.box)));
    c.holds = w.courses.every((k) => w.blocks.slice(1).every((b) => !meet(k.box, b) || inBox(k, b)));
    // signed: its name over each pad, and each size beside what it is of, as wide as it says
    const NAMES = { corridor: "1 Rushing corridor", stones: "2 Falling stones", bridge: "3 Swaying bridge", maze: "4 Door maze", bob: "5 Bobbing platforms" };
    c.names = w.courses.every((k) => k.name === NAMES[k.id] && w.labels.some((l) => l.text === k.name && Math.hypot(l.x - k.pad.x, l.z - k.pad.z) < 0.1));
    const ms = w.courses.flatMap((k) => k.marks); out.marks = ms.map((q) => q.kind + " " + q.size);
    c.marks = ms.length >= 3 && ms.every((q) => near(w.blocks[q.b].x0 - w.blocks[q.a].x1, q.size, 1e-6) && w.labels.some((l) => Math.hypot(l.x - q.x, l.y - q.y, l.z - q.z) <= 2 && l.text.includes(String(q.size))));
    // both worlds' doorways: on the middle, signed, out of reach of every pad and of where the player starts
    for (const v of [w, DF.genCourse()]) { const id = v === w ? "yard" : "course", q = v.ways[0], far_ = (o) => Math.hypot(o.x - q.x, o.z - q.z);
      c[id + " way"] = v.ways.length === 1 && q.to === (v === w ? "course" : "yard") && q.y === 0 && DF.supportAt(v, q.x, q.z, q.y).b === v.blocks[0] && v.labels.some((l) => l.text === q.text && Math.hypot(l.x - q.x, l.z - q.z) < 0.1);
      c[id + " reach"] = far_(v.spawn) >= 3 && v.courses.every((k) => far_(k.pad) > 2) && v.blocks.every((b) => !b.pad || DF.blockFar(b, q.x, q.z) > 2); }
    const tw = DF.genCourse().ways[0]; c.at = tw.x === 0 && tw.z === -8;
    return all(c, out);`),
  step("doorways", `
    const c = {}, out = {}, atSpawn = () => Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) < 0.3 && p.y === 0 && !p.air;
    // walked to from where the player is until the world changes, or not in n steps
    const walk = (q, n = 900) => { const from = G.world; let i = 0; while (G.world === from && i++ < n) { still(); cam.yaw = Math.atan2(q.x - p.x, q.z - p.z); down("fwd"); step(); cur(); } return i; };
    course(null); const test = ids(w); p.hp = 5; out.in = walk(wayTo("yard")); c.yard = ids(w) === YARD.join() && atSpawn() && G.zone === "course" && G.course.at === null && p.hp === p.maxHp;
    // the key still held, they walk on from there, and standing there changes nothing
    const yard = w; out.gone = [p.x, p.z]; run(2); cur(); c.on = G.world === yard && G.player === p; still(); run(1); c["on still"] = G.world === yard && G.player === p;
    DF.courseReset(); cur(); run(2); c.stays = G.world === yard && atSpawn();
    out.back = walk(wayTo("course")); c.back = ids(w) === test && atSpawn(); const there = w; run(1.5); cur(); still(); run(1); c.there = G.world === there && G.player === p;
    // not in the air, over it or as they leave the ground in it, nor up on a block over it, and only within 1 m of it
    const q = wayTo("yard"); w.blocks.push(...DF.makeBlocks([[q.x, 2, q.z, 3, 0.5, 3]])); at(q.x, 2, q.z); run(0.5); c.above = G.world === there && p.y === 2; w.blocks.pop();
    at(q.x, 0, q.z); p.air = true; p.vy = 7; step(); c.leaving = G.world === there; at(q.x, 1.2, q.z); p.air = true; step(); step(); c.air = G.world === there; run(1); c.landed = G.world !== there;
    course(null); const a = w, d = wayTo("yard"); at(d.x + 1.05, 0, d.z); run(0.5); c.beside = G.world === a; at(d.x + 0.95, 0, d.z); step(); step(); c.within = G.world !== a; cur();
    // a death and a fall there start the player over in the same world
    at(0, 0, 0); step(); const y = G.world; DF.respawn(); cur(); c.death = G.world === y && atSpawn(); at(-9, 1, 0); run(3); cur(); c.fall = G.world === y && atSpawn();
    // a course opened by its id, and an id or a world that is not one
    c.by = course("bob", "yard").id === "bob" && atPad(DF.courseOf(w, "bob")) && G.course.at === "bob"; course("tower", "yard"); c.other = ids(w) === YARD.join() && G.course.at === null && atSpawn();
    DF.enterHub(); c.hall = G.course === null && !G.world.ways;
    return all(c, out);`),
  step("doorways with the way back held", `
    // both doorways are straight behind where the player starts, so one who backs into a doorway arrives still backing toward the
    // next. A doorway acts again only once the move has been let go, whatever it is made with
    const c = {}, out = {}, WAYS = {
      keys: { hold: () => down("back"), free: () => up("back") },
      touch: { hold: () => Object.assign(DF.TOUCH.move, { x: 0, y: -1, mag: 1 }), free: () => Object.assign(DF.TOUCH.move, { x: 0, y: 0, mag: 0 }) },
      pad: { hold: () => pad(1), free: () => pad(0), end: () => { Object.defineProperty(navigator, "getGamepads", was); DF.PAD.poll(1 / 60); DF.PAD.setActive(false); } } };
    const was = Object.getOwnPropertyDescriptor(navigator, "getGamepads") || { configurable: true, writable: true, value: () => [] };
    // a faked controller, its left stick pulled back by y, read by the game's own poll
    const pad = (y) => { const g = { id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", index: 0, connected: true, mapping: "standard", timestamp: performance.now(), buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), axes: [0, y, 0, 0] };
      Object.defineProperty(navigator, "getGamepads", { configurable: true, writable: true, value: () => [g] }); };
    // s seconds of play with the controller and the camera read too: the clock at each change of world
    const play = (s, poll) => { const at_ = []; let v = G.world; for (let i = 0; i < s * 60; i++) { if (poll) DF.PAD.poll(1 / 60); step(); DF.camUpdate(1 / 60); if (G.world !== v) { v = G.world; at_.push(+(i / 60).toFixed(2)); } } cur(); return at_; };
    // in 5 s they also back off the edge behind the doorway and may start over at a course's pad beside it, so the second way back
    // begins at the spawn again, with the same world and the same player
    for (const [name, m] of Object.entries(WAYS)) for (const from of ["course", "yard"]) { const poll = name === "pad", key = name + " " + from; course(null, from);
      m.hold(); const a = play(5, poll); m.free(); const idle = play(3, poll); at(w.spawn.x, 0, w.spawn.z, w.spawnYaw); m.hold(); const b = play(5, poll); m.free(); const rest = play(3, poll); if (m.end) m.end();
      out[key] = [a, b]; c[key] = a.length === 1 && b.length === 1 && idle.length === 0 && rest.length === 0 && (from === "yard") === (ids(w) === YARD.join()); }
    // it stays so when they start over with it still held, and letting go in a doorway is enough to go through
    course(null); down("back"); c.came = play(2).length === 1; DF.courseReset(); c.over = play(2).length === 0; const q = w.ways[0]; at(q.x, 0, q.z); step(); const v = G.world; c.held = v === w; up("back"); step(); c.free = G.world !== v;
    // one who opened the world from a menu, or started over there, with the move held already is not kept from it
    for (const again of [false, true]) { course(null, "yard"); down("back"); if (again) DF.courseReset(); cur(); c["menu " + again] = play(2).length === 1; }
    still(); return all(c, out);`),
  step("stones", `
    const c = {}, out = {}, k = course("stones", "yard"), rows = stonesOf(k), start = rows[0], end = rows[rows.length - 1], mids = rows.slice(1, -1);
    c.rows = mids.length >= 5 && start.length === 1 && end.length === 1; out.rows = mids.map((r) => r.sort((a, b) => a.z0 - b.z0).map((b) => (b.mv ? "x" : "O")).join(""));
    c.some = mids.every((r) => r.some((b) => b.mv)); c.kind = mids.flat().every((b) => !b.mv || b.mv.kind === "fall");
    // from one that holds to one that holds, by a jump of 2.5 m at most
    let from = start; out.gaps = []; c.reach = [...mids, end].every((r) => { const next = r.filter((b) => !b.mv && from.some((a) => gapOf(a, b) <= 2.5 + 1e-9)); out.gaps.push(+Math.min(...r.filter((b) => !b.mv).flatMap((b) => from.map((a) => gapOf(a, b)))).toFixed(2)); from = next; return next.length > 0; });
    c.apart = rows.every((r, i) => !i || r.every((b) => { const g = b.x0 - rows[i - 1][0].x1; return g >= 1.5 - 1e-9 && g <= 2.5 + 1e-9; }));
    // nothing but how it moves, and where it is, tells one that falls from one that holds
    const plain = ({ mv, base, began, x0, x1, z0, z1, ...b }) => JSON.stringify({ ...b, w: +(x1 - x0).toFixed(6), d: +(z1 - z0).toFixed(6) });
    c.alike = new Set(mids.flat().map(plain)).size === 1; out.one = plain(mids[0][0]);
    // stood still on, each that falls starts the course over and each that holds does not
    out.over = []; c.each = mids.flat().every((b) => { DF.courseReset(); const me = cur(), [x, z] = mid(b); at(x, b.y1, z); let n = -1; run(3, (i) => { if (G.player !== me) { n = i; return false; } }); cur(); out.over.push(n); return b.mv ? n > 60 && n < 120 && atPad(k) && b.began === null && b.y1 === 0 : n === -1 && p === me && p.on === b; });
    return all(c, out);`),
  step("bob", `
    const c = {}, out = {}, k = course("bob", "yard"), B = w.blocks.filter((b) => inBox(k, b) && b.mv), TOP = 2.5;
    c.size = B.length === 3 && B.every((b) => near(b.x1 - b.x0, 5) && b.mv.ax === "y" && Math.abs(b.mv.amp) === 2.5 && b.mv.per === 6) && near(B[1].x0 - B[0].x1, 7) && near(B[2].x0 - B[1].x1, 7);
    run(4, () => { if (!near(B[0].y1 + B[1].y1, B[1].y1 + B[2].y1, 1e-6) || !near(B[0].y1 - TOP, TOP - B[1].y1, 1e-6)) c.opposite = false; return true; }); c.opposite = c.opposite !== false;
    // a sprint jump from platform i to the next, made at its very edge at the clock t, from a run already at full speed: how far
    // in from the near edge they land on their feet (from the edge of the block to their middle), "hands" if they caught it, or "fell"
    const leap = (cls, t, i = 0) => { course("bob", "yard"); DF.setClass(cls); p = G.player; w = G.world; const bs = w.blocks.filter((b) => inBox(DF.courseOf(w, "bob"), b) && b.mv), a = bs[i], b = bs[i + 1], z = mid(a)[1], v = p.cls.run;
      const lead = 0.5; run(t - lead); const me = p; at(a.x1 + 0.1 - v * lead, a.y1, z, Math.PI / 2); p.vx = v; p.state = "free"; p.on = a; down("fwd"); down("sprint");
      let got = "fell", jumped = null; run(4, () => { if (G.player !== me) return false; if (jumped === null && !p.air && p.x >= a.x1 + 0.1 - v / 60) { tap("jump"); jumped = { t: +w.blockT.toFixed(2), from: +(p.x - a.x1).toFixed(2), up: +(a.y1 - b.y1).toFixed(2) }; }
        else if (jumped && p.state === "hang") { got = "hands"; return false; } else if (jumped && !p.air && p.on === b) { got = +(p.x - b.x0).toFixed(2); return false; } });
      still(); return { got, ...jumped }; };
    // the first is at its lowest at 1.5 s and its highest at 4.5, level at 3 on the way up and at 6 on the way down
    const low = {}; for (const cls of Object.keys(DF.CLASSES)) { const r = leap(cls, 7.5); low[cls] = r.got; c["low " + cls] = r.got === "fell" && r.up < -4.8; } out.low = low;
    const hi = leap("tanker", 4.5); out.high = hi; c.high = typeof hi.got === "number" && hi.got >= 0.5 && hi.up > 4.8; const hi2 = leap("tanker", 7.5, 1); out.high2 = hi2; c.high2 = typeof hi2.got === "number" && hi2.got >= 0.5;
    // from level, with the one stood on going down, and from a still block to another level with it: never, by the hands neither
    const down_ = leap("tanker", 6); out.levelDown = down_; c.level = down_.got === "fell" && Math.abs(down_.up) < 0.4;
    const still2 = () => { still(); const g = B[1].x0 - B[0].x1; world([[0, 5, 0, 10, 1, 4], [5 + g + 5, 5, 0, 10, 1, 4]]); DF.setClass("tanker"); p = G.player; at(-4, 5, 0, Math.PI / 2); down("fwd"); down("sprint"); let got = "fell", top = 0;
      run(5, () => { top = Math.max(top, p.y); if (!p.air && p.x > 5.1 - p.cls.run / 60 && p.x < 6) tap("jump"); if (p.state === "hang") { got = "hands"; return false; } if (p.x > 8 && !p.air && p.y === 5) { got = "landed"; return false; } return p.y > 0.5; }); still(); return top > 6.2 ? got : "no jump"; };
    out.levelStill = still2(); c["level still"] = out.levelStill === "fell";
    // told, not judged: level on the way up a block adds its own 2.6 m/s to the jump (tryJump), so it lands. When a jump works, by the
    // clock: level at 3, highest at 4.5
    out.when = {}; for (let t = 1.5; t <= 6.01; t += 0.25) out.when[t] = leap("tanker", t).got;
    DF.setClass("tanker"); cur();
    return all(c, out);`),
  step("every class", `
    const c = {}, out = {};
    for (const cls of Object.keys(DF.CLASSES)) for (const id of YARD) { const r = drive(cls, id, null, "yard"); c[cls + " " + id] = r.ok && r.resets === 0; out[cls + " " + id] = r.why || +r.t.toFixed(1); }
    return all(c, out);`),
  step("cost", `
    // a step of the game and the camera in each course of the Yard, and of the test world beside it, walked along its way; and what a
    // frame draws from its pad and from the middle, the player's figure in it (reported, not judged)
    const out = {};
    for (const [world, list] of [["yard", YARD], ["course", ["gaps", "movers", "tower"]]]) {
      const frame = () => { for (let j = 0; j < 120; j++) DF.camUpdate(1 / 60); DF.render(); const s = DF.R.stats; return { draws: s.draws, tris: Math.round(s.tris) }; };
      course(null, world); out[world + " middle"] = frame();
      for (const id of list) { const k = course(id, world), pad = frame(); let n = 0, t = 0, most = 0;
        for (let i = 0; i + 1 < k.way.length; i++) { const a = k.way[i], b = k.way[i + 1]; DF.courseReset(); cur(); at(a.x, a.y, a.z, Math.atan2(b.x - a.x, b.z - a.z)); down("fwd");
          for (let j = 0; j < 20; j++) { const t0 = performance.now(); DF.update(1 / 60); DF.camUpdate(1 / 60); const d = performance.now() - t0; t += d; n++; most = Math.max(most, d); } still(); }
        out[world + " " + id] = { mean: +(t / n).toFixed(3), most: +most.toFixed(2), ...pad }; } }
    return { pass: true, ...out };`),
  step("the dev menu", `
    // a button for the Yard and one for each course it has, by its name, and none for a course it does not have
    const c = {}, bs = [...document.querySelectorAll('[data-dev-world="yard"]')], names = DF.genYard().courses.map((k) => k.name);
    c.all = JSON.stringify(bs.map((b) => b.textContent)) === JSON.stringify(["Obstacle Yard", ...names]);
    bs[0].click(); cur(); c.yard = ids(w) === YARD.join() && G.course.at === null && G.state === "play";
    for (const [i, id] of YARD.entries()) { bs[i + 1].click(); cur(); c[id] = G.course.at === id && atPad(DF.courseOf(w, id)); }
    const t = document.querySelector('[data-dev-course="tower"]'); t.click(); cur(); c.test = G.course.at === "tower" && ids(w) !== YARD.join();
    return all(c);`),
  look("yard", `course(null, "yard");`, 0.3),
  look("stones", `course("stones", "yard");`, 0.35),
  look("lava", `const k = course("stones", "yard"), q = k.way[4], n = k.way[5]; at(q.x, q.y, q.z, Math.atan2(n.x - q.x, n.z - q.z));`, 0.5),
  look("bob", `course("bob", "yard"); run(3.9);`, 0.35),
  look("doorway", `course(null); at(0, 0, -2.5, Math.PI);`, 0.2),
];
