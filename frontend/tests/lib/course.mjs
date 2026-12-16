// What the scripts that drive the test world share (docs/notes/height.md, "The test
// world"), on top of jstep (./jump.mjs). `K` is the inside of a step's async function:
//   S, J, IDS            COURSE_SIZES, JUMP, and the course ids in order
//   still()              every key the driver holds, let go
//   step(hz), until(ok, n)   one step; steps until ok(), at most n (600)
//   cur()                p and w follow G.player and G.world, as a reset makes a new player
//   course(id, world)    the test world, or the one named ("yard"), at that course's pad (null: the middle), its course. With "tower"
//                        it is the Lava Tower's section of that id, begun at its landing as a practice
//   snap(list), atPad(k), mid(b)   blocks as numbers, at the course's pad, a block's middle
//   drive(cls, id, each, world, late, foes, on)  the class through the course on keys alone, below, the moves (a wall run, a rope, a pad) too;
//                        on "fight" its foes and its trap are taken away first, as keys alone cannot fight. Returns
//                        { ok, why, t, margin, k, resets, carried, lava }; each() is called after every step and
//                        may return false to stop. The class is the tanker again when it is done. A course of the Yard that
//                        starts over is begun again, at most 3 times (resets); one of the test world has then failed.
//                        With world "tower" it is a section of the Lava Tower, its foes away (with foes true they are there, not fought, and
//                        each ledge is climbed between two of a spitter's shots), to its last point; one sent back has failed.
//                        foes may be a function too: foes(k) is then the way to go in place of the section's, its foes there, and no shot is waited
//                        for. At a point of it with kill, the type of an enemy, the nearest of that type is killed with light attacks first, and with none there it has failed.
//                        on is for one climb of several sections: the section is gone through from the landing the climb has come to, nothing begun
//                        anew and the class as it is. on is then what rehearse(k) gave for the section, which begins it over and over: so ask that first.
//                        late is how many seconds they stand on the pad first, so that what moves is met at another moment (t leaves them out).
//                        carried is how often a stream took them back past the point they left, to go from there again (at most 6).
//                        lava is the least margin to the tower's lava on the way: the seconds it would take to their feet at its speed.
// YARD is the ids of the Yard's courses as built, in order, and TOWER those of the Lava Tower's sections: add each there.
export const YARD = ["corridor", "stones", "bridge", "maze", "bob"];
export const TOWER = ["stones", "corridor", "bob", "ropes", "bridge", "maze"];
export const IDS = ["steps", "gaps", "sprint", "ledges", "tower", "movers", "rise", "fight", "walls", "ropes", "pads"];
export const K = `
  const S = DF.COURSE_SIZES, J = DF.JUMP, IDS = ${JSON.stringify(IDS)}, YARD = ${JSON.stringify(YARD)}, TOWER = ${JSON.stringify(TOWER)};
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const step = (hz = 60) => run(1 / hz, null, hz), cur = () => { p = G.player; w = G.world; return p; };
  const until = (ok, n = 600) => { let i = 0; while (!ok() && i < n) { step(); i++; } return i; };
  const course = (id, world = "course") => { still();
    if (world === "tower") { const i = DF.TOWER_SECTIONS.findIndex((q) => q.id === id); DF.enterTower({ at: i, practice: true }); DF.show("play"); cur(); return w.tower.secs[i]; }
    DF.enterCourse(id, world); DF.show("play"); cur(); return DF.courseOf(w, id); };
  const snap = (list) => JSON.stringify(list.map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, q.dx, q.dy, q.dz]));
  const atPad = (k) => near(p.x, k.pad.x) && near(p.z, k.pad.z) && p.y === k.pad.y && !p.air && p.hp === p.maxHp && p.state === "free";
  const mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  // keys alone and no class tool, as a player would: the camera turned to the next point of the way, the stick held, sprint where
  // the way says, and a jump at an edge, or short of a higher block: 1.5 m short of one against the block stood on, 0.75 m of
  // another. "wait" stands at the point before until the next comes within 2.5 m and a step. "bob" stands at the point before until
  // the top stood on is nearly as far over the next one's as it gets (0.6 s before it is, the time of the run up: 4 m of the Yard's 5) and still growing, then sprints and jumps at the edge. "sway" stands at the point before until the next block's middle is
  // within 1 m across the lane (lane()) and no gust blows (calm()), and no cannon's ball crosses that block as they would land on it (open_(b)), then jumps at the edge. "dash" is dash(), below. On rise, the margin of each climb: the least time, at the floor's speed, between it and the feet over it.
  // The moves' hows ("wallrun", "rope", "pad") play the point's via in order (a wall with over: true is overRun(), below), each { wall }, { rope } or { pad } (an index in
  // w.blocks or w.ropes), on keys alone. A wall: a sprint at 45 degrees to its face, along it toward the point, a jump 2.5 m
  // short of it or at the edge, the stick held so; on it, with more to come, a kick at once and the stick at what comes next. A
  // rope: a sprint at it and a jump at the edge or 3 m short; on it, the stick along the swing toward what comes next, pumping,
  // and Jump once the swing that way passes 0.9 rad (toward a wall, only with the hands at the class's walk along it, as the
  // run asks). A pad: a sprint onto it, with a jump at an edge before it. In the air the stick is at what comes next. moves(q)(a) is asked each step with the
  // point where it is now: true when it has held the keys, false once all is used and the walk to the point may go on, or why
  // it failed (back on the ground with some still to use).
  // "dash": from one hiding place or landing to the next, in the lane of the course or the section they are in (lane). The driver knows the stream as one who has played it: it rehearses
  // the leg from each 0.05 s of the stream's turn (openings), waits at the point it came to for an opening of 0.35 s or more, and goes 0.05 s or more into it and
  // 0.15 s or more before its end. Then dash(a): a sprint along the middle that turns in beside the point. What comes low (a bump, a blade in their way) is
  // jumped so that the middle of the jump is over the middle of it, and an edge with ground past it too. A leg past the stream is gone at once.
  // hidden() is whether no full wall (a stream over the head) can touch them where they are, touched() whether a stream touches them or is under them now,
  // turnOf() the seconds of a turn, soon() the seconds until the jump over the next low thing is due (0.2 s before it meets one who stands, 0.27 s one who
  // sprints). leg(k, i, t) is the leg of the course k from the point i begun at the clock's t: "#" there untouched, "b" touched, "x" started over, "?" not
  // there in 4 s. quiet(f) is f() with no sound made, as hours of play in one step otherwise fill the page's memory with sounds.
  // lane() is that lane, whichever way it runs: u(q) and v(q) how far along it and to its right a point { x, z } is from the pad, box(b) a block's
  // { u0, u1, v0, v1 } in it, way(du, dv) a way in it as the map's [dx, dz], and its yaw. Of the tower's blocks only those of the section being climbed are asked
  const lane = () => { const q = G.climb ? w.tower.lands[Math.min(G.climb.at, w.tower.secs.length - 1)].pad : w.courses.find((k) => k.id === G.course.at).pad, fx = Math.round(Math.sin(q.yaw)), fz = Math.round(Math.cos(q.yaw));
    const u = (o) => (o.x - q.x) * fx + (o.z - q.z) * fz, v = (o) => (o.z - q.z) * fx - (o.x - q.x) * fz;
    return { yaw: q.yaw, u, v, way: (du, dv) => [fx * du - fz * dv, fz * du + fx * dv], box: (b) => { const a = { x: b.x0, z: b.z0 }, e = { x: b.x1, z: b.z1 }; return { u0: Math.min(u(a), u(e)), u1: Math.max(u(a), u(e)), v0: Math.min(v(a), v(e)), v1: Math.max(v(a), v(e)) }; } }; };
  // how far across the lane the middle of the block b is
  const across = (b) => { const q = lane().box(b); return (q.v0 + q.v1) / 2; };
  const here = (q) => !G.climb || q.sec === undefined || q.sec === G.climb.at;
  const streams = () => w.blocks.filter((b) => b.mv && b.mv.kind === "stream" && here(b)), walls = () => streams().filter((b) => b.mv.high > J.body);
  const touched = () => streams().some((b) => p.on === b || (b.y1 > p.y + 1e-4 && b.y0 < p.y + J.body - 1e-4 && DF.blockFar(b, p.x, p.z) < p.r + 0.005));
  const hidden = () => walls().every((b) => { const { ax, len, wide } = b.mv, o = ax === "x" ? "z" : "x", from = b.base[ax + "0"]; return p.y + J.body <= b.base.y0 || p[o] + p.r <= b[o + "0"] || p[o] - p.r >= b[o + "1"] || p[ax] - p.r >= Math.max(from, from + len) + wide || p[ax] + p.r <= Math.min(from, from + len); });
  const turnOf = () => { const { len, v, v1 } = walls()[0].mv; return v1 === v ? Math.abs(len) / v : (Math.abs(len) * Math.log(v1 / v)) / (v1 - v); };
  const soon = () => { let t = 9; const L = lane(), pu = L.u(p), pv = L.v(p), go = L.u({ x: p.x + p.vx, z: p.z + p.vz }) - pu;
    const see = (u, v, wide) => { const g = u - pu - p.r, s = Math.max(0, go) + v; if (g > -0.3) t = Math.min(t, Math.max(0, g) / s - (J.air - (wide + 2 * p.r) / s) / 2); };
    for (const b of streams()) if (b.mv.high < J.h && b.y1 > p.y + J.step && b.y0 < p.y + J.body) see(L.box(b).u0, Math.abs(DF.blockSpeed(w, b, b.mv.ax)), b.mv.wide);
    for (const h of w.hazards) if (h.kind === "blade" && here(h) && h.at.y + h.r > p.y && Math.abs(L.v(h.at) - pv) < h.wide / 2 + p.r) see(L.u(h.at) - h.r, Math.abs(h.at.v), 2 * h.r); return t; };
  const dash = (a) => { const up = a.y > p.y + J.step, L = lane(), au = L.u(a), av = L.v(a), pu = L.u(p), side = L.v(p), near_ = Math.abs(au - pu) < 0.9,
      // straight out of an alcove first, then no nearer the side walls than a body and a half
      out = !near_ && Math.abs(side) > 2.06, [dx, dz] = L.way(out ? 0.3 : au - pu, out ? -Math.sign(side) : (near_ ? av : Math.max(-1.6, Math.min(1.6, av))) - side), l = Math.hypot(dx, dz) || 1;
    cam.yaw = Math.atan2(dx, dz); down("fwd"); down("sprint"); if (p.air) return;
    const drop = DF.supportAt(w, p.x + (dx / l) * 0.3, p.z + (dz / l) * 0.3, p.y + 0.01).y < p.y - J.step;
    // a bump is let come where the jump over it would end in a hole: it only carries them back
    const lv = Math.max(p.y, a.y), lands = [J.steer * J.air * 0.5, p.cls.run].every((v) => { const [ex, ez] = L.way(v * J.air, -side); return DF.supportAt(w, p.x + ex, p.z + ez, lv + 0.01).y > lv - J.step; }), [ux, uz] = L.way(0.2, 0);
    if ((soon() <= 0 && (lands || a.y < p.y - J.step)) || (drop && a.y > p.y - J.step) || (up && !DF.roomAt(w, p.x + ux, p.z + uz, p.y, p.r, J.body))) tap("jump"); };
  const calm = () => w.hazards.every((h) => h.kind !== "wind" || !here(h) || DF.windBlow(h, w.blockT) === 0);
  // a ball is over the block from 0.1 to 1 s after its shot, and who leaves now lands there in about 0.9 s: so none fired over it in the last 0.5 s or is within 1.1 s of being
  const open_ = (b) => w.hazards.every((h) => { const L = lane(), e = L.box(b); if (h.kind !== "gun" || h.shot !== "ball" || !here(h) || L.u(h) < e.u0 || L.u(h) > e.u1) return true; const q = w.blockT / h.every - h.ph, u = (q - Math.floor(q)) * h.every; return u > 0.5 && u < h.every - 1.1; });
  const quiet = (f) => { const was = Object.entries(DF.SFX).filter(([, v]) => typeof v === "function"); for (const [k] of was) DF.SFX[k] = () => {}; try { return f(); } finally { for (const [k, v] of was) DF.SFX[k] = v; } };
  const leg = (k, i, t) => { const a = k.way[i], b = k.way[i + 1]; still(); if (G.climb) DF.towerBack(); else DF.courseReset(); cur(); run(t); at(a.x, a.y, a.z, lane().yaw); p.state = "free"; const me = p; let got = "?";
    run(4, () => { if (G.player !== me) got = "x"; else if (touched()) got = "b"; else if (p.on === w.blocks[b.b] && !p.air && hidden()) got = "#"; if (got !== "?") return false; still(); dash(b); }); still(); return got; };
  const openings = (k, i, dt = 0.05) => quiet(() => { let s = ""; for (let n = 0; n < turnOf() / dt; n++) s += leg(k, i, n * dt); return s; });
  // whether the opening of s that the time t of the clock is in has 0.35 s, with 0.05 s gone and 0.15 s to come. The turn's end goes on at its start
  const opens = (s, t, dt = 0.05) => { const n = Math.floor((t % turnOf()) / dt), on = (i) => s[(i + s.length) % s.length] === "#"; if (!on(n)) return false;
    let lo = 0, hi = 0; while (lo < s.length && on(n - lo - 1)) lo++; while (hi < s.length && on(n + hi + 1)) hi++; return lo + hi >= 7 && lo >= 1 && hi >= 3; };
  // overRun(q, h), a wall run whose via has over: true: over rollers as wide as the corridor, from the point h before them. It waits there until one of the three
  // ahead has gone down, sprints at 20 degrees to the wall, jumps 1.1 m short of it, kicks off it 0.85 s in, and goes on to the point; once hit it goes back to h
  const overRun = (q, h) => { let on = 0; const i = q.via[0].wall, slant = Math.PI / 2 - 0.35; return (a) => {
      if (p.state === "hit") on = 0;
      if (p.state === "wall") { on = 2; cam.yaw = slant; down("fwd"); if (p.wall.t >= 0.85) tap("jump"); return; }
      if (on === 2) { cam.yaw = Math.atan2(a.x - p.x, a.z - p.z); down("fwd"); down("sprint"); return; }
      if (on === 0) { const dx = h.x - p.x, dz = h.z - p.z; if (Math.hypot(dx, dz) > 0.3) { cam.yaw = Math.atan2(dx, dz); down("fwd"); return; }
        const d = w.hazards.filter((b) => b.kind === "blade" && b.wide > 3 && b.at.x > p.x).map((b) => b.at.x - p.x).sort((x, y) => x - y); if (!(d.length === 3 && d[0] < 7.5 && d[2] > 12)) return; on = 1; }
      cam.yaw = slant; down("fwd"); down("sprint"); if (!p.air && w.blocks[i].z0 - p.r - p.z <= 1.1) tap("jump"); }; };
  const moves = (q) => { let k = 0;
    const aim = (dx, dz) => { cam.yaw = Math.atan2(dx, dz); down("fwd"); };
    const toward = (x, z) => { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) > 0.2) aim(dx, dz); };
    // the runnable face of block i facing (x, z), and its way along toward the point a
    const face = (i, a) => { const b = w.blocks[i]; let f = null;
      for (const [nx, nz, at] of [[-1, 0, b.x0], [1, 0, b.x1], [0, -1, b.z0], [0, 1, b.z1]]) {
        const out = nx ? (p.x - at) * nx : (p.z - at) * nz; if (b.run[(nx ? "x" : "z") + (nx + nz > 0 ? 1 : 0)] && (!f || out > f.out)) f = { nx, nz, out }; }
      return { ...f, tx: f.nx ? 0 : Math.sign(a.x - p.x) || 1, tz: f.nx ? Math.sign(a.z - p.z) || 1 : 0 }; };
    const slant = (f) => aim(f.tx - f.nx, f.tz - f.nz);
    const edge = () => { const ux = Math.sin(cam.yaw), uz = Math.cos(cam.yaw); return DF.supportAt(w, p.x + ux * 0.3, p.z + uz * 0.3, p.y + 0.01).y < p.y - J.step; };
    // the way from the rope's top to what comes next
    const ahead = (nx, top, a) => { if (nx && nx.wall !== undefined) { const f = face(nx.wall, a); return [f.tx, f.tz]; }
      const t = nx ? w.ropes[nx.rope] : a, dx = t.x - top.x, dz = t.z - top.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const seek = (nx, a) => { if (nx.wall !== undefined) return slant(face(nx.wall, a));
      if (nx.rope !== undefined) return toward(w.ropes[nx.rope].x, w.ropes[nx.rope].z); const b = w.blocks[nx.pad]; toward((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); };
    return (a) => { const via = q.via;
      if (p.state === "wall") { k = Math.max(k, via.findIndex((v) => v.wall === w.blocks.indexOf(p.wall.b)) + 1); const r = p.wall, nx = via[k];
        if (nx && r.t > 0) { tap("jump"); seek(nx, a); } else aim(r.tx - r.nx, r.tz - r.nz); return true; }
      if (p.state === "rope") { k = Math.max(k, via.findIndex((v) => w.ropes[v.rope] === p.rope.r) + 1); const R = p.rope, top = R.r, nx = via[k], [ux, uz] = ahead(nx, top, a),
          v = p.vx * ux + p.vz * uz, ang = Math.atan2((R.x - top.x) * ux + (R.z - top.z) * uz, top.y - R.y), need = nx && nx.wall !== undefined ? p.cls.walk : 0;
        if (ang >= 0.9 && v >= need && v > 0) tap("jump");
        const sg = Math.abs(v) < 0.3 ? 1 : Math.sign(v); aim(ux * sg, uz * sg); return true; }
      if (p.state === "hang" || p.state === "climb") return false;
      const nx = via[k];
      // thrown by the pad, or flying to what comes next; with all used, the way's own walk steers to the point
      if (p.air) { if (nx && nx.pad !== undefined && k === 0) k = 1; if (k >= via.length) return false; seek(via[k], a); return true; }
      if (!nx) return false;
      if (k > 0) return "missed " + k;
      down("sprint");
      if (nx.wall !== undefined) { const f = face(nx.wall, a); slant(f); if (f.out - p.r <= 2.5 || edge()) tap("jump"); }
      else if (nx.rope !== undefined) { const r = w.ropes[nx.rope]; toward(r.x, r.z); if (Math.hypot(r.x - p.x, r.z - p.z) <= 3 || edge()) tap("jump"); }
      else { seek(nx, a); if (edge()) tap("jump"); }
      return true; };
  };
  // the openings of each leg of the course k past a stream, null for every other
  const rehearse = (k) => k.way.map((q, i) => q.how === "dash" && walls().some((b) => lane().u(k.way[i - 1]) < lane().u({ x: b.base.x0, z: b.base.z0 })) ? openings(k, i - 1) : null);
  const drive = (cls, id, each, world = "course", late = 0, foes = false, on = null) => {
    const B0 = (world === "tower" ? DF.genTower() : DF.COURSE_WORLDS[world]()).blocks;
    const place = (q) => { const b = w.blocks[q.b], b0 = B0[q.b]; return { x: q.x + b.x0 - b0.x0, y: q.y + b.y1 - b0.y1, z: q.z + b.z0 - b0.z0 }; };
    const off = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), gap = (a, b) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1);
    still(); if (!on) DF.setClass(cls); let k = on ? w.tower.secs[cur() && G.climb.at] : course(id, world); const open = on || rehearse(k); if (!on && open.some((q) => q)) k = course(id, world); if (late) run(late);
    const way = typeof foes === "function" ? foes(k) : k.way, margin = [Infinity, Infinity, Infinity]; let why = "", t = 0, me = p, resets = 0, carried = 0, lava = Infinity;
    // how far the top of b goes up and down from its middle, and the top at its highest and lowest
    const amp = (b) => (b.mv && b.mv.ax === "y" ? Math.abs(b.mv.amp) : 0), top = (b) => (amp(b) ? b.mv.hi : b.y1), least = (a, b) => top(a) + amp(a) - (top(b) - amp(b)) - 0.2 * (amp(a) + amp(b));
    if (k.foes && !foes) { G.enemies = []; if (G.course) G.course.trap = null; }
    const frame = () => { step(); t += 1 / 60; if (G.player !== me) return false; if (G.climb && G.climb.lava.on) lava = Math.min(lava, (p.y - G.climb.lava.y) / w.tower.secs[G.climb.at].v); const r = G.course && G.course.rise;
      if (r && r.on) { const cl = k.climbs[r.i]; if (p.x >= cl.x0 && p.x <= cl.x1 && p.z >= cl.z0 && p.z <= cl.z1) margin[r.i] = Math.min(margin[r.i], (p.y - r.y) / r.v); }
      return !each || each() !== false; };
    for (let i = 1; i < way.length && !why; i++) { const q = way[i], b = w.blocks[q.b], mv = q.via && !q.via[0].over ? moves(q) : null, ov = q.via && q.via[0].over ? overRun(q, way[i - 1]) : null; let n = 0, ok = false, back = false, left = false;
      if (q.how === "wait") while (n++ < 900) { const a = place(q), h = place(way[i - 1]); if (Math.hypot(a.x - p.x, a.z - p.z) < 2.5 && Math.abs(a.y - p.y) <= J.step && !p.air) break;
        still(); if (Math.hypot(h.x - p.x, h.z - p.z) > 0.3) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } if (!frame()) break; }
      // left while the drop to it still grows: once it shrinks the two are on their way to the other end, and the next is out of reach before they get to the edge
      if (q.how === "bob") while (n++ < 900) { const h = place(way[i - 1]); if (!p.air && p.on && p.on.y1 - b.y1 >= least(p.on, b) && p.on.dy - b.dy > 0) break;
        still(); if (Math.hypot(h.x - p.x, h.z - p.z) > 0.3) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } if (!frame()) break; }
      // past a spitter there to be passed (foes), each climb is begun just after a shot, with the next one 2 s off or more, and that is waited for on the middle of the ledge, the guard up and toward it
      if (foes === true && q.how === "grab") while (n++ < 900) { if (!p.air && p.state === "free" && !G.projs.length && G.enemies.every((e) => !e.def.ranged || !e.aware || (e.cd > 1.3 && e.state === "chase"))) break; const h = place(way[i - 1]), e = G.enemies.find((o) => o.def.ranged && o.aware); still(); if (Math.hypot(h.x - p.x, h.z - p.z) > 0.4) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } else if (e) { cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); down("guard"); } if (!frame()) break; }
      if (q.how === "sway") while (n++ < 900) { const h = place(way[i - 1]), d = Math.hypot(h.x - p.x, h.z - p.z); if (!p.air && p.state === "free" && d < 0.5 && Math.abs(across(b) - lane().v(p)) <= 1 && calm() && open_(b)) break;
        still(); if (d > 0.2) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } if (!frame()) break; }
      n = 0;
      while (G.player === me && n++ < 900) { const a = place(q), dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
        // carried back past the place they left for this one, it is gone to again from the one before
        if (q.how === "dash" && i > 1 && lane().u(p) < lane().u(place(way[i - 1])) - 3) { back = true; break; }
        if (!p.air && (q.how === "dash" ? p.on === b && hidden() : d < 0.4 || (q.how !== "wait" && q.how !== "walk" && p.on === b && i < way.length - 1)) && Math.abs(p.y - a.y) < 0.05) { ok = true; break; }
        still(); const m = mv && mv(a); if (typeof m === "string") { why = i + " " + q.how + " " + m; break; }
        if (m) { if (!frame()) break; continue; }
        if (q.how === "dash" || ov) { const h = place(way[i - 1]), hx = h.x - p.x, hz = h.z - p.z, there = Math.hypot(hx, hz) < 0.15;
          if (ov) ov(a); else if (left || !open[i] || (there && opens(open[i], w.blockT))) { left = true; dash(a); } else if (Math.hypot(hx, hz) > 0.15 + 0.08 * Math.hypot(p.vx, p.vz)) { cam.yaw = Math.atan2(hx, hz); down("fwd"); }
          if (!frame()) break; continue; }
        if (d > 0.25) { cam.yaw = Math.atan2(dx, dz); down("fwd"); }
        if (["sprint", "sprintjump", "bob"].includes(q.how)) down("sprint");
        if (!p.air && ["jump", "sprintjump", "grab", "bob", "sway"].includes(q.how) && d > 0.3) { const ux = dx / d, uz = dz / d;
          if (DF.supportAt(w, p.x + ux * 0.3, p.z + uz * 0.3, p.y + 0.01).y < p.y - J.step || (a.y > p.y + J.step && off(b, p.x, p.z) <= (p.on && gap(p.on, b) < 0.05 ? 1.5 : 0.75))) tap("jump"); }
        if (!frame()) break; }
      if (back && carried++ < 6) { i -= 2; continue; }
      if (ok && q.kill) { const far = (e) => Math.hypot(e.x - p.x, e.z - p.z), e = G.enemies.filter((o) => o.type === q.kill).sort((x, y) => far(x) - far(y))[0], dead = () => e.dead || e.state === "dead"; n = 0;
        if (!e) { why = i + " no " + q.kill; break; }
        while (!dead() && n++ < 1200) { still(); if (e.aware) { cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); if (far(e) > 1.6) down("fwd"); if (far(e) < 2.4 && n % 8 === 0) tap("light"); } if (!frame()) break; }
        if (!dead()) { ok = false; if (G.player === me) why = i + " " + q.kill + " lives"; } }
      if (!ok && !why) why = i + " " + q.how + (G.player !== me ? " reset" : " stuck");
      if (world === "yard" && G.player !== me && resets < 3) { resets++; why = ""; me = cur(); i = 0; } }
    // who comes down on the last point has their landing taken a step later (towerUpdate is before the player's own)
    still(); if (G.climb && !why) step(); if (!on) DF.setClass("tanker"); cur();
    return { ok: !why, why, t, margin, k, resets, carried, lava };
  };
`;
