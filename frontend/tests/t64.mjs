// Enemies on their own level among blocks, cover from a player out of reach on
// a ledge, and course 8, "fight" (docs/notes/height.md, "Enemies on their
// level" and "The test world").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t64.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t64-fight.png: from the 2.5 m block, the husk up there
// beside the player, and past it the brute, the husk and the spitter on the
// pen's floor, the last two tagged (a tag shows only for a foe in sight).
import { jstep } from "./lib/jump.mjs";

// on top of jstep:
//   play(cls, list, opts)   a world of blocks, the class picked, the keys let go, no shots, health to spare
//   add(type, x, z, lv, yaw) a new enemy made on level lv (makeEnemy's s.lv)
//   hunt(e)                 e hunting the player, in chase
//   keep()                  the player kept alive and at full health
//   far(b, e)               how far e's middle is from block b's footprint on the flat, 0 over it
const K = `
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump", "lock"]) up(a); };
  const play = (cls, list, opts) => { still(); world(list, opts); DF.setClass(cls); p = G.player; p.maxHp = p.hp = 9999; G.enemies = []; G.projs = []; G.pending = []; return p; };
  const add = (type, x, z, lv = 0, yaw = 0) => { const e = DF.makeEnemy({ type, x, z, yaw, node: -1, lv }); G.enemies.push(e); return e; };
  const hunt = (e) => { e.aware = true; e.state = "chase"; e.t = 0; e.lost = 0; e.lsx = p.x; e.lsz = p.z; };
  const keep = () => { p.hp = p.maxHp; };
  const far = (b, e) => Math.hypot(Math.max(b.x0 - e.x, 0, e.x - b.x1), Math.max(b.z0 - e.z, 0, e.z - b.z1));
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("levels", `
    const c = {}, out = {};
    // a world with no blocks is its own level, as every existing world is
    DF.newRun(99); DF.show("play"); c.flat = DF.levelOf(G.world, 0) === G.world && DF.eWorld(G.enemies[0]) === G.world && G.enemies.every((e) => e.lv === 0);
    // a level: inside its ground less the blocks standing on it, true to 6 m outside, kept on the world
    play("fighter", [[0, 0, 0, 10, 1, 10], [2, 1.3, 2, 2, 1.3, 2], [-2, 2.5, -2, 2, 2.5, 2]], { floor: -12 });
    const L = DF.levelOf(w, 0), hi = DF.levelOf(w, 1.3);
    out.f = [L.fieldAt(-3, 3), L.fieldAt(2, 2), L.fieldAt(9, 0), L.fieldAt(30, 0), hi.fieldAt(2, 2), hi.fieldAt(0, 0)].map((v) => +v.toFixed(3));
    c.inside = Math.abs(L.fieldAt(-3, 3) - 2) < 0.01;
    c.block = Math.abs(L.fieldAt(2, 2) + 1) < 0.01;
    c.out = Math.abs(L.fieldAt(9, 0) + 4) < 0.01 && Math.abs(L.fieldAt(30, 0) + 6) < 0.01;
    c.top = Math.abs(hi.fieldAt(2, 2) - 1) < 0.01 && hi.fieldAt(0, 0) < -1.4;
    c.kept = DF.levelOf(w, 0) === L && L.blocks === w.blocks;
    // made on a level by its spawn, or on what is under it
    c.made = add("husk", 2, 2, 1.3).lv === 1.3 && DF.makeEnemy({ type: "husk", x: -2, z: -2, yaw: 0, node: -1 }).lv === 2.5 && DF.makeEnemy({ type: "husk", x: 3, z: -3, yaw: 0, node: -1 }).lv === 0;
    return all(c, out);`),
  step("round, not through", `
    // a husk on the floor reaches a player behind a block 4 m wide, high and low, and is never inside it
    const c = {}, out = {};
    for (const h of [2.5, 1.3]) {
      play("fighter", [[0, h, 0, 4, h, 2]]); const b = w.blocks[0]; at(0, 0, 4, Math.PI);
      const e = add("husk", 0, -4, 0, 0); hunt(e); let deep = -9, mid = false, t = -1;
      run(12, (i) => { keep(); at(0, 0, 4, Math.PI); deep = Math.max(deep, e.r - far(b, e)); mid = mid || far(b, e) === 0;
        if (t < 0 && Math.hypot(e.x - p.x, e.z - p.z) < e.r + p.r + 1) t = i / 60; });
      out[h] = { reached: +t.toFixed(2), deep: +deep.toFixed(3) };
      c["reached " + h] = t > 0 && t < 10; c["never in " + h] = !mid && deep <= 0.02 && e.lv === 0; }
    return all(c, out);`),
  step("never off", `
    // a husk and a brute on a 2.5 m block, chased round, struck with every class's heavy and caught in a burst, never leave it
    const c = {}, out = {}, list = [[0, 2.5, 0, 6, 2.5, 6]];
    play("fighter", list); const b = w.blocks[0];
    const hu = add("husk", -1.5, 0, 2.5), br = add("brute", 1.5, 0, 2.5), es = [hu, br]; let least = 9, off = 0;
    const watch = () => { keep(); for (const e of es) { e.hp = 1e6; const m = Math.min(e.x - b.x0, b.x1 - e.x, e.z - b.z0, b.z1 - e.z); least = Math.min(least, m); if (m < 0 || e.lv !== 2.5) off++; } };
    // chased round: the player runs a ring near the edge
    at(0, 2.5, 2.2, Math.PI / 2); es.forEach(hunt);
    run(6, (i) => { watch(); const a = i / 60; cam.yaw = a * 1.2 + Math.PI / 2; down("fwd"); }); still();
    out.chased = +least.toFixed(3);
    // every class's heavy at each, from the middle toward the edge, and a burst behind them
    for (const cls of Object.keys(DF.CLASSES)) for (const e of es) {
      DF.setClass(cls); p = G.player; p.maxHp = p.hp = 9999; e.x = 1.9; e.z = 0; e.state = "chase"; e.cd = 9; const o = es.find((q) => q !== e); o.x = -2; o.z = -2;
      at(-0.2, 2.5, 0, Math.PI / 2); p.lock = e; tap("heavy"); run(1.6, watch); still(); }
    for (const e of es) { e.x = 1.6; e.z = 1.6; }
    DF.explode(0, 0, 4, 20, 10, [1, 0.6, 0.2], 2.5); run(1.5, watch);
    out.least = +least.toFixed(3); out.off = off; out.dead = es.map((e) => e.dead);
    c.on = off === 0 && es.every((e) => e.lv === 2.5 && !e.dead);
    return all(c, out);`),
  step("cover", `
    // a husk that sees the ranger on a 2.5 m block: cover after 3 s, out of sight within 6 s of it, home after 8 s; back to chase
    // when the player lands beside it; hit on its way to cover, or on its way home, it takes cover again
    const C = DF.COVER, c = {}, out = {}, list = [[0, 2.5, 0, 4, 2.5, 4], [0, 3, -5, 6, 3, 1]];
    const setup = () => { play("ranger", list); at(0, 2.5, 0, 0); const e = add("husk", 0, 5, 0, Math.PI); hunt(e); return e; };
    // the last time in cover that the player can see it, and where it hides
    let e = setup(), t0 = -1, seen = -1, home = -1, spot = null; c.sees = DF.eSees(e) && !DF.canReach(e);
    run(14, (i) => { keep(); at(0, 2.5, 0, 0); const t = i / 60;
      if (t0 < 0 && e.state === "cover") t0 = t; if (e.state === "cover" && DF.inSight(e)) seen = t; if (e.state === "cover") spot = e.cov;
      if (t0 >= 0 && home < 0 && e.state === "return") home = t; });
    out.times = [t0, seen, home].map((v) => +v.toFixed(2)); out.spot = spot && [spot.x, spot.z, spot.seen]; out.numbers = C;
    c.after = Math.abs(t0 - C.after) <= 0.2; c.hidden = !!spot && !spot.seen && seen - t0 <= 6; c.home = Math.abs(home - t0 - C.stay) <= 0.2;
    // the player comes down beside it while it hides
    e = setup(); run(C.after + 2, () => { keep(); at(0, 2.5, 0, 0); }); const was = e.state;
    at(e.x + 1.2, 1.5, e.z); p.air = true; let land = -1, back = -1;
    run(2, (i) => { keep(); if (land < 0 && !p.air) land = i / 60; if (back < 0 && e.state === "chase") back = i / 60; });
    out.land = [was, +land.toFixed(3), +back.toFixed(3)]; c.landing = was === "cover" && land >= 0 && back >= 0 && back - land <= 0.2;
    // hit on its way to cover
    e = setup(); run(C.after + 0.3, () => { keep(); at(0, 2.5, 0, 0); }); const going = e.state === "cover" && e.speed > 0;
    DF.hitEnemy(e, 1, 1); const hit = e.state; let again = -1;
    run(2, (i) => { keep(); at(0, 2.5, 0, 0); if (again < 0 && e.state === "cover") again = i / 60; });
    out.toCover = [going, hit, +again.toFixed(2)]; c.toCover = going && hit === "hit" && again >= 0 && again < 1;
    // hit on its way home
    e = setup(); run(C.after + C.stay + 0.2, () => { keep(); at(0, 2.5, 0, 0); }); const ret = e.state === "return" && !e.aware;
    // woken, it hunts COVER.after afresh before it hides again (giveUp let go of what it had counted)
    DF.hitEnemy(e, 1, 1); again = -1; const nr = e.nrT;
    run(C.after + 2, (i) => { keep(); at(0, 2.5, 0, 0); if (again < 0 && e.state === "cover") again = i / 60; });
    out.homeHit = [ret, nr, +again.toFixed(2)]; c.homeHit = ret && nr === 0 && again >= C.after - 0.5 && again < C.after + 1.5;
    return all(c, out);`),
  step("a yank keeps its level", `
    // the Enforcer on the floor grapples a husk up on a 4 m block at 2.5 m (z -2 to 2), from 9 m and from 13.5 m:
    // it comes as far as the block's edge and no further, and never hangs off it
    const c = {}, out = {};
    for (const d of [9, 13.5]) {
      play("enforcer", [[0, 2.5, 0, 4, 2.5, 4]], { floor: -12 }); at(0, 0, -1.5 + d, Math.PI);
      const e = add("husk", 0, -1.5, 2.5); p.lock = e; const L = DF.eWorld(e);
      const went = DF.startGrapple() !== false && !!e.yank, to = e.yank && [+e.yank.tx.toFixed(2), +e.yank.tz.toFixed(2)];
      let worst = Infinity, z = -Infinity;
      run(3, () => { keep(); worst = Math.min(worst, L.fieldAt(e.x, e.z)); z = Math.max(z, e.z); });
      out[d] = { to, z: +z.toFixed(2), worst: +worst.toFixed(3), lv: e.lv };
      c["pulled" + d] = went && z > 1 && e.lv === 2.5;
      c["on" + d] = worst > -0.05;
    }
    // the backstop: one put where its level's field is flat (-LEVEL_OUT) goes back to where it last stood on it
    play("fighter", [[0, 2.5, 0, 4, 2.5, 4]], { floor: -12 }); at(0, 0, 20, Math.PI);
    const e = add("husk", 0, 1, 2.5), L = DF.eWorld(e); run(0.2, keep); const was = [e.x, e.z];
    e.x = 0; e.z = 12.9; const off = L.fieldAt(e.x, e.z); run(1 / 60, keep);
    out.back = [+off.toFixed(2), +e.x.toFixed(2), +e.z.toFixed(2)];
    c.back = off <= -5.99 && Math.hypot(e.x - was[0], e.z - was[1]) < 0.2 && L.fieldAt(e.x, e.z) >= 0;
    return all(c, out);`),
  step("nowhere to hide", `
    // the player on a thin pillar over a level the size of a room sees all of it: the husk goes to its furthest point
    const c = {}, out = {}; play("ranger", [[0, 0, 0, 10, 1, 10], [0, 2.5, 0, 1, 2.5, 1]], { floor: -12 }); at(0, 2.5, 0, 0);
    const e = add("husk", 0, 2.5, 0); hunt(e); const L = DF.eWorld(e);
    let best = 0; for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (L.fieldAt(x, z) >= e.r + 0.25) best = Math.max(best, Math.hypot(x, z));
    run(3.5, () => { keep(); at(0, 2.5, 0, 0); }); const s = e.cov;
    run(4, () => { keep(); at(0, 2.5, 0, 0); });
    out.spot = s && [s.x, s.z, s.seen]; out.best = +best.toFixed(3); out.at = [+e.x.toFixed(2), +e.z.toFixed(2), e.state];
    c.spot = !!s && s.seen === true && Math.abs(Math.hypot(s.x, s.z) - best) < 1e-6;
    c.there = e.state === "cover" && Math.hypot(e.x - s.x, e.z - s.z) < 0.7 && e.lv === 0;
    return all(c, out);`),
  step("a spitter stays", `
    // with a ranged attack it keeps shooting from the floor at the player on a 2.5 m block
    const c = {}, out = {}; play("fighter", [[0, 2.5, 0, 4, 2.5, 4]]); at(0, 2.5, 0, 0);
    const e = add("spit", 0, 9, 0, Math.PI); hunt(e); const shots = new Set(); let cover = false;
    run(12, () => { keep(); at(0, 2.5, 0, 0); cover = cover || e.state === "cover"; for (const q of G.projs) if (q.src === e) shots.add(q); });
    out.shots = shots.size; out.nrT = +e.nrT.toFixed(2);
    c.stays = !cover && e.lv === 0 && shots.size >= 3;
    return all(c, out);`),
  step("flat ground", `
    // in cave 99 no enemy ever takes cover in a minute of being hunted round the first rooms
    DF.newRun(99); DF.show("play"); p = G.player; w = G.world; const seen = new Set(); let most = 0;
    for (const e of G.enemies) if (!e.def.boss) { e.aware = true; e.state = "chase"; }
    run(60, (i) => { keep(); cam.yaw = Math.sin(i / 200) * 2; down("fwd"); for (const e of G.enemies) { seen.add(e.state); most = Math.max(most, e.nrT || 0); } }); still();
    return { pass: !seen.has("cover") && most === 0, states: [...seen], most };`),
  step("the trap", `
    // jumped it does nothing, stood in it hurts; a warning of 1 s before each slam
    const c = {}, out = {}; still(); DF.enterCourse("fight"); DF.show("play"); p = G.player; w = G.world; G.enemies = [];
    const tr = G.course.trap, T = DF.COURSE_TRAP; c.made = !!tr && tr.t === 0 && T.every === 4 && T.warn === 1;
    at(tr.x, tr.lv, tr.z); let warn = -1, hp0 = p.hp, slam = -1;
    run(4.5, (i) => { if (warn < 0 && G.rings.some((r) => r.kind === "warn" && r.x === tr.x && r.z === tr.z)) warn = i / 60; if (slam < 0 && p.hp < hp0) slam = i / 60; });
    out.stood = [+warn.toFixed(3), +slam.toFixed(3), hp0 - p.hp]; c.warned = Math.abs(warn - 3) < 0.03; c.hurts = Math.abs(slam - 4) < 0.03 && hp0 - p.hp > 0;
    // jumped at the top of the jump as it comes down
    DF.courseReset(); p = G.player; G.enemies = []; at(tr.x, tr.lv, tr.z); const hp1 = p.hp, tr2 = G.course.trap; let high = 0;
    run(4 - 0.35, () => { keep(); }); p.hp = hp1; tap("jump"); run(1, () => { if (tr2.t < 0.05) high = p.y - tr2.lv; });
    out.jumped = [hp1 - p.hp, +high.toFixed(2)]; c.jumped = p.hp === hp1 && high > 0.4;
    return all(c, out);`),
  step("reset", `
    // the fight's foes: two husks, a brute and a spitter, at their posts at full health, with no slot; a fall makes them anew
    const c = {}, out = {}; still(); DF.enterCourse("fight"); DF.show("play"); p = G.player; w = G.world;
    const k = DF.courseOf(w, "fight"), kinds = () => G.enemies.map((e) => e.type).sort().join();
    const fresh = () => G.enemies.length === 4 && kinds() === "brute,husk,husk,spit" && G.enemies.every((e) => !e.dead && e.hp === e.def.hp && e.x === e.hx && e.z === e.hz && e.slot === undefined && e.state === "idle");
    c.made = fresh(); out.levels = G.enemies.map((e) => e.lv);
    c.levels = G.enemies.some((e) => e.lv === 2.5) && G.enemies.every((e) => DF.supportAt(w, e.x, e.z, e.lv + 0.01).y === e.lv);
    // hurt, moved and one killed, then off the edge
    const was = G.enemies.slice(); for (const e of was) { e.x += 1; e.hp = 1; } DF.hitEnemy(was[0], 99, 0);
    let spot = null; for (let i = 0; i <= 40 && !spot; i++) for (let j = 0; j <= 40 && !spot; j++) { const x = k.box.x0 + ((k.box.x1 - k.box.x0) * i) / 40, z = k.box.z0 + ((k.box.z1 - k.box.z0) * j) / 40; if (DF.supportAt(w, x, z, 50, 0.6).b === null && DF.courseAt(w, x, z) === k) spot = { x, z }; }
    const me = p; at(spot.x, 1, spot.z); run(3, () => G.player === me); p = G.player;
    c.fell = G.player !== me && G.course.at === "fight" && fresh() && G.enemies.every((e) => !was.includes(e));
    // another course has none, and the fight's are made again on walking in
    still(); DF.enterCourse("tower"); c.tower = G.enemies.length === 0 && G.course.trap === null;
    DF.enterCourse(null); p = G.player; const pad = k.pad;
    const n = (() => { let i = 0; while (i < 1200 && Math.hypot(pad.x - p.x, pad.z - p.z) > 0.2) { cam.yaw = Math.atan2(pad.x - p.x, pad.z - p.z); down("fwd"); run(1 / 60); i++; } still(); return i; })();
    c.walked = n < 1200 && G.course.at === "fight" && fresh() && !!G.course.trap;
    return all(c, out);`),
  step("drawn on its level", `
    // a husk on a 5 m block: its shadow, eyes and tag 5 m up
    play("fighter", [[0, 5, 0, 8, 5, 8]]); at(0, 5, -4, 0); const e = add("husk", 0, 1, 5, Math.PI); e.aware = true;
    cam.pitch = 0.3; for (let i = 0; i < 60; i++) DF.camUpdate(1 / 60);
    const blobs = [], eyes = [], R = DF.R, b0 = R.blob, s0 = R.sprite;
    R.blob = (...a) => { if (Math.hypot(a[0] - e.x, a[1] - e.z) < 0.01) blobs.push(a[6]); return b0(...a); };
    R.sprite = (...a) => { if (Math.hypot(a[0] - e.x, a[2] - e.z) < 1) eyes.push(a[1]); return s0(...a); };
    try { DF.render(); } finally { R.blob = b0; R.sprite = s0; }
    const root = e.fig.root.p[1];
    return { pass: blobs.length > 0 && blobs.every((y) => Math.abs(y - 5.12) < 0.01) && eyes.length >= 2 && eyes.every((y) => y > 5 + 1.2) && Math.abs(root - 5) < 1e-9, blobs, eyes: eyes.map((y) => +y.toFixed(2)), root };`),
  step("cost", `
    // levelOf's build on the test world, and a step with the four foes hunting a player out of reach (reported, not judged)
    const out = {}; const wc = DF.genCourse(), t0 = performance.now(); for (const lv of [0, 1.3, 2.5]) DF.levelOf(wc, lv); out.build3ms = +(performance.now() - t0).toFixed(1);
    out.kB = +(3 * (wc.W + 1) * (wc.H + 1) * 4 / 1024).toFixed(1);
    still(); DF.enterCourse("fight"); DF.show("play"); p = G.player; w = G.world; const k = DF.courseOf(w, "fight"), B = w.blocks[k.way[3].b];
    // the player on the middle of the 2.5 m block, the foes on it and under it hunting
    at((B.x0 + B.x1) / 2, B.y1, (B.z0 + B.z1) / 2); for (const e of G.enemies) hunt(e);
    let n = 0, t = 0, most = 0, cov = 0;
    for (let i = 0; i < 600; i++) { keep(); const t1 = performance.now(); DF.update(1 / 60); const d = performance.now() - t1; t += d; n++; most = Math.max(most, d); cov += G.enemies.filter((e) => e.state === "cover").length; }
    out.step = { mean: +(t / n).toFixed(3), most: +most.toFixed(2), coverSteps: cov };
    // and what picking a spot costs, each foe ten times where it is now
    const t2 = performance.now(); for (const e of G.enemies) for (let i = 0; i < 10; i++) DF.coverSpot(e); out.spotMs = +((performance.now() - t2) / (10 * G.enemies.length)).toFixed(3);
    // nowhere to hide from a player who keeps moving: each foe's spot is then sought again every COVER_ASK, and on a
    // room the player sees all of (a thin pillar in a room wider than COVER.look) a search tries every point there is
    play("ranger", [[0, 0, 0, 40, 1, 40], [0, 2.5, 0, 1, 2.5, 1]], { floor: -12 }); at(0, 2.5, 0, 0);
    const h = add("husk", 3, 3, 0); hunt(h); let sp = null; const t4 = performance.now(); for (let i = 0; i < 40; i++) sp = DF.coverSpot(h);
    const one = (performance.now() - t4) / 40;
    out.open = { seen: sp.seen, ms: +one.toFixed(3), fourAtOnce: +(4 * one).toFixed(2) };
    return { pass: true, ...out };`),
  {
    ...step("look at the fight", `
      still(); DF.enterCourse("fight"); DF.show("play"); p = G.player; w = G.world; const k = DF.courseOf(w, "fight"), a = k.way[3];
      // from the 2.5 m block, looking down the pen past the husk beside the player to the three on the floor
      at(a.x, a.y, a.z, k.pad.yaw); cam.pitch = 0.45; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render(); return { pass: true, foes: G.enemies.map((e) => [e.type, e.lv]) };`, "t64-fight"),
    wait: 1500,
  },
];
