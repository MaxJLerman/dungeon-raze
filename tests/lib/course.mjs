// What the scripts that drive the test world share (docs/notes/height.md, "The test
// world"), on top of jstep (./jump.mjs). `K` is the inside of a step's async function:
//   S, J, IDS            COURSE_SIZES, JUMP, and the course ids in order
//   still()              every key the driver holds, let go
//   step(hz), until(ok, n)   one step; steps until ok(), at most n (600)
//   cur()                p and w follow G.player and G.world, as a reset makes a new player
//   course(id)           the test world at that course's pad (null: the middle), its course
//   snap(list), atPad(k), mid(b)   blocks as numbers, at the course's pad, a block's middle
//   drive(cls, id, each) the class through the course on keys alone, below; on "fight" its foes and its trap are taken away
//                        first, as keys alone cannot fight. Returns
//                        { ok, why, t, margin, k }; each() is called after every step and
//                        may return false to stop. The class is the tanker again when it is done.
export const IDS = ["steps", "gaps", "sprint", "ledges", "tower", "movers", "rise", "fight"];
export const K = `
  const S = DF.COURSE_SIZES, J = DF.JUMP, IDS = ${JSON.stringify(IDS)};
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const step = (hz = 60) => run(1 / hz, null, hz), cur = () => { p = G.player; w = G.world; return p; };
  const until = (ok, n = 600) => { let i = 0; while (!ok() && i < n) { step(); i++; } return i; };
  const course = (id) => { still(); DF.enterCourse(id); DF.show("play"); cur(); return DF.courseOf(w, id); };
  const snap = (list) => JSON.stringify(list.map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, q.dx, q.dy, q.dz]));
  const atPad = (k) => near(p.x, k.pad.x) && near(p.z, k.pad.z) && p.y === k.pad.y && !p.air && p.hp === p.maxHp && p.state === "free";
  const mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  // keys alone and no class tool, as a player would: the camera turned to the next point of the way, the stick held, sprint where
  // the way says, and a jump at an edge, or short of a higher block: 1.5 m short of one against the block stood on, 0.75 m of
  // another. "wait" stands at the point before until the next comes within 2.5 m and a step. On rise, the margin of each climb: the least time, at the floor's speed, between it and the feet over it.
  const drive = (cls, id, each) => {
    const B0 = DF.genCourse().blocks;
    const place = (q) => { const b = w.blocks[q.b], b0 = B0[q.b]; return { x: q.x + b.x0 - b0.x0, y: q.y + b.y1 - b0.y1, z: q.z + b.z0 - b0.z0 }; };
    const off = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), gap = (a, b) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1);
    still(); DF.setClass(cls); const k = course(id), way = k.way, me = p, margin = [Infinity, Infinity, Infinity]; let why = "", t = 0;
    if (k.foes) { G.enemies = []; G.course.trap = null; }
    const frame = () => { step(); t += 1 / 60; if (G.player !== me) return false; const r = G.course.rise;
      if (r && r.on) { const cl = k.climbs[r.i]; if (p.x >= cl.x0 && p.x <= cl.x1 && p.z >= cl.z0 && p.z <= cl.z1) margin[r.i] = Math.min(margin[r.i], (p.y - r.y) / r.v); }
      return !each || each() !== false; };
    for (let i = 1; i < way.length && !why; i++) { const q = way[i], b = w.blocks[q.b]; let n = 0, ok = false;
      if (q.how === "wait") while (n++ < 900) { const a = place(q), h = place(way[i - 1]); if (Math.hypot(a.x - p.x, a.z - p.z) < 2.5 && Math.abs(a.y - p.y) <= J.step && !p.air) break;
        still(); if (Math.hypot(h.x - p.x, h.z - p.z) > 0.3) { cam.yaw = Math.atan2(h.x - p.x, h.z - p.z); down("fwd"); } if (!frame()) break; }
      n = 0;
      while (G.player === me && n++ < 900) { const a = place(q), dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
        if (!p.air && (d < 0.4 || (q.how !== "wait" && q.how !== "walk" && p.on === b && i < way.length - 1)) && Math.abs(p.y - a.y) < 0.05) { ok = true; break; }
        still(); if (d > 0.25) { cam.yaw = Math.atan2(dx, dz); down("fwd"); }
        if (q.how === "sprint" || q.how === "sprintjump") down("sprint");
        if (!p.air && ["jump", "sprintjump", "grab"].includes(q.how) && d > 0.3) { const ux = dx / d, uz = dz / d;
          if (DF.supportAt(w, p.x + ux * 0.3, p.z + uz * 0.3, p.y + 0.01).y < p.y - J.step || (a.y > p.y + J.step && off(b, p.x, p.z) <= (p.on && gap(p.on, b) < 0.05 ? 1.5 : 0.75))) tap("jump"); }
        if (!frame()) break; }
      if (!ok) why = i + " " + q.how + (G.player !== me ? " reset" : " stuck"); }
    still(); DF.setClass("tanker"); cur();
    return { ok: !why, why, t, margin, k };
  };
`;
