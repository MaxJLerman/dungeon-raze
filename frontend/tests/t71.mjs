// Falling stones and doors (docs/notes/height.md, "Obstacle pieces"): a stone's
// clock at any rate, stood on, hung from, jumped off, walked past and met as it
// comes back; a door that opens, one that never does, what hides one, an enemy posted
// behind one and the way round it; starting over; and how both look.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t71.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t71-stones.png (the left stone set off, the right one
// still) and t71-doors.png (a real door and a fake: they must look the same).
import { jstep } from "./lib/jump.mjs";

// go(list, opts) enters a world and gives its blocks, the keys let go and the
// Tanker picked. stone(x, z, y) is a falling stone 3 m square, its top at y.
// stuck() is whether the player is in a block by more than a lip they may walk
// over, or under the floor; tick(hz) one step; until(ok, hz, s) steps until ok()
// and gives whether it came to be. heard counts the pieces' sounds from go on.
const K = `
  const HZ = [20, 30, 60, 120];
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "jump", "guard"]) up(a); };
  const heard = { crack: 0, door: 0, rattle: 0 };
  for (const k in heard) DF.SFX[k] = () => { heard[k]++; };
  const go = (list, opts = {}) => {
    still(); world(list, { floor: -12, ...opts }); DF.setClass("tanker"); p = G.player; p.maxHp = p.hp = 9999;
    for (const k in heard) heard[k] = 0;
    return w.blocks;
  };
  const stone = (x = 0, z = 0, y = 0, size = 3) => [x, y, z, size, 1, size, { kind: "fall" }];
  const stuck = () => p.y < w.floorAt(p.x, p.z) - 1e-6 ||
    w.blocks.some((b) => b.y1 > p.y + DF.JUMP.step + 1e-3 && b.y0 < p.y + DF.JUMP.body - 1e-3 && DF.blockFar(b, p.x, p.z) < p.r - 2e-3);
  const tick = (hz) => run(1 / hz, null, hz);
  const until = (ok, hz = 60, s = 10) => { for (let i = 0; i < s * hz && !ok(); i++) tick(hz); return !!ok(); };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("stone's clock", `
    const c = {}, out = {}, g = (8 * DF.JUMP.h) / DF.JUMP.air ** 2;
    // the place under its own, u seconds after it was set off, worked out here
    const drop = (u) => u <= 0.5 ? 0 : u <= 4.5 ? Math.min(5, (g * (u - 0.5) ** 2) / 2) : Math.max(0, 5 - ((u - 4.5) * 5) / 0.6);
    for (const hz of HZ) {
      const b = go([stone(), [20, 0, 0, 4, 1, 4]])[0]; at(0, 0, 0);
      c["waits " + hz] = b.began === null && b.y1 === 0;
      const ok = until(() => b.began !== null, hz, 1), t0 = b.began;
      // off it, so that it is not set off again as it comes back
      at(20, 0, 0);
      let worst = 0, left = null, gone = null, back = null;
      for (let i = 0; i < 6 * hz; i++) {
        tick(hz); const u = w.blockT - t0;
        worst = Math.max(worst, Math.abs(b.y1 + drop(u)), Math.abs(b.y1 - b.y0 - 1), Math.abs(b.x0 + 1.5));
        if (left === null && b.y1 < 0) left = u; if (gone === null && b.y1 <= -4.999) gone = u;
        if (gone !== null && back === null && b.y1 === 0) back = u;
      }
      out[hz] = { worst, left, gone, back }; const s = 1 / hz + 1e-9;
      c["went " + hz] = ok && worst < 1e-6 && left > 0.5 && left <= 0.5 + s && gone < 1.5 && back >= 5.1 - 1e-6 && back <= 5.1 + s;
      c["ready " + hz] = b.began === null && b.dy === 0 && heard.crack === 1;
    }
    return all(c, out);`),
  step("stone's speed", `
    // blockSpeed is the slope of its place all the way, and 0 before and after
    const c = {}, b = go([stone(), [20, 0, 0, 4, 1, 4]])[0]; let worst = 0, low = 0;
    at(0, 0, 0); until(() => b.began !== null); const t0 = b.began; at(20, 0, 0); let was = b.y1;
    for (let i = 0; i < 6 * 120; i++) {
      tick(120); const mid = w.blockT - 1 / 240, u = mid - t0, edge = [0.5, 0.5 + Math.sqrt(10 / ((8 * DF.JUMP.h) / DF.JUMP.air ** 2)), 4.5, 5.1].some((e) => Math.abs(u - e) < 0.01);
      if (!edge) worst = Math.max(worst, Math.abs(DF.blockSpeed(w, b, "y", mid) - (b.y1 - was) * 120)); was = b.y1; low = Math.min(low, was);
    }
    c.slope = worst < 1e-3; c.rest = DF.blockSpeed(w, b, "y") === 0 && DF.blockSpeed(w, b, "x") === 0;
    c.went = low < -4.9; return all(c, { worst });`),
  step("on a stone", `
    const c = {}, out = {};
    for (const hz of HZ) {
      for (const when of [0.4, 0.7]) {
        const b = go([stone()])[0]; at(0, 0, 0); until(() => b.began !== null, hz); const t0 = b.began;
        until(() => w.blockT - t0 >= when - 1e-9, hz); const on = p.on === b && !p.air, from = p.y;
        tap("jump"); tick(hz); const up_ = p.vy > 0 && p.air && p.on === null; let high = p.y; run(0.4, () => { high = Math.max(high, p.y); }, hz);
        out[when + " at " + hz] = [+from.toFixed(3), +(high - from).toFixed(3)];
        c["jump at " + when + " " + hz] = on && up_ && high - from > DF.JUMP.h - 0.12;
      }
      // no jump, in the middle and near a side: down with it, never in it, up with it, and it goes again
      for (const x of [0, 1.4]) {
        const b = go([stone()])[0]; at(x, 0, 0); until(() => b.began !== null, hz); const t0 = b.began; let bad = 0, off = 0, low = 0;
        until(() => { if (stuck()) bad++; if (Math.abs(p.y - b.y1) > 1e-9 || p.on !== b) off++; low = Math.min(low, p.y); return w.blockT - t0 > 5.3; }, hz);
        out["stay " + x + " at " + hz] = { bad, off, low };
        c["stay " + x + " " + hz] = bad === 0 && off === 0 && low < -4.99 && p.y === 0 && p.state === "free" && b.began !== null && b.began > t0 + 5;
      }
      // hanging from its edge, and off it again by a press of Dodge
      const b = go([stone()])[0]; at(0, -1.2, -1.5 - p.r - 0.02); p.air = true; p.state = "air"; down("fwd");
      const took = until(() => p.hang && p.hang.b === b, hz, 0.5); still(); let bad = 0, apart = 0;
      const set = until(() => b.began !== null, hz, 0.2), t0 = b.began, y0 = p.y;
      until(() => { if (stuck()) bad++; if (p.state !== "hang") apart++; return w.blockT - t0 >= 1.3; }, hz);
      out["hang " + hz] = { took, set, bad, apart, y: p.y };
      c["hang " + hz] = took && set && bad === 0 && apart === 0 && p.y < -5 && p.hang.b === b;
      tap("dodge"); tick(hz); tick(hz); c["let go " + hz] = p.state === "air" && p.hang === null;
    }
    return all(c, out);`),
  step("between two that hold", `
    // a stone flush with still ones on both sides and behind: the rider goes down the shaft and comes up it, in no block
    const c = {}, out = {};
    for (const hz of HZ) for (const [x, z] of [[0, 0], [1.2, 0], [0.9, 0.9], [-1.25, 1.2]]) {
      const b = go([stone(), [3, 0, 0, 3, 8, 3], [-3, 0, 0, 3, 8, 3], [0, 0, 3, 9, 8, 3]])[0]; at(x, 0, z); let bad = 0, low = 0;
      until(() => b.began !== null, hz); const t0 = b.began; until(() => { if (stuck()) bad++; low = Math.min(low, p.y); return w.blockT - t0 > 5.2; }, hz);
      const k = x + "," + z + " at " + hz; out[k] = [bad, low, p.y]; c[k] = bad === 0 && low < -4.99 && p.y === 0 && !p.air;
    }
    return all(c, out);`),
  step("on its way back", `
    // the floor is 4 m down, so the stone goes into it and comes back up out of it: whoever stands there is carried up or
    // passed, with a wall close by too, and whoever rode it down is set on the floor
    const c = {}, out = {};
    for (const hz of HZ) {
      const ride = go([stone()], { floor: -4 })[0]; at(0.3, 0, 0); until(() => ride.began !== null, hz); let under = 0; run(3, () => { if (stuck()) under++; }, hz);
      c["set down " + hz] = under === 0 && p.y === -4 && p.on === null && !p.air && p.state === "free";
      for (const wall of [null, 0.2, 0.5, 0.8]) for (const x of [0, 1, 1.45, 1.6, 1.75, 1.9, 2.1]) {
        // the wall's face is that far out from the stone's side
        if (wall !== null && x + p.r > 1.5 + wall) continue;
        const b = go([stone(), ...(wall === null ? [] : [[1.5 + wall + 1, 3, 0, 2, 7, 8]]), [0, 0, 12, 4, 1, 4]], { floor: -4 })[0];
        at(0, 0, 0); until(() => b.began !== null, hz); const t0 = b.began; at(0, 0, 12); until(() => w.blockT - t0 > 2, hz); at(x, -4, 0); let bad = 0, first = null;
        until(() => { if (stuck()) { bad++; first = first || [w.blockT - t0, p.x, p.y, b.y1]; } return w.blockT - t0 > 5.3; }, hz);
        const k = "x " + x + " wall " + wall + " at " + hz; if (bad) out[k] = [bad, first];
        c[k] = bad === 0 && (p.y === 0 || p.y === -4 || p.air) && (x > 1.5 || p.y === 0);
      }
      // and a jump off it on its way up goes straight up off it, at its speed and their own
      const up_ = go([stone()])[0]; at(0.4, 0, 0); until(() => up_.began !== null, hz); const s0 = up_.began; until(() => w.blockT - s0 > 4.7, hz); tap("jump"); tick(hz); let side = 0, high = p.y;
      const leapt = p.air && p.vy > 8; until(() => { side = Math.max(side, Math.abs(p.x - 0.4)); high = Math.max(high, p.y); return !p.air; }, hz, 3);
      out["off it " + hz] = [high, side]; c["off it " + hz] = leapt && side < 1e-9 && high > 1.3;
      // in the air over it as it comes: caught, at whatever moment of the jump it comes by
      for (let i = 0; i < 12; i++) {
        const b = go([stone(), [0, 0, 12, 4, 1, 4]], { floor: -4 })[0]; at(0, 0, 0); until(() => b.began !== null, hz); const t0 = b.began; at(0, 0, 12);
        until(() => w.blockT - t0 > 4 + i * 0.05, hz); at(0.4, -4, 0); tick(hz); tap("jump"); let bad = 0; until(() => { if (stuck()) bad++; return w.blockT - t0 > 5.5; }, hz, 4);
        c["leaps " + i + " at " + hz] = bad === 0 && Math.abs(p.x - 0.4) < 1e-6 && p.y > -0.2;
      }
    }
    return all(c, out);`),
  step("under one that falls", `
    // the test world's rules: one that comes down on a player who stands under it starts them over
    const c = {};
    for (const hz of HZ) {
      const b = go([stone(), [0, 0, 12, 4, 1, 4]], { floor: -4, spawn: { x: 0, y: 0, z: 12 } })[0]; w.courses = []; w.midKill = -9; G.course = { at: null, rise: null, trap: null };
      at(0, 0, 0); until(() => b.began !== null, hz); at(0, -4, 0); const me = p; until(() => G.player !== me, hz, 2); p = G.player;
      c[hz] = p !== me && p.z === 12 && p.y === 0 && b.began === null && b.y1 === 0 && w.blockT === 0;
    }
    return all(c);`),
  step("walked past", `
    const c = {}, out = {};
    for (const hz of HZ) {
      // along a still ledge flush with its side, with part of the body over it
      const b = go([stone(), [-3.5, 0, 0, 4, 1, 20]])[0]; at(-1.75, 0, -6); down("fwd"); let off = 0;
      run(2.2, () => { if (b.began !== null) off++; }, hz); still(); out["beside " + hz] = +p.z.toFixed(1); c["beside " + hz] = off === 0 && p.z > 3 && !p.air;
      // over it, from a block before it to one behind it
      const q = go([stone(0, 0, 0, 1.6), [0, 0, -4, 3, 1, 6], [0, 0, 4, 3, 1, 6]])[0]; at(0, 0, -6); down("fwd"); down("sprint");
      until(() => p.z > -1.6, hz, 3); tap("jump"); tick(hz); const flew = p.air; until(() => !p.air, hz, 2); still();
      out["over " + hz] = +p.z.toFixed(2); c["over " + hz] = flew && p.z > 1 && p.y === 0 && q.began === null && heard.crack === 0;
    }
    return all(c, out);`),
  step("door", `
    const c = {}, out = {}, D = [0, 3, 0, 2, 3, 0.4, { kind: "door" }];
    for (const hz of HZ) {
      const b = go([D], { floor: 0 })[0]; at(0, 0, -3.4); run(0.5, null, hz);
      c["shut at 3.2 " + hz] = b.door === "real" && DF.doorShut(b) && b.began === null && b.y1 === 3 && heard.door === 0;
      at(0, 0, -3.2); tick(hz); const t0 = b.began; c["opens at 3 " + hz] = t0 !== null && !DF.doorShut(b) && heard.door === 1 && b.y1 < 3;
      until(() => w.blockT - t0 >= 0.5 - 1e-9, hz); out[hz] = b.y1; c["down " + hz] = b.y1 < 0 && b.y1 > -0.1;
      // and it stays so, with nothing more heard, after they have gone
      at(0, 0, -20); run(6, null, hz); c["stays " + hz] = b.y1 < 0 && b.dy === 0 && !DF.doorShut(b) && heard.door === 1;
      // walked through as it goes, at a sprint: never in it, and on the floor
      const d = go([D, [-3, 3, 0, 4, 3, 0.4], [3, 3, 0, 4, 3, 0.4]], { floor: 0 })[0]; at(0, 0, -7); down("fwd"); down("sprint"); let bad = 0;
      run(2, () => { if (stuck() || p.y !== 0) bad++; }, hz); still(); out["through " + hz] = [bad, +p.z.toFixed(1)]; c["through " + hz] = bad === 0 && p.z > 3 && d.began !== null;
      // over it and under it, no; held by its top as it goes, yes, and set down
      const e = go([D, [0, 7, 0, 3, 0.5, 3]], { floor: 0 })[0]; at(0, 7, 0); run(0.5, null, hz); c["4 m over " + hz] = e.began === null && p.y === 7;
      const h = go([D], { floor: 0 })[0]; at(0, 1.8, -0.2 - p.r - 0.02); p.air = true; p.state = "air"; down("fwd"); bad = 0; run(1.5, () => { if (stuck()) bad++; }, hz); still();
      c["at its top " + hz] = bad === 0 && h.began !== null && p.y === 0 && !p.air;
    }
    return all(c, out);`),
  step("fake", `
    const c = {}, F = [0, 3, 0, 2, 3, 0.4, null, { door: "fake" }];
    const b = go([F], { floor: 0 })[0]; c.kind = b.door === "fake" && DF.makeBlocks([F])[0].close === false && !("close" in DF.makeBlocks([[0, 1, 0, 1, 1, 1]])[0]) && b.mv === null && DF.doorShut(b) && DF.makeBlocks([[0, 1, 0, 1, 1, 1]])[0].door === null;
    for (const hz of HZ) {
      const f = go([F], { floor: 0 })[0], near_ = (z, s) => { at(0, 0, z); run(s, null, hz); };
      near_(-1.4, 1); c["far off " + hz] = heard.rattle === 0; near_(-1.1, 2); c["once " + hz] = heard.rattle === 1;
      near_(-4, 1); c["gone " + hz] = heard.rattle === 1; near_(-0.8, 2); c["again " + hz] = heard.rattle === 2;
      c["shut " + hz] = f.y1 === 3 && DF.doorShut(f) && heard.door === 0;
      // a start over within its 1 m: it rattles again at who still stands there, and has the field from the first
      near_(-0.8, 0.5); const n = heard.rattle; DF.blocksReset(w); c["forgets " + hz] = f.close === false; run(0.5, null, hz); c["over " + hz] = heard.rattle === n + 1;
    }
    return all(c);`),
  step("a clear line", `
    // a door opens, and a fake rattles, only for one who could see it from where they stand. The door is in a wall along x at z 0,
    // W; each case is what else stands there, where the player is and whether it should open. far_ is how far they are from it
    const c = {}, out = {}, W = [[-4, 3, 0, 6, 3, 0.4], [4, 3, 0, 6, 3, 0.4]], low = [[-4, 3, 0, 6, 3, 0.4], [4, 3, 0, 6, 3, 0.4], [0, 3, 0, 2, 1, 0.4]];
    const CASES = {
      "in front": [W, 0, -2, true], "from behind it": [W, 0, 2, true], "at an angle": [W, 2.6, -1.4, true], "along the wall": [W, 3.4, -0.7, true],
      "through a wall": [[...W, [0, 3, -1.2, 14, 3, 0.4]], 0, -2, false], "through a thin wall": [[...W, [0, 3, -1.2, 14, 3, 0.05]], 0, -2, false], "through two that meet": [[...W, [-4, 3, -1.2, 8, 3, 0.4], [4, 3, -1.2, 8, 3, 0.4]], 0, -2, false],
      "from the next room": [[...W, [1.4, 3, -3.2, 0.4, 3, 6]], 2.2, -1, false], "from the room behind": [[...W, [1.4, 3, 3.2, 0.4, 3, 6]], 2.2, 1, false],
      "round a corner": [[...W, [-2, 3, -1.2, 6, 3, 0.4]], -1.5, -2.2, false], "past the corner": [[...W, [-2, 3, -1.2, 6, 3, 0.4]], 1.6, -1.9, true],
      "over a low block": [[...W, [0, 1.3, -1.2, 14, 1.3, 0.4]], 0, -2, true], "by a post": [[...W, [0.6, 3, -1.2, 0.4, 3, 0.4]], 0.6, -2.1, true], "behind a screen": [[...W, [0, 3, -1.2, 3, 3, 0.4]], 0, -2, false] };
    for (const hz of HZ) for (const [name, [list, x, z, want]] of Object.entries(CASES)) for (const door of ["real", "fake"]) {
      const b = go([[0, 3, 0, 2, 3, 0.4, door === "real" ? { kind: "door" } : null, { door }], ...list], { floor: 0 })[0], far_ = () => DF.blockFar(b, p.x, p.z);
      // a fake asks for 1 m, so it is asked only where they are as near as that
      at(x, 0, z); const near_ = far_() <= (door === "real" ? 3 : 1); if (door === "real" && !near_) c["near " + name] = false;
      run(0.5, () => { p.x = x; p.z = z; }, hz); const got = door === "real" ? b.began !== null && heard.door === 1 : heard.rattle === 1;
      if (got !== (want && near_)) out[name + " " + door + " " + hz] = [got, +far_().toFixed(2)]; c[name + " " + door + " " + hz] = got === (want && near_); }
    // a fake close by on the other side of a thin wall is quiet, and rattles once the wall is gone, once, though the line comes and goes
    for (const hz of HZ) { const list = [[0, 3, 0, 2, 3, 0.4, null, { door: "fake" }], ...W, [0, 3, -0.4, 14, 3, 0.05]]; go(list, { floor: 0 }); at(0, 0, -1); run(0.5, null, hz); c["quiet " + hz] = heard.rattle === 0;
      const wall = w.blocks.pop(); run(0.3, null, hz); c["rattles " + hz] = heard.rattle === 1; w.blocks.push(wall); run(0.2, null, hz); w.blocks.pop(); run(0.2, null, hz); c["still once " + hz] = heard.rattle === 1; }
    // in the air: at every height of a jump, under a lintel too, where the eyes are over the door's top, and over a block that hides it from the ground
    for (const hz of HZ) for (const [name, list, high] of [["tall", W, 3], ["lintel", low, 2]]) for (let y = 0; y <= 1.3; y += 0.26) { const b = go([[0, high, 0, 2, high, 0.4, { kind: "door" }], ...list], { floor: 0 })[0]; at(0.4, y, -1.2); p.air = true; p.state = "air"; tick(hz); c[name + " at " + y.toFixed(2) + " " + hz] = b.began !== null; }
    for (const hz of HZ) { const b = go([[0, 3, 0, 2, 3, 0.4, { kind: "door" }], ...W, [0, 2, -1.2, 14, 2, 0.4]], { floor: 0 })[0]; at(0, 0, -2.2); run(0.3, null, hz); c["hidden " + hz] = b.began === null; tap("jump"); c["seen from a jump " + hz] = until(() => b.began !== null, hz, 0.6) && p.air; }
    // nobody is let out through a wall: the husk behind it sleeps on, and wakes once they come round to the door
    for (const hz of [30, 60, 120]) { const b = go([[0, 3, 0, 2, 3, 0.4, { kind: "door" }], ...W, [1.4, 3, -3.2, 0.4, 3, 6]], { floor: 0 })[0], e = DF.makeEnemy({ type: "husk", x: 0, z: 3, yaw: Math.PI, node: -1, door: 0 }); G.enemies = [e]; let woke = 0;
      at(2.2, 0, -1); down("guard"); run(3, () => { if (e.aware || e.state !== "idle") woke++; }, hz); still(); c["asleep " + hz] = woke === 0 && DF.doorShut(b); at(0, 0, -2); c["woken " + hz] = until(() => e.aware, hz, 2) && !DF.doorShut(b); }
    const bad = Object.keys(c).filter((k) => c[k] !== true); return { pass: bad.length === 0, n: Object.keys(c).length, bad, ...out };`),
  step("behind a door", `
    // a wall 16 m long with a door in its middle and a way round each end. The posted husk is 4 m behind it
    const c = {}, out = {}, list = [[0, 3, 0, 2, 3, 0.4, { kind: "door" }], [-4.5, 3, 0, 7, 3, 0.4], [4.5, 3, 0, 7, 3, 0.4]];
    const way = (e) => { const r = DF.eWorld(e).route(e.x, e.z, 0, -4, e.r); if (!r) return null; let l = 0, q = e, side = 0; for (const a of r) { l += Math.hypot(a.x - q.x, a.z - q.z); side = Math.max(side, Math.abs(a.x)); q = a; } return { l, side }; };
    for (const hz of [30, 60, 120]) {
      const b = go(list, { floor: 0 })[0], add = (x, z, yaw, door) => { const e = DF.makeEnemy({ type: "husk", x, z, yaw, node: -1, door }); G.enemies.push(e); return e; };
      G.enemies = []; const e = add(0, 4.2, Math.PI, 0), free = add(3, -5, 0); c["kept " + hz] = e.door === b && free.door === null;
      const round = way(e); c["round " + hz] = !!round && round.side > 8;
      // a sprint past it, a landing and a fight, all out of the door's reach
      let woke = 0; const watch = () => { if (e.aware || e.state !== "idle") woke++; p.hp = p.maxHp; };
      at(-6, 0, -5, Math.PI / 2); cam.yaw = Math.PI / 2; down("fwd"); down("sprint"); run(0.7, watch, hz); tap("jump"); run(1, watch, hz); still();
      at(0, 0, -4.5, Math.PI); const hp = free.hp; run(4, (i) => { watch(); if (i % 20 === 0) tap("light"); if (Math.hypot(p.x, p.z + 4.5) > 1) { p.x = 0; p.z = -4.5; } if (!free.dead) { free.x = 0; free.z = -6; } }, hz);
      DF.alertE(e, true, free); watch(); out[hz] = { woke, fought: free.aware || free.dead, hit: hp - free.hp, round };
      c["asleep " + hz] = woke === 0 && (free.aware || free.dead) && free.hp < hp && b.began === null;
      // it opens, and the husk sees them
      G.enemies = [e]; at(0, 0, -3); tick(hz); c["opened " + hz] = !DF.doorShut(b); c["woken " + hz] = until(() => e.aware, hz, 1);
      const thr = way(e); out[hz].through = thr; c["through " + hz] = !!thr && thr.side < 1.5 && thr.l < round.l;
      // and comes through it
      at(0, 0, -6); c["comes " + hz] = until(() => { p.hp = p.maxHp; return e.z < -1 && Math.abs(e.x) < 1.5; }, hz, 5);
    }
    // a spawn with no door, or none given, wakes as any other
    go([[0, 3, 30, 2, 3, 0.4]], { floor: 0 }); const a = DF.makeEnemy({ type: "husk", x: 0, z: 5, yaw: Math.PI, node: -1 }); G.enemies = [a]; at(0, 0, 0); c.plain = a.door === null && until(() => a.aware, 60, 1);
    return all(c, out);`),
  step("blows and doors", `
    // no blow goes through a wall of blocks, 0.4 m thick or 0.3, or a shut door, real or fake, either way: every class's lights and heavy, its aim, an execution, a husk's and a
    // brute's swings and a mine. Each is asked again with the way open ("open"), where it must land. The wall lies along x at z 0, the player before it and the foe behind it, both held there
    const c = {}, out = {}, side = [[-4, 3, 0, 6, 3, 0.4], [4, 3, 0, 6, 3, 0.4]], far_ = [0, 1, 20, 4, 1, 4], near0 = DF.DOOR.near;
    const WALLS = { wall: [[0, 3, 0, 14, 3, 0.4]], thin: [[0, 3, 0, 14, 3, 0.3]], real: [[0, 3, 0, 2, 3, 0.4, { kind: "door" }], ...side], fake: [[0, 3, 0, 2, 3, 0.4, null, { door: "fake" }], ...side], open: [far_] };
    const put = (list, cls = "tanker", type = "husk", gap = 0.2) => { go(list, { floor: 0 }); DF.setClass(cls); p = G.player; p.maxHp = p.hp = 9999; G.mines = []; G.projs = []; const e = DF.makeEnemy({ type, x: 0, z: 0, yaw: Math.PI, node: -1, lv: 0 }); e.hp = e.maxHp = 9999; G.enemies = [e]; e.hz0 = gap + e.r + 0.02; e.z = e.hz0; at(0, 0, -0.2 - p.r - 0.02, 0); return e; };
    // both stay where they are, the foe asleep unless it swings
    const hold = (e, z = p.z) => () => { p.x = 0; p.z = z; p.yaw = cam.yaw = 0; e.x = 0; e.z = e.hz0; };
    // a real door is kept from opening, to be asked shut
    DF.DOOR.near = -1;
    try { for (const [name, list] of Object.entries(WALLS)) { const open = name === "open", said = (k, hit) => { c[k + " " + name] = hit === open; };
      for (const cls of Object.keys(DF.CLASSES)) for (const act of ["light", "heavy"]) { const e = put(list, cls), still_ = hold(e), hp = e.hp; let n = 0; run(2, () => { still_(); e.aware = false; e.state = "idle"; e.posture = 0; if (n++ % 12 === 0 && n < 100) tap(act); }); said(cls + " " + act, e.hp < hp); }
      { const e = put(list), a = DF.aimYaw(0.8); out["aim " + name] = a; said("aim", Math.abs(a) < 1e-6); if (!open) c["aim kept " + name] = a === 0.8;
        e.state = "stagger"; e.t = 0; e.dur = 99; said("execution asked", DF.nearestStaggered() === e); tap("light"); let ex = false; const still_ = hold(e); run(0.3, () => { if (p.state === "execute") ex = true; else still_(); }); said("executed", ex); }
      for (const type of ["husk", "brute"]) for (const [k, atk] of Object.entries(DF.EDEF[type].atks)) { const e = put(list, "tanker", type), still_ = hold(e), hp = p.hp; e.aware = true; e.atk = atk; e.state = "wind"; e.t = 0; run(atk.wind + atk.act + 0.1, () => { still_(); e.yaw = Math.PI; }); said(type + " " + k, p.hp < hp); }
      { const e = put(list), still_ = hold(e, -3); DF.plantMine(0, -0.25, 0); run(1.2, still_); said("mine", G.mines.length === 0); }
      { put(list); G.enemies = []; const a = DF.plantMine(0, -1, 0), b = DF.plantMine(0, 1, 0); said("wire", a.links.length === 1); a.links = []; b.links = []; DF.boomMine(a); run(0.5); said("chain", G.mines.length === 0); }
    } } finally { DF.DOOR.near = near0; }
    const bad = Object.keys(c).filter((k) => c[k] !== true); return { pass: bad.length === 0, n: Object.keys(c).length, bad, ...out };`),
  step("blows past blocks", `
    // where a block stands by the two but not between them a blow lands as on the flat, both ways: over a low one, up at a ledge and down from it, on a step just over or under, round a corner with half
    // the body out, and pressed close together by one. Each case is the blocks, the player's x, y, z, the foe's x, z and level, and whether the foe's swing lands too (its band is its own height)
    const c = {}, out = {}, CASES = {
      "over a low block": [[[0, 1.3, 0, 8, 1.3, 0.4]], 0, 0, -0.67, 0, 0.72, 0, true], "over a lip": [[[0, 0.35, 0, 8, 0.35, 0.4]], 0, 0, -0.67, 0, 0.72, 0, true], "over 1.5 m": [[[0, 1.5, 0, 8, 1.5, 0.4]], 0, 0, -0.67, 0, 0.72, 0, true],
      "up at a ledge": [[[0, 2, 2, 8, 2, 4]], 0, 0, -0.47, 0, 0.5, 2, false], "up at a ledge, further in": [[[0, 2, 2, 8, 2, 4]], 0, 0, -0.47, 0, 1.5, 2, false], "up at 2.2 m, further in": [[[0, 2.2, 2, 8, 2.2, 4]], 0, 0, -0.47, 0, 1.9, 2.2, false], "up at 1.3 m": [[[0, 1.3, 2, 8, 1.3, 4]], 0, 0, -0.47, 0, 1.4, 1.3, false],
      "down from 1.3 m": [[[0, 1.3, -2, 8, 1.3, 4]], 0, 1.3, -0.3, 0, 0.52, 0, true], "down from 1.3 m, further in": [[[0, 1.3, -2, 8, 1.3, 4]], 0, 1.3, -1.2, 0, 0.52, 0, true], "down from 1.7 m": [[[0, 1.7, -2, 8, 1.7, 4]], 0, 1.7, -0.9, 0, 0.52, 0, true],
      "a step up": [[[0, 0.3, 2, 8, 0.3, 4]], 0, 0, -0.1, 0, 0.9, 0.3, true], "a step down": [[[0, 0.3, -2, 8, 0.3, 4]], 0, 0.3, -0.1, 0, 0.9, 0, true],
      "half out from a corner": [[[-2, 3, 0, 4, 3, 0.4]], -0.05, 0, -0.67, -0.05, 0.72, 0, true], "half out, aside": [[[-2, 3, 0, 4, 3, 0.4]], 0.6, 0, -0.67, -0.2, 0.72, 0, true], "half out, thick": [[[-2, 3, 2, 4, 3, 4]], -0.2, 0, -0.47, 0.52, 0.6, 0, true], "half out, the player": [[[-2, 3, 0, 4, 3, 0.4]], -0.2, 0, -0.67, 0.5, 0.72, 0, true],
      "pressed, along a wall": [[[-2, 3, 0, 4, 3, 8]], 0.46, 0, -0.5, 0.51, 0.46, 0, true], "pressed, at a corner": [[[-2, 3, 2, 4, 3, 4]], -0.1, 0, -0.46, 0.52, 0.2, 0, true], "pressed, over a lip's edge": [[[0.3, 0.35, 0, 0.6, 0.35, 3]], -0.2, 0, -0.5, 0.1, 0.4, 0.35, true],
      "under a slab": [[[0, 3, 0, 8, 0.9, 8]], 0, 0, -0.5, 0, 0.6, 0, true] };
    for (const [name, [list, x, y, z, ex, ez, lv, back]] of Object.entries(CASES)) for (const type of ["husk", "brute"]) { const k = name + " " + type;
      const put = () => { go(list, { floor: 0 }); const e = DF.makeEnemy({ type, x: ex, z: ez, yaw: 0, node: -1, lv }); e.hp = e.maxHp = 9999; G.enemies = [e]; at(x, y, z, Math.atan2(ex - x, ez - z)); p.on = DF.supportAt(w, x, z, y).b; return e; };
      const held_ = (e) => () => { p.x = x; p.z = z; p.y = y; p.air = false; p.vy = 0; p.yaw = cam.yaw = Math.atan2(ex - x, ez - z); e.x = ex; e.z = ez; e.lv = lv; };
      const e = put(), a = Math.atan2(ex - x, ez - z), keep = held_(e), hp = e.hp; c["aim " + k] = near(DF.aimYaw(a + 0.5), a); e.state = "stagger"; e.t = 0; e.dur = 99; c["execution " + k] = DF.nearestStaggered() === e;
      e.state = "idle"; run(1, (i) => { keep(); e.aware = false; e.state = "idle"; if (i % 12 === 0) tap("light"); }); c["hits " + k] = e.hp < hp;
      // the Sapper's heavy goes off ahead of them: over a low block as far off as ever
      if (name.startsWith("over ") && type === "husk") { const q = put(); DF.setClass("sapper"); p = G.player; const keep_ = held_(q), was = q.hp; tap("heavy"); run(1, () => { keep_(); q.aware = false; q.state = "idle"; }); c["sapper heavy " + k] = q.hp < was; DF.setClass("tanker"); p = G.player; }
      if (!back) continue; const f = put(), keep_ = held_(f), was = p.hp, atk = Object.values(DF.EDEF[type].atks)[0]; f.aware = true; f.atk = atk; f.state = "wind"; f.t = 0; run(atk.wind + atk.act + 0.1, () => { keep_(); f.yaw = Math.atan2(x - ex, z - ez); }); c["is hit " + k] = p.hp < was; }
    const bad = Object.keys(c).filter((k) => c[k] !== true); return { pass: bad.length === 0, n: Object.keys(c).length, bad, ...out };`),
  step("starts over", `
    const c = {}, b = go([stone(0, -10), [0, 0, 0, 14, 1, 14], [0, 3, 0, 2, 3, 0.4, { kind: "door" }], stone(0, 10)]), [s, , d, s2] = b;
    const L = () => DF.levelOf(w, 0), shut = L(), f0 = shut.fieldAt(0, 0);
    at(0, 0, -10); until(() => s.began !== null); at(0, 0, -2); run(0.8); const open = L();
    c.moved = s.y1 < 0 && d.y1 < 0 && s2.y1 === 0; c.opened = open !== shut && open.fieldAt(0, 0) > 1 && f0 < 0.3;
    at(0, 0, -6); DF.blocksReset(w); const again = L();
    c.up = s.y1 === 0 && s.began === null && s.dy === 0 && d.y1 === 3 && d.y0 === 0 && d.began === null && DF.doorShut(d) && d.dy === 0 && w.blockT === 0;
    c.field = again !== open && Math.abs(again.fieldAt(0, 0) - f0) < 1e-9;
    // the field is kept while no door changes, whatever the stones do
    at(0, 0, 10); run(1); c.kept = s2.began !== null && L() === again; DF.blocksReset(w); c.same = L() === again;
    // and both work again
    at(0, 0, -2); run(0.8); c.again = d.y1 < 0 && L() !== again;
    return all(c);`),
  step("pause", `
    const b = go([stone(), [0, 3, 3, 2, 3, 0.4, { kind: "door" }]]); at(0, 0, 0); run(0.75); const snap = () => JSON.stringify([w.blockT, b, p.x, p.y, p.z]), was = snap();
    G.manual = false; DF.show("pause"); await new Promise((r) => setTimeout(r, 1000)); const is = snap(); G.manual = true; DF.show("play"); run(0.1);
    return { pass: was === is && snap() !== was && b[0].y1 < 0 };`),
  // two stones side by side, the one on the left set off a moment ago and not yet gone
  { ...step("look at the stones", `
    const b = go([[0, 0, -5, 8, 1, 4], stone(2.6, 0), stone(-2.6, 0), [0, 0, 5, 8, 1, 4]]); at(0, 0, -4.2, 0); cam.pitch = 0.6; run(0.1); b[1].began = w.blockT; run(0.35);
    for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: b[1].y1 === 0 && b[1].began !== null && b[2].began === null };`, "t71-stones"), wait: 1500 },
  // a real door and a fake, side by side in a wall, from further off than opens one
  { ...step("look at the doors", `
    const b = go([[-2, 3, 0, 2, 3, 0.4, { kind: "door" }], [2, 3, 0, 2, 3, 0.4, null, { door: "fake" }], [0, 3, 0, 2, 3, 0.4], [-5, 3, 0, 4, 3, 0.4], [5, 3, 0, 4, 3, 0.4]], { floor: 0 }); at(0, 0, -4.5, 0); cam.pitch = 0.15; run(0.2);
    for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: DF.doorShut(b[0]) && DF.doorShut(b[1]) };`, "t71-doors"), wait: 1500 },
];
