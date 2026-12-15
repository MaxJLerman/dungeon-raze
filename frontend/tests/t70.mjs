// Streams (docs/notes/height.md, "Obstacle pieces"): a block's place from the clock
// at any rate, its turn with no travel, a player shoved to the near end and never
// into it or past it, run into, squeezed, ridden, let go of as it starts over, let
// by in an alcove and a pit, a pause, its sound once for each pass, and the blocks that
// sway as they were.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t70.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t70-wall.png (a whole wall coming,
// dark with pale chevrons) and t70-sink.png
// (the same one half down into the floor, with nothing of it through the floor).
import { jstep } from "./lib/jump.mjs";

// A corridor 5 m wide along z, its floor at 0 over a ground at -12: the landing from
// -6 to 0, where the stream ends, and the way on to 34. wall() is the plan's wall,
// 4.5 m high and 1 m thick, filling the corridor, from the far end to the near one
// in 24 m. sides are the two side walls, FLOOR the floor. A player in its
// way is first met at about 14 and carried to just short of 0. roll(b, ok, hz) moves
// the blocks alone until ok(b), 20 s at most.
const K = `
  const HZ = [20, 30, 60, 120], FLOOR = [0, 0, 14, 5, 1, 40], sides = [[-3, 6, 14, 1, 7, 40], [3, 6, 14, 1, 7, 40]];
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "jump"]) up(a); };
  const wall = (more = {}) => [0, 4.5, 24.5, 5, 4.5, 1, { kind: "stream", ax: "z", len: -24, v: 4, v1: 7, ...more }];
  const hall = (list, more = {}) => { still(); world([FLOOR, ...sides, ...list], { floor: -12, half: 50, spawn: { x: 0, y: 0, z: 5 }, ...more }); DF.setClass("tanker"); p = G.player; return w.blocks; };
  const mv = { kind: "stream", ax: "x", len: -24, v: 4, v1: 7 };
  // the clock of the moment the stream m ends its way
  const T = (m) => { const k = (m.v1 - m.v) / Math.abs(m.len); return k ? Math.log(m.v1 / m.v) / k : Math.abs(m.len) / m.v; };
  const roll = (b, ok, hz = 240) => { for (let i = 0; i < 20 * hz && !ok(b); i++) DF.blocksStep(w, 1 / hz); return ok(b); };
  const clear = () => DF.roomAt(w, p.x, p.z, p.y, p.r, DF.JUMP.body);`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("place", `
    const c = {}, out = {}, at3 = HZ.map((hz) => { world([[5, 4.5, 0, 1, 4.5, 5, mv]]); const b = w.blocks[0];
      c["base " + hz] = JSON.stringify(b.base) === JSON.stringify({ x0: 4.5, y0: 0, z0: -2.5 });
      for (let i = 0; i < 3 * hz; i++) DF.blocksStep(w, 1 / hz); const m = DF.mvAt(b.mv, 3);
      c["at " + hz] = near(b.x0, 4.5 + m.d, 1e-9) && near(b.x1 - b.x0, 1, 1e-9) && near(b.y0, m.dy, 1e-9) && near(b.y1 - b.y0, 4.5, 1e-9) && b.z0 === -2.5; return b.x0; });
    c.same = at3.every((x) => near(x, at3[0], 1e-9)); out.at3 = at3;
    // it starts and ends under the floor, is level on its way, and goes the way of len: fast where it starts, slow where it ends
    const b = w.blocks[0], end = T(mv), m = (t) => DF.mvAt(b.mv, t);
    c.start = m(0).d === 0 && near(m(0).dy, -4.55, 1e-9) && near(m(0).v, -7, 1e-9) && m(0).vy > 0 && m(0).turn === 0;
    c.end = near(m(end - 1e-9).d, -24, 1e-6) && near(m(end - 1e-9).dy, -4.55, 1e-6) && near(m(end - 1e-9).v, -4, 1e-6) && m(end - 1e-9).vy < 0;
    c.level = m(end / 2).dy === 0 && m(end / 2).vy === 0; c.next = m(end * 2.5).turn === 2 && near(m(end * 2.5).d, m(end / 2).d, 1e-9);
    // the speeds are the slopes of the place, up, level and down, along x and y, and it has none along z
    let worst = 0; const h = 1e-5; for (let t = 0.05; t < end - 0.05; t += 0.0371) { const a = m(t - h), e = m(t + h); if (Math.abs(a.dy - m(t).dy) < 1e-12 !== (Math.abs(e.dy - m(t).dy) < 1e-12)) continue;
      worst = Math.max(worst, Math.abs(DF.blockSpeed(w, b, "x", t) - (e.d - a.d) / (2 * h)), Math.abs(DF.blockSpeed(w, b, "y", t) - (e.dy - a.dy) / (2 * h)), Math.abs(DF.blockSpeed(w, b, "z", t))); }
    out.worst = worst; c.speed = worst < 0.01;
    // one speed all the way, a start part way along, and an mv that is no block's, a stream or a sway
    const one = { kind: "stream", ax: "z", len: 10, v: 5, ph: 0.25 }; c.bare = near(DF.mvAt(one, 1).d, 7.5, 1e-9) && near(DF.mvAt(one, 1).v, 5, 1e-9) && near(DF.mvAt(one, 1).dy, 0) && DF.mvAt(one, 1.6).turn === 1;
    const sw = DF.mvAt({ ax: "x", amp: 3, per: 4 }, 1); c.bareSway = near(sw.d, 3, 1e-9) && near(sw.v, 0, 1e-9) && sw.dy === 0 && sw.vy === 0 && sw.turn === 0;
    return all(c, out);`),
  step("turn", `
    const c = {}, out = {}, end = T(mv);
    for (const hz of HZ) { world([[5, 4.5, 0, 1, 4.5, 5, mv]]); const b = w.blocks[0]; let turns = 0, bad = 0, most = 0;
      for (let i = 0; i < hz * 12; i++) { const was = DF.mvAt(b.mv, w.blockT).turn; DF.blocksStep(w, 1 / hz); if (DF.mvAt(b.mv, w.blockT).turn !== was) { turns++; if (b.dx || b.dy || b.dz) bad++; } else most = Math.max(most, Math.abs(b.dx)); }
      c["still " + hz] = turns === 2 && bad === 0; c["step " + hz] = most <= 7 / hz + 1e-9; }
    // under its floor on both sides of the moment it starts over
    const b = w.blocks[0]; DF.blocksReset(w); c.reset = b.y1 < 0 && b.x0 === 4.5 && b.dx === 0 && b.dy === 0;
    DF.blocksStep(w, end - 1e-4); c.before = b.y1 <= 0 && b.x0 < -19; out.before = b.y1; DF.blocksStep(w, 2e-4); c.after = b.y1 <= 0 && near(b.x0, 4.5) && b.dx === 0 && b.dy === 0; out.after = b.y1;
    return all(c, out);`),
  step("shoved", `
    const c = {}, out = {};
    // a player who stands, in the middle or against a side wall, and one who runs or sprints at it; the steps in which they have no room
    // (bad), are behind its front (past) and are against it (met)
    for (const how of ["still", "aside", "running", "sprinting"]) for (const hz of HZ) { const go = how === "running" || how === "sprinting", b = hall([wall()])[3];
      at(how === "aside" ? 2.05 : 0.3, 0, go ? 5 : 14); let bad = 0, past = 0, met = 0, first = null;
      if (go) down("fwd"); if (how === "sprinting") down("sprint");
      // to the last step before it starts over
      while (w.blockT + 1 / hz < T(mv)) { run(1 / hz, null, hz); if (b.z0 > 22) continue;
        if (!clear()) { bad++; first = first || [+w.blockT.toFixed(3), +(b.z0 - p.z).toFixed(3), +(b.y1 - p.y).toFixed(3)]; }
        if (p.z > b.z0 + 1e-9) past++; if (b.y1 > 1 && Math.abs(b.z0 - p.z - p.r) < 0.01) met++; }
      // and on: it starts over far off, and leaves them where they were
      const z = p.z; still(); run(2 / hz, () => { if (!clear()) bad++; }, hz); const over = b.mv.turn === 1 && b.z0 > 22; run(0.5, null, hz);
      const k = how + " " + hz; out[k] = [+z.toFixed(2), bad, past, met, first];
      c[k] = bad === 0 && past === 0 && met > hz && z < 0 && z > -2 && over && p.y === 0 && !p.air && p.on === w.blocks[0] && p.state === "free"; }
    return all(c, out);`),
  step("squeezed", `
    // in the test world's rules (courseUpdate), with nothing but a place to start over at
    const c = {}, out = {};
    const go = (list, x, hz) => { const b = hall([wall(), ...list])[3]; w.courses = []; w.midKill = -3; G.course = { at: null, rise: null, trap: null }; at(x, 0, 14); const me = p; let bad = 0, gone = false;
      run(T(mv) - 1 / hz, () => { if (G.player !== me) { gone = true; return false; } if (!clear()) bad++; }, hz); const at_ = [+me.x.toFixed(2), +me.z.toFixed(2)]; p = G.player; return { gone, bad, at: at_, home: p.x === 0 && p.z === 5 && p.y === 0, t: +w.blockT.toFixed(2) }; };
    for (const hz of HZ) {
      // a block 1 m behind them
      const a = out["behind " + hz] = go([[0, 3, 12, 5, 3, 1]], 0.3, hz); c["behind " + hz] = a.gone && a.home && a.bad === 0 && a.t === 0 && a.at[1] < 14 && a.at[1] > 12.9;
      // none: carried to the end and not sent back
      const n = out["free " + hz] = go([], 0.3, hz); c["free " + hz] = !n.gone && n.bad === 0; }
    return all(c, out);`),
  step("ridden", `
    const c = {}, out = {};
    for (const hz of HZ) { const b = hall([[0, 0.8, 24.5, 5, 0.8, 2, { kind: "stream", ax: "z", len: -24, v: 4, v1: 7 }]])[3]; run(0.5, null, hz); at(0.3, b.y1, b.z0 + 1); run(1 / hz, null, hz);
      const off = p.z - b.z0; let under = 0, slip = 0, on = 0, high = 0;
      while (w.blockT + 1 / hz < T(mv)) { run(1 / hz, null, hz); if (p.y < 0) under++; if (p.on === b) { on++; slip = Math.max(slip, Math.abs(p.z - b.z0 - off)); high = Math.max(high, Math.abs(p.y - b.y1)); } }
      run(0.5, () => { if (p.y < 0) under++; }, hz); if (p.y < 0) under++;
      out[hz] = [+p.z.toFixed(2), under, +slip.toFixed(4), +(on / hz).toFixed(2), high]; c[hz] = under === 0 && slip < 1e-6 && high < 1e-9 && on > 3 * hz && p.y === 0 && !p.air && p.on === w.blocks[0] && near(p.z, off - 0.5, 0.2); }
    return all(c, out);`),
  step("let go at the end", `
    // hanging from a bump, climbing onto it or running along a wall as each starts over, and a jump in every step of a bump's last 0.4 s:
    // never taken back to its start, nor under the floor
    const c = {}, out = {}, bump = [0, 0.8, 24.5, 5, 0.8, 2, { kind: "stream", ax: "z", len: -24, v: 4, v1: 7 }], end = T(mv);
    for (const hz of HZ) { let far = 0, under = 0, held = 0, n = 0, rest = 0; const went = {};
      const watch = (m = 1) => { const z = p.z; run(1 / hz, null, hz); if (Math.abs(p.z - z) > m) far++; if (p.y < -1e-9) under++; };
      for (let k = 12; k > 0; k--) { const back = k * 0.05, b = hall([bump])[3]; DF.blocksStep(w, end - back); at(0.3, Math.max(0.01, b.y1 - 0.75), b.z0 - p.r - 0.01); p.air = true; p.state = "air"; p.vy = 0; down("fwd"); n++;
        for (let i = 0; i < hz; i++) { watch(); if (p.state === "hang" || p.state === "climb") held++; } still(); run(0.3, null, hz); went[p.state] = (went[p.state] || 0) + 1; if (p.y === 0 && p.z < 10) rest++; }
      for (let back = Math.ceil(0.4 * hz); back >= -2; back--) { const b = hall([bump])[3]; DF.blocksStep(w, end - 0.6); at(0.3, b.y1, b.z0 + 1); n++; for (let i = 0; i < hz * 2; i++) { if (w.blockT >= end - back / hz && w.blockT < end - (back - 1) / hz) tap("jump"); watch(); } if (p.y === 0 && p.z < 2) rest++; }
      out[hz] = { far, under, held, rest: rest + "/" + n, went }; c[hz] = far === 0 && under === 0 && held > 0 && rest === n;
      // put on a runnable wall's side by hand just before it starts over, one that is up again within the step, as any other no
      // longer covers the body by then and ends the run by that
      const b = hall([[0, 4.5, 24.5, 1, 4.5, 6, { kind: "stream", ax: "z", len: -24, v: 4, v1: 7, sink: 0.05 }, { run: "x1" }]])[3]; DF.blocksStep(w, end - 0.1 / hz); at(0.5 + p.r, 0.2, 2); p.air = true; p.state = "wall"; p.wall = { b, nx: 1, nz: 0, tx: 0, tz: -1, o: 3, h0: 0.2 - 4.5, t: 0.1, s: 3 };
      cam.yaw = Math.atan2(-1, -1); down("fwd"); const z = p.z; run(1 / hz, null, hz); still(); c["wall " + hz] = b.mv.over && p.wall === null && Math.abs(p.z - z) < 1;
      // and they leave it with their own 3 m/s along it, none of the 7 it starts over with
      out["wall vz " + hz] = p.vz; c["wall speed " + hz] = Math.abs(p.vz + 3) < 0.5 && p.ride.z === 0; }
    return all(c, out);`),
  step("alcove", `
    // an alcove 2 m wide and 1.4 m deep in the wall at +x, from z 11 to 13
    const c = {}, out = {}, alcove = [[-3, 6, 14, 1, 7, 40], [4.4, 6, 14, 1, 7, 40], [3.2, 6, 2.5, 1.4, 7, 17], [3.2, 6, 23.5, 1.4, 7, 21]];
    const build = () => { still(); world([FLOOR, [3.2, 0, 14, 1.4, 1, 40], ...alcove, wall()], { floor: -12, half: 50 }); DF.setClass("tanker"); p = G.player; return w.blocks[6]; };
    for (const hz of HZ) { build(); at(3.2, 0, 12); let bad = 0; run(T(mv), () => { if (!clear()) bad++; }, hz); out[hz] = [p.x, p.z, bad]; c[hz] = p.x === 3.2 && p.z === 12 && p.y === 0 && bad === 0;
      // in the mouth of it, some of them in the wall's way: pushed on in, and not sent back by the test world's rules
      const b = build(); w.courses = []; w.midKill = -3; G.course = { at: null, rise: null, trap: null }; at(2.7, 0, 11.6); const me = p; bad = 0; run(T(mv) - 1 / hz, () => { if (!clear()) bad++; }, hz);
      out["mouth " + hz] = [+me.x.toFixed(2), +me.z.toFixed(2), bad, G.player === me]; c["mouth " + hz] = G.player === me && bad === 0 && p.x >= 2.5 + p.r - 0.01 && p.z > 11 && p.z < 13; }
    return all(c, out);`),
  step("pit", `
    // a pit 2 m deep and 3 m long in the corridor's floor, from z 10 to 13
    const c = {}, out = {};
    for (const hz of HZ) { still(); world([[0, 0, 2, 5, 2, 16], [0, 0, 23.5, 5, 2, 21], ...sides, wall()], { floor: -2, half: 50 }); DF.setClass("tanker"); p = G.player; at(0.3, -2, 11.5); let bad = 0, heard = 0; const real = DF.SFX.rush; DF.SFX.rush = () => { heard++; };
      try { run(T(mv), () => { if (!clear()) bad++; }, hz); } finally { DF.SFX.rush = real; } c["heard " + hz] = heard === 1; c["let by " + hz] = p.x === 0.3 && p.z === 11.5 && p.y === -2 && bad === 0 && !p.air;
      // and out of it: a jump at its near side, the ledge caught, before the next wall is there
      DF.blocksReset(w); cam.yaw = p.yaw = Math.PI; down("fwd"); run(0.2, null, hz); tap("jump"); const n = run(2.5, () => !(p.y === 0 && !p.air), hz); still(); out[hz] = [n, +p.y.toFixed(2), +p.z.toFixed(2)]; c["out " + hz] = p.y === 0 && p.z < 10 && clear(); }
    return all(c, out);`),
  step("pause", `
    const b = hall([wall()])[3]; at(0.3, 0, 14); run(2.2); const snap = () => JSON.stringify([w.blockT, b.x0, b.y0, b.z0, b.dx, b.dy, b.dz, p.x, p.y, p.z]), was = snap();
    G.manual = false; DF.show("pause"); await new Promise((r) => setTimeout(r, 1000)); const is = snap(); G.manual = true; DF.show("play"); run(0.1);
    return { pass: was === is && snap() !== was, was, is };`),
  step("heard", `
    // a wall is heard once in each of its turns by one it goes by or carries (and over a pit, "pit"), at any rate; not by one further off, in a pause, or for a bump. The
    // world starts over with it unheard
    // in place of the side walls, ground to stand on at +x
    const side = (list) => { hall([[5.6, 0, 14, 6, 1, 40], ...list]); w.blocks.splice(1, 2); };
    const c = {}, out = {}, real = DF.SFX.rush, at_ = []; DF.SFX.rush = () => { at_.push(w.blockT); };
    try { for (const hz of HZ) { const go = (list, x, z, s) => { side(list); at_.length = 0; at(x, 0, z); run(s, () => { if (x > 3) { p.x = x; p.z = z; } }, hz); return at_.length; }, t = T(mv);
      c["by " + hz] = go([wall()], 3.4, 12, t) === 1; out[hz] = +at_[0].toFixed(2); c["twice " + hz] = (run(t, () => { p.x = 3.4; p.z = 12; }, hz), at_.length === 2);
      c["two " + hz] = go([wall(), wall({ ph: 0.7 })], 3.4, 12, t) === 2; c["carried " + hz] = go([wall()], 0, 10, t - 0.1) === 1 && p.z < 1; c["far " + hz] = go([wall()], 5.2, 12, t) === 0;
      c["bump " + hz] = go([[0, 0.8, 24.5, 5, 0.8, 1, { ...mv, ax: "z" }]], 3.4, 12, t) === 0;
      go([wall()], 3.4, 12, 2.6); c["over " + hz] = at_.length === 1 && (DF.blocksReset(w), run(2.6, () => { p.x = 3.4; p.z = 12; }, hz), at_.length === 2); }
      // in the pause just before it comes
      side([wall()]); at_.length = 0; run(out[60] - 0.1, () => { p.x = 3.4; p.z = 12; }); c.before = at_.length === 0; G.manual = false; DF.show("pause"); await new Promise((q) => setTimeout(q, 1000)); G.manual = true; c.pause = at_.length === 0; DF.show("play"); run(0.2, () => { p.x = 3.4; p.z = 12; }); c.on = at_.length === 1;
    } finally { G.manual = true; DF.SFX.rush = real; }
    return all(c, out);`),
  step("sway as it was", `
    const c = {}, g = DF.genCourse(), moving = g.blocks.filter((b) => b.mv), was = DF.genCourse().blocks.filter((b) => b.mv).map((b) => ({ ...b.base }));
    c.four = moving.length === 4;
    for (const t of [0, 1.3, 7.7]) { g.blockT = 0; DF.blocksReset(g); DF.blocksStep(g, t);
      moving.forEach((b, i) => { const { ax, amp, per, ph, lo, hi } = b.mv, off = amp * Math.sin(Math.PI * 2 * (t / per + ph)), o = { ...was[i] }; o[ax + "0"] = lo + off;
        c[i + " at " + t] = lo === was[i][ax + "0"] && b.x0 === o.x0 && b.y0 === o.y0 && b.z0 === o.z0 && b[ax + "1"] === hi + off && b.mv.kind === undefined; }); }
    return all(c);`),
  // the wall coming, 8 m off, and the same one half down at its end, from where it is to be seen over the floor
  { ...step("look at it coming", `
    const b = hall([wall()])[3]; const ok = roll(b, () => b.z0 <= 16); at(0, 0, 8, 0); cam.pitch = 0.2; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: ok && b.y1 === 4.5, off: b.z0 - p.z };`, "t70-wall"), wait: 1500 },
  { ...step("look at it half down", `
    const b = hall([wall()])[3]; DF.blocksStep(w, T(mv) / 2); const ok = roll(b, () => b.y1 <= 2.25); at(0, 0, -5, 0); cam.pitch = 0.3; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: ok, top: b.y1, z: b.z0 };`, "t70-sink"), wait: 1500 },
];
