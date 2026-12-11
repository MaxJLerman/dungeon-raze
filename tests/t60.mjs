// The test world: its courses built to the design's sizes and signed, the
// tower, starting a course over (a fall, the rising floor, a squeeze, a death),
// the pads all reached from the middle, pausing on a moving platform and a
// jump off one (docs/notes/height.md, "The test world").
// Run with: JUMP=1 SCRIPT=$PWD/tests/t60.mjs node test.mjs smoke
// Then look at shots/t60-<course>.png: every top edge must stand out from its
// side and from the floor beyond it.
import { jstep } from "./lib/jump.mjs";

const IDS = ["steps", "gaps", "sprint", "ledges", "tower", "movers", "rise"];
// on top of jstep: the keys let go, one step, steps until, the test world at a
// course (p and w follow it, as a reset makes a new player), and where blocks lie
const K = `
  const S = DF.COURSE_SIZES, J = DF.JUMP, IDS = ${JSON.stringify(IDS)};
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const step = (hz = 60) => run(1 / hz, null, hz), cur = () => { p = G.player; w = G.world; return p; };
  const until = (ok, n = 600) => { let i = 0; while (!ok() && i < n) { step(); i++; } return i; };
  const course = (id) => { still(); DF.enterCourse(id); DF.show("play"); cur(); return DF.courseOf(w, id); };
  const snap = (list) => JSON.stringify(list.map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, q.dx, q.dy, q.dz]));
  const atPad = (k) => near(p.x, k.pad.x) && near(p.z, k.pad.z) && p.y === k.pad.y && !p.air && p.hp === p.maxHp && p.state === "free";
  const mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
// a screenshot of a course from behind the player at its way's point i, facing point j (the next if not given), after more
const look = (id, i, pitch, name = id, j = i + 1, more = "") => ({
  ...step("look at " + name, `
    const k = course(${JSON.stringify(id)}), a = k.way[${i}], b = k.way[${j}]; at(a.x, a.y, a.z, Math.atan2(b.x - a.x, b.z - a.z)); ${more}
    cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: true };`, "t60-" + name),
  wait: 1500,
});
export default [
  step("the sizes", `
    const c = {}, out = {}, gap = (a, b) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1);
    w = DF.genCourse();
    c.order = w.courses.map((k) => k.id).join() === IDS.join();
    for (const key of ["steps", "drops", "gaps", "sprint", "walls", "hands"]) {
      const ms = w.courses.flatMap((k) => k.marks).filter((m) => m.kind === key),
        got = ms.map((m) => { const a = w.blocks[m.a], b = w.blocks[m.b]; return key === "steps" || key === "walls" ? b.y1 - a.y1 : key === "drops" ? a.y1 - b.y1 : gap(a, b); });
      out[key] = got.map((v) => +v.toFixed(3));
      c[key] = got.length === S[key].length && got.every((v, i) => near(v, S[key][i]) && near(ms[i].size, S[key][i]));
      // a gap is between level tops, face to face
      if (["gaps", "sprint", "hands"].includes(key)) c[key + " level"] = ms.every((m) => w.blocks[m.a].y1 === w.blocks[m.b].y1);
      c[key + " signed"] = ms.every((m) => w.labels.some((l) => Math.hypot(l.x - m.x, l.y - m.y, l.z - m.z) <= 2 && l.text.includes(String(m.size))));
    }
    // the movers' and the tower's: the ferry's gap, the lift's height, the jump between the two that go side to side (at their middle
    // place, where they are level and face to face) and a tread's rise, each with its sign, and a mover's top speed on its sign
    const want = { ferry: ["gap", 10.4], lift: ["up", 5], across: ["gap", 2.5], tread: ["up", 0.6] }, ms = w.courses.flatMap((k) => k.marks);
    for (const [key, [how, v]] of Object.entries(want)) { const m = ms.find((q) => q.kind === key);
      if (!m) { c[key] = false; continue; } const a = w.blocks[m.a], b = w.blocks[m.b], got = how === "gap" ? gap(a, b) : b.y1 - a.y1;
      out[key + " is"] = +got.toFixed(3); c[key] = near(got, v) && m.size === v && (how === "up" || a.y1 === b.y1);
      const mv = m.by === null ? null : w.blocks[m.by].mv, speed = mv ? +((Math.abs(mv.amp) * Math.PI * 2) / mv.per).toFixed(1) : null;
      if (mv) out[key + " m/s"] = speed;
      c[key + " signed"] = (key === "tread" || (!!mv && m.speed === speed)) && w.labels.some((l) => Math.hypot(l.x - m.x, l.y - m.y, l.z - m.z) <= 2.5 && l.text.includes(String(v) + " m") && (!mv || l.text.includes(speed + " m/s"))); }
    // every point of every way stands on its block, as it is at the clock's 0
    c.ways = w.courses.every((k) => k.way.length > 2 && k.way.every((q) => { const b = w.blocks[q.b]; return q.y === b.y1 && q.x >= b.x0 && q.x <= b.x1 && q.z >= b.z0 && q.z <= b.z1 && ["walk", "sprint", "jump", "sprintjump", "grab", "wait"].includes(q.how); }));
    // each pad in its course's box and on its start, level with the middle; no two boxes meet, nor the middle
    const inBox = (k, x, z) => x >= k.box.x0 && x <= k.box.x1 && z >= k.box.z0 && z <= k.box.z1;
    c.pads = w.courses.every((k) => inBox(k, k.pad.x, k.pad.z) && DF.courseAt(w, k.pad.x, k.pad.z) === k && DF.supportAt(w, k.pad.x, k.pad.z, 0).y === 0);
    const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1, middle = { x0: -10, x1: 10, z0: -10, z1: 10 };
    c.apart = w.courses.every((k, i) => !meet(k.box, middle) && w.courses.every((q, j) => i === j || !meet(k.box, q.box)));
    // the rising floor's speeds
    c.rise = JSON.stringify(DF.courseOf(w, "rise").climbs.map((q) => q.v)) === JSON.stringify(S.rise);
    return all(c, out);`),
  step("the tower", `
    const k = DF.courseOf(DF.genCourse(), "tower"), way = k.way, ys = way.map((q) => q.y), climb = Math.max(...ys) - Math.min(...ys);
    let over = 0; for (let i = 0; i < way.length; i++) for (let j = i + 1; j < way.length; j++) if (Math.hypot(way[i].x - way[j].x, way[i].z - way[j].z) < 1.5 && Math.abs(way[i].y - way[j].y) >= 3) over++;
    return { pass: climb >= 12 && over >= 2, climb, over };`),
  step("falling", `
    const c = {}, out = {}, runs = DF.runsAll().length;
    // dropped off the side of each course, and off the middle: back at its pad within 0.1 s of passing kill
    const drop = (id, x, z, k) => { const old = cur(); at(x, 1, z); p.hp = 1; let passed = -1, back = -1;
      run(6, (i) => { if (G.player !== old) { back = i; return false; } if (passed < 0 && old.y < k.kill) passed = i; }); cur();
      out[id] = [passed, back]; return passed >= 0 && back >= 0 && (back - passed) / 60 <= 0.1 + 1e-9 && atPad(k) && G.course.at === k.id; };
    for (const id of IDS) { const k = course(id); let spot = null;
      for (let i = 0; i <= 40 && !spot; i++) for (let j = 0; j <= 40 && !spot; j++) { const x = k.box.x0 + ((k.box.x1 - k.box.x0) * i) / 40, z = k.box.z0 + ((k.box.z1 - k.box.z0) * j) / 40; if (DF.supportAt(w, x, z, 50, 0.6).b === null && DF.courseAt(w, x, z) === k) spot = { x, z }; }
      c[id] = !!spot && drop(id, spot.x, spot.z, k); }
    course(null); c.middle = drop("middle", -15, -15, { id: null, kill: w.midKill, pad: { x: w.spawn.x, y: 0, z: w.spawn.z } });
    c.unrecorded = DF.runsAll().length === runs && G.zone === "course";
    // a death there starts the course over too
    const k = course("gaps"); at(k.way[2].x, 0, k.way[2].z); DF.respawn(); cur(); c.death = atPad(k) && G.course.at === "gaps";
    return all(c, out);`),
  step("a reset starts it over", `
    const c = {}, k = course("movers"), made = snap(DF.genCourse().blocks);
    run(3.3); cur(); c.moved = w.blockT > 3 && snap(w.blocks) !== made;
    DF.courseReset(); cur(); c.movers = w.blockT === 0 && snap(w.blocks) === made && atPad(k);
    const r = course("rise"); tap("jump"); run(2); c.rose = G.course.rise.on && G.course.rise.y > r.climbs[0].from + 0.9;
    DF.courseReset(); cur(); const q = G.course.rise; c.floor = q.y === r.climbs[0].from && !q.on && q.v === S.rise[0] && q.i === 0 && atPad(r);
    // the other courses have none, nor has any other world
    course("steps"); c.none = G.course.rise === null; DF.enterHub(); c.hall = G.course === null;
    return all(c);`),
  step("the rising floor", `
    const c = {}, out = {}, k = course("rise"), r = () => G.course.rise;
    // it waits for the first jump: a walk does not start it
    run(1); c.waits = !r().on && r().y === k.climbs[0].from;
    // the jump is made in the player's step, after the floor's: it starts at the next
    tap("jump"); step(); step(); c.starts = r().on; run(1); c.rate = near(r().y, k.climbs[0].from + 0.5 * (1 + 1 / 60), 0.002);
    // on the first step it comes up to the feet, and the player is back at the pad
    const s1 = k.way[1], old = cur(); at(s1.x, s1.y, s1.z); let met = null;
    run(12, () => { if (G.player !== old) return false; met = r().y; }); cur(); out.met = met;
    c.touched = G.player !== old && atPad(k) && met !== null && met >= s1.y - 0.5 / 60 - 1e-9 && met < s1.y + 1e-9 && !r().on && r().y === k.climbs[0].from;
    // each climb has its own speed: stood on its landing, then the first jump
    const lands = [0, 5, 10];
    S.rise.forEach((v, i) => { const q = k.way[lands[i]]; at(q.x, q.y, q.z); step(); const was = r(); const fresh = was.i === i && !was.on && was.y === k.climbs[i].from && was.v === v;
      tap("jump"); step(); step(); const y0 = r().y; run(1); out[i] = [was.i, +(r().y - y0).toFixed(4)]; c["climb " + i] = fresh && r().on && r().v === v && near(r().y - y0, v, 0.002); });
    // it stops 0.5 m under the landing after it
    course("rise"); tap("jump"); step(); step(); r().y = k.climbs[0].to - 0.1; run(1); c.stops = r().on && r().y === k.climbs[0].to && G.player === p;
    return all(c, out);`),
  step("any order", `
    // walked straight from the middle with no jump, every pad is reached
    const c = {}, out = {};
    for (const id of IDS) { course(null); const pad = DF.courseOf(w, id).pad; let air = false;
      const n = until(() => { const d = Math.hypot(pad.x - p.x, pad.z - p.z); if (d < 0.2) return true; cam.yaw = Math.atan2(pad.x - p.x, pad.z - p.z); down("fwd"); air = air || p.air; return false; }, 1200); still(); step();
      out[id] = +(n / 60).toFixed(2); c[id] = n < 1200 && !air && !p.air && p.y === 0 && G.course.at === id && G.player === p; }
    return all(c, out);`),
  step("pausing", `
    const c = {}, out = {}, k = course("movers");
    for (const name of ["ferry", "lift"]) { const b = w.blocks[k.way[name === "ferry" ? 2 : 6].b], [x, z] = mid(b); DF.courseReset(); cur(); at(x, b.y1, z); step(); run(0.5);
      const rel = () => [p.x - b.x0, p.y - b.y1, p.z - b.z0], t = w.blockT, me = [p.x, p.y, p.z], it = snap([b]), on = p.on === b;
      G.manual = false; DF.show("pause"); await new Promise((r) => setTimeout(r, 2000)); G.manual = true; DF.show("play");
      c[name + " paused"] = on && w.blockT === t && JSON.stringify([p.x, p.y, p.z]) === JSON.stringify(me) && snap([b]) === it;
      // riding on for 10 s the player keeps their place on it
      const r0 = rel(), who = p; let most = 0; run(10, () => { const r1 = rel(); most = Math.max(most, Math.hypot(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2])); });
      out[name] = +most.toFixed(4); c[name + " ride"] = G.player === who && p.on === b && most < 0.05; }
    return all(c, out);`),
  step("squeezed", `
    const c = {}, out = {}, k = course("movers"), lift = w.blocks[k.way[6].b], [lx, lz] = mid(lift), extra = (list) => { w.blocks.push(...DF.makeBlocks(list)); };
    // stood under the lift as it comes down: back at the pad, and never thrown aside first
    extra([[lx, -2, lz, 2.4, 1, 2.4]]); let old = cur(); at(lx, -2, lz); let aside = 0;
    run(6, () => { if (G.player !== old) return false; aside = Math.max(aside, Math.hypot(old.x - lx, old.z - lz)); }); cur();
    out.aside = +aside.toFixed(3); c.under = G.player !== old && atPad(k) && aside < 0.01;
    // rising in the air into it as it comes down at full speed: taken down with it, never into it nor aside
    course("movers"); old = cur(); run(3); at(lx, lift.y0 - J.body - 0.05, lz); p.air = true; p.vy = 2; let into = -9; aside = 0;
    run(0.25, () => { if (G.player !== old) return false; aside = Math.max(aside, Math.hypot(p.x - lx, p.z - lz)); into = Math.max(into, p.y + J.body - lift.y0); });
    out.inAir = [+aside.toFixed(3), +into.toFixed(4)]; c.air = G.player === old && aside < 0.01 && into <= 0.002 && p.air;
    // pinned by a platform going side to side against a wall it comes up to: back at the pad; with no wall it pushes them
    // along. They stand on a block put 1 m short of where its front goes, low enough for it to meet their body, and on past it
    const side = (wall) => { course("movers"); const f = w.blocks[k.way[10].b], ax = f.mv.ax, dir = Math.sign(f.mv.amp), [fx, fz] = mid(f), y = f.y0 - 1,
        P = (dir > 0 ? f.mv.hi : f.mv.lo) + dir * (Math.abs(f.mv.amp) - 1), pt = (v) => (ax === "x" ? [v, fz] : [fx, v]), size = (a, b) => (ax === "x" ? [a, b] : [b, a]),
        [px, pz] = pt(P), [gx, gz] = pt(P + dir * 0.5), [wx, wz] = pt(P + dir * 1), [gw, gd] = size(4, 3), [ww, wd] = size(1, 4);
      extra([[gx, y, gz, gw, 1, gd]]); if (wall) extra([[wx, y + 3, wz, ww, 4, wd]]);
      const me = cur(); at(px, y, pz); let gone = false, most = 0;
      run(3, () => { if (G.player !== me) { gone = true; return false; } most = Math.max(most, Math.abs(ax === "x" ? p.x - px : p.z - pz)); }); cur(); return { gone, most: +most.toFixed(3) }; };
    const pin = side(true); c.pinned = pin.gone && atPad(k) && pin.most < 0.06; const push = side(false); c.pushed = !push.gone && push.most > 0.5; out.pin = pin; out.push = push;
    // waiting for the lift at the edge of the block before it, as it comes down past them: some of the body under it, the middle not.
    // Never sent back, and moved out from under it by less than the body's width
    for (const inset of [0.05, 0.1, 0.25, 0.4]) { course("movers"); const b = w.blocks[k.way[4].b], lift = w.blocks[k.way[6].b],
        ax = lift.z0 >= b.z1 || lift.z1 <= b.z0 ? "z" : "x", dir = lift[ax + "0"] >= b[ax + "1"] ? 1 : -1, [bx, bz] = mid(b);
      run(10, () => !(lift.y0 > 3.5 && lift.dy > 0)); const e = dir > 0 ? b[ax + "1"] - inset : b[ax + "0"] + inset, me = cur();
      at(ax === "x" ? e : bx, b.y1, ax === "z" ? e : bz); let gone = false, most = 0, under = false;
      run(6, () => { if (G.player !== me) { gone = true; return false; } most = Math.max(most, Math.abs(p[ax] - e)); if (lift.y0 < p.y + J.body - 0.5) under = true; });
      out["edge " + inset] = { gone, most: +most.toFixed(3) }; c["edge " + inset] = !gone && under && most < p.r; }
    return all(c, out);`),
  step("a mover's push", `
    // a walking jump off a slab going 2 m/s the way of the jump is 2 * 0.7 m longer than off a still one
    const go = (mv) => { still(); world([[0, 2, 0, 16, 1, 4, mv]], { half: 40 }); at(-7, 2, 0, Math.PI / 2); DF.setClass("tanker"); p = G.player; down("fwd"); run(0.5); const x0 = p.x; tap("jump"); step(); until(() => !p.air, 120); still(); return p.x - x0; };
    const per = 3 * Math.PI, still_ = go(null), moving = go({ ax: "x", amp: 3, per, ph: -0.5 / per });
    return { pass: near(moving - still_, 2 * 0.7, 0.1), still: still_, moving, more: moving - still_ };`),
  step("every class through every course", `
    // keys alone and no class tool, as a player would: the camera turned to the next point of the way, the stick held, sprint where
    // the way says, and a jump at an edge, or short of a higher block: 1.5 m short of one against the block stood on, 0.75 m of
    // another. "wait" stands at the point before until the next comes within 2.5 m and a step. On rise, the margin of each climb: the least time, at the floor's speed, between it and the feet over it.
    const c = {}, out = {}, B0 = DF.genCourse().blocks, CLS = Object.keys(DF.CLASSES);
    const place = (q) => { const b = w.blocks[q.b], b0 = B0[q.b]; return { x: q.x + b.x0 - b0.x0, y: q.y + b.y1 - b0.y1, z: q.z + b.z0 - b0.z0 }; };
    const off = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), gap = (a, b) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1);
    for (const cls of CLS) for (const id of IDS) {
      still(); DF.setClass(cls); const k = course(id), way = k.way, me = p, margin = [Infinity, Infinity, Infinity]; let why = "", t = 0;
      const frame = () => { step(); t += 1 / 60; if (G.player !== me) return false; const r = G.course.rise;
        if (r && r.on) { const cl = k.climbs[r.i]; if (p.x >= cl.x0 && p.x <= cl.x1 && p.z >= cl.z0 && p.z <= cl.z1) margin[r.i] = Math.min(margin[r.i], (p.y - r.y) / r.v); } return true; };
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
      still(); c[cls + " " + id] = !why; out[cls + " " + id] = why || +t.toFixed(1);
      if (id === "rise") out[cls + " margins"] = margin.map((m) => +m.toFixed(2)); }
    return all(c, out);`),
  step("frame cost", `
    // the time of a step of the game and the camera along each course's way, stood at each point and walking on (reported, not judged)
    const out = {}; for (const id of IDS) { const k = course(id); let n = 0, t = 0, most = 0;
      for (let i = 0; i + 1 < k.way.length; i++) { const a = k.way[i], b = k.way[i + 1]; if (w.blocks[a.b].mv) DF.courseReset(); cur(); at(a.x, a.y, a.z, Math.atan2(b.x - a.x, b.z - a.z)); p.state = "free"; for (let j = 0; j < 20; j++) DF.camUpdate(1 / 60); down("fwd");
        for (let j = 0; j < 20; j++) { const t0 = performance.now(); DF.update(1 / 60); DF.camUpdate(1 / 60); const d = performance.now() - t0; t += d; n++; most = Math.max(most, d); } still(); if (G.player !== p) cur(); }
      out[id] = { mean: +(t / n).toFixed(3), most: +most.toFixed(2) }; }
    course(null); return { pass: true, ...out };`),
  ...[
    ["steps", 1, 0.35],
    ["gaps", 0, 0.3],
    ["sprint", 1, 0.3],
    ["ledges", 0, 0.45],
    ["tower", 0, 0.45],
    ["movers", 1, 0.35],
    ["rise", 0, 0.4],
  ].map(([id, i, pitch]) => look(id, i, pitch)),
  // the platforms on their way, and the rising floor come up over the first two steps, seen from the fourth looking back
  look("movers", 8, 0.35, "movers-moving", 10, "run(1.4);"),
  look("rise", 4, 0.45, "rise-floor", 1, "G.course.rise.on = true; G.course.rise.y = 2.4;"),
];
