// The test world: its courses built to the design's sizes and signed, the
// tower, starting a course over (a fall, the rising floor, a squeeze, a death),
// the fight's blocks of 1.3 and 2.5 m (its foes and trap are t64's), the
// moves' courses (wall runs, ropes, jump pads) and the eight before them as they
// were, the pads all reached from the middle, pausing on a moving platform and a
// jump off one, and every class through every course (docs/notes/height.md, "The
// test world").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t60.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t60-<course>.png: every top edge must stand out from its
// side and from the floor beyond it.
import { jstep } from "./lib/jump.mjs";
import { K } from "./lib/course.mjs";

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
    for (const key of ["steps", "drops", "gaps", "sprint", "walls", "hands", "fight"]) {
      const ms = w.courses.flatMap((k) => k.marks).filter((m) => m.kind === key),
        got = ms.map((m) => { const a = w.blocks[m.a], b = w.blocks[m.b]; return key === "steps" || key === "walls" || key === "fight" ? b.y1 - a.y1 : key === "drops" ? a.y1 - b.y1 : gap(a, b); });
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
    // the moves' courses: each size a gap between the faces of a and b, or b's top over a's ("up"), on a sign that names the move
    const MOVES = { wallrun: [[5.5, 5, 8.5, 6], "wall run"], rope: [[8.5, 20, 21], "rope"], pad: [[DF.JUMPPAD.h - 0.5, 5, 8.3], "pad"] };
    for (const [key, [want, word]] of Object.entries(MOVES)) {
      const ms = w.courses.flatMap((k) => k.marks).filter((m) => m.kind === key), got = ms.map((m) => { const a = w.blocks[m.a], b = w.blocks[m.b]; return m.of === "up" ? b.y1 - a.y1 : gap(a, b); });
      out[key] = got.map((v) => +v.toFixed(3));
      c[key] = got.length === want.length && got.every((v, i) => near(v, want[i]) && near(ms[i].size, want[i]));
      c[key + " signed"] = ms.every((m) => w.labels.some((l) => Math.hypot(l.x - m.x, l.y - m.y, l.z - m.z) <= 2 && l.text.includes(String(m.size)) && l.text.toLowerCase().includes(word))); }
    // what makes each move the way: the pads' blocks are out of every jump's reach (its top and the hands), and so is the rope a
    // pad throws up to; the ledge after a wall run is 2.5 m up; a slab across the last rope's line leaves a slot along the wall no
    // wider than a body and a half; and every runnable face is a block of its own, touching no other runnable block (a run ends
    // at its block's end), and the world has the six ropes and three pads
    const K9 = DF.courseOf(w, "walls"), K10 = DF.courseOf(w, "ropes"), K11 = DF.courseOf(w, "pads"), B = (k, i) => w.blocks[k.way[i].b], reach = J.h + J.reach;
    const pm = K11.marks, R11 = w.ropes[K11.way[5].via[1].rope];
    out.pads = pm.map((m) => +(w.blocks[m.b].y1 - w.blocks[m.a].y1).toFixed(2));
    c["pads out of reach"] = pm[0].size > reach && w.blocks[pm[1].b].y1 - w.blocks[pm[1].a].y1 === 3 && 3 > reach && R11.y - R11.len - DF.ROPE.hands > B(K11, 4).y1 + J.h;
    c.ledge = B(K9, 6).y1 - B(K9, 5).y1 === 2.5 && K9.way[6].how === "wallrun";
    const wall = w.blocks[K10.way[6].via[1].wall], R5 = w.ropes[K10.way[6].via[0].rope], slab = w.blocks.find((b) => b !== wall && !b.run && b.y1 === wall.y1 && DF.courseAt(w, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) === K10);
    out.slot = slab && +(wall.x0 - slab.x1).toFixed(2); c.slot = !!slab && slab.x0 < R5.x && slab.x1 > R5.x && wall.x0 - slab.x1 > 0.9 && wall.x0 - slab.x1 < 1.5;
    const runs = w.blocks.filter((b) => b.run);
    c["runs whole"] = runs.length === 5 && runs.every((b) => Object.values(b.run).filter((v) => v).length === 1 && runs.every((o) => o === b || !(o.x0 <= b.x1 && b.x0 <= o.x1 && o.z0 <= b.z1 && b.z0 <= o.z1 && o.y0 <= b.y1 && b.y0 <= o.y1)));
    c.ropes = w.ropes.length === 6 && w.blocks.filter((b) => b.pad).length === 3;
    // every point of every way stands on its block, as it is at the clock's 0, and what a move's point goes by is there
    const via = (v) => (v.wall !== undefined ? !!w.blocks[v.wall] && !!w.blocks[v.wall].run : v.rope !== undefined ? !!w.ropes[v.rope] : !!w.blocks[v.pad] && w.blocks[v.pad].pad);
    c.ways = w.courses.every((k) => k.way.length > 2 && k.way.every((q) => { const b = w.blocks[q.b]; return q.y === b.y1 && q.x >= b.x0 && q.x <= b.x1 && q.z >= b.z0 && q.z <= b.z1 && ["walk", "sprint", "jump", "sprintjump", "grab", "wait"].concat(q.via ? ["wallrun", "rope", "pad"] : []).includes(q.how) && (!q.via || (q.via.length > 0 && q.via.every(via))); }));
    // the moves' courses each start at a corner of the middle, at its level, and their floor there (the start and what touches
    // it at that level) meets the middle's sides along 3 m or more, each block of it 1 m or more from every block of the eight
    const side = (b) => (b.x0 === 10 || b.x1 === -10 ? Math.max(0, Math.min(b.z1, 10) - Math.max(b.z0, -10)) : 0) + (b.z0 === 10 || b.z1 === -10 ? Math.max(0, Math.min(b.x1, 10) - Math.max(b.x0, -10)) : 0);
    const floorOf = (s) => { const got = [s]; for (let i = 0; i < got.length; i++) for (const b of w.blocks.slice(78)) if (b.y1 === 0 && !b.mv && !got.includes(b) && gap(b, got[i]) <= 1e-9) got.push(b); return got; };
    out.ways = {};
    c.corners = [K9, K10, K11].every((k) => { const s = B(k, 0), fl = floorOf(s), way = fl.reduce((t, b) => t + side(b), 0), clear = Math.min(...fl.flatMap((b) => w.blocks.slice(1, 78).map((e) => gap(b, e))));
      out.ways[k.id] = [+way.toFixed(2), +clear.toFixed(2)]; return s.y1 === 0 && (s.x0 === 10 || s.x1 === -10) && way >= 3 && clear >= 1 - 1e-9; });
    // each pad in its course's box and on its start, level with the middle; no two boxes meet, nor the middle
    const inBox = (k, x, z) => x >= k.box.x0 && x <= k.box.x1 && z >= k.box.z0 && z <= k.box.z1;
    c.pads = w.courses.every((k) => inBox(k, k.pad.x, k.pad.z) && DF.courseAt(w, k.pad.x, k.pad.z) === k && DF.supportAt(w, k.pad.x, k.pad.z, 0).y === 0);
    const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1, middle = { x0: -10, x1: 10, z0: -10, z1: 10 };
    c.apart = w.courses.every((k, i) => !meet(k.box, middle) && w.courses.every((q, j) => i === j || !meet(k.box, q.box)));
    // the rising floor's speeds
    c.rise = JSON.stringify(DF.courseOf(w, "rise").climbs.map((q) => q.v)) === JSON.stringify(S.rise);
    return all(c, out);`),
  step("the wall runs' landings", `
    // every class driven through walls: each landing that ends a wall run (or a chain of them) is 2 m or more from the edge of
    // its block the flight came over
    const c = {}, out = {};
    for (const cls of Object.keys(DF.CLASSES)) {
      let was = null; const lands = [];
      const r = drive(cls, "walls", () => { const now = { air: p.air, chain: !!p.wallChain, vx: p.vx, vz: p.vz };
        if (was && was.air && was.chain && !p.air && p.on) { const b = p.on, m = Math.abs(was.vx) >= Math.abs(was.vz) ? (was.vx > 0 ? p.x - b.x0 : b.x1 - p.x) : was.vz > 0 ? p.z - b.z0 : b.z1 - p.z;
          lands.push({ b: w.blocks.indexOf(b), m: +m.toFixed(2) }); }
        was = now; });
      out[cls] = r.ok ? lands : r.why;
      c[cls] = r.ok && lands.length >= 2 && lands.every((l) => l.m >= 2); }
    return all(c, out);`),
  step("the eight as they were", `
    // the moves' courses are put after the eight: their blocks, courses and signs are as they were, and none of their blocks is
    // runnable or a pad
    const w0 = DF.genCourse(), fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
    const got = { blocks: fnv(snap(w0.blocks.slice(0, 78))), courses: fnv(JSON.stringify(w0.courses.slice(0, 8))), labels: fnv(JSON.stringify(w0.labels.slice(0, 39))) };
    const c = { blocks: got.blocks === "8263df67", courses: got.courses === "cbde5408", labels: got.labels === "a31621d1", plain: w0.blocks.slice(0, 78).every((b) => b.run === null && b.pad === false) };
    return all(c, got);`),
  step("the kit", `
    // the builder the Yard shares (courseKit) makes the test world as it was before it was taken out of genCourse: every field of
    // its blocks, ropes, courses and signs, but the sign of the doorway to the Yard, which came with it, and the lectern's block, the last of the
    // list, which is checked apart. The hashes are 6ebfe5e's
    const w0 = DF.genCourse(), fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
    const signs = w0.labels.filter((l) => !(w0.ways || []).some((q) => q.text === l.text)), got = {};
    for (const [k, v] of Object.entries({ blocks: w0.blocks.slice(0, -1), ropes: w0.ropes, courses: w0.courses, labels: signs })) got[k] = fnv(JSON.stringify(v));
    const c = { blocks: got.blocks === "5e5ef003", ropes: got.ropes === "6c5efcb8", courses: got.courses === "4d027649", labels: got.labels === "75fd884f", hazards: w0.hazards.length === 0, one: w0.labels.length - signs.length === (w0.ways || []).length };
    // the lectern's block, last: a plain stand 0.8 m square and 1 m high at (2, 9.3), on the middle platform, and no other block is after it
    const L = w0.blocks[w0.blocks.length - 1]; c.lectern = !!w0.lectern && w0.lectern.x === 2 && w0.lectern.z === 9.3 && L.x0 === 1.6 && L.x1 === 2.4 && Math.abs(L.z0 - 8.9) < 1e-9 && Math.abs(L.z1 - 9.7) < 1e-9 && L.y0 === 0 && L.y1 === 1 && !L.mv && !L.run && !L.pad && !L.door;
    return all(c, { got });`),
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
    // the driver of frontend/tests/lib/course.mjs, as a player would play: keys alone and no class tool
    const c = {}, out = {};
    for (const cls of Object.keys(DF.CLASSES)) for (const id of IDS) {
      const r = drive(cls, id); c[cls + " " + id] = r.ok; out[cls + " " + id] = r.why || +r.t.toFixed(1);
      if (id === "rise") out[cls + " margins"] = r.margin.map((m) => +m.toFixed(2)); }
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
    ["fight", 1, 0.3],
    ["walls", 0, 0.3],
    ["ropes", 0, 0.3],
    ["pads", 0, 0.35],
  ].map(([id, i, pitch]) => look(id, i, pitch)),
  // the platforms on their way, and the rising floor come up over the first two steps, seen from the fourth looking back
  look("movers", 8, 0.35, "movers-moving", 10, "run(1.4);"),
  look("rise", 4, 0.45, "rise-floor", 1, "G.course.rise.on = true; G.course.rise.y = 2.4;"),
];
