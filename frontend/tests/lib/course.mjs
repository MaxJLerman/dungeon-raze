// What the scripts that drive the test world share (docs/notes/height.md, "The test
// world"), on top of jstep (./jump.mjs). `K` is the inside of a step's async function:
//   S, J, IDS            COURSE_SIZES, JUMP, and the course ids in order
//   still()              every key the driver holds, let go
//   step(hz), until(ok, n)   one step; steps until ok(), at most n (600)
//   cur()                p and w follow G.player and G.world, as a reset makes a new player
//   course(id, world)    the test world, or the one named ("yard"), at that course's pad (null: the middle), its course
//   snap(list), atPad(k), mid(b)   blocks as numbers, at the course's pad, a block's middle
//   drive(cls, id, each, world)  the class through the course on keys alone, below, the moves (a wall run, a rope, a pad) too;
//                        on "fight" its foes and its trap are taken away first, as keys alone cannot fight. Returns
//                        { ok, why, t, margin, k, resets }; each() is called after every step and
//                        may return false to stop. The class is the tanker again when it is done. A course of the Yard that
//                        starts over is begun again, at most 3 times (resets); one of the test world has then failed.
// YARD is the ids of the Yard's courses as built, in order.
export const YARD = ["stones", "bob"];
export const IDS = ["steps", "gaps", "sprint", "ledges", "tower", "movers", "rise", "fight", "walls", "ropes", "pads"];
export const K = `
  const S = DF.COURSE_SIZES, J = DF.JUMP, IDS = ${JSON.stringify(IDS)}, YARD = ${JSON.stringify(YARD)};
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const step = (hz = 60) => run(1 / hz, null, hz), cur = () => { p = G.player; w = G.world; return p; };
  const until = (ok, n = 600) => { let i = 0; while (!ok() && i < n) { step(); i++; } return i; };
  const course = (id, world = "course") => { still(); DF.enterCourse(id, world); DF.show("play"); cur(); return DF.courseOf(w, id); };
  const snap = (list) => JSON.stringify(list.map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, q.dx, q.dy, q.dz]));
  const atPad = (k) => near(p.x, k.pad.x) && near(p.z, k.pad.z) && p.y === k.pad.y && !p.air && p.hp === p.maxHp && p.state === "free";
  const mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  // keys alone and no class tool, as a player would: the camera turned to the next point of the way, the stick held, sprint where
  // the way says, and a jump at an edge, or short of a higher block: 1.5 m short of one against the block stood on, 0.75 m of
  // another. "wait" stands at the point before until the next comes within 2.5 m and a step. "bob" stands at the point before until
  // the top stood on is 4 m or more over the next one's, then sprints and jumps at the edge. On rise, the margin of each climb: the least time, at the floor's speed, between it and the feet over it.
  // The moves' hows ("wallrun", "rope", "pad") play the point's via in order, each { wall }, { rope } or { pad } (an index in
  // w.blocks or w.ropes), on keys alone. A wall: a sprint at 45 degrees to its face, along it toward the point, a jump 2.5 m
  // short of it or at the edge, the stick held so; on it, with more to come, a kick at once and the stick at what comes next. A
  // rope: a sprint at it and a jump at the edge or 3 m short; on it, the stick along the swing toward what comes next, pumping,
  // and Jump once the swing that way passes 0.9 rad (toward a wall, only with the hands at the class's walk along it, as the
  // run asks). A pad: a sprint onto it. In the air the stick is at what comes next. moves(q)(a) is asked each step with the
  // point where it is now: true when it has held the keys, false once all is used and the walk to the point may go on, or why
  // it failed (back on the ground with some still to use).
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
      else seek(nx, a);
      return true; };
  };
  const drive = (cls, id, each, world = "course") => {
    const B0 = DF.COURSE_WORLDS[world]().blocks;
    const place = (q) => { const b = w.blocks[q.b], b0 = B0[q.b]; return { x: q.x + b.x0 - b0.x0, y: q.y + b.y1 - b0.y1, z: q.z + b.z0 - b0.z0 }; };
    const off = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), gap = (a, b) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1);
    still(); DF.setClass(cls); const k = course(id, world), way = k.way, margin = [Infinity, Infinity, Infinity]; let why = "", t = 0, me = p, resets = 0;
    if (k.foes) { G.enemies = []; G.course.trap = null; }
    const frame = () => { step(); t += 1 / 60; if (G.player !== me) return false; const r = G.course.rise;
      if (r && r.on) { const cl = k.climbs[r.i]; if (p.x >= cl.x0 && p.x <= cl.x1 && p.z >= cl.z0 && p.z <= cl.z1) margin[r.i] = Math.min(margin[r.i], (p.y - r.y) / r.v); }
      return !each || each() !== false; };
    for (let i = 1; i < way.length && !why; i++) { const q = way[i], b = w.blocks[q.b], mv = q.via ? moves(q) : null; let n = 0, ok = false;
      if (q.how === "wait") while (n++ < 900) { const a = place(q), h = place(way[i - 1]); if (Math.hypot(a.x - p.x, a.z - p.z) < 2.5 && Math.abs(a.y - p.y) <= J.step && !p.air) break;
        still(); if (Math.hypot(h.x - p.x, h.z - p.z) > 0.3) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } if (!frame()) break; }
      if (q.how === "bob") while (n++ < 900) { const h = place(way[i - 1]); if (!p.air && p.on && p.on.y1 - b.y1 >= 4) break;
        still(); if (Math.hypot(h.x - p.x, h.z - p.z) > 0.3) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } if (!frame()) break; }
      n = 0;
      while (G.player === me && n++ < 900) { const a = place(q), dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
        if (!p.air && (d < 0.4 || (q.how !== "wait" && q.how !== "walk" && p.on === b && i < way.length - 1)) && Math.abs(p.y - a.y) < 0.05) { ok = true; break; }
        still(); const m = mv && mv(a); if (typeof m === "string") { why = i + " " + q.how + " " + m; break; }
        if (m) { if (!frame()) break; continue; }
        if (d > 0.25) { cam.yaw = Math.atan2(dx, dz); down("fwd"); }
        if (["sprint", "sprintjump", "bob"].includes(q.how)) down("sprint");
        if (!p.air && ["jump", "sprintjump", "grab", "bob"].includes(q.how) && d > 0.3) { const ux = dx / d, uz = dz / d;
          if (DF.supportAt(w, p.x + ux * 0.3, p.z + uz * 0.3, p.y + 0.01).y < p.y - J.step || (a.y > p.y + J.step && off(b, p.x, p.z) <= (p.on && gap(p.on, b) < 0.05 ? 1.5 : 0.75))) tap("jump"); }
        if (!frame()) break; }
      if (!ok && !why) why = i + " " + q.how + (G.player !== me ? " reset" : " stuck");
      if (world === "yard" && G.player !== me && resets < 3) { resets++; why = ""; me = cur(); i = 0; } }
    still(); DF.setClass("tanker"); cur();
    return { ok: !why, why, t, margin, k, resets };
  };
`;
