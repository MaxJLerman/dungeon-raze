// Blocks, the questions asked of them, and a world made of them
// (docs/notes/height.md).
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t56.mjs node frontend/test.mjs smoke
// Look at frontend/shots/blocks.png and frontend/shots/blocks-up.png.
import { jstep } from "./lib/jump.mjs";

export default [
  jstep("support", `
    // x 0 to 4; the lower block runs 4 m further than the one over it
    world([[0, 2, 0, 8, 2, 4], [0, 5, 0, 4, 1, 4], [20, 1, 0, 2, 1, 2], [22, 1, 0, 2, 1, 2]]);
    const s = (x, z, y, pad) => DF.supportAt(w, x, z, y, pad), [lo, hi, a, b] = w.blocks;
    const c = { from3: s(0, 0, 3).y === 2 && s(0, 0, 3).b === lo, from6: s(0, 0, 6).y === 5 && s(0, 0, 6).b === hi, from1: s(0, 0, 1).y === 0 && s(0, 0, 1).b === null,
      toes: s(4.19, 0, 3).y === 2 && s(-4.19, 2.19, 3).y === 2, off: s(4.21, 0, 3).y === 0 && s(0, -2.21, 3).y === 0,
      pad: s(4.19, 0, 3, 0).y === 0 && s(4.6, 0, 3, 0.7).y === 2,
      // feet resting on a top find it after rounding, and a top just above them they do not
      rest: s(0, 0, 2).b === lo && s(0, 0, 2 - 1e-9).b === lo, above: s(0, 0, 1.99).b === null,
      // of two level tops, the one the point is over
      seam: s(20.9, 0, 1).b === a && s(21.1, 0, 1).b === b };
    w = world([[0, -11, 0, 2, 1, 2], [0, -13, 0, 8, 1, 8]], { floor: -12 });
    c.floor = s(10, 0, 0).y === -12 && s(0, 0, 0).y === -11 && s(3, 0, 0).y === -12;
    return all(c);`),
  jstep("room", `
    const slab = (under) => world([[0, under + 0.5, 0, 4, 0.5, 4]]), r = p.r, room = (x, z, y, h = 1.8) => DF.roomAt(w, x, z, y, r, h);
    slab(1.7); const c = { low: !room(0, 0, 0), beside: room(2 + r, 0, 0), under: !room(2 + r - 0.01, 0, 0), onTop: room(0, 0, 2.2) };
    slab(1.9); c.high = room(0, 0, 0);
    slab(1.8); c.exact = room(0, 0, 0);
    // the edge of the world and its roof
    c.edge = room(40 - r, 0, 5) && !room(40 - r + 0.01, 0, 5); c.roof = room(0, 0, 28.2) && !room(0, 0, 28.21);
    w = world([[0, 1, 0, 4, 1, 4], [0, 4, 6, 4, 0.5, 4], [0, 1, 6, 4, 1, 4], [0, 2, 12, 4, 2, 4], [0, 3.7, 12, 4, 0.2, 4]]);
    const stand = (x, z, y) => DF.standAt(w, x, z, y, r);
    c.stands = stand(0, 0, 1) && stand(0, 0, 1.04) && stand(0, 0, 0.96) && !stand(0, 0, 1.06) && !stand(0, 0, 0.94) && stand(5, 0, 0);
    c.standsUnder = stand(0, 6, 1) && !stand(0, 12, 2);
    // the lowest underside over the body, from above its own height
    const u = (x, z, y) => DF.blockUnder(w, x, z, y, r);
    c.underside = near(u(0, 6, 1), 3.5) && u(0, 6, 4) === Infinity && near(u(0, 6, -1), 0) && near(u(2 + r - 0.01, 6, 1), 3.5) && u(2 + r, 6, 1) === Infinity;
    return all(c);`),
  jstep("push", `
    const r = 0.45, gap = (b, o) => Math.hypot(Math.max(b.x0 - o.x, 0, o.x - b.x1), Math.max(b.z0 - o.z, 0, o.z - b.z1));
    const push = (x, z, y = 0, skip = 0.35) => { const o = { x, z }; o.b = DF.blockPush(w, o, r, y, 1.8, skip); return o; };
    world([[0, 2, 0, 4, 2, 4]]); const b = w.blocks[0], c = {};
    const xz = (l) => l.map((o) => [o.x, o.z]), sides = [[2, 0.3], [-2, 0.3], [0.3, 2], [0.3, -2]].map(([x, z]) => push(x, z));
    c.sides = sides.every((o) => o.b === b && near(gap(b, o), r)) && sides[0].x > 2 && sides[1].x < -2 && sides[2].z > 2 && sides[3].z < -2 && sides[0].z === 0.3 && sides[2].x === 0.3;
    const deep = push(1.7, 0.3), graze = push(2.3, 0.3), corner = push(2.2, 2.2), far = push(2.46, 0.3);
    c.deep = near(deep.x, 2 + r) && deep.z === 0.3; c.graze = near(graze.x, 2 + r); c.corner = near(gap(b, corner), r) && near(corner.x, corner.z); c.far = far.b === null && far.x === 2.46;
    // over, under and the lip that is walked over
    c.top = push(0, 0, 2).b === null; c.lip = push(2, 0, 1.65).b === null && push(2, 0, 1.64).b === b; c.under = push(2, 0, -1.8).b === null;
    // an inside corner, and one body in the corner of one block
    world([[0, 2, 0, 4, 2, 4], [4, 2, 4, 4, 2, 4], [-10, 2, 0, 4, 2, 4]]); const [m, n] = w.blocks;
    const INS = [[2.1, 1.9], [2.2, 1.8], [2, 1.7], [2.4, 1.95], [1.9, 1.6], [1.7, 1.2]], ins = INS.map(([x, z]) => push(x, z));
    c.inside = ins.every((o) => o.b && gap(m, o) > r - 0.01 && gap(n, o) > r - 0.01 && DF.roomAt(w, o.x, o.z, 0, r, 1.8)) && ins.every((o, i) => Math.hypot(o.x - INS[i][0], o.z - INS[i][1]) < 0.8);
    const own = push(-8.1, 1.8); c.ownCorner = gap(w.blocks[2], own) > r - 0.01;
    // a wall of several blocks is one wall: its seams neither catch nor carry along
    world([[-2, 2, 0, 4, 2, 4], [2, 2, 0, 4, 2, 4]]);
    const seam = [-0.2, -0.01, 0, 0.01, 0.2].map((x) => [push(x, 2.2), push(x, 1.6), x]);
    c.seam = seam.every(([o, q, x]) => o.x === x && near(o.z, 2 + r) && q.x === x && near(q.z, 2 + r));
    // no room between two: it ends, and never through either, however thin
    world([[-0.25, 2, 0, 0.2, 2, 8], [0.25, 2, 0, 0.2, 2, 8]]);
    const sq = [-0.14, -0.1, 0, 0.1, 0.14].map((x) => push(x, 0));
    c.squeezed = sq.every((o) => o.b && o.x > -0.15 && o.x < 0.15 && !DF.roomAt(w, o.x, o.z, 0, r, 1.8));
    // clipping a corner, and pushed round it by the blocks beside, so that the
    // straight line from start to end goes through the corner: it ends clear
    world([[0.7, 2, -0.1, 0.6, 2, 0.2], [0.5, 2, 0.4, 1.2, 2, 0.4], [-0.5, 2, 0, 1.4, 2, 1.1]]);
    const round = push(0.3, 0.1); c.round = DF.roomAt(w, round.x, round.z, 0, r, 1.8) && DF.blockRay(w, 0.3, 1, 0.1, round.x, 1, round.z) < 1;
    // and one between two corners that each push it at the other
    world([[-0.7, 2, 0.7, 1.4, 2, 1.3], [-0.7, 2, -0.7, 0.4, 2, 0.5]]);
    const clip = [push(-0.9, 0), push(-0.95, 0.02)]; c.clip = clip.every((o) => o.b && DF.roomAt(w, o.x, o.z, 0, r, 1.8));
    return all(c, { sides: xz(sides), ins: xz(ins), sq: xz(sq), clip: xz([round, ...clip]) });`),
  jstep("walking", `
    const r = 0.45, STEPS = [0.081, 0.12, 0.147, 0.25], SIDE = [-0.4, -0.2, -0.05, 0, 0.01, 0.1, 0.3], c = {}, bad = [];
    const walk = (o, dx, dz, n, each) => { let b = null; for (let i = 0; i < n; i++) { b = DF.blockWalk(w, o, dx, dz, r, 0, 1.8, 0.35) || b; if (each) each(o); } return b; };
    const room = (o) => DF.roomAt(w, o.x, o.z, 0, r, 1.8);
    // a slot between two blocks, its mouth at z 0 and its far side at 4
    const slot = (gap) => world([[-2 - gap / 2, 2, 2, 4, 2, 4], [2 + gap / 2, 2, 2, 4, 2, 4]]);
    for (const gap of [0.75, 0.8, 0.85, 0.88]) { slot(gap); for (const s of STEPS) for (const x of SIDE) { const o = { x, z: -2 }; let past = false, tight = false;
      const b = walk(o, 0, s, 300, () => { past = past || o.z > 0; tight = tight || !room(o); }); if (past || tight || !b || o.z < -0.5) bad.push([gap, s, x, o.x, o.z]); } }
    c.narrow = bad.length === 0;
    slot(0.95); c.wide = STEPS.every((s) => SIDE.every((x) => { const o = { x, z: -2 }; let tight = false; walk(o, 0, s, Math.ceil(9 / s), () => { tight = tight || !room(o); }); return o.z > 4.5 && !tight; }));
    // a lip is no obstacle, and nothing is with no blocks
    world([[0, 0.3, 2, 8, 0.3, 4]]); { const o = { x: 0, z: -1 }; c.lip = walk(o, 0, 0.1, 30) === null && near(o.z, 2, 1e-9); }
    world([]); { const o = { x: 39.9, z: 0 }; c.none = DF.blockWalk(w, o, 0.2, 0.1, r, 0, 1.8, 0.35) === null && o.x === 39.9 + 0.2 && o.z === 0.1; }
    // along a wall of three blocks, pushing into it: the way along is all kept
    world([[-4, 2, 2, 4, 2, 4], [0, 2, 2, 4, 2, 4], [4, 2, 2, 4, 2, 4]]);
    c.along = STEPS.every((s) => [1, -1].every((d) => { const o = { x: -5 * d, z: -r }, n = Math.floor(9 / s), b = walk(o, s * d * 0.8, s * 0.6, n); return b && near(o.x, -5 * d + n * s * d * 0.8) && near(o.z, -r) && room(o); }));
    // an outside corner is gone round, on either side of it
    c.outside = STEPS.every((s) => [6.05, 6.2, 6.4, -6.05, -6.4].every((x) => { const o = { x, z: -2 }; let tight = false; walk(o, 0, s, Math.ceil(10 / s), () => { tight = tight || !room(o); }); return o.z > 4.5 && !tight; }));
    // an inside corner holds it, and lets it go again
    world([[0, 2, 2, 8, 2, 4], [6, 2, -2, 4, 2, 12]]);
    c.insideHeld = STEPS.every((s) => { const o = { x: 1, z: -3 }; let tight = false; walk(o, s * 0.7, s * 0.7, 120, () => { tight = tight || !room(o); }); const held = near(o.x, 4 - r) && near(o.z, -r) && !tight;
      const n = Math.floor(2 / s), p = { ...o }; walk(o, -s, 0, n); walk(p, 0, -s, n); return held && near(o.x, 4 - r - n * s) && near(p.z, -r - n * s); });
    // one that a block came over is let out, along a gap too narrow for it too
    slot(0.5); { const o = { x: 0, z: 2 }; walk(o, 0, 0.1, 60); c.out = o.z > 4.5 && room(o); const q = { x: 0.6, z: 2 }, b = walk(q, 0, 0, 1); c.still = b === w.blocks[1]; }
    return all(c, { bad: bad.slice(0, 4) });`),
  jstep("lines", `
    world([[0, 1, 0, 1, 1, 1], [10, 2, 0, 2, 2, 2], [12, 2, 0, 2, 2, 2]]);
    const hit = (...q) => DF.blockRay(w, ...q), sees = (...q) => DF.sees3(w, ...q);
    const c = { cube: near(hit(-5, 0.5, 0, 5, 0.5, 0), 0.45, 0.001), back: near(hit(5, 0.5, 0, -5, 0.5, 0), 0.45, 0.001), over: hit(-5, 1.2, 0, 5, 1.2, 0) === 1,
      alongTop: hit(-5, 1, 0, 5, 1, 0) === 1, short: hit(-5, 0.5, 0, -1, 0.5, 0) === 1, inside: hit(0, 0.5, 0, 5, 0.5, 0) === 0, down: near(hit(0.1, 5, 0.1, 0.1, 0, 0.1), 0.8, 0.001),
      slope: near(hit(-5, 5.5, 0, 5, -4.5, 0), 0.45, 0.001), toTop: hit(-5, 4, 0, 0, 1, 0) === 1, fromTop: hit(0, 1, 0, 0, 5, 3) === 1,
      // where two blocks meet is as solid as either
      seam: near(hit(11, 1, -5, 11, 1, 5), 0.4, 0.001),
      first: near(hit(-5, 0.5, 0, 15, 0.5, 0), 0.225, 0.001),
      sees: !sees(-5, 0.5, 0, 5, 0.5, 0) && sees(-5, 1.2, 0, 5, 1.2, 0), walls: !sees(0, 5, 0, 45, 5, 0) };
    // touching is the same on every face of a lone block: along each of its edges
    // and faces, and a rounding or half a millimetre into it, a line goes by; 2 mm in it does not
    const faces = (by) => [[-5, 1 - by, 0.2, 5, 1 - by, 0.2], [-5, by, 0.2, 5, by, 0.2], [-0.5 + by, 0.5, -5, -0.5 + by, 0.5, 5], [0.5 - by, 0.5, -5, 0.5 - by, 0.5, 5], [-5, 0.5, -0.5 + by, 5, 0.5, -0.5 + by], [-5, 0.5, 0.5 - by, 5, 0.5, 0.5 - by], [0.5 - by, 5, 0.1, 0.5 - by, -5, 0.1]].map((q) => hit(...q));
    c.touch = [0, 1e-12, -1e-12, 5e-4].every((by) => faces(by).every((t) => t === 1)); c.inIt = faces(0.002).every((t) => t < 0.5 && t > 0.4);
    c.rider = hit(0, 1 - 1e-12, 0, 5, 2, 0) === 1 && hit(-5, 4, 0, 0, 1 - 1e-12, 0) === 1 && sees(0, 1 - 1e-12, 0, 5, 1, 0);
    const gap = (...q) => DF.blockGap(w, ...q);
    c.gap = near(gap(-3, 0.5, 0), 2.5) && near(gap(0, 4, 0), 3) && near(gap(0, 0.5, 0.2), -0.3) && near(gap(-3.5, 5, 0), 5);
    // blocks that share a face have no crack there, nor where the edges of four
    // meet, and the outside of the wall they make still lets a line by
    world([[1, 1, 1, 2, 1, 2], [3, 1, 1, 2, 1, 2], [1, 2, 1, 2, 1, 2], [3, 2, 1, 2, 1, 2], [1, 2, 3, 2, 2, 2], [3, 2, 3.5, 2, 2, 3]]);
    const J = [0, 1e-12, -1e-12, 5e-4, -5e-4];
    c.face = J.every((j) => [[2 + j, 0.5, -5, 2 + j, 0.5, 9], [-5, 1 + j, 1, 9, 1 + j, 1], [2 + j, 9, 1, 2 + j, -5, 1], [-5, 0.5, 2 + j, 9, 0.5, 2 + j]].every((q) => hit(...q) < 0.6 && hit(...q) > 0.3));
    c.edge = J.every((j) => J.every((k) => hit(2 + j, 1 + k, -5, 2 + j, 1 + k, 9) < 0.4 && hit(2 + j, 9, 2 + k, 2 + j, -5, 2 + k) < 0.55));
    c.overSeams = J.every((j) => hit(-5, 2 + j, 1, 9, 2 + j, 1) === 1 && hit(2, 2 + j, -5, 2, 2 + j, 9) === 1 && hit(-5, 1, j, 9, 1, j) === 1);
    world([]); c.none = DF.blockRay(w, -5, 0.5, 0, 5, 0.5, 0) === 1 && DF.blockGap(w, 0, 0, 0) === Infinity && DF.blockUnder(w, 0, 0, 0, 1) === Infinity && DF.blockPush(w, { x: 0, z: 0 }, 0.45, 0, 1.8, 0) === null;
    return all(c);`),
  jstep("moving", `
    const list = [[0, 2, 0, 2, 1, 2, { ax: "x", amp: 3, per: 4, ph: 0 }], [0, 5, 8, 2, 1, 2, { ax: "y", amp: 2, per: 6, ph: 0.25 }], [9, 2, 0, 2, 1, 2, { ax: "z", amp: 1, per: 3, ph: 0.6 }], [20, 2, 0, 2, 1, 2]];
    world(list); const [b, lift, side, still] = w.blocks, snap = () => JSON.stringify(w.blocks.map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1])), start = snap();
    const c = { asMade: start === JSON.stringify(DF.makeBlocks(list).map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1])), phase: near(lift.y1, 7) && near(lift.y0, 6) && still.mv === null };
    let sum = 0, sumY = 0; for (let i = 0; i < 60; i++) { DF.blocksStep(w, 1 / 60); sum += b.dx; sumY += lift.dy; }
    c.along = near(b.x0, 2) && near(b.x1, 4) && b.y1 === 2 && b.z0 === -1; c.sum = near(sum, 3); c.sumY = near(sumY, lift.y1 - 7) && lift.dx === 0 && lift.dz === 0; c.still = still.dx === 0 && still.x0 === 19;
    // a block is asked about where it is now
    c.asked = DF.supportAt(w, 3, 0, 9).b === b && DF.supportAt(w, 0, 0, 9).b === null;
    for (let i = 0; i < 5000; i++) DF.blocksStep(w, 1 / 47); const away = snap() !== start;
    const rest = () => w.blocks.every((q) => q.dx === 0 && q.dy === 0 && q.dz === 0), going = !rest();
    // starting over is no travel, so nobody is carried by the jump back, and the next step is only its own
    DF.blocksReset(w); c.reset = away && snap() === start && w.blockT === 0; c.rest = going && rest();
    DF.blocksStep(w, 1 / 60); c.next = near(b.dx, 3 * Math.sin((Math.PI * 2) / 240), 1e-9);
    DF.blocksStep(w, 1); DF.enterBlocks(w); c.enter = snap() === start && w.blockT === 0 && rest();
    DF.blocksStep(w, 1); DF.respawn(); c.respawn = G.world === w && snap() === start && w.blockT === 0 && rest();
    // not drawn in the world's mesh, which cannot move
    c.mesh = DF.blockWorld({ list }).pos.length === DF.blockWorld({ list: [list[3]] }).pos.length;
    return all(c, { sum, sumY });`),
  jstep("every world has the shape", `
    const worlds = {}; DF.newRun(1); worlds.cave = G.world; DF.enterHub(); worlds.hall = G.world; DF.newRun(2, "sewer"); worlds.sewer = G.world; DF.newRun(1, "grove"); worlds.grove = G.world;
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, c = {}, seen = {};
    for (const k in worlds) { const v = worlds[k]; let same = 0, clear = 0;
      const spot = () => ({ x: v.spawn.x + (rnd() - 0.5) * 30, z: v.spawn.z + (rnd() - 0.5) * 30 });
      for (let i = 0; i < 200; i++) { const a = spot(), b = spot(), l = v.los(a.x, a.z, b.x, b.z); if (l) clear++; if (DF.sees3(v, a.x, 1, a.z, b.x, 1, b.z) === l) same++; }
      seen[k] = clear; c[k] = Array.isArray(v.blocks) && v.blocks.length === 0 && v.floorAt(v.spawn.x, v.spawn.z) === 0 && same === 200 && clear > 0 && clear < 200;
      c[k + "Asked"] = DF.supportAt(v, v.spawn.x, v.spawn.z, 0).y === 0 && DF.standAt(v, v.spawn.x, v.spawn.z, 0, 0.45) && (DF.blocksStep(v, 1), !("blockT" in v)); }
    // and a world of blocks has every field the cave has, of the same kind
    const bw = DF.blockWorld({ half: 12, floor: -12, ceil: 20, list: [[0, 0, 0, 4, 1, 4]], spawn: { x: 1, y: 0, z: 1 }, spawnYaw: 1, labels: [{ x: 0, y: 2, z: 0, text: "1 m", range: 9 }] });
    const kind = (q) => (Array.isArray(q) ? "array" : typeof q), missing = Object.keys(worlds.cave).filter((k) => !(k in bw)), other = Object.keys(worlds.cave).filter((k) => k in bw && worlds.cave[k] !== null && bw[k] !== null && kind(bw[k]) !== kind(worlds.cave[k]));
    c.shape = missing.length === 0 && other.length === 0;
    c.opts = bw.floorAt(3, 3) === -12 && bw.ceilAt(3, 3) === 20 && bw.spawnY === 0 && bw.spawn.x === 1 && bw.spawnYaw === 1 && bw.labels.length === 1 && near(bw.fieldAt(0, 0), 12) && near(bw.fieldAt(11, 3), 1) && bw.fieldAt(13, 0) < 0 && DF.blockWorld({ list: [], spawn: { x: 0, y: 4, z: 0 } }).spawnY === 4;
    const o = { x: 11.9, z: 11.9 }; bw.resolve(o, 0.45); c.kept = bw.fieldAt(o.x, o.z) >= 0.45;
    c.route = !!bw.route(-8, -8, 8, 8, 0.45) && bw.los(-8, -8, 8, 8) && bw.waterAt(0, 0) === 0 && bw.bodyAt(0, 0) === -1;
    return all(c, { seen, missing, other });`),
  jstep("the mesh: light tops, dark sides, a bright rim", `
    const bw = DF.blockWorld({ half: 10, floor: -3, list: [[0, 2, 0, 4, 1, 3]] }), { pos, col } = bw, got = { top: 0, rim: 0, side: 0, sideRim: 0, floor: 0 }, lum = {};
    for (let i = 0; i < pos.length; i += 9) { const q = (k) => [pos[i + k * 3], pos[i + k * 3 + 1], pos[i + k * 3 + 2]], A = q(0), B = q(1), C = q(2), u = B.map((v, k) => v - A[k]), v = C.map((m, k) => m - A[k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], area = Math.hypot(...n) / 2, flat = Math.abs(n[1]) > area, ys = [A[1], B[1], C[1]];
      // bytes are square roots of linear light; the alpha byte is glow
      // (2.4 times the colour, beside the half or so that the air's light gives)
      const gl = col[(i / 3) * 4 + 3] / 255, glows = gl > 0, l = (1 + 4 * gl) * [0, 1, 2].reduce((a, k) => a + (col[(i / 3) * 4 + k] / 255) ** 2, 0) / 3;
      const k = flat ? (ys[0] === 2 ? (glows ? "rim" : "top") : ys[0] === -3 ? "floor" : "under") : glows ? "sideRim" : "side";
      got[k] = (got[k] || 0) + area; lum[k] = Math.max(lum[k] || 0, l); if (k === "top") lum.topMin = Math.min(lum.topMin ?? 9, l); if (k === "rim") lum.rimMin = Math.min(lum.rimMin ?? 9, l); }
    const inner = (4 - 0.16) * (3 - 0.16);
    const c = { top: near(got.top, inner), rim: near(got.rim, 12 - inner), sides: near(got.side + got.sideRim, 14), sideRim: near(got.sideRim, 14 * 0.08), under: near(got.under, 12), floor: near(got.floor, 400),
      light: lum.topMin > lum.side * 1.8, dark: lum.side > lum.floor * 1.3, bright: lum.rimMin > lum.top * 1.5, sizes: pos.length / 3 === col.length / 4 };
    // a block narrower than two rims is all rim
    const t = DF.blockWorld({ half: 10, list: [[0, 1, 0, 0.1, 0.05, 4]] }); c.thin = [...t.pos].every(Number.isFinite);
    return all(c, { got, lum });`),
  jstep("the zone: no run, no map, no score, and a way home", `
    DF.runsDrop(); DF.newRun(99); DF.show("play"); G.runT = 50; G.bossDead = true;
    world([[0, 2, 8, 4, 2, 4]], { spawn: { x: 3, z: -4 }, spawnYaw: 1 }); const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const shows = (id) => getComputedStyle(document.getElementById(id)).display !== "none" && !document.getElementById(id).hidden;
    const c = { zone: G.zone === "course", left: DF.runsAll().length === 1, fresh: G.run.gate === null && !G.bossDead && G.runT === 0, start: p.x === 3 && p.z === -4 && p.yaw === 1 && cam.yaw === 1 && p.state === "free", empty: G.enemies.length === 0 };
    p.focus = 10; p.tool = 0; run(2); await draw();
    c.still = G.runT === 0 && p.focus < 60 && p.tool === 0 && G.state === "play"; c.hud = !shows("map") && !shows("score");
    c.prompts = DF.plaqueAt() === null && DF.lecternAt() === null && !DF.runAtStake();
    DF.show("pause"); c.button = shows("btnBase");
    // dying there starts the same world over
    DF.show("play"); p.x = 9; DF.playerDie(); run(2); c.died = G.state === "dead"; DF.respawn(); p = G.player;
    c.respawn = G.zone === "course" && G.world === w && G.state === "play" && p.x === 3 && p.hp === p.maxHp && p.state === "free";
    // back to the hall at once, with nothing recorded
    G.bossDead = true; DF.show("pause"); DF.leaveAsk("base"); await draw(); c.home = G.zone === "hub" && G.state !== "abandon" && G.player.x === G.world.spawn.x && G.player.z === G.world.spawn.z; c.none = DF.runsAll().length === 1; c.hubHud = !shows("map") && !shows("score");
    DF.newRun(99); DF.show("play"); await draw(); c.cave = shows("map") && shows("score") && DF.runAtStake();
    DF.runsDrop(); return all(c);`),
  jstep("entering from a co-op run ends it", `
    DF.newRun(99); DF.coopSolo({ seed: 99 }); DF.show("play"); const was = DF.net() !== null;
    world([]); run(0.5); const c = { was, net: DF.net() === null, zone: G.zone === "course", state: G.state === "play" };
    return all(c);`),
  // looked at, not asserted
  jstep("a small world of blocks", `
    world([[0, 1.3, 6, 4, 1.3, 4], [5, 2.5, 8, 4, 2.5, 4], [-5, 0.6, 5, 3, 0.6, 3], [0, 4, 14, 6, 0.4, 4], [-5, 3, 13, 3, 3, 3], [9, 0.3, 2, 3, 0.3, 3], [0, 2.8, 24, 14, 2.8, 2]]);
    at(0, 0, -2, 0); cam.pitch = 0.3; cam.cd = 5.6; return { pass: true };`, "blocks"),
  jstep("the same, over a drop and from higher up", `
    world([[0, 0, 0, 8, 1, 8], [0, 0, 9, 3, 1, 4], [5, 1, 14, 3, 1, 3], [-4, -1, 14, 3, 1, 3], [0, 2.4, 20, 8, 0.4, 5]], { floor: -12 });
    at(0, 0, -2, 0); cam.pitch = 0.6; cam.cd = 5.6; return { pass: true };`, "blocks-up"),
];
