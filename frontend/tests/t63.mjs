// The player's attacks and height: a swing reaches 0.3 m under the feet to
// 2.2 m over them, shots fly to the height of their target and stop at blocks,
// bursts reach as far up and down as sideways, the lock takes what is in view,
// an execution only what a blow can land on, and bodies are solid in height
// (docs/notes/height.md, "Fights").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t63.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep:
//   play(cls, list, opts)   a world of blocks, the class picked, the keys let go, no shots
//   add(type, x, z, lv, yaw)    a new enemy on level lv (set by hand) added to the world, held
//                       still on its spot by hold() before every step of run2
//   run2(s, each)       run, holding every enemy added still
//   only(...es)         the world's enemies are these alone
const K = `
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump", "lock"]) up(a); };
  const play = (cls, list, opts) => { still(); world(list, opts); DF.setClass(cls); p = G.player; p.maxHp = p.hp = 900; G.enemies = []; G.projs = []; G.mines = []; G.pending = []; return p; };
  let held = [];
  const add = (type, x, z, lv = 0, yaw = Math.PI) => { const e = DF.makeEnemy({ type, x, z, yaw, node: -1 }); e.lv = lv; e.aware = false; e.state = "idle"; e.cd = 99;
    G.enemies.push(e); held.push([e, x, z]); return e; };
  const only = (...es) => { G.enemies = es; held = held.filter(([e]) => es.includes(e)); };
  const hold = () => { for (const [e, x, z] of held) { e.x = x; e.z = z; e.kx = e.kz = 0; e.cd = 99; if (!e.dead && e.state !== "stagger") { e.state = "idle"; e.t = 0; e.atk = null; } } };
  const run2 = (s, each) => run(s, (i) => { hold(); if (each) return each(i); });
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

// t6's fight, as a string run on the page: a class against the brute of cave 99
const FIGHT = `(id, dist) => { DF.setClass(id); DF.newRun(99); G.state = "play"; G.manual = true; const p = G.player;
  const e = G.enemies.find((e) => e.type === "brute"), a = e.yaw; p.x = e.x + Math.sin(a) * dist; p.z = e.z + Math.cos(a) * dist; G.world.resolve(p, 0.6);
  p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z; const K = (a) => { DF.taps[DF.BIND[a]] = true; };
  const h0 = e.hp; p.focus = 100; const log = [];
  K("light"); DF.sim(0.9, (i) => { if (i % 12 === 0) K("light"); }); log.push("chain " + (h0 - e.hp).toFixed(0)); let h = e.hp;
  DF.sim(1.2); p.hp = p.maxHp; p.posture = 0; p.state = "free"; K("heavy"); DF.sim(1.3); log.push("heavy " + (h - e.hp).toFixed(0)); h = e.hp;
  p.hp = p.maxHp; p.posture = 0; p.state = "free"; K("tool"); DF.sim(1.0); log.push("tool " + (h - e.hp).toFixed(0) + " left " + p.tool); h = e.hp;
  p.hp = p.maxHp; p.state = "free"; K("special"); DF.sim(1.5); log.push("special " + (h - e.hp).toFixed(0) + " focus " + (p.focus | 0) + " buff " + p.buff);
  K("dodge"); DF.keys[DF.BIND.left] = true; DF.sim(0.6); DF.keys[DF.BIND.left] = false;
  log.push("end " + [p.x.toFixed(3), p.z.toFixed(3), p.hp.toFixed(1), e.hp.toFixed(1), e.state, p.state].join()); return log; }`;

export default [
  step("swings", `
    // the fighter's chain, facing a husk: on the same block, on a 1.3 m block from the floor, on a 2.5 m block from the floor
    const c = {}, out = {};
    const chain = (list, py, hlv) => { play("fighter", list); at(0, py, 0, 0); const e = add("husk", 0, 1.9, hlv); const h0 = e.hp;
      tap("light"); run2(0.9, (i) => { if (i % 12 === 0) tap("light"); }); return { lost: h0 - e.hp, y: p.y, z: +p.z.toFixed(2) }; };
    out.same = chain([[0, 1.3, 0, 8, 1.3, 8]], 1.3, 1.3);
    out.low = chain([[0, 1.3, 3.25, 8, 1.3, 3.5]], 0, 1.3);
    out.high = chain([[0, 2.5, 3.25, 8, 2.5, 3.5]], 0, 2.5);
    c.same = out.same.lost > 0; c.low = out.low.lost > 0; c.high = out.high.lost === 0;
    // the reach itself: 0.3 m under the feet to 2.2 m over them
    play("fighter", []); at(0, 0, 0, 0); const e = add("husk", 0, 1.9, 0); const r = (y, lv) => { DF.heightClear(p, y); p.air = y > 0; e.lv = lv; return DF.blowReaches(e); };
    out.band = [r(0, 2.19), r(0, 2.21), r(1, -1.19), r(1, -1.21), r(0, 0)];
    c.band = out.band.join() === "true,false,true,false,true";
    return all(c, out);`),
  step("shots", `
    // the ranger's arrow climbs to a husk on a 2.5 m block from the floor, and comes down to one on the floor from the block
    const c = {}, out = {};
    const shoot = (lock, list, py, hz, hlv) => { play("ranger", list); at(0, py, 0, 0); cam.pitch = 0.2; const e = add("husk", 0, hz, hlv); run2(0.2);
      if (lock) { tap("lock"); run2(1 / 60); } const locked = p.lock === e; const h0 = e.hp; let sl = null;
      tap("light"); run2(1, () => { const pr = G.projs.find((q) => q.own === "p"); if (pr && sl === null) sl = pr.sl || 0; });
      return { lost: h0 - e.hp, sl: sl === null ? null : +sl.toFixed(2), locked }; };
    const upL = [[0, 2.5, 10, 4, 2.5, 4]], downL = [[0, 2.5, 0, 4, 2.5, 4]];
    out.up = shoot(false, upL, 0, 8.6, 2.5); out.upLock = shoot(true, upL, 0, 8.6, 2.5);
    out.down = shoot(false, downL, 2.5, 8, 0); out.downLock = shoot(true, downL, 2.5, 8, 0);
    c.up = out.up.lost > 0 && out.up.sl > 0; c.upLock = out.upLock.locked && out.upLock.lost > 0 && out.upLock.sl > 0;
    c.down = out.down.lost > 0 && out.down.sl < 0; c.downLock = out.downLock.locked && out.downLock.lost > 0 && out.downLock.sl < 0;
    // a slab standing between stops the arrow, which goes no further than it
    play("ranger", [...upL, [0, 3.5, 5, 4, 3.5, 0.3]]); at(0, 0, 0, 0); const e = add("husk", 0, 8.6, 2.5); const h0 = e.hp; let far = 0;
    tap("light"); run2(1, () => { for (const q of G.projs) if (q.own === "p") far = Math.max(far, q.z); });
    out.slab = { lost: h0 - e.hp, far: +far.toFixed(2) }; c.slab = out.slab.lost === 0 && far > 0 && far < 5;
    // with no blocks, the jump on: a shot fired down from the air that misses stops at the floor, and an orb that runs
    // out in the air bursts on the level under it
    play("ranger", []); at(0, 3, 0, 0); p.air = true; p.state = "air"; add("husk", 0, 6, 0); DF.fire({ speed: 46, dmg: 13, post: 9, kind: "arrow" }, 0);
    const pr = G.projs[G.projs.length - 1]; let low = Infinity; only(); const sl0 = pr.sl; run(1, () => { if (!G.projs.includes(pr)) return false; low = Math.min(low, pr.y); });
    out.floor = { sl: +sl0.toFixed(2), low: +low.toFixed(3), gone: !G.projs.includes(pr) }; c.floor = sl0 < 0 && out.floor.gone && low >= 0;
    play("mage", []); at(0, 3, 0, 0); p.air = true; p.state = "air"; DF.fire({ speed: 16, dmg: 26, post: 30, kind: "orb", aoe: 3.6, life: 0.3 }, 0); G.rings = [];
    run(0.5); const ring = G.rings.find((r) => r.kind === "shock"); out.orb = ring ? ring.y : null; c.orb = out.orb === 0;
    // the aim's slope: 0 for a target on the player's level, toward the middle of one above
    play("ranger", upL); at(0, 0, 0, 0); const t = add("husk", 0, 8.6, 2.5); const from = { x: 0, y: 1.25, z: 0.7 };
    out.slope = DF.aimSlope(0, 46, from); t.lv = 0; out.flat = DF.aimSlope(0, 46, from);
    c.slope = Math.abs(out.slope - ((2.5 + t.def.top / 2 - 1.25) * 46) / 7.9) < 0.01 && out.flat === 0;
    // for the screenshot: an arrow on its way up to a husk on a 2.5 m block, seen from the side
    play("ranger", upL); at(0, 0, 0, 0); add("husk", 0, 8.6, 2.5); run2(0.2); tap("light");
    run2(1, () => { const pr = G.projs.find((q) => q.own === "p"); return !(pr && pr.z > 3.5); }); cam.yaw = 1.4; cam.pitch = 0.1; run(2 / 60, () => { G.projs.forEach((q) => { q.x -= q.vx / 60; q.z -= q.vz / 60; q.y -= (q.sl || 0) / 60; }); });
    return all(c, out);`, "t63-shot"),
  step("one level as today", `
    // on the flat, a level arrow hits a rat and a piercing one each of three husks in line
    const c = {}, out = {};
    play("ranger", []); at(0, 0, 0, 0); const rat = add("rat", 0, 8, 0); const r0 = rat.hp; let sl = null;
    tap("light"); run2(1, () => { const pr = G.projs.find((q) => q.own === "p"); if (pr && sl === null) sl = pr.sl || 0; });
    out.rat = { lost: r0 - rat.hp, sl }; c.rat = out.rat.lost > 0 && sl === 0;
    play("ranger", []); at(0, 0, 0, 0); const hs = [6, 9, 12].map((z) => add("husk", 0, z, 0)); const h0 = hs.map((e) => e.hp);
    tap("heavy"); run2(1.5); out.pierce = hs.map((e, i) => h0[i] - e.hp); c.pierce = out.pierce.every((d) => d > 0);
    // t6's fight for every class, Math.random seeded, with the jump off and on: the same
    const real = Math.random, seeded = () => { let s = 4242; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const fight = ${FIGHT};
    out.fights = {};
    // each class at t6's distance, every class with the jump off and then every class with it on, so that what one
    // fight leaves for the next (the camera, the keys) is the same for both
    const D = { assassin: 2.4, fighter: 2.8, tanker: 2.4, mage: 9, ranger: 10, healer: 2.4, enforcer: 8, sapper: 2.6, riftwalker: 4.2 };
    const pass = (on) => { const r = {}; DF.setJump(on); for (const id in D) { still(); seeded(); r[id] = fight(id, D[id]); } Math.random = real; return r; };
    const off = pass(false), on = pass(true);
    for (const id in D) { c[id] = off[id].join("|") === on[id].join("|") && off[id].length === 5; out.fights[id] = c[id] ? off[id].slice(0, 4).join(", ") : { off: off[id], on: on[id] }; }
    return all(c, out);`),
  step("bursts", `
    // the mage's Nova on top of a 2.5 m block: a husk on it is hit; one on the floor 4 m below the burst's middle
    // is not (the floor at -1.5 m, the husk standing right under the burst, under the block, which is 2 m thick)
    const c = {}, out = {};
    const list = [[0, 2.5, 0, 8, 2.0, 8]], opts = { floor: -1.5 };
    play("mage", list, opts); at(0, 2.5, -1.5, 0); let on = add("husk", 0, 1.5, 2.5), under = add("husk", 0, -1.5, -1.5);
    const h = [on.hp, under.hp]; p.tool = 3; tap("tool"); run2(0.5); out.nova = [h[0] - on.hp, h[1] - under.hp];
    c.nova = out.nova[0] > 0 && out.nova[1] === 0;
    // the orb, which bursts where it strikes: fired at the husk on the block, the same
    play("mage", list, opts); at(0, 2.5, -3, 0); on = add("husk", 0, 1.5, 2.5); under = add("husk", 0, 1.5, -1.5); const g = [on.hp, under.hp];
    tap("heavy"); run2(1.6); out.orb = [g[0] - on.hp, g[1] - under.hp]; c.orb = out.orb[0] > 0 && out.orb[1] === 0;
    // it reaches as far up and down as sideways: Nova (5 m) at the edge of a 7.5 m block, a husk on the floor 3 m out
    // (its head 5.6 m below) is out of it, one on a 4 m block beside it (feet 3.5 m below) and one 4 m out on top are in it
    play("mage", [[0, 7.5, -4, 8, 7.5, 8], [-3.5, 4, 2.5, 1.4, 4, 1.4]]); at(0, 7.5, -0.5, 0); const far = add("husk", 0, 2.5, 0), mid = add("husk", -3.5, 2.5, 4), top = add("husk", 3.5, -2.5, 7.5);
    const f = [far.hp, mid.hp, top.hp]; p.tool = 3; tap("tool"); run2(0.5); out.reach = [f[0] - far.hp, f[1] - mid.hp, f[2] - top.hp];
    c.reach = out.reach[0] === 0 && out.reach[1] > 0 && out.reach[2] > 0;
    // a mine keeps the level it was laid on: a husk on a 2.5 m block over it does not set it off, one beside it on the floor does
    play("sapper", [[0, 2.5, 3, 4, 2.5, 4]]); at(0, 0, 0, 0); DF.plantMine(0, 0.7, 0); const hi = add("husk", 0, 1.0, 2.5), hp = hi.hp; run2(1.2); out.mine = { left: G.mines.length, lost: hp - hi.hp };
    c.mineHigh = G.mines.length === 1 && out.mine.lost === 0; only(); const lo = add("husk", 0.4, 0.7, 0), lp = lo.hp; run2(0.6); out.mineLow = { left: G.mines.length, lost: lp - lo.hp }; c.mineLow = G.mines.length === 0 && lo.hp < lp;
    return all(c, out);`),
  step("the lock", `
    // a fighter on the floor locks a husk on a 6 m block in view; not one behind a slab; and the lock holds as they climb
    const c = {}, out = {};
    const tall = [0, 6, 12, 4, 6, 4];
    play("fighter", [tall]); at(0, 0, 0, 0); let e = add("husk", 0, 10.5, 6); run2(1 / 60); tap("lock"); run2(1 / 60); c.view = p.lock === e;
    play("fighter", [tall, [0, 8, 5, 4, 8, 0.3]]); at(0, 0, 0, 0); e = add("husk", 0, 10.5, 6); run2(1 / 60); tap("lock"); run2(1 / 60); c.slab = p.lock === null;
    // a 2.4 m wall to climb before it, locked on the husk all the way
    play("fighter", [tall, [0, 2.4, 4, 8, 2.4, 4]]); at(0, 0, -3, 0); e = add("husk", 0, 10.5, 6); run2(1 / 60); tap("lock"); run2(1 / 60); const first = p.lock === e;
    let kept = true, hung = false; down("fwd"); run2(2, () => { kept = kept && p.lock === e; return p.z < 1.3; }); tap("jump");
    run2(2, () => { kept = kept && p.lock === e; hung = hung || p.state === "hang" || p.state === "climb"; if (hung && p.state === "free" && !p.air) up("fwd"); }); still(); run2(0.6);
    out.climb = { first, kept, hung, y: p.y, st: p.state }; c.climb = first && kept && hung && p.y === 2.4;
    return all(c, out);`, "t63-lock"),
  step("execute", `
    // a staggered husk 2.5 m up and 2 m off: no prompt, and a light is a plain swing; on the floor it is an execution
    const c = {}, out = {};
    const prompt = async () => { await new Promise((r) => setTimeout(r, 250)); const el = document.getElementById("prompt"); return el.style.display !== "none" && /Execute/.test(el.textContent); };
    const try_ = async (lv, list) => { play("fighter", list); at(0, 0, 0, 0); const e = add("husk", 0, 2, lv); e.state = "stagger"; e.t = 0; e.dur = 9; run2(1 / 60);
      const r = { near: DF.nearestStaggered() === e, prompt: await prompt() }; tap("light"); run2(2 / 60); r.st = p.state; r.dead = e.dead; return r; };
    out.up = await try_(2.5, [[0, 2.5, 3.8, 4, 2.5, 4]]); out.floor = await try_(0, []);
    c.up = !out.up.near && !out.up.prompt && out.up.st === "attack"; c.floor = out.floor.near && out.floor.prompt && out.floor.st === "execute";
    return all(c, out);`),
  step("bodies", `
    const c = {}, out = {};
    // a jump into a husk is stopped by it; a jump over a rat is not
    const leap = (type) => { play("fighter", []); at(0, 0, -6, 0); const e = add(type, 0, 3, 0); let jumped = false, most = -9;
      down("fwd"); down("sprint"); run2(3, () => { if (!jumped && p.z >= -0.2) { tap("jump"); jumped = true; } most = Math.max(most, p.z); if (jumped && !p.air && p.z > 0.5) { still(); } }); still();
      return { most: +most.toFixed(2), z: +p.z.toFixed(2), jumped }; };
    out.husk = leap("husk"); out.rat = leap("rat");
    c.husk = out.husk.jumped && out.husk.most < 3 - 0.5; c.rat = out.rat.jumped && out.rat.z > 3 + 1;
    // a player dropped on a body's head slides off: clear within 0.5 s, no step over 0.15 m, never up or back toward
    // it, and the body is not moved. It is staggered (or the dummy), so it stands still with nothing holding it
    const slide = (type, px, pz, list = [], bz = 0, yaw = 0) => { play("fighter", list); const b = DF.makeEnemy({ type, x: 0, z: bz, yaw: Math.PI, node: -1 }); G.enemies = [b];
      if (type !== "dummy") { b.state = "stagger"; b.t = 0; b.dur = 9; } at(px, b.def.top, bz + pz, yaw); const m = b.r + p.r;
      let n = 0, clear = null, most = 0, up_ = 0, back = 0, x = p.x, z = p.z, y = p.y, d = Math.hypot(p.x - b.x, p.z - b.z);
      run(1, () => { if (n > 0) { most = Math.max(most, Math.hypot(p.x - x, p.z - z)); up_ = Math.max(up_, p.y - y); const dd = Math.hypot(p.x - b.x, p.z - b.z); if (dd < d - 1e-6) back++; d = dd; if (clear === null && dd >= m - 1e-6) clear = n / 60; }
        x = p.x; z = p.z; y = p.y; n++; });
      return { clear, most: +most.toFixed(3), up: +up_.toFixed(3), back, y: +p.y.toFixed(3), moved: +Math.hypot(b.x, b.z - bz).toFixed(4) }; };
    const fine = (o) => o.clear !== null && o.clear <= 0.5 && o.most <= 0.15 && o.up <= 0 && o.back === 0 && o.y === 0 && o.moved === 0;
    out.centre = slide("brute", 0, 0); out.off = slide("brute", 0.2, 0); out.dummy = slide("dummy", 0, 0.1); out.huskSlide = slide("husk", 0.2, 0);
    // against a wall: right over the middle the way out behind them is a block's face 0.05 m off the brute; 0.2 m off
    // the middle toward it, the same; and the world's edge (a wall of the field) 0.05 m behind the brute, facing in
    const wall = [[0, 4, -3, 8, 4, 4]];
    out.wall = slide("brute", 0, 0, wall); out.wallOff = slide("brute", 0, -0.2, wall); out.edge = slide("brute", 0, 0, [], 39.1, Math.PI);
    for (const k of ["centre", "off", "dummy", "huskSlide", "wall", "wallOff", "edge"]) c["slide " + k] = fine(out[k]);
    // bodies 2.5 m apart in height do not push: a husk on a 2.5 m block and one on the floor at its foot, and the player under one.
    // Each stands where its level keeps it: on the block no nearer its edge than its radius, on the floor clear of the block
    play("fighter", [[0, 2.5, -2, 4, 2.5, 4]]); at(5, 0, 5, 0); const a = add("husk", 0, -0.5, 2.5), b2 = add("husk", 0.5, 0.5, 0); DF.separate();
    out.pair = [a.x, a.z, b2.x, b2.z].map((v) => +v.toFixed(3)); c.pair = out.pair.join() === "0,-0.5,0.5,0.5";
    only(); const hi = add("husk", 0, -0.5, 2.5); at(0, 0, 0.4, 0); DF.separate(); out.player = [p.x, p.z, hi.x, hi.z].map((v) => +v.toFixed(3));
    c.player = out.player.join() === "0,0.4,0,-0.5";
    // on one level they do
    only(); at(5, 0, 5, 0); const s1 = add("husk", 0, 2.7, 0), s2 = add("husk", 0.5, 3.5, 0); DF.separate(); c.level = Math.hypot(s1.x - s2.x, s1.z - s2.z) > Math.hypot(0.5, 0.8) + 0.01;
    return all(c, out);`),
];
