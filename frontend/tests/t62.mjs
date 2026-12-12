// Enemies' attacks and height: a ground attack passes under a player in the
// air, every other still reaches them, a bolt can be jumped, and nothing is
// gained by clearing a hit (docs/notes/height.md, "Fights").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t62.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep:
//   cave(cls, seed, gate)   a fresh run, the player at full health of 900, no shots or waves
//   alone(type, d)      the first enemy of a type in the world (one made at a husk's spot if there is
//                       none), the only one left, aware and still, and the player d metres in front of it
//   mk(type, x, z, yaw) a new enemy there, the only one
//   top()               a real jump, run to its top; the height
//   strike(e, name, each)   e's attack begun at its act and run to its end; the health lost and the
//                       player's lowest and highest feet over the steps it ran
//   slam(e, how)        the Warden's real slam from its wind-up to its landing, the player standing
//                       ("stand"), jumping at the right moment ("jump") or held at 1.3 m ("held")
//   gains()             what a clear could give: focus, perfect dodges and the score
const K = `
  const J = DF.JUMP, E = DF.EDEF;
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const cave = (cls = "fighter", seed = 99, gate) => { still(); DF.setClass(cls); DF.newRun(seed, gate); DF.show("play"); G.state = "play"; p = G.player; w = G.world;
    p.maxHp = p.hp = 900; p.iframe = 0; G.projs = []; G.waves = []; G.grabGrace = 0; return p; };
  const quiet = (e) => { e.aware = true; e.state = "idle"; e.t = 0; e.cd = 99; e.kx = e.kz = 0; e.atk = null; };
  const alone = (type, d) => { let e = G.enemies.find((q) => q.type === type);
    if (!e) { const h = G.enemies.find((q) => q.type === "husk"); e = DF.makeEnemy({ type, x: h.x, z: h.z, yaw: h.yaw, node: -1 }); }
    G.enemies = [e]; quiet(e);
    // the player d metres off on the side with the most open floor
    let best = null; for (let a = 0; a < 6.28; a += 0.2) { const x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d; if (w.fieldAt(x, z) >= 1.5 && w.los(e.x, e.z, x, z) && (!best || w.fieldAt(x, z) > best.f)) best = { x, z, f: w.fieldAt(x, z) }; }
    p.x = best.x; p.z = best.z; DF.heightClear(p, w.floorAt(p.x, p.z)); p.state = "free"; p.yaw = cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.px = p.x; cam.pz = p.z;
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z); return e; };
  const mk = (type, x, z, yaw = 0) => { const e = DF.makeEnemy({ type, x, z, yaw, node: -1 }); G.enemies = [e]; quiet(e); return e; };
  const top = () => { tap("jump"); run(1, () => !(p.air && p.vy <= 0)); return p.y; };
  const strike = (e, name, each) => { const hp = p.hp; let lo = Infinity, hi = -Infinity; e.atk = e.def.atks[name]; e.state = "act"; e.t = 0; e.hitDone = false;
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z); let n = 0;
    run(2, (i) => { if (each) each(i); lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); if (e.state !== "act" || e.hitDone) return false; n++; });
    return { lost: hp - p.hp, lo, hi, done: e.hitDone, n }; };
  const slam = (e, how) => { const a = e.def.atks.slam, hp = p.hp; e.atk = a; e.state = "wind"; e.t = a.wind; e.hitDone = false; let jumped = false, at = null;
    run(3, () => { if (how === "held") { p.y = 1.3; p.vy = 0; p.air = true; p.state = "air"; }
      if (how === "jump" && !jumped && e.state === "act" && e.t >= a.act - 0.36) { tap("jump"); jumped = true; }
      if (at !== null) return false; if (e.state === "rec") at = p.y; });
    return { lost: hp - p.hp, at, landed: e.state === "rec" || at !== null }; };
  const gains = () => JSON.stringify([p.focus, G.run.dodge, G.run.score, G.run.hits, G.run.tier, G.run.meter, G.run.taken, G.run.broke, G.slowT > 0]);
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("jump the slam", `
    const c = {}, out = {};
    // the real Warden of cave 99, 8 m off: standing, his slam hurts; jumped, its landing passes under the feet
    cave(); let e = alone("warden", 8); out.stand = slam(e, "stand"); c.stand = out.stand.landed && out.stand.lost === E.warden.atks.slam.dmg;
    cave(); e = alone("warden", 8); out.jump = slam(e, "jump"); c.jump = out.jump.landed && out.jump.at > 0.4 && out.jump.lost === 0;
    // the brute's crush, the same: a player at the top of a jump is not touched, one standing is
    cave(); e = alone("brute", 2.5); out.crushStand = strike(e, "crush"); c.crushStand = out.crushStand.done && out.crushStand.lost > 0;
    cave(); e = alone("brute", 2.5); top(); out.crushJump = strike(e, "crush"); c.crushJump = out.crushJump.done && out.crushJump.lo > 0.4 && out.crushJump.lost === 0;
    c.ground = E.warden.atks.slam.ground === 0.4 && E.brute.atks.crush.ground === 0.4;
    return all(c, out);`),
  step("jump the aftershock", `
    const c = {}, out = {}, o = DF.WARDEN2.wave;
    // a wave rolling out from 6 m off, as the Warden for two's slam starts one: jumped as its front comes, it passes under
    const wave = (jump) => { cave(); const hp = p.hp, x = p.x + 6, z = p.z; DF.waveStart(x, z, o); let jumped = false, at = null;
      run(3, () => { const v = G.waves[0]; if (!v) return false; const r = (v.t - o.wait) * o.speed, d = Math.hypot(p.x - x, p.z - z) - o.band / 2;
        if (jump && !jumped && r >= d - o.speed * 0.3) { tap("jump"); jumped = true; } if (v.hit && at === null) at = p.y; });
      return { lost: hp - p.hp, at }; };
    out.stand = wave(false); out.jump = wave(true);
    c.stand = out.stand.lost === o.dmg; c.jump = out.jump.at > 0.4 && out.jump.lost === 0; c.ground = o.ground === 0.4;
    return all(c, out);`),
  step("the tail", `
    // Old Sluicejaw's tail covers 0.8 m: feet at 0.9 m clear it, at 0.5 m they are hit, and so is one standing
    const c = {}, out = {}; cave(); const e = mk("croc", p.x, p.z + 3, Math.PI), a = E.croc.atks.tail;
    const tail = (y) => { p.hp = p.maxHp; p.iframe = 0; p.state = y > 0 ? "air" : "free"; DF.heightClear(p, y); p.air = y > 0; return [DF.hurtPlayer(a.dmg, e, a), p.maxHp - p.hp]; };
    out.y9 = tail(0.9); out.y5 = tail(0.5); out.y0 = tail(0);
    c.clear = out.y9[0] === "none" && out.y9[1] === 0; c.low = out.y5[0] === "hit" && out.y5[1] === a.dmg; c.stand = out.y0[0] === "hit";
    c.ground = a.ground === 0.8 && E.croc.atks.rear.ground === 0.4;
    // the rear, a ground attack: 0.5 m clears it
    p.hp = p.maxHp; p.state = "air"; DF.heightClear(p, 0.5); p.air = true; out.rear = DF.hurtPlayer(E.croc.atks.rear.dmg, e, E.croc.atks.rear); c.rear = out.rear === "none";
    // the falling ceiling reaches every height
    p.hp = p.maxHp; p.iframe = 0; DF.heightClear(p, 1.3); p.air = true; p.state = "air"; const k = { x: p.x + 1, z: p.z, yaw: 0, id: 0 };
    out.fall = DF.hurtPlayer(DF.CROC.fallDmg, null, { dmg: DF.CROC.fallDmg, unb: true, px: k.x, pz: k.z, r: Infinity }); c.fall = out.fall === "hit";
    return all(c, out);`),
  step("the eel", `
    // the eel's shock covers 0.4 m of its pool: a player standing in it is hurt, one 0.6 m over it is not
    const c = {}, out = {}; cave("fighter", 5, "sewer"); G.enemies = [];
    const big = w.bodies.filter((b) => w.nodes[b.room] && w.nodes[b.room].kind === "pool").sort((a, b) => b.n - a.n)[0];
    const pts = []; for (let x = big.x - 25; x <= big.x + 25; x += 0.5) for (let z = big.z - 25; z <= big.z + 25; z += 0.5) if (w.waterAt(x, z) === 1 && w.bodyAt(x, z) === big.id && w.fieldAt(x, z) >= 1) pts.push({ x, z });
    const a = pts[0], b = pts.find((q) => Math.hypot(q.x - a.x, q.z - a.z) > 2.5);
    const e = mk("eel", a.x, a.z); e.body = big.id; p.x = b.x; p.z = b.z;
    const shock = (y) => { p.hp = p.maxHp; p.iframe = 0; DF.heightClear(p, y); p.air = y > 0; p.state = y > 0 ? "air" : "free"; DF.eelShock(e, w, p); return p.maxHp - p.hp; };
    out.stand = shock(0); out.over = shock(0.6); out.low = shock(0.3);
    c.stand = out.stand === DF.EEL.dmg; c.over = out.over === 0; c.low = out.low === DF.EEL.dmg; c.ground = DF.EEL.ground === 0.4;
    return all(c, out);`),
  step("a swing still lands", `
    // a husk's swipe and a brute's first sweep hit a player at the top of a jump, in the cave
    const c = {}, out = {};
    cave(); let e = alone("husk", 1.6); out.top = top(); out.husk = strike(e, "swipe"); c.husk = out.husk.done && out.husk.lo > 1 && out.husk.lost === E.husk.atks.swipe.dmg;
    cave(); e = alone("brute", 2.5); top(); out.brute = strike(e, "sw1"); c.brute = out.brute.done && out.brute.lo > 1 && out.brute.lost === E.brute.atks.sw1.dmg;
    // for the screenshot: a husk's swipe at a player at the top of a jump, seen from the side
    cave(); e = alone("husk", 1.6); top(); e.atk = E.husk.atks.swipe; e.state = "act"; e.t = 0; e.hitDone = false; e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    cam.yaw = p.yaw + 1.3; cam.pitch = 0.1; run(4 / 60);
    return all(c, out);`, "t62-swing"),
  step("ledges", `
    // a husk on the floor beside a 1.3 m block reaches the player standing on it; beside a 2.5 m one it does not
    const c = {}, out = {}; world([[0, 1.3, 0, 4, 1.3, 4], [12, 2.5, 0, 4, 2.5, 4]]); p.maxHp = p.hp = 900;
    const on = (x, y) => { at(x, y, 1.4, 0); p.iframe = 0; const e = mk("husk", x, 3.6, Math.PI); return strike(e, "swipe"); };
    out.low = on(0, 1.3); out.high = on(12, 2.5);
    c.low = out.low.done && out.low.lost === E.husk.atks.swipe.dmg && !p.air; c.high = out.high.done && out.high.lost === 0 && out.high.lo === 2.5;
    return all(c, out);`),
  step("a bolt can be jumped", `
    const c = {}, out = {}, a = E.spit.atks.shot;
    // the spitter's real shot at a player standing 7.5 m off flies level; a jump as it comes takes the feet over it
    const fire = (jump) => { cave(); const e = alone("spit", 7.5); e.atk = a; e.state = "wind"; e.t = a.wind; const hp = p.hp; run(1 / 60); const pr = G.projs[0]; G.enemies = [];
      if (!pr) return { none: true }; const sl = pr.sl, lv = pr.lv; let jumped = false, lo = Infinity, inside = 0;
      run(2, () => { if (!G.projs.includes(pr)) return false; const d = Math.hypot(pr.x - p.x, pr.z - p.z); if (jump && !jumped && d <= 0.8 + 14 * 0.3) { tap("jump"); jumped = true; }
        if (d < 0.8) { inside++; lo = Math.min(lo, p.y); } });
      return { lost: hp - p.hp, sl, lv, y: pr.y, lo, inside, gone: !G.projs.includes(pr) }; };
    out.stand = fire(false); out.jump = fire(true);
    c.stand = out.stand.lost === a.dmg && out.stand.sl === 0 && out.stand.lv === 0;
    c.jump = out.jump.lost === 0 && out.jump.inside > 2 && out.jump.lo > out.jump.y && out.jump.sl === 0;
    // fired at a player on a 2.5 m block, it climbs to them and hits; a wall between stops it
    const block = (wall) => { world([[0, 2.5, 8, 4, 2.5, 4], ...(wall ? [[0, 4, 4, 4, 4, 0.5]] : [])]); p.maxHp = p.hp = 900; at(0, 2.5, 8, Math.PI);
      const e = mk("spit", 0, 0, 0); DF.shoot(e, 0, a.dmg, 14); G.enemies = []; const pr = G.projs[G.projs.length - 1], sl = pr.sl; let far = 0;
      run(2, () => { if (!G.projs.includes(pr)) return false; far = pr.z; }); return { lost: p.maxHp - p.hp, sl, far }; };
    out.up = block(false); out.wall = block(true);
    c.up = out.up.lost === a.dmg && out.up.sl > 0; c.wall = out.wall.lost === 0 && out.wall.far < 4;
    // one at a player on the floor of that world, at its own level, flies level
    world([]); at(0, 0, 8, Math.PI); const e = mk("spit", 0, 0, 0); DF.shoot(e, 0, a.dmg, 14); c.level = G.projs[G.projs.length - 1].sl === 0;
    // its own level counts on a block too: one there is hit by a level shot that flies over its head as ever
    c.meets = DF.shotMeets({ lv: 0, y: 2.69 }, 0, 1.8) && !DF.shotMeets({ lv: 0, y: 1.19 }, 1.3, 3.1) && DF.shotMeets({ lv: 0, y: 3.2 }, 2.5, 4.3);
    // the shot in flight on its way up to a block, for the screenshot
    world([[0, 2.5, 8, 4, 2.5, 4]]); at(0, 2.5, 8, Math.PI); const e2 = mk("spit", 0, 0, 0); G.enemies = [e2]; e2.cd = 99; cam.yaw = Math.PI + 0.6; cam.pitch = 0.2; run(0.5); DF.shoot(e2, 0, a.dmg, 14); run(0.38);
    return all(c, out);`, "t62-bolt"),
  step("nothing gained", `
    // a slam cleared by a jump gives no focus, no perfect dodge and no score, and breaks nothing
    const c = {}, out = {}; cave(); let e = alone("warden", 8); p.focus = 40; let was = gains(); out.jump = slam(e, "jump"); out.was = was; out.now = gains();
    c.jump = out.jump.at > 0.4 && out.jump.lost === 0 && out.now === was;
    // inside a dodge's invulnerability too: the slam reaches no player 1 m up, so no perfect dodge is earned
    const a = E.warden.atks.slam, dodge = (y) => { p.state = "dodge"; p.iframe = 0.15; p.dFree = false; p.pdUsed = false; G.slowT = 0; DF.heightClear(p, y); p.air = y > 0; was = gains(); return [DF.hurtPlayer(a.dmg, e, a), was === gains(), p.pdUsed]; };
    out.up = dodge(1); out.down = dodge(0);
    c.up = out.up[0] === "none" && out.up[1] && !out.up[2];
    // the same on the ground is a perfect dodge, as ever
    c.down = out.down[0] === "none" && !out.down[1] && out.down[2];
    return all(c, out);`),
  step("seized in the air", `
    // a hold that reaches a jumping player takes them, and once it lets go they fall and land
    const c = {}, out = {}; cave(); const e = alone("husk", 1.5); e.atk = E.husk.atks.swipe; e.state = "hold"; out.top = top();
    out.took = DF.grabPlayer(e, { dps: 0, tx: e.x, tz: e.z, speed: 0, max: 0.1, mash: false }); out.held = p.state === "held" && p.air;
    run(0.15); out.mid = [p.state, p.y]; run(2, () => !(p.state === "free" && !p.air));
    c.took = out.took && out.held; c.free = out.mid[0] !== "held" && out.mid[1] > 0.5 && p.state === "free" && !p.air && p.y === w.floorAt(p.x, p.z);
    // a ground hold (her swallow) passes under one at the top of a jump
    G.grabGrace = 0; p.iframe = 0; e.atk = E.mother.atks.swallow; e.state = "hold"; top(); out.under = DF.grabPlayer(e, { dps: 0, tx: e.x, tz: e.z, speed: 0 }); c.under = !out.under && p.state !== "held";
    return all(c, out);`),
  step("clouds keep to their level", `
    // a puffer's spore cloud blots a player standing in it and not one held 1.5 m over it (it reaches r, 1.2 m,
    // up and down); a bloater's poison the same. Both clouds carry the level they were made on
    const c = {}, out = {}; cave("fighter", 5, "grove");
    const cloud = (type, y) => { G.enemies = []; G.clouds = []; G.blots = []; p.hp = p.maxHp; p.iframe = 0; DF.heightClear(p, y); p.state = y > 0 ? "air" : "free";
      const e = DF.makeEnemy({ type, x: p.x, z: p.z, yaw: 0, node: -1 }); DF.EBEH[type].death(e); const lv = G.clouds[0].lv;
      run(1.2, () => { if (y > 0) { p.y = y; p.vy = 0; p.air = true; p.state = "air"; } });
      return { lv, blots: G.blots.length, lost: p.maxHp - p.hp }; };
    out.sporeStand = cloud("puffer", 0); out.sporeOver = cloud("puffer", 1.5); out.poisonStand = cloud("bloater", 0); out.poisonOver = cloud("bloater", 1.6);
    c.spore = out.sporeStand.lv === 0 && out.sporeStand.blots > 0 && out.sporeOver.blots === 0;
    c.poison = out.poisonStand.lv === 0 && out.poisonStand.lost > 0 && out.poisonOver.lost === 0;
    // a type with no top is taken as a standing body (JUMP.body), not as reaching nothing
    const e = DF.makeEnemy({ type: "husk", x: p.x, z: p.z + 2, yaw: 0, node: -1 }); e.def = { ...E.husk, top: undefined }; DF.heightClear(p, 1.9); p.air = true;
    out.noTop = [DF.atkReaches(e, {}), (p.y = 2.1, DF.atkReaches(e, {}))]; c.noTop = out.noTop[0] === true && out.noTop[1] === false;
    return all(c, out);`),
  step("off means off", `
    // with the switch off, height counts for nothing: a player held 1.3 m up is hurt by the slam
    const c = {}, out = {}; DF.setJump(false); try { cave(); const e = alone("warden", 8); out.held = slam(e, "held"); } finally { DF.setJump(true); }
    c.off = out.held.landed && out.held.at > 1 && out.held.lost === E.warden.atks.slam.dmg; c.on = DF.jumpOn();
    return all(c, out);`),
  step("a rank keeps it", `
    // every ground of EDEF (the overgrown brute's is the brute's), and none lost in a rank's or two players' copies
    const c = {}, D = DF.rankDefs("D"), two = DF.coopTwoDefs(D), have = {}, bad = [];
    for (const [k, d] of Object.entries(E)) for (const [n, a] of Object.entries(d.atks || {})) if (a.ground !== undefined) { have[k + "." + n] = a.ground; if (!D[k] || D[k].atks[n].ground !== a.ground) bad.push(k + "." + n); }
    const want = { "brute.crush": 0.4, "obrute.crush": 0.4, "warden.slam": 0.4, "croc.rear": 0.4, "croc.tail": 0.8, "mother.sweep": 0.8, "mother.swallow": 0.4, "mother.lanes": 0.4 };
    c.want = JSON.stringify(Object.entries(have).sort()) === JSON.stringify(Object.entries(want).sort()); c.rank = !bad.length;
    // every type has a height for the band of its other attacks
    c.tops = Object.values(E).every((d) => d.top > 0);
    c.two = two.warden.atks.slam.ground === 0.4 && two.warden.atks.slam.after.ground === 0.4 && DF.EEL.ground === 0.4;
    return all(c, { have, bad });`),
];
