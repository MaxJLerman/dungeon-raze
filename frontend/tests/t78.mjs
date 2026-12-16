// The Lava Tower's sections (docs/notes/height.md, "The Lava Tower"), each asked the same of
// every section there is: every class through it on keys alone, its landings safe, no way past
// a landing, nowhere to stand for good and every obstacle seen before it can hit. Then what is
// a section's own: the corridor's sizes beside the Yard's, the bobbing platforms' jumps, the
// ropes' and the wall runs' sizes and landings, the bridge's gusts and balls, and the maze's
// ways, walls and foes. And the whole: the lava's speeds, a climb from the foot to the top in one go,
// and what the tower costs.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t78.mjs node frontend/test.mjs smoke
// That is all of it, about fifteen minutes. SECTION=<id> (stones, corridor, bob, ropes, bridge or maze) before it
// asks one section alone: its classes, the landings at both its ends and the way past each, its
// own steps and its screenshots. It takes one to two minutes for bob, ropes and bridge, two to three for maze,
// five for stones and eight for corridor (with other tests running beside it), as the stones' flights are most of it. It leaves out the whole climbs and "asked rightly", which tries the search
// itself, so run it whole before a commit. RATES=both flies past the landings at 30 steps a second
// and at 60, not only at the nearer of the two: twenty minutes, for a change to how a jump goes.
// Then look at frontend/shots/t78-corridor.png (from its pad: the way in is plain, and a wall
// or a bump is seen coming), t78-corridor-in.png (from the last alcove of the walls: the gate,
// and the ledges past it), t78-corridor-blades.png (from before the blades: three lanes of them, a gun at each end),
// t78-corridor-ledges.png (past them: the last ledge and the landing over it), t78-bob.png (from
// its pad: five platforms that climb to the landing), t78-bob-in.png (from the third, high: the
// next one low, with room to land on), t78-ropes.png (from its pad: the jump pad before the block
// it throws onto), t78-ropes-up.png (the ropes in line), t78-ropes-walls.png (the two walls' blue
// bands), t78-ropes-end.png (the last jump pad and the landing over it), t78-bridge.png (from its
// pad: the block to climb, a cannon to each side), t78-bridge-up.png (from that block: the planks,
// a muzzle that flashes), t78-bridge-gust.png (the gust's streaks), t78-bridge-rest.png (the second
// bridge), t78-bridge-end.png (three ledges to the landing), t78-maze.png (from its pad: the
// front and its door), t78-maze-fork.png (a fork), t78-maze-wrong.png (the first wrong turn),
// t78-maze-out.png (from the porch: the ledges and the spitter beside them) and
// t78-maze-ledges.png (from the first ledge: the spitter about to fire).
import { jstep } from "./lib/jump.mjs";
import { K as COURSE, TOWER } from "./lib/course.mjs";

const ONLY = process.env.SECTION || null;
if (ONLY && !TOWER.includes(ONLY)) throw new Error("SECTION is none of " + TOWER.join(", ") + ": " + ONLY);
const CLASSES = ["assassin", "fighter", "tanker", "mage", "ranger", "healer", "enforcer", "sapper", "riftwalker"];
// climb(i, made) is the tower (or the one made) begun as a practice at landing i, and returns the section there. SEC is the ids of the
// sections there are and N how many. own(i) is the blocks of section i, isLand(b) whether b is a landing's. F(i) is the lane of section
// i: u from the edge of its landing, v to the right (toward the core), y over the landing: u(q) and v(q) of a point { x, z }, at(u, v)
// the map's [x, z], box(b) and its yaw. BAD(c) is what of c is not true. PARTS is [i, id] of each section asked, all or the one of
// SECTION, ENDS the landings at their ends and INTO those and the one before, whose way past its landing would come into them.
export const K = COURSE + `
  const SEC = DF.TOWER_SECTIONS.map((s) => s.id), N = SEC.length, ALL = Object.keys(DF.CLASSES), ONLY = ${JSON.stringify(ONLY)}, PARTS = [...SEC.entries()].filter(([, id]) => !ONLY || id === ONLY), ENDS = [...SEC, 0].map((_, i) => i).filter((i) => PARTS.some(([k]) => i === k || i === k + 1)), INTO = [...SEC.entries()].filter(([i]) => PARTS.some(([k]) => i === k || i === k - 1));
  const climb = (i, made) => { still(); DF.enterTower({ at: i, practice: true }, made); DF.show("play"); cur(); G.enemies = []; return w.tower.secs[i]; };
  const own = (i) => w.blocks.filter((b) => b.sec === i), isLand = (b) => b.sec === undefined && b.x1 - b.x0 < 10;
  const F = (i) => { const q = w.tower.lands[i].pad, r = DF.TOWER.land / 2, fx = Math.round(Math.sin(q.yaw)), fz = Math.round(Math.cos(q.yaw)), ox = q.x + fx * r, oz = q.z + fz * r;
    const u = (o) => (o.x - ox) * fx + (o.z - oz) * fz, v = (o) => (o.z - oz) * fx - (o.x - ox) * fz;
    return { yaw: q.yaw, y: q.y, u, v, at: (a, b) => [ox + fx * a - fz * b, oz + fz * a + fx * b], box: (b) => { const a = { x: b.x0, z: b.z0 }, e = { x: b.x1, z: b.z1 }; return { u0: Math.min(u(a), u(e)), u1: Math.max(u(a), u(e)), v0: Math.min(v(a), v(e)), v1: Math.max(v(a), v(e)), y0: b.y0 - q.y, y1: b.y1 - q.y }; } }; };
  // the maze of section i read from its blocks alone: floor the height of its floor over the landing, rooms[r][c], r out along the lane and c across it, each { u, v, x, z, name, doors }, its name A, B, C
  // and so on line by line from the pad's side, and doors by way (out, in, low, high: on, back, toward -v, toward +v) what stands in the middle of that side, { b, kind, to }: "real", "fake", "wall" or
  // "open", and the room beyond (null outside). all is the rooms in a row, start the one the landing leads to, posts those its husks stand in
  const mazeOf = (i) => { const L = F(i), U0 = 6, V0 = -4, N = [6, 3], floor = w.blocks.filter((b) => b.sec === i).map((b) => L.box(b)).find((q) => q.u1 - q.u0 > 20 && q.v1 - q.v0 > 9).y1;
    const rooms = Array.from({ length: N[0] }, (_, r) => Array.from({ length: N[1] }, (_, k) => { const u = U0 + 4 * r, v = V0 + 4 * k, [x, z] = L.at(u, v); return { r, c: k, u, v, x, z, name: String.fromCharCode(65 + r * N[1] + k), doors: {} }; }));
    for (const q of rooms.flat()) for (const [way, dr, dc] of [["out", 1, 0], ["in", -1, 0], ["low", 0, -1], ["high", 0, 1]]) { const [x, z] = L.at(q.u + 2 * dr, q.v + 2 * dc), mid_ = L.y + floor + 1, b = w.blocks.find((o) => o.sec === i && (o.mv ? o.base.y0 : o.y0) < mid_ && (o.mv ? o.mv.top : o.y1) > mid_ && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) || null;
      q.doors[way] = { b, kind: b ? b.door || "wall" : "open", to: (rooms[q.r + dr] || [])[q.c + dc] || null }; }
    const all_ = rooms.flat(); return { L, floor, rooms, all: all_, start: rooms[0][1], posts: w.tower.secs[i].foes.filter((f) => f.type === "husk").map((f) => all_.find((q) => Math.abs(f.x - q.x) < 1.8 && Math.abs(f.z - q.z) < 1.8)) }; };
  // the rooms got to from the room from through real doors alone, none of but, by how many doors it takes, as a Map from each to the one before it
  const reach = (from, but = []) => { const was = new Map([[from, null]]); for (const q of was.keys()) for (const d of Object.values(q.doors)) if (d.kind === "real" && d.to && !was.has(d.to) && !but.includes(d.to)) was.set(d.to, q); return was; };
  // on keys alone through each of the points { x, z } in turn, at a sprint if so: the seconds it took, or -1 if one was not got to. each() is called at every step
  const goTo = (list, { sprint = false, each = () => {} } = {}) => { let n = 0; for (const a of list) { let i = 0; while (i++ < 600 && Math.hypot(a.x - p.x, a.z - p.z) > 0.3) { still(); cam.yaw = Math.atan2(a.x - p.x, a.z - p.z); down("fwd"); if (sprint) down("sprint"); step(); n++; each(); } if (i > 600) { still(); return -1; } } still(); return n / 60; };
  // the same at a walk with the camera behind, as one who plays
  const walked = (list) => { for (const a of list) for (let i = 0; i < 600 && Math.hypot(a.x - p.x, a.z - p.z) > 0.25; i++) { still(); const d = Math.atan2(a.x - p.x, a.z - p.z) - cam.yaw, t = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += Math.sign(t) * Math.min(Math.abs(t), 0.05); if (Math.abs(t) < 0.4) down("fwd"); step(); DF.camUpdate(1 / 60); } still(); };
  const inRoom = (m, q, dx = 0, dz = 0) => { at(q.x + dx, m.L.y + m.floor, q.z + dz, m.L.yaw); p.state = "free"; p.hp = p.maxHp; };
  const BAD = (c) => Object.keys(c).filter((k) => c[k] !== true), told = (c, out) => ({ pass: BAD(c).length === 0, bad: BAD(c), ...out });
  const gapOf = (a, b) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.z0 - a.z1, a.z0 - b.z1, 0));
  // each section's slowest time by class, which the most its v may be is worked out from
  const TOOK = (window.__t78 = window.__t78 || {}), took = (id, cls, t) => { const q = (TOOK[id] = TOOK[id] || {}); q[cls] = Math.max(q[cls] || 0, t); };
  // f() with the game's chances drawn from a seed, so the same on every run
  const seeded = (seed, f) => { const was = Math.random; Math.random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; try { return f(); } finally { Math.random = was; } };
  // the way through the maze with its spitter killed, from its own ledge, and with husks both of them too, each from the room before its door, so into both dead ends and back: for drive's foes
  const fights = (husks) => (k) => { const i = w.tower.secs.indexOf(k), m = mazeOf(i), way = [...k.way], at_ = (q) => way.findIndex((o) => near(o.x, q.x) && near(o.z, q.z)), pt = (q, more) => ({ ...way[at_(m.start)], x: q.x, z: q.z, how: "walk", ...more });
    if (husks) for (const post of m.posts) { const from = Object.values(post.doors).find((d) => d.kind === "real").to, tree = reach(from, m.posts), fork = [...tree.keys()].find((q) => at_(q) >= 0), leg = []; for (let q = tree.get(fork); q; q = tree.get(q)) leg.push(q);
      way.splice(at_(fork) + 1, 0, ...leg.map((q) => pt(q)), pt(from, { kill: "husk" }), pt(from), ...leg.slice(0, -1).reverse().map((q) => pt(q)), pt(fork)); }
    const e = k.foes.find((f) => f.type === "spit"), b = DF.supportAt(w, e.x, e.z, e.lv + 0.01).b; way.splice(-2, 0, { ...way[way.length - 1], b: w.blocks.indexOf(b), x: e.x, y: b.y1, z: e.z, how: "sprintjump", kill: "spit" }); return way; };
  const missing = (id) => (SEC.includes(id) ? null : { pass: false, why: id + " is not found" });
`;
// The search of "no way across": past(cls, i) is how the class gets from section i onto something of a later one, of the core or of a later
// landing but by the landing that ends it: the blocks it goes by, or null. First the landing it leaves and all of its own that is on
// the way or moves, then whatever a jump reaches from any of that, and so on. A go is a sprint jump from the block a toward b, from its
// very edge or 0.9 m before it, the stick held at b, hands and all: it counts if they stand on b or hang from it. One that ends on
// anything else, the landing too, is none. What moves is asked from 6 or 8 moments of its turn, a falling stone as it comes back
// too, which adds its 8.3 m/s to a jump. A tall block in the way is gone round by its corners: from eight points of a's edge to
// the corner, a body's width out, and from there to b
export const ACROSS = `
  const go = (a, b, t, { before = 0, share = 0.5, boost = false, via = null, from = null } = {}) => { tries++; G.climb = null; G.enemies = []; G.projs = []; DF.blocksReset(w); DF.blocksStep(w, t);
    if (boost) { a.began = w.blockT - (DF.FALLER.shake + DF.FALLER.gone + (DF.FALLER.up * (a.mv.depth || DF.FALLER.depth)) / DF.FALLER.depth - 0.03); DF.blocksStep(w, 1e-6); }
    const e = {}, f = {}; for (const x of ["x", "z"]) { const lo = Math.max(a[x + "0"], b[x + "0"]), hi = Math.min(a[x + "1"], b[x + "1"]); if (lo < hi) e[x] = f[x] = lo + Math.min(0.3, (hi - lo) / 2) + share * Math.max(0, hi - lo - 0.6); else if (a[x + "1"] <= b[x + "0"]) { e[x] = a[x + "1"]; f[x] = b[x + "0"]; } else { e[x] = a[x + "0"]; f[x] = b[x + "1"]; } }
    if (via) { Object.assign(f, via); Object.assign(e, from); }
    let dx = f.x - e.x, dz = f.z - e.z, l = Math.hypot(dx, dz); if (l < 1e-6) { dx = (b.x0 + b.x1) / 2 - e.x; dz = (b.z0 + b.z1) / 2 - e.z; l = Math.hypot(dx, dz) || 1; } dx /= l; dz /= l;
    let back = 0; while (back < 2 && DF.blockFar(a, e.x - dx * (back + 0.1), e.z - dz * (back + 0.1)) === 0) back += 0.1; if (boost) back = 0.1;
    const me = p = G.player, v = p.cls.run, yaw = Math.atan2(dx, dz), low = Math.min(a.y1, b.y1) - 4; at(e.x - dx * back, a.y1, e.z - dz * back, yaw); p.state = "free"; p.hp = p.maxHp; p.ledgeCD = 0; p.on = a; p.vx = dx * v; p.vz = dz * v; let leapt = false, past = false, ok = false;
    for (let i = 0; i < 150; i++) { still(); if (via && (p.x - via.x) * dx + (p.z - via.z) * dz > -0.3) past = true; const gx = Math.max(b.x0 + 0.2, Math.min(b.x1 - 0.2, p.x)) - p.x, gz = Math.max(b.z0 + 0.2, Math.min(b.z1 - 0.2, p.z)) - p.z;
      cam.yaw = leapt && via && !past ? Math.atan2(via.x - p.x, via.z - p.z) : leapt && Math.hypot(gx, gz) > 0.2 ? Math.atan2(gx, gz) : yaw; down("fwd"); down("sprint");
      if (!leapt && !p.air) { const nx = p.x + (dx * v) / 60, nz = p.z + (dz * v) / 60; if (boost || DF.blockFar(a, nx + dx * before, nz + dz * before) > (before ? 0 : J.foot - 0.02)) { tap("jump"); leapt = true; } }
      step(); if (G.player !== me || p.y < low) break; if ((p.hang && p.hang.b === b) || (!p.air && p.on === b)) { ok = true; break; } if (p.hang || (leapt && i > 12 && !p.air && p.on !== a)) break; }
    still(); return ok; };
  // the farthest a class gets in a jump to an edge up metres over the one left, hands and body and all, and a tenth more
  const G_ = (8 * J.h) / J.air ** 2, far_ = (v, up, thrown = 0) => { const v0 = (4 * J.h) / J.air + thrown, d = v0 * v0 - 2 * G_ * (up - J.reach); return d < 0 ? -1 : 1.1 * ((v * (v0 + Math.sqrt(d))) / G_ + 0.9); };
  const span = (b) => { const q = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, lo: b.y1, hi: b.y1 }, v = b.mv; if (v && v.kind === "stream") { q[v.ax + "0"] = Math.min(b.base[v.ax + "0"], b.base[v.ax + "0"] + v.len); q[v.ax + "1"] = Math.max(b.base[v.ax + "0"], b.base[v.ax + "0"] + v.len) + v.wide; q.lo = b.base.y0; q.hi = q.lo + v.high; } else if (v && v.kind === "fall") q.lo = q.hi = v.top; else if (v && !v.kind) { const r = Math.abs(v.amp); if (v.ax === "y") { q.lo = v.hi - r; q.hi = v.hi + r; } else { q[v.ax + "0"] = v.lo - r; q[v.ax + "1"] = v.hi + r; } } return q; };
  // how many steered flights each block gets, and how far out of reach by height what they are flown at may be
  const STEERED = 3000, SLACK = 0.75; let tries = 0;
  const past = (cls, i, made) => { DF.setClass(cls); climb(i, made); w.hazards = []; const list = w.blocks, lands = list.filter(isLand), spans = list.map(span), run_ = DF.CLASSES[cls].run, was = new Map();
    const later = (b) => (b.sec === undefined ? !isLand(b) || lands.indexOf(b) > i + 1 : b.sec > i), mine = (b) => b.sec === i || b === lands[i];
    for (const q of w.tower.secs[i].way) if (mine(list[q.b])) was.set(q.b, null); list.forEach((b, j) => { if (b.sec === i && b.mv && !b.door) was.set(j, null); });
    // the corners of what is too high to get onto, near the landing that ends the section
    const near_ = lands[i + 1], posts = list.filter((b) => !b.mv && b.y1 > near_.y1 + 3 && b.sec !== undefined && gapOf(b, near_) < 12).flatMap((b) => [[b.x0 - 0.5, b.z0 - 0.5], [b.x0 - 0.5, b.z1 + 0.5], [b.x1 + 0.5, b.z0 - 0.5], [b.x1 + 0.5, b.z1 + 0.5]]).map(([x, z]) => ({ x, z }));
    for (const j of was.keys()) { const a = list[j], A = spans[j], sway = a.mv && !a.mv.kind, y = sway && a.mv.ax === "y", per = sway && a.mv.per, times = per ? Array.from({ length: y ? 8 : 6 }, (_, n) => 0.05 + (n * per) / (y ? 8 : 6)) : a.mv && a.mv.kind === "stream" ? [1, 2, 3] : [0.05];
      for (let m = 0; m < list.length; m++) { const b = list[m]; if (was.has(m) || b.door || !(later(b) || mine(b))) continue; const B = spans[m];
        const found = () => { was.set(m, j); return later(b); };
        for (const boost of a.mv && a.mv.kind === "fall" ? [false, true] : [false]) { const most = far_(run_, B.lo - A.hi, boost ? 8.3 : sway && y ? 2.6 : 0); if (was.has(m) || gapOf(A, B) > most) continue; let got = false;
          for (const t of times) for (const before of boost ? [0] : [0, 0.9]) for (const share of [0.5, 0, 1]) if (!got && go(a, b, t, { before, share, boost })) got = true;
          if (!got && later(b)) for (const via of posts) { const pt = (q, e) => ({ x: Math.max(e.x0, Math.min(e.x1, q.x)), z: Math.max(e.z0, Math.min(e.z1, q.z)) }), on = pt(via, b), rest_ = Math.hypot(on.x - via.x, on.z - via.z), mx = (a.x0 + a.x1) / 2, mz = (a.z0 + a.z1) / 2;
            for (const from of [[a.x0, a.z0], [mx, a.z0], [a.x1, a.z0], [a.x0, mz], [a.x1, mz], [a.x0, a.z1], [mx, a.z1], [a.x1, a.z1]].map(([x, z]) => ({ x, z }))) if (!got && Math.hypot(from.x - via.x, from.z - via.z) + rest_ <= most) for (const t of times) if (!got && go(a, b, t, { boost, via, from })) got = true; }
          if (got && found()) { const L = F(i), way = []; for (let n = m; n !== null; n = was.get(n)) { const q = L.box(list[n]); way.unshift((list[n].sec ?? "none") + ": " + [q.u0, q.u1, q.v0, q.v1].map((v) => +v.toFixed(1)).join("/") + " top " + +q.y1.toFixed(1) + (n === m && boost ? " as the stone comes back" : "")); } return way; } } } }
    return null; };
  // The same question of flights that are steered: steered(cls, i, { made, n }) lets the class jump n times from each block of section i, and from the landing it leaves, that has
  // something of a later section within the farthest jump, reached by past or not. Each goes at a sprint in five directions, one after the other at moments of its own, from a place of its own
  // where feet can stand on the block, and a moment of its own of what moves; a stone that falls is left as it comes back nine times in ten. It jumps at once, at the edge or late, up to JUMP.late s after it.
  // Half have Jump pressed again as they come down, so they hop on from the rim of the landing, from any other block or off its edge by the hands, and one in seven dodges. Every other one is drawn anew and the rest are the best
  // one yet from there, shaken (by a lot, a little or a hair, now and then with another way of leaving), so that it feels its way toward what it has come nearest to. Drawn from a seed, so it is the same on every run. The climb is live, its lava far down, so the game
  // itself says when the landing is taken, and that ends the flight: what is got to before it is a way past. With middle the test says it instead, as the game once did: only with the player's middle over it.
  // So are the flights of what throws a player (throwers, below), each begun as the game begins it and then steered as the rest; thrown: false leaves them out, and skip(b) is which blocks no jump is made from. What is up to SLACK (0.75 m) too
  // high for a jump or a throw is flown at all the same, so that a miss by height is measured as one by distance is. No flight begins where a body has no room.
  // { way, won, flights, near, thrown }: thrown how many were begun by each kind of thrower, way the first that got past, won how many did, near how many metres the nearest of the others was off what it would have held, by the hands or the body's side, so feet, which hold 0.2 m
  // past an edge, are farther off still
  // hz is the steps a second it is flown at: a jump is not the same at every rate, as each step takes a piece of it with the speed it ends with
  // throwers(i) is what of section i throws a player: each jump pad, each runnable face and each rope, as { how, far(B), put(P) }. far(B) is the farthest such a flight gets to something of the span B (far_),
  // and put(P) begins the one P draws, by the game's own steps, and returns how many seconds the move is held before Jump is pressed, 0 with nothing to press, or -1 if it did not begin.
  // - a pad: come down on anywhere, any way, at up to the speed of a kick off a wall, the fastest anyone comes to one;
  // - a face: caught anywhere along it, either way, at up to a run, as high as a jump from what is within 10 m of it takes the feet, and kicked off from at once to the run's end;
  // - a rope: held anywhere along it, at any place of any swing it can be pumped to (ROPE.maxA at its highest), a little across it too, and left by Jump.
  const KICK = DF.WALLRUN.push, LEAP = (4 * J.h) / J.air, flown = (x, y, z, vx, vy, vz) => { at(x, y, z, Math.atan2(vx, vz)); Object.assign(p, { state: "air", air: true, vx, vy, vz, topV: Math.hypot(vx, vz), hp: p.maxHp }); };
  const throwers = (i) => { const run_ = p.cls.run, fast = Math.hypot(run_, KICK), out = [], mine = w.blocks.filter((b) => b.sec === i || b === w.blocks.filter(isLand)[i]);
    for (const a of mine) { if (a.pad) { const up = Math.sqrt(2 * G_ * DF.JUMPPAD.h) - LEAP;
        out.push({ how: "a pad", box: a, far: (B) => far_(fast, B.lo - a.y1 - SLACK, up) - gapOf(a, B), put: (P, hz) => { const g = P.th * 2 * Math.PI; flown(a.x0 + P.u * (a.x1 - a.x0), a.y1 + 0.05, a.z0 + P.v * (a.z1 - a.z0), Math.sin(g) * P.s * fast, -3, Math.cos(g) * P.s * fast); run(0.05, () => p.vy < 5, hz); return p.state === "air" && p.vy > 5 ? 0 : -1; } }); }
      for (const f of a.run ? ["x0", "x1", "z0", "z1"].filter((k) => a.run[k]) : []) { const nx = f[0] === "x" ? (f[1] === "1" ? 1 : -1) : 0, nz = f[0] === "z" ? (f[1] === "1" ? 1 : -1) : 0, len = nx ? a.z1 - a.z0 : a.x1 - a.x0;
        const top = Math.min(a.y1 - J.body, Math.max(...mine.filter((b) => b !== a && b.y1 < a.y1 && gapOf(a, b) < 10).map((b) => b.y1 + (b.pad ? DF.JUMPPAD.h : J.h))));
        out.push({ how: "a wall run", box: a, far: (B) => far_(fast, B.lo - top - 0.35 - SLACK) - gapOf(a, B), put: (P, hz) => { const g = P.az < 0.5 ? 1 : -1, o = P.u * len, d = p.r + 0.03, s = 1.6 + P.s * (run_ - 1.6), tx = nx ? 0 : g, tz = nx ? g : 0;
          flown(nx ? a[f] + nx * d : a.x0 + o, top - P.v * 2.5, nz ? a[f] + nz * d : a.z0 + o, tx * s - nx * 2, 0, tz * s - nz * 2); cam.yaw = Math.atan2(tx - nx, tz - nz); down("fwd"); run(0.1, () => p.state !== "wall", hz); return p.state === "wall" ? P.th * DF.WALLRUN.t : -1; } }); } }
    for (const r of w.ropes) { if (r.sec !== i) continue; const max = DF.ROPE.maxA, speed = (d, th) => Math.sqrt(Math.max(0, 2 * G_ * d * (Math.cos(th) - Math.cos(max))));
      const far = (B) => Math.max(...[0, 0.2, 0.4, 0.6, 0.8, 1, 1.2].map((th) => { const v = speed(r.len, th), m = far_(v * Math.cos(th), B.lo - (r.y - r.len * Math.cos(th) - DF.ROPE.hands) - SLACK, v * Math.sin(th) + DF.ROPE.hop - LEAP); return m < 0 ? m : m + r.len * Math.sin(th); })) - gapOf({ x0: r.x, x1: r.x, z0: r.z, z1: r.z }, B);
      out.push({ how: "a rope", box: { x0: r.x, x1: r.x, z0: r.z, z1: r.z, y0: r.y - r.len, y1: r.y - r.len }, far, put: (P, hz) => { const d = r.len - P.v * 1.4, th = max * Math.sqrt(P.th), g = P.az * 2 * Math.PI, b = (P.u - 0.5) * 0.6; flown(r.x, r.y - d - DF.ROPE.hands, r.z, 0, 0, 0); run(0.05, () => p.state !== "rope", hz); if (p.state !== "rope") return -1;
        const R = p.rope, v = speed(R.d, th) * Math.sqrt(P.s), c = Math.cos(b) * v, e = Math.sin(b) * v, sx = Math.sin(g), sz = Math.cos(g); R.x = r.x + R.d * Math.sin(th) * sx; R.z = r.z + R.d * Math.sin(th) * sz; R.y = r.y - R.d * Math.cos(th); R.vx = sx * Math.cos(th) * c + sz * e; R.vz = sz * Math.cos(th) * c - sx * e; R.vy = Math.sin(th) * c; return 1e-9; } }); }
    return out; };
  const steered = (cls, i, { made, n = 400, hz = 60, all = false, middle = false, thrown = true, skip = () => false } = {}) => { DF.setClass(cls); climb(i, made); w.hazards = []; const C0 = G.climb; let seed = 20261215; const R_ = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, among = (a, b) => a + R_() * (b - a);
    const L = F(i), list = w.blocks, lands = list.filter(isLand), end = lands[i + 1], run_ = DF.CLASSES[cls].run, later = (b) => !b.door && (b.sec === undefined ? !isLand(b) || lands.indexOf(b) > i + 1 : b.sec > i), falls = (b) => !!b.mv && b.mv.kind === "fall", sways = (b) => !!b.mv && !b.mv.kind;
    const past_ = list.filter(later).map((b) => [b, span(b)]), reach = (a) => { const A = span(a); return past_.filter(([, B]) => gapOf(A, B) <= far_(run_, B.lo - A.hi - SLACK, falls(a) ? 8.3 : sways(a) ? 2.6 : 0)).map(([b]) => b); };
    const out = { way: null, won: 0, flights: 0, from: 0, near: Infinity }, lead = J.foot - 0.02, LATE = Math.round(J.late * hz), step = () => run(1 / hz, null, hz);
    const starts = list.filter((a) => !a.door && !skip(a) && (a.sec === i || a === lands[i])).map((a) => ({ a, to: reach(a) })); if (thrown) for (const T of throwers(i)) starts.push({ a: T.box, T, to: past_.filter(([, B]) => T.far(B) >= 0).map(([b]) => b) });
    for (const { a, T, to } of starts) { if (!to.length) continue; out.from++; let best = null;
      const leaves = () => (R_() < 0.2 ? "once" : R_() < 0.4 ? "edge" : "late");
      const draw = () => ({ u: R_(), v: R_(), t: R_() * 6, boost: falls(a) && R_() < 0.9, back: among(0.02, 0.12), leave: leaves(), wait: Math.floor(R_() * LATE), hop: R_() < 0.5, dodge: R_() < 0.15 ? among(0, 0.6) : -1, a: [0, 0, 0, 0, 0].map(() => among(-0.9, 2)), c: [among(0.1, 0.5), among(0.3, 0.8), among(0.5, 1.1), among(0.7, 1.5)], ...(T && { s: R_(), th: R_(), az: R_() }) });
      const shake = (P) => { const s = (v, d) => v + (R_() * 2 - 1) * d, k = [1, 0.3, 0.1][Math.floor(R_() * 3)], in_ = (v) => Math.max(0, Math.min(1, s(v, 0.2 * k))); return { ...P, ...(T && { s: in_(P.s), th: in_(P.th), az: in_(P.az) }), u: Math.max(0, Math.min(1, s(P.u, 0.2 * k))), v: Math.max(0, Math.min(1, s(P.v, 0.2 * k))), t: Math.max(0, s(P.t, 0.3 * k)), leave: R_() < 0.2 ? leaves() : P.leave, wait: R_() < 0.3 ? Math.floor(R_() * LATE) : P.wait, a: P.a.map((v) => s(v, 0.35 * k)), c: P.c.map((v) => s(v, 0.15 * k)) }; };
      for (let m = 0; m < n && (all || !out.way); m++) { const P = best && m % 2 ? shake(best.P) : draw(); out.flights++; G.enemies = []; G.projs = []; DF.blocksReset(w); DF.blocksStep(w, P.t);
        G.climb = middle ? null : { ...C0, at: i, secs: C0.secs.map((s) => ({ ...s })), lava: { y: -500, from: -500, t: 99, on: false } };
        if (P.boost) { a.began = w.blockT - (DF.FALLER.shake + DF.FALLER.gone + (DF.FALLER.up * (a.mv.depth || DF.FALLER.depth)) / DF.FALLER.depth - P.back); DF.blocksStep(w, 1e-6); }
        const q = L.box(a), pu = q.u0 - lead + P.u * (q.u1 - q.u0 + 2 * lead), pv = q.v0 - lead + P.v * (q.v1 - q.v0 + 2 * lead), [x, z] = L.at(pu, pv), me = p = G.player, low = Math.min(a.y1, ...to.map((b) => b.y1)) - 4, dir = (t) => L.yaw - P.a[P.c.filter((c) => t >= c).length]; let leapt = false, off_ = 0, t = 0, off = Infinity, got = null, rim = false;
        let held = 0; if (T) { if ((held = T.put(P, hz)) < 0) { out.flights--; continue; } if (!held) leapt = true; (out.thrown = out.thrown || {})[T.how] = (out.thrown[T.how] || 0) + 1; }
        else { if (!DF.roomAt(w, x, z, a.y1, p.r, J.body)) { out.flights--; continue; } at(x, a.y1, z, dir(0)); p.state = "free"; p.hp = p.maxHp; p.ledgeCD = p.coyT = p.jumpT = 0; p.on = a; p.vx = Math.sin(dir(0)) * run_; p.vz = Math.cos(dir(0)) * run_; }
        for (let k = 0; k < (170 * hz) / 60; k++) { still(); down("fwd"); down("sprint"); if (T && !leapt) { if (p.state === "air" || (held -= 1 / hz) <= 0) { if (p.state !== "air") tap("jump"); leapt = true; } } else cam.yaw = dir(t); if (leapt) t += 1 / hz; if (T && !t) { step(); continue; }
          if (leapt) { if (P.hop && (p.vy < 0 || !p.air || p.hang)) tap("jump"); if (P.dodge >= 0 && Math.abs(t - P.dodge) < 0.54 / hz) tap("dodge"); }
          else if (!T && (p.air ? off_++ >= P.wait : P.boost || P.leave === "once" || (P.leave === "edge" && DF.blockFar(a, p.x + p.vx / hz, p.z + p.vz / hz) > lead))) { tap("jump"); leapt = true; }
          step(); if (G.player !== me || p.y < low) break; const on = p.hang ? p.hang.b : !p.air ? p.on : null; if (on && later(on)) { got = on; break; }
          if (middle ? !p.air && p.on === end && DF.blockFar(end, p.x, p.z) === 0 : G.climb.at > i) break; if (on === end && !p.hang) rim = true; if (on && leapt && k > hz / 5 && (on !== a || k > (hz * 2) / 3) && !P.hop) break;
          if (leapt && (middle || !rim)) for (const b of to) { const d = Math.max(0, DF.blockFar(b, p.x, p.z) - p.r) + Math.max(0, b.y1 - p.y - J.reach);
            // what has a wall before it is farther than it looks
            if (d < off) off = Math.min(off, DF.blockRay(w, p.x, p.y + 1, p.z, Math.max(b.x0, Math.min(b.x1, p.x)), b.y1 + 0.05, Math.max(b.z0, Math.min(b.z1, p.z))) === 1 ? d : d + 3); } }
        const how = (P.boost ? " as the stone comes back" : "") + (T ? " thrown by " + T.how : "") + (rim ? " by the landing's rim" : "");
        if (got) { out.won++; if (!out.way) { const E = L.box(got), r1 = (v) => +v.toFixed(1); out.way = { from: [q.u0, q.u1, q.v0, q.v1, q.y1].map(r1).join("/") + how, onto: (got.sec ?? "none") + ": " + [E.u0, E.u1, E.v0, E.v1, E.y1].map(r1).join("/"), left: [pu, pv].map(r1).join("/"), leave: T ? "thrown" : P.boost ? "once" : P.leave, steered: P.a.map((v) => +v.toFixed(2)), at: P.c.map((v) => +v.toFixed(2)) }; } best = null; }
        else { if (off < out.near) { out.near = off; out.by = [q.u0, q.v0, q.y1].map((v) => v.toFixed(1)).join("/") + how + (P.boost || T ? "" : ", " + P.leave); } if (!best || off < best.off) best = { P, off }; } } }
    still(); G.climb = C0; out.near = +out.near.toFixed(2); return out; };
  // offDoors(cls, i, { hz, n }) is how near the class gets to a hold on a wall of the maze of section i off a door as it opens: its top can be stood on while it goes down, and jumped from. n flights before each side of each real door that a
  // room or the landing is on, from 0.6 to 3.4 m off it (eight times as many, and to 6.7, before the front one, so from the pad), at rest or on the run: a sprint at it, Jump where the flight says (at once or as the door begins to go, four times in five: later, its top is down before the feet are up), Jump again as the feet come down on anything, and the stick turned from then on. It ends as they come down on anything but that door.
  // Two in three are the best yet, shaken: the highest off a door's top, or until one has stood on it the one whose feet were the least over it as they came within JUMP.foot of it, as they land on what is no farther under them than they fall in a step (what has not yet got the feet 1.5 m up is let go of every n flights, and they begin anew). { way, won, flights, stood, near }: stood how many stood on a door's top, way and won those that hung from a wall or stood on one, near how far under a wall's top the hands of the highest were
  const offDoors = (cls, i, { made, hz = 60, n = 120 } = {}) => { DF.setClass(cls); climb(i, made); w.hazards = []; let seed = 20261216; const R_ = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, among = (a, b) => a + R_() * (b - a), C0 = G.climb, L = F(i), floor = L.y + mazeOf(i).floor, run_ = p.cls.run;
    const walls = w.blocks.filter((b) => b.sec === i && !b.mv && b.y1 > L.y + 3 && L.box(b).u1 < 29), top = Math.min(...walls.map((b) => b.y1)), doors = w.blocks.filter((b) => b.sec === i && b.door === "real"), out = { way: null, won: 0, flights: 0, stood: 0, near: Infinity }; let best = null;
    for (const d of doors) for (const side of [1, -1]) { const [mx, mz] = mid(d), tx = d.x1 - d.x0 < d.z1 - d.z0, front = L.box(d).u0 < 4.5, far = front ? 6.7 : 3.4;
      for (let m = 0; m < (front ? 8 * n : n); m++) { if (m % n === 0 && best && best.good < 11.5) best = null; const k_ = [1, 0.3, 0.1][Math.floor(R_() * 3)], s = (v, e) => v + (R_() * 2 - 1) * e * k_, B = best && m % 3 ? best.P : null, P = B ? { off: Math.max(0.6, Math.min(far, s(B.off, 0.3))), v: B.v, to: s(B.to, 0.2), at: s(B.at, 0.15), a1: s(B.a1, 0.1), a2: s(B.a2, 0.4) } : { off: among(0.6, far), v: R_() < 0.5 ? 0 : 1, to: among(-1.2, 1.2), at: R_() < 0.2 ? among(0.3, 4.6) : among(2.6, 4.6), a1: among(-0.3, 0.3), a2: among(-2, 2) };
        const x = mx + (tx ? side * P.off : P.to), z = mz + (tx ? P.to : side * P.off), y = DF.supportAt(w, x, z, floor + 0.02).y; if (y < L.y - 0.1) continue; DF.blocksReset(w); if (!DF.roomAt(w, x, z, y, 0.45, J.body)) continue; out.flights++; G.enemies = []; G.projs = []; G.climb = { ...C0, at: i, secs: C0.secs.map((q) => ({ ...q })), lava: { y: -500, from: -500, t: 99, on: false } };
        const a0 = tx ? Math.atan2(-side, 0) : Math.atan2(0, -side), me = p = G.player; at(x, y, z, a0); p.state = "free"; p.hp = p.maxHp; p.ledgeCD = p.coyT = p.jumpT = 0; p.vx = Math.sin(a0) * run_ * P.v; p.vz = Math.cos(a0) * run_ * P.v; let leapt = 0, stood = -1, hi = 0, got = false, gap = 9;
        for (let k = 0; k < 2.2 * hz; k++) { still(); down("fwd"); down("sprint"); cam.yaw = a0 + (leapt > 1 ? P.a2 : P.a1); if (!leapt) { if (DF.blockFar(d, p.x, p.z) <= P.at) { tap("jump"); leapt = 1; } } else if (p.air && p.vy < 0) tap("jump"); const was = p.vy;
          run(1 / hz, null, hz); if (G.player !== me || p.y < L.y - 2) break; if (leapt && p.air && p.vy > was + 3 && k > 2 && was < 1) leapt++; if (!p.air && p.on === d && p.y > floor + 0.02) stood = Math.max(stood, p.y - floor); if (leapt === 1 && p.air && p.y > d.y1 && d.y1 > floor && DF.blockFar(d, p.x, p.z) <= J.foot) gap = Math.min(gap, p.y - d.y1 + Math.max(0, p.vy) / 10); if (leapt > 1 && p.state === "air") hi = Math.max(hi, p.y); const b = p.hang ? p.hang.b : !p.air ? p.on : null; if (b && walls.includes(b)) { got = true; break; } if (leapt && k > 3 && b && b !== d) break; }
        if (stood > 0) out.stood++; if (got) { out.won++; if (!out.way) out.way = { door: [L.u({ x: mx, z: mz }), L.v({ x: mx, z: mz })].map(Math.round).join("/"), ...Object.fromEntries(Object.entries(P).map(([k, v]) => [k, +v.toFixed(2)])) }; best = null; continue; } if (hi) out.near = Math.min(out.near, top - hi - J.reach); const good = stood > 0 ? 10 + Math.max(hi - floor, stood) : -gap; if (!best || good > best.good) best = { P, good }; } }
    still(); G.climb = C0; out.near = +out.near.toFixed(2); return out; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
const look = (name, body, pitch) => ({
  ...step("look at " + name, `${body} cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render(); return { pass: true, draws: DF.R.stats.draws };`, "t78-" + name),
  wait: 1500,
});

// the steps that are one section's own, by its id, and those of no section, which a run of one leaves out
const OWN = { corridor: ["the corridor"], bob: ["the bobbing platforms"], ropes: ["the runs"], bridge: ["the bridge's times"], maze: ["the maze with a fight", "the maze", "over the maze", "the maze's foes", "the spitter", "a death in the maze"] };
const asked = ({ name }) => {
  const shot = name.startsWith("look at ") && name.slice(8).split("-")[0], own = Object.keys(OWN).find((id) => OWN[id].includes(name));
  return !ONLY || (name !== "no way across, asked rightly" && !name.startsWith("a whole climb") && (shot || own || ONLY) === ONLY);
};
export default [
  step("the sections", `
    // those built are those of lib/course.mjs, in their order, so that a section taken out or not yet put in is told here
    const c = {}; for (const id of TOWER) c[id + " is found"] = SEC.includes(id); c.order = SEC.join() === TOWER.join(); c.signs = DF.TOWER_SECTIONS.every((s, i) => s.name.startsWith(i + 1 + " "));
    c.classes = ALL.join() === ${JSON.stringify(CLASSES)}.join() || [...ALL].sort().join() === ${JSON.stringify([...CLASSES].sort())}.join();
    return told(c, { sections: SEC });`),
  ...CLASSES.map((cls) =>
    step("every class, " + cls, `
    // from four moments of what moves, spread over the bridge's 10 s turn, the longest there is, so that they fall apart in its gusts' 5 s and a bobbing platform's 6 s too (no more than 0.35 of any of the three between two of them): each section's times, its slowest (what its v is bounded by) and its least margin
    const c = {}, out = {}, v = DF.TOWER_SECTIONS.map((s) => s.v);
    for (const [i, id] of PARTS) { const s = []; let margin = Infinity; for (const late of [0, 2.5, 4.25, 6.75]) { const r = drive("${cls}", id, null, "tower", late); s.push(r.why || +r.t.toFixed(1)); margin = Math.min(margin, r.lava); if (r.ok) took(id, "${cls}", r.t);
        c[id + " from " + late] = r.ok && r.carried === 0 && G.climb.at === i + 1 && G.climb.secs[i].backs === 0; }
      c[id + " margin"] = margin >= 5 && margin < Infinity; out[id] = { s, slowest: Math.max(...s), "margin s": +margin.toFixed(1), "margin m": +(margin * v[i]).toFixed(1) }; }
    return told(c, out);`),
  ),
  step("the maze with a fight", `
    // each class through section 6 with its foes killed by its own light attacks, three times with other chances, of which a shot may knock it off a ledge once (the seed decides: with 1 the Tanker is shot into the lava both ways, with 2 and 3 it is not): the spitter alone, on the way that is right, and both husks too, so into both dead ends: 5 s or more to the lava at every moment then too
    const no = missing("maze"); if (no) return no; const c = {}, out = {}; quiet(() => { for (const cls of ALL) for (const [how, husks] of [["spitter", false], ["all", true]]) { const s = []; let margin = Infinity, hp = 1, won = 0;
      for (const seed of [1, 2, 3]) { const r = seeded(seed, () => drive(cls, "maze", () => { hp = Math.min(hp, G.player.hp / G.player.maxHp); }, "tower", 0, fights(husks))); s.push(r.why || +r.t.toFixed(1)); if (!r.ok || !G.climb.done || G.climb.secs[N - 1].backs) continue; won++; margin = Math.min(margin, r.lava); if (!husks) took("maze", cls, r.t); }
      c[how + " " + cls] = won >= 2; c[how + " " + cls + " margin"] = margin >= 5 && margin < Infinity; out[how + " " + cls] = { s, "margin s": +margin.toFixed(1), health: Math.round(100 * hp) + "%" }; } });
    // and a point that asks for an enemy that is not there fails: else a way with no foe on it would pass as fought
    quiet(() => { const r = drive("tanker", "maze", null, "tower", 0, (k) => k.way.slice(0, 2).map((q) => ({ ...q, kill: "nobody" }))); out.nobody = r.why; c.nobody = !r.ok; });
    return told(c, out);`),
  step("the lava's speeds", `
    // each section's is faster than the one before, and no faster than lets it come to the next landing in k times the slowest class's time, k from 2 in the first to 1.6 in the last: that is 17 m, as it waits 8 m under the landing it leaves
    const c = {}, out = {}, S_ = DF.TOWER_SECTIONS, up_ = DF.LAVA.under + DF.TOWER.rise; S_.forEach((s, i) => { c[s.id + " faster"] = !i || s.v > S_[i - 1].v; });
    for (const [i, id] of PARTS) { const k = 2 - (0.4 * i) / (N - 1), t = Math.max(...Object.values(TOOK[id] || {})), most = up_ / (k * t); out[id] = { v: S_[i].v, most: +most.toFixed(3), k: +k.toFixed(2), slowest: +t.toFixed(1) }; c[id + " at most"] = Object.keys(TOOK[id] || {}).length === ALL.length && S_[i].v <= most; }
    return told(c, out);`),
  ...["tanker", "ranger"].map((cls) =>
    step("a whole climb, " + cls, `
    // from the foot to the top in one climb, nothing begun anew between two sections: the spitter killed on the way, both husks left asleep.
    // Each section has a seed of its own, its number: the maze's matters, as a shot on the way to the spitter may knock them into the lava, which here is a failure. It is 6; with 1 to 12 the Tanker got through in 2:00 to 2:01
    const c = {}, out = {}; quiet(() => { still(); DF.enterCourse(); DF.climbsDrop(); DF.setClass("${cls}"); const legs = SEC.map((id) => rehearse(course(id, "tower"))); DF.enterTower(); DF.show("play"); cur(); const C = G.climb; let steps = 0, least = Infinity; c.kept = C.practice === false && C.at === 0;
      for (const [i, id] of SEC.entries()) { const r = seeded(i + 1, () => drive("${cls}", id, () => { if (C.live) steps++; }, "tower", 0, id === "maze" && fights(false), legs[i])); out[id] = r.why || [+r.t.toFixed(1), +r.lava.toFixed(1)]; steps++; least = Math.min(least, r.lava); c[id] = r.ok && G.climb === C && C.at === i + 1; if (!c[id]) break; }
      c.top = C.done && !C.live && C.at === N; c.clean = C.secs.every((s) => s.backs === 0 && s.t > 0); c.sum = near(C.t, C.secs.reduce((t, s) => t + s.t, 0), 1e-9) && near(C.t, steps / 60, 1e-6); out.time = DF.climbClock(C.t, true); out["margin s"] = +least.toFixed(1); out["18 of them"] = DF.climbClock((C.t * 18) / N, false); c.margin = least >= 5;
      const all_ = DF.climbsAll(), k = all_[0]; c.record = all_.length === 1 && !DF.climbOpen() && k.at === C.began && k.done && k.t === C.t && k.n === N && k.cls.join() === "${cls}" && JSON.stringify(k.secs) === JSON.stringify(C.secs); c.best = DF.climbBest(DF.TOWER.lay).climb.at === C.began;
      DF.enterCourse(); DF.climbsDrop(); }); DF.setClass("tanker"); climb(0); return told(c, out);`),
  ),
  step("a landing is safe", `
    const c = {}, out = { spots: 0 };
    for (const i of ENDS) for (const [a, b] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) { climb(i); const q = w.tower.lands[i], r = DF.TOWER.land / 2 - p.r, x = q.pad.x + a * r, z = q.pad.z + b * r, me = p; let bad = "";
      at(x, q.y, z, q.pad.yaw); p.state = "free"; out.spots++; run(30, () => { if (G.player !== me) bad = "sent back"; else if (p.state !== "free" || p.hp !== p.maxHp) bad = p.state; else if (Math.hypot(p.x - x, p.z - z) > 1e-6 || p.y !== q.y) bad = "moved"; return !bad; }); c[i + " at " + a + "," + b + (bad && ": " + bad)] = !bad && G.climb.at === i; }
    return told(c, out);`),
  step("each can be lost", `
    // on every block of a section, each 3 m of it, whether one gets there or not: the lava has them in the end, and they have taken no landing by standing still
    const c = {}, out = {};
    for (const [i, id] of PARTS) { climb(i); const v = w.tower.secs[i].v, n = w.blocks.length; let most = 0, spots = 0;
      for (let j = 0; j < n; j++) { const b0 = w.blocks[j]; if (b0.sec !== i) continue; const dx = b0.x1 - b0.x0, dz = b0.z1 - b0.z0, k = Math.max(1, Math.ceil(Math.max(dx, dz) / 3));
        for (let m = 0; m < k; m++) { DF.towerBack(); G.enemies = []; cur(); const b = w.blocks[j], s = (m + 0.5) / k, stream = b.mv && b.mv.kind === "stream"; if (stream) until(() => b.y1 >= b.base.y0 + b.mv.high - 1e-6, 900); else run(0.05);
          const me = p; at(b.x0 + (dx > dz ? s : 0.5) * dx, b.y1, b.z0 + (dx > dz ? 0.5 : s) * dz); p.state = "free"; spots++;
          const t = run((b.y1 + 6 - w.tower.lands[i].y + DF.LAVA.under) / v + 20, () => G.player === me, 30) / 30; most = Math.max(most, t); if (G.player === me || G.climb.at !== i) { const q = F(i).box(b); c[id + " " + [q.u0, q.u1, q.v0, q.v1, q.y1].map((e) => +e.toFixed(1)).join("/")] = false; } } }
      out[id] = { spots, "longest s": +most.toFixed(0) }; c[id] = spots > 5; }
    return told(c, out);`),
  step("no way across, asked rightly", ACROSS + `
    // a section as wide as the first put after it comes within a step of it at the landing's inner corner: the search finds that
    const c = {}, out = {}, way = past("tanker", 0, DF.genTower([DF.TOWER_SECTIONS[0], { ...DF.TOWER_SECTIONS[0], id: "wide" }])); c.wide = !!way; out.wide = way;
    // a miss by height counts as one by distance: with the first platform 0.6 m over its landing, as it once was, the hands from the corridor's last ledge are 0.1 m too low for it, and no flight holds it, but each class's nearest is under 0.5 m off
    const O = DF.TOWER_BOB, was = { low: O.low, rise: O.rise }, at2 = SEC.indexOf("bob"); let near2; try { Object.assign(O, { low: 0.6, rise: 1.3 }); near2 = DF.genTower(); } finally { Object.assign(O, was); }
    quiet(() => { for (const cls of ["ranger", "healer", "tanker"]) { const r = steered(cls, at2 - 1, { made: near2, n: STEERED }); c["by height " + cls] = !r.way && r.near > 0.1 && r.near < 0.5; out["by height " + cls] = [r.near, r.by]; } });
    // the first two sections as they once were: stones that fell in the last two rows, behind a wall of 1.75 m at the corner. From the last one's a turned flight goes round that wall, over
    // the landing and onto the corridor, which no straight one does: the steered ones find it for a light, a middling and a heavy class
    const R = DF.TOWER_STONES, E = DF.TOWER_RUSH, rows = R.rows, fence = E.fence; let old, rim; try { R.rows = [...rows.slice(0, -2), [2, 0.8, "OOx"], [2, 0.8, "OOx"]]; E.fence = 1.75; old = DF.genTower(DF.TOWER_SECTIONS.slice(0, 2)); R.rows = rows; E.fence = 2.25; rim = DF.genTower(DF.TOWER_SECTIONS.slice(0, 2)); } finally { R.rows = rows; E.fence = fence; }
    quiet(() => { for (const cls of ["ranger", "healer", "tanker"]) { const r = steered(cls, 0, { made: old, n: STEERED }); c["steered " + cls] = !!r.way && r.way.from.includes("comes back"); out[cls] = r; }
      // and as a landing once counted, only with the player's middle over it: one who comes down on its rim with Jump pressed again hops on over it (the wall 2.25 m, as it then was)
      for (const cls of ["ranger", "healer", "tanker"]) { const r = steered(cls, 0, { made: rim, middle: true, n: STEERED }); c["rim " + cls] = !!r.way && r.way.from.includes("by the landing's rim"); out["rim " + cls] = r; } });
    // what throws a player, each alone in a tower of two small sections: 10 m or more from the second one's first block, which is level with the landing between and 1.5 m past it, so no jump gets there;
    // a run along a wall and the kick off it does (the top of that wall, which nobody gets onto, is left out), and a swing let go of. And the ropes' last pad as it is, with the bridge's first block as low as a pad's throw gets to: so it is its height that keeps it off
    const ends = (c, from, to, f) => { c.go(-3, 0, from, "walk"); f(); c.go(63, 0, to, "jump"); }, two = (f) => DF.genTower([{ id: "a", name: "1 A", v: 0.2, build: (c, from, to) => ends(c, from, to, () => f(c)) }, { id: "b", name: "2 B", v: 0.2, build: (c, from, to) => ends(c, from, to, () => c.add(1.5, 5, 0, 3, 0)) }]);
    const THROWN = { "a wall run": two((c) => { c.add(40, 50, -3, 3, 9); c.add(50.5, 58.5, -2, -1, 15, 5, null, { run: "v1" }); }), "a rope": two((c) => { c.add(38, 46, -3, 3, 9); c.rope(53, 0, 17, 6); }) };
    quiet(() => { for (const [how, made] of Object.entries(THROWN)) for (const cls of ["ranger", "tanker"]) { const o = { made, n: STEERED, skip: (b) => !!b.run }, r = steered(cls, 0, o), plain = steered(cls, 0, { ...o, thrown: false }); c[how + " " + cls] = !!r.way && r.way.from.includes("thrown by " + how); c[how + " alone " + cls] = !plain.way; out[how + " " + cls] = [r, plain.flights]; }
      const Y = DF.TOWER_SWAY, i = SEC.indexOf("ropes"); if (!Y || i < 0) { c["a pad"] = false; return; } const up_ = Y.up; let low; try { Y.up = 1.3; low = DF.genTower(); } finally { Y.up = up_; }
      for (const cls of ["ranger", "healer", "tanker"]) { const o = { made: low, n: STEERED, skip: (b) => !!b.run }, r = steered(cls, i, o), plain = steered(cls, i, { ...o, thrown: false }); c["a pad " + cls] = !!r.way && r.way.from.includes("thrown by a pad"); c["a pad alone " + cls] = !plain.way; out["a pad " + cls] = [r, plain.flights]; } });
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  ...CLASSES.map((cls) =>
    step("no way across, " + cls, ACROSS + `
    const c = {}, out = {}; quiet(() => { for (const [i, id] of INTO) { tries = 0; const way = past("${cls}", i); c[id] = !way; out[id] = { straight: way || tries + " tries" };
        // at the rate of steps that comes nearest there, of 60 a second and 30, as a phone may run (30 past the corridor, 60 past the rest, or no different), or with RATES=both at both
        for (const hz of ${JSON.stringify(process.env.RATES === "both")} ? [60, 30] : [id === "corridor" ? 30 : 60]) { const r = steered("${cls}", i, { n: STEERED, hz }), at_ = " at " + hz; c[id + " steered" + at_] = !r.way; c[id + " by 0.5 m" + at_] = r.from === 0 || (r.flights > 0 && r.near >= 0.5); out[id]["steered" + at_] = r.way || (r.from ? { flights: r.flights, blocks: r.from, "nearest m": r.near, by: r.by, ...(r.thrown && { thrown: r.thrown }) } : "no flights: nothing later is within " + SLACK + " m of a jump or a throw"); } } });
    // nor is the core's top, from any of it: a stone that comes back throws them 7.2 m up, hands and all, a platform 3.1 over its highest (t73) and a jump 2.9
    const core = w.blocks.find((b) => b.sec === undefined && !isLand(b)), over = Math.max(...w.blocks.filter((b) => b !== core).map((b) => span(b).hi + (b.mv && b.mv.kind === "fall" ? 7.2 : b.mv ? 3.1 : J.h + J.reach))); out["under the core's top"] = +(core.y1 - over).toFixed(2); c.core = core.y1 > over + 1;
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  ),
  step("seen first", `
    // an obstacle is a stream, a blade, or a gun with its arrow or its ball. At each metre of the way (on it, where that is not in a hiding place, and 1.6 m to each side of the middle) one is held with the
    // camera behind, looking on along the section: at every moment an obstacle hits them there it has been in sight for 0.4 s: a part of it, or of what it fired, or a gun's muzzle
    // once it flashes, is in the view with no other block between. The places so near to where a stream or a blade begins
    // its turn that it is on them in less than that are not judged (it comes up out of the floor there): the first of them is printed, and height.md names them. None
    // is more than 4 m from where it begins, and the first place it can hit at is never one, so an obstacle that only ever pops up on them fails
    const c = {}, out = {}, can = document.querySelector("canvas"), NEED = 0.4; climb(0);
    const shown = (o, x, y, z) => { const s = DF.R.toScreen(x, y, z); if (!s || s[0] < 0 || s[0] > can.clientWidth || s[1] < 0 || s[1] > can.clientHeight) return false; const v = Object.create(w); v.blocks = w.blocks.filter((b) => b !== o); return DF.blockRay(v, cam.x, cam.y, cam.z, x, y, z) === 1; };
    const inSight = (o, L) => { if (o.kind === "gun") { const ux = Math.sin(o.yaw) * 0.05, uz = Math.cos(o.yaw) * 0.05; return (DF.gunWarn(o, w.blockT) > 0 && shown(o, o.x + ux, o.y, o.z + uz)) || G.projs.some((q) => shown(o, q.x, q.y, q.z)); }
      if (o.kind === "blade") return [0, -0.45, 0.45].some((s) => { const x = o.at.x + (o.axle === "x" ? s * o.wide : 0), z = o.at.z + (o.axle === "z" ? s * o.wide : 0); return shown(o, x, o.at.y + o.r * 0.9, z); });
      const q = L.box(o); return [0.1, 0.5, 0.9].some((s) => [0.95, 0.5, 0.1].some((h) => { const [x, z] = L.at(q.u0 - 0.02, q.v0 + s * (q.v1 - q.v0)); return shown(o, x, o.y0 + h * (o.y1 - o.y0), z); })); };
    const meets = (o) => (o.kind ? p.state === "hit" : o.y1 > p.y + 1e-4 && o.y0 < p.y + J.body - 1e-4 && DF.blockFar(o, p.x, p.z) < p.r + 0.005);
    quiet(() => { for (const [i, id] of PARTS) { climb(i); const L = F(i), way = w.tower.secs[i].way.map((q) => ({ u: L.u(q), v: L.v(q), y: q.y })), HZ = w.hazards, list = [...own(i).filter((b) => b.mv && b.mv.kind === "stream"), ...HZ.filter((h) => h.sec === i && h.kind !== "wind")];
      const spots = []; for (let k = 1; k < way.length; k++) { const a = way[k - 1], b = way[k], n = Math.max(1, Math.round(b.u - a.u)); for (let m = 0; m < n; m++) { const s = m / n, u = a.u + (b.u - a.u) * s; if (u <= 0 || u >= DF.TOWER.side - DF.TOWER.land) continue; for (const v of [a.v + (b.v - a.v) * s, -1.6, 1.6]) { if (Math.abs(v) > 2) continue; const [x, z] = L.at(u, v), y = DF.supportAt(w, x, z, Math.max(a.y, b.y) + 0.01).y; if (y > Math.min(a.y, b.y) - 0.5) spots.push({ u, v, x, y, z }); } } }
      out[id] = list.map((o, n) => { const isGun = o.kind === "gun", period = isGun ? o.every : o.mv.kind === "stream" ? (o.mv.v1 === o.mv.v ? Math.abs(o.mv.len) / o.mv.v : (Math.abs(o.mv.len) * Math.log(o.mv.v1 / o.mv.v)) / (o.mv.v1 - o.mv.v)) : o.mv.per;
        let first = null, least = Infinity, near_ = Infinity, blind = 0, places = 0; const from = (s) => (o.kind ? Math.hypot(s.x - o.x, s.z - o.z) : DF.blockFar({ x0: o.base.x0, x1: o.base.x0 + o.x1 - o.x0, z0: o.base.z0, z1: o.base.z0 + o.z1 - o.z0 }, s.x, s.z));
        for (const s of spots) { DF.towerBack(); G.enemies = []; cur(); w.hazards = o.kind ? [o] : []; G.projs = []; let seen = 0, age = 0, turn = null, was = false, worst = Infinity, short = false, hits = 0; const hold = () => { at(s.x, s.y, s.z, L.yaw); p.state = "free"; p.hp = p.maxHp; cam.pitch = 0.25; };
          hold(); for (let k = 0; k < 60; k++) DF.camUpdate(1 / 60);
          for (let k = 0; k < 60 * (1 + 3 * period); k++) { hold(); step(); const m = meets(o); if (m && !was && k > 60) { hits++; if (isGun || age / 60 >= NEED) worst = Math.min(worst, seen / 60); else short = true; } was = m; hold(); DF.camUpdate(1 / 60);
            // counted from the start of its turn, or from a gun's last shot
            const now = isGun ? o.shots - (G.projs.length ? 1 : 0) : o.mv.kind === "stream" ? (o.kind ? o.at.turn : o.mv.turn) : 0; if (now !== turn) { turn = now; seen = age = 0; } age++; if (inSight(o, L)) seen++; }
          if (!hits) continue; places++; if (!first) first = [s, worst]; if (short) { near_ = Math.min(near_, s.u); blind = Math.max(blind, from(s)); } least = Math.min(least, worst); }
        w.hazards = HZ; const name = id + " " + (o.kind || "stream") + " " + n; if (!first) { c[name + " never hits"] = false; return "never"; } c[name] = first[1] >= NEED && first[1] < Infinity && least >= NEED; c[name + " unjudged"] = blind <= 4;
        return (o.kind || "stream " + o.mv.high.toFixed(1)) + " first at " + first[0].u.toFixed(1) + ", " + first[0].v.toFixed(1) + ": " + first[1].toFixed(2) + " s, least of " + places + " places " + least.toFixed(2) + (near_ < Infinity ? ", not judged from " + near_.toFixed(1) + ", " + blind.toFixed(1) + " m from where it begins" : ""); }); } });
    climb(0); return told(c, out);`),
  step("the corridor", `
    // its obstacles are the Yard's, at the sizes they were passed at: each stream, hiding place, gap and gate of the walls where the Yard has it in its own lane, and
    // each blade and gun as far from where the blades begin
    const no = missing("corridor"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("corridor"), R = DF.YARD_RUSH, r3 = (v) => +v.toFixed(3) + 0;
    const yard = course("corridor", "yard"), yb = w.blocks.filter((b) => b.x0 >= 6 - 1e-9 && b.z0 > -36 && b.z1 < -24), yu = (b) => [b.x0 - 6, b.x1 - 6, b.z0 + 30, b.z1 + 30].map(r3), keyS = (b, box) => JSON.stringify([...box, r3(b.mv.high), b.mv.v, b.mv.v1, r3(b.mv.ph), Math.abs(b.mv.len)]);
    const ys = yb.filter((b) => b.mv).map((b) => keyS(b, yu(b))), yh = yard.way.slice(2, 6).map((q) => [q.x - 6, q.z + 30, q.y].map(r3).join()), yz = w.hazards.filter((h) => h.x < 6 + 42.5 && Math.abs(h.z + 30) < 5);
    const b0 = R.land + R.rest, haz = (h, u, v, y) => JSON.stringify([h.kind, r3(u), r3(v), r3(y), h.r ?? 0, h.wide ?? 0, h.every ?? 0, r3(h.ph ?? h.mv.ph), h.mv ? [h.mv.v, Math.abs(h.mv.len)] : 0]), yHaz = yz.map((h) => haz(h, h.x - 6 - b0, h.z + 30, h.y));
    const s = climb(i), L = F(i), B = own(i), way = s.way.map((q) => ({ u: L.u(q), v: L.v(q), y: q.y - L.y, how: q.how })), box = (b) => { const q = L.box(b); return [q.u0, q.u1, q.v0, q.v1].map(r3); };
    c.streams = JSON.stringify(B.filter((b) => b.mv).map((b) => keyS(b, box(b)))) === JSON.stringify(ys) && ys.length === 3;
    const hides = way.filter((q) => q.how === "dash").slice(0, 4); c.hides = hides.map((q) => [q.u, q.v, q.y].map(r3).join()).join(" ") === yh.join(" "); out.hides = hides.map((q) => q.u);
    // the slot has no floor, and the gate hangs over it
    c.slot = DF.supportAt(w, ...L.at(R.slot + 0.5, 0), L.y).y < L.y - 8 && B.some((b) => { const q = L.box(b); return r3(q.u0) === R.slot && r3(q.u1) === R.land && r3(q.y0) === R.gate; });
    const H = w.hazards.filter((h) => h.sec === i), u0 = Math.min(...H.map((h) => L.u(h))) - R.guns.in, lv = H[0].kind === "blade" ? H[0].y - L.y : 0; out.blades = [u0, lv];
    c.hazards = H.length === 5 && JSON.stringify(H.map((h) => haz(h, L.u(h) - u0, L.v(h), h.y - L.y - lv))) === JSON.stringify(yHaz) && H.every((h) => h.kind !== "gun" || h.lv === L.y + lv);
    // level, 4.5 m up, level, 4.5 m up, by walls of 1.6 to 2.4 m
    const ups = way.slice(1).map((q, k) => r3(q.y - way[k].y)).filter((y) => y > 0 && y !== -way[2].y); out.ups = ups; c.ups = ups.length === 4 && ups.every((y) => y >= 1.6 && y <= 2.4) && near(ups[0] + ups[1], 4.5) && near(ups[2] + ups[3], 4.5) && lv === 4.5;
    return told(c, out);`),
  step("the bobbing platforms", `
    const no = missing("bob"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("bob"), Y = DF.YARD_BOB; climb(i); const L = F(i), lands = w.blocks.filter(isLand);
    const B = own(i).filter((b) => b.mv), mids = B.map((b) => b.mv.hi - L.y); out.middles = mids.map((y) => +y.toFixed(2)); out.gaps = [lands[i], ...B, lands[i + 1]].slice(1).map((b, k, l) => +gapOf(k ? l[k - 1] : lands[i], b).toFixed(2));
    c.size = B.length === 5 && B.every((b) => { const q = L.box(b); return near(q.u1 - q.u0, 5) && b.mv.ax === "y" && Math.abs(b.mv.amp) === 2.5 && b.mv.per === 6; }); c.asYard = Y.long === 5 && Y.amp === 2.5 && Y.per === 6; c.climb = mids.every((y, k) => !k || y > mids[k - 1] + 0.5);
    c.opposite = true; run(6, () => { B.forEach((b, k) => { if (k && !near(b.y1 - b.mv.hi, -(B[k - 1].y1 - B[k - 1].mv.hi), 1e-6)) c.opposite = false; }); });
    // the slowest class, or cls, sprinting from the very edge of a at the clock t: how far in from the near edge of b it lands on its feet, "hands" or "fell"
    const leap = (j, k, t, cls = "tanker") => { DF.setClass(cls); climb(i); const bl = w.blocks, list = [bl.filter(isLand)[i], ...own(i).filter((b) => b.mv), bl.filter(isLand)[i + 1]], a = list[j], b = list[k], A = L.box(a), E = L.box(b), v = p.cls.run, lead = 0.5; run(t - lead); const me = p, [x, z] = L.at(A.u1 + 0.1 - v * lead, 0), [dx, dz] = [Math.sin(L.yaw), Math.cos(L.yaw)];
      at(x, a.y1, z, L.yaw); p.vx = v * dx; p.vz = v * dz; p.state = "free"; p.on = a; down("fwd"); down("sprint"); let got = "fell", from = null, drop = null;
      run(4, () => { if (G.player !== me) return false; if (from === null && !p.air && L.u(p) >= A.u1 + 0.1 - v / 60) { tap("jump"); from = +(L.u(p) - A.u1).toFixed(2); drop = +(a.y1 - b.y1).toFixed(2); } else if (from !== null && p.state === "hang") { got = "hands"; return false; } else if (from !== null && !p.air && p.on === b) { got = +(L.u(p) - E.u0).toFixed(2); return false; } }); still(); return { got, from, drop }; };
    // when the platform is highest (k 1) or lowest (k -1), the first time from 1 s on
    const when = (b, k) => { let t = ((k > 0 ? 0.25 : 0.75) - b.mv.ph) * 6; while (t < 1) t += 6; while (t >= 7) t -= 6; return t; };
    const J_ = B.slice(1).map((b, k) => leap(k + 1, k + 2, when(B[k], 1))); out["high to low"] = J_; c.spare = J_.length === 4 && J_.every((q) => typeof q.got === "number" && q.got >= 0.5);
    out.last = leap(5, 6, when(B[4], 1));
    // onto the first from the landing, each class, at its lowest and at every quarter second of its turn: F on the feet, h by the hands, . missed. They get there at its lowest and for 2 s or more of its 6
    for (const cls of ALL) { const s = Array.from({ length: 24 }, (_, n) => { const g = leap(0, 1, 1 + n / 4, cls).got; return typeof g === "number" ? "F" : g === "hands" ? "h" : "."; }).join(""), low = leap(0, 1, when(B[0], -1), cls).got; out["first " + cls] = [low, s]; c["first " + cls] = low !== "fell" && s.replaceAll(".", "").length >= 8; }
    c.last = typeof out.last.got === "number";
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("the runs", `
    // the ropes' section: its sizes are those of the test world's courses 9 to 11, each runnable face is one block, and every run's landing is 2 m or more in from the edge it came over
    const no = missing("ropes"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("ropes"), r3 = (v) => +v.toFixed(3) + 0;
    // in the test world: the ropes of a row from the block before them, and the faces of a pair from theirs, its lanes along +x and their right +z as the lane's is
    const sizes = (W, ropes, before, after, pair, from, onto, box, at_) => ({ ropes: ropes.map((q) => [at_(q)[0] - box(before).u1, at_(q)[1], q.y - before.y1, q.len].map(r3)), gap: r3(box(after).u0 - box(before).u1), walls: pair.map((b) => { const q = box(b), e = box(from); return [q.u0 - e.u1, q.u1 - e.u1, q.v0, q.v1, b.y1 - from.y1].map(r3); }), over: r3(box(onto).u0 - box(from).u1), level: r3(onto.y1 - from.y1) });
    const way_ = (k, how, n) => k.way.findIndex((q) => q.how === how && q.via.length === n), B_ = (k, j) => w.blocks[k.way[j].b], part_ = (k, how, n, key) => k.way[way_(k, how, n)].via.map((v) => v[key]);
    const take = (a, b, box, at_) => sizes(w, part_(a, "rope", 3, "rope").map((n) => w.ropes[n]), B_(a, way_(a, "rope", 3) - 1), B_(a, way_(a, "rope", 3)), part_(b, "wallrun", 2, "wall").map((n) => w.blocks[n]), B_(b, way_(b, "wallrun", 2) - 1), B_(b, way_(b, "wallrun", 2)), box, at_);
    course("walls"); const z = (k) => k.pad.z, kr = DF.courseOf(w, "ropes"), kw = DF.courseOf(w, "walls"), lanes = (k) => [(b) => ({ u0: b.x0, u1: b.x1, v0: b.z0 - z(k), v1: b.z1 - z(k) }), (q) => [q.x, q.z - z(k)]], R0 = take(kr, kw, lanes(kr)[0], lanes(kr)[1]).ropes, g0 = take(kr, kw, ...lanes(kr)).gap, W0 = take(kr, kw, ...lanes(kw));
    const s = climb(i), L = F(i), mine = take(s, s, L.box, (q) => [L.u(q), L.v(q)]); out.sizes = mine; c.ropes = JSON.stringify(mine.ropes) === JSON.stringify(R0) && mine.ropes.length === 3 && mine.gap === g0; c.walls = JSON.stringify([mine.walls, mine.over, mine.level]) === JSON.stringify([W0.walls, W0.over, W0.level]);
    const runs = w.blocks.filter((b) => b.run), one = runs.filter((b) => b.sec === i && Object.values(b.run).filter(Boolean).length === 1); c.faces = one.length === 2 && runs.length === 2 && gapOf(...one) > 0.5; c.sec = w.ropes.length === 3 && w.ropes.every((r) => r.sec === i);
    // each pad is 0.5 m before the face of a block 0.5 m under its throw, the last one the landing
    const pads = own(i).filter((b) => b.pad); out.pads = pads.map((b) => { const q = L.box(b), n = [w.blocks.filter(isLand)[i + 1], ...own(i)].find((o) => near(L.box(o).u0, q.u1 + 0.5) && o.y1 > b.y1); return n && [r3(q.u1 - q.u0), r3(n.y1 - b.y1), isLand(n)]; }); c.pads = JSON.stringify(out.pads) === JSON.stringify([[1.5, DF.JUMPPAD.h - 0.5, false], [1.5, DF.JUMPPAD.h - 0.5, true]]);
    // where each class lands off the ropes and off the walls: how far in from the block's near edge, and how far short of its far one (off the ropes that is the foot of the ledge, which stops who flies further)
    for (const cls of ALL) { let was = null; const lands = {}; const r = drive(cls, "ropes", () => { const now = { air: p.air, chain: p.wallChain ? p.wallChain.faces.length : 0, rope: !!p.ropeOff }, q = p.on && L.box(p.on); if (was && was.air && !p.air && p.on) { if (was.chain) lands.run = [was.chain, +(L.u(p) - q.u0).toFixed(2), +(q.u1 - L.u(p)).toFixed(2)]; else if (was.rope && !lands.rope) lands.rope = [+(L.u(p) - q.u0).toFixed(2), +(q.u1 - L.u(p)).toFixed(2)]; } was = now; }, "tower");
      out[cls] = r.ok ? lands : r.why; c[cls] = r.ok && !!lands.run && lands.run[0] === 2 && lands.run[1] >= 2 && lands.run[2] >= 2 && !!lands.rope && lands.rope[0] >= 2; }
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("the bridge's times", `
    // t73's check of the Yard's bridge, of this one's two: the planks, their gusts and balls by the clock, and what each does to who stands in the middle of one
    const no = missing("bridge"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("bridge"), Y = DF.YARD_SWAY, HZ = [30, 60, 120]; let L = null;
    const go_ = () => { climb(i); L = F(i); }, planks = () => own(i).filter((b) => b.mv), hz_ = (kind) => w.hazards.filter((h) => h.sec === i && h.kind === kind), winds = () => hz_("wind"), guns = () => hz_("gun"), cross = (b) => { const q = L.box(b); return (q.v0 + q.v1) / 2; }, dv = (h) => Math.round(h.dz * Math.sin(L.yaw) - h.dx * Math.cos(L.yaw));
    go_(); let P = planks(); const tops = P.map((b) => b.y1 - L.y), us = P.map((b) => L.box(b)); out.tops = tops.map((y) => +y.toFixed(2));
    c.size = P.length === 8 && us.every((q) => near(q.u1 - q.u0, Y.size)) && P.every((b) => Math.abs(b.mv.amp) === Y.amp && b.mv.per === Y.per); c.climb = tops.every((y, k) => !k || y >= tops[k - 1] + 0.3 - 1e-9);
    // five and then three, a gap apart, what is before and after each a still block a gap away
    const still_ = own(i).filter((b) => !b.mv).map((b) => L.box(b)), rows = [us.slice(0, 5), us.slice(5)]; c.rows = rows.every((q) => q.every((o, k) => !k || near(o.u0 - q[k - 1].u1, Y.gap)) && still_.some((b) => near(b.u1, q[0].u0 - Y.gap)) && still_.some((b) => near(b.u0, q[q.length - 1].u1 + Y.gap)));
    const most = us.map(() => 0); run(10, () => { P.forEach((b, k) => { if (k && k !== 5) most[k] = Math.max(most[k], Math.abs(cross(b) - cross(P[k - 1]))); }); }); out.apart = most.map((d) => +d.toFixed(2)); c.step = most.every((d, k) => !k || k === 5 || (d > 1.2 && d < 3));
    // the gusts over the planks alone, from each side in turn on both, with their whole warning; two cannons on the first bridge, one a side, none on the second
    go_(); P = planks(); const W_ = winds().map((h) => ({ ...L.box({ ...h, y1: h.y1, y0: h.y0 }), dv: dv(h), t: h.ph * h.every, every: h.every })); out.winds = W_.map((q) => [q.u0, q.u1, q.dv, q.t].map((v) => +v.toFixed(2)));
    c.winds = W_.length === 4 && W_.every((q) => Math.abs(q.dv) === 1 && q.t >= DF.WIND.warn && q.every === Y.wind.every) && rows.every((r) => { const m = W_.filter((q) => q.u0 <= r[0].u0 && q.u1 >= r[r.length - 1].u1 && q.u0 >= r[0].u0 - 1.01 && q.u1 <= r[r.length - 1].u1 + 1.01); return m.length === 2 && m[0].dv === -m[1].dv && near(Math.abs(m[0].t - m[1].t), m[0].every / 2); });
    c.high = W_.every((q) => P.every((b, k) => us[k].u0 < q.u0 || us[k].u1 > q.u1 || (q.y0 < b.y1 - L.y && q.y1 > b.y1 - L.y + J.body + J.h))); c.guns = guns().length === 2 && L.v(guns()[0]) * L.v(guns()[1]) < 0 && guns().every((h) => h.shot === "ball" && h.ph * h.every >= DF.GUN.ball.warn && us.slice(0, 5).some((q) => near(L.u(h), (q.u0 + q.u1) / 2)));
    // a ball and a gust never push the same way within a second
    let worst = 9; const goes = [], hits = []; run(40, () => { const t = w.blockT; for (const h of winds()) if (DF.windBlow(h, t) > 0) goes.push([t, dv(h)]); for (const q of G.projs) if (q.kind === "ball" && Math.abs(L.v(q)) < Y.size / 2 + Y.amp + J.foot + DF.GUN.ball.r) hits.push([t, Math.sign(L.v({ x: q.x + q.vx, z: q.z + q.vz }) - L.v(q))]); });
    for (const [t, s] of hits) for (const [u, r] of goes) if (r === s) worst = Math.min(worst, Math.abs(t - u)); out.between = +worst.toFixed(2); c.never = hits.length > 100 && goes.length > 100 && worst >= 1;
    // every ball ends at its butt, or at the core: never past them, and none near what is still and stood on
    go_(); const rest = own(i).filter((b) => !b.mv && Math.abs(cross(b)) < 1), last = new Map(); let by = 99; run(20, () => { for (const q of G.projs) if (q.kind === "ball") { last.set(q, [L.u(q), L.v(q), q.y]); for (const b of rest) by = Math.min(by, DF.blockFar(b, q.x, q.z)); } });
    const done = [...last].filter(([q]) => !G.projs.includes(q)); out.balls = [done.length, +by.toFixed(2), +Math.max(...[...last.values()].map((q) => Math.abs(q[1]))).toFixed(2)]; c.butts = done.length >= 6 && done.every(([q, [u, v, y]]) => [...own(i).filter((b) => !b.mv), w.blocks[0]].some((b) => y > b.y0 && y < b.y1 && DF.blockFar(b, q.x, q.z) < 0.35)) && by > DF.GUN.ball.r + 0.45;
    // on the block between the two, and on what is before and after them, nobody is moved
    c.calm = true; for (const b0 of rest) for (const [a, e] of [[0.1, 0], [0.9, 0.8], [0.9, -0.8]]) { go_(); const b = w.blocks.find((o) => o.sec === i && o.x0 === b0.x0 && o.z0 === b0.z0 && o.y1 === b0.y1), q = L.box(b), [x, zz] = L.at(q.u0 + a * (q.u1 - q.u0), e * 2); at(x, b.y1, zz); p.state = "free"; const me = p; run(11, () => G.player === me); if (G.player !== me || p.x !== x || p.z !== zz) c.calm = false; }
    // a gust alone and a ball alone leave who stands in the middle of a plank on it
    const alone = (h_, cls, k, hz) => { DF.setClass(cls); go_(); const h = w.hazards.filter((o) => o.sec === i)[h_]; w.hazards = [h]; const b = planks()[k]; run(h.ph * h.every - 1, null, hz); G.projs = []; const me = p, [x, zz] = mid(b); at(x, b.y1, zz); p.state = "free"; run(1 / hz, null, hz); let hit = false, far = 0; run(3.5, () => { if (p.state === "hit") hit = true; far = Math.max(far, Math.abs(L.v(p) - cross(b))); return G.player === me; }, hz); return { on: G.player === me && p.on === b && !p.air, far, hit }; };
    const H = w.hazards.filter((h) => h.sec === i).map((h) => ({ kind: h.kind, over: us.map((q) => (h.kind === "wind" ? L.box({ ...h }).u0 <= q.u0 && L.box({ ...h }).u1 >= q.u1 : L.u(h) > q.u0 && L.u(h) < q.u1)) })); out.gust = out.knock = out.hits = 0; const bad = (out.bad = []);
    for (const cls of ALL) for (const hz of cls === "tanker" ? HZ : [60]) H.forEach((h, n) => { h.over.forEach((o, k) => { if (!o) return; const g = alone(n, cls, k, hz), wind = h.kind === "wind"; if (wind) out.gust = Math.max(out.gust, g.far); else { out.knock = Math.max(out.knock, g.far); if (g.hit) out.hits++; } if (!g.on || (wind && g.far < 1)) bad.push([cls, hz, n, k, g]); }); }); c.stay = bad.length === 0; c.aimed = out.hits === 2 * (ALL.length + 2);
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("the maze", `
    const no = missing("maze"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("maze"); climb(i); let m = mazeOf(i); const D = (q) => Object.values(q.doors), L = m.L, own_ = own(i), names = (l) => l.map((q) => q.name).join("");
    // its walls are 0.4 m thick on whole metres of the map, as a level's field asks (but the two that keep landing 5 from it), 0.5 m or more out of reach of every hand, off a door too: nobody stands on one going down higher than a jump took their feet, and a jump from there is all they get. Every door is as high; its floor is thicker than a door is high
    const tall = own_.filter((b) => b.y1 > L.y + 3 && L.box(b).u1 < 29), M = tall.filter((b) => L.box(b).u0 > 3.7), thin = (b) => (b.x1 - b.x0 < b.z1 - b.z0 ? ["x0", "x1"] : ["z0", "z1"]); out.walls = M.length;
    c.walls = M.length > 60 && M.every((b) => { const [a, e] = thin(b); return near(b[e] - b[a], 0.4, 1e-6) && near((b[e] + b[a]) / 2, Math.round((b[e] + b[a]) / 2), 1e-6); }); c.high = tall.every((b) => b.y1 - L.y - m.floor >= 2 * J.h + J.reach + 0.5 - 1e-9) && tall.length === M.length + 2; c.level = new Set(M.map((b) => b.y1.toFixed(6))).size === 1;
    const deep = DF.supportAt(w, m.start.x, m.start.z, L.y + m.floor + 0.01).b; c.thick = deep.y1 - deep.y0 > M[0].y1 - L.y - m.floor + 0.05; c.rooms = m.all.length === 18 && m.all.every((q) => near(DF.supportAt(w, q.x, q.z, L.y + m.floor + 0.01).y, L.y + m.floor, 1e-9));
    // one way in, from the landing, and one out; every room got to, and from every one but the husks' own the way out without a door of theirs, so every wrong turn leads back
    const exits = m.all.filter((q) => D(q).some((d) => d.kind === "real" && !d.to && d !== m.start.doors.in)), got = reach(m.start), safe = reach(m.start, m.posts); c.in = m.start.doors.in.kind === "real" && m.all.every((q) => D(q).every((d) => d.kind !== "open")); c.out = exits.length === 1 && exits[0].doors.out.kind === "real" && exits[0].r === 5;
    c.all = got.size === 18; c.back = m.all.filter((q) => !m.posts.includes(q)).every((q) => reach(q, m.posts).has(exits[0])); c.posts = m.posts.length === 2 && m.posts.every((q) => q && D(q).filter((d) => d.kind === "real").length === 1);
    const path = []; for (let q = exits[0]; q; q = safe.get(q)) path.unshift(q); out.way = names(path); out.doors = { way: path.length + 1, real: M.filter((b) => b.door === "real").length, fake: M.filter((b) => b.door === "fake").length, husks: names(m.posts) };
    // the section's way is that one, room by room
    c.way = names(w.tower.secs[i].way.map((q) => m.all.find((r) => near(q.x, r.x) && near(q.z, r.z))).filter(Boolean)) === out.way;
    // a fork is a room of the way with a door that opens on a wrong turn. The first has two ways that look alike, and neither of them, nor any room but the husks', says by its doors where to go
    out.forks = path.filter((q) => D(q).some((d) => d.kind === "real" && d.to && !path.includes(d.to))).map((q) => { const off = [...reach(D(q).find((d) => d.kind === "real" && d.to && !path.includes(d.to)).to, path).keys()]; return { at: q.name, into: names(off), rooms: off.filter((o) => !m.posts.includes(o)) }; });
    const ends = m.all.filter((q) => !m.posts.includes(q) && !path.includes(q) && D(q).filter((d) => d.kind === "real" && !m.posts.includes(d.to)).length === 1); out["dead ends"] = names(ends); c.forks = out.forks.length >= 3 && out.forks[0].at === m.start.name && ends.length >= 3;
    const seen_ = (q, back) => ["out", "in", "low", "high"].filter((d) => d !== back).map((d) => (q.doors[d].kind === "wall" ? "wall" : "door")).join(), lo = m.start.doors.low, hi = m.start.doors.high; c.alike = lo.kind === "real" && hi.kind === "real" && seen_(lo.to, "high").split(",").sort().join() === seen_(hi.to, "low").split(",").sort().join(); c.asks = m.all.filter((q) => !m.posts.includes(q)).every((q) => D(q).filter((d) => d.b.door).length >= 2);
    // no map of the Yard's, nor that seen in a mirror: who knows the one is led wrong at the first fork here
    const Y_ = DF.YARD_MAZE, T_ = DF.TOWER_MAZE.maze, flip = (l) => l.map((s) => [...s].reverse().join("")); c.own = T_.map.join() !== Y_.map.join() && T_.map.join() !== flip(Y_.map).join() && out.way.slice(0, 2) !== Y_.way.slice(0, 2);
    // the front is shut as seen from anywhere on the landing, and no door of a husk's opens from any part of any room of the way, nor does one wake
    const asleep = () => G.enemies.filter((e) => e.type === "husk").every((e) => !e.aware && DF.doorShut(e.door)); quiet(() => {
      DF.towerBack(); cur(); m = mazeOf(i); let shut = true; for (const [a, b] of [[-0.1, 0], [-0.1, 0.9], [-0.1, -0.9], [-3, 0]]) { const [x, z] = L.at(a, b); at(x, L.y, z, L.yaw); p.state = "free"; run(0.2); shut = shut && DF.doorShut(m.start.doors.in.b); } c.front = shut;
      let woke = 0; DF.towerBack(); cur(); m = mazeOf(i); for (const n of out.way) { const q = m.all.find((o) => o.name === n); for (const [a, b] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [1.3, 1.3], [1.3, -1.3], [-1.3, 1.3], [-1.3, -1.3]]) { inRoom(m, q, a, b); tap("jump"); run(0.4, () => { G.climb.lava.y = L.y - 8; if (!asleep()) woke++; }); } } c.sleep = woke === 0; out.woke = woke;
      // walked by its way by each class, with its foes where they are
      out.walk = {}; for (const cls of ALL) for (const sprint of [false, true]) { DF.setClass(cls); DF.enterTower({ at: i, practice: true }); DF.show("play"); cur(); m = mazeOf(i); let off = 0; const list = w.tower.secs[i].way.slice(0, path.length + 1), t = goTo(list, { sprint, each: () => { if (!asleep()) off++; } }); (out.walk[cls] = out.walk[cls] || []).push(+t.toFixed(1)); c["walk " + cls + sprint] = t > 0 && off === 0 && G.climb.secs[i].backs === 0; }
      // what a wrong turn costs who goes to its end and comes back to the fork, at a walk and at a sprint, the slowest and the fastest class
      for (const cls of ["tanker", "ranger"]) { DF.setClass(cls); climb(i); m = mazeOf(i); for (const f of out.forks) { const q = m.all.find((o) => o.name === f.at), tree = reach(q, [...path.map((o) => m.all.find((r) => r.name === o.name)).filter((o) => o !== q), ...m.posts]), end_ = [...tree.keys()].pop(), leg_ = []; for (let o = end_; o !== q; o = tree.get(o)) leg_.unshift(o);
        f[cls] = [false, true].map((sprint) => { inRoom(m, q); const t = goTo([...leg_, ...leg_.slice(0, -1).reverse(), q], { sprint }); c["back " + cls + f.at + sprint] = t > 0; return +t.toFixed(1); }); f.rooms = leg_.length; } } });
    // the lava comes up into every room, and the distance on the screen is right there, where none of it is seen
    const shown = () => { DF.HUD.update(1 / 60); return document.getElementById("climbLava").textContent; }; DF.setClass("tanker"); quiet(() => { let told_ = true, caught = true; for (const n of m.all.map((q) => q.name)) { climb(i); m = mazeOf(i); const q = m.all.find((o) => o.name === n), me = p; inRoom(m, q); run(0.1); for (const under of [12.5, 5.2, 0.4]) { G.climb.lava.on = false; G.climb.lava.y = p.y - under; told_ = told_ && shown() === "Lava " + Math.floor(under) + " m"; }
        G.climb.lava.on = true; G.climb.lava.t = 99; const s = run(6, () => G.player === me) / 60; caught = caught && G.player !== me && G.climb.secs[i].backs === 1 && near(s, 0.4 / w.tower.secs[i].v, 0.1); } c.told = told_; c.caught = caught; });
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("over the maze", ACROSS + `
    // nobody gets onto its walls, or over them: what is taken for something of a later section is every wall of it, so the steered flights of "no way across" are flown at them from all that keeps still to stand on,
    // landing 5, its own floor, the ledges past it and the spitter's, and not from its doors. None is missed by less than 0.5 m
    const no = missing("maze"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("maze"), made = DF.genTower(); climb(i, made); const L = F(i), walls_ = own(i).filter((b) => b.y1 > L.y + 3 && L.box(b).u1 < 29); for (const b of walls_) b.sec = i + 1; out.walls = walls_.length;
    quiet(() => { for (const cls of ["ranger", "assassin", "tanker"]) { const r = steered(cls, i, { made, n: 900 }); c[cls] = !r.way && (r.from === 0 || r.near >= 0.5); out[cls] = r.from ? [r.way, r.near, r.by, r.from, r.flights] : "nothing within " + SLACK + " m"; }
      // a door going down is stood on and jumped from, which those leave out: no class gets a hold on a wall off one, at 30 steps a second, as a phone may run, or at 60
      for (const cls of ALL) for (const hz of [30, 60]) { const r = offDoors(cls, i, { hz, n: 60 }); c["off a door, " + cls + " at " + hz] = !r.way && r.flights > 1200 && r.near >= 0.5; out["off a door, " + cls + " at " + hz] = [r.way, r.near, r.won, r.stood, r.flights]; }
      // asked rightly: over walls of 3.4 m, as they once were, it finds the way
      const T = DF.TOWER_MAZE.maze, was = { high: T.high, outer: T.outer }; let low; try { T.high = T.outer = 3.4; low = DF.genTower(); } finally { Object.assign(T, was); }
      for (const cls of ["ranger", "enforcer"]) { const r = offDoors(cls, i, { made: low, hz: 30 }); c["asked rightly, " + cls] = r.won > 0 && r.stood > 20; out["asked rightly, " + cls] = [r.way, r.near, r.won, r.stood, r.flights]; }
      // nor does a husk's head help: who comes down on one beside a wall, with Jump pressed all the time, slides off it
      let most = 0; for (const cls of ["ranger", "tanker"]) for (const [a, b] of [[1.2, 0], [0, 1.2], [1.1, 1.1]]) { DF.setClass(cls); climb(i); DF.towerFoes(); const m = mazeOf(i), q = m.all.find((o) => o.name === DF.TOWER_MAZE.maze.way[3]), e = G.enemies[0]; e.door = null; G.enemies = [e]; inRoom(m, q); p.y += 1.95; p.air = true; p.state = "air"; p.vy = 0; run(3, (k) => { e.x = q.x + a; e.z = q.z + b; e.state = "idle"; e.aware = false; p.hp = p.maxHp; cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); down("fwd"); if (k > 3) tap("jump"); if (k > 20) most = Math.max(most, p.y - m.L.y - m.floor); if (k === 0) { p.x = e.x; p.z = e.z; } }); still(); } out.head = +most.toFixed(2); c.head = most > 1 && most < 2; });
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("the maze's foes", `
    const no = missing("maze"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("maze"), go_ = () => { climb(i); DF.towerFoes(); return mazeOf(i); }, dry = () => { p.hp = p.maxHp; G.climb.lava.y = w.tower.lands[i].y - 8; };
    const ownLand = (e) => w.tower.lands.some((q) => DF.blockFar(q, e.x, e.z) < e.r); quiet(() => {
      let m = go_(); c.three = G.enemies.length === 3 && G.enemies.map((e) => e.type).sort().join() === "husk,husk,spit" && G.enemies.every((e) => e.slot === undefined && e.def === DF.EDEF[e.type]);
      for (const n of [0, 1]) { m = go_(); const husks = () => G.enemies.filter((e) => e.type === "husk"), e = husks()[n], o = husks()[1 - n], post = m.posts[n], from = Object.values(post.doors).find((d) => d.kind === "real").to, t = {};
        c["posted " + n] = !!e.door && DF.doorShut(e.door) && e.door === Object.values(post.doors).find((d) => d.kind === "real").b && near(e.lv, m.L.y + m.floor, 1e-9);
        // it sleeps until its door opens, from the room before it, and then it comes
        inRoom(m, from); t.wakes = run(3, () => { dry(); return !e.aware; }) / 60; c["wakes " + n] = e.aware && !DF.doorShut(e.door) && !o.aware && DF.doorShut(o.door); let near_ = 99, off = 0; const watch = () => { dry(); near_ = Math.min(near_, Math.hypot(e.x - p.x, e.z - p.z)); if (near(p.y, e.lv, 0.01)) return; if (ownLand(e)) off++; }; run(3, watch); t.near = +near_.toFixed(2); c["comes " + n] = near_ < 2.6;
        // after the player back to the way in and out of it to the landing, which it never gets onto, nor hurts anyone on
        const tree = reach(m.start), back = []; for (let q = from; q; q = tree.get(q)) back.push(q); const [lx, lz] = m.L.at(-0.6, 0); goTo([...back, { x: lx, z: lz }], { sprint: true, each: watch });
        // (it may have lost them on the way: from the first room it has them in sight)
        e.x = m.start.x; e.z = m.start.z; e.aware = true; e.state = "chase"; e.route = null; e.lost = 0; const me = p; let hurt = 0, close = 99; run(12, () => { if (p.hp < p.maxHp) hurt++; dry(); if (ownLand(e)) off++; close = Math.min(close, m.L.u(e)); }); t.close = +close.toFixed(1); c["landing " + n] = off === 0 && hurt === 0 && G.player === me && m.L.u(p) < 0; c["followed " + n] = close < 5;
        // sent back, the maze is shut and its foes are at their posts again, others than they were
        const old = [...G.enemies]; DF.towerBack(); cur(); c["anew " + n] = G.enemies.length === 3 && G.enemies.every((q) => !old.includes(q) && !q.aware && q.hp === q.def.hp && (!q.door || DF.doorShut(q.door))) && own(i).filter((b) => b.door === "real").every((b) => DF.doorShut(b)); out[n] = t; }
      // while they sleep the doors that open cost no new level of theirs, which is dear; it is there as soon as one wakes
      m = go_(); const hl = G.enemies.find((q) => q.type === "husk").lv, made_ = () => !!w.levels && w.levels.m.has(hl); let built = 0, opened = 0; for (const n of "BADEH") { inRoom(m, m.all.find((q) => q.name === n)); run(0.3, () => { dry(); if (made_()) built++; }); } opened = own(i).filter((b) => b.door === "real" && !DF.doorShut(b)).length; c["asleep, no level"] = built === 0 && opened >= 5; inRoom(m, m.all.find((q) => q.name === "F")); run(0.5, dry); c["awake, its level"] = G.enemies.some((q) => q.aware) && made_();
      // each class kills one with its own light attacks, and with its heavy ones alone, and is paid nothing for it
      for (const cls of ALL) for (const blow of ["light", "heavy"]) { DF.setClass(cls); m = go_(); const e = G.enemies.find((q) => q.door), from = Object.values(m.posts.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 1).doors).find((d) => d.kind === "real").to; G.enemies = [e]; inRoom(m, from); const s0 = G.run.score, t = run(40, (k) => { dry(); still(); if (e.dead || e.state === "dead") return false; if (!e.aware) return; cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > 1.7) down("fwd"); if (d < 2.4 && k % 8 === 0) tap(blow); }) / 60; still(); out[blow + " " + cls] = +t.toFixed(1); c[blow + " kills, " + cls] = (e.dead || e.state === "dead") && G.run.score === s0 && s0 === 0; } DF.setClass("tanker");
      // a climb carried on at landing 5 comes to the same
      m = go_(); inRoom(m, m.all.find((q) => q.name === "F")); run(1.5, dry); const open_n = own(i).filter((b) => b.door === "real" && !DF.doorShut(b)).length, kept = DF.climbLoad(DF.climbStored(G.climb)); DF.enterTower({ climb: kept }); DF.show("play"); cur(); c.carried = open_n > 1 && G.climb.at === i && G.enemies.length === 3 && G.enemies.every((e) => !e.aware) && own(i).filter((b) => b.door === "real").every((b) => DF.doorShut(b));
      // each is gone once the lava is at its level, and a kill pays nothing
      m = go_(); const types = () => G.enemies.map((e) => e.type).sort().join(), [hu, sp] = [G.enemies.find((e) => e.type === "husk").lv, G.enemies.find((e) => e.type === "spit").lv]; out.levels = [hu - m.L.y, sp - m.L.y]; const top_ = w.tower.lands[i + 1]; const set = (y) => { at(...m.L.at(54, 0).flatMap((v, k) => (k ? [top_.y + 8, v] : [v])), 0); p.state = "air"; p.air = true; p.vy = 0; G.climb.lava.t = 99; G.climb.lava.on = false; G.climb.lava.y = y; step(); };
      set(hu - 0.1); c.before = types() === "husk,husk,spit"; set(hu + 0.01); c.husksGone = types() === "spit"; set(sp + 0.01); c.spitGone = types() === "";
      for (const type of ["husk", "spit"]) { m = go_(); const e = G.enemies.find((q) => q.type === type), s0 = G.run.score; DF.hitEnemy(e, 999, 0, { src: "light" }); run(0.5); c["no score " + type] = (e.dead || e.state === "dead") && G.run.score === s0 && s0 === 0; } });
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("the spitter", `
    const no = missing("maze"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("maze"), dry = () => { G.climb.lava.y = w.tower.lands[i].y - 8; }, go_ = () => { climb(i); DF.towerFoes(); G.enemies = G.enemies.filter((e) => e.type === "spit"); return G.enemies[0]; }; quiet(() => {
      let e = go_(); const L = F(i), way = w.tower.secs[i].way, ledges = way.slice(-4, -1), home = DF.supportAt(w, e.x, e.z, e.lv + 0.01).b, H = L.box(home); out.post = [H.u0, H.u1, H.v0, H.v1, H.y1].map((v) => +v.toFixed(2)); out.ledges = ledges.map((q) => +(q.y - L.y).toFixed(2));
      // it stands over the ledge it is got to from, beside the way and never on it
      c.over = home.sec === i && !way.some((q) => w.blocks[q.b] === home) && H.y1 > ledges[1].y - L.y && H.y1 - (ledges[1].y - L.y) <= J.h - 0.2;
      // it fires at who stands on each ledge, and hits them; and keeps to its own
      for (const [n, q] of ledges.entries()) { e = go_(); at(q.x, q.y, q.z, L.yaw); p.state = "free"; let shot = -1, hit = -1, off = 0; run(12, (k) => { dry(); if (shot < 0 && G.projs.some((s) => s.src === e)) shot = k / 60; if (hit < 0 && p.hp < p.maxHp) hit = k / 60; if (DF.supportAt(w, e.x, e.z, e.lv + 0.01).b !== w.blocks.find((b) => b.sec === i && b.y1 === e.lv)) off++; if (p.state === "dead") return false; }); out["ledge " + n] = [+shot.toFixed(2), +hit.toFixed(2)]; c["fires " + n] = shot > 0 && hit > 0; c["keeps " + n] = off === 0; }
      // seen before it fires: who comes out of the maze and goes on by the way has it in the view, with nothing between, for 0.4 s or more before its first shot, for each class
      const can = document.querySelector("canvas"), inView = () => { const s = DF.R.toScreen(e.x, e.lv + 1.2, e.z); return !!s && s[0] > 0 && s[0] < can.clientWidth && s[1] > 0 && s[1] < can.clientHeight && DF.blockRay(w, cam.x, cam.y, cam.z, e.x, e.lv + 1.2, e.z) === 1; };
      for (const cls of ["tanker", "ranger"]) { DF.setClass(cls); e = go_(); const door = way[DF.TOWER_MAZE.maze.way.length]; at(door.x, door.y, door.z, L.yaw); p.state = "free"; run(0.6); for (let k = 0; k < 60; k++) DF.camUpdate(1 / 60); let seen = 0, fired = null; const look_ = () => { dry(); DF.camUpdate(1 / 60); if (fired !== null) return; if (inView()) seen++; if (G.projs.length) fired = +(seen / 60).toFixed(2); }; goTo([way[way.length - 5]], { each: look_ }); run(6, look_); out["seen " + cls] = fired; c["seen " + cls] = fired !== null && fired >= 0.4; }
      // never at who stands on landing 5 or 6 or in the maze: hunting, with every door open, it hurts nobody there; and a shot on its way as landing 6 is taken is gone, and the spitter with it
      DF.setClass("tanker"); for (const q of [w.tower.lands[i].pad, ...["R", "Q", "P", "O"].map((n) => ({ n }))]) { e = go_(); const m = mazeOf(i); if (q.n) { for (const r of m.all) { inRoom(m, r); run(0.1); } run(0.6); const o = m.all.find((r) => r.name === q.n); inRoom(m, o, 0, 0); } else { at(q.x, q.y, q.z, L.yaw); p.state = "free"; } let hurt = 0; run(8, () => { dry(); e.aware = true; e.lost = 0; if (e.state === "idle") e.state = "chase"; if (p.hp < p.maxHp) hurt++; }); c["safe " + (q.n || "landing 5")] = hurt === 0; }
      e = go_(); const q = ledges[2], up_ = w.tower.lands[i + 1]; at(q.x, q.y, q.z, L.yaw); p.state = "free"; run(10, () => { dry(); p.hp = p.maxHp; return !G.projs.some((s) => s.src === e); }); const was = G.projs.length; p.hp = p.maxHp; at(up_.pad.x, up_.y, up_.pad.z, 0); p.state = "free"; step(); c.taken = was > 0 && G.climb.at === i + 1 && G.enemies.length === 0 && G.projs.length === 0; run(4); c["safe landing 6"] = p.hp === p.maxHp;
      // got to from the second ledge by a jump and killed with light attacks alone, and with heavy ones alone, by the Tanker's blade, the shortest, and each other class's own
      for (const cls of ALL) for (const blow of ["light", "heavy"]) { DF.setClass(cls); e = go_(); const a = ledges[1], o = w.blocks.find((b) => b.sec === i && b.y1 === e.lv), [mx, mz] = mid(o); at(a.x, a.y, a.z, L.yaw); p.state = "free"; let on = -1; const t = run(25, (k) => { dry(); p.hp = p.maxHp; still(); if (e.dead || e.state === "dead") return false; if (on < 0 && p.on === o && !p.air) on = k / 60; if (on < 0) { const dx = Math.max(o.x0 + 0.6, Math.min(o.x1 - 0.6, p.x)) - p.x, dz = Math.max(o.z0 + 0.6, Math.min(o.z1 - 0.6, p.z)) - p.z; cam.yaw = Math.atan2(dx, dz); down("fwd"); down("sprint"); if (!p.air && p.on && DF.blockFar(p.on, p.x + Math.sin(cam.yaw) * 0.3, p.z + Math.cos(cam.yaw) * 0.3) > 0) tap("jump"); }
          else { const d = Math.hypot(e.x - p.x, e.z - p.z); cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); if (d > 1.6) down("fwd"); if (d < 2.4 && k % 8 === 0) tap(blow); } }) / 60; out[blow + " kills, " + cls] = [+on.toFixed(1), +t.toFixed(1)]; c[blow + " kills, " + cls] = on > 0 && (e.dead || e.state === "dead"); }
      // and the section can be got through with every foe there and none fought. The spitter's gaps are drawn by chance, and who waits for them too long is caught by the lava (about three goes in ten) or now and then knocked off, so a class has five goes; the last two numbers are the least time left to the lava and the go it was
      for (const cls of ALL) { let hp = 0, go = 0, r; do { r = seeded(go + 1, () => drive(cls, "maze", () => { hp = G.player.hp / G.player.maxHp; }, "tower", 0, true)); } while (!r.ok && ++go < 5); out["with foes " + cls] = r.why || [+r.t.toFixed(1), Math.round(100 * hp) + "% health", +r.lava.toFixed(1) + " s", go + 1]; c["with foes " + cls] = r.ok && G.climb.at === i + 1; } });
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("a death in the maze", `
    // a husk's blow kills: the death screen in the tower's words, the timer running on over it, then landing 5 with one send-back and everything anew
    const no = missing("maze"); if (no) return no; const c = {}, out = {}, i = SEC.indexOf("maze"); DF.setClass("tanker"); climb(i); DF.towerFoes(); const m = mazeOf(i), e = G.enemies.find((q) => q.type === "husk"), from = Object.values(m.posts[0].doors).find((d) => d.kind === "real").to; let me;
    quiet(() => { inRoom(m, from); p.hp = 1; me = p; out.after = run(12, () => p.state !== "dead") / 60; c.dies = p.state === "dead" && e.aware; const t0 = G.climb.t; run(2); c.screen = G.state === "dead" && G.player === me; DF.show(G.state); const dead = document.getElementById("deadTower"); c.words = !dead.hidden && dead.textContent.includes("last landing you reached"); c.runs = G.climb.t > t0 + 1.9 && G.climb.secs[i].backs === 0;
      const t1 = G.climb.t; DF.respawn(); DF.show("play"); cur(); const q = w.tower.lands[i].pad; c.back = G.player !== me && near(p.x, q.x) && near(p.z, q.z) && p.y === q.y && p.hp === p.maxHp && G.climb.at === i && G.climb.secs[i].backs === 1 && G.climb.t === t1; run(1); c.on = G.climb.live && near(G.climb.t, t1 + 1, 0.02); c.anew = G.enemies.length === 3 && G.enemies.every((o) => !o.aware && (!o.door || DF.doorShut(o.door))) && own(i).filter((b) => b.door === "real").every((b) => DF.doorShut(b)); });
    climb(0); return told(c, out);`),
  step("cost", `
    // what a frame draws, the player's figure and the section's foes in it: from each landing every eighth of a turn round, and from three places of each section's way along it, back and to both sides, each looking
    // up, along and down as far as the camera goes. And a step of the game, and the camera's beside it, in each section as the Tanker goes through it with its foes (the maze's spitter killed and both husks asleep, and then all three killed):
    // its chances drawn from seed 2, as with 1 the Tanker is shot into the lava and gets to no end. 0.15 ms on average is the budget of the game's step. The camera's is the dearer by walls; the two together fail over 0.3. The worst step of the maze is a door's, once a husk is awake
    const c = {}, out = {}, PITCH = { up: -0.3, along: 0.25, down: 1.15 }; let sum = 0, all_ = 0, n = 0;
    const draws = (name, put, turns) => { const q = {}; for (const [how, pitch] of Object.entries(PITCH)) { q[how] = 0; for (let k = 0; k < turns; k++) { const yaw = put() + (k * 2 * Math.PI) / turns; cam.yaw = yaw; cam.pitch = pitch; for (let j = 0; j < 90; j++) DF.camUpdate(1 / 60); DF.render(); q[how] = Math.max(q[how], DF.R.stats.draws); } } out[name] = q; c[name] = Object.values(q).every((d) => d > 0 && d <= 120); };
    for (const i of ENDS) { climb(i); DF.towerFoes(); run(0.5); draws("draws at " + i, () => w.tower.lands[i].pad.yaw, 8); }
    for (const [i, id] of PARTS) for (const part of [0.25, 0.5, 0.75]) { climb(i); DF.towerFoes(); run(0.5); const way = w.tower.secs[i].way, a = way[Math.round(part * (way.length - 1))]; draws("draws in " + id + " " + part, () => { const b = w.blocks[a.b]; at(a.x, b.y1, a.z, F(i).yaw); p.state = "free"; return F(i).yaw; }, 4); }
    const update = DF.update; quiet(() => { for (const [i, id, husks] of PARTS.flatMap((q) => (q[1] === "maze" ? [q, [...q, true]] : [q]))) { climb(i); const name = "step in " + id + (husks ? ", all fought" : ""), legs = rehearse(w.tower.secs[i]); climb(i); DF.towerFoes(); let t = 0, both = 0, m = 0, top = 0, r; DF.update = (dt) => { const t0 = performance.now(); update(dt); const t1 = performance.now(); DF.camUpdate(dt); const d = performance.now() - t0; t += t1 - t0; both += d; m++; top = Math.max(top, d); };
        try { r = seeded(2, () => drive("tanker", id, null, "tower", 0, id === "maze" && fights(!!husks), legs)); } finally { DF.update = update; } out[name] = { mean: +(t / m).toFixed(3), "with the camera": +(both / m).toFixed(3), most: +top.toFixed(1) }; c[name] = r.ok && t > 0 && t / m <= 0.15 && both / m <= 0.3; sum += t; all_ += both; n += m; } });
    out["step, all"] = [+(sum / n).toFixed(3), +(all_ / n).toFixed(3)]; climb(0); return told(c, out);`),
  look("corridor", `climb(SEC.indexOf("corridor")); run(2.2);`, 0.22),
  look("corridor-in", `const s = climb(SEC.indexOf("corridor")), q = s.way.filter((o) => o.how === "dash")[3]; at(q.x, q.y, q.z, F(SEC.indexOf("corridor")).yaw); run(1.5);`, 0.25),
  look("corridor-blades", `const i = SEC.indexOf("corridor"), L = F((climb(i), i)), [x, z] = L.at(37, 0); run(1); at(x, L.y + 4.5, z, L.yaw); run(0.6);`, 0.25),
  look("corridor-ledges", `const i = SEC.indexOf("corridor"), L = F((climb(i), i)), [x, z] = L.at(50, 0); at(x, L.y + 4.5, z, L.yaw); run(0.5);`, 0.2),
  look("bob", `climb(SEC.indexOf("bob")); run(1.3);`, 0.2),
  look("ropes", `climb(SEC.indexOf("ropes")); run(1);`, 0.2),
  look("ropes-up", `const i = SEC.indexOf("ropes"), L = F((climb(i), i)), q = w.tower.secs[i].way.find((o) => o.how === "rope"), a = w.tower.secs[i].way[w.tower.secs[i].way.indexOf(q) - 1]; at(a.x, a.y, a.z, L.yaw); run(0.3);`, 0.15),
  look("ropes-walls", `const i = SEC.indexOf("ropes"), L = F((climb(i), i)), way = w.tower.secs[i].way, a = way[way.findIndex((o) => o.how === "wallrun") - 1]; at(a.x, a.y, a.z, L.yaw); run(0.3);`, 0.2),
  look("ropes-end", `const i = SEC.indexOf("ropes"), L = F((climb(i), i)), way = w.tower.secs[i].way, a = way[way.length - 2]; at(a.x, a.y, a.z, L.yaw); run(0.3);`, 0.2),
  look("bridge", `climb(SEC.indexOf("bridge")); run(1);`, 0.15),
  look("bridge-up", `const i = SEC.indexOf("bridge"), L = F((climb(i), i)), a = w.tower.secs[i].way[1]; run(3.9); at(a.x, a.y, a.z, L.yaw); run(0.5);`, 0.3),
  look("bridge-gust", `const i = SEC.indexOf("bridge"), L = F((climb(i), i)), b = own(i).filter((o) => o.mv)[2]; run(2.5); at(...[mid(b)[0], b.y1, mid(b)[1]], L.yaw); p.state = "free"; run(0.2);`, 0.3),
  look("bridge-rest", `const i = SEC.indexOf("bridge"), L = F((climb(i), i)), way = w.tower.secs[i].way, a = way[7]; run(1); at(a.x, a.y, a.z, L.yaw); run(0.3);`, 0.25),
  look("bridge-end", `const i = SEC.indexOf("bridge"), L = F((climb(i), i)), way = w.tower.secs[i].way, a = way[way.length - 4]; run(1); at(a.x, a.y, a.z, L.yaw); run(0.3);`, 0.2),
  look("maze", `climb(SEC.indexOf("maze")); run(0.5);`, 0.2),
  look("maze-fork", `const i = SEC.indexOf("maze"); climb(i); DF.towerFoes(); walked(w.tower.secs[i].way.slice(1, 9));`, 0.3),
  look("maze-wrong", `const i = SEC.indexOf("maze"); climb(i); DF.towerFoes(); const m = mazeOf(i), n = (s) => [...s].map((o) => m.all.find((q) => q.name === o)); walked(n("BC"));`, 0.3),
  look("maze-out", `const i = SEC.indexOf("maze"); climb(i); DF.towerFoes(); const way = w.tower.secs[i].way, a = way[way.length - 5]; at(a.x, a.y, a.z, F(i).yaw); p.state = "free"; run(0.2);`, 0.2),
  look("maze-ledges", `const i = SEC.indexOf("maze"); climb(i); DF.towerFoes(); const way = w.tower.secs[i].way, a = way[way.length - 4]; at(a.x, a.y, a.z, F(i).yaw); p.state = "free"; let n = 0; run(6, () => { p.hp = p.maxHp; return !G.enemies.some((e) => e.type === "spit" && e.state === "wind" && e.t > 0.4); });`, 0.2),
  look("bob-in", `const i = SEC.indexOf("bob"), s = climb(i), L = F(i), b = w.blocks[s.way[3].b]; run(4.3); const [x, z] = L.at(L.box(b).u1 - 0.6, 0); at(x, b.y1, z, L.yaw); run(0.1);`, 0.45),
].filter(asked);
