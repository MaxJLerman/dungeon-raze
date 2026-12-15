// The Lava Tower's sections (docs/notes/height.md, "The Lava Tower"), each asked the same of
// every section there is: every class through it on keys alone, its landings safe, no way past
// a landing, nowhere to stand for good and every obstacle seen before it can hit. Then what is
// a section's own: the corridor's sizes beside the Yard's, the bobbing platforms' jumps. And
// what the tower costs.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t78.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t78-corridor.png (from its pad: the way in is plain, and a wall
// or a bump is seen coming), t78-corridor-in.png (from the last alcove of the walls: the gate,
// and the ledges past it), t78-corridor-blades.png (from before the blades: three lanes of them, a gun at each end),
// t78-corridor-ledges.png (past them: the last ledge and the landing over it), t78-bob.png (from
// its pad: five platforms that climb to the landing) and t78-bob-in.png (from the third, high: the
// next one low, with room to land on).
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

const CLASSES = ["assassin", "fighter", "tanker", "mage", "ranger", "healer", "enforcer", "sapper", "riftwalker"];
// climb(i, made) is the tower (or the one made) begun as a practice at landing i, and returns the section there. SEC is the ids of the
// sections there are and N how many. own(i) is the blocks of section i, isLand(b) whether b is a landing's. F(i) is the lane of section
// i: u from the edge of its landing, v to the right (toward the core), y over the landing: u(q) and v(q) of a point { x, z }, at(u, v)
// the map's [x, z], box(b) and its yaw. BAD(c) is what of c is not true.
export const K = COURSE + `
  const SEC = DF.TOWER_SECTIONS.map((s) => s.id), N = SEC.length, ALL = Object.keys(DF.CLASSES);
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
  // how many steered flights each block gets
  const STEERED = 3000; let tries = 0;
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
  // one yet from there, shaken, so that it feels its way toward what it has come nearest to. Drawn from a seed, so it is the same on every run. The climb is live, its lava far down, so the game
  // itself says when the landing is taken, and that ends the flight: what is got to before it is a way past. With middle the test says it instead, as the game once did: only with the player's middle over it.
  // { way, won, flights, near }: way the first that got past, won how many did, near how many metres the nearest of the others was off what it would have held, by the hands or the body's side, so feet, which hold 0.2 m
  // past an edge, are farther off still
  const steered = (cls, i, { made, n = 400, all = false, middle = false } = {}) => { DF.setClass(cls); climb(i, made); w.hazards = []; const C0 = G.climb; let seed = 20261215; const R_ = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, among = (a, b) => a + R_() * (b - a);
    const L = F(i), list = w.blocks, lands = list.filter(isLand), end = lands[i + 1], run_ = DF.CLASSES[cls].run, later = (b) => !b.door && (b.sec === undefined ? !isLand(b) || lands.indexOf(b) > i + 1 : b.sec > i), falls = (b) => !!b.mv && b.mv.kind === "fall", sways = (b) => !!b.mv && !b.mv.kind;
    const past_ = list.filter(later).map((b) => [b, span(b)]), reach = (a) => { const A = span(a); return past_.filter(([, B]) => gapOf(A, B) <= far_(run_, B.lo - A.hi, falls(a) ? 8.3 : sways(a) ? 2.6 : 0)).map(([b]) => b); };
    const out = { way: null, won: 0, flights: 0, from: 0, near: Infinity }, lead = J.foot - 0.02, LATE = Math.round(J.late * 60);
    for (const a of list) { if (a.door || !(a.sec === i || a === lands[i])) continue; const to = reach(a); if (!to.length) continue; out.from++; let best = null;
      const draw = () => ({ u: R_(), v: R_(), t: R_() * 6, boost: falls(a) && R_() < 0.9, back: among(0.02, 0.12), leave: R_() < 0.2 ? "once" : R_() < 0.4 ? "edge" : "late", wait: Math.floor(R_() * LATE), hop: R_() < 0.5, dodge: R_() < 0.15 ? among(0, 0.6) : -1, a: [0, 0, 0, 0, 0].map(() => among(-0.9, 2)), c: [among(0.1, 0.5), among(0.3, 0.8), among(0.5, 1.1), among(0.7, 1.5)] });
      const shake = (P) => { const s = (v, d) => v + (R_() * 2 - 1) * d, k = R_() < 0.5 ? 1 : 0.3; return { ...P, u: Math.max(0, Math.min(1, s(P.u, 0.2 * k))), v: Math.max(0, Math.min(1, s(P.v, 0.2 * k))), t: Math.max(0, s(P.t, 0.3 * k)), wait: R_() < 0.3 ? Math.floor(R_() * LATE) : P.wait, a: P.a.map((v) => s(v, 0.35 * k)), c: P.c.map((v) => s(v, 0.15 * k)) }; };
      for (let m = 0; m < n && (all || !out.way); m++) { const P = best && m % 2 ? shake(best.P) : draw(); out.flights++; G.enemies = []; G.projs = []; DF.blocksReset(w); DF.blocksStep(w, P.t);
        G.climb = middle ? null : { ...C0, at: i, secs: C0.secs.map((s) => ({ ...s })), lava: { y: -500, from: -500, t: 99, on: false } };
        if (P.boost) { a.began = w.blockT - (DF.FALLER.shake + DF.FALLER.gone + (DF.FALLER.up * (a.mv.depth || DF.FALLER.depth)) / DF.FALLER.depth - P.back); DF.blocksStep(w, 1e-6); }
        const q = L.box(a), pu = q.u0 - lead + P.u * (q.u1 - q.u0 + 2 * lead), pv = q.v0 - lead + P.v * (q.v1 - q.v0 + 2 * lead), [x, z] = L.at(pu, pv), me = p = G.player, low = Math.min(a.y1, ...to.map((b) => b.y1)) - 4, dir = (t) => L.yaw - P.a[P.c.filter((c) => t >= c).length]; let leapt = false, off_ = 0, t = 0, off = Infinity, got = null, rim = false;
        at(x, a.y1, z, dir(0)); p.state = "free"; p.hp = p.maxHp; p.ledgeCD = p.coyT = p.jumpT = 0; p.on = a; p.vx = Math.sin(dir(0)) * run_; p.vz = Math.cos(dir(0)) * run_;
        for (let k = 0; k < 170; k++) { still(); down("fwd"); down("sprint"); cam.yaw = dir(t); if (leapt) t += 1 / 60;
          if (leapt) { if (P.hop && (p.vy < 0 || !p.air || p.hang)) tap("jump"); if (P.dodge >= 0 && Math.abs(t - P.dodge) < 0.009) tap("dodge"); }
          else if (p.air ? off_++ >= P.wait : P.boost || P.leave === "once" || (P.leave === "edge" && DF.blockFar(a, p.x + p.vx / 60, p.z + p.vz / 60) > lead)) { tap("jump"); leapt = true; }
          step(); if (G.player !== me || p.y < low) break; const on = p.hang ? p.hang.b : !p.air ? p.on : null; if (on && later(on)) { got = on; break; }
          if (middle ? !p.air && p.on === end && DF.blockFar(end, p.x, p.z) === 0 : G.climb.at > i) break; if (on === end && !p.hang) rim = true; if (on && leapt && k > 12 && (on !== a || k > 40) && !P.hop) break;
          if (leapt && (middle || !rim)) for (const b of to) { const d = Math.max(0, DF.blockFar(b, p.x, p.z) - p.r) + Math.max(0, b.y1 - p.y - J.reach);
            // what has a wall before it is farther than it looks
            if (d < off) off = Math.min(off, DF.blockRay(w, p.x, p.y + 1, p.z, Math.max(b.x0, Math.min(b.x1, p.x)), b.y1 + 0.05, Math.max(b.z0, Math.min(b.z1, p.z))) === 1 ? d : d + 3); } }
        const how = (P.boost ? " as the stone comes back" : "") + (rim ? " by the landing's rim" : "");
        if (got) { out.won++; if (!out.way) { const E = L.box(got), r1 = (v) => +v.toFixed(1); out.way = { from: [q.u0, q.u1, q.v0, q.v1, q.y1].map(r1).join("/") + how, onto: (got.sec ?? "none") + ": " + [E.u0, E.u1, E.v0, E.v1, E.y1].map(r1).join("/"), left: [pu, pv].map(r1).join("/"), leave: P.boost ? "once" : P.leave, steered: P.a.map((v) => +v.toFixed(2)), at: P.c.map((v) => +v.toFixed(2)) }; } best = null; }
        else { if (off < out.near) { out.near = off; out.by = [q.u0, q.v0, q.y1].map((v) => v.toFixed(1)).join("/") + how + (P.boost ? "" : ", " + P.leave); } if (!best || off < best.off) best = { P, off }; } } }
    still(); G.climb = C0; out.near = +out.near.toFixed(2); return out; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
const look = (name, body, pitch) => ({
  ...step("look at " + name, `${body} cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render(); return { pass: true, draws: DF.R.stats.draws };`, "t78-" + name),
  wait: 1500,
});

export default [
  step("the sections", `
    // those built are those of lib/course.mjs, in their order, so that a section taken out or not yet put in is told here
    const c = {}; for (const id of TOWER) c[id + " is found"] = SEC.includes(id); c.order = SEC.join() === TOWER.join(); c.signs = DF.TOWER_SECTIONS.every((s, i) => s.name.startsWith(i + 1 + " "));
    c.classes = ALL.join() === ${JSON.stringify(CLASSES)}.join() || [...ALL].sort().join() === ${JSON.stringify([...CLASSES].sort())}.join();
    return told(c, { sections: SEC });`),
  ...CLASSES.map((cls) =>
    step("every class, " + cls, `
    // from four moments of what moves, as far apart over the longest turn there is (a bobbing platform's 6 s): each section's times, its slowest (what its v is set from) and its least margin
    const c = {}, out = {}, v = DF.TOWER_SECTIONS.map((s) => s.v);
    for (const [i, id] of SEC.entries()) { const s = []; let margin = Infinity; for (const late of [0, 1.5, 3, 4.5]) { const r = drive("${cls}", id, null, "tower", late); s.push(r.why || +r.t.toFixed(1)); margin = Math.min(margin, r.lava);
        c[id + " from " + late] = r.ok && r.carried === 0 && G.climb.at === i + 1 && G.climb.secs[i].backs === 0; }
      c[id + " margin"] = margin >= 5 && margin < Infinity; out[id] = { s, slowest: Math.max(...s), "margin s": +margin.toFixed(1), "margin m": +(margin * v[i]).toFixed(1) }; }
    return told(c, out);`),
  ),
  step("a landing is safe", `
    const c = {}, out = { spots: 0 };
    for (let i = 0; i <= N; i++) for (const [a, b] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) { climb(i); const q = w.tower.lands[i], r = DF.TOWER.land / 2 - p.r, x = q.pad.x + a * r, z = q.pad.z + b * r, me = p; let bad = "";
      at(x, q.y, z, q.pad.yaw); p.state = "free"; out.spots++; run(30, () => { if (G.player !== me) bad = "sent back"; else if (p.state !== "free" || p.hp !== p.maxHp) bad = p.state; else if (Math.hypot(p.x - x, p.z - z) > 1e-6 || p.y !== q.y) bad = "moved"; return !bad; }); c[i + " at " + a + "," + b + (bad && ": " + bad)] = !bad && G.climb.at === i; }
    return told(c, out);`),
  step("each can be lost", `
    // on every block of a section, each 3 m of it, whether one gets there or not: the lava has them in the end, and they have taken no landing by standing still
    const c = {}, out = {};
    for (const [i, id] of SEC.entries()) { climb(i); const v = w.tower.secs[i].v, n = w.blocks.length; let most = 0, spots = 0;
      for (let j = 0; j < n; j++) { const b0 = w.blocks[j]; if (b0.sec !== i) continue; const dx = b0.x1 - b0.x0, dz = b0.z1 - b0.z0, k = Math.max(1, Math.ceil(Math.max(dx, dz) / 3));
        for (let m = 0; m < k; m++) { DF.towerBack(); cur(); const b = w.blocks[j], s = (m + 0.5) / k, stream = b.mv && b.mv.kind === "stream"; if (stream) until(() => b.y1 >= b.base.y0 + b.mv.high - 1e-6, 900); else run(0.05);
          const me = p; at(b.x0 + (dx > dz ? s : 0.5) * dx, b.y1, b.z0 + (dx > dz ? 0.5 : s) * dz); p.state = "free"; spots++;
          const t = run((b.y1 + 6 - w.tower.lands[i].y + DF.LAVA.under) / v + 20, () => G.player === me, 30) / 30; most = Math.max(most, t); if (G.player === me || G.climb.at !== i) { const q = F(i).box(b); c[id + " " + [q.u0, q.u1, q.v0, q.v1, q.y1].map((e) => +e.toFixed(1)).join("/")] = false; } } }
      out[id] = { spots, "longest s": +most.toFixed(0) }; c[id] = spots > 5; }
    return told(c, out);`),
  step("no way across, asked rightly", ACROSS + `
    // a section as wide as the first put after it comes within a step of it at the landing's inner corner: the search finds that
    const c = {}, out = {}, way = past("tanker", 0, DF.genTower([DF.TOWER_SECTIONS[0], { ...DF.TOWER_SECTIONS[0], id: "wide" }])); c.wide = !!way; out.wide = way;
    // the first two sections as they once were: stones that fell in the last two rows, behind a wall of 1.75 m at the corner. From the last one's a turned flight goes round that wall, over
    // the landing and onto the corridor, which no straight one does: the steered ones find it for a light, a middling and a heavy class
    const R = DF.TOWER_STONES, E = DF.TOWER_RUSH, rows = R.rows, fence = E.fence; let old, rim; try { R.rows = [...rows.slice(0, -2), [2, 0.8, "OOx"], [2, 0.8, "OOx"]]; E.fence = 1.75; old = DF.genTower(DF.TOWER_SECTIONS.slice(0, 2)); R.rows = rows; E.fence = 2.25; rim = DF.genTower(DF.TOWER_SECTIONS.slice(0, 2)); } finally { R.rows = rows; E.fence = fence; }
    quiet(() => { for (const cls of ["ranger", "healer", "tanker"]) { const r = steered(cls, 0, { made: old, n: STEERED }); c["steered " + cls] = !!r.way && r.way.from.includes("comes back"); out[cls] = r; }
      // and as a landing once counted, only with the player's middle over it: one who comes down on its rim with Jump pressed again hops on over it (the wall 2.25 m, as it then was)
      for (const cls of ["ranger", "healer", "tanker"]) { const r = steered(cls, 0, { made: rim, middle: true, n: STEERED }); c["rim " + cls] = !!r.way && r.way.from.includes("by the landing's rim"); out["rim " + cls] = r; } });
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  ...CLASSES.map((cls) =>
    step("no way across, " + cls, ACROSS + `
    const c = {}, out = {}; quiet(() => { for (const [i, id] of SEC.entries()) { tries = 0; const way = past("${cls}", i), r = steered("${cls}", i, { n: STEERED }); c[id] = !way; c[id + " steered"] = !r.way; c[id + " by 0.5 m"] = r.flights === 0 || r.near >= 0.5; out[id] = { straight: way || tries + " tries", steered: r.way || r.flights + " flights from " + r.from + " blocks", ...(r.by && { "nearest m": r.near, by: r.by }) }; } });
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
    quiet(() => { for (const [i, id] of SEC.entries()) { climb(i); const L = F(i), way = w.tower.secs[i].way.map((q) => ({ u: L.u(q), v: L.v(q), y: q.y })), HZ = w.hazards, list = [...own(i).filter((b) => b.mv && b.mv.kind === "stream"), ...HZ.filter((h) => h.sec === i && h.kind !== "wind")];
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
    // the slowest class, sprinting from the very edge of a at the clock t: how far in from the near edge of b it lands on its feet, "hands" or "fell"
    const leap = (j, k, t) => { DF.setClass("tanker"); climb(i); const bl = w.blocks, list = [bl.filter(isLand)[i], ...own(i).filter((b) => b.mv), bl.filter(isLand)[i + 1]], a = list[j], b = list[k], A = L.box(a), E = L.box(b), v = p.cls.run, lead = 0.5; run(t - lead); const me = p, [x, z] = L.at(A.u1 + 0.1 - v * lead, 0), [dx, dz] = [Math.sin(L.yaw), Math.cos(L.yaw)];
      at(x, a.y1, z, L.yaw); p.vx = v * dx; p.vz = v * dz; p.state = "free"; p.on = a; down("fwd"); down("sprint"); let got = "fell", from = null, drop = null;
      run(4, () => { if (G.player !== me) return false; if (from === null && !p.air && L.u(p) >= A.u1 + 0.1 - v / 60) { tap("jump"); from = +(L.u(p) - A.u1).toFixed(2); drop = +(a.y1 - b.y1).toFixed(2); } else if (from !== null && p.state === "hang") { got = "hands"; return false; } else if (from !== null && !p.air && p.on === b) { got = +(L.u(p) - E.u0).toFixed(2); return false; } }); still(); return { got, from, drop }; };
    // when the platform is highest (k 1) or lowest (k -1), the first time from 1 s on
    const when = (b, k) => { let t = ((k > 0 ? 0.25 : 0.75) - b.mv.ph) * 6; while (t < 1) t += 6; while (t >= 7) t -= 6; return t; };
    const J_ = B.slice(1).map((b, k) => leap(k + 1, k + 2, when(B[k], 1))); out["high to low"] = J_; c.spare = J_.length === 4 && J_.every((q) => typeof q.got === "number" && q.got >= 0.5);
    out.first = leap(0, 1, when(B[0], -1)); out.last = leap(5, 6, when(B[4], 1)); c.first = typeof out.first.got === "number"; c.last = typeof out.last.got === "number";
    DF.setClass("tanker"); climb(0); return told(c, out);`),
  step("cost", `
    // what a frame draws from each landing, the player's figure in it, every eighth of a turn round (along and back among them), and a step of the game and the camera in each
    // section, walked from each point of its way (the steps are reported, not judged: 0.15 ms on average is the budget)
    const c = {}, out = {}; let sum = 0, n = 0;
    for (let i = 0; i <= N; i++) { let most = 0, along = 0; for (let k = 0; k < 8; k++) { climb(i); run(0.5); cam.yaw = w.tower.lands[i].pad.yaw + (k * Math.PI) / 4; cam.pitch = 0.25; for (let j = 0; j < 120; j++) DF.camUpdate(1 / 60); DF.render(); const d = DF.R.stats.draws; most = Math.max(most, d); if (!k) along = d; } out["draws at " + i] = { along, most }; c["draws at " + i] = most <= 120; }
    for (const [i, id] of SEC.entries()) { let t = 0, m = 0, top = 0; climb(i); const way = w.tower.secs[i].way; for (let k = 0; k + 1 < way.length; k++) { const a = way[k], b = way[k + 1]; DF.towerBack(); cur(); at(a.x, a.y, a.z, Math.atan2(b.x - a.x, b.z - a.z)); down("fwd");
        for (let j = 0; j < 30; j++) { const t0 = performance.now(); DF.update(1 / 60); DF.camUpdate(1 / 60); const d = performance.now() - t0; t += d; m++; top = Math.max(top, d); } still(); } out["step in " + id] = { mean: +(t / m).toFixed(3), most: +top.toFixed(2) }; sum += t; n += m; }
    out["step, all"] = +(sum / n).toFixed(3); climb(0); return told(c, out);`),
  look("corridor", `climb(SEC.indexOf("corridor")); run(2.2);`, 0.22),
  look("corridor-in", `const s = climb(SEC.indexOf("corridor")), q = s.way.filter((o) => o.how === "dash")[3]; at(q.x, q.y, q.z, F(SEC.indexOf("corridor")).yaw); run(1.5);`, 0.25),
  look("corridor-blades", `const i = SEC.indexOf("corridor"), L = F((climb(i), i)), [x, z] = L.at(37, 0); run(1); at(x, L.y + 4.5, z, L.yaw); run(0.6);`, 0.25),
  look("corridor-ledges", `const i = SEC.indexOf("corridor"), L = F((climb(i), i)), [x, z] = L.at(50, 0); at(x, L.y + 4.5, z, L.yaw); run(0.5);`, 0.2),
  look("bob", `climb(SEC.indexOf("bob")); run(1.3);`, 0.2),
  look("bob-in", `const i = SEC.indexOf("bob"), s = climb(i), L = F(i), b = w.blocks[s.way[3].b]; run(4.3); const [x, z] = L.at(L.box(b).u1 - 0.6, 0); at(x, b.y1, z, L.yaw); run(0.1);`, 0.45),
];
