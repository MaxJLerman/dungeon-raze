// The Healer, stage 1: the class, its mace with life steal, its card (task 1), the force field and
// counter (task 2), Mend (task 3) and the guardian spirit (task 4).
// Run with: SCRIPT=$PWD/tests/t36.mjs node test.mjs smoke
// `one(name, type, dist, body)`: the Healer on cave 99 with one enemy of `type` `dist` metres ahead.
const one = (name, type, dist, body) => ({
  name,
  eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G, cam } = DF; G.state = "play"; G.manual = true;
  const p = G.player, w = G.world; const K = (a) => { DF.taps[DF.BIND[a]] = true; };
  const h0 = G.enemies.find((q) => q.type === "brute") || G.enemies[0];
  G.enemies = []; G.projs = [];
  const e = DF.makeEnemy({ type: "${type}", x: h0.x, z: h0.z, yaw: h0.yaw, node: -1 }); G.enemies.push(e);
  e.state = "idle"; e.cd = 99; e.aware = true;
  p.x = e.x + Math.sin(e.yaw) * ${dist}; p.z = e.z + Math.cos(e.yaw) * ${dist}; w.resolve(p, 0.6);
  p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z; e.hx = e.x; e.hz = e.z;
  ${body} })()`,
});
// Task 4, the guardian: the healer calls it, its plain strikes are stopped (cd 99), and `wind(q, k)`
// forces enemy `q` into the wind-up of its attack `k` facing the healer. `two()` adds a second
// enemy of the same type 1.3 m to the first's side.
const WARD = `p.focus = 100; K("special"); DF.sim(0.05); G.ward.cd = 99;
  const wind = (q, k) => { q.state = "wind"; q.t = 0; q.atk = q.def.atks[k]; q.hitDone = false; q.yaw = Math.atan2(p.x - q.x, p.z - q.z); };
  const two = () => { const f = DF.makeEnemy({ type: e.type, x: e.x - Math.cos(e.yaw) * 1.3, z: e.z + Math.sin(e.yaw) * 1.3, yaw: e.yaw, node: -1 });
    w.resolve(f, f.r); f.state = "idle"; f.cd = 99; f.aware = true; f.hx = f.x; f.hz = f.z; G.enemies.push(f); return f; };`;
// `first(name, type, dist, atks)`: each of `atks` wound up in turn is struck at once and put in "hit".
const first = (name, type, dist, atks) =>
  one(
    name,
    type,
    dist,
    `${WARD} const x0 = e.x, z0 = e.z, out = {};
  for (const k of ${JSON.stringify(atks)}) {
    e.x = x0; e.z = z0; e.kx = e.kz = 0; e.posture = 0; e.hp = e.def.hp; e.hidden = false; G.ward.first = 0; p.hp = p.maxHp;
    wind(e, k); DF.sim(1 / 60); out[k] = e.state;
    // let the flinch play out before the next
    DF.sim(0.4); e.cd = 99;
  }
  return { pass: Object.values(out).every((s) => s === "hit") && Object.keys(out).length === ${atks.length}, out };`,
  );
export default [
  one(
    "healer mace steals life",
    "brute",
    2.4,
    `p.hp = 50; const hp0 = e.hp; K("light"); DF.sim(0.5);
  const dealt = hp0 - e.hp, gain = p.hp - 50;
  return { pass: p.clsId === "healer" && dealt > 0 && Math.abs(gain - dealt * DF.HEALER.steal) < 0.01, dealt, gain, steal: DF.HEALER.steal };`,
  ),
  one(
    "the steal is of the hit after its multipliers, and only for a mace",
    "brute",
    2.4,
    `p.hp = 50; e.aware = false; const hp0 = e.hp; DF.hitEnemy(e, 10, 5, { src: "melee" });
  const dealt = hp0 - e.hp, gain = p.hp - 50, amb = Math.abs(dealt - 10 * p.cls.ambush) < 0.01;
  // a hit that is not a mace's (an explosion's, a pre-multiplied proposal) gives nothing
  const h1 = e.hp; p.hp = 50; DF.hitEnemy(e, 10, 5, { src: "aoe" }); DF.hitEnemy(e, 10, 5, { src: "melee", pre: true });
  return { pass: p.clsId === "healer" && amb && Math.abs(gain - dealt * DF.HEALER.steal) < 0.01 && h1 - e.hp === 20 && p.hp === 50, dealt, gain, amb, after: p.hp };`,
  ),
  one(
    "a full healer gains nothing past full health",
    "brute",
    2.4,
    `const hp0 = e.hp; K("light"); DF.sim(0.5);
  return { pass: p.clsId === "healer" && hp0 - e.hp > 0 && p.hp === p.maxHp, cls: p.clsId, hp: p.hp, max: p.maxHp };`,
  ),
  one(
    "the other classes steal nothing",
    "brute",
    2.4,
    `DF.setClass("tanker"); p.hp = 50; const hp0 = e.hp; K("light"); DF.sim(0.5);
  const r = { pass: p.clsId === "tanker" && hp0 - e.hp > 0 && p.hp === 50, hp: p.hp };
  DF.setClass("healer"); return r;`,
  ),
  // task 2: the force field and the counter
  one(
    "force field blocks from behind",
    "husk",
    1.5,
    `p.yaw += Math.PI; DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.4);
  const r = DF.hurtPlayer(20, e, { dmg: 20 }); DF.keys[DF.BIND.guard] = false;
  return { pass: r === "block" && p.shieldFx > 0, r, fx: p.shieldFx };`,
  ),
  one(
    "parry heals and readies a counter",
    "brute",
    2.4,
    `p.hp = 60; DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.02);
  const r = DF.hurtPlayer(20, e, { dmg: 20 }); DF.keys[DF.BIND.guard] = false;
  return { pass: r === "parry" && p.hp === 60 + DF.HEALER.parryHeal && p.counterT > 0 && p.shieldFx === 1, r, hp: p.hp, ct: p.counterT, fx: p.shieldFx };`,
  ),
  one(
    "counter hits harder and steals more",
    "brute",
    2.4,
    `p.hp = 50; let hp0 = e.hp; K("light"); DF.sim(0.5);
  const dealt0 = hp0 - e.hp, gain0 = p.hp - 50;
  // a fresh brute, the healer back in front of it
  G.enemies = []; const f = DF.makeEnemy({ type: "brute", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); G.enemies.push(f);
  f.state = "idle"; f.cd = 99; f.aware = true; f.hx = f.x; f.hz = f.z;
  p.x = f.x + Math.sin(f.yaw) * 2.4; p.z = f.z + Math.cos(f.yaw) * 2.4; w.resolve(p, 0.6);
  p.yaw = Math.atan2(f.x - p.x, f.z - p.z); p.state = "free"; p.buf = null; p.hp = 50; DF.sim(0.2);
  DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.02);
  const r = DF.hurtPlayer(20, f, { dmg: 20 }); DF.keys[DF.BIND.guard] = false;
  f.state = "idle"; f.posture = 0; f.cd = 99; f.hx = f.x; f.hz = f.z; f.e = 0;
  const hp1 = p.hp; hp0 = f.hp; K("light"); DF.sim(0.02); const flag = p.countering; DF.sim(0.48);
  const dealt = hp0 - f.hp, gain = p.hp - hp1;
  return { pass: r === "parry" && flag === true && dealt0 > 0 && Math.abs(dealt / dealt0 - DF.HEALER.counterMul) < 0.01
    && Math.abs(gain - dealt * DF.HEALER.counterSteal) < 0.01 && Math.abs(gain0 - dealt0 * DF.HEALER.steal) < 0.01,
    r, flag, dealt0, dealt, gain0, gain };`,
  ),
  one(
    "the counter is for one attack and lapses",
    "brute",
    2.4,
    `DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.02);
  const r = DF.hurtPlayer(20, e, { dmg: 20 }); DF.keys[DF.BIND.guard] = false;
  DF.sim(DF.HEALER.counterT + 0.1); const lapsed = p.counterT === 0; p.state = "free"; p.buf = null;
  e.state = "idle"; e.posture = 0; K("light"); DF.sim(0.02);
  const a = p.countering; DF.sim(1);
  // a counter that is used is spent: the attack ends, and so does the flag, and the next swing is plain
  DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.02);
  e.state = "idle"; e.posture = 0; DF.hurtPlayer(20, e, { dmg: 20 }); DF.keys[DF.BIND.guard] = false;
  e.state = "idle"; e.posture = 0; K("light"); DF.sim(0.02); const b = p.countering, spent = p.counterT === 0; DF.sim(1);
  return { pass: r === "parry" && lapsed && a === false && b === true && spent && p.countering === false, lapsed, a, b, spent, now: p.countering };`,
  ),
  // task 3: Mend
  one(
    "mend heals a third over 4 s",
    "brute",
    30,
    `G.enemies = []; p.hp = 20; K("tool"); DF.sim(0.3);
  const mid = { st: p.state, tool: p.tool, mend: !!p.mend };
  DF.sim(DF.HEALER.mendRead + DF.HEALER.mendT + 0.1 - 0.3);
  const want = Math.min(p.maxHp, 20 + p.maxHp / 3);
  return { pass: mid.st === "mend" && mid.tool === 3 && !mid.mend && Math.abs(p.hp - want) < 0.5 && p.tool === 2 && !p.mend, mid, hp: p.hp, want, tool: p.tool };`,
  ),
  one(
    "the read roots the healer, who can still turn",
    "brute",
    30,
    `G.enemies = []; K("tool"); DF.sim(0.05); const x = p.x, z = p.z, yaw = p.yaw;
  DF.keys[DF.BIND.fwd] = true; DF.sim(0.3); const moved = Math.hypot(p.x - x, p.z - z); DF.keys[DF.BIND.fwd] = false;
  cam.yaw = p.yaw + 1.5; DF.keys[DF.BIND.fwd] = true; DF.sim(0.2); DF.keys[DF.BIND.fwd] = false;
  const still = Math.hypot(p.x - x, p.z - z);
  return { pass: moved < 0.01 && still < 0.01 && p.state === "mend" && p.yaw - yaw > 0.5, moved, still, st: p.state, dy: p.yaw - yaw };`,
  ),
  one(
    "mend cuts damage taken",
    "brute",
    30,
    `G.enemies = []; K("tool"); DF.sim(DF.HEALER.mendRead + 0.05);
  p.hp = 70; const hb = p.hp; const r = DF.hurtPlayer(20, null, { dmg: 20, px: p.x + 2, pz: p.z });
  const lost = hb - p.hp;
  // without it the same hit costs 20 (a plain healer, mend gone)
  p.mend = null; p.state = "free"; p.iframe = 0; p.hp = 70; DF.hurtPlayer(20, null, { dmg: 20, px: p.x + 2, pz: p.z });
  const plain = 70 - p.hp;
  return { pass: !!lost && Math.abs(lost - 20 * (1 - DF.HEALER.mendCut)) < 0.3 && Math.abs(plain - 20) < 0.01, r, lost, plain };`,
  ),
  one(
    "mend also shrinks the chip of a block",
    "brute",
    30,
    `G.enemies = []; p.hp = 50; DF.mendLand(p, false); DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.4);
  const hb = p.hp, r = DF.hurtPlayer(40, null, { dmg: 40, px: p.x + Math.sin(p.yaw) * 2, pz: p.z + Math.cos(p.yaw) * 2 }); DF.keys[DF.BIND.guard] = false;
  const lost = hb - p.hp, chip = 40 * (1 - DF.HEALER.mendCut) * p.cls.chip;
  return { pass: r === "block" && Math.abs(lost - chip) < 1, r, lost, chip };`,
  ),
  one(
    "a hit in the read breaks it and spends no charge",
    "brute",
    30,
    `G.enemies = []; K("tool"); DF.sim(0.2); const st = p.state;
  const r = DF.hurtPlayer(10, null, { dmg: 10, px: p.x + 2, pz: p.z }); DF.sim(1.5);
  return { pass: st === "mend" && r === "hit" && p.tool === 3 && !p.mend && p.state === "free", st, r, tool: p.tool, mend: !!p.mend };`,
  ),
  one(
    "two mends do not add",
    "brute",
    30,
    `G.enemies = []; p.hp = 10; DF.mendLand(p, false); DF.mendLand(p, false);
  DF.sim(DF.HEALER.mendT + 0.1);
  const a = p.hp;
  // the larger remainder is kept, the clock restarted
  p.hp = 10; DF.mendLand(p, false); DF.sim(1); const before = p.mend.left * p.mend.rate; DF.mendLand(p, false);
  const after = p.mend.left * p.mend.rate;
  return { pass: Math.abs(a - (10 + p.maxHp / 3)) < 0.5 && p.mend.left === DF.HEALER.mendT && Math.abs(after - p.maxHp / 3) < 0.01 && before < after, a, before, after };`,
  ),
  one(
    "a full mend heals what is missing, and never past full",
    "brute",
    30,
    `G.enemies = []; p.hp = 5; DF.mendLand(p, true); const k = p.mend.left * p.mend.rate; DF.sim(DF.HEALER.mendT + 0.1);
  return { pass: Math.abs(k - (p.maxHp - 5)) < 0.01 && p.hp === p.maxHp && !p.mend, k, hp: p.hp };`,
  ),
  one(
    "mend runs on through a hold and stops at death",
    "brute",
    30,
    `G.enemies = []; p.hp = 20; DF.mendLand(p, false); p.state = "held"; p.hold = { by: null, t: 0, tick: 0, jolt: 0, dps: 0, tx: p.x, tz: p.z, speed: 0, max: 99, mash: false };
  DF.sim(1); const grew = p.hp > 20 + 1; p.hold = null; p.state = "free";
  DF.mendLand(p, false); DF.hurtPlayer(500, null, { dmg: 500, px: p.x + 2, pz: p.z }); const dead = p.state === "dead"; const h = p.hp; DF.sim(1);
  return { pass: grew && dead && p.hp <= 0 && h === p.hp, grew, dead, hp: p.hp };`,
  ),
  one(
    "mend is cleared by a class change, a new run and a respawn",
    "brute",
    30,
    `DF.mendLand(p, false); DF.setClass("tanker"); const a = !p.mend; DF.setClass("healer");
  DF.mendLand(p, false); DF.respawn(); const b = !G.player.mend; DF.mendLand(G.player, false); DF.newRun(99); const c = !G.player.mend;
  return { pass: a && b && c, a, b, c };`,
  ),
  {
    name: "mend in the hall beside the dummy",
    eval: `(() => { DF.setClass("healer"); DF.enterHub(); const { G } = DF; G.state = "play"; G.manual = true; const p = G.player;
  const d = G.enemies.find((e) => e.def.dummy); if (d) { p.x = d.x + 1.5; p.z = d.z; }
  p.hp = 30; DF.taps[DF.BIND.tool] = true; DF.sim(DF.HEALER.mendRead + DF.HEALER.mendT + 0.1);
  return { pass: !!d && Math.abs(p.hp - (30 + p.maxHp / 3)) < 0.5 && !p.mend && p.state === "free", hp: p.hp, dummy: !!d }; })()`,
  },
  {
    name: "the buff line shows MEND while it runs",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G } = DF; G.state = "play"; G.manual = true; DF.show("play"); const p = G.player; G.enemies = [];
  p.focus = 0; DF.mendLand(p, false); DF.sim(1); DF.sim(0.02);
  DF.HUD.update(0.016); const t = document.getElementById("blinkR").textContent;
  p.buff = "berserk"; p.buffT = 5; DF.HUD.update(0.016); const t2 = document.getElementById("blinkR").textContent;
  p.buff = null; DF.sim(DF.HEALER.mendT); DF.HUD.update(0.016); const t3 = document.getElementById("blinkR").textContent;
  return { pass: /^MEND [1-4]s$/.test(t) && /BERSERK/.test(t2) && /MEND/.test(t2) && t3 === "", t, t2, t3 }; })()`,
  },
  // task 4: the guardian spirit
  one(
    "guardian costs focus and lasts",
    "brute",
    30,
    `G.enemies = []; p.focus = 100; K("special"); DF.sim(0.1); const a = !!G.ward && p.focus === 50;
  // one out refuses another, and spends nothing
  K("special"); DF.sim(0.1); const once = p.focus === 50;
  DF.sim(DF.HEALER.wardT); const b = !G.ward;
  p.focus = 40; K("special"); DF.sim(0.1); const c = !G.ward && p.focus === 40;
  return { pass: a && once && b && c, a, once, b, c, focus: p.focus };`,
  ),
  one(
    "guardian strikes the lock and heals",
    "brute",
    3,
    `p.lock = e; p.hp = 50; p.focus = 100; K("special"); DF.sim(3);
  const dealt = e.def.hp - e.hp, gain = p.hp - 50;
  return { pass: dealt > 0 && gain > 0 && Math.abs(gain - dealt * DF.HEALER.wardSteal) < 0.5 && !p.lastHit, dealt, gain };`,
  ),
  one(
    "guardian picks the lock, then the last hit, then the nearest hunter",
    "husk",
    2,
    `const f = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); G.enemies.push(f); f.aware = true;
  // f 4 m from the healer, e 2 m
  f.x = p.x + (e.x - p.x) * 2; f.z = p.z + (e.z - p.z) * 2;
  p.focus = 100; K("special"); DF.sim(1 / 60);
  p.lock = f; const a = DF.wardTarget() === f;
  p.lock = null; DF.hitEnemy(f, 1, 0, { src: "melee" }); const lh = p.lastHit === f, b = DF.wardTarget() === f;
  p.lastHit = null; const c = DF.wardTarget() === e;
  // out of reach, hidden, safe or unaware: passed over
  p.lock = f; f.x = p.x + (e.x - p.x) * 3.5; f.z = p.z + (e.z - p.z) * 3.5; const d = DF.wardTarget() === e;
  e.hidden = true; const g = DF.wardTarget() === null; e.hidden = false; e.safe = true; const h = DF.wardTarget() === null;
  e.safe = false; e.aware = false; const i = DF.wardTarget() === null;
  // a guardian's own hit is not the last hit, and a kill forgets it
  e.aware = true; DF.hitEnemy(e, 1, 0, { src: "ward", ward: true }); const j = p.lastHit === null;
  DF.hitEnemy(e, 1, 0, { src: "melee" }); const m = p.lastHit === e; DF.kill(e); const n = p.lastHit === null;
  return { pass: a && lh && b && c && d && g && h && i && j && m && n, a, lh, b, c, d, g, h, i, j, m, n };`,
  ),
  one(
    "guardian hits keep the meter, add nothing",
    "husk",
    3,
    `const f = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); f.slot = 0; e.slot = 1;
  DF.scoreHit(f, 5, { atk: ++G.atkN }); const r = G.run, s0 = { score: r.score, hits: r.hits, dealt: r.dealt, landed: r.landed };
  p.focus = 100; K("special"); DF.sim(0.05); const fo = p.focus, h1 = e.hp;
  // just before its next strike the meter is nearly empty; the strike fills it
  DF.sim(1.2, () => G.ward.cd > 0.1); r.meter = 0.2; let top = 0; DF.sim(0.8, () => { top = Math.max(top, r.meter); });
  const same = r.score === s0.score && r.hits === s0.hits && r.dealt === s0.dealt && r.landed === s0.landed;
  return { pass: s0.hits === 1 && h1 < e.def.hp && e.hp < h1 && top >= 0.9 && same && p.focus === fo && fo === 50, s0, now: { score: r.score, hits: r.hits, dealt: r.dealt, landed: r.landed }, top, fo, focus: p.focus };`,
  ),
  one(
    "guardian kill pays no bonus",
    "husk",
    3,
    `e.slot = 0; e.hp = 1; const s0 = G.run.score; p.focus = 100; K("special"); DF.sim(0.5);
  const a = e.dead && G.run.score === s0;
  // the same kill by a blast pays its bonus
  const f = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); f.slot = 1; f.hp = 1; f.aware = true; G.enemies.push(f);
  DF.hitEnemy(f, 5, 5, { src: "aoe" });
  return { pass: a && f.dead && G.run.score > s0, a, dead: e.dead, score: G.run.score, s0 };`,
  ),
  one(
    "first strike cancels a husk's swing",
    "husk",
    2,
    `${WARD} const x0 = e.x, z0 = e.z, b0 = G.run.broke; e.kx = e.kz = 0;
  wind(e, "swipe"); let st = null; DF.sim(1, (i) => { if (i === 1) st = e.state; });
  const ok = p.hp === p.maxHp && st === "hit" && G.run.broke === b0 && G.ward.first > 0;
  // without the guardian the same swing lands
  G.ward = null; e.x = x0; e.z = z0; e.kx = e.kz = 0; wind(e, "swipe"); DF.sim(1);
  return { pass: ok && p.hp < p.maxHp, ok, st, hp: p.hp };`,
  ),
  one(
    "first strike cancels a brute's (poise 1)",
    "brute",
    2.4,
    `${WARD} const b0 = G.run.broke;
  wind(e, "sw1"); let st = null; DF.sim(1, (i) => { if (i === 1) st = e.state; });
  const ok = p.hp === p.maxHp && st === "hit" && G.run.broke === b0;
  // without the guardian the same swing lands (a plain strike does not flinch a brute)
  G.ward = null; e.state = "idle"; DF.sim(0.5); e.cd = 99; wind(e, "sw1"); DF.sim(1);
  return { pass: ok && p.hp < p.maxHp, ok, st, hp: p.hp };`,
  ),
  one(
    "a second attacker inside the cooldown lands",
    "husk",
    2,
    `${WARD} const f = two();
  wind(e, "swipe"); DF.sim(0.5); const a = p.hp === p.maxHp;
  wind(f, "swipe"); DF.sim(1);
  return { pass: a && p.hp < p.maxHp, a, hp: p.hp };`,
  ),
  one(
    "two wind-ups in one step: one is struck",
    "husk",
    2,
    `${WARD} const f = two(); wind(e, "swipe"); wind(f, "swipe"); DF.sim(1 / 60);
  const n = [e, f].filter((q) => q.state === "hit").length;
  return { pass: n === 1, n, a: e.state, b: f.state };`,
  ),
  one(
    "boss wind-up is hurt, not cancelled",
    "warden",
    3.5,
    `${WARD} const hp0 = e.hp; wind(e, "c1"); let hurt = false; const seen = [];
  DF.sim(1.5, () => { if (e.hp < hp0 && e.state === "wind") hurt = true; if (seen[seen.length - 1] !== e.state) seen.push(e.state); return e.state !== "rec"; });
  return { pass: hurt && seen[0] === "wind" && seen[1] === "act", hurt, seen, hp: e.hp, hp0 };`,
  ),
  one(
    "grabber's grab is cancelled",
    "grabber",
    2,
    `${WARD} const go = () => { G.ward && (G.ward.first = 0); e.hidden = false; e.aware = true; e.showT = 2.5; e.dmgSince = 0; e.yaw = e.hyaw; e.atk = e.def.atks.grab; e.state = "wind"; e.t = 0; e.hitDone = false; };
  go(); let st = null; DF.sim(1.2, (i) => { if (i === 1) st = e.state; }); const ok = st === "hit" && p.state !== "held";
  // without the guardian it grabs
  G.ward = null; go(); DF.sim(1, () => p.state !== "held"); const held = p.state === "held";
  return { pass: ok && held, ok, st, held, ps: p.state };`,
  ),
  one(
    "a holder is struck and lets go",
    "grabber",
    2,
    `${WARD} G.ward.first = 99; e.hidden = false; e.aware = true; e.showT = 2.5; e.dmgSince = 0; e.yaw = e.hyaw; e.atk = e.def.atks.grab; e.state = "wind"; e.t = 0; e.hitDone = false;
  DF.sim(1, () => p.state !== "held"); const held = p.state === "held" && e.state === "hold";
  G.ward.first = 0; let st = null; DF.sim(0.2, (i) => { if (i === 1) st = e.state; });
  return { pass: held && st === "hit" && p.state !== "held", held, st, ps: p.state };`,
  ),
  one(
    "no first strike on shots",
    "spit",
    3,
    `${WARD} const hp0 = e.hp; wind(e, "shot"); const seen = [];
  DF.sim(1, () => { if (seen[seen.length - 1] !== e.state) seen.push(e.state); return e.state === "wind"; });
  return { pass: e.hp === hp0 && e.state === "act" && G.ward.first === 0, seen, hp: e.hp, hp0, first: G.ward.first };`,
  ),
  one(
    "veiled, it only strikes first, and its hits tell nothing",
    "husk",
    3,
    `${WARD} G.ward.cd = 0; p.veil = true; const hp0 = e.hp; DF.sim(0.5); const none = e.hp === hp0;
  wind(e, "swipe"); DF.sim(1 / 60); const struck = e.hp < hp0 && e.state === "hit";
  // an unaware enemy struck by it while veiled does not wake toward the healer
  const f = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); f.lsx = f.lsz = 0;
  DF.hitEnemy(f, 1, 0, { src: "ward", ward: true, fx: p.x, fz: p.z }); const quiet = !f.aware && f.lsx === 0;
  p.veil = false; DF.hitEnemy(f, 1, 0, { src: "ward", ward: true, fx: p.x, fz: p.z }); const told = f.aware && f.lsx === p.x;
  delete p.veil;
  return { pass: none && struck && quiet && told, none, struck, quiet, told };`,
  ),
  // step 4: the D types it strikes first
  first("first strike: rat", "rat", 2, ["bite", "pounce"]),
  first("first strike: brood mother", "brood", 2.4, ["bite"]),
  first("first strike: bloater", "bloater", 1.6, ["bump"]),
  first("first strike: eel (it surfaces to bite)", "eel", 2, ["bite"]),
  first("first strike: siren's rake, lunge and song", "siren", 2.6, ["rake", "lunge", "song"]),
  one(
    "first strike: the drowned's cover stops it from the front, not from behind",
    "drowned",
    2,
    `${WARD} const hp0 = e.hp; wind(e, "bash"); DF.sim(1 / 60);
  const front = e.state === "wind" && e.hp === hp0 && G.ward.first > 0;
  e.state = "idle"; DF.sim(0.8); e.cd = 99; G.ward.first = 0; wind(e, "bash"); e.yaw += Math.PI; DF.sim(1 / 60);
  return { pass: front && e.state === "hit" && e.hp < hp0, front, st: e.state, hp: e.hp, hp0 };`,
  ),
  {
    name: "the guardian strikes the dummy in the hall",
    eval: `(() => { DF.setClass("healer"); DF.enterHub(); const { G } = DF; G.state = "play"; G.manual = true; const p = G.player;
  const d = G.enemies.find((e) => e.def.dummy); if (!d) return { pass: false, dummy: false };
  p.x = d.x + 2; p.z = d.z; G.world.resolve(p, 0.6); p.lock = d; p.focus = 100; DF.taps[DF.BIND.special] = true;
  let n = 0; DF.sim(3, () => { if (d.flash === 1) n++; });
  return { pass: n >= 2 && d.hp === d.def.hp && !d.dead && G.run.score === 0, n, score: G.run.score }; })()`,
  },
  one(
    "the guardian is dismissed by a class change, a death, a respawn, a new run and the hall",
    "brute",
    30,
    `G.enemies = []; const call = () => { G.player.focus = 100; DF.taps[DF.BIND.special] = true; DF.sim(1 / 60); return !!G.ward; };
  const r = {};
  r.a = call(); DF.setClass("tanker"); r.a = r.a && !G.ward; DF.setClass("healer");
  r.b = call(); DF.playerDie(); r.b = r.b && !G.ward; DF.respawn(); G.state = "play";
  r.c = call(); DF.respawn(); r.c = r.c && !G.ward; G.state = "play";
  r.d = call(); DF.newRun(99); r.d = r.d && !G.ward; G.state = "play"; G.manual = true; G.enemies = [];
  r.e = call(); DF.enterHub(); r.e = r.e && !G.ward;
  return { pass: Object.values(r).every(Boolean), ...r };`,
  ),
  one(
    "a hunter behind rock is not struck",
    "husk",
    3,
    // a spot in the cave and one 2.5 to 4.5 m from it, both open, with rock between (cave 99 has
    // one such pair, between a tunnel and its neighbour)
    `let a = null, b = null; const pts = [];
  for (const g of w.edges) for (const q of g.pts) pts.push(q);
  for (const n of w.nodes) pts.push(n);
  for (const n of pts) {
    if (w.fieldAt(n.x, n.z) < 0.8) continue;
    for (let k = 0; k < 64 && !b; k++) {
      const an = (k / 64) * Math.PI * 2, r = 2.5 + (k % 5) * 0.5, x = n.x + Math.sin(an) * r, z = n.z + Math.cos(an) * r;
      if (w.fieldAt(x, z) > 0.7 && !w.los(n.x, n.z, x, z)) { a = n; b = { x, z }; }
    }
    if (b) break;
  }
  if (!b) return { pass: false, found: false };
  p.x = a.x; p.z = a.z; e.x = b.x; e.z = b.z; e.hx = e.x; e.hz = e.z; e.kx = e.kz = 0;
  // it hunts but stays where it is (a long flinch)
  e.aware = true; e.state = "hit"; e.t = 0; e.hitT = 99;
  p.focus = 100; K("special"); DF.sim(2); const plain = e.hp === e.def.hp;
  p.lock = e; const lock = DF.wardTarget() === null; p.lock = null;
  e.state = "wind"; e.atk = e.def.atks.swipe; G.ward.first = 0; const first = DF.wardFirst() === null;
  // the same husk in sight is struck
  e.state = "hit"; e.t = 0; p.x = e.x + 1.5; p.z = e.z; w.resolve(p, 0.6); const seen = w.los(p.x, p.z, e.x, e.z);
  G.ward.cd = 0; DF.sim(0.1);
  return { pass: plain && lock && first && seen && e.hp < e.def.hp, plain, lock, first, seen, hp: e.hp, d: Math.hypot(a.x - b.x, a.z - b.z) };`,
  ),
  one(
    "a guardian kill gives no focus and no tool charge",
    "husk",
    3,
    `p.focus = 100; K("special"); DF.sim(0.05); G.ward.cd = 99; p.tool = 0;
  const rnd = Math.random; Math.random = () => 0;
  const fo = p.focus; e.hp = 1; G.ward.cd = 0; DF.sim(1 / 60); const a = e.dead && p.focus === fo && p.tool === 0;
  // a kill by anything else gives both (a blast's own focus too)
  const f = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); f.hp = 1; f.aware = true; G.enemies.push(f);
  DF.hitEnemy(f, 5, 5, { src: "aoe" }); Math.random = rnd;
  return { pass: a && f.dead && p.focus === fo + 2 + 6 && p.tool === 1, a, fo, focus: p.focus, tool: p.tool };`,
  ),
  {
    name: "the ability line shows the guardian's time while it is out",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G } = DF; G.state = "play"; G.manual = true; DF.show("play"); const p = G.player; G.enemies = [];
  p.focus = 100; DF.HUD.update(0.016); const t0 = document.getElementById("blinkR").textContent;
  DF.taps[DF.BIND.special] = true; DF.sim(3); DF.HUD.update(0.016); const t1 = document.getElementById("blinkR").textContent;
  p.focus = 100; DF.HUD.update(0.016); const t2 = document.getElementById("blinkR").textContent;
  return { pass: t0 === "GUARDIAN READY" && /^GUARDIAN 1[23]s$/.test(t1) && /^GUARDIAN \\d+s$/.test(t2), t0, t1, t2 }; })()`,
  },
  {
    name: "healer cannot play online yet",
    eval: `(() => ({ pass: DF.coopBaseCls("healer") !== "healer" && !DF.classOnline("healer") && DF.classOnline("tanker")
      && !DF.classOnline("sapper") && DF.pickable().includes("healer") && DF.CLASS_IDS.slice(0, 6).join() === "assassin,fighter,tanker,mage,ranger,healer",
      base: DF.coopBaseCls("healer"), ids: DF.CLASS_IDS.join() }))()`,
  },
  {
    name: "the healer's table and moves are there",
    eval: `(() => { const c = DF.CLASSES.healer, M = DF.MOVES;
  const chain = []; for (let id = c.chain; id && chain.length < 5; id = M[id].next) chain.push(id);
  const ok = chain.join() === "h1,h2,h3" && M[c.heavy] && M[c.dash] && c.steal === DF.HEALER.steal && c.offline === true
    && c.tool.id === "mend" && c.special.id === "ward" && c.guardArc > Math.PI && c.kit.length === 5
    && ["wardT", "stillT", "counterMul", "mendT", "firstR"].every((k) => typeof DF.HEALER[k] === "number");
  return { pass: ok, chain }; })()`,
  },
  // looks: the idle figure, mid-chain, the guard pose and the card
  {
    name: "look: the healer idle",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G, cam } = DF; G.state = "play"; G.manual = true; DF.show("play");
  const p = G.player; G.enemies = []; G.projs = []; cam.yaw = p.yaw + Math.PI + 0.45; cam.pitch = 0.15; cam.cd = 2.8; cam.px = p.x; cam.pz = p.z; DF.sim(0.3); return 1; })()`,
    wait: 500,
    shot: "t36-idle",
  },
  {
    name: "look: the healer mid-chain",
    eval: `(() => { const { G, cam } = DF; const p = G.player; const K = (a) => { DF.taps[DF.BIND[a]] = true; };
  K("light"); DF.sim(0.9, (i) => { if (i % 10 === 0) K("light"); return !(p.move === "h2" && p.t > 0.17); }); cam.yaw = p.yaw + 1.2; return p.move + " " + p.t.toFixed(2); })()`,
    wait: 500,
    shot: "t36-chain",
  },
  {
    name: "look: the healer slam",
    eval: `(() => { const { G, cam } = DF; const p = G.player; const K = (a) => { DF.taps[DF.BIND[a]] = true; };
  DF.sim(1); p.state = "free"; K("heavy"); DF.sim(1, () => !(p.state === "attack" && p.t > 0.5)); cam.yaw = p.yaw + 1.2; return p.move + " " + p.t.toFixed(2); })()`,
    wait: 500,
    shot: "t36-slam",
  },
  {
    name: "look: the healer guarding",
    eval: `(() => { const { G, cam } = DF; const p = G.player; DF.sim(1); p.state = "free"; DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.4); cam.yaw = p.yaw + 0.8; return p.state; })()`,
    wait: 500,
    shot: "t36-guard",
  },
  {
    name: "look: the force field on a block",
    eval: `(() => { const { G, cam } = DF; const p = G.player; DF.sim(1); p.state = "free"; p.parryCD = 0;
  DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.5);
  const r = DF.hurtPlayer(10, null, { dmg: 10, px: p.x + Math.sin(p.yaw) * 2, pz: p.z + Math.cos(p.yaw) * 2 }); cam.yaw = p.yaw + 0.8; DF.sim(0.03);
  return r + " " + p.shieldFx.toFixed(2); })()`,
    wait: 300,
    shot: "t36-block",
  },
  {
    name: "look: the force field on a parry",
    eval: `(() => { const { G, cam } = DF; const p = G.player; DF.keys[DF.BIND.guard] = false; DF.sim(1); p.state = "free"; p.parryCD = 0;
  DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.02);
  const r = DF.hurtPlayer(10, null, { dmg: 10, px: p.x + Math.sin(p.yaw) * 2, pz: p.z + Math.cos(p.yaw) * 2 }); cam.yaw = p.yaw + 0.8; DF.sim(0.03);
  return r + " " + p.shieldFx.toFixed(2); })()`,
    wait: 300,
    shot: "t36-parry",
  },
  {
    name: "look: the force field in the hall",
    eval: `(() => { const { G, cam } = DF; DF.keys[DF.BIND.guard] = false; DF.enterHub(); G.state = "play"; G.manual = true; const p = G.player;
  DF.sim(0.5); DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(0.5); cam.yaw = p.yaw + Math.PI + 0.5; cam.px = p.x; cam.pz = p.z; DF.sim(0.05); DF.keys[DF.BIND.guard] = true; return p.state; })()`,
    wait: 300,
    shot: "t36-hall-field",
  },
  {
    name: "look: mend, mid-read",
    eval: `(() => { DF.keys[DF.BIND.guard] = false; DF.setClass("healer"); DF.newRun(99); const { G, cam } = DF; G.state = "play"; G.manual = true; DF.show("play");
  const p = G.player; G.enemies = []; G.projs = []; p.hp = 40; DF.sim(0.3); cam.yaw = p.yaw + Math.PI + 0.5; cam.pitch = 0.15; cam.cd = 2.8; cam.px = p.x; cam.pz = p.z;
  DF.taps[DF.BIND.tool] = true; DF.sim(0.35); cam.px = p.x; cam.pz = p.z; return p.state + " " + p.t.toFixed(2); })()`,
    wait: 400,
    shot: "t36-mend-read",
  },
  {
    name: "look: mend, the heal running",
    eval: `(() => { const { G, cam } = DF; const p = G.player; DF.sim(0.55); DF.sim(1.2); cam.px = p.x; cam.pz = p.z; return p.state + " " + (p.mend ? p.mend.left.toFixed(2) : "none") + " " + p.hp.toFixed(1); })()`,
    wait: 400,
    shot: "t36-mend-heal",
  },
  {
    name: "look: the guardian at the shoulder",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G, cam } = DF; G.state = "play"; G.manual = true; DF.show("play");
  const p = G.player; G.enemies = []; G.projs = []; p.focus = 100; DF.taps[DF.BIND.special] = true; DF.sim(0.8);
  cam.yaw = p.yaw + Math.PI - 0.6; cam.pitch = 0.12; cam.cd = 3.6; cam.px = p.x; cam.pz = p.z; return !!G.ward; })()`,
    wait: 500,
    shot: "t36-ward",
  },
  {
    ...one(
    "look: the guardian mid-strike",
    "husk",
    3.2,
    `p.focus = 100; K("special"); DF.sim(0.6); G.ward.cd = 0; DF.show("play");
  DF.sim(1, () => !(G.ward.aim && G.ward.dash > 0.2)); cam.yaw = p.yaw + 1.3; cam.pitch = 0.15; cam.cd = 4.5; cam.px = p.x; cam.pz = p.z;
  return G.ward.dash.toFixed(2); `,
    ),
    wait: 500,
    shot: "t36-ward-strike",
  },
  {
    ...one(
    "look: a first strike on a husk's swing",
    "husk",
    2,
    `${WARD} DF.sim(0.6); G.ward.first = 0; DF.show("play"); wind(e, "swipe"); DF.sim(0.15, () => !(G.ward.aim === e && G.ward.dash > 0.15));
  cam.yaw = p.yaw + 1.1; cam.pitch = 0.15; cam.cd = 4; cam.px = p.x; cam.pz = p.z; return e.state + " " + G.ward.dash.toFixed(2);`,
    ),
    wait: 500,
    shot: "t36-ward-first",
  },
  {
    name: "look: the healer class card",
    eval: `(() => { DF.keys[DF.BIND.guard] = false; DF.show("title"); DF.show("pause"); DF.openMenu("class"); DF.setClass("healer"); DF.renderPicker(); return 1; })()`,
    wait: 500,
    shot: "t36-card",
  },
];
