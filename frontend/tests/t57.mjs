// The jump: height, length, steering, late and early presses, falls, edges,
// lips, heads, noise, water, riding, and fights that do not change by it
// (docs/notes/height.md).
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t57.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep: one step, and a whole flight
const K = `
  const J = DF.JUMP, GRAV = (8 * J.h) / J.air ** 2, HZ = [30, 60, 120], IDS = Object.keys(DF.CLASSES);
  const step = (hz = 60) => run(1 / hz, null, hz), still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  // from a step before landing: seconds until the feet are back at the height y
  const until = (y, vy, to) => (vy + Math.sqrt(vy * vy + 2 * GRAV * (y - to))) / GRAV;
  // steps until the player is down (or n are out), each(i) before every one; the steps taken
  const fly = (hz, each, n = 600) => { let i = 0; do { if (each) each(i); step(hz); i++; } while (p.air && i < n); return i; };
`;
const step = (name, body) => jstep(name, K + body);

export default [
  step("height and length", `
    world([]); const out = {}, c = {};
    const jump = (hz, id, sprint) => { still(); DF.setClass(id); at(0, 0, -30); if (sprint) { down("fwd"); down("sprint"); } run(1.5, null, hz);
      const z0 = p.z; let top = 0, len = 0, was; tap("jump");
      fly(hz, () => { top = Math.max(top, p.y); was = [p.z, p.y, p.vy, p.vz]; });
      len = was[0] + was[3] * until(was[1], was[2], 0) - z0; still(); return [top, len]; };
    const up_ = HZ.map((hz) => jump(hz, "tanker", false)[0]), far = HZ.map((hz) => jump(hz, "tanker", true)), fast = HZ.map((hz) => jump(hz, "ranger", true));
    const agree = (l) => Math.max(...l) - Math.min(...l) < 0.02;
    c.top = up_.every((h) => near(h, 1.3, 0.02)) && far.every(([h]) => near(h, 1.3, 0.02)) && agree(up_);
    c.length = far.every(([, l]) => near(l, 7.2 * 0.7, 0.02)) && agree(far.map((f) => f[1]));
    c.fastest = fast.every(([, l]) => near(l, 8.8 * 0.7, 0.02)) && agree(fast.map((f) => f[1])) && Math.max(...IDS.map((id) => DF.CLASSES[id].run)) === 8.8;
    return all(c, { up_, far, fast });`),
  step("one press, one jump", `
    world([]); const c = {}; let n = 0, was = false; const count = () => { if (p.air && !was) n++; was = p.air; };
    const key = (type, repeat) => dispatchEvent(new KeyboardEvent(type, { code: DF.BIND.jump, repeat }));
    key("keydown", false); run(3, (i) => { count(); if (i) key("keydown", true); }); count(); key("keyup", false); c.held = n === 1 && !p.air && p.y === 0;
    // two updates in one frame see one press
    n = 0; tap("jump"); DF.update(1 / 60); count(); DF.update(1 / 60); count(); for (const k in DF.taps) DF.taps[k] = false; run(1.5, count); c.twoInAFrame = n === 1;
    // one pressed while a hit holds the world still is kept, through the frame loop itself
    const frames = async (k) => { for (let i = 0; i < k; i++) await new Promise((ok) => requestAnimationFrame(ok)); };
    G.hitstop = 9; G.manual = false; key("keydown", false); await frames(3); c.stopped = !p.air && p.jumpT > 0; key("keyup", false); G.hitstop = 0; for (let i = 0; i < 20 && !p.air; i++) await frames(1); c.keptPress = p.air; G.manual = true; run(1.5);
    // with the switch off there is none, and Space dodges
    DF.setJump(false); tap("dodge"); run(0.1); c.off = !p.air && p.state === "dodge"; run(1); DF.setJump(true);
    return all(c, { n });`),
  step("late and early", `
    const c = {}, top = 3;
    // off the edge at z 0, then the press n steps after the ground went
    const late = (n, hz = 100) => { world([[0, top, -10, 10, 1, 20]]); DF.setClass("tanker"); at(0, top, -2); down("fwd"); let i = 0; while (!p.air && i++ < 400) step(hz); run((n - 1) / hz, null, hz); const y = p.y; tap("jump"); step(hz); const r = p.vy > 0 && p.y > y; still(); return r; };
    c.late = late(8) && late(1); c.tooLate = !late(13); c.late30 = late(1, 30) && late(2, 30) && !late(4, 30); c.late60 = late(1, 60) && late(5, 60) && !late(8, 60);
    // down from 2 m: the press n steps before the one that lands
    const early = (n, h) => { world([]); const drop = () => { at(0, 2, 0); step(h); }; drop(); const N = fly(h); drop(); let hop = false; run((N + 8) / h, (i) => { if (i === N - n) tap("jump"); hop = hop || p.vy > 0; }, h); return hop; };
    c.early = early(8, 100) && early(2, 30) && early(4, 60); c.tooEarly = !early(20, 100) && !early(6, 30) && !early(12, 60);
    return all(c);`),
  step("in the air", `
    world([]); const c = {}; DF.setClass("tanker");
    const ready = () => { still(); at(0, 0, 0); p.state = "free"; p.buf = null; p.focus = 100; p.tool = 2; p.heals = 3; p.hp = 50; G.mines = []; G.projs = []; };
    const top = () => { tap("jump"); run(0.35); };
    for (const id of IDS) { DF.setClass(id); for (const a of ["light", "heavy", "dodge", "guard", "tool", "special", "heal"]) {
      ready(); top(); tap(a); if (a === "guard") down(a); let held = p.state === "air"; run(0.2, () => { held = held && p.state === "air"; });
      c[id + " " + a] = held && p.state === "air" && p.focus === 100 && p.tool === 2 && p.heals === 3 && p.hp === 50 && !G.ward && !G.mines.length; run(1); still(); run(1); } }
    // pressed 0.2 s before landing, it fires on landing
    DF.setClass("tanker"); ready(); tap("jump"); const N = fly(60); ready(); tap("jump"); let at_ = null;
    run((N + 4) / 60, (i) => { if (i === N - 12) tap("light"); if (p.state === "attack" && at_ === null) at_ = [i - N, p.air, p.move]; });
    c.lands = !!at_ && at_[0] >= 0 && at_[1] === false && at_[2] === "t1"; run(1);
    // a jump and another press both fresh on landing: the later one wins
    const both = (a, b) => { ready(); tap("jump"); let got = null; run((N + 3) / 60, (i) => { if (i === N - 5) tap(a); if (i === N - 3) tap(b); if (i > N && !got && (p.state === "attack" || p.vy > 0)) got = p.state; }); const s = got || (p.vy > 0 ? "air" : p.state); run(2); return s; };
    c.lightLast = both("jump", "light") === "attack"; c.jumpLast = both("light", "jump") === "air";
    return all(c, { N, at_ });`),
  step("from a tail and a recovery", `
    const c = {}; const swing = () => { still(); world([]); DF.setClass("tanker"); p = G.player; tap("light"); step(); }, m = DF.MOVES.t1;
    // pressed in the wind-up it waits for the recovery, where a dodge is allowed too
    swing(); let first = null, acted = true; run(m.wind + m.act - 0.2); tap("jump"); run(0.6, () => { if (p.air && first === null) first = p.state; if (!p.air && first === null) acted = acted && p.state === "attack"; }); c.recovery = first === "air" && acted;
    swing(); step(); tap("jump"); step(); c.notAtOnce = !p.air && p.state === "attack"; run(1.5);
    world([]); tap("dodge"); let n = 0; while (p.state !== "dtail" && n++ < 60) step(); tap("jump"); step(); c.tail = n < 40 && p.air && p.state === "air"; run(1.5);
    // off an edge in a dodge: a fall at once, what is left of its invulnerability with it
    world([[0, 10, -10, 10, 1, 20]]); DF.setClass("mage"); p = G.player; at(0, 10, -0.1); down("fwd"); tap("dodge"); step(); step(); c.dodge = p.air && p.state === "air" && p.iframe > 0.05; still();
    // and every class and state of a jump can be drawn
    for (const id of IDS) { world([]); DF.setClass(id); tap("jump"); run(0.2); DF.render(); } c.drawn = p.air; run(1);
    return all(c, { n });`),
  step("steer", `
    world([]); DF.setClass("tanker"); const c = {}, walk = p.cls.walk, v = () => Math.hypot(p.vx, p.vz);
    const go = (sprint) => { still(); at(0, 0, -20); p.vx = p.vz = 0; if (sprint) { down("fwd"); down("sprint"); run(1.5); } };
    go(true); tap("jump"); step(); still(); const v0 = [p.vx, p.vz]; c.free = v0[1] > 7; fly(60, () => { if (p.air) c.free = c.free && p.vx === v0[0] && p.vz === v0[1]; });
    go(false); let most = 0; tap("jump"); down("fwd"); fly(60, () => { most = Math.max(most, v()); }); c.standing = most <= walk + 1e-9 && most > 4;
    go(true); tap("jump"); step(); still(); down("back"); let was = v(), never = true; fly(60, () => { if (p.air) { never = never && v() <= was + 1e-9; was = v(); } }); c.back = never && was < 1.5;
    // steered, it ends at the same place at any rate
    const side = HZ.map((hz) => { go(true); run(0.5, null, hz); const x0 = p.x, z0 = p.z; tap("jump"); up("fwd"); down("right"); run(0.6, null, hz); const q = [p.x - x0, p.z - z0]; run(1); return q; });
    c.rates = side.every((q) => near(q[0], side[2][0], 0.02) && near(q[1], side[2][1], 0.02)); c.bends = Math.abs(side[0][0]) > 1; still();
    return all(c, { most, side });`),
  step("dodging off an edge", `
    const bad = []; let far = 0, tried = 0;
    for (const id of IDS) for (const hz of [30, 60]) for (const back of [0.05, 0.6, 1.3, 2.4]) for (const wait of [1, 3, Math.floor(0.09 * hz), 0]) {
      world([[0, 10, -10, 10, 1, 20]], { half: 60 }); DF.setClass(id); p = G.player; const run_ = p.cls.run; at(0, 10, -back); down("fwd"); tap("dodge");
      let n = 0, left = 0, fastest = 0, z = null; for (let i = 0; i < 120 * (hz / 30); i++) { const was = p.air, pz = p.z, px = p.x, py = p.y, pvy = p.vy, pvz = p.vz; if (p.air && ++n === wait) tap("jump"); step(hz);
        if (was && p.air) fastest = Math.max(fastest, Math.hypot(p.x - px, p.z - pz) * hz); if (p.air) left = 1;
        if (wait && was && pvy < 0 && n > wait && py >= 10 && p.y < 10) { z = pz + pvz * until(py, pvy, 10); break; } if (left && !p.air) break; }
      still(); tried++; if (z !== null) far = Math.max(far, z - run_ * 0.8);
      if (!left && back < 2 || fastest > run_ + 1e-6 || (z !== null && z > run_ * 0.8 + 0.5)) bad.push([id, hz, back, wait, left, fastest, z]); }
    return { pass: !bad.length && far > 0, tried, far, bad: bad.slice(0, 6) };`),
  step("a knock off the ground", `
    // off the ground nobody goes faster than their sprint, a knock included; on it a knock is as ever
    const c = {}, out = {}; let quick = 0;
    const go = (hz, each) => { let i = 0; while (i++ < 400) { const air = p.air, x = p.x, z = p.z; if (each) each(i); step(hz); if (air) quick = Math.max(quick, Math.hypot(p.x - x, p.z - z) * hz - p.cls.run); if (air && !p.air) return; } };
    for (const id of ["tanker", "ranger"]) for (const hz of HZ) { const key = id + hz, C = DF.CLASSES[id];
      // shoved off an edge while hit
      world([[0, 20, -10, 10, 1, 20]], { ceil: 60 }); DF.setClass(id); p = G.player; at(0, 20, -0.3); DF.hurtPlayer(5, null, { px: 0, pz: -3, kb: 14 }); G.hitstop = 0; const s0 = p.z; step(hz); const shove = (p.z - s0) * hz; let off = false; for (let i = 0; i < hz && !off; i++) { step(hz); off = p.air; } off = off && Math.hypot(p.kx, p.kz) <= C.run + 1e-6; const z0 = p.z; go(hz); c["shoved " + key] = off && shove > 8 && p.y === 0 && p.z - z0 > 0.3;
      // in mid-jump and as it starts, along the flight, against it and across
      const jump = (kx, kz, n) => { still(); world([], { half: 60 }); at(0, 0, -30); down("fwd"); down("sprint"); run(1.5, null, hz); const x = p.x, z = p.z; if (n === 0) { p.kx = kx; p.kz = kz; } tap("jump"); step(hz); go(hz, (i) => { if (i === n) { p.kx = kx; p.kz = kz; } }); still(); return [p.x - x, p.z - z]; };
      const plain = jump(0, 0, 99)[1], along = [0, 5].map((n) => jump(0, 16, n)[1]), against = jump(0, -16, 5)[1], across = jump(16, 0, 5); out[key] = [plain, along, against, across];
      c["along " + key] = along.every((l) => l <= C.run * (J.air + 1 / hz) + 1e-6 && l >= plain - 0.05); c["against " + key] = against < plain - 1.2; c["across " + key] = across[0] > 0.5 && across[1] < plain; }
    // off a moving block the block's own speed is on top, and a knock adds nothing to that either
    world([[0, 4, 0, 6, 1, 6, { ax: "z", amp: 2, per: 4, ph: 0 }]]); DF.setClass("tanker"); p = G.player; at(0, 4, -2.5); down("fwd"); down("sprint"); run(0.3); const vb = w.blocks[0].dz * 60; p.kz = 16; tap("jump"); step(); let most = 0; fly(60, () => { const z = p.z; most = Math.max(most, p.vz + p.kz); }); still();
    c.moving = vb > 2.5 && near(most, p.cls.run + vb, 0.1); c.quick = quick <= 1e-6; return all(c, { out, most, vb, quick });`),
  step("lunges stay", `
    const bad = [], swing = (id) => Object.assign(p, { state: "attack", move: id, t: 0, aim: 0, hitSet: new Set(), arcDone: false, atk: 1, buf: null }); let n = 0;
    for (const id of IDS) { const C = DF.CLASSES[id], ids = new Set([C.heavy, C.dash, "trush"]); for (let m = C.chain; m && !ids.has("c" + m); m = DF.MOVES[m].next) { if (ids.has(m)) break; ids.add(m); }
      for (const m of ids) for (const hz of [30, 60]) { world([[0, 5, -10, 10, 1, 20]]); DF.setClass(id); p = G.player; at(0, 5, -0.5); swing(m); let off = false; run(1.6, () => { off = off || p.air; }, hz); n++;
        if (off || p.y !== 5 || p.on !== w.blocks[0] || p.z > 0.21 || (DF.MOVES[m].lunge > 1.5 && p.z < 0)) bad.push([id, m, hz, p.y, p.z]); } }
    // through the controls: the whole chain and the heavy
    for (const id of IDS) { world([[0, 5, -10, 10, 1, 20]]); DF.setClass(id); p = G.player; at(0, 5, -0.5); run(3, (i) => { if (i % 12 === 0) tap("light"); }); run(1); tap("heavy"); run(1.5); if (p.air || p.y !== 5) bad.push([id, "controls", p.y, p.z]); }
    // a lip is no edge: the rush goes down it and up it
    world([[0, 0.3, 0, 10, 0.3, 4]]); DF.setClass("tanker"); p = G.player; at(0, 0, -5); swing("trush"); const ys = new Set(); run(1, () => ys.add(p.y));
    const lip = p.z > 2 && ys.has(0.3) && p.y === 0 && !p.air;
    return { pass: !bad.length && lip, n, lip, z: p.z, bad: bad.slice(0, 8) };`),
  step("thin floors", `
    const bad = []; let fastest = 0;
    for (const hz of HZ) for (const vx of [0, 8.8]) { world([[0, 1, 0, 60, 0.2, 60]], { ceil: 100 }); at(-5, 60, 0); p.vx = vx; let low = 99; fly(hz, () => { fastest = Math.max(fastest, -p.vy); low = Math.min(low, p.y); }, 2000); if (p.y !== 1 || low < 1 || p.on !== w.blocks[0] || p.state !== "free") bad.push([hz, vx, p.y, low]); }
    return { pass: !bad.length && fastest <= 25 && fastest > 24.9, fastest, bad };`),
  step("a fall off a held body", `
    const c = {}, put = () => { world([[0, 20, -10, 10, 1, 20]], { ceil: 60 }); DF.setClass("tanker"); p = G.player; at(0, 20, -0.3); p.hp = 60; };
    const watch = (name, n) => { let fell = false, kept = true, next = null; for (let i = 0; i < n && !next; i++) { step(); if (p.state === name) { if (p.air && p.y < 20) fell = true; } else next = p.state; } return { fell, next, y: p.y, air: p.air }; };
    put(); DF.hurtPlayer(5, null, { px: 0, pz: -3, kb: 14 }); c.hit = p.state === "hit"; const hit = watch("hit", 60); c.hitFalls = hit.fell && hit.next === "air" && hit.air && hit.y < 19.5;
    put(); tap("heal"); step(); c.heal = p.state === "heal"; p.kz = 14; const heal = watch("heal", 90); c.healFalls = heal.fell && heal.next === "air" && heal.air && p.heals === 2;
    // the dead fall too, and come to rest on what is below
    put(); p.kz = 14; run(0.2); DF.playerDie(); G.state = "play"; run(3); c.dead = p.state === "dead" && p.y === 0 && !p.air;
    // and one held: dropped once let go, never left floating (its holder stands on the block, at its level)
    put(); const e = { state: "hold", dead: false, x: 0, z: 2, lv: 20, def: { top: 1.9, atks: {} } }; c.grab = DF.grabPlayer(e, { dps: 0, tx: 0, tz: 3, speed: 6 }); let low = 99; run(1, () => { low = Math.min(low, p.y); }); c.held = p.state === "held" && p.y < 20 && p.z > 1; run(4); c.letGo = p.state === "free" && p.y === 0 && !p.air;
    return all(c, { hit, heal });`),
  step("steps and heads", `
    const c = {}, walk = (h) => { world([[0, h, 2, 8, h, 2]]); DF.setClass("tanker"); p = G.player; at(0, 0, 0); down("fwd"); let air = false, y = 0; run(1.5, () => { air = air || p.air; y = Math.max(y, p.y); }); still(); return { air, y, z: p.z }; };
    const a = walk(0.3), b = walk(0.4), d = walk(0.35); c.lip = !a.air && a.y === 0.3 && a.z > 3.5 && p !== null; c.wall = !b.air && b.y === 0 && near(b.z, 1 - p.r); c.most = d.y === 0.35 && !d.air;
    // under a slab a lip is walked over only where there is room over it
    world([[0, 0.3, 2, 8, 0.3, 2], [0, 3, 2, 8, 1, 2]]); at(0, 0, 0); down("fwd"); run(1.5); c.low = p.y === 0 && p.z < 1; still();
    world([[0, 0.3, 2, 8, 0.3, 2], [0, 3.2, 2, 8, 1, 2]]); at(0, 0, 0); down("fwd"); let over = false; run(1.5, () => { over = over || p.y === 0.3; }); c.room = over && p.z > 3.5; still();
    for (const hz of HZ) { world([[0, 3, 0, 6, 0.6, 6]]); at(0, 0, 0); tap("jump"); let top = 0; const n = fly(hz, () => { top = Math.max(top, p.y); }); c["head" + hz] = near(top, 0.6, 0.001) && p.y === 0 && n / hz < 0.6; }
    // a gap too narrow for the body is walked over and landed on, and one with room is not
    const gap = (g, hop) => { world([[0, 3, -5 - g / 2, 8, 3, 10], [0, 3, 5 + g / 2, 8, 3, 10]]); if (hop) { at(0, 4.5, 0); run(1); } else { at(0, 3, -2); down("fwd"); run(0.8); still(); } return p.y; };
    c.narrow = [0.3, 0.6, 0.85].every((g) => gap(g) === 3 && gap(g, true) === 3); c.wide = gap(0.95, true) === 0;
    // walking slowly off an edge the body is eased out, never thrown
    let most = 0; world([[0, 3, -5, 8, 3, 10]]); at(0, 3, 0.15); p.vz = 0; for (let i = 0; i < 60; i++) { if (i < 4) p.vz = 1; const z = p.z; step(); most = Math.max(most, p.z - z); } c.eased = p.y === 0 && most < 0.06;
    // a wall of 1.2 m is jumped onto from against it, and it stops a run
    world([[0, 1.2, 3, 8, 1.2, 4]]); at(0, 0, 0); down("fwd"); run(1); const z0 = p.z; tap("jump"); run(1); c.up = near(z0, 1 - p.r) && p.y === 1.2 && p.on === w.blocks[0]; still();
    return all(c, { a, b, most });`),
  step("noise", `
    const husk = () => { const e = DF.makeEnemy({ type: "husk", x: 0, z: 6, yaw: 0, node: -1 }); G.enemies = [e]; return e; }, c = {};
    world([]); DF.setClass("tanker"); p = G.player; at(-1, 0, 0, Math.PI / 2); let e = husk(); down("fwd"); run(0.4); still(); run(0.3); c.walk = !e.aware; at(0, 0, 0); tap("jump"); run(0.5); c.flight = !e.aware && p.air; run(0.4); c.landing = e.aware && !p.air;
    const fall = (h) => { world([[-3, h, 0, 6, h, 4]]); at(-0.5, h, 0, Math.PI / 2); e = husk(); down("fwd"); run(0.25); still(); run(1); return [e.aware, p.y, Math.hypot(e.x - p.x, e.z - p.z)]; };
    const low = fall(0.9), high = fall(1.1); c.low = !low[0] && low[1] === 0 && low[2] < 7.5; c.high = high[0] && high[1] === 0;
    return all(c, { low, high });`),
  step("not now", `
    const c = {}, e = { state: "hold", dead: false, x: 1, z: 0, def: { atks: {} } };
    const never = (set, s = 0.25) => { world([]); DF.setClass("tanker"); p = G.player; at(0, 0, 0); set(); const st = p.state; let off = false, held = true; run(s, () => { tap("jump"); off = off || p.air; held = held && p.state === st; }); return held && !off && !p.air; };
    c.root = never(() => { p.root = 1; p.rootBy = e; }); c.held = never(() => DF.grabPlayer(e, { dps: 0, tx: 0, tz: 0, speed: 0 }));
    c.hit = never(() => { p.state = "hit"; p.t = 0; }); c.gbreak = never(() => { p.state = "gbreak"; p.t = 0; }, 0.9); c.mend = never(() => { DF.setClass("healer"); p.state = "mend"; p.t = 0; }, 0.5);
    c.guard = never(() => { down("guard"); step(); }); still();
    // at a plaque: not while it is read, nor by a press made as it closes
    DF.enterHub(); DF.show("play"); p = G.player; const q = G.world.plaques[0], f = DF.plaqueFront(q, 1.6); p.x = f.x; p.z = f.z; cam.yaw = p.yaw = Math.atan2(q.x - p.x, q.z - p.z); DF.openPlaque(q); let up_ = false, n = 0;
    run(0.8, () => { tap("jump"); up_ = up_ || p.air; }); c.reading = p.state === "inspect" && !up_; tap("interact"); step();
    while (p.state === "inspect" && n++ < 120) { tap("jump"); step(); up_ = up_ || p.air; } run(0.6, () => { up_ = up_ || p.air; }); c.closing = p.state === "free" && !up_ && n > 5;
    // and the press that opens it is not a jump later
    tap("interact"); tap("jump"); step(); c.opening = p.state === "inspect" && !p.air; DF.closePlaque(true); run(0.5, () => { up_ = up_ || p.air; }); c.after = !up_;
    tap("jump"); step(); c.then = p.air; run(1);
    // nor one made with the press that opens the ledger, in a frame of two updates
    const l = G.world.lectern; let spot = null; for (let a = 0; a < 6.3 && !spot; a += 0.2) { const x = l.x + Math.sin(a) * 1.8, z = l.z + Math.cos(a) * 1.8; if (G.world.fieldAt(x, z) > 0.6) spot = [x, z]; }
    at(spot[0], 0, spot[1], Math.atan2(l.x - spot[0], l.z - spot[1])); p.jumpT = 0.2; tap("interact"); tap("jump"); DF.update(1 / 60); const book = G.state; DF.update(1 / 60); for (const k in DF.taps) DF.taps[k] = false;
    c.book = book === "ledger" && !p.air; DF.show("play"); run(0.4, () => { c.book = c.book && !p.air; });
    return all(c, { n });`),
  step("water", `
    DF.newRun(2, "sewer"); DF.show("play"); DF.setClass("tanker"); p = G.player; w = G.world; G.enemies = []; w.spawns = []; const c = {}, dirs = [...Array(16)].map((_, i) => (i * Math.PI) / 8);
    const line = (from, to, ok) => { for (let x = w.minX + 1; x < w.minX + w.W; x += 1.5) for (let z = w.minZ + 1; z < w.minZ + w.H; z += 1.5) for (const a of dirs) { let good = true; for (let d = from; d <= to && good; d += 0.25) { const qx = x + Math.sin(a) * d, qz = z + Math.cos(a) * d; good = w.fieldAt(qx, qz) > 0.8 && ok(w.waterAt(qx, qz), d); } if (good) return [x, z, a]; } return null; };
    const wet = line(0, 6, (q) => q === 1), shore = line(-0.5, 5.5, (q, d) => (d < 0.3 ? q === 0 : d > 1.5 && d < 4 ? q > 0.5 : true)), SFX = DF.SFX, wade = SFX.wade; let waded = 0; SFX.wade = () => waded++;
    const go = ([x, z, a]) => { still(); at(x, 0, z, a); p.state = "free"; p.vx = Math.sin(a) * 7.2; p.vz = Math.cos(a) * 7.2; down("fwd"); down("sprint"); step(); };
    c.found = !!wet && !!shore; if (!c.found) { SFX.wade = wade; return all(c); }
    go(wet); tap("jump"); still(); step(); const slow = Math.hypot(p.vx, p.vz), y = fly(60, () => { c.up = c.up || p.y > 1.25; });
    c.wet = near(slow, 7.2 * 0.6, 0.05) && c.up; run(0.5); go(shore); waded = 0; tap("jump"); let over = false, least = 99, z0 = [p.x, p.z], n = 0;
    fly(60, () => { if (p.air) { n++; least = Math.min(least, p.speed); over = over || w.waterAt(p.x, p.z) > 0.5; } });
    c.dry = over && near(least, 7.2, 0.05) && waded === 0; SFX.wade = wade; still();
    // hops in a row through water: each takes off at the same share of the dry speed, the stick held or let go at the first
    const long = line(0, 12, (q) => q === 1), hops = (hold, touch) => { const T = DF.TOUCH, on = T.on; go(long); if (touch) { T.on = true; T.move.mag = T.move.y = 1; step(); } const v = []; for (let k = 0; k < 3; k++) { tap("jump"); step(); v.push(p.topV); if (!hold) { still(); T.move.mag = T.move.y = 0; } fly(60); } still(); T.move.mag = T.move.y = 0; T.on = on; return v; };
    const held = long && hops(true), free = long && hops(false), thumb = long && hops(false, true); c.hops = !!long && [held, free, thumb].every((l) => l.length === 3 && l.every((v) => near(v, 7.2 * 0.6, 0.05)));
    return all(c, { wet, shore, long, slow, least, n, held, free, thumb });`),
  step("leaving in mid-air", `
    const c = {}, top = () => { still(); p = G.player; tap("jump"); run(0.35); return p.air && p.y > 1.2; }, down_ = (y = 0) => { const q = G.player; return q.y === y && !q.air && q.vy === 0 && q.state === "free"; };
    world([]); c.up1 = top(); DF.enterHub(); c.hub = down_(); DF.show("play"); c.up2 = top(); DF.setClass("mage"); c.cls = down_(); step(); c.clsAfter = down_();
    c.up3 = top(); DF.newRun(1); c.newRun = down_(); DF.show("play"); p = G.player; c.up4 = top(); DF.respawn(); c.respawn = down_();
    world([[0, 5, 0, 6, 1, 6]], { spawn: { x: 0, z: 0, y: 5 } }); c.start = down_(5); run(0.2); c.stays = down_(5); c.up5 = top();
    // among blocks a change of class leaves the flight as it was, and it ends on the block
    { const y = p.y, vy = p.vy; DF.setClass("tanker"); c.onBlock = p.y === y && p.vy === vy && p.air && p.state === "air"; run(0.6); c.onAfter = down_(5); }
    p.x = 20; run(2); c.fell = p.y === 0; DF.respawn(); c.again = down_(5) && G.player.x === 0;
    return all(c);`),
  step("left thumb", `
    const T = DF.TOUCH, on = T.on, c = {}; T.on = true; const stick = (x, y) => { T.move.x = x; T.move.y = y; T.move.mag = Math.hypot(x, y); DF.keys["T:sprint"] = T.move.mag > 0; };
    const go = (wait, jump = true) => { world([]); DF.setClass("tanker"); p = G.player; at(0, 0, -10, 0.5); stick(0, 1); run(1); const v = [p.vx, p.vz], x = p.x, z = p.z; stick(0, 0); run(wait - 1 / 60); if (jump) DF.taps["T:jump"] = true; step(); const r = { v, u: [p.vx, p.vz], air: p.air }; run(1); r.far = Math.hypot(p.x - x, p.z - z); return r; };
    const a = go(0.2), b = go(0.3), s = go(0.3, false); DF.setJump(false); const t = go(0.3, false); DF.setJump(true);
    c.remembers = a.air && near(a.u[0], a.v[0], 0.01) && near(a.u[1], a.v[1], 0.01) && near(Math.hypot(...a.u), 7.2, 0.01); c.forgets = b.air && Math.hypot(...b.u) < 0.3;
    c.stops = s.far < 0.6 && s.far === t.far;
    // let go so far before an edge and pressed so long after, at each rate: on the ground or just off it, the run is kept
    const slow = [], lates = {}; for (const hz of HZ) { lates[hz] = 0; for (const [before, wait] of [[1, 0.15], [1, 0.2], [0.2, 0.15], [0.2, 0.2], [0.1, 0.1], [0.1, 0.15], [0, 0.07], [0, 0.1], [0, 0.13]]) {
      world([[0, 10, 0, 20, 1, 40]]); DF.setClass("tanker"); p = G.player; at(0, 10, 5); stick(0, 1); let i = 0, gone = 0; while (p.z < 20 - before && i++ < 900) step(hz); stick(0, 0);
      run(Math.round(wait * hz - 1) / hz, () => { if (p.air) gone += 1 / hz; }, hz); if (p.air) gone += 1 / hz; DF.taps["T:jump"] = true; step(hz); const v = Math.hypot(p.vx, p.vz), up_ = p.vy > 5;
      if (up_ && gone > 0) lates[hz]++; if (up_ ? !near(v, 7.2, 0.01) || !near(p.topV, 7.2, 0.01) : gone < J.late - 1e-6) slow.push([hz, before, wait, gone, up_, v]); } }
    c.edge = !slow.length && HZ.every((hz) => lates[hz] >= 3);
    // off a moving block the block's speed is kept with it
    world([[0, 10, 0, 20, 1, 20, { ax: "x", amp: 2, per: 4, ph: 0 }]]); p = G.player; at(0, 10, 0); stick(0, 1); while (p.z < 10) step(); const vb = w.blocks[0].dx * 60; stick(0, 0); run(0.1); const off = p.air; DF.taps["T:jump"] = true; step(); c.block = off && p.vy > 5 && near(p.vz, 7.2, 0.01) && Math.abs(vb) > 0.5 && near(p.vx, vb, 0.3);
    // read at a plaque for a while, it is forgotten
    DF.enterHub(); DF.show("play"); p = G.player; const q = G.world.plaques[0], f = DF.plaqueFront(q, 2.2); p.x = f.x; p.z = f.z; cam.yaw = p.yaw = Math.atan2(q.x - p.x, q.z - p.z); stick(0, 0.9); run(0.1); stick(0, 0); tap("interact"); step(); const read = p.state === "inspect"; run(1); tap("interact"); let k = 0; do step(); while (p.state === "inspect" && k++ < 120); DF.taps["T:jump"] = true; step(); c.plaque = read && p.air && Math.hypot(p.vx, p.vz) < 0.01;
    stick(0, 0); T.on = on; return all(c, { a, b, s, lates, slow, vb });`),
  step("moving blocks", `
    const c = {}; DF.setClass("tanker"); let worst = 0;
    // carried sideways and up and down, for a whole period
    for (const ax of ["x", "y"]) { world([[0, 4, 0, 4, 1, 4, { ax, amp: 2, per: 4, ph: 0 }]]); at(0.5, 4, 0.3); step(); p.x = w.blocks[0].x1 - 1.5; const b = w.blocks[0]; let off = false; run(4, () => { const m = (b.x0 + b.x1) / 2; worst = Math.max(worst, Math.abs(p.x - m - 0.5), Math.abs(p.y - b.y1), Math.abs(p.z - 0.3)); off = off || p.air; }); c["ride " + ax] = !off && worst < 1e-6; }
    // a jump off one adds its speed, and comes down on it again
    world([[0, 4, 0, 4, 1, 4, { ax: "x", amp: 2, per: 4, ph: 0 }]]); at(0, 4, 0); run(0.1); const b = w.blocks[0], vb = b.dx * 60; tap("jump"); step(); c.speed = near(p.vx, vb, 0.05) && vb > 3; fly(60); c.back = p.on === b && Math.abs(p.vx) < vb;
    world([[0, 4, 0, 4, 1, 4, { ax: "y", amp: 1, per: 4, ph: 0 }]]); at(0, 4, 0); run(0.1); const y0 = p.y, rise = w.blocks[0].dy * 60; tap("jump"); let top = 0; fly(60, () => { top = Math.max(top, p.y); }); c.rising = rise > 1.4 && top > y0 + 1.3 && p.on === w.blocks[0];
    // one that comes up into falling feet is landed on
    let missed = 0; for (let k = 0; k < 24; k++) { world([[0, 1, 0, 4, 0.2, 4, { ax: "y", amp: 2, per: 1.5, ph: k / 24 }]], { floor: -5 }); at(0, 6, 0); fly(60, null, 400); if (p.on !== w.blocks[0]) missed++; } c.met = missed === 0;
    // one that sweeps into a flight shoves the body aside and gives it no speed
    let struck = 0, hits = 0; for (let k = 0; k < 24; k++) { world([[0, 4, 0, 1, 4, 6, { ax: "x", amp: 3, per: 1.2, ph: k / 24 }]]); at(2, 0, 0); tap("jump"); let met = false; fly(60, () => { met = met || Math.abs(p.x - 2) > 0.1; struck = Math.max(struck, Math.hypot(p.vx, p.vz)); }); if (met) hits++; } c.struck = hits > 5 && struck === 0;
    // gone from under the feet, or left behind, it carries no more
    world([[0, 4, 0, 4, 1, 4, { ax: "x", amp: 2, per: 4, ph: 0 }]]); at(0, 4, 0); run(0.2); p.x = 20; run(0.05); c.left = near(p.x, 20, 1e-9) && p.air; return all(c, { worst, missed, top: top - y0, rise, gained: struck, hits });`),
  step("off a moving block", `
    // a jump at the same moment from a block at every phase ends at the same place at any rate: the way from where
    // the feet left it to where they are back down on the floor 4 m below, and the top of the flight
    const c = {}, out = {}; let worst = 0, high = 0; DF.setClass("tanker");
    for (const ax of ["x", "y", "z"]) for (let k = 0; k < 8; k++) for (const how of ["stand", "held", "let go"]) { const l = HZ.map((hz) => { still(); world([[0, 4, 0, 30, 1, 30, { ax, amp: 2, per: 4, ph: k / 8 }]]); at(0, 4, -8); if (how !== "stand") { down("fwd"); down("sprint"); } run(1, null, hz); const q = [p.x, p.y, p.z]; tap("jump"); if (how === "let go") still(); let was; const b = w.blocks[0], gone = () => { b.x0 = b.x1 = 99; b.mv = null; b.dx = b.dy = b.dz = 0; };
      step(hz); gone(); let top = p.y; fly(hz, () => { was = [p.x, p.y, p.z, p.vx, p.vy, p.vz]; top = Math.max(top, p.topY); }); still(); const t = until(was[1], was[4], 0); return [was[0] + was[3] * t - q[0], was[2] + was[5] * t - q[2], top - q[1]]; });
      for (const r of l) { worst = Math.max(worst, Math.abs(r[0] - l[2][0]), Math.abs(r[1] - l[2][1])); high = Math.max(high, Math.abs(r[2] - l[2][2])); } out[[ax, k, how]] = l; }
    c.place = worst < 0.02; c.top = high < 0.02;
    // a dodge or a knock that takes the player off it within a step: that step ends as far past its edge as it does off one that stands still
    let off = 0, tried = 0; for (const hz of [30, 60]) for (const how of ["dodge", "knock"]) for (let back = 0.05; back < 0.9; back += 0.07) { const past = [0, 2].map((amp) => { still(); world([[0, 10, 0, 10, 1, 10, { ax: "z", amp, per: 4, ph: 0 }]]); p.state = "free"; at(0, 10, 0); step(hz); p.z = w.blocks[0].z1 - back; if (how === "knock") p.kz = 14; else { down("fwd"); tap("dodge"); } let n = 0; while (!p.air && n++ < hz) step(hz); return [n, p.z - w.blocks[0].z1]; }); still(); tried++; off = Math.max(off, past[0][0] === past[1][0] ? Math.abs(past[0][1] - past[1][1]) : 9); }
    c.exits = off < 0.01; return all(c, { worst, high, off, tried, sample: out["z,0,held"] });`),
  step("never through, never lost", `
    let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), bad = []; let deepest = 0, jumps = 0, landed = 0;
    // in a block that is a wall to the body: one step at most, as it falls past a lip's height
    const inside = () => w.blocks.some((b) => b.y1 > p.y + J.step + 0.002 && b.y0 < p.y + J.body - 0.002 && Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1)) < p.r - 0.003);
    for (let k = 0; k < 60; k++) { const list = [...Array(14)].map(() => { const s = () => 0.3 + rnd() * 3, mv = rnd() < 0.2 ? { ax: "xyz"[Math.floor(rnd() * 3)], amp: rnd() * 2, per: 2 + rnd() * 4, ph: rnd() } : null; return [rnd() * 12 - 6, 0.3 + rnd() * 5, rnd() * 12 - 6, s(), 0.2 + rnd() * 2, s(), ...(mv ? [mv] : [])]; });
      world(list, { half: 12, ceil: 9 }); DF.setClass(IDS[k % IDS.length]); p = G.player; const fixed = !list.some((b) => b[6]), hz = HZ[k % 3]; at(-8, 0, -8); let was = false, in_ = 0;
      run(8, (i) => { if (i % 15 === 0) { still(); if (rnd() < 0.85) down(rnd() < 0.5 ? "fwd" : "right"); if (rnd() < 0.3) down("back"); if (rnd() < 0.5) down("sprint"); cam.yaw = rnd() * 7; } if (rnd() < 0.06) tap("jump"); if (rnd() < 0.02) tap("dodge"); if (rnd() < 0.01) tap("light"); p.hp = p.maxHp;
        if (p.air && !was && p.vy > 0) jumps++; if (!p.air && was) landed++; was = p.air; const sound = [p.x, p.y, p.z, p.vx, p.vy, p.vz].every(Number.isFinite), g = DF.blockGap(w, p.x, p.y + 0.9, p.z); if (fixed) { deepest = Math.min(deepest, g); in_ = inside() ? in_ + 1 : 0; } if (!sound || p.y < -1e-6 || p.y > 7.21 || Math.abs(p.x) > 12 || Math.abs(p.z) > 12 || (fixed && g < 0) || in_ > 1) { bad.push([k, i, p.x, p.y, p.z, g, p.state]); return false; } }, hz); }
    still(); return { pass: !bad.length && jumps > 200 && landed > 100, jumps, landed, deepest, bad: bad.slice(0, 5) };`),
  step("the same fight", `
    // a seeded fight with the jump off twice and on once, never pressed: every step the same.
    // GOLD is the first one's hash on cf8bfa7, the build before the player had a height. A change
    // that means to change fights works it out anew, on a build of its own code with the jump off.
    const GOLD = 1390365120, hash = (log) => { let h = 0; for (const l of log) for (let i = 0; i < l.length; i++) h = (Math.imul(h, 31) + l.charCodeAt(i)) | 0; return h; }; let gold = null;
    const real = Math.random, fight = (seed, gate, id) => { still(); DF.setClass(id); DF.newRun(seed, gate); run(0.1); let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      DF.newRun(seed, gate); DF.show("play"); p = G.player; p.maxHp = p.hp = 400; cam.pitch = 0.3; G.t = 0; const log = [], seen = new Set(); let near_ = G.enemies.filter((e) => !e.def.boss && !e.hidden).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; p.x = near_.x - 4; p.z = near_.z; G.world.resolve(p, 0.6);
      const A = ["light", "light", "heavy", "dodge", "tool", "special", "heal", "light", "dodge"]; run(20, (i) => { if (i % 20 === 0) { for (const a of ["fwd", "left", "right", "back", "sprint", "guard"]) up(a); const r = Math.random(); down(r < 0.5 ? "fwd" : r < 0.65 ? "left" : r < 0.8 ? "right" : "back"); if (Math.random() < 0.4) down("sprint"); if (Math.random() < 0.15) down("guard"); const e = G.enemies.filter((q) => !q.dead).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (e) cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); } if (i % 9 === 0) tap(A[Math.floor(Math.random() * A.length)]);
        seen.add(p.state); log.push([p.x, p.z, p.yaw, p.hp, p.focus, p.state, p.vx, p.kx, p.walk, G.kills, G.projs.length, ...G.enemies.flatMap((e) => [e.x, e.z, e.hp, e.state])].join()); if (p.state === "dead") return false; });
      still(); Math.random = real; return { log, seen: [...seen], kills: G.kills, hurt: 400 - Math.round(p.hp) }; };
    const out = [], c = {}; for (const [seed, gate, id] of [[99, "cave", "tanker"], [5, "sewer", "healer"], [5, "grove", "ranger"], [7, "cave", "fighter"]]) { DF.setJump(false); const a = fight(seed, gate, id), b = fight(seed, gate, id); DF.setJump(true); const d = fight(seed, gate, id), first = a.log.findIndex((l, i) => l !== d.log[i]); if (gold === null) gold = hash(a.log);
      if (first >= 0) out.push(a.log.findIndex((l, i) => l !== b.log[i]), a.log[first].slice(0, 400), d.log[first].slice(0, 400)); c[gate + " " + id] = a.log.length === b.log.length && a.log.every((l, i) => l === b.log[i]) && first < 0 && a.log.length === d.log.length && a.seen.length > 3; out.push([gate, id, a.log.length, a.kills, a.hurt, a.seen.join(), first]); }
    c.asBefore = gold === GOLD; return all(c, { gold, out });`),
];
