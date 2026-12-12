// The classes' own moves among blocks: those that slide along the ground stop at
// an edge, none passes through a block, Blink, Grapple and rifts cross a gap to
// ground with room to stand, at the player's level or the target's, and the
// moves that drop, kick, bury or strike from afar know of height
// (docs/notes/height.md, "Classes' moves").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t65.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep:
//   play(cls, list, opts)   a world of blocks, the class picked, the keys let go, no shots, health, focus and charges full
//   add(type, x, z, lv, yaw) a new enemy made on level lv (makeEnemy's s.lv), idle
//   foot(o)                 whether o stands on ground: not in the air and on what is under it
//   inside(b, o)            whether o's middle is over block b's footprint, toes over its edge (JUMP.foot) counted
const K = `
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump", "lock"]) up(a); };
  const play = (cls, list, opts) => { still(); world(list, opts); DF.setClass(cls); p = G.player; p.maxHp = p.hp = 9999; p.focus = 100; p.tool = p.cls.tool.max; p.toolCD = 0;
    G.enemies = []; G.projs = []; G.pending = []; G.rifts = []; G.holes = []; G.caveins = []; G.mines = []; return p; };
  const add = (type, x, z, lv = 0, yaw = 0) => { const e = DF.makeEnemy({ type, x, z, yaw, node: -1, lv }); e.aware = false; e.state = "idle"; e.cd = 99; G.enemies.push(e); return e; };
  const foot = (o) => !o.air && Math.abs(DF.supportAt(w, o.x, o.z, o.y + 0.01).y - o.y) < 0.01;
  const inside = (b, o) => o.x >= b.x0 - 0.2 && o.x <= b.x1 + 0.2 && o.z >= b.z0 - 0.2 && o.z <= b.z1 + 0.2;
  const r3 = (v) => +(+v).toFixed(3);
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

// Scenes in cave 99 played as a string on the page with the jump off and on: each
// returns a log that must be the same both ways
const FLAT = `(() => {
  const K = (a) => { DF.taps[DF.BIND[a]] = true; }, f = (v) => (+v).toFixed(3);
  const start = (id) => { DF.setClass(id); DF.newRun(99); G.state = "play"; G.manual = true; const p = G.player;
    const e = G.enemies.find((e) => e.type === "brute"); return { p, e }; };
  const near = (p, e, d) => { const a = e.yaw; p.x = e.x + Math.sin(a) * d; p.z = e.z + Math.cos(a) * d; G.world.resolve(p, 0.6);
    p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z; };
  const where = (p, e) => [f(p.x), f(p.z), f(p.y || 0), p.state, f(e.x), f(e.z), f(e.hp), e.state, f(e.lv || 0)].join();
  return {
    // t6's fight: chain, heavy, tool, special, dodge
    fight: (id, dist) => { const { p, e } = start(id); near(p, e, dist); const h0 = e.hp; p.focus = 100; const log = [];
      K("light"); DF.sim(0.9, (i) => { if (i % 12 === 0) K("light"); }); log.push("chain " + f(h0 - e.hp)); let h = e.hp;
      DF.sim(1.2); p.hp = p.maxHp; p.posture = 0; p.state = "free"; K("heavy"); DF.sim(1.3); log.push("heavy " + f(h - e.hp)); h = e.hp;
      p.hp = p.maxHp; p.posture = 0; p.state = "free"; K("tool"); DF.sim(1.0); log.push("tool " + f(h - e.hp) + " left " + p.tool + " " + where(p, e)); h = e.hp;
      p.hp = p.maxHp; p.state = "free"; K("special"); DF.sim(1.5); log.push("special " + f(h - e.hp) + " focus " + f(p.focus) + " " + where(p, e));
      K("dodge"); DF.keys[DF.BIND.left] = true; DF.sim(0.6); DF.keys[DF.BIND.left] = false; log.push("end " + where(p, e)); return log; },
    // an execution of a staggered brute, from 2.2 m
    exec: (id) => { const { p, e } = start(id); near(p, e, 2.2); e.state = "stagger"; e.t = 0; e.dur = 3; e.posture = 0;
      K("light"); DF.sim(0.05); const st = p.state; DF.sim(1.6); return [st, where(p, e), G.pending.length, G.enemies.filter((o) => o.dead).length].join("|"); },
    // a Blink with nothing locked or in front, along the stick
    blink: () => { const { p, e } = start("assassin"); near(p, e, 14); p.yaw = cam.yaw = p.yaw + Math.PI; p.focus = 100; G.enemies = [e];
      K("special"); DF.sim(0.6); return [where(p, e), f(p.focus)].join("|"); },
    // the Riftwalker's tool twice, a walk through the pair, and a Drop with the pair open
    rift: () => { const { p, e } = start("riftwalker"); near(p, e, 9); p.yaw = cam.yaw = p.yaw + Math.PI; const log = [];
      K("tool"); DF.sim(0.4); cam.yaw += Math.PI; K("tool"); DF.sim(0.4); log.push(G.rifts.map((r) => [f(r.x), f(r.z), f(r.y)].join(" ")).join(";"));
      const A = G.rifts[0]; p.x = A.x + Math.sin(A.yaw) * 1.5; p.z = A.z + Math.cos(A.yaw) * 1.5; p.yaw = cam.yaw = A.yaw + Math.PI;
      DF.keys[DF.BIND.fwd] = true; DF.sim(1); DF.keys[DF.BIND.fwd] = false; log.push(where(p, e), f(p.riftBonus || 0));
      p.focus = 100; p.lock = e; K("special"); DF.sim(3); log.push(where(p, e)); return log.join("|"); },
    // the Sapper's cave-in at the brute, then its execution kick
    cave: () => { const { p, e } = start("sapper"); near(p, e, 6); p.focus = 100; p.lock = e; K("special"); DF.sim(2);
      const c = G.caveins[0], log = [c ? [f(c.ax), f(c.az), f(c.bx), f(c.bz), f(c.lv)].join(" ") : "none", where(p, e)];
      near(p, e, 2.2); e.state = "stagger"; e.t = 0; e.dur = 3; K("light"); DF.sim(1.5); log.push(where(p, e)); return log.join("|"); },
    // the Healer's guardian, the Enforcer's grapple at a husk and the Mage's Starfall unlocked
    reach: () => { let { p, e } = start("healer"); near(p, e, 4); e.aware = true; p.focus = 100; K("special"); DF.sim(2); const log = [where(p, e)];
      ({ p, e } = start("enforcer")); const hk = G.enemies.find((o) => o.type === "husk" && !o.dead); near(p, hk, 9); p.focus = 100; K("special"); DF.sim(1); log.push(where(p, hk));
      ({ p, e } = start("mage")); near(p, e, 8); p.focus = 100; K("special"); DF.sim(1.5); log.push(where(p, e)); return log.join("|"); },
  };
})()`;

export default [
  step("stop at the edge", `
    // a platform 20 m square at 0 over a floor 12 m down; each move is aimed over the edge 2 m away (z 10)
    const c = {}, out = {}, list = [[0, 0, 0, 20, 2, 20]], opts = { floor: -12 };
    // the Tanker's Rush
    play("tanker", list, opts); at(0, 0, 8, 0); let n = p.tool; tap("tool"); run(1.2);
    out.rush = [r3(p.z), r3(p.y), p.air, n - p.tool]; c.rush = foot(p) && p.y === 0 && p.z <= 10.2 && p.z > 9 && n - p.tool === 1;
    // Leap Shot: the shot fired away from the edge, the spring back toward it
    play("ranger", list, opts); at(0, 0, 8, Math.PI); n = p.tool; tap("tool"); let shot = false; run(1.2, () => { shot = shot || G.projs.some((q) => q.own === "p"); });
    out.leap = [r3(p.z), r3(p.y), p.air, n - p.tool, shot]; c.leap = foot(p) && p.y === 0 && p.z <= 10.2 && p.z > 9 && n - p.tool === 1 && shot;
    // the window after Leap Shot ends however the dodge does (its end, a light, a hit): 0.4 s on, a walk goes off the
    // edge; and steering ends it at once, so a walk off straight after the spring back goes within 0.25 s
    const leap = (how) => { play("ranger", list, opts); at(0, 0, 8, Math.PI); tap("tool"); let did = false, went = false;
      run(1.2, () => { went = went || p.state === "dodge"; if (went && p.state !== "dodge") return false;
        if (!did && p.state === "dodge" && p.t / p.ddur > 0.8) { did = true; if (how === "light") tap("light"); if (how === "hit") { p.iframe = 0; DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 2 }); } } });
      if (how !== "steer") run(0.4); cam.yaw = 0; down("fwd"); let off = false; run(how === "steer" ? 0.25 : 1.5, () => { off = off || p.air || p.y < -0.1; }); still();
      return [how, did, r3(p.dEdge), off]; };
    out.window = ["end", "light", "hit", "steer"].map(leap); c.window = out.window.every((r) => r[1] && r[2] === 0 && r[3] === true);
    play("enforcer", list, opts); at(0, 0, 8, Math.PI); const e = add("husk", 0, 6, 0, 0); e.state = "stagger"; e.t = 0; e.dur = 3;
    DF.startExecute(e); run(1);
    out.exec = [r3(p.z), r3(p.y), p.air, e.dead]; c.exec = foot(p) && p.y === 0 && p.z <= 10.2 && p.z > 9 && e.dead;
    return all(c, out);`),
  step("stopped by a block", `
    // a wall 0.5 m thick and 3 m high, its face 3 m ahead; the player at the middle of an open floor facing it
    const c = {}, out = {}, list = [[0, 3, 3.25, 6, 3, 0.5]], low = [[0, 1, 3.25, 6, 1, 0.5]], short = 3 - 0.45 + 0.01;
    // Blink with no target
    play("assassin", list); at(0, 0, 0, 0); tap("special"); run(0.5);
    out.blink = [r3(p.z), p.focus]; c.blink = p.z < short && p.z > 1.5 && p.focus === 75;
    // Blink at a lock behind the wall: no blink at all, focus unspent
    play("assassin", list); at(0, 0, 0, 0); const hb = add("brute", 0, 6, 0, Math.PI); p.lock = hb; tap("special"); run(0.5);
    out.blinkHidden = [r3(p.z), p.focus, p.state]; c.blinkHidden = p.z === 0 && p.focus === 100 && p.state === "free";
    // Rush, and Leap Shot's spring back
    play("tanker", list); at(0, 0, 0, 0); tap("tool"); run(1); out.rush = r3(p.z); c.rush = p.z < short && p.z > 1;
    play("ranger", list); at(0, 0, 0, Math.PI); tap("tool"); run(1); out.leap = r3(p.z); c.leap = p.z < short && p.z > 1;
    // Grapple at a brute behind the wall, and behind a wall 1 m high it can be seen over: no way there, nothing spent
    for (const [k, l] of [["high", list], ["low", low]]) {
      play("enforcer", l); at(0, 0, 0, 0); const b = add("brute", 0, 6, 0, Math.PI); p.lock = b; tap("special");
      let most = 0; run(0.6, () => { most = Math.max(most, p.z); });
      out["grapple " + k] = [r3(most), p.focus, DF.inSight(b)]; c["grapple " + k] = most < short && p.focus === 100; }
    c.seenOver = out["grapple low"][2] === true;
    // a rift's far end
    play("riftwalker", list); at(0, 0, 0, 0); tap("tool"); run(0.3); const r = G.rifts[G.rifts.length - 1];
    out.rift = r && [r3(r.z), r3(r.y)]; c.rift = !!r && r.z < 3 - 0.45 && r.y === 0;
    return all(c, out);`),
  step("over a gap", `
    // a block to z 5, a gap of 5 m, a block from z 10 at the same level; then the far one 2 m lower
    const c = {}, out = {}, opts = { floor: -12 }, nearB = [0, 0, 0, 10, 2, 10];
    play("assassin", [nearB, [0, 0, 15, 10, 2, 10]], opts); at(0, 0, 4.5, 0); tap("special"); run(0.8);
    out.across = [r3(p.z), r3(p.y), p.focus]; c.across = foot(p) && p.y === 0 && p.z >= 11.5 && p.focus === 75;
    // the far side lower: to the near edge
    play("assassin", [nearB, [0, -2, 15, 10, 2, 10]], opts); at(0, 0, 2, 0); tap("special"); run(0.8);
    out.lower = [r3(p.z), r3(p.y), p.focus]; c.lower = foot(p) && p.y === 0 && p.z >= 4.5 && p.z <= 5.2 && p.focus === 75;
    // and with the near edge under 2 m away, nothing
    play("assassin", [nearB, [0, -2, 15, 10, 2, 10]], opts); at(0, 0, 3.6, 0); tap("special"); run(0.8);
    out.short = [r3(p.z), p.focus, p.state]; c.short = p.z === 3.6 && p.focus === 100 && p.state === "free";
    return all(c, out);`),
  step("to a target", `
    // a brute on a 2.5 m block, the player on the floor 9 m out: out of reach of the player's blows from there
    const c = {}, out = {}, big = [[0, 2.5, 0, 6, 2.5, 6]], small = [[0, 2.5, 0, 2.2, 2.5, 2.2]];
    // (the strike gives focus back: what it cost is read as it starts)
    play("assassin", big); at(0, 0, 9, Math.PI); let b = add("brute", 0, 0, 2.5, 0); p.lock = b; const h0 = b.hp;
    c.outOfReach = !DF.blowReaches(b); tap("special"); let blinked = false, cost = 0; run(0.8, () => { if (!blinked && p.state === "blink") cost = 100 - p.focus; blinked = blinked || p.state === "blink"; });
    out.blink = [r3(p.x), r3(p.y), r3(p.z), cost, h0 - b.hp]; c.blink = blinked && foot(p) && p.y === 2.5 && inside(w.blocks[0], p) && cost === 40 && b.hp < h0;
    play("enforcer", big); at(0, 0, 9, Math.PI); b = add("brute", 0, 0, 2.5, 0); p.lock = b; tap("special"); let reeled = false, low = 9;
    run(0.8, () => { reeled = reeled || p.state === "grapple"; if (p.state === "grapple" && p.z < 3.1) low = Math.min(low, p.y); });
    out.grapple = [r3(p.x), r3(p.y), r3(p.z), p.focus, r3(low)]; c.grapple = reeled && foot(p) && p.y === 2.5 && inside(w.blocks[0], p) && p.focus === 65 && low >= 2.5 - 1e-6;
    // with no room beside it up there: both refuse and spend nothing
    for (const cls of ["assassin", "enforcer"]) {
      play(cls, small); at(0, 0, 9, Math.PI); b = add("brute", 0, 0, 2.5, 0); p.lock = b; tap("special"); run(0.6);
      out["none " + cls] = [r3(p.y), r3(p.z), p.focus, p.state]; c["none " + cls] = p.y === 0 && p.z === 9 && p.focus === 100 && p.state === "free"; }
    // not locked, only in front: a blink along the way instead, short of the block
    play("assassin", small); at(0, 0, 9, Math.PI); b = add("brute", 0, 0, 2.5, 0); tap("special"); run(0.6);
    out.picked = [r3(p.y), r3(p.z), p.focus]; c.picked = p.y === 0 && p.z < 9 && p.z > 1.1 + 0.45 && p.focus === 75;
    return all(c, out);`),
  step("rifts", `
    // a block at 0 to z 5, a gap of 6 m, a block at 1.3 from z 11, and another at 0 off to the side, x 15 to 25
    const c = {}, out = {}, opts = { floor: -12 }, list = [[0, 0, 0, 10, 2, 10], [0, 1.3, 14, 10, 2, 6], [20, 0, 0, 10, 2, 10]];
    play("riftwalker", list, opts); const [N, F, S] = w.blocks;
    // each end is opened where the player stands, at their level
    at(0, 1.3, 16, Math.PI); const B = DF.openRift(0, 14, 0); at(0, 0, 1, 0); const A = DF.openRift(0, 3, Math.PI);
    out.ends = [A.y, B.y]; c.ends = A.y === 0 && B.y === 1.3;
    // walked through A it comes out of B on the block at 1.3, and back through B out of A at 0
    const through = () => { p.riftCD = 0; p.riftBonus = 0; down("fwd"); run(1.5, () => !(p.riftBonus > 0)); up("fwd"); run(0.5); };
    through();
    out.there = [r3(p.z), r3(p.y), p.air]; c.there = foot(p) && p.y === 1.3 && inside(F, p);
    at(p.x, p.y, 16, Math.PI); through();
    out.back = [r3(p.z), r3(p.y), p.air]; c.back = foot(p) && p.y === 0 && inside(N, p) && p.z < 3;
    // a husk on its level 0 crossing A: B is at 1.3, so A is air to it
    const nv = (R) => ({ x: Math.sin(R.yaw), z: Math.cos(R.yaw) });
    const cross = (e, R) => { const n = nv(R), s0 = { x: R.x + n.x * 0.4, z: R.z + n.z * 0.4 }; e.x = R.x - n.x * 0.4; e.z = R.z - n.z * 0.4; const was = [e.x, e.z];
      DF.riftBodies({ p: [p.x, p.z], e: new Map([[e, [s0.x, s0.z]]]) }); return Math.hypot(e.x - was[0], e.z - was[1]) > 0.5; };
    at(0, 0, -3, 0); const h = add("husk", 0, 0, 0); c.notUp = !cross(h, A);
    const hf = add("husk", 2, 16, 1.3); c.notDown = !cross(hf, B);
    // a pair whose ends are both at 0 carries it, onto that level's ground
    at(20, 0, 1, 0); const C = DF.openRift(20, 3, Math.PI); G.rifts = [A, C]; h.rest = 0; const went = cross(h, A);
    G.rifts = []; run(1, () => { h.state = "idle"; h.aware = false; });
    out.carried = [went, r3(h.x), r3(h.z), h.lv]; c.carried = went && h.lv === 0 && inside(S, h) && h.y === 0;
    return all(c, out);`),
  step("drop and kick", `
    // a husk on a 2.5 m block dropped with no pair lands back on it; with a pair whose ends are on the floor it lands
    // there, on the floor's level, and stays. Its landing hurts a husk on the floor beside it, not one up on a block
    const c = {}, out = {}, list = [[0, 2.5, 0, 6, 2.5, 6], [8, 2.5, 9.2, 2, 2.5, 2]], opts = { ceil: 8 };
    play("riftwalker", list, opts); at(0, 0, 9, Math.PI); let h = add("husk", 0, 0, 2.5); p.lock = h; tap("special"); let fell = false;
    run(3, () => { fell = fell || h.state === "fall"; });
    out.spot = [fell, r3(h.x), r3(h.z), h.lv, r3(h.y), h.hp]; c.spot = fell && h.lv === 2.5 && h.y === 0 && inside(w.blocks[0], h);
    play("riftwalker", list, opts); at(-5, 0, 7, 0); const A = DF.openRift(-5, 5, 0); at(8, 0, 5, 0); const B = DF.openRift(8, 7, 0);
    at(0, 0, 9, Math.PI); h = add("husk", 0, 0, 2.5); const hi = add("husk", 8, 9, 2.5), lo = add("husk", 9.5, 6.2, 0); const u0 = hi.hp, l0 = lo.hp;
    p.lock = h; tap("special"); fell = false; let landed = null;
    run(4, () => { fell = fell || h.state === "fall"; if (fell && !landed && h.state !== "fall") landed = [r3(h.x), r3(h.z), h.lv]; for (const o of [hi, lo]) if (o.state !== "hit") { o.state = "idle"; o.aware = false; } });
    out.pair = [landed, r3(h.x), r3(h.z), h.lv, r3(h.y), u0 - hi.hp, l0 - lo.hp, Math.hypot(h.x - B.x, h.z - B.z) < 3];
    c.pair = fell && h.lv === 0 && h.y === 0 && Math.hypot(h.x - B.x, h.z - B.z) < 3 && !inside(w.blocks[0], h);
    c.impact = l0 - lo.hp > 0 && u0 === hi.hp;
    // the fall is from the ceiling, the underside of a slab over the spot, or DROP.high over the level, the lowest;
    // every cave's ceiling is under DROP.high, so caves fall as ever
    const fallFrom = (list2, o2) => { play("riftwalker", list2, o2); at(0, 0, 9, Math.PI); const d = add("husk", 0, 0, 0); p.lock = d; tap("special"); let H = null;
      run(1, () => { if (H === null && d.state === "fall") H = d.fallH; }); return r3(H); };
    out.falls = [fallFrom([], { ceil: 30 }), fallFrom([[0, 6, 0, 6, 2, 6]], { ceil: 30 }), fallFrom([], { ceil: 8 })];
    c.falls = out.falls[0] === r3(DF.DROP.high - 0.6) && out.falls[1] === r3(4 - 0.6) && out.falls[2] === r3(8 - 0.6);
    const roofs = []; const most = (w2) => { let m = 0; for (let x = w2.minX; x <= w2.minX + w2.W; x += 1) for (let z = w2.minZ; z <= w2.minZ + w2.H; z += 1) if (w2.fieldAt(x, z) > 0) m = Math.max(m, w2.ceilAt(x, z)); return r3(m); };
    for (const sd of [1, 5, 99]) { DF.newRun(sd); roofs.push(most(G.world)); } for (const sd of [1, 5, 9]) roofs.push(most(DF.genSewer(sd))); for (const sd of [1, 7, 99]) roofs.push(most(DF.genGrove(sd)));
    out.roofs = roofs; c.roofs = roofs.every((r) => r <= DF.DROP.high);
    // the hole takes only who stand at its level: a husk on the floor beside the block stays
    play("riftwalker", list, opts); at(0, 0, 9, Math.PI); h = add("husk", 0, 0, 2.5); const floor = add("husk", 3.8, 0, 0); p.lock = h; tap("special"); fell = false;
    run(1, () => { fell = fell || floor.state === "fall"; }); out.level = [h.state, floor.state]; c.level = !fell;
    // the Sapper's execution kicks a husk toward the edge of the block they stand on: it and its blast stay up there
    play("sapper", list, opts); at(0, 2.5, -1, 0); const k = add("husk", 0, 0.9, 2.5, Math.PI); k.state = "stagger"; k.t = 0; k.dur = 3;
    DF.startExecute(k); let blast = null; run(1.5, () => { if (!blast && G.pending.length) blast = { ...G.pending[0] }; });
    out.kick = [k.dead, r3(k.x), r3(k.z), k.lv, blast && [r3(blast.x), r3(blast.z), blast.lv]];
    c.kick = k.dead && inside(w.blocks[0], k) && !!blast && blast.lv === 2.5 && inside(w.blocks[0], blast);
    return all(c, out);`),
  step("cave-in", `
    // thrown on a 2.5 m block 12 m wide, 1.5 m from its edge: its ridge stays on the block, it buries a husk up there and
    // pushes one past its line back onto the block, and leaves one on the floor beside the block alone
    const c = {}, out = {}; play("sapper", [[0, 2.5, 0, 12, 2.5, 12]]); at(0, 2.5, 0, 0); const B = w.blocks[0];
    const a = add("husk", 2, 4.5, 2.5), b = add("husk", -2, 5, 2.5), f = add("husk", 7, 4.5, 0); const hp = [a.hp, b.hp, f.hp], fx = [f.x, f.z];
    DF.startCaveIn(0, 4.5); const cv = G.caveins[0];
    run(1.5, () => { for (const e of [a, b, f]) if (e.state !== "stagger" && e.state !== "hit") { e.state = "idle"; e.aware = false; } });
    const ends = [cv.ax, cv.bx].map(r3);
    out.ridge = [ends, cv.lv]; c.ridge = cv.lv === 2.5 && Math.max(Math.abs(cv.ax), Math.abs(cv.bx)) <= 6 - DF.CAVEIN.thick + 1e-6;
    out.up = [hp[0] - a.hp, hp[1] - b.hp, r3(a.z), r3(b.z), a.lv, b.lv]; c.up = a.hp < hp[0] && b.hp < hp[1] && inside(B, a) && inside(B, b) && a.lv === 2.5 && b.lv === 2.5;
    out.floor = [hp[2] - f.hp, r3(f.x), r3(f.z)]; c.floor = f.hp === hp[2] && f.x === fx[0] && f.z === fx[1];
    return all(c, out);`),
  step("seen past blocks", `
    // the guardian and Starfall take only what the healer or the mage can see, past blocks as past walls
    const c = {}, out = {}, list = [[0, 3, 3.25, 6, 3, 0.5]];
    play("healer", list); at(0, 0, 0, 0); const hid = add("husk", 0, 4.5, 0, Math.PI), seen = add("husk", 3.5, 3, 0, Math.PI); hid.aware = seen.aware = true;
    out.ward = [DF.wardTarget() === seen]; G.enemies = [hid]; out.ward.push(DF.wardTarget()); c.ward = out.ward[0] === true && out.ward[1] === null;
    play("mage", list); at(0, 0, 0, 0); const m = add("husk", 0, 6, 0, Math.PI); tap("special"); run(0.1); const q = G.pending[0];
    out.star = q && [r3(q.x), r3(q.z), q.lv]; c.star = !!q && Math.hypot(q.x - m.x, q.z - m.z) > 2;
    return all(c, out);`),
  step("on the flat", `
    // cave 99, Math.random seeded, every scene with the jump off and then on: the same numbers
    still(); const real = Math.random, seeded = () => { let s = 777; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const S = ${FLAT}, D = { assassin: 2.4, fighter: 2.8, tanker: 2.4, mage: 9, ranger: 10, healer: 2.4, enforcer: 8, sapper: 2.6, riftwalker: 4.2 };
    // a scene first, not compared, so that what the last scene leaves for the next (the camera, the keys) is the same both ways
    const pass = (on) => { const r = {}; DF.setJump(on); try { seeded(); S.reach();
      for (const id in D) { seeded(); r["fight " + id] = S.fight(id, D[id]).join("|"); seeded(); r["exec " + id] = S.exec(id); }
      for (const k of ["blink", "rift", "cave", "reach"]) { seeded(); r[k] = S[k](); } } finally { Math.random = real; } return r; };
    const off = pass(false), on = pass(true), c = {}, diff = {};
    for (const k in off) { c[k] = off[k] === on[k]; if (!c[k]) diff[k] = { off: off[k], on: on[k] }; }
    return all(c, { diff, sample: { exec: off["exec enforcer"], rift: off.rift, cave: off.cave } });`),
];
