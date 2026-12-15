// The Obstacle Yard (docs/notes/height.md, "The Obstacle Yard"): the lane's axes turned
// into the map's for every piece, the Yard's shape, the doorways between it and the test
// world, the rushing corridor (its walls and hiding places, blades and arrows, rollers),
// falling stones, the swaying bridge (its gusts and its cannons), the door maze (its ways,
// its foes, its doors' looks), bobbing platforms, every class through its courses, what a
// step and a frame of it cost, and the dev menu's buttons for it.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t73.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t73-yard.png (the middle from the spawn), t73-stones.png and
// t73-bob.png (each course from its pad: the pool must read as lava at a glance, and every
// stone stand out from it; nothing may tell a stone that falls from one that holds),
// t73-corridor.png (from its pad: the gate at the far end, a bump or a wall coming),
// t73-corridor-alcove.png (in an alcove: the wall must be seen as it comes, and told from
// the corridor), t73-corridor-front.png (8 m before the wall: chevrons down its front),
// t73-corridor-run.png (along the wall, the rollers under it), t73-bridge.png (from its pad:
// five planks out of line, a cannon on each side), t73-bridge-gust.png (out on it: the gust
// seen, and which way it blows), t73-maze.png (from its pad: one door in a front of walls),
// t73-maze-room.png (in the way in: the first door down, the next one ahead), t73-maze-fork.png (the
// third room on: one way ahead and one to the left, the camera behind through the doorway), t73-lava.png (from out on
// the stones) and t73-doorway.png (it must read as a way through,
// and not as a door of t71-doors.png).
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

// stonesOf(k) is the rows of the stones course: the blocks of its box by how far out they begin, the start first and the end
// last. gapOf(a, b) is the way between two blocks' footprints. wayTo(to) is the doorway of the world to that one.
const K = COURSE + `
  const gapOf = (a, b) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.z0 - a.z1, a.z0 - b.z1, 0));
  const inBox = (k, b) => b.x0 >= k.box.x0 - 1e-9 && b.x1 <= k.box.x1 + 1e-9 && b.z0 >= k.box.z0 && b.z1 <= k.box.z1;
  const stonesOf = (k) => { const rows = new Map(); for (const b of w.blocks) if (inBox(k, b) && b.y1 < 1) { const x = +(b.mv ? b.base.x0 : b.x0).toFixed(3); rows.set(x, [...(rows.get(x) || []), b]); } return [...rows].sort((a, b) => a[0] - b[0]).map((r) => r[1]); };
  const wayTo = (to) => w.ways.find((q) => q.to === to);
  // the corridor (the Yard's, its lane along +x): U() and V() are where the player is in its lane, and pose puts a fresh player at (u, v) there, looking
  // down it, with its clock at t. HIDES are its four hiding places and LANDS its two landings, as points of its way; rollers() its three, the lead first.
  const X0 = 6, Z0 = -30, U = () => p.x - X0, V = () => p.z - Z0, hidesOf = (k) => k.way.slice(2, 6), landsOf = (k) => k.way.slice(6, 8);
  const pose = (t, u, v, y = 0) => { still(); DF.courseReset(); cur(); run(t); at(X0 + u, y, Z0 + v, Math.PI / 2); p.state = "free"; return p; };
  const rollers = () => w.hazards.filter((h) => h.kind === "blade" && h.wide > 3).reverse();
  // mazeOf(k) is the maze read from its blocks alone: rooms[r][c], r out along the lane from the pad and c across it, each { x, z, r, c, doors }, doors by way ("out", "in", "low", "high": on,
  // back, toward -z, toward +z) what stands in the middle of that side, { b, kind, to }: "real", "fake", "wall" or "open", and the room beyond (null outside). posts are the rooms its foes stand in
  const mazeOf = (k) => { const x0 = 15, z0 = 12, rooms = []; for (let r = 0; r < 5; r++) rooms.push([0, 1, 2].map((c) => ({ x: x0 + 4 * r, z: z0 + 4 * c, r, c, doors: {} })));
    for (const q of rooms.flat()) for (const [way, dr, dc] of [["out", 1, 0], ["in", -1, 0], ["low", 0, -1], ["high", 0, 1]]) { const x = q.x + 2 * dr, z = q.z + 2 * dc, b = w.blocks.find((o) => (o.mv ? o.base.y0 : o.y0) + 3 < 3.5 && (o.mv ? o.mv.top : o.y1) > 1 && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) || null;
      q.doors[way] = { b, kind: b ? b.door || "wall" : "open", to: (rooms[q.r + dr] || [])[q.c + dc] || null }; }
    return { rooms, start: rooms[0][1], all: rooms.flat(), posts: k.foes.map((f) => rooms.flat().find((q) => Math.abs(f.x - q.x) < 1.8 && Math.abs(f.z - q.z) < 1.8)) }; };
  // the rooms got to from the room from through real doors alone, none of but, in order of how many doors it takes, as a Map from each to the one before it
  const reach = (from, but = []) => { const was = new Map([[from, null]]); for (const q of was.keys()) for (const d of Object.values(q.doors)) if (d.kind === "real" && d.to && !was.has(d.to) && !but.includes(d.to)) was.set(d.to, q); return was; };
  // walked to each of the points in turn with the camera behind, as one who plays
  const goTo = (list) => { for (const a of list) for (let i = 0; i < 600 && Math.hypot(a.x - p.x, a.z - p.z) > 0.25; i++) { still(); const d = Math.atan2(a.x - p.x, a.z - p.z) - cam.yaw, t = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += Math.sign(t) * Math.min(Math.abs(t), 0.05); if (Math.abs(t) < 0.4) down("fwd"); step(); DF.camUpdate(1 / 60); } still(); };
  const ALL = Object.keys(DF.CLASSES), as = (cls) => { DF.setClass(cls); return course("corridor", "yard"); };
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
    c.over = w.courses.every((k) => w.blocks.filter((b) => inBox(k, b)).every((b) => b.y1 > k.kill + 1 - 1e-9 && ((b.mv && b.mv.kind) || k.id === "corridor" || (!b.mv && (k.id === "bridge" || k.id === "maze" || b.y1 > 8)) ? true : b.y0 - (b.mv ? b.mv.amp : 0) > k.kill)));
    // (the corridor's goes down into it, to hide what sinks into its floor, and so does the maze's, and what the bridge's cannons stand on)
    const deep = Math.max(...w.blocks.filter((b) => inBox(DF.courseOf(w, "corridor"), b) && b.mv).map((b) => b.mv.deep)), fl = w.blocks.filter((b) => inBox(DF.courseOf(w, "corridor"), b) && !b.mv && b.y1 === 0 && b.x0 >= 10 && b.x1 - b.x0 > 1);
    c.hides = deep > 4 && fl.length > 5 && fl.every((b) => b.y0 < -deep);
    // a sink of every stone is under the kill height, so nobody is left riding one
    c.sinks = DF.FALLER.depth > -Y.kill && -DF.FALLER.depth - 1 > Y.floor;
    c.lava = YARD.every((id) => DF.courseOf(w, id).lava === true);
    const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
    c.apart = w.courses.every((k, i) => !meet(k.box, m) && w.courses.every((q, j) => i === j || !meet(k.box, q.box)));
    c.holds = w.courses.every((k) => w.blocks.slice(1).every((b) => !meet(k.box, b) || inBox(k, b)));
    // signed: its name over each pad, and each size beside what it is of, as wide as it says
    const NAMES = { corridor: "1 Rushing corridor", stones: "2 Falling stones", bridge: "3 Swaying bridge", maze: "4 Door maze", bob: "5 Bobbing platforms" };
    c.names = w.courses.every((k) => k.name === NAMES[k.id] && w.labels.some((l) => l.text === k.name && Math.hypot(l.x - k.pad.x, l.z - k.pad.z) < 0.1));
    const ms = w.courses.flatMap((k) => k.marks); out.marks = ms.map((q) => q.kind + " " + q.size);
    c.marks = ms.length >= 3 && ms.every((q) => near(w.blocks[q.b].x0 - w.blocks[q.a].x1, q.size, 1e-6) && w.labels.some((l) => Math.hypot(l.x - q.x, l.y - q.y, l.z - q.z) <= 2 && l.text.includes(String(q.size))));
    // both worlds' doorways: on the middle, signed, out of reach of every pad and of where the player starts
    // the Yard has one doorway, to the test world; the test world has two, to the Yard and then to the Lava Tower (t75)
    for (const v of [w, DF.genCourse()]) { const id = v === w ? "yard" : "course", to = v === w ? ["course"] : ["yard", "tower"];
      c[id + " way"] = v.ways.length === to.length && v.ways.every((q, i) => q.to === to[i] && q.y === 0 && DF.supportAt(v, q.x, q.z, q.y).b === v.blocks[0] && v.labels.some((l) => l.text === q.text && Math.hypot(l.x - q.x, l.z - q.z) < 0.1));
      c[id + " reach"] = v.ways.every((q) => { const far_ = (o) => Math.hypot(o.x - q.x, o.z - q.z); return far_(v.spawn) >= 3 && v.courses.every((k) => far_(k.pad) > 2) && v.blocks.every((b) => !b.pad || DF.blockFar(b, q.x, q.z) > 2); }); }
    const tw = DF.genCourse().ways; c.at = tw[0].x === 0 && tw[0].z === -8 && tw[1].x === 0 && tw[1].z === 8;
    return all(c, out);`),
  step("doorways", `
    const c = {}, out = {}, atSpawn = () => Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) < 0.3 && p.y === 0 && !p.air;
    // walked to from where the player is until the world changes, or not in n steps
    const walk = (q, n = 900) => { const from = G.world; let i = 0; while (G.world === from && i++ < n) { still(); cam.yaw = Math.atan2(q.x - p.x, q.z - p.z); down("fwd"); step(); cur(); } return i; };
    course(null); const test = ids(w); p.hp = 5; out.in = walk(wayTo("yard")); c.yard = ids(w) === YARD.join() && atSpawn() && G.zone === "course" && G.course.at === null && p.hp === p.maxHp;
    // the key still held, they walk on from there, and standing there changes nothing
    const yard = w; out.gone = [p.x, p.z]; run(2); cur(); c.on = G.world === yard && G.player === p; still(); run(1); c["on still"] = G.world === yard && G.player === p;
    DF.courseReset(); cur(); run(2); c.stays = G.world === yard && atSpawn();
    out.back = walk(wayTo("course")); c.back = ids(w) === test && atSpawn(); const there = w;
    // no key held, as straight on from the spawn is the doorway to the Lava Tower, 8 m ahead (t75): they stand there, and no doorway takes them
    still(); run(1.5); cur(); run(1); c.there = G.world === there && G.player === p;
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
  step("walls and bumps", `
    const c = {}, out = {}, k = as("tanker"), full = walls()[0], T = 24 * Math.log(7 / 4) / 3, hides = hidesOf(k), land = landsOf(k)[0]; out.turn = T;
    const str = w.blocks.filter((b) => b.mv && b.mv.kind === "stream" && b.z1 - b.z0 > 4.9 && b.x1 - b.x0 === 1);
    c.one = walls().length === 1 && str.length === 3 && str.every((b, i) => b.mv.len === -24 && b.mv.v === 4 && b.mv.v1 === 7 && near(b.mv.ph, i / 3) && b.mv.high === (i ? 0.8 : 4.5));
    // where the wall stands at its full height there is no room for a body from side to side, but in a hiding place, and its top is out of reach from a bump
    let seen = 0; c.room = true; for (let t = 0; t < T; t += 0.05) { pose(t, 2, 0); if (full.y1 < 4.5) continue; for (let v = -2.5; v <= 2.501; v += 0.1) { const x = (full.x0 + full.x1) / 2, inPit = DF.supportAt(w, x, Z0 + v, 0.01).y < -1; seen++; if (!inPit && DF.roomAt(w, x, Z0 + v, 0, p.r, J.body)) c.room = false; } }
    c.seen = seen > 1000; c.over = full.mv.high > 0.8 + J.h + J.reach; out.seen = seen;
    // every hiding place holds every class for two turns, and one is at most 6 m from the next, from the start block's end to the landing's near edge
    c.hold = ALL.every((cls) => { as(cls); return hides.every((h) => { const me = pose(0.01, h.x - X0, h.z - Z0, h.y); c.hid = c.hid !== false && hidden(); run(2 * T); return G.player === me && p.x === h.x && p.z === h.z && near(p.y, h.y) && p.state === "free"; }); });
    as("tanker"); const line = [X0 + 3.5, ...hides.map((h) => h.x), w.blocks[land.b].x0]; out.apart = line.slice(1).map((x, i) => +(x - line[i]).toFixed(2)); c.apart = out.apart.every((d) => d > 0 && d <= 6); c.sides = hides.slice(1).every((h, i) => Math.sign(h.z - Z0) === (i % 2 ? 1 : -1)) && hides[0].y === -2;
    // one who stands still is carried to the start on their feet, with room all the way (but for the step in which they tip over the pit's lip); on the pit's side they are dropped into it and let by
    out.still = []; c.still = true; for (const v of [0, -1.4, 0.2, 1.5, 2.05]) for (const u of [5, 8, 14, 21, 26]) for (const t of [0.01, 1.2, 2.4]) { if (v > 0.4 && u === 8) continue; const me = pose(t, u, v); let bad = 0; run(2 * T, (i) => { if (G.player !== me) return false; if (i > 5 && !(p.air && p.y > -0.02) && !DF.roomAt(w, p.x, p.z, p.y, p.r - 0.1, J.body)) bad++; });
      const end = G.player !== me ? "over" : U() < 4 && U() > 2.8 && p.y === 0 ? "start" : p.y === -2 && hidden() ? "pit" : "lost", want = v > 0.4 && u > 10 ? "pit" : "start"; if (end !== want || bad || p.air) { c.still = false; out.still.push([v, u, t, end, bad]); } }
    // what comes up out of the slot lifts nobody over the rest: a jump over it at any moment, Jump pressed all the way, ends short of the landing, on it, a jump's way past it at most, or in the lava
    quiet(() => { let top = 0, far_ = 0; out.slot = ""; for (let t = 0.01; t < T; t += 0.1) { const me = pose(t, 25, 0); let j = false, hi = 0, f = 0; run(5, (i) => { if (G.player !== me) return false; hi = Math.max(hi, p.y); f = Math.max(f, U()); cam.yaw = Math.PI / 2; down("fwd"); if (!j && U() > 26.5) { tap("jump"); j = true; } else if (j && i % 5 === 0) tap("jump"); return !(p.x > land.x - 1 && !p.air); }); still(); top = Math.max(top, hi); far_ = Math.max(far_, f); out.slot += G.player !== me ? "x" : U() > 29.4 ? "#" : "b"; } out.top = top; out.far = far_; });
    c.lift = out.top > 4 && out.top < 5 && out.far < 34.5; c.land = /#/.test(out.slot);
    // one who rides the wall and jumps off its top, any way and from either side, gets no hold and nothing to stand on over the floor
    quiet(() => { out.ride = { n: 0, top: 0, up: [] }; for (const cls of ALL) { as(cls); for (let t = 0.3; t < 3.4; t += 0.3) for (const [yaw, v] of [[Math.PI, -1.9], [0, 1.9], [Math.PI / 2, 0], [-Math.PI / 2, 0]]) { const me = pose(t, 2, 0), b = walls()[0]; if (b.y1 < 4.5) continue; at((b.x0 + b.x1) / 2, b.y1, Z0 + v); p.state = "free"; run(0.06); out.ride.n++;
      run(4, (i) => { if (G.player !== me) return false; out.ride.top = Math.max(out.ride.top, p.y); if ((p.state === "hang" && p.y > 1.4) || (!p.air && p.on && !p.on.mv && p.y > 0.1)) { out.ride.up.push([cls, +U().toFixed(1), +V().toFixed(1), +p.y.toFixed(2)]); return false; } still(); cam.yaw = yaw; down("fwd"); down("sprint"); if (i % 8 === 0) tap("jump"); }); still(); } } });
    as("tanker"); c.ride = out.ride.n > 200 && out.ride.top > 5.5 && out.ride.up.length === 0;
    return all(c, out);`),
  step("a way between", `
    // each leg sprinted from its point at every 0.05 s of a turn, the bumps jumped (openings, lib/course.mjs): "#" is in the next place with no block of the stream, wall
    // or bump, having touched them on the way ("b" if one did, "x" started over). 0.3 s to spare is a departure that works still when made up to 0.3 s late
    const c = {}, out = {}, k = as("tanker");
    for (let i = 1; i <= 5; i++) { const s = openings(k, i), best = Math.min(s.length, Math.max(...(s + s).split(/[^#]+/).map((q) => q.length))); out[i] = s; out["spare " + i] = +((best - 1) * 0.05).toFixed(2); c["leg " + i] = best >= 7; }
    return all(c, out);`),
  step("blades and arrows", `
    const c = {}, out = {}, k = as("tanker"), [one, two] = landsOf(k).map((q) => w.blocks[q.b]), u0 = one.x1 - X0, u1 = two.x0 - X0, UE = w.blocks[k.way[8].b].x0 - X0, BL = w.hazards.filter((h) => h.kind === "blade" && h.wide < 1), GN = w.hazards.filter((h) => h.kind === "gun" && h.shot === "arrow");
    c.three = u1 - u0 === 10 && BL.length === 3 && new Set(BL.map((h) => h.z)).size === 3 && new Set(BL.map((h) => h.mv.ph)).size === 3 && BL.every((h) => h.r === 0.7); c.guns = GN.length === 2 && GN.every((h) => h.ph * h.every >= DF.GUN.arrow.warn);
    // standing still anywhere in it is hit in 6 s, and nowhere on a landing in two turns of everything, the end and the pad neither
    let worst = 0; c.hit = true; for (let u = u0 + 0.05; u < u1; u += 0.15) for (const v of [-2.05, -1.25, -0.84, 0, 0.84, 1.25, 2.05]) { pose(0.01, u, v); let t = -1; run(6, (i) => { if (p.state === "hit") { t = i / 60; return false; } }); if (t < 0) c.hit = false; worst = Math.max(worst, t); } out.worst = worst;
    out.unsafe = []; for (const [a, b] of [[one.x0 - X0, u0], [u1, two.x1 - X0], [UE, UE + 5], [0.3, 3.3]]) for (let i = 0; i <= 8; i++) for (const v of [-2, -0.8, 0, 0.8, 2]) { const u = a + ((b - a) * i) / 8, me = pose(0.01, u, v), x = p.x; let h = false; run(9.2, () => { if (p.state === "hit") h = true; return G.player === me; }); if (h || G.player !== me || p.x !== x || p.air) out.unsafe.push([+u.toFixed(2), v]); } c.safe = out.unsafe.length === 0;
    // it can be read: for every class there are moments to leave the landing at from which nothing touches them, jumping what comes in their lane. Beside it, what
    // running on through it all costs: hits, seconds
    quiet(() => { for (const cls of ALL) { as(cls); const b = landsOf(k)[1]; let clean = 0, n = 0, most = 0, slow = 0; for (let t = 0.05; t < 2; t += 0.1) for (const jump of [true, false]) { pose(t, u0 - 0.6, 0); let hits = 0, was = "", i = run(12, () => { if (p.state === "hit" && was !== "hit") hits++; was = p.state; if (p.x > two.x0 + 0.3 && !p.air) return false; still(); if (jump) dash(b, true); else { cam.yaw = Math.PI / 2; down("fwd"); down("sprint"); } }); still(); if (jump) { n++; if (!hits) clean++; } else { most = Math.max(most, hits); slow = Math.max(slow, i / 60); } } c["clean " + cls] = clean >= 2; out[cls] = { clean: clean + "/" + n, "run on": most + " hits, " + slow.toFixed(1) + " s" }; } });
    DF.setClass("tanker"); return all(c, out);`),
  step("nowhere to hide", `
    const c = {}, out = {}, Q = DF.YARD_RUSH.rollers; let k = as("tanker"); const on = (i) => w.blocks[k.way[i].b], from = () => on(7).x1, to = () => on(8).x0, run_ = w.blocks[k.way[8].via[0].wall];
    c.built = to() - from() === 14 && Q.apart === 2.6 && rollers().length === 3 && rollers().every((h) => h.r === 0.7 && h.wide === 5 && Math.abs(h.at.v) === 4) && run_.run.z0 && run_.x0 <= from() && run_.x1 >= to();
    c.apart = rollers().every((h, i, l) => !i || near(h.at.x - l[i - 1].at.x, Q.apart, 1e-9));
    // on a whole floor no jump passes three so far apart untouched: the first jump when the lead is d ahead, then "spot" hops where they stand, Jump held to each
    // landing, "on" does so sprinting and "stop" is one sprint jump, then hops. 0.2 m further apart the hop does pass them, so it is asked rightly
    const whole = (gap) => { world([[10, 0, 0, 60, 1, 8]], { hazards: [0, 1, 2].map((i) => ({ kind: "blade", x: 24, y: 0, z: 0, r: Q.r, wide: 5, axle: "z", mv: { kind: "stream", ax: "x", len: -30, v: Q.v, ph: (i * gap) / 30 } })) }); };
    const set = (how, d) => { DF.blocksReset(w); at(2, 0, 0, Math.PI / 2); p.state = "free"; const R = rollers(); let begun = false, up_ = false, landed = false, got = false; run(3, () => { if (R[0].at.x - p.x <= 7) return false; }); run(5, () => { if (p.state === "hit") return false; if (R[2].at.x < p.x - 1.15) { got = true; return false; }
      if (p.air) up_ = true; else if (up_) landed = true; still(); cam.yaw = Math.PI / 2; if (how === "on" || (how === "stop" && !landed)) { down("fwd"); down("sprint"); } if (begun || R[0].at.x - p.x <= d) { begun = true; tap("jump"); } }); still(); return got; };
    const sets = (how) => { let n = 0; for (let d = 1.2; d < (how === "spot" ? 3.9 : 5.5); d += 0.05) if (set(how, d)) n++; return n; };
    quiet(() => { for (const cls of ALL) { DF.setClass(cls); whole(Q.apart); const r = (out[cls] = {}); for (const how of ["spot", "on", "stop"]) { r[how] = sets(how); c[cls + " " + how] = r[how] === 0; } } whole(Q.apart + 0.2); c.control = sets("spot") > 0; });
    // a hit costs its push alone, so the whole floor of 14 m would be passed by running on through it. From the landing, at eight moments of a turn, every way but
    // the wall ends in the lava or on the near side: the furthest they stood, and how many came through
    const PLAY = { run: () => {}, guard: () => down("guard"), mash: () => tap("jump"), timed: (d) => { if (p.x > from() + 2.95 || d < 2.6) tap("jump"); }, edge: () => { if (p.x > from() + 2.95) tap("jump"); }, dodge: (d) => { if (d < 1.5 || p.x > from() + 2.1) tap("dodge"); }, "dodge, jump": () => tap(p.state === "dodge" ? "jump" : p.x > from() + 0.5 ? "dodge" : "lock"), "jump, dodge": () => tap(p.air ? "dodge" : p.x > from() + 2.95 ? "jump" : "lock"), behind: () => { if (rollers().some((h) => h.at.x > p.x && h.at.x - p.x < 5)) { up("fwd"); up("sprint"); } else if (p.x > from() + 2.95) tap("jump"); } };
    const play = (how) => { let far_ = 0, ok = 0; for (let t = 0.05; t < 3.2; t += 0.4) { const me = pose(t, from() - X0 - 1, 0); run(8, () => { if (G.player !== me) return false; if (!p.air) far_ = Math.max(far_, p.x - from()); if (p.x > to() - 1 && !p.air) { ok++; return false; } still(); cam.yaw = Math.PI / 2; down("fwd"); if (how !== "guard") down("sprint"); let d = 99; for (const h of rollers()) if (h.at.x > p.x - 1.1) d = Math.min(d, h.at.x - p.x); PLAY[how](d); }); still(); } return [ok, +far_.toFixed(1)]; };
    // the wall run, begun at twelve moments of a turn: sprinting deg degrees off the wall and kicking off it 0.85 s in, or let run to its end (kick 9)
    const along = (t, kick, deg) => { const me = pose(t, from() - X0 - 2.4, 0.05); let ran = false, j = false, hit = false; run(5, () => { if (G.player !== me || p.state === "hit") { hit = true; return false; } if (p.x > to() && !p.air) return false; still(); down("fwd"); down("sprint"); if (p.state === "wall") { ran = true; cam.yaw = Math.PI / 2 - (deg * Math.PI) / 180; if (p.wall.t >= kick) tap("jump"); } else if (ran) cam.yaw = Math.PI / 2; else { cam.yaw = Math.PI / 2 - (deg * Math.PI) / 180; if (!j && (2.05 - V() <= 1.1 || p.x > from() + 2.9)) { tap("jump"); j = true; } } }); still(); return ran && !hit && p.x > to(); };
    quiet(() => { for (const cls of ALL) { k = as(cls); const r = out[cls]; for (const how in PLAY) { const q = play(how); r[how] = q[1]; c[cls + " " + how] = q[0] === 0; } const runs = (kick, deg) => { let n = 0; for (let t = 0.05; t < 3.25; t += 0.27) if (along(t, kick, deg)) n++; return n; };
      r.kick = [20, 23, 26, 35, 45].map((deg) => runs(0.85, deg)); r.wall = runs(9, 20); c[cls + " wall run"] = r.kick[0] === 12 && r.kick[1] === 12 && r.kick[2] >= 6; } });
    // nowhere on the near side is out of the rollers' way but the landing, and the rails hold nobody
    as("tanker"); c.swept = true; for (let x = from() + 0.9; x < from() + 3.1; x += 0.2) { pose(0.05, x - X0, 0); let hit = false; run(3.5, () => { if (p.state === "hit") hit = true; return !hit; }); if (!hit) c.swept = false; }
    c.rails = [-1, 1].every((s) => { const me = pose(0.05, from() - X0 + 6, 2.05 * s, 0.3); p.air = true; down("fwd"); cam.yaw = s > 0 ? 0 : Math.PI; run(3, () => G.player === me); still(); return G.player !== me; });
    DF.setClass("tanker"); cur(); return all(c, out);`),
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
  step("no way across", `
    // no course is skipped from the one beside it: for each class, from each course, what can be got onto, block by block, without the middle. First all of its own that is low or moves, then whatever a jump
    // reaches from any of that, and so on. A go is a sprint jump from the block a toward the nearest of b, at the very edge or 0.9 m before it, the stick held at b, hands and all: it counts if they stand on b or hang from it.
    // A plank is asked from 6 moments of its turn and a bobbing platform from 8, its way up too, and a falling stone also as it comes back up, which adds its 8.3 m/s to a jump. No class tool
    const c = {}, out = { over: {}, tries: 0 }; w = DF.genYard(); DF.enterBlocks(w); DF.show("play"); const HZ_ = w.hazards;
    const ofs = w.blocks.map((b) => w.courses.find((k) => inBox(k, b)) || null);
    const go_ = (a, b, t, before, share, boost, via = null) => { out.tries++; G.course = { at: null, rise: null, trap: null, came: false }; G.enemies = []; G.projs = []; DF.blocksReset(w); w.hazards = []; DF.blocksStep(w, t);
      if (boost) { a.began = w.blockT - (DF.FALLER.shake + DF.FALLER.gone + DF.FALLER.up - 0.03); DF.blocksStep(w, 1e-6); }
      // the nearest points of the two, share of the way along what they have side by side
      const e = {}, f = {}; for (const x of ["x", "z"]) { const lo = Math.max(a[x + "0"], b[x + "0"]), hi = Math.min(a[x + "1"], b[x + "1"]); if (lo < hi) e[x] = f[x] = lo + Math.min(0.3, (hi - lo) / 2) + share * Math.max(0, hi - lo - 0.6); else if (a[x + "1"] <= b[x + "0"]) { e[x] = a[x + "1"]; f[x] = b[x + "0"]; } else { e[x] = a[x + "0"]; f[x] = b[x + "1"]; } }
      // by way of a wall's end it leaves from the point nearest to that, for that, and turns to b once it is past the wall's face
      if (via) for (const x of ["x", "z"]) { f[x] = via[x]; e[x] = Math.max(a[x + "0"], Math.min(a[x + "1"], via[x])); }
      let dx = f.x - e.x, dz = f.z - e.z, l = Math.hypot(dx, dz); if (l < 1e-6) { dx = (b.x0 + b.x1) / 2 - e.x; dz = (b.z0 + b.z1) / 2 - e.z; l = Math.hypot(dx, dz) || 1; } dx /= l; dz /= l;
      // a run of up to 2 m at full speed
      let back = 0; while (back < 2 && DF.blockFar(a, e.x - dx * (back + 0.1), e.z - dz * (back + 0.1)) === 0) back += 0.1; if (boost) back = 0.1;
      const me = p = G.player, v = p.cls.run, yaw = Math.atan2(dx, dz); at(e.x - dx * back, a.y1, e.z - dz * back, yaw); p.state = "free"; p.hp = p.maxHp; p.ledgeCD = 0; p.on = a; p.vx = dx * v; p.vz = dz * v; let leapt = false, ok = false;
      for (let i = 0; i < 150; i++) { still(); if (via && !via.past && Math.hypot(p.x - via.x, p.z - via.z) < 0.5) via.past = true; const gx = Math.max(b.x0 + 0.2, Math.min(b.x1 - 0.2, p.x)) - p.x, gz = Math.max(b.z0 + 0.2, Math.min(b.z1 - 0.2, p.z)) - p.z; cam.yaw = leapt && via && !via.past ? Math.atan2(via.x - p.x, via.z - p.z) : leapt && Math.hypot(gx, gz) > 0.2 ? Math.atan2(gx, gz) : yaw; down("fwd"); down("sprint");
        if (!leapt && !p.air) { const nx = p.x + (dx * v) / 60, nz = p.z + (dz * v) / 60, off_ = boost || DF.blockFar(a, nx + dx * before, nz + dz * before) > (before ? 0 : J.foot - 0.02); if (off_) { tap("jump"); leapt = true; } }
        step(); if (G.player !== me) break; if ((p.hang && p.hang.b === b) || (!p.air && p.on === b)) { ok = true; break; } if (p.hang || (leapt && i > 12 && !p.air && p.on !== a) || (leapt && p.vy < 0 && p.y + J.reach < b.y1 - 0.4 && !(b.mv && b.mv.ax === "y"))) break; }
      still(); return ok; };
    // the farthest a class gets in a jump to an edge up metres over the one left, hands and body and all, and a tenth more: a gap wider than that is not tried
    const G_ = (8 * J.h) / J.air ** 2, far_ = (v, up, boost) => { const v0 = (4 * J.h) / J.air + (boost ? 8.3 : 0), d = v0 * v0 - 2 * G_ * (up - J.reach); return d < 0 ? -1 : 1.1 * ((v * (v0 + Math.sqrt(d))) / G_ + 0.9); };
    // where a block gets to, its lowest and highest top among them
    const span = (b) => { const q = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, lo: b.y1, hi: b.y1 }, v = b.mv; if (v && v.kind === "stream") { q[v.ax + "0"] -= v.len; q[v.ax + "1"] += v.len; } else if (v && v.kind === "fall") q.lo = q.hi = v.top; else if (v) { const a = Math.abs(v.amp); if (v.ax === "y") { q.lo = v.hi - a; q.hi = v.hi + a; } else { q[v.ax + "0"] = v.lo - a; q[v.ax + "1"] = v.hi + a; } } return q; };
    const spans = w.blocks.map(span);
    // the ends of the long walls, a body's width out, for a way round them
    const ends = w.blocks.filter((b) => !b.mv && b.y1 > 3 && b.x1 - b.x0 > 20).flatMap((b) => [b.x0 - 0.5, b.x1 + 0.5].map((x) => ({ x, z: (b.z0 + b.z1) / 2, x0: x, x1: x, z0: (b.z0 + b.z1) / 2, z1: (b.z0 + b.z1) / 2 })));
    const reachFrom = (k, run_) => { const was = new Map(), list = w.blocks; list.forEach((b, i) => { if (i && ofs[i] === k && !b.door && (b.mv || b.y1 <= 0.5)) was.set(i, null); });
      for (const i of was.keys()) { const a = list[i], A = spans[i], y = a.mv && a.mv.ax === "y", per = a.mv && a.mv.per, times = per ? Array.from({ length: y ? 8 : 6 }, (_, n) => 0.05 + (n * per) / (y ? 8 : 6)) : a.mv && a.mv.kind === "stream" ? [1, 2, 3] : [0.05];
        list.forEach((b, j) => { if (!j || was.has(j) || b.door) return; const B = spans[j], gap = gapOf(A, B);
          for (const boost of a.mv && a.mv.kind === "fall" ? [false, true] : [false]) { const most = far_(run_, B.lo - A.hi, boost); if (gap > most) continue;
            for (const q of ends) if (ofs[j] !== k && gapOf(A, q) + gapOf(q, B) < most) for (const t of times) if (!was.has(j) && go_(a, b, t, 0, 0.5, boost, { x: q.x, z: q.z })) was.set(j, i);
            for (const t of times) for (const before of boost ? [0] : [0, 0.9]) for (const share of [0.5, 0, 1]) if (!was.has(j) && go_(a, b, t, before, share, boost)) was.set(j, i); } }); }
      return was; };
    const label = (i) => { const b = w.blocks[i]; return (ofs[i] ? ofs[i].id : "between") + " " + [b.x0, b.x1, b.z0, b.z1].map((v) => +v.toFixed(1)).join("/") + " top " + +b.y1.toFixed(1); };
    quiet(() => { for (const cls of ALL) { DF.setClass(cls); for (const k of w.courses) { const was = reachFrom(k, DF.CLASSES[cls].run), over_ = [...was.keys()].filter((i) => ofs[i] !== k); if (over_.length) { const other = over_.find((i) => ofs[i]) ?? over_[0], way = []; for (let i = other; i !== null; i = was.get(i)) way.unshift(label(i)); out.over[cls + " from " + k.id] = way; } c[cls + " " + k.id] = over_.length === 0; } } });
    w.hazards = HZ_; DF.setClass("tanker"); course(null); cur(); const bad = Object.keys(c).filter((q) => !c[q]); return { pass: bad.length === 0, bad, ...out };`),
  step("bridge", `
    const c = {}, out = {}, HZ = [30, 60, 120]; let k = course("bridge", "yard");
    const planks = () => w.blocks.filter((b) => inBox(k, b) && b.mv), ends = () => [w.blocks[k.way[0].b], w.blocks[k.way[k.way.length - 1].b]];
    const winds = () => w.hazards.filter((h) => h.kind === "wind" && h.z0 < 0 && h.z1 > 0), guns = () => w.hazards.filter((h) => h.kind === "gun" && h.shot === "ball");
    // as built: 3 m square, 1 m apart, 1.2 m to each side, no two neighbours in step, and the same again every 10 s
    let P = planks(); c.five = P.length === 5 && P.every((b) => near(b.x1 - b.x0, 3) && near(b.z1 - b.z0, 3) && b.y1 === 0 && b.mv.ax === "z" && Math.abs(b.mv.amp) === 1.2);
    c.gaps = [ends()[0], ...P, ends()[1]].every((b, i, l) => !i || near(b.x0 - l[i - 1].x1, 1)); c.level = ends().every((b) => b.y1 === 0);
    const most = [0, 0, 0, 0], least = [9, 9, 9, 9]; run(10, () => { P.forEach((b, i) => { if (!i) return; const d = Math.abs(mid(b)[1] - mid(P[i - 1])[1]); most[i - 1] = Math.max(most[i - 1], d); least[i - 1] = Math.min(least[i - 1], d); }); });
    out.apart = most.map((d) => +d.toFixed(2)); c.step = most.every((d) => d > 1.2 && d < 3) && least.every((d) => d < 0.1);
    // a gust from each side in turn, and a cannon on each side. The first of each has its whole warning
    c.winds = winds().length === 2 && winds()[0].dz === -winds()[1].dz && winds().every((h) => h.dx === 0 && h.ph * h.every >= DF.WIND.warn && h.every >= 5); c.turns = near(winds()[0].every, winds()[1].every) && near(Math.abs(winds()[0].ph - winds()[1].ph), 0.5);
    c.guns = guns().length === 2 && guns()[0].z * guns()[1].z < 0 && guns().every((h) => h.ph * h.every >= DF.GUN.ball.warn);
    // told to the player too: each gust and each shot comes a whole warning after it begins to show
    k = course("bridge", "yard"); const warned = { wind: [], gun: [] }, since = new Map(); let shots = guns().map((h) => h.shots), blew = winds().map(() => 0);
    run(25, () => { const t = w.blockT; winds().forEach((h, i) => { const b = DF.windBlow(h, t) > 0; if (b && !blew[i]) { warned.wind.push(t - since.get(h)); since.delete(h); } else if (!b && DF.windWarn(h, t) > 0 && !since.has(h)) since.set(h, t); blew[i] = b; });
      guns().forEach((h, i) => { if (h.shots > shots[i]) { warned.gun.push(t - since.get(h)); since.delete(h); shots[i] = h.shots; } if (DF.gunWarn(h, t) > 0 && !since.has(h)) since.set(h, t); }); });
    out.warned = { wind: +Math.min(...warned.wind).toFixed(2), gun: +Math.min(...warned.gun).toFixed(2), n: [warned.wind.length, warned.gun.length] }; c.warned = warned.wind.length >= 4 && warned.gun.length >= 8 && Math.min(...warned.wind) >= 1 - 0.034 && Math.min(...warned.gun) >= 0.8 - 0.034;
    // a ball and a gust never push the same way at once, on any plank: every ball's way against the wind as it crosses where a plank may be, and the time between the two
    k = course("bridge", "yard"); P = planks(); let worst = 9; const goes = [], hits = [], last = { 1: -9, "-1": -9 }; const balls = new Set();
    run(40, () => { const t = w.blockT, b = G.projs.filter((q) => q.kind === "ball"); for (const s of [1, -1]) { if (winds().some((h) => h.dz === s && DF.windBlow(h, t) > 0)) { goes.push([t, s]); } for (const q of b) if (Math.sign(q.vz) === s && Math.abs(q.z) < 1.5 + 1.2 + J.foot + DF.GUN.ball.r) hits.push([t, s]); } });
    for (const [t, s] of hits) for (const [u, r] of goes) if (r === s) worst = Math.min(worst, Math.abs(t - u)); out.between = +worst.toFixed(2); c.never = hits.length > 100 && goes.length > 100 && worst >= 1;
    // no ball comes within its reach of the start or the end, or leaves the course's own box, and who stands on either for two turns is let be
    k = course("bridge", "yard"); out.ball = { near: 99, z: 0 }; run(20, () => { for (const q of G.projs) { if (q.kind !== "ball") continue; for (const b of ends()) out.ball.near = Math.min(out.ball.near, DF.blockFar(b, q.x, q.z)); out.ball.z = Math.max(out.ball.z, Math.abs(q.z)); } }); c.ends = out.ball.near > DF.GUN.ball.r + 0.45; c.inside = out.ball.z < k.box.z1;
    c.safe = true; for (const b of ends()) for (const [dx, dz] of [[0.2, 0], [-0.2, 1.8], [-0.2, -1.8]]) { k = course("bridge", "yard"); const e = ends()[b.x0 > 20 ? 1 : 0], x = dx > 0 ? e.x0 + dx : e.x1 + dx; at(x, 0, dz); const me = p; run(20, () => G.player === me); if (G.player !== me || p.x !== x || p.z !== dz) c.safe = false; }
    // from the middle of each plank, a gust alone and then a ball alone leave them on it, whatever the plank does meanwhile: how far from its middle they end
    const alone = (kind, cls, i, hz, n) => { DF.setClass(cls); k = course("bridge", "yard"); w.hazards = w.hazards.filter((h) => h.kind === kind); const b = planks()[i], list = kind === "wind" ? winds() : guns(), h = list[n];
      run(h.ph * h.every - 1, null, hz); G.projs = []; const me = p; at(mid(b)[0], b.y1, mid(b)[1]); p.state = "free"; tickOn(b, hz); let hit = false, far_ = 0; run(3.5, () => { if (p.state === "hit") hit = true; far_ = Math.max(far_, Math.abs(p.z - mid(b)[1])); return G.player === me; }, hz); return { on: G.player === me && p.on === b && !p.air, far: far_, hit }; };
    const tickOn = (b, hz) => { run(1 / hz, null, hz); };
    out.gust = 0; out.knock = 0; c.gust = c.ball = true; const bad = (out.bad = []);
    for (const cls of ALL) for (const hz of cls === "tanker" ? HZ : [60]) for (let i = 0; i < 5; i++) for (const n of [0, 1]) { const g = alone("wind", cls, i, hz, n); out.gust = Math.max(out.gust, g.far); if (!g.on || g.far < 1) { c.gust = false; bad.push([cls, hz, i, n, g]); } const b = alone("gun", cls, i, hz, n); if (b.hit) { out.knock = Math.max(out.knock, b.far); out.hits = (out.hits || 0) + 1; } if (!b.on) { c.ball = false; bad.push([cls, hz, i, n, b]); } }
    // (each cannon fires in both of the two goes at its plank)
    c.aimed = out.hits === 4 * (ALL.length + 2); DF.setClass("tanker"); cur(); return all(c, out);`),
  step("maze, ways", `
    const c = {}, out = {}, k = course("maze", "yard"), m = mazeOf(k), D = (q) => Object.values(q.doors), name = (q) => "ABCDEFGHIJKLMNO"[q.r * 3 + q.c], exits = m.all.filter((q) => D(q).some((d) => d.kind === "real" && !d.to && d !== m.start.doors.in));
    const floor_ = (q) => DF.supportAt(w, q.x, q.z, 0.01).y === 0; c.rooms = m.all.every(floor_) && k.foes.length === 2 && m.posts.every((q) => q && q !== m.start);
    // one way in, from the pad, and one out. Walls 3.2 m high and 0.4 thick, out of reach of every hand, the outer one by the bridge 3.5, and every door as high as the others
    c.in = m.start.doors.in.kind === "real" && m.all.filter((q) => D(q).some((d) => d.kind === "open")).length === 0; c.out = exits.length === 1 && exits[0].doors.out.kind === "real" && exits[0].r === 4;
    const walls_ = w.blocks.filter((b) => inBox(k, b) && b.y1 > 1); c.walls = walls_.length > 40 && walls_.every((b) => near(b.y1, b.x1 - b.x0 > 20 && b.z1 < 16 ? 3.5 : 3.2) && near(Math.min(b.x1 - b.x0, b.z1 - b.z0), 0.4) && (b.door ? near(b.y0, 0) : b.y0 <= 0) && !b.run); c.high = 3.2 > J.h + J.reach + 0.2;
    const lo = Math.min(...walls_.map((b) => b.z0)), hi = Math.max(...walls_.map((b) => b.z1)), x0 = Math.min(...walls_.map((b) => b.x0)), x1 = Math.max(...walls_.map((b) => b.x1)); out.size = [+(x1 - x0).toFixed(2), +(hi - lo).toFixed(2)];
    // there is no going round it: nothing to stand on lies against the walls, and "no way across" tries what is further off
    c.round = true; for (let x = x0 + 0.5; x < x1 - 0.5; x += 0.25) for (const z of [lo - 0.45, hi + 0.45]) if (DF.supportAt(w, x, z, 0.01).y > -3) c.round = false;
    // through real doors alone: every room is got to, so every room is left again the way it was come into, and the end is got to without either foe's room
    const got = reach(m.start), safe = reach(m.start, m.posts), path = []; for (let q = exits[0]; q; q = safe.get(q)) path.unshift(q); out.way = path.map(name).join(""); out.foes = m.posts.map(name).join("");
    c.all = got.size === 15; c.safe = safe.has(exits[0]) && path[0] === m.start; c.alone = m.posts.every((q) => D(q).filter((d) => d.kind === "real").length === 1);
    // the way of the course is that one, room by room, and in a straight line from each to the next it goes through the door between them
    c.way = JSON.stringify(k.way.filter((q) => m.all.some((r) => near(q.x, r.x) && near(q.z, r.z))).map((q) => name(m.all.find((r) => near(q.x, r.x) && near(q.z, r.z))))) === JSON.stringify(path.map(name));
    // a wrong turn that looks as good: at the first fork the two ways have the same doors, seen in a mirror, and it goes on for a room at least. Where each wrong turn leads, by the room it leaves the way at
    const seen = (q, back) => ["out", "in", "low", "high"].filter((d) => d !== back).map((d) => { const s = q.doors[d].kind; return s === "wall" ? "wall" : "door"; }), L = m.start.doors.low, H = m.start.doors.high;
    c.fork = L.kind === "real" && H.kind === "real" && JSON.stringify(seen(L.to, "high").sort()) === JSON.stringify(seen(H.to, "low").sort()) && L.to.doors.out.kind === "real" && H.to.doors.out.kind === "real";
    out.wrong = {}; for (const q of path) for (const d of D(q)) if (d.kind === "real" && d.to && !path.includes(d.to)) { const off = reach(d.to, path); out.wrong[name(q)] = [...off.keys()].map(name).join(""); } c.wrong = Object.keys(out.wrong).length >= 2 && Object.values(out.wrong).every((s) => s.length >= 2);
    const doors = walls_.filter((b) => b.door); out.doors = { real: doors.filter((b) => b.door === "real").length, fake: doors.filter((b) => b.door === "fake").length }; c.fakes = out.doors.fake >= 5;
    // what each room looks like: every one but the foes' own has a door that does not open or a second one that does, so no room says by itself where to go
    c.asks = m.all.filter((q) => !m.posts.includes(q)).every((q) => D(q).filter((d) => d.b.door).length >= 2);
    // no sign but the course's name
    c.signs = w.labels.filter((l) => l.x >= k.box.x0 && l.x <= k.box.x1 && l.z >= k.box.z0 && l.z <= k.box.z1).map((l) => l.text).join() === "4 Door maze";
    // walked by its way with the foes where they are: neither door of theirs opens and neither wakes
    quiet(() => { out.walk = {}; for (const cls of ["tanker", "ranger", "healer"]) { DF.setClass(cls); const q = course("maze", "yard"), me = p; let n = 0, woke = 0; for (const a of q.way.slice(1)) { let i = 0; while (i++ < 600 && Math.hypot(a.x - p.x, a.z - p.z) > 0.3) { still(); cam.yaw = Math.atan2(a.x - p.x, a.z - p.z); down("fwd"); down("sprint"); step(); n++; if (G.enemies.some((e) => e.aware || !DF.doorShut(e.door))) woke++; } } still(); const z = q.way[q.way.length - 1]; out.walk[cls] = +(n / 60).toFixed(1); c["walk " + cls] = woke === 0 && G.player === me && Math.hypot(p.x - z.x, p.z - z.z) < 0.4 && G.enemies.length === 2; } });
    DF.setClass("tanker"); cur(); return all(c, out);`),
  step("maze, foes", `
    const c = {}, out = {}; quiet(() => { for (const hz of [30, 60]) for (const n of [0, 1]) { const key = n + " at " + hz, k = course("maze", "yard"), m = mazeOf(k), e = G.enemies[n], other = G.enemies[1 - n], post = m.posts[n], from = Object.values(post.doors).find((d) => d.kind === "real").to;
      c["posted " + key] = G.enemies.length === 2 && e.type === "husk" && e.door && DF.doorShut(e.door) && e.lv === 0 && e.door === Object.values(post.doors).find((d) => d.kind === "real").b;
      // in every room of the way and of the other wrong turns, the player stands by each side of the room, jumps and swings: its door stays shut and it sleeps on.
      // (From the wrong room before the one its door is in, that door is seen through the doorway between, and opens.)
      const way_ = [...k.way.map((a) => m.all.find((q) => near(a.x, q.x) && near(a.z, q.z)))], lead = reach(m.start).get(from);
      let woke = 0; for (const q of m.all) { if (q === post || q === from || m.posts.includes(q) || (q === lead && !way_.includes(q))) continue; for (const [dx, dz] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) { at(q.x + dx, 0, q.z + dz, Math.atan2(post.x - q.x, post.z - q.z)); p.state = "free"; tap("jump"); run(0.4, () => { if (e.aware || e.state !== "idle" || !DF.doorShut(e.door)) woke++; }, hz); tap("light"); run(0.3, null, hz); } }
      c["asleep " + key] = woke === 0;
      // in the room before it its door opens, and it comes: it sees them, it gets to them, and after them three rooms back, always on the maze's own floor
      const seen = { aware: -1, off: 0, near: 99 }; course("maze", "yard"); const f = G.enemies[n], o = G.enemies[1 - n], mm = mazeOf(DF.courseOf(w, "maze")), watch = () => { p.hp = p.maxHp; if (f.lv !== 0 || DF.supportAt(w, f.x, f.z, 0.01).y !== 0 || !DF.roomAt(w, f.x, f.z, 0.4, 0.3, 1)) seen.off++; if (o.aware || !DF.doorShut(o.door)) woke++; };
      let i = 0; const room = mm.rooms[from.r][from.c]; at(room.x, 0, room.z); p.state = "free"; for (; i < 2 * hz && !f.aware; i++) { if (f.aware && DF.doorShut(f.door)) seen.off++; run(1 / hz, watch, hz); } seen.aware = +(i / hz).toFixed(2); c["wakes " + key] = f.aware && !DF.doorShut(f.door);
      run(3, () => { watch(); seen.near = Math.min(seen.near, Math.hypot(f.x - p.x, f.z - p.z)); }, hz); c["comes " + key] = seen.near < 2.6;
      const tree = reach(mm.start); let q = room, back = []; while ((q = tree.get(q)) && back.length < 2) back.push(q); const far_ = back[back.length - 1]; for (const r of back) { at(r.x, 0, r.z); p.state = "free"; for (let j = 0; j < 4 * hz && Math.hypot(f.x - p.x, f.z - p.z) > 2.6; j++) run(1 / hz, watch, hz); } seen.after = +Math.hypot(f.x - p.x, f.z - p.z).toFixed(2); c["after " + key] = back.length === 2 && seen.after <= 2.6;
      c["level " + key] = seen.off === 0; c["other " + key] = woke === 0;
      // started over, the door is shut and it sleeps at its post again
      DF.courseReset(); cur(); const g = G.enemies[n]; run(0.5, null, hz); c["again " + key] = G.enemies.length === 2 && !g.aware && DF.doorShut(g.door) && Math.hypot(g.x - post.x, g.z - post.z) < 1.8; out[key] = seen; } });
    return all(c, out);`),
  step("maze, blows", `
    // the walls and doors of the maze stop blows both ways: from room B, up against the fake ahead, no class's lights or heavy hurt the husk asleep in E, nor is it aimed at or executed through it; and
    // the same husk awake in E, up against the fake between, does not hit a player in H. With the fake taken away each is as it was before it stood there
    const c = {}, out = {}; quiet(() => { for (const gone of [false, true]) { const tag = gone ? " open" : "", set = (cls) => { course("maze", "yard"); DF.setClass(cls); p = G.player; p.maxHp = p.hp = 9999; const m = mazeOf(DF.courseOf(w, "maze")), B = m.rooms[0][1], E = m.rooms[1][1], H = m.rooms[2][1], e = G.enemies.find((q) => Math.abs(q.x - E.x) < 1.8 && Math.abs(q.z - E.z) < 1.8); for (const q of [B, E]) { const f = q.doors.out.b; c.fake = c.fake !== false && f.door === "fake"; if (gone) { f.y0 = -9; f.y1 = -8; } } e.hp = e.maxHp = 9999; return { B, E, H, e }; };
      for (const cls of ALL) for (const act of ["light", "heavy"]) { const { B, e } = set(cls), x = B.x + 1.8 - p.r - 0.02, hp = e.hp; at(x, 0, B.z, Math.PI / 2); p.state = "free"; let woke = 0; run(3, (i) => { p.x = x; p.z = B.z; if (i % 12 === 0) tap(act); if (e.aware) woke++; }); out[cls + " " + act + tag] = Math.round(hp - e.hp);
        if (!gone) c[cls + " " + act] = e.hp === hp && woke === 0 && e.state === "idle" && DF.doorShut(e.door); }
      c["hits" + tag] = gone ? ALL.every((cls) => out[cls + " light open"] > 0 || out[cls + " heavy open"] > 0) : true;
      { const { B, e } = set("tanker"); at(B.x + 1.33, 0, B.z, Math.PI / 2); const a = DF.aimYaw(Math.PI / 2 + 0.89); out["aim" + tag] = a; c["aim" + tag] = gone ? near(a, Math.atan2(e.x - p.x, e.z - p.z)) : a === Math.PI / 2 + 0.89; e.state = "stagger"; e.t = 0; e.dur = 99; c["execution" + tag] = (DF.nearestStaggered() === e) === gone; }
      for (const [k, atk] of Object.entries(DF.EDEF.husk.atks)) { const { E, H, e } = set("tanker"), x = H.x - 1.8 + p.r + 0.02, ex = E.x + 1.8 - e.r - 0.02, hp = p.hp; e.door = null; at(x, 0, H.z, -Math.PI / 2); p.state = "free"; e.aware = true; e.atk = atk; e.state = "wind"; e.t = 0; run(atk.wind + atk.act + 0.1, () => { p.x = x; p.z = H.z; e.x = ex; e.z = E.z; e.yaw = Math.PI / 2; }); out["husk " + k + tag] = hp - p.hp; c["husk " + k + tag] = p.hp < hp === gone; } } });
    return all(c, out);`),
  step("maze, back again", `
    // walked out to the middle and back in, the foes are made anew: the doors they are posted behind are shut again, with the husks asleep behind them, and nothing else of the course starts over
    const c = {}, out = {}; quiet(() => { const k = course("maze", "yard"), m = mazeOf(k), real = w.blocks.filter((b) => inBox(k, b) && b.door === "real"), open = () => real.filter((b) => !DF.doorShut(b)), [d0, d1] = G.enemies.map((e) => e.door);
      // a level's field has a wall where a door is shut, and none where it is open
      const wall = (d) => DF.levelOf(w, 0).fieldAt((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2) < 0.5;
      for (const post of m.posts) { const from = Object.values(post.doors).find((d) => d.kind === "real").to, room = m.rooms[from.r][from.c]; at(room.x, 0, room.z); p.state = "free"; run(1.2, () => { p.hp = p.maxHp; }); }
      const before = open(); out.open = before.length; c.open = before.includes(d0) && before.includes(d1) && before.length > 2 && !wall(d0) && !wall(d1);
      const t0 = w.blockT; at(-3, 0, k.pad.z, Math.PI / 2); p.state = "free"; run(0.3); c.gone = G.course.at !== "maze" && G.enemies.length === 0;
      let n = 0; const me = p; run(3, () => { n++; down("fwd"); cam.yaw = Math.PI / 2; return G.course.at !== "maze"; }); still(); run(1); out.n = n; c.back = G.course.at === "maze" && G.enemies.length === 2 && G.player === me && w.blockT > t0 + 1;
      c.shut = DF.doorShut(d0) && DF.doorShut(d1) && near(d0.y1, 3.2) && near(d1.y1, 3.2) && near(d0.y0, 0); c.wall = wall(d0) && wall(d1); c.asleep = G.enemies.every((e) => !e.aware && e.state === "idle" && DF.doorShut(e.door));
      const rest = before.filter((b) => b !== d0 && b !== d1); c.rest = rest.length > 0 && rest.every((b) => !DF.doorShut(b)); out.rest = rest.length;
      // it opens again, and one the player stands in is left open
      const from = Object.values(m.posts[0].doors).find((d) => d.kind === "real").to, room = m.rooms[from.r][from.c]; at(room.x, 0, room.z); p.state = "free"; run(1.2, () => { p.hp = p.maxHp; }); c.opens = !DF.doorShut(d0) && DF.doorShut(d1) && !wall(d0);
      at((d0.x0 + d0.x1) / 2, 0, (d0.z0 + d0.z1) / 2); DF.courseFoes(); c.inIt = !DF.doorShut(d0) && DF.roomAt(w, p.x, p.z, 0, p.r, 1.8); });
    return all(c, out);`),
  step("maze, looks", `
    // every door of the maze is one mesh, its frame in it, drawn at each one's place: what is asked of the renderer for a real one and for a fake is the same but for where. Seen from over
    // it, with all of them shut, and after one has gone down
    const c = {}, out = {}, k = course("maze", "yard"), D = w.blocks.filter((b) => inBox(k, b) && b.door), calls = [], was = DF.R.drawMesh; let seen;
    const frame = () => { calls.length = 0; DF.R.drawMesh = (mesh, ...a) => { calls.push([mesh, ...a]); return was(mesh, ...a); }; try { for (let j = 0; j < 120; j++) DF.camUpdate(1 / 60); DF.render(); } finally { DF.R.drawMesh = was; } };
    const of = (b) => calls.filter((q) => near(q[1], b.x0, 1e-9) && near(q[3], b.z0, 1e-9)), along = (b) => b.x1 - b.x0 > b.z1 - b.z0;
    at(-5, 0, k.pad.z, Math.PI / 2); cam.pitch = 0.3; frame(); c.all = D.length > 15 && D.every((b) => of(b).length === 1 && of(b)[0].length === of(D[0])[0].length && of(b)[0][2] === 0);
    for (const way of [true, false]) { const l = D.filter((b) => along(b) === way), kinds = new Set(l.map((b) => b.door)), meshes = new Set(l.map((b) => of(b)[0] && of(b)[0][0])); c["one mesh " + way] = l.length > 4 && kinds.size === 2 && meshes.size === 1; }
    c.same = new Set(D.map((b) => JSON.stringify([b.y0, b.y1, b.run, b.pad, +(Math.max(b.x1 - b.x0, b.z1 - b.z0)).toFixed(6)]))).size === 1;
    const q = k.way[1]; at(q.x - 4, 0, q.z, Math.PI / 2); p.state = "free"; run(1); const gone = D.filter((b) => !DF.doorShut(b)); frame(); out.gone = gone.length; c.frame = gone.length > 0 && gone.every((b) => calls.filter((a) => near(a[1], b.x0, 1e-9) && near(a[3], b.z0, 1e-9) && a[2] === 0).length === 1);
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
    // and no block of the corridor's stream touches any of them on the way
    const c = {}, out = {};
    for (const cls of Object.keys(DF.CLASSES)) for (const id of YARD) { let n = 0; const r = drive(cls, id, () => { if (id === "corridor" && touched()) n++; }, "yard"); c[cls + " " + id] = r.ok && r.resets === 0 && r.carried === 0 && n === 0; out[cls + " " + id] = r.why || +r.t.toFixed(1); if (id === "corridor") out[cls + " " + id] += ", touched " + n + ", over " + r.resets + ", back " + r.carried; }
    return all(c, out);`),
  step("cost", `
    // a step of the game and the camera in each course of the Yard, and of the test world beside it, walked along its way; and what a
    // frame draws from its pad, from half way and from the middle, the player's figure in it (reported, not judged)
    const out = {};
    for (const [world, list] of [["yard", YARD], ["course", ["gaps", "movers", "tower"]]]) {
      const frame = () => { for (let j = 0; j < 120; j++) DF.camUpdate(1 / 60); DF.render(); const s = DF.R.stats; return { draws: s.draws, tris: Math.round(s.tris) }; };
      course(null, world); out[world + " middle"] = frame();
      for (const id of list) { const k = course(id, world), pad = frame(); let n = 0, t = 0, most = 0;
        for (let i = 0; i + 1 < k.way.length; i++) { const a = k.way[i], b = k.way[i + 1]; DF.courseReset(); cur(); at(a.x, a.y, a.z, Math.atan2(b.x - a.x, b.z - a.z)); down("fwd");
          for (let j = 0; j < 20; j++) { const t0 = performance.now(); DF.update(1 / 60); DF.camUpdate(1 / 60); const d = performance.now() - t0; t += d; n++; most = Math.max(most, d); } still(); }
        DF.courseReset(); cur(); const half = k.way[k.way.length >> 1], on = k.way[(k.way.length >> 1) + 1]; at(half.x, half.y, half.z, Math.atan2(on.x - half.x, on.z - half.z)); const inside = frame();
        out[world + " " + id] = { mean: +(t / n).toFixed(3), most: +most.toFixed(2), ...pad, inside: inside.draws, "inside tris": inside.tris }; } }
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
  look("corridor", `course("corridor", "yard"); run(3.2);`, 0.25),
  look("corridor-alcove", `const k = course("corridor", "yard"), h = hidesOf(k)[2], b = walls()[0]; pose(0.01, h.x - X0, h.z - Z0); run(5, () => !(b.y1 === 4.5 && b.x0 - p.x < 3.5));`, 0.25),
  look("corridor-front", `as("tanker"); pose(0.01, 13.6, 0); run(5, () => { p.x = X0 + 13.6; p.z = Z0; return !(walls()[0].y1 === 4.5 && walls()[0].x0 - p.x < 8); });`, 0.2),
  look("corridor-run", `const k = course("corridor", "yard"), q = k.way[8], h = k.way[7], o = overRun(q, h); pose(0.05, h.x - X0, h.z - Z0); run(12, () => { if (p.state === "wall" && p.wall.t > 0.3) return false; still(); o(q); }); still(); cam.yaw = Math.PI / 2;`, 0.3),
  look("stones", `course("stones", "yard");`, 0.35),
  look("bridge", `course("bridge", "yard"); run(1.2);`, 0.35),
  look("bridge-gust", `const k = course("bridge", "yard"), q = k.way[2]; run(2.9); const b = w.blocks[q.b]; at(q.x, b.y1, mid(b)[1], Math.PI / 2); p.state = "free"; run(0.2);`, 0.35),
  look("maze", `course("maze", "yard");`, 0.3),
  look("maze-room", `const k = course("maze", "yard"), q = k.way[1]; goTo([{ x: q.x - 2, z: q.z }]);`, 0.3),
  look("maze-fork", `const k = course("maze", "yard"); goTo(k.way.slice(1, 5));`, 0.3),
  look("lava", `const k = course("stones", "yard"), q = k.way[4], n = k.way[5]; at(q.x, q.y, q.z, Math.atan2(n.x - q.x, n.z - q.z));`, 0.5),
  look("bob", `course("bob", "yard"); run(3.9);`, 0.35),
  look("doorway", `course(null); at(0, 0, -2.5, Math.PI);`, 0.2),
];
