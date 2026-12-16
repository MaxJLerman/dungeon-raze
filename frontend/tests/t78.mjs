// The Lava Tower's sections (docs/notes/height.md, "The Lava Tower"), each asked the same of
// every section there is: every class through it on keys alone, its landings safe, no way past
// a landing, nowhere to stand for good and every obstacle seen before it can hit. Then what is
// a section's own: the corridor's sizes beside the Yard's, the bobbing platforms' jumps, the
// ropes' and the wall runs' sizes and landings, and the bridge's gusts and balls. And what the
// tower costs.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t78.mjs node frontend/test.mjs smoke
// That is all of it, about seven minutes. SECTION=<id> (stones, corridor, bob, ropes or bridge) before it
// asks one section alone: its classes, the landings at both its ends and the way past each, its
// own steps and its screenshots. It takes under a minute, and about four for stones and corridor,
// as the stones' flights are most of it. It leaves out "asked rightly", which tries the search
// itself, so run it whole before a commit.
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
// bridge) and t78-bridge-end.png (three ledges to the landing).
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
  const BAD = (c) => Object.keys(c).filter((k) => c[k] !== true), told = (c, out) => ({ pass: BAD(c).length === 0, bad: BAD(c), ...out });
  const gapOf = (a, b) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.z0 - a.z1, a.z0 - b.z1, 0));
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
  // throwers(i) is what of section i throws a player: each jump pad, each runnable face and each rope, as { how, far(B), put(P) }. far(B) is the farthest such a flight gets to something of the span B (far_),
  // and put(P) begins the one P draws, by the game's own steps, and returns how many seconds the move is held before Jump is pressed, 0 with nothing to press, or -1 if it did not begin.
  // - a pad: come down on anywhere, any way, at up to the speed of a kick off a wall, the fastest anyone comes to one;
  // - a face: caught anywhere along it, either way, at up to a run, as high as a jump from what is within 10 m of it takes the feet, and kicked off from at once to the run's end;
  // - a rope: held anywhere along it, at any place of any swing it can be pumped to (ROPE.maxA at its highest), a little across it too, and left by Jump.
  const KICK = DF.WALLRUN.push, LEAP = (4 * J.h) / J.air, flown = (x, y, z, vx, vy, vz) => { at(x, y, z, Math.atan2(vx, vz)); Object.assign(p, { state: "air", air: true, vx, vy, vz, topV: Math.hypot(vx, vz), hp: p.maxHp }); };
  const throwers = (i) => { const run_ = p.cls.run, fast = Math.hypot(run_, KICK), out = [], mine = w.blocks.filter((b) => b.sec === i || b === w.blocks.filter(isLand)[i]);
    for (const a of mine) { if (a.pad) { const up = Math.sqrt(2 * G_ * DF.JUMPPAD.h) - LEAP;
        out.push({ how: "a pad", box: a, far: (B) => far_(fast, B.lo - a.y1 - SLACK, up) - gapOf(a, B), put: (P) => { const g = P.th * 2 * Math.PI; flown(a.x0 + P.u * (a.x1 - a.x0), a.y1 + 0.05, a.z0 + P.v * (a.z1 - a.z0), Math.sin(g) * P.s * fast, -3, Math.cos(g) * P.s * fast); run(0.05, () => p.vy < 5); return p.state === "air" && p.vy > 5 ? 0 : -1; } }); }
      for (const f of a.run ? ["x0", "x1", "z0", "z1"].filter((k) => a.run[k]) : []) { const nx = f[0] === "x" ? (f[1] === "1" ? 1 : -1) : 0, nz = f[0] === "z" ? (f[1] === "1" ? 1 : -1) : 0, len = nx ? a.z1 - a.z0 : a.x1 - a.x0;
        const top = Math.min(a.y1 - J.body, Math.max(...mine.filter((b) => b !== a && b.y1 < a.y1 && gapOf(a, b) < 10).map((b) => b.y1 + (b.pad ? DF.JUMPPAD.h : J.h))));
        out.push({ how: "a wall run", box: a, far: (B) => far_(fast, B.lo - top - 0.35 - SLACK) - gapOf(a, B), put: (P) => { const g = P.az < 0.5 ? 1 : -1, o = P.u * len, d = p.r + 0.03, s = 1.6 + P.s * (run_ - 1.6), tx = nx ? 0 : g, tz = nx ? g : 0;
          flown(nx ? a[f] + nx * d : a.x0 + o, top - P.v * 2.5, nz ? a[f] + nz * d : a.z0 + o, tx * s - nx * 2, 0, tz * s - nz * 2); cam.yaw = Math.atan2(tx - nx, tz - nz); down("fwd"); run(0.1, () => p.state !== "wall"); return p.state === "wall" ? P.th * DF.WALLRUN.t : -1; } }); } }
    for (const r of w.ropes) { if (r.sec !== i) continue; const max = DF.ROPE.maxA, speed = (d, th) => Math.sqrt(Math.max(0, 2 * G_ * d * (Math.cos(th) - Math.cos(max))));
      const far = (B) => Math.max(...[0, 0.2, 0.4, 0.6, 0.8, 1, 1.2].map((th) => { const v = speed(r.len, th), m = far_(v * Math.cos(th), B.lo - (r.y - r.len * Math.cos(th) - DF.ROPE.hands) - SLACK, v * Math.sin(th) + DF.ROPE.hop - LEAP); return m < 0 ? m : m + r.len * Math.sin(th); })) - gapOf({ x0: r.x, x1: r.x, z0: r.z, z1: r.z }, B);
      out.push({ how: "a rope", box: { x0: r.x, x1: r.x, z0: r.z, z1: r.z, y0: r.y - r.len, y1: r.y - r.len }, far, put: (P) => { const d = r.len - P.v * 1.4, th = max * Math.sqrt(P.th), g = P.az * 2 * Math.PI, b = (P.u - 0.5) * 0.6; flown(r.x, r.y - d - DF.ROPE.hands, r.z, 0, 0, 0); run(0.05, () => p.state !== "rope"); if (p.state !== "rope") return -1;
        const R = p.rope, v = speed(R.d, th) * Math.sqrt(P.s), c = Math.cos(b) * v, e = Math.sin(b) * v, sx = Math.sin(g), sz = Math.cos(g); R.x = r.x + R.d * Math.sin(th) * sx; R.z = r.z + R.d * Math.sin(th) * sz; R.y = r.y - R.d * Math.cos(th); R.vx = sx * Math.cos(th) * c + sz * e; R.vz = sz * Math.cos(th) * c - sx * e; R.vy = Math.sin(th) * c; return 1e-9; } }); }
    return out; };
  const steered = (cls, i, { made, n = 400, all = false, middle = false, thrown = true, skip = () => false } = {}) => { DF.setClass(cls); climb(i, made); w.hazards = []; const C0 = G.climb; let seed = 20261215; const R_ = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, among = (a, b) => a + R_() * (b - a);
    const L = F(i), list = w.blocks, lands = list.filter(isLand), end = lands[i + 1], run_ = DF.CLASSES[cls].run, later = (b) => !b.door && (b.sec === undefined ? !isLand(b) || lands.indexOf(b) > i + 1 : b.sec > i), falls = (b) => !!b.mv && b.mv.kind === "fall", sways = (b) => !!b.mv && !b.mv.kind;
    const past_ = list.filter(later).map((b) => [b, span(b)]), reach = (a) => { const A = span(a); return past_.filter(([, B]) => gapOf(A, B) <= far_(run_, B.lo - A.hi - SLACK, falls(a) ? 8.3 : sways(a) ? 2.6 : 0)).map(([b]) => b); };
    const out = { way: null, won: 0, flights: 0, from: 0, near: Infinity }, lead = J.foot - 0.02, LATE = Math.round(J.late * 60);
    const starts = list.filter((a) => !a.door && !skip(a) && (a.sec === i || a === lands[i])).map((a) => ({ a, to: reach(a) })); if (thrown) for (const T of throwers(i)) starts.push({ a: T.box, T, to: past_.filter(([, B]) => T.far(B) >= 0).map(([b]) => b) });
    for (const { a, T, to } of starts) { if (!to.length) continue; out.from++; let best = null;
      const leaves = () => (R_() < 0.2 ? "once" : R_() < 0.4 ? "edge" : "late");
      const draw = () => ({ u: R_(), v: R_(), t: R_() * 6, boost: falls(a) && R_() < 0.9, back: among(0.02, 0.12), leave: leaves(), wait: Math.floor(R_() * LATE), hop: R_() < 0.5, dodge: R_() < 0.15 ? among(0, 0.6) : -1, a: [0, 0, 0, 0, 0].map(() => among(-0.9, 2)), c: [among(0.1, 0.5), among(0.3, 0.8), among(0.5, 1.1), among(0.7, 1.5)], ...(T && { s: R_(), th: R_(), az: R_() }) });
      const shake = (P) => { const s = (v, d) => v + (R_() * 2 - 1) * d, k = [1, 0.3, 0.1][Math.floor(R_() * 3)], in_ = (v) => Math.max(0, Math.min(1, s(v, 0.2 * k))); return { ...P, ...(T && { s: in_(P.s), th: in_(P.th), az: in_(P.az) }), u: Math.max(0, Math.min(1, s(P.u, 0.2 * k))), v: Math.max(0, Math.min(1, s(P.v, 0.2 * k))), t: Math.max(0, s(P.t, 0.3 * k)), leave: R_() < 0.2 ? leaves() : P.leave, wait: R_() < 0.3 ? Math.floor(R_() * LATE) : P.wait, a: P.a.map((v) => s(v, 0.35 * k)), c: P.c.map((v) => s(v, 0.15 * k)) }; };
      for (let m = 0; m < n && (all || !out.way); m++) { const P = best && m % 2 ? shake(best.P) : draw(); out.flights++; G.enemies = []; G.projs = []; DF.blocksReset(w); DF.blocksStep(w, P.t);
        G.climb = middle ? null : { ...C0, at: i, secs: C0.secs.map((s) => ({ ...s })), lava: { y: -500, from: -500, t: 99, on: false } };
        if (P.boost) { a.began = w.blockT - (DF.FALLER.shake + DF.FALLER.gone + (DF.FALLER.up * (a.mv.depth || DF.FALLER.depth)) / DF.FALLER.depth - P.back); DF.blocksStep(w, 1e-6); }
        const q = L.box(a), pu = q.u0 - lead + P.u * (q.u1 - q.u0 + 2 * lead), pv = q.v0 - lead + P.v * (q.v1 - q.v0 + 2 * lead), [x, z] = L.at(pu, pv), me = p = G.player, low = Math.min(a.y1, ...to.map((b) => b.y1)) - 4, dir = (t) => L.yaw - P.a[P.c.filter((c) => t >= c).length]; let leapt = false, off_ = 0, t = 0, off = Infinity, got = null, rim = false;
        let held = 0; if (T) { if ((held = T.put(P)) < 0) { out.flights--; continue; } if (!held) leapt = true; (out.thrown = out.thrown || {})[T.how] = (out.thrown[T.how] || 0) + 1; }
        else { if (!DF.roomAt(w, x, z, a.y1, p.r, J.body)) { out.flights--; continue; } at(x, a.y1, z, dir(0)); p.state = "free"; p.hp = p.maxHp; p.ledgeCD = p.coyT = p.jumpT = 0; p.on = a; p.vx = Math.sin(dir(0)) * run_; p.vz = Math.cos(dir(0)) * run_; }
        for (let k = 0; k < 170; k++) { still(); down("fwd"); down("sprint"); if (T && !leapt) { if (p.state === "air" || (held -= 1 / 60) <= 0) { if (p.state !== "air") tap("jump"); leapt = true; } } else cam.yaw = dir(t); if (leapt) t += 1 / 60; if (T && !t) { step(); continue; }
          if (leapt) { if (P.hop && (p.vy < 0 || !p.air || p.hang)) tap("jump"); if (P.dodge >= 0 && Math.abs(t - P.dodge) < 0.009) tap("dodge"); }
          else if (!T && (p.air ? off_++ >= P.wait : P.boost || P.leave === "once" || (P.leave === "edge" && DF.blockFar(a, p.x + p.vx / 60, p.z + p.vz / 60) > lead))) { tap("jump"); leapt = true; }
          step(); if (G.player !== me || p.y < low) break; const on = p.hang ? p.hang.b : !p.air ? p.on : null; if (on && later(on)) { got = on; break; }
          if (middle ? !p.air && p.on === end && DF.blockFar(end, p.x, p.z) === 0 : G.climb.at > i) break; if (on === end && !p.hang) rim = true; if (on && leapt && k > 12 && (on !== a || k > 40) && !P.hop) break;
          if (leapt && (middle || !rim)) for (const b of to) { const d = Math.max(0, DF.blockFar(b, p.x, p.z) - p.r) + Math.max(0, b.y1 - p.y - J.reach);
            // what has a wall before it is farther than it looks
            if (d < off) off = Math.min(off, DF.blockRay(w, p.x, p.y + 1, p.z, Math.max(b.x0, Math.min(b.x1, p.x)), b.y1 + 0.05, Math.max(b.z0, Math.min(b.z1, p.z))) === 1 ? d : d + 3); } }
        const how = (P.boost ? " as the stone comes back" : "") + (T ? " thrown by " + T.how : "") + (rim ? " by the landing's rim" : "");
        if (got) { out.won++; if (!out.way) { const E = L.box(got), r1 = (v) => +v.toFixed(1); out.way = { from: [q.u0, q.u1, q.v0, q.v1, q.y1].map(r1).join("/") + how, onto: (got.sec ?? "none") + ": " + [E.u0, E.u1, E.v0, E.v1, E.y1].map(r1).join("/"), left: [pu, pv].map(r1).join("/"), leave: T ? "thrown" : P.boost ? "once" : P.leave, steered: P.a.map((v) => +v.toFixed(2)), at: P.c.map((v) => +v.toFixed(2)) }; } best = null; }
        else { if (off < out.near) { out.near = off; out.by = [q.u0, q.v0, q.y1].map((v) => v.toFixed(1)).join("/") + how + (P.boost || T ? "" : ", " + P.leave); } if (!best || off < best.off) best = { P, off }; } } }
    still(); G.climb = C0; out.near = +out.near.toFixed(2); return out; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
const look = (name, body, pitch) => ({
  ...step("look at " + name, `${body} cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render(); return { pass: true, draws: DF.R.stats.draws };`, "t78-" + name),
  wait: 1500,
});

// the steps that are one section's own, by its id, and those of no section, which a run of one leaves out
const OWN = { corridor: ["the corridor"], bob: ["the bobbing platforms"], ropes: ["the runs"], bridge: ["the bridge's times"] };
const asked = ({ name }) => {
  const shot = name.startsWith("look at ") && name.slice(8).split("-")[0], own = Object.keys(OWN).find((id) => OWN[id].includes(name));
  return !ONLY || (name !== "no way across, asked rightly" && (shot || own || ONLY) === ONLY);
};
export default [
  step("the sections", `
    // those built are those of lib/course.mjs, in their order, so that a section taken out or not yet put in is told here
    const c = {}; for (const id of TOWER) c[id + " is found"] = SEC.includes(id); c.order = SEC.join() === TOWER.join(); c.signs = DF.TOWER_SECTIONS.every((s, i) => s.name.startsWith(i + 1 + " "));
    c.classes = ALL.join() === ${JSON.stringify(CLASSES)}.join() || [...ALL].sort().join() === ${JSON.stringify([...CLASSES].sort())}.join();
    return told(c, { sections: SEC });`),
  ...CLASSES.map((cls) =>
    step("every class, " + cls, `
    // from four moments of what moves, spread over the bridge's 10 s turn, the longest there is, so that they fall apart in its gusts' 5 s and a bobbing platform's 6 s too (no more than 0.35 of any of the three between two of them): each section's times, its slowest (what its v is set from) and its least margin
    const c = {}, out = {}, v = DF.TOWER_SECTIONS.map((s) => s.v);
    for (const [i, id] of PARTS) { const s = []; let margin = Infinity; for (const late of [0, 2.5, 4.25, 6.75]) { const r = drive("${cls}", id, null, "tower", late); s.push(r.why || +r.t.toFixed(1)); margin = Math.min(margin, r.lava);
        c[id + " from " + late] = r.ok && r.carried === 0 && G.climb.at === i + 1 && G.climb.secs[i].backs === 0; }
      c[id + " margin"] = margin >= 5 && margin < Infinity; out[id] = { s, slowest: Math.max(...s), "margin s": +margin.toFixed(1), "margin m": +(margin * v[i]).toFixed(1) }; }
    return told(c, out);`),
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
        for (let m = 0; m < k; m++) { DF.towerBack(); cur(); const b = w.blocks[j], s = (m + 0.5) / k, stream = b.mv && b.mv.kind === "stream"; if (stream) until(() => b.y1 >= b.base.y0 + b.mv.high - 1e-6, 900); else run(0.05);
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
    const c = {}, out = {}; quiet(() => { for (const [i, id] of INTO) { tries = 0; const way = past("${cls}", i), r = steered("${cls}", i, { n: STEERED }); c[id] = !way; c[id + " steered"] = !r.way; c[id + " by 0.5 m"] = r.from === 0 || (r.flights > 0 && r.near >= 0.5); out[id] = { straight: way || tries + " tries", steered: r.way || (r.from ? r.flights + " flights from " + r.from + " blocks" : "no flights: nothing later is within " + SLACK + " m of a jump or a throw"), ...(r.by && { "nearest m": r.near, by: r.by }), ...(r.thrown && { thrown: r.thrown }) }; } });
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
        for (const s of spots) { DF.towerBack(); cur(); w.hazards = o.kind ? [o] : []; G.projs = []; let seen = 0, age = 0, turn = null, was = false, worst = Infinity, short = false, hits = 0; const hold = () => { at(s.x, s.y, s.z, L.yaw); p.state = "free"; p.hp = p.maxHp; cam.pitch = 0.25; };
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
  step("cost", `
    // what a frame draws from each landing, the player's figure in it, every eighth of a turn round (along and back among them), and a step of the game and the camera in each
    // section, walked from each point of its way (the steps are reported, not judged: 0.15 ms on average is the budget)
    const c = {}, out = {}; let sum = 0, n = 0;
    for (const i of ENDS) { let most = 0, along = 0; for (let k = 0; k < 8; k++) { climb(i); run(0.5); cam.yaw = w.tower.lands[i].pad.yaw + (k * Math.PI) / 4; cam.pitch = 0.25; for (let j = 0; j < 120; j++) DF.camUpdate(1 / 60); DF.render(); const d = DF.R.stats.draws; most = Math.max(most, d); if (!k) along = d; } out["draws at " + i] = { along, most }; c["draws at " + i] = most <= 120; }
    for (const [i, id] of PARTS) { let t = 0, m = 0, top = 0; climb(i); const way = w.tower.secs[i].way; for (let k = 0; k + 1 < way.length; k++) { const a = way[k], b = way[k + 1]; DF.towerBack(); cur(); at(a.x, a.y, a.z, Math.atan2(b.x - a.x, b.z - a.z)); down("fwd");
        for (let j = 0; j < 30; j++) { const t0 = performance.now(); DF.update(1 / 60); DF.camUpdate(1 / 60); const d = performance.now() - t0; t += d; m++; top = Math.max(top, d); } still(); } out["step in " + id] = { mean: +(t / m).toFixed(3), most: +top.toFixed(2) }; sum += t; n += m; }
    out["step, all"] = +(sum / n).toFixed(3); climb(0); return told(c, out);`),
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
  look("bob-in", `const i = SEC.indexOf("bob"), s = climb(i), L = F(i), b = w.blocks[s.way[3].b]; run(4.3); const [x, z] = L.at(L.box(b).u1 - 0.6, 0); at(x, b.y1, z, L.yaw); run(0.1);`, 0.45),
].filter(asked);
