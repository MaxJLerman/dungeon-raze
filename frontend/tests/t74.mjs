// The Lava Tower (docs/notes/height.md, "The Lava Tower"): its shape (with the doorways to the test world on its foot and top), a lane with a base
// height, how far one falling stone sinks, the lava that waits at a landing and rises once
// it is left, the checkpoints (a landing's rim too), being sent back by the lava, a squeeze or a death and in
// every state, its enemies, a pause, the top, every class through the first section, and
// nothing of it in any other world.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t74.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t74-stones.png (the first section from its pad: the rows
// climb to the landing, nothing tells a stone that falls from one that holds, and the
// core stands clear of them) and t74-tower.png (from landing 2, back down the second
// section and over the corner to the first: they wind round the core).
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

// tower(n, opts, more) enters a tower of n sections, all built as the first is but with ids of their own (the real one with no
// n), and returns w.tower. C is its G.climb; more is laid over each section. put(q, dy) is the player at rest on the landing q, or dy
// over it; leave() walks them off the landing they are on and returns the steps that took. LV is a landing's rest for the lava.
const K = COURSE + `
  let C = G.climb;
  const HZ = [30, 60, 120], ALL = Object.keys(DF.CLASSES);
  const listOf = (n, more = {}) => Array.from({ length: n }, (_, i) => ({ ...DF.TOWER_SECTIONS[0], id: "s" + i, name: i + 1 + " Stones", ...more }));
  const tower = (n, opts, more) => { still(); const made = DF.genTower(n ? listOf(n, more) : undefined); DF.enterTower(opts, made); DF.show("play"); cur(); C = G.climb; return w.tower; };
  const put = (q, dy = 0) => { at(q.pad.x, q.y + dy, q.pad.z, q.pad.yaw); p.state = "free"; p.vx = p.vz = 0; if (dy) { p.air = true; p.state = "air"; } };
  const leave = (hz = 60) => { down("fwd"); let i = 0; while (!DF.towerOff(p) && i++ < 4 * hz) step(hz); still(); return i; };
  const LV = (i) => w.tower.lands[i].y - DF.LAVA.under;
  const atPadOf = (i) => { const q = w.tower.lands[i].pad; return near(p.x, q.x) && near(p.z, q.z) && p.y === q.y && !p.air && p.state === "free" && near(p.yaw, q.yaw); };
  const sum = () => C.secs.reduce((t, q) => t + q.t, 0);
  // the player come by as in play onto a ledge of landing 1, a wall run beside it and a rope over it
  const HOLD = {
    hang: () => { const q = w.tower.lands[1]; at(q.x0 - 0.5, q.y - 1.2, q.pad.z, Math.PI / 2); p.air = true; p.state = "air"; down("fwd"); until(() => p.state !== "air", 30); },
    wall: () => { const q = w.tower.lands[1]; w.blocks.push(...DF.makeBlocks([[q.x1 + 6, q.y + 4, q.pad.z, 2, 8, 20, null, { run: "x0" }]])); at(q.x1 + 4, q.y + 2, q.pad.z - 4, Math.PI / 4); p.air = true; p.state = "air"; p.vx = p.vz = 4; p.topV = 6; down("fwd"); until(() => p.state !== "air", 30); },
    rope: () => { const q = w.tower.lands[1]; w.ropes.push({ x: q.pad.x, y: q.y + 8, z: q.pad.z + 5, len: 6 }); at(q.pad.x, q.y + 2, q.pad.z + 3, 0); p.air = true; p.state = "air"; p.vz = 6; p.topV = 6; down("fwd"); until(() => p.state !== "air", 60); },
  };
  const fresh = () => p.hp === p.maxHp && p.heals === 3 && p.hang === null && p.wall === null && p.rope === null && p.hold === null && p.root === 0;
  const waits = (i) => C.lava.y === LV(i) && C.lava.on === false;
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
const look = (name, body, pitch) => ({
  ...step("look at " + name, `${body} cam.pitch = ${pitch}; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: true };`, "t74-" + name),
  wait: 1500,
});

export default [
  step("the shape", `
    const c = {}, out = {}, T = DF.TOWER, keys = (o) => Object.keys(o).sort().join();
    for (const n of [undefined, 1, 4, 6, 18]) { w = n ? DF.genTower(listOf(n)) : DF.genTower(); const { lay, lands, secs } = w.tower, N = n || DF.TOWER_SECTIONS.length, k = (s) => s + " " + (n || "real");
      c[k("keys")] = keys(w) === keys({ ...DF.genCourse(), tower: 1 }) && keys(w.tower) === "lands,lay,secs" && w.courses.length === 0 && w.ways.length === 2 && w.ways.every((q) => q.to === "course");
      c[k("count")] = lay === T.lay && secs.length === N && lands.length === N + 1;
      c[k("landings")] = lands.every((q, i) => { const b = DF.supportAt(w, q.pad.x, q.pad.z, q.y).b; return near(q.x1 - q.x0, 6, 1e-9) && near(q.z1 - q.z0, 6, 1e-9) && q.y === 9 * i && q.pad.y === q.y && near(q.pad.x, (q.x0 + q.x1) / 2) && near(q.pad.z, (q.z0 + q.z1) / 2) && b && b.y1 === q.y && b.x0 === q.x0 && b.z1 === q.z1 && b.sec === undefined; });
      // the next one is 66 m on, along the way the pad looks
      c[k("wound")] = lands.slice(1).every((q, i) => { const a = lands[i].pad; return near(q.pad.x - a.x, 66 * Math.sin(a.yaw), 1e-6) && near(q.pad.z - a.z, 66 * Math.cos(a.yaw), 1e-6); });
      const core = w.blocks.filter((b) => b.x1 - b.x0 > 20);
      c[k("core")] = core.length === 1 && core[0].x0 === -25 && core[0].x1 === 25 && core[0].z0 === -25 && core[0].z1 === 25 && core[0].y0 === T.floor && core[0].y1 > lands[N].y + J.h + J.reach && core[0].sec === undefined;
      const none = w.blocks.filter((b) => b.sec === undefined);
      c[k("owned")] = none.length === 1 + lands.length && w.blocks.every((b) => b.sec === undefined || (Number.isInteger(b.sec) && b.sec >= 0 && b.sec < N)) && w.hazards.every((h) => h.sec >= 0 && h.sec < N);
      c[k("inside")] = w.blocks.every((b) => Math.max(-b.x0, b.x1, -b.z0, b.z1) < T.half) && w.ceilAt(0, 0) > lands[N].y + 10;
      c[k("ways")] = secs.every((s, i) => { const a = s.way[0], z = s.way[s.way.length - 1], on = (q, l) => q.y === l.y && DF.blockFar(l, q.x, q.z) === 0; return s.id && s.name && s.v > 0 && Array.isArray(s.marks) && Array.isArray(s.foes) && on(a, lands[i]) && on(z, lands[i + 1]) && s.way.every((q) => { const b = w.blocks[q.b]; return near(q.y, b.y1, 1e-9) && DF.blockFar(b, q.x, q.z) === 0; }) && s.way.slice(1, -1).every((q) => w.blocks[q.b].sec === i); });
      c[k("signs")] = secs.every((s, i) => w.labels.some((l) => l.text === s.name && l.y > lands[i].y + 2 && l.y < lands[i].y + 5 && Math.hypot(l.x - lands[i].pad.x, l.z - lands[i].pad.z) < 6));
      c[k("spawn")] = w.spawn.x === lands[0].pad.x && w.spawn.z === lands[0].pad.z && w.spawnY === 0 && w.spawnYaw === lands[0].pad.yaw; }
    c.same = JSON.stringify(DF.genTower()) === JSON.stringify(DF.genTower());
    // the first section: rows of 1.5 to 2.5 m gaps, each up to 0.9 m over the last, one of them a whole block near the middle,
    // and every stone that falls ends 1 m or more under where the lava waits
    w = DF.genTower(); const s = w.blocks.filter((b) => b.sec === 0), rows = [...new Set(s.map((b) => b.y1))].sort((a, b) => a - b), z0 = w.tower.lands[0].x1;
    out.rows = rows.map((y) => s.filter((b) => b.y1 === y).map((b) => (b.x1 - b.x0 > 3 ? "=" : b.mv ? "x" : "O")).join("")); const ups = [0, ...rows, 9].map((y, i, a) => (i ? y - a[i - 1] : 0)).slice(1); out.ups = ups.map((v) => +v.toFixed(2));
    c.climbs = ups.every((v) => v > 0 && v <= 0.9 + 1e-9);
    const far = [z0, ...rows.flatMap((y) => { const b = s.find((q) => q.y1 === y); return [b.x0, b.x1]; }), w.tower.lands[1].x0], gaps = far.filter((_, i) => i % 2 === 0).map((v, i) => far[2 * i + 1] - v); out.gaps = gaps.map((v) => +v.toFixed(2));
    c.gaps = gaps.every((v) => v >= 1.5 - 1e-9 && v <= 2.5 + 1e-9);
    const rest = s.filter((b) => b.x1 - b.x0 > 3); c.rest = rest.length === 1 && !rest[0].mv && Math.abs((rest[0].x0 + rest[0].x1) / 2) < 8;
    c.holds = out.rows.every((r) => r === "=" || (r.length === 3 && r.includes("O"))) && out.rows.filter((r) => r.includes("x")).length >= 8;
    const under = s.filter((b) => b.mv).map((b) => b.y1 - b.mv.depth); out.under = [Math.min(...under), Math.max(...under)]; c.sink = under.length > 10 && under.every((y) => y <= -DF.LAVA.under - 1 + 1e-9 && y > DF.TOWER.floor + 1);
    return all(c, out);`),
  step("a lane with a height", `
    // the same pieces in a lane at 0 and at 9 m: all the second is is 9 m higher
    const made = (oy) => { const kit = DF.courseKit(); let at_; const L = oy === null ? DF.courseLane(2, 3, 0, 1) : DF.courseLane(2, 3, 0, 1, oy);
      const base = kit.add([2, oy || 0, 0, 6, 1, 6]), s = kit.section("x", "X", L, (c) => {
        const a = c.add(1, 3, -1, 1, 1), b = c.add(5, 7, -1, 1, 2, 0.5, { ax: "y", amp: 1, per: 6, ph: 0.25 }); c.go(-1, 0, base, "walk"); c.go(2, 0, a, "jump"); c.go(6, 0, b, "jump"); c.rope(9, 0, 8, 6); c.sign(2, 0, 3, "S"); c.mark("gap", 2, a, b, 4, "G");
        c.hazard({ kind: "blade", u: 4, v: 0, y: 0, r: 0.5, wide: 1, axle: "v" }); c.hazard({ kind: "gun", shot: "arrow", u: 4, v: 2, y: 1, yaw: 0, every: 2, ph: 1 }); c.hazard({ kind: "gun", shot: "ball", u: 4, v: 2, y: 1, lv: 0.5, yaw: 0, every: 2, ph: 1 }); c.hazard({ kind: "wind", u0: 1, u1: 4, v0: -2, v1: 2, y0: -1, y1: 5, du: 1, dv: 0 }); });
      const w = DF.courseWorld(kit, { half: 40, floor: -12, ceil: 60, kill: -12 }, { spawn: { x: 0, z: 0 }, ways: [] });
      return { n: kit.list.length, flat: [w.blocks.map((b) => [b.x0, b.x1, b.z0, b.z1]), w.hazards.map((h) => [h.x, h.z, h.x0, h.z1]), s.way.map((q) => [q.x, q.z, q.b, q.how])],
        high: [...w.blocks.flatMap((b) => [b.y0, b.y1]), ...w.hazards.flatMap((h) => (h.kind === "wind" ? [h.y0, h.y1] : h.kind === "gun" ? [h.y, h.lv] : [h.y])), ...w.ropes.map((r) => r.y), ...w.labels.map((l) => l.y), ...s.way.map((q) => q.y), ...s.marks.map((m) => m.y)] }; };
    const none = made(null), low = made(0), up9 = made(9), c = {};
    c.none = JSON.stringify(none) === JSON.stringify(low); c.flat = JSON.stringify(low.flat) === JSON.stringify(up9.flat); c.high = low.high.length === up9.high.length && low.high.every((y, i) => near(up9.high[i], y + 9, 1e-9));
    // a section puts down no start block: the one block before it and its own two
    c.bare = low.n === 3;
    return all(c, { low: low.high, up9: up9.high });`),
  step("a stone's depth", `
    const c = {}, out = {}, F = DF.FALLER, g = (8 * J.h) / J.air ** 2;
    const was = (t) => { const s = t - F.shake, back = s - F.gone; if (s <= 0 || back >= F.up - 1e-9) return 0; if (back > 0) return (F.depth * back) / F.up - F.depth; return Math.max(-F.depth, (-g * s * s) / 2); };
    const ts = Array.from({ length: 20 }, (_, i) => i * 0.28 + 0.05); c.times = ts.some((t) => t > F.shake + F.gone && t < F.shake + F.gone + F.up);
    c.asBefore = ts.every((t) => near(DF.fallAt(t).dy, was(t), 1e-12) && DF.mvAt({ kind: "fall" }, t).dy === DF.fallAt(t).dy);
    const D = 18, end = F.shake + F.gone + 2.16; c.deep = DF.fallAt(F.shake + F.gone - 0.01, D).dy === -D; c.back = DF.fallAt(end + 1e-6, D).turn === 1 && DF.fallAt(end + 1e-6, D).dy === 0 && DF.fallAt(end - 0.02, D).turn === 0 && DF.fallAt(end - 0.02, D).dy < 0;
    let fast = 0; for (let t = F.shake + F.gone; t < end; t += 0.01) { const a = DF.fallAt(t, D), b = DF.fallAt(t + 0.01, D); fast = Math.max(fast, (b.dy - a.dy) / 0.01, a.vy); } out.fast = fast; c.speed = fast <= 8.34 && fast > 8.3;
    // and one stood on in a world: down to its own depth with its rider, the one beside it to the usual one
    world([[0, 0, 0, 2, 1, 2, { kind: "fall", depth: 18 }], [6, 0, 0, 2, 1, 2, { kind: "fall" }]], { floor: -30 });
    for (const [x, d] of [[0, 18], [6, F.depth]]) { at(x, 0, 0); p.state = "free"; step(); const b = p.on; run(3); out[d] = [b && b.y1, p.y]; c["rides " + d] = !!b && near(b.y1, -d, 1e-9) && p.on === b && p.y === b.y1; run(F.shake + F.gone + (F.up * d) / F.depth - 2.9); c["up again " + d] = b.y1 === 0 && p.y === 0 && p.on === b && w.blockT - b.began < 0.2; at(20, -30, 20); run(8); c["waits " + d] = b.y1 === 0 && b.began === null; }
    return all(c, out);`),
  step("the lava waits", `
    const c = {}, out = {};
    tower(); const v = w.tower.secs[0].v;
    run(5); tap("jump"); let hop = false; run(5, () => { hop = hop || p.air; }); c.hop = hop; c.waits = C.lava.y === -8 && C.lava.on === false && C.live === false && C.t === 0 && C.at === 0; c.asMade = C.done === false && C.practice === false && C.split === null && C.cls.join() === p.clsId && C.secs.length === w.tower.secs.length && C.secs.every((s, i) => s.id === w.tower.secs[i].id && s.t === 0 && s.backs === 0);
    for (const hz of HZ) for (const how of ["foot", "jump"]) { const k = how + " " + hz; tower();
      // off the edge on foot, or with a jump short of it: both start within a step, and not before
      if (how === "jump") { down("fwd"); while (p.x < w.tower.lands[0].x1 - 0.8) step(hz); tap("jump"); step(hz); c["air " + k] = p.air && !DF.towerOff(p) && !C.lava.on; }
      const n = leave(hz); c["not yet " + k] = n > 0 && C.live === false && C.t === 0; step(hz); c["on " + k] = C.lava.on === true && C.live === true && C.t <= 1 / hz + 1e-9; if (how === "jump") c["in the air " + k] = p.air;
      // back on the landing it goes on
      put(w.tower.lands[0]); run(10, null, hz); out[k] = [C.lava.y, C.t]; c["rises " + k] = near(C.lava.y, -8 + 10 * v, 0.02) && C.lava.on && !DF.towerOff(p); c["timed " + k] = near(C.t, 10, 1 / hz + 1e-6) && C.t === sum(); }
    return all(c, out);`),
  step("a checkpoint", `
    const c = {}, out = {};
    for (const hz of HZ) { const k = " " + hz; let T = tower(4); leave(hz); step(hz); put(T.lands[0]); run(3, null, hz); const y0 = C.lava.y;
      put(T.lands[1]); step(hz); c["taken" + k] = C.at === 1 && C.lava.on === false && C.live === true && C.secs[0].t === C.t && C.t > 2.9; const me = p, t1 = C.t;
      // it eases there, never past it, and rests
      let last = y0, even = true; run(1.4, () => { even = even && C.lava.y >= last - 1e-9 && C.lava.y <= LV(1) + 1e-9; last = C.lava.y; }, hz); c["eases" + k] = even && C.lava.y > y0 + 4; run(0.1 + 2 / hz, null, hz); c["there" + k] = C.lava.y === LV(1); run(3, null, hz); out[hz] = [t1, C.t]; c["rests" + k] = waits(1) && p === me;
      c["goes on" + k] = near(C.t, t1 + 4.5, 3 / hz) && near(C.secs[0].t, t1, 1e-9) && C.t === sum();
      // the next one is in the air over it no checkpoint, nor the one after it stood on, nor one behind
      put(T.lands[2], 1); step(hz); c["in the air" + k] = C.at === 1; put(T.lands[3]); run(0.2, null, hz); c["not the next" + k] = C.at === 1 && C.secs[1].t > 0; put(T.lands[0]); step(hz); cur();
      // (the one behind is under the lava, as it waits 1 m over it)
      c["behind" + k] = C.at === 1 && C.secs[1].backs === 1 && atPadOf(1); }
    // one left while the lava still eases: it gets there, and then it rises
    const T = tower(3, { at: 1 }); leave(); step(); put(T.lands[2]); step(); run(0.5); put(T.lands[1]); step(); put(T.lands[2]); c.early = C.lava.on && C.lava.y < LV(2); run(2); out.early = [C.lava.y, LV(2)]; c.then = C.lava.y > LV(2) && C.lava.y < LV(2) + 2 * T.secs[0].v;
    // under the landing is not on it
    tower(3); leave(); step(); const q = w.tower.lands[1]; at(q.pad.x, q.y - 4, q.pad.z); p.air = false; DF.towerUpdate(1 / 60); c.under = C.at === 0;
    return all(c, out);`),
  step("a landing's rim", `
    // feet stand up to JUMP.foot outside an edge. Who comes down there with Jump pressed again leaves at the next step, their middle never over the landing: it is taken all the same, from each side and off a corner, where they are farthest out
    const c = {}, out = {};
    for (const hz of HZ) for (const [ex, ez] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]) { const k = " " + [hz, ex, ez].join("/"); tower(3); leave(hz); step(hz); const q = w.tower.lands[1], r = DF.TOWER.land / 2 + J.foot - 0.05, me = p; at(q.pad.x + ex * r, q.y + 0.4, q.pad.z + ez * r, q.pad.yaw); p.air = true; p.state = "air"; p.vx = p.vz = p.vy = 0;
      let stood = 0, inside = false, hop = false; run(0.5, () => { if (!p.air) stood++; if (DF.blockFar(q, p.x, p.z) === 0) inside = true; if (stood && p.air && p.vy > 0) hop = true; if (!hop) tap("jump"); }, hz); still();
      c["hops on" + k] = stood === 1 && hop && !inside && G.player === me; c["taken" + k] = C.at === 1; }
    // hanging from its edge, or in the air over its rim or beside it under its top, is not standing on it
    tower(3); leave(); step(); HOLD.hang(); still(); c.hangs = p.state === "hang"; run(1); c["hang is none"] = p.state === "hang" && C.at === 0;
    for (const [k, dy] of [["over", 1.5], ["under", -2.2]]) { tower(3); leave(); step(); const q = w.tower.lands[1], x = q.x0 - (dy < 0 ? p.r + 0.05 : 0.1), me = p; at(x, q.y + dy, q.z0 - 1, 0); p.air = true; p.state = "air"; p.vx = 0; p.vy = 6; p.vz = 8; let near_ = false; run(0.4, () => { if (DF.blockFar(q, p.x, p.z) < p.r + 0.1) near_ = true; }); c[k + " went by"] = near_ && p.air && G.player === me; c[k + " is none"] = C.at === 0; }
    return all(c, out);`),
  step("a rim is a rest", `
    // a landing taken by its rim, or gone back to, is a place to rest as its middle is: the lava waits under who walks in from there and stands, or stays. Both ends of the reach are asked, from each side and a corner
    const c = {}, out = {};
    for (const hz of HZ) for (const [ex, ez] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) for (const far of [0.1, J.foot - 0.02]) { const k = " " + [hz, ex, ez, far].join("/"); tower(3); leave(hz); step(hz); const q = w.tower.lands[1], r = DF.TOWER.land / 2 + far, me = p; at(q.pad.x + ex * r, q.y + 0.4, q.pad.z + ez * r, q.pad.yaw); p.air = true; p.state = "air"; p.vx = p.vz = p.vy = 0;
      run(0.6, null, hz); c["taken" + k] = C.at === 1 && !p.air && p.y === q.y; c["waits" + k] = C.lava.on === false;
      cam.yaw = Math.atan2(q.pad.x - p.x, q.pad.z - p.z); down("fwd"); until(() => Math.hypot(q.pad.x - p.x, q.pad.z - p.z) < 0.4, 3 * hz); still(); run(hz === 60 && far === 0.1 ? 60 : 3, null, hz);
      out[k] = [C.lava.y, C.secs[1].backs]; c["rests" + k] = G.player === me && waits(1) && C.secs[1].backs === 0 && DF.blockFar(q, p.x, p.z) === 0; }
    // and each way off it starts the lava within a step, from the rim too: on foot, with a jump, with a dodge, and down its side from its edge by the hands
    for (const hz of HZ) for (const [ex, ez] of [[-1, 0], [0, 1]]) for (const how of ["foot", "jump", "dodge"]) { const k = how + " " + [hz, ex, ez].join("/"); tower(3, { at: 1 }); const q = w.tower.lands[1], r = DF.TOWER.land / 2 + 0.1; at(q.pad.x + ex * r, q.y, q.pad.z + ez * r, Math.atan2(ex, ez)); p.state = "free"; run(0.5, null, hz); c["stands " + k] = !p.air && !C.lava.on && !C.live;
      down("fwd"); if (how !== "foot") tap(how); const over = () => Math.max((p.x - q.pad.x) * ex, (p.z - q.pad.z) * ez) - DF.TOWER.land / 2; let n = 0; while (over() <= J.foot && n++ < hz) { c["early " + k] = !C.lava.on; step(hz); } step(hz); c["off " + k] = n < hz && C.lava.on && C.live; if (how === "jump") c["air " + k] = p.air; }
    // what stands against the landing and over it is none of it, though its edge is as near: a corner wall's top
    for (const hz of HZ) { tower(3, { at: 1 }); const q = w.tower.lands[1]; w.blocks.push(...DF.makeBlocks([[q.x1 + 0.2, q.y + 3, q.pad.z, 0.4, 3, 4]])); at(q.x1 + 0.1, q.y + 3, q.pad.z); p.state = "free"; run(0.1, null, hz); c["a wall's top starts it " + hz] = p.y === q.y + 3 && C.lava.on && C.live; }
    tower(3, { at: 1 }); HOLD.hang(); still(); step(); c["hang starts it"] = p.state === "hang" && C.lava.on && C.live;
    tower(3, { at: 1 }); { const q = w.tower.lands[1]; at(q.x0 - p.r - 0.02, q.y - 0.1, q.pad.z); p.air = true; p.state = "air"; p.vx = p.vy = p.vz = 0; step(); step(); c["a drop starts it"] = C.lava.on && C.live; }
    return all(c, out);`),
  step("sent back", `
    const c = {}, out = {};
    // on landing 1 of three with the section begun, hurt, its heals gone, a shot and an arc about, and a stone and the clock on their way: each end
    const go = () => { const T = tower(3, { at: 1 }); leave(); step(); put(T.lands[1]); run(1); const b = w.blocks.find((q) => q.sec === 1 && q.mv); b.began = w.blockT; run(1); p.hp = 5; p.heals = 0; p.kx = 9; p.focus = 0; G.projs.push({ x: 0, y: 90, z: 0, vx: 0, vz: 0, lv: 0, life: 9, own: "e", dmg: 1, src: null, kind: "bolt", c: [1, 1, 1] }); C.lava.y = 2; return b; };
    const back = (k, b, me, t, t1 = t) => { cur(); out[k] = { at: [p.x, p.y, p.z], lava: { ...C.lava }, t: C.t, backs: C.secs.map((s) => s.backs) };
      c[k + " pad"] = G.climb === C && p !== me && atPadOf(1) && fresh(); c[k + " count"] = C.secs.map((s) => s.backs).join() === "0,1,0"; c[k + " blocks"] = w.blockT < 0.05 && b.began === null && b.y1 === b.mv.top; c[k + " shots"] = G.projs.length === 0; c[k + " lava"] = waits(1); c[k + " timer"] = C.live === true && C.t >= t && C.t <= t1 + 0.05 && C.at === 1 && C.t > 1.9;
      // the timer runs on at the landing, the lava waits, and nothing more is counted
      const t2 = C.t; run(1); c[k + " after"] = near(C.t, t2 + 1, 0.02) && waits(1) && C.secs[1].backs === 1 && G.player === p; };
    let b = go(), me = p, t = C.t; c["sunk before"] = b.y1 < b.mv.top - 2; C.lava.y = p.y - 0.01; DF.towerUpdate(0); c["just under"] = G.player === me; C.lava.y = p.y; step(); back("lava", b, me, t);
    b = go(); me = p; t = C.t; const q = w.tower.lands[1];
    // a press that comes down on them, as they stand on the landing, at its highest at the clock's 0
    w.blocks.push(...DF.makeBlocks([[p.x, q.y + 3.5, p.z, 3, 1, 3, { ax: "y", amp: 2.5, per: 2, ph: 0.25 }]])); let n = 0; while (G.player === me && n++ < 180) step(); w.blocks.pop(); back("squeeze", b, me, t, t + n / 60);
    b = go(); me = p; t = C.t; p.hp = 1; DF.hurtPlayer(50, null, { dmg: 50, px: p.x + 1, pz: p.z }); c["dies"] = p.state === "dead"; const y = C.lava.y; run(1); c["dead goes on"] = G.player === me && near(C.t, t + 1, 0.02) && C.lava.y > y;
    // dead, the lava does not take them: the count is the respawn's alone
    C.lava.y = p.y + 1; run(0.5); c["dead not caught"] = G.player === me && C.secs[1].backs === 0; DF.respawn(); c["plays"] = G.state === "play"; back("death", b, me, t, C.t);
    return all(c, out);`),
  step("caught in every state", `
    const c = {}, out = {};
    // into each state as it is come by, out over the lava off the landing 1 of three, then the lava at the feet
    const SET = {
      free: () => {}, air: () => { at(p.x, p.y + 3, p.z); p.air = true; p.state = "air"; }, dodge: () => { down("fwd"); tap("dodge"); step(); }, guard: () => { down("guard"); run(0.2); }, hit: () => DF.hurtPlayer(5, null, { dmg: 5, px: p.x + 1, pz: p.z, kb: 6 }),
      ...HOLD,
    };
    for (const [k, set] of Object.entries(SET)) { tower(3, { at: 1 }); leave(); step(); put(w.tower.lands[1]); const me = p; set(); const was = p.state; out[k] = was; c[k + " is"] = was === k; still(); C.lava.y = p.y + 0.02; step(); cur();
      c[k] = p !== me && atPadOf(1) && fresh() && C.secs[1].backs === 1 && waits(1); run(0.5); c[k + " once"] = C.secs[1].backs === 1 && G.player === p && atPadOf(1); }
    // as a checkpoint is taken: the lava is asked first, so one at its height sends them back and one under it does not
    const T = tower(3); leave(); step(); put(T.lands[1]); C.lava.y = p.y; step(); cur(); c.both = C.at === 0 && C.secs[0].backs === 1 && atPadOf(0) && waits(0); run(2); c["both once"] = C.at === 0 && C.secs[0].backs === 1;
    leave(); step(); put(T.lands[1]); C.lava.y = p.y - 0.1; step(); run(2); c.under = C.at === 1 && C.secs[0].backs === 1 && C.secs[1].backs === 0 && waits(1);
    return all(c, out);`),
  step("its enemies", `
    // a section with three foes, two at its landing's height and one 3 m up, at the far end: those of the section begun at the last landing taken alone
    const c = {}, out = {}, stones = DF.TOWER_SECTIONS[0].build, foe = (L, u, v, y) => { const [x, z] = L.at(u, v); return { type: "dummy", x, z, yaw: 0, node: -1, lv: L.oy + y }; };
    const more = { build: (c, from, to) => { stones(c, from, to); return { foes: [foe(c.L, 24.5, 4, 4), foe(c.L, 28.5, 4, 4), foe(c.L, 26, -4, 7)] }; } };
    const T = tower(3, {}, more), spots = () => G.enemies.map((e) => [e.x, e.z, e.lv]).join("|"), of = (i) => T.secs[i].foes.map((s) => [s.x, s.z, s.lv]).join("|");
    c.foot = G.enemies.length === 3 && spots() === of(0) && G.enemies.every((e) => e.slot === undefined); leave(); step(); p.lock = G.enemies[0]; put(T.lands[1]); step(); c.next = spots() === of(1) && spots() !== of(0) && p.lock === null;
    // the lava at the level of two of them: they are gone, and a lock on one is let go, but not one on the third
    const [a, b, high] = G.enemies; run(1.6); leave(); step(); put(T.lands[1], 5); C.lava.y = a.lv - 0.2; p.lock = a; step(); c.notYet = G.enemies.length === 3 && p.lock === a; p.y = a.lv + 5; C.lava.y = a.lv; p.lock = high; DF.towerUpdate(0); c.gone = G.enemies.length === 1 && G.enemies[0] === high && p.lock === high;
    p.lock = high; C.lava.y = high.lv; p.y = high.lv + 2; DF.towerUpdate(0); c.all = G.enemies.length === 0 && p.lock === null;
    // sent back, they are made anew
    C.lava.y = p.y; DF.towerUpdate(0); cur(); c.anew = spots() === of(1) && !G.enemies.includes(high) && atPadOf(1); out.foes = spots();
    leave(); step(); put(T.lands[2]); step(); leave(); step(); put(T.lands[3]); step(); c.top = C.done && G.enemies.length === 0;
    return all(c, out);`),
  step("pause", `
    const c = {}; tower(); leave(); run(0.3); const now = () => JSON.stringify([C, w.blockT, p.x, p.y, p.z, p.vy]), was = now(); c.air = p.air && C.live;
    G.manual = false; DF.show("pause"); for (let i = 0; i < 60; i++) await new Promise((r) => requestAnimationFrame(r)); const is = now(); G.manual = true; c.state = G.state === "pause"; DF.show("play"); c.still = was === is && G.climb === C; step(); c.goesOn = now() !== was;
    return all(c);`),
  step("the top", `
    const c = {}, out = {};
    for (const n of [1, 3]) { const T = tower(n, { at: n - 1 }), top = T.lands[n], k = " " + n; leave(); run(0.2); put(top); step(); const t = C.t, was = JSON.stringify(C.secs); c["done" + k] = C.done === true && C.live === false && C.at === n && C.lava.on === false && t > 0.1; run(3); c["stopped" + k] = C.t === t && waits(n);
      // off it nothing starts, and a fall ends back on it, uncounted
      const me = p; leave(); run(0.5); c["falls" + k] = p.air && C.live === false && C.lava.on === false; let i = 0; while (G.player === me && i++ < 300) step(); cur(); out[n] = i; c["back" + k] = p !== me && atPadOf(n) && waits(n); run(1); c["uncounted" + k] = JSON.stringify(C.secs) === was && C.t === t && C.done && C.secs.every((s) => s.backs === 0);
      DF.respawn(); cur(); c["a death" + k] = atPadOf(n) && JSON.stringify(C.secs) === was && G.climb === C; }
    return all(c, out);`),
  step("how it is begun", `
    const c = {}; tower(); c.foot = C.at === 0 && C.practice === false && atPadOf(0) && G.zone === "course" && G.course === null; tower(null, { practice: true }); c.practice = C.practice === true && C.at === 0;
    tower(3, { at: 2 }); c.at = C.practice === true && C.at === 2 && atPadOf(2) && waits(2) && C.live === false && C.t === 0;
    // one carried on: its time and counts as they were, the lava waiting and the timer stopped until the landing is left
    leave(); step(); put(w.tower.lands[2]); run(2); C.lava.y = p.y; step(); const kept = JSON.parse(JSON.stringify(C)), g = { ...kept, practice: false }; DF.enterHub(); tower(3, { climb: g }); cur();
    c.kept = C.at === 2 && C.t === kept.t && C.t > 2 && JSON.stringify(C.secs) === JSON.stringify(kept.secs) && C.secs[2].backs === 1 && C.practice === false && C.live === false && waits(2) && atPadOf(2); run(1); c.held = C.t === kept.t; leave(); step(); step(); c.on = C.live && C.t > kept.t && g.t === kept.t;
    // a change of class keeps the climb, here off the landing's rim but still on its edge (in the air: the next step)
    const was = C.secs[2].backs; DF.setClass("ranger"); step(); c.cls = G.climb === C && C.secs[2].backs === was && p.clsId === "ranger"; C.lava.y = p.y + 1; step(); cur(); c.after = p.clsId === "ranger" && atPadOf(2); DF.setClass("tanker");
    return all(c);`),
  step("another class in the air", `
    const c = {}, out = {};
    // changed as it is off the ground: the flight goes on from where it was, what held them is let go of, and nothing is counted, then or a step later
    const swap = (k, cls) => { still(); const me = p, y = p.y, v = p.vy, was = p.state, held = !!(p.hang || p.wall || p.rope), backs = C && C.secs.map((s) => s.backs).join(), t = C && C.t; c[k + " in the air"] = p.air === true; DF.setClass(cls); cur(); out[k + " is"] = { was, y: [y, p.y], state: p.state };
      c[k] = p === me && p.clsId === cls && p.y === y && p.air === true && p.state === "air" && p.on === null && !p.hang && !p.wall && !p.rope && (held || p.vy === v) && (!C || (C.secs.map((s) => s.backs).join() === backs && C.t === t));
      step(); c[k + " falls on"] = G.player === me && p.air && Math.abs(p.y - y) < 0.3 && (!C || C.secs.map((s) => s.backs).join() === backs); DF.setClass("tanker"); cur(); };
    for (const cls of ["ranger", "tanker"]) { tower(3, { at: 1 }); leave(); until(() => p.air, 60); run(0.1); c["off it " + cls] = DF.towerOff(p) && DF.supportAt(w, p.x, p.z, p.y).b === null; swap("over the lava " + cls, cls);
      // the flight is the one it would have been
      tower(3, { at: 1 }); down("fwd"); until(() => DF.towerOff(p) && p.air, 240); still(); run(0.3); const twin = [p.x, p.y, p.z]; tower(3, { at: 1 }); down("fwd"); until(() => DF.towerOff(p) && p.air, 240); still(); run(0.1); DF.setClass(cls); run(0.2); c["same way " + cls] = [p.x, p.y, p.z].every((q, i) => near(q, twin[i], 1e-9)); DF.setClass("tanker"); }
    for (const [k, set] of Object.entries(HOLD)) { tower(3, { at: 1 }); leave(); step(); put(w.tower.lands[1]); set(); c[k + " held"] = p.state === k; swap(k, "ranger"); }
    // dead in the air, they stay dead and fall on
    tower(3, { at: 1 }); leave(); until(() => p.air, 60); p.hp = 1; DF.hurtPlayer(50, null, { dmg: 50, px: p.x + 1, pz: p.z }); { const y = p.y; DF.setClass("ranger"); c.dead = p.state === "dead" && p.air && p.y === y && p.hp === 0; DF.setClass("tanker"); }
    // on the ground it is as it was
    tower(3, { at: 1 }); DF.setClass("ranger"); c.ground = !p.air && p.state === "free" && atPadOf(1); DF.setClass("tanker");
    // the test world: over a gap, no course started over by it
    const k = course("gaps"); C = null; at(k.way[0].x, 0, k.way[0].z, k.pad.yaw); down("fwd"); until(() => p.air, 120); run(0.1); c["over the gap"] = DF.supportAt(w, p.x, p.z, p.y).b === null && G.course.at === "gaps"; swap("the test world", "ranger");
    // in a class's move over the gap, which has no p.air, they fall from there
    const g = course("gaps"), a = w.blocks[g.way[0].b], b = w.blocks[g.way[1].b], x = g.pad.x, z = (Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2; at(x, 0, z); p.state = "blink"; c["a gap"] = DF.blockFar(a, x, z) > 0.2 && DF.blockFar(b, x, z) > 0.2; DF.setClass("ranger"); c["in a move"] = p.y === 0 && p.air && p.state === "air" && p.vy === 0; DF.setClass("tanker");
    return all(c, out);`),
  step("the first section", `
    const c = {}, out = {};
    for (const cls of ALL) { const r = drive(cls, "stones", null, "tower"); out[cls] = r.ok ? +r.t.toFixed(1) : r.why; c[cls] = r.ok && G.climb.at === 1 && G.climb.secs[0].backs === 0 && near(G.climb.t, r.t, 2); }
    // who stays on the first stone that falls goes down with it into the lava
    tower(); const b = w.blocks.find((q) => q.sec === 0 && q.mv), me = p; at((b.x0 + b.x1) / 2, b.y1, (b.z0 + b.z1) / 2); out.sinks = until(() => G.player !== me, 300) / 60; cur(); c.sinks = out.sinks < 3 && C.secs[0].backs === 1 && atPadOf(0);
    return all(c, out);`),
  step("elsewhere", `
    const c = {}; tower(); c.tower = !!G.climb; DF.enterHub(); c.hall = G.climb === null; tower(); DF.enterCave("cave"); c.cave = G.climb === null; tower(); DF.enterCourse(); c.test = G.climb === null && !!G.course && !G.world.tower; tower(); DF.enterCourse(null, "yard"); c.yard = G.climb === null && !!G.course;
    tower(); world([[0, 0, 0, 4, 1, 4]]); c.blocks = G.climb === null; run(0.2); c.runs = G.climb === null; DF.enterCave("cave");
    return all(c);`),
  look("stones", `tower(); run(0.5);`, 0.2),
  look("tower", `tower(6, { at: 2 }); run(0.5); cam.yaw = Math.PI;`, 0.3),
];
