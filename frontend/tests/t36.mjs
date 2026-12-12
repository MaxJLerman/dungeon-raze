// The Healer, stage 1: the class, its mace with life steal, its card (task 1), the force field and
// counter (task 2), Mend (task 3), the guardian spirit (task 4) and Stillness (task 5).
// Run with: SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs smoke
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
// Stage 2, task 2: `online(name, body)` is a co-op run alone (DF.coopSolo, cave 99) with this page's
// player the Healer, 2 m in front of the host's lone husk 37 (`he`, its puppet here `pe`), facing it,
// the husk's attacks held off (cd 99) and its health full. `kills` logs every kill event the page is
// sent. `ward()` calls the guardian with its plain strikes and first strikes stopped (cd and first
// 99), and `wind()` puts the host's husk in the wind-up of a new swing of its swipe, aimed at the
// healer, its attack free to plan. The run is ended after the body. `cls` (default "healer") is the
// class this page plays; `mends` logs every mended event the page is sent (task 3), `founds` every
// found (task 4). `hide(d)` (task 4) puts this player d m from the host's husk, which stands idle,
// unaware and turned away from them, and holds them still 1.6 s: true when they are then hidden.
// `away()` puts the husk so where it stands.
const online = (name, body, cls = "healer", mate = null) => ({
  name,
  eval: `(() => { DF.setClass("${cls}"); const { G, cam } = DF; G.manual = true; const kills = [], mends = [], founds = [];
  const r = DF.coopSolo({ ${mate ? `mate: "${mate}", ` : ""}tamper: (ev) => { if (ev[0] === "kill") kills.push(ev); if (ev[0] === "mended") mends.push(ev); if (ev[0] === "found") founds.push(ev); return ev; } }); DF.show("play");
  try {
  const p = G.player, w = G.world, h = r.host, K = (a) => { DF.taps[DF.BIND[a]] = true; }, CD = DF.HEALER.cancelCD;
  const he = h.S.byId.get(37), pe = DF.CC.byId.get(37);
  if (!he || !pe || p.clsId !== "${cls}") return { why: "no run", cls: p.clsId };
  he.cd = 99; he.aware = true;
  const x0 = he.x, z0 = he.z, y0 = he.yaw;
  // this player d m from the host's husk where it stands, as near in front of where it first stood as there is room
  const near = (d) => { for (let i = 0; i < 72; i++) { const a = y0 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 36, x = he.x + Math.sin(a) * d, z = he.z + Math.cos(a) * d;
    if (w.fieldAt(x, z) > 0.8 && w.los(he.x, he.z, x, z)) { p.x = x; p.z = z; p.yaw = cam.yaw = Math.atan2(he.x - x, he.z - z); cam.px = x; cam.pz = z; p.state = "free"; return true; } } return false; };
  if (!near(2)) return { why: "no spot" };
  r.step(0.3);
  const ward = () => { p.focus = 100; K("special"); r.step(0.05); if (!G.ward) return false; G.ward.cd = 99; G.ward.first = 99; G.ward.aim = null; return true; };
  const away = () => Object.assign(he, { aware: false, state: "idle", tg: 0, hx: he.x, hz: he.z, yaw: Math.atan2(he.x - p.x, he.z - p.z) });
  // (the 0.2 s first lets the host's proxy follow this player there, or it wakes the husk from where it was)
  const hide = (d) => { if (!near(d)) return false; r.step(0.2); away(); r.step(1.6); return p.veil === true; };
  const wind = () => { const a = he.def.atks.swipe; Object.assign(he, { state: "wind", t: 0, atk: a, plan: a, an: (he.an || 0) + 1, hitDone: false, cd: 0, tg: 1, yaw: Math.atan2(p.x - he.x, p.z - he.z) }); };
  ${body}
  } finally { DF.coopEnd("test"); } })()`,
});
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
  const hb = p.hp, atk = { dmg: 40, px: p.x + Math.sin(p.yaw) * 2, pz: p.z + Math.cos(p.yaw) * 2 };
  p.posture = 0; const sb = p.posture, r = DF.hurtPlayer(40, null, atk); const spent = p.posture - sb; DF.keys[DF.BIND.guard] = false;
  const lost = hb - p.hp, chip = 40 * (1 - DF.HEALER.mendCut) * p.cls.chip;
  // the cut is on health only: the block costs the posture it costs without Mend
  p.mend = null; p.iframe = 0; p.state = "guard"; p.guardT = 1; p.hp = 50; p.posture = 0; p.postDelay = 0;
  const s1 = p.posture; DF.hurtPlayer(40, null, atk); const plain = p.posture - s1, want = 40 * p.cls.blockMul;
  return { pass: r === "block" && Math.abs(lost - chip) < 1 && spent > 0 && Math.abs(spent - plain) < 0.01 && Math.abs(plain - want) < 0.01, r, lost, chip, spent, plain, want };`,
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
  e.cd = 0; wind(e, "swipe"); let st = null; DF.sim(1, (i) => { if (i === 1) st = e.state; });
  const ok = p.hp === p.maxHp && st === "hit" && G.run.broke === b0 && G.ward.first > 0;
  // and the cancel charges the attack: no swing of its lands inside the first-strike cooldown
  // (a plain strike would flinch a husk, so the guardian's are held off: only the cancel protects)
  DF.sim(DF.HEALER.firstCD - 1, () => { G.ward.first = 99; G.ward.cd = 99; }); const held = p.hp === p.maxHp;
  // without the guardian the same swing lands
  G.ward = null; e.x = x0; e.z = z0; e.kx = e.kz = 0; wind(e, "swipe"); DF.sim(1);
  return { pass: ok && held && p.hp < p.maxHp, ok, held, st, hp: p.hp };`,
  ),
  one(
    "first strike cancels a brute's (poise 1)",
    "brute",
    2.4,
    `${WARD} const b0 = G.run.broke;
  e.cd = 0; wind(e, "sw1"); let st = null; DF.sim(1, (i) => { if (i === 1) st = e.state; });
  const ok = p.hp === p.maxHp && st === "hit" && G.run.broke === b0;
  // and the brute does not swing again inside the first-strike cooldown
  DF.sim(DF.HEALER.firstCD - 1, () => { G.ward.first = 99; G.ward.cd = 99; }); const held = p.hp === p.maxHp;
  // without the guardian the same swing lands (a plain strike does not flinch a brute)
  G.ward = null; e.state = "idle"; DF.sim(0.5); e.cd = 99; wind(e, "sw1"); DF.sim(1);
  return { pass: ok && held && p.hp < p.maxHp, ok, held, st, hp: p.hp };`,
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
  // still this long, the healer has faded, and a hidden healer's guardian strikes only first: shown
  DF.unveil(p); G.ward.cd = 0; DF.sim(0.1);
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
    name: "healer plays online",
    eval: `(() => ({ pass: DF.coopBaseCls("healer") === "healer" && DF.classOnline("healer") && DF.classOnline("tanker")
      && !DF.classOnline("sapper") && DF.pickable().includes("healer") && DF.CLASS_IDS.slice(0, 6).join() === "assassin,fighter,tanker,mage,ranger,healer",
      base: DF.coopBaseCls("healer"), ids: DF.CLASS_IDS.join() }))()`,
  },
  {
    name: "the healer's table and moves are there",
    eval: `(() => { const c = DF.CLASSES.healer, M = DF.MOVES;
  const chain = []; for (let id = c.chain; id && chain.length < 5; id = M[id].next) chain.push(id);
  const ok = chain.join() === "h1,h2,h3" && M[c.heavy] && M[c.dash] && c.steal === DF.HEALER.steal && c.offline === undefined
    && c.tool.id === "mend" && c.special.id === "ward" && c.guardArc > Math.PI && c.kit.length === 5
    && ["wardT", "stillT", "counterMul", "mendT", "firstR"].every((k) => typeof DF.HEALER[k] === "number");
  return { pass: ok, chain }; })()`,
  },
  // task 5: Stillness
  one(
    "still for 1.5 s fades",
    "husk",
    30,
    `G.enemies = []; DF.sim(DF.HEALER.stillT - 0.1); const early = !p.veil; DF.sim(0.15);
  const on = p.veil === true && p.stillT >= DF.HEALER.stillT;
  // turning the camera on the spot keeps it, and it fades in over fadeT
  cam.yaw += 1; DF.sim(DF.HEALER.fadeT + 0.05); const turned = p.veil === true && p.veilK === 1;
  // one step of a move breaks it
  DF.keys[DF.BIND.fwd] = true; DF.sim(1 / 60); DF.keys[DF.BIND.fwd] = false; const off = !p.veil && p.stillT === 0;
  // and the count starts again from the next still moment
  DF.sim(DF.HEALER.stillT - 0.1); const again = !p.veil; DF.sim(0.2); const back = p.veil === true;
  // a shove is no move input
  p.kx = 6; DF.sim(0.3); const shoved = p.veil === true;
  // no other class fades
  DF.setClass("fighter"); DF.sim(DF.HEALER.stillT + 0.5); const other = !p.veil; DF.setClass("healer");
  return { pass: early && on && turned && off && again && back && shoved && other, early, on, turned, off, again, back, shoved, other };`,
  ),
  one(
    "turning in Mend's read keeps it, a move anywhere else breaks it",
    "husk",
    30,
    `G.enemies = []; DF.sim(5, () => !p.veil); const v = p.veil === true;
  // the read is rooted: a move key only turns, and the step the read ends in keeps it too
  K("tool"); DF.keys[DF.BIND.fwd] = true; const x0 = p.x, z0 = p.z; let mid = true, n = 0;
  DF.sim(2, () => { n++; if (p.state === "mend" && !p.veil) mid = false; return !(p.state !== "mend" && n > 3); });
  const read = n > 10 && p.state === "free" && !!p.mend && mid && p.veil === true && Math.hypot(p.x - x0, p.z - z0) < 0.05;
  // the next step with the key still down is a move
  DF.sim(1 / 60); const walked = !p.veil && p.stillT === 0; DF.keys[DF.BIND.fwd] = false;
  // the control: the same key in "free" breaks it
  DF.sim(5, () => !p.veil); const v2 = p.veil === true; p.state = "free"; DF.keys[DF.BIND.fwd] = true; DF.sim(1 / 60); DF.keys[DF.BIND.fwd] = false;
  const ctl = v2 && !p.veil && p.stillT === 0;
  // a Mend read begun on the move (not veiled) counts up from the read, and the key does not reset it
  DF.keys[DF.BIND.fwd] = true; DF.sim(0.2); p.tool = 3; p.toolCD = 0; K("tool"); DF.sim(0.3); const t0 = p.stillT; DF.sim(0.2); const t1 = p.stillT; DF.keys[DF.BIND.fwd] = false;
  return { pass: v && read && walked && ctl && p.state !== "x" && t0 > 0 && t1 > t0 && p.state === "mend", v, read, walked, ctl, t0, t1, st: p.state };`,
  ),
  one(
    "a dot or a foe's hit on an unseen enemy tells it nothing of the healer",
    "husk",
    8,
    `const x0 = e.x, z0 = e.z, hold = () => { e.x = x0; e.z = z0; e.kx = e.kz = 0; e.cd = 99; };
  e.state = "chase"; DF.sim(5, () => { hold(); return !p.veil; }); const v = p.veil === true && DF.unseen(e);
  e.lsx = 1234; e.lsz = 5678; e.lvx = e.lvz = 7;
  DF.hitEnemy(e, 1, 0, { dot: true }); const dot = e.lsx === 1234 && e.lsz === 5678 && e.lvx === 7;
  DF.hitEnemy(e, 1, 0, { foe: true }); const foe = e.lsx === 1234 && e.lsz === 5678 && e.lvx === 7;
  // the healer's own hit does tell it, and shows them
  DF.hitEnemy(e, 1, 0, { src: "melee" }); const own = Math.abs(e.lsx - p.x) < 0.01 && Math.abs(e.lsz - p.z) < 0.01;
  return { pass: v && dot && foe && own, v, dot, foe, own, lsx: e.lsx, lsz: e.lsz };`,
  ),
  one(
    "an idle husk in front does not wake",
    "husk",
    6,
    `e.aware = false; G.enemies = []; DF.sim(5, () => !p.veil); G.enemies = [e];
  const v = p.veil === true; DF.sim(2); const slept = !e.aware && p.veil === true && !DF.canSee(e) && DF.unseen(e);
  // the same husk wakes at once when the healer shows
  DF.unveil(p); DF.sim(0.1);
  return { pass: v && slept && e.aware, v, slept, aware: e.aware };`,
  ),
  one(
    "a hunter loses the healer and searches",
    "husk",
    8,
    `const x0 = e.x, z0 = e.z, hold = () => { e.x = x0; e.z = z0; e.kx = e.kz = 0; e.cd = 99; };
  e.state = "chase"; e.lost = 0; DF.sim(5, () => { hold(); return !p.veil; }); const v = p.veil === true, st0 = e.state;
  DF.sim(1.5, hold);
  return { pass: v && st0 === "chase" && e.state === "search" && e.aware && p.veil === true, v, st0, st: e.state };`,
  ),
  one(
    "reading Mend, calling the guardian and a flask keep it",
    "husk",
    30,
    `G.enemies = []; DF.sim(5, () => !p.veil); K("tool"); DF.sim(1); const mend = p.veil === true && !!p.mend;
  p.focus = 100; K("special"); DF.sim(0.2); const ward = p.veil === true && !!G.ward;
  p.hp = 50; K("heal"); DF.sim(1); const flask = p.veil === true && p.hp > 50 && p.flasks === 2;
  // a flask drunk on the move does not
  p.hp = 50; K("heal"); DF.sim(0.1); DF.keys[DF.BIND.fwd] = true; DF.sim(1 / 60); DF.keys[DF.BIND.fwd] = false;
  const walked = !p.veil && p.state === "heal";
  return { pass: mend && ward && flask && walked, mend, ward, flask, walked };`,
  ),
  one(
    "a swing, a dodge and the field break it",
    "husk",
    30,
    `G.enemies = []; const veil = () => { p.state = "free"; p.buf = null; DF.sim(5, () => !p.veil); return p.veil === true; };
  const r = {};
  r.swing = veil(); K("light"); DF.sim(2 / 60); r.swing = r.swing && !p.veil && p.state === "attack"; DF.sim(1);
  r.slam = veil(); K("heavy"); DF.sim(2 / 60); r.slam = r.slam && !p.veil && p.state === "attack"; DF.sim(1.5);
  r.dodge = veil(); K("dodge"); DF.sim(2 / 60); r.dodge = r.dodge && !p.veil && p.state === "dodge"; DF.sim(1);
  r.field = veil(); DF.keys[DF.BIND.guard] = true; DF.taps[DF.BIND.guard] = true; DF.sim(2 / 60);
  r.field = r.field && !p.veil && p.state === "guard"; DF.keys[DF.BIND.guard] = false; DF.sim(0.5);
  return { pass: Object.values(r).every(Boolean), ...r };`,
  ),
  one(
    "a hit breaks it, one that takes nothing does not",
    "husk",
    30,
    `G.enemies = []; DF.sim(5, () => !p.veil); const at = { px: p.x + 2, pz: p.z };
  p.iframe = 1; const r0 = DF.hurtPlayer(10, null, { dmg: 10, ...at }); const kept = r0 === "none" && p.veil === true;
  p.iframe = 0; const r1 = DF.hurtPlayer(10, null, { dmg: 10, ...at }); const broke = r1 === "hit" && !p.veil;
  // a tick of damage over time takes health too
  DF.sim(5, () => !p.veil); const v2 = p.veil === true; DF.hurtPlayer(2, null, { dmg: 2, dot: true, ...at }); const dot = v2 && !p.veil;
  return { pass: kept && broke && dot, kept, broke, dot, r0, r1 };`,
  ),
  one(
    "walking into a hidden healer finds them",
    "husk",
    3,
    `e.aware = false; G.enemies = []; DF.sim(5, () => !p.veil); G.enemies = [e];
  const touch = e.r + p.r + DF.HEALER.touch; let at = null, woke = false;
  DF.sim(4, () => {
    if (!p.veil) { at = Math.hypot(e.x - p.x, e.z - p.z); return false; }
    if (e.aware) woke = true;
    const d = Math.hypot(p.x - e.x, p.z - e.z); e.x += ((p.x - e.x) / d) * 0.02; e.z += ((p.z - e.z) / d) * 0.02; e.hx = e.x; e.hz = e.z;
  });
  DF.sim(1 / 60);
  return { pass: at !== null && at <= touch + 0.03 && at > touch - 0.05 && !woke && e.aware, at, touch, woke, aware: e.aware };`,
  ),
  {
    name: "the boss is not fooled",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G, cam } = DF; G.state = "play"; G.manual = true;
  const p = G.player, w = G.world, b = G.enemies.find((q) => q.def.boss); G.enemies = [b]; G.projs = [];
  p.x = b.x + Math.sin(b.yaw) * 6; p.z = b.z + Math.cos(b.yaw) * 6; w.resolve(p, 0.6); cam.yaw = p.yaw = Math.atan2(b.x - p.x, b.z - p.z);
  const x0 = b.x, z0 = b.z, hold = () => { b.x = x0; b.z = z0; b.kx = b.kz = 0; b.cd = 99; };
  DF.sim(5, () => { hold(); return !p.veil; }); const v = p.veil === true && G.inBoss;
  DF.sim(2, hold);
  // a husk is fooled; one of the boss's fight is not
  const h = DF.makeEnemy({ type: "husk", x: p.x, z: p.z, yaw: 0, node: -1 }), a = DF.makeEnemy({ type: "husk", x: p.x, z: p.z, yaw: 0, node: -1 }); a.inArena = true;
  return { pass: v && b.aware && b.state === "chase" && DF.canSee(b) && !DF.unseen(b) && DF.unseen(h) && !DF.unseen(a) && p.veil === true,
    v, aware: b.aware, st: b.state, inBoss: G.inBoss }; })()`,
  },
  one(
    "hidden, the guardian only strikes first and tells nothing",
    "husk",
    3,
    `const x0 = e.x, z0 = e.z, hold = () => { e.x = x0; e.z = z0; e.kx = e.kz = 0; e.cd = 99; };
  DF.sim(5, () => { hold(); return !p.veil; }); const v = p.veil === true;
  ${WARD} G.ward.cd = 0; const hp0 = e.hp; e.lsx = 1234; e.lsz = 5678;
  DF.sim(2, hold); const none = e.hp === hp0 && p.veil === true && !!G.ward;
  wind(e, "swipe"); DF.sim(1 / 60); const struck = e.hp < hp0 && e.state === "hit";
  return { pass: v && none && struck && e.lsx === 1234 && e.lsz === 5678 && p.veil === true, v, none, struck, lsx: e.lsx, hp: e.hp, hp0 };`,
  ),
  one(
    "a brood mother's rats do not find a hidden healer",
    "brood",
    8,
    `const x0 = e.x, z0 = e.z, hold = () => { e.x = x0; e.z = z0; e.kx = e.kz = 0; e.cd = 99; };
  G.enemies = []; DF.sim(5, () => !p.veil); G.enemies = [e];
  // hunting, she lost the healer where they stand
  e.aware = true; e.state = "search"; e.sub = "look"; e.t = 0; e.ly = e.yaw; e.lsx = p.x; e.lsz = p.z; e.lvx = e.lvz = 0; e.lost = 1; e.birthT = 1e3;
  DF.sim(0.2, hold); const rats = G.enemies.filter((q) => q.mom === e);
  const blind = rats.length > 0 && rats.every((r) => !r.aware || Math.hypot(r.lsx - p.x, r.lsz - p.z) > 1) && p.veil === true;
  // shown, the next one takes the healer's spot
  DF.setClass("fighter"); e.birthT = 1e3; DF.sim(1 / 60, hold); const r2 = G.enemies.filter((q) => q.mom === e).pop();
  const told = !!r2 && !rats.includes(r2) && r2.aware && Math.hypot(r2.lsx - p.x, r2.lsz - p.z) < 0.5;
  DF.setClass("healer");
  return { pass: blind && told, blind, told, n: rats.length, aware: rats.map((r) => r.aware) };`,
  ),
  one(
    "the grabber's post and the siren's song pass a hidden healer",
    "grabber",
    2,
    `G.enemies = []; DF.sim(5, () => !p.veil); G.enemies = [e]; e.hidden = true; e.aware = false; e.state = "idle"; e.rearmT = 0;
  DF.sim(1); const grab = e.hidden && p.state !== "held" && p.veil === true;
  // shown, it strikes
  DF.setClass("fighter"); DF.sim(0.3); const shows = !e.hidden; DF.setClass("healer"); p.state = "free"; p.hold = null;
  // the siren: no attack starts, and a song already sung does not pull
  const s = DF.makeEnemy({ type: "siren", x: e.x, z: e.z, yaw: e.yaw, node: -1 }); G.enemies = [s]; s.aware = true; s.cd = 99;
  p.x = s.x + Math.sin(s.yaw) * 6; p.z = s.z + Math.cos(s.yaw) * 6; w.resolve(p, 0.6);
  const sx = s.x, sz = s.z, hold = () => { s.x = sx; s.z = sz; s.kx = s.kz = 0; };
  const sing = () => { s.state = "act"; s.atk = s.def.atks.song; s.t = 0; s.hitDone = false; s.yaw = Math.atan2(p.x - s.x, p.z - s.z); };
  G.enemies = []; DF.sim(5, () => !p.veil); G.enemies = [s];
  const ctx = { p, w }, can = DF.EBEH.siren.canAttack(s, ctx);
  sing(); let x1 = p.x, z1 = p.z; DF.sim(0.3, hold); const kept = Math.hypot(p.x - x1, p.z - z1) < 0.01 && p.veil === true;
  DF.setClass("fighter"); const can2 = DF.EBEH.siren.canAttack(s, ctx); sing(); x1 = p.x; z1 = p.z; DF.sim(0.3, hold);
  const pulled = Math.hypot(p.x - x1, p.z - z1) > 0.3; DF.setClass("healer");
  return { pass: grab && shows && !can && kept && can2 && pulled, grab, shows, can, kept, can2, pulled };`,
  ),
  one(
    "nothing of the healer outlives a death or a trip",
    "husk",
    30,
    `G.enemies = [];
  const ready = () => { const q = G.player; G.enemies = []; q.focus = 100; DF.taps[DF.BIND.special] = true; DF.sim(1 / 60); DF.mendLand(q, false);
    DF.sim(5, () => !q.veil); q.counterT = 1; return !!G.ward && !!q.mend && q.veil === true; };
  const clean = () => { const q = G.player; return !G.ward && !q.mend && !q.veil && q.counterT === 0 && !q.countering && q.stillT === 0; };
  const r = {};
  r.die = ready(); DF.playerDie(); r.dead = !G.player.veil; DF.respawn(); G.state = "play"; r.die = r.die && clean();
  r.hall = ready(); DF.enterHub(); G.state = "play"; G.manual = true; r.hall = r.hall && clean();
  r.cls = ready(); DF.setClass("fighter"); r.cls = r.cls && clean(); DF.setClass("healer");
  r.run = ready(); DF.newRun(99); G.state = "play"; G.manual = true; r.run = r.run && clean();
  return { pass: Object.values(r).every(Boolean), ...r };`,
  ),
  {
    name: "the HUD marks it",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G } = DF; G.state = "play"; G.manual = true; DF.show("play"); const p = G.player; G.enemies = [];
  const m = document.getElementById("veilM"); DF.HUD.update(0.016); const a = !!m && !m.classList.contains("on");
  DF.sim(5, () => !p.veil); DF.HUD.update(0.016); const b = m.classList.contains("on") && m.textContent === "HIDDEN";
  // in the boss's cave the mark stays off even while the healer is veiled
  G.inBoss = true; DF.HUD.update(0.016); const d = p.veil && !m.classList.contains("on"); G.inBoss = false;
  DF.unveil(p); DF.HUD.update(0.016); const c = !m.classList.contains("on");
  return { pass: a && b && c && d, a, b, c, d }; })()`,
  },
  // the bot fight: a smoke check of the whole class, not tuning. The healer fights the nearest pack of cave 99
  // by a loop of keys: the guardian out, the lock on, a walk in and the mace chain, a Mend under half health.
  {
    name: "healer survives a husk pack better than doing nothing",
    eval: `(() => { const { G, cam } = DF, K = (a) => { DF.taps[DF.BIND[a]] = true; };
  // \`bot\` false is the control: the same place and pack, no keys. The control only shows the pack does not
  // kill a standing healer in 20 s either (a still healer hides, so it is a weak control and no tuning)
  const fight = (bot) => { DF.setClass("healer"); DF.newRun(99); G.state = "play"; G.manual = true; DF.keys[DF.BIND.fwd] = false;
    const p = G.player, w = G.world, near = (q) => Math.hypot(q.x - p.x, q.z - p.z);
    // the first pack: cave 99's first room's two husks and a spitter, the rest gone
    const pack = G.enemies.filter((q) => q.node === 1), first = pack[0]; G.enemies = pack; G.projs = []; pack.forEach((q) => { q.aware = true; });
    let spot = null; for (let a = 0; a < 6.3 && !spot; a += 0.2) { const x = first.x + Math.sin(a) * 7, z = first.z + Math.cos(a) * 7;
      if (w.fieldAt(x, z) >= 1 && w.waterAt(x, z) === 0 && w.los(x, z, first.x, first.z)) spot = { x, z }; }
    if (!spot) return { why: "no spot" };
    p.x = spot.x; p.z = spot.z; w.resolve(p, 0.6); cam.px = p.x; cam.pz = p.z; p.yaw = cam.yaw = Math.atan2(first.x - p.x, first.z - p.z); p.focus = 100;
    const log = [], b0 = G.run.broke, k0 = Object.values(G.run.kills).reduce((x, y) => x + y, 0), hp0 = p.hp;
    let mends = 0, wards = 0, last = 0;
    const tot = () => Object.values(G.run.kills).reduce((x, y) => x + y, 0) - k0;
    DF.sim(20, (i) => {
      last = i; if (i % 300 === 0) log.push("t=" + (i / 60).toFixed(0) + " hp=" + p.hp.toFixed(0) + " kills=" + tot() + " broke=" + (G.run.broke - b0) + " tier=" + G.run.tier + " ward=" + (G.ward ? G.ward.t.toFixed(0) : "-"));
      if (p.state === "dead") return false;
      if (!bot) return;
      const live = G.enemies.filter((q) => !q.dead && !q.hidden && !q.aloft); if (!live.length) return false;
      if (!G.ward && p.focus >= 50) { K("special"); wards++; }
      if (p.hp < p.maxHp / 2 && p.tool > 0 && p.state === "free" && !p.mend) { K("tool"); mends++; }
      if (!p.lock || p.lock.dead) K("lock");
      const t = p.lock && !p.lock.dead ? p.lock : live.sort((x, y) => near(x) - near(y))[0], d = near(t);
      cam.yaw = Math.atan2(t.x - p.x, t.z - p.z); DF.keys[DF.BIND.fwd] = d > 2.2;
      if (d <= 2.6 && p.state === "free" && i % 12 === 0) K("light");
    });
    DF.keys[DF.BIND.fwd] = false;
    return { hp0, hp: Math.round(p.hp), dead: p.state === "dead", kills: tot(), of: pack.length, types: pack.map((q) => q.type).join(), broke: G.run.broke - b0, mends, wards, secs: +(last / 60).toFixed(1), log };
  };
  const r = fight(true), c = fight(false); DF.setClass("healer");
  return { pass: !r.why && !r.dead && r.hp > 0 && r.kills >= 1, bot: r, control: { hp: c.hp, dead: c.dead, kills: c.kills } }; })()`,
  },
  online(
    "online, a guardian's first strike proposes ward and cancel",
    `if (!ward()) return { why: "no guardian" };
  wind(); G.ward.first = 0;
  const log = []; let struck = -1, landed = -1, maxCd = -99;
  r.step(1, (i) => {
    if (struck < 0 && G.ward.aim === pe) struck = i;
    if (landed < 0 && he.cd >= CD) landed = i;
    maxCd = Math.max(maxCd, he.cd);
    log.push([pe.state, he.state]);
  });
  // each run of one state, in order
  const runs = (k) => log.map((x) => x[k]).filter((x, i, l) => x !== l[i - 1]).join(" "), seen = runs(0), host = runs(1);
  return { pass: struck >= 0 && landed >= 0 && landed - struck <= 2 && maxCd >= CD && he.plan === null && !log.some((x) => x[0] === "act") && p.hp === p.maxHp,
    struck, landed, maxCd: +maxCd.toFixed(2), plan: he.plan && Object.keys(he.plan).length, seen, host, hp: p.hp };`,
  ),
  online(
    "online, a guardian kill gives no bonus, focus or tool",
    `if (!ward()) return { why: "no guardian" };
  he.hp = 5; r.step(0.3);
  const hp5 = pe.hp;
  // the kill's tool roll always comes up while this runs
  const rnd = Math.random; Math.random = () => 0;
  let o;
  try {
    p.focus = 20; p.tool = 0;
    const s0 = G.run.score, k0 = G.run.kills.husk || 0;
    wind(); G.ward.first = 0;
    r.step(1.5, () => (kills.length && pe.dead ? false : undefined));
    r.step(0.2);
    o = { hp5, killed: he.dead && pe.dead, ward: kills.length ? kills[0][4] : null, by: kills.length ? kills[0][2] : null, score: G.run.score - s0, focus: p.focus, tool: p.tool, kills: (G.run.kills.husk || 0) - k0 };
  } finally { Math.random = rnd; }
  return { pass: o.hp5 === 5 && o.killed && o.ward === 1 && o.by === 1 && o.score === 0 && o.focus === 20 && o.tool === 0 && o.kills === 1, ...o };`,
  ),
  online(
    "online, the book slam shoves",
    `// how far the host's husk moves from where move k's hit found it, over the flinch that hit
  // gives it (in which it does not walk: only its knock moves it)
  const shove = (k) => {
    Object.assign(he, { x: x0, z: z0, yaw: y0, kx: 0, kz: 0, hp: he.def.hp, posture: 0, state: "chase", cd: 99 });
    r.step(0.5); if (!near(2)) return null; r.step(0.05);
    const hp0 = he.hp; let at = null, most = 0, move = "";
    K(k);
    r.step(1.2, () => {
      if (p.state === "attack") move = p.move;
      if (!at && he.hp < hp0) at = { x: he.x, z: he.z };
      if (!at) return;
      most = Math.max(most, Math.hypot(he.x - at.x, he.z - at.z));
      if (he.state !== "hit") return false;
    });
    return { move, hit: !!at, most: +most.toFixed(2) };
  };
  // over the 0.32 s flinch a knock of k moves it about 0.09 k: the slam's 16 about 1.4 m, h1's
  // plain 5 about 0.45, and a heavy hit's own 9 (the slam without its knock) about 0.8
  const a = shove("light"), b = shove("heavy");
  return { pass: !!a && !!b && a.move === "h1" && b.move === "hslam" && a.hit && b.hit && b.most - a.most >= 0.75, h1: a, hslam: b };`,
  ),
  // Stage 2, task 3: a Mend between the players. `partner(name, body)` is the page a Fighter with the
  // scripted mate (pid 2) made a Healer, standing 1.4 m from this player at the world's start; `mate()`
  // sends the mate's Mend and runs 0.3 s so that it reaches this page.
  online(
    "online, a partner's Mend heals this player a third over 4 s",
    `r.mateAsk("cls", "healer"); p.x = w.spawn.x; p.z = w.spawn.z; r.step(0.4);
  const mt = h.S.px.get(2), mx = p.maxHp, hp0 = p.hp = 60;
  if (!mt || mt.clsId !== "healer") return { why: "the mate is no healer" };
  r.mateAsk("mend"); let at = -1, mid = null;
  r.step(4.6, (i) => { if (at < 0 && p.mend) at = i; if (at >= 0 && i === at + 120) mid = p.hp; });
  return { pass: mends.length === 1 && mends[0][2] === 2 && mends[0][3].join() === "1,2" && at >= 0 && Math.abs(p.hp - (hp0 + mx / 3)) < 1 && mid > hp0 + 0.2 * (mx / 3) && mid < p.hp - 1 && p.mend === null,
    hp: p.hp, want: hp0 + mx / 3, mid, at, mend: p.mend, mends: mends.length };`,
    "fighter",
    "idle",
  ),
  online(
    "online, a partner under a quarter is healed to full",
    `r.mateAsk("cls", "healer"); p.x = w.spawn.x; p.z = w.spawn.z; r.step(0.4);
  const mx = p.maxHp; p.hp = 0.2 * mx; r.mateAsk("mend"); let at = -1, mid = null;
  r.step(4.6, (i) => { if (at < 0 && p.mend) at = i; if (at >= 0 && i === at + 120) mid = p.hp; });
  return { pass: at >= 0 && Math.abs(p.hp - mx) < 0.5 && mid > 0.2 * mx + 5 && mid < mx - 5 && p.mend === null, hp: p.hp, mx, mid, at };`,
    "fighter",
    "idle",
  ),
  online(
    "online, a Mend on a player at a quarter or more is a third, not full",
    `r.mateAsk("cls", "healer"); p.x = w.spawn.x; p.z = w.spawn.z; r.step(0.4);
  const mx = p.maxHp; p.hp = 0.3 * mx; r.mateAsk("mend"); r.step(4.6);
  return { pass: Math.abs(p.hp - (0.3 * mx + mx / 3)) < 1 && p.mend === null, hp: p.hp, want: 0.3 * mx + mx / 3 };`,
    "fighter",
    "idle",
  ),
  online(
    "online, a Mend on a dead player does nothing",
    `r.mateAsk("cls", "healer"); p.x = w.spawn.x; p.z = w.spawn.z; r.step(0.4);
  p.hp = 0; p.state = "dead"; p.t = 0; r.mateAsk("mend"); r.step(1);
  return { pass: mends.length === 1 && mends[0][3].join() === "1,2" && p.mend === null && p.hp === 0 && p.state === "dead", mends: mends.map((m) => m[3].join()), mend: p.mend, hp: p.hp, state: p.state };`,
    "fighter",
    "idle",
  ),
  online(
    "online, the healer's own Mend is never a full heal, and marks its partner",
    `p.x = w.spawn.x; p.z = w.spawn.z; r.step(0.4);
  const mx = p.maxHp; p.hp = 0.2 * mx; p.tool = 3; K("tool"); r.step(5.6);
  const m = DF.net().mates[0];
  return { pass: Math.abs(p.hp - (0.2 * mx + mx / 3)) < 1 && p.mend === null && mends.length === 1 && mends[0][2] === 1 && mends[0][3].join() === "1,2" && !!m && m.mend === null,
    hp: p.hp, want: 0.2 * mx + mx / 3, mends: mends.map((q) => q[3].join()), mate: m && m.mend };`,
    "healer",
    "idle",
  ),
  online(
    "online, a partner reached by this player's Mend gets a mark that runs out",
    `p.x = w.spawn.x; p.z = w.spawn.z; r.step(0.4); p.tool = 3; K("tool");
  let seen = null; r.step(1.5, () => { const m = DF.net().mates[0]; if (m && m.mend && !seen) seen = { ...m.mend }; });
  const during = !!DF.net().mates[0].mend; r.step(4);
  return { pass: !!seen && Math.abs(seen.left - DF.HEALER.mendT) < 0.2 && seen.rate === 0 && during && DF.net().mates[0].mend === null, seen, during, after: DF.net().mates[0].mend };`,
    "healer",
    "idle",
  ),
  // Stage 2, task 4: Stillness against the host's enemies.
  online(
    "online, a still healer is hidden from the host",
    `if (!hide(8)) return { why: "not hidden", veil: p.veil };
  const px = h.S.px.get(1), hid = px.veil;
  // the husk turns to face the hidden healer, 8 m off in its sight (15 m)
  he.yaw = Math.atan2(p.x - he.x, p.z - he.z); r.step(1);
  const o = { hid, veil: px.veil, page: p.veil, aware: he.aware, d: +Math.hypot(he.x - p.x, he.z - p.z).toFixed(2) };
  // shown, the same husk wakes
  DF.unveil(p); he.yaw = Math.atan2(p.x - he.x, p.z - he.z); r.step(0.5);
  return { pass: o.hid && o.veil && o.page && !o.aware && w.los(he.x, he.z, p.x, p.z) && he.aware, ...o, after: he.aware };`,
  ),
  online(
    "online, found by the host's touch",
    `if (!hide(8)) return { why: "not hidden", veil: p.veil };
  const px = h.S.px.get(1), hx = he.x, hz = he.z;
  // the host's husk onto the hidden healer's proxy
  he.x = px.x + 0.3; he.z = px.z;
  let off = -1; r.step(0.5, (i) => { if (off < 0 && !p.veil) off = i; });
  const n = founds.length;
  // the husk back where it stood, and 1.6 s still hides the healer again
  Object.assign(he, { x: hx, z: hz }); away(); r.step(1.6);
  const again = p.veil === true && px.veil === true && !px.found;
  // a found alone, with no puppet near: for the other player it does nothing, for this one it shows them
  DF.CC.evq.push(["found", 2, DF.CC.rt]); r.step(1 / 60); const other = p.veil;
  DF.CC.evq.push(["found", 1, DF.CC.rt]); r.step(1 / 60);
  return { pass: off >= 0 && n === 1 && founds[0][1] === 1 && again && other === true && p.veil === false, off, founds: n, again, other, veil: p.veil };`,
  ),
  online(
    "online, found by the page's own touch",
    `if (!hide(3.5)) return { why: "not hidden", veil: p.veil };
  // the puppet drawn 0.3 m from the healer, the host's husk 3.5 m off (out of its touch): one step
  const lim = pe.r + p.r + DF.HEALER.touch; pe.gx = p.x + 0.3; pe.gz = p.z; r.step(1 / 60);
  const d = Math.hypot(pe.x - p.x, pe.z - p.z);
  return { pass: d < lim && !p.veil && founds.length === 0 && Math.hypot(he.x - p.x, he.z - p.z) > 3, d: +d.toFixed(2), lim, veil: p.veil, founds: founds.length };`,
  ),
  {
    name: "mendStep never lowers health",
    eval: `(() => { DF.setClass("healer"); const p = DF.G.player; p.hp = p.maxHp + 10; p.mend = { left: 4, rate: 5 };
    DF.mendStep(p, 1 / 60); return { pass: p.hp === p.maxHp + 10 && p.mend.left < 4, hp: p.hp }; })()`,
  },
  // Stage 2, task 5: the partner sees the Healer. The page a Fighter beside a scripted mate made a Healer,
  // 3 m ahead of it and facing it. Its drawn state is set on the bot (`bot.p`: state, guardT, veil,
  // wardOut), which the host's proxy follows and the page's coopMate reads from the snapshot, so the
  // whole wire is exercised. `R.sprite`, `R.ring`, `R.drawNode` and `R.placeNode` are wrapped to log what
  // the real frames draw; each pose clears the logs, waits some real frames, shoots, and the step after
  // it reads the logs.
  {
    name: "partner: setup, a healer mate ahead",
    eval: `(() => { DF.setClass("fighter"); const { G, cam, R } = DF; G.manual = true;
  const r = DF.coopSolo({ mate: "idle" }); DF.show("play"); window.__r = r;
  r.mateAsk("cls", "healer"); r.step(0.5);
  const p = G.player, w = G.world, q = r.mate.p;
  p.x = w.spawn.x; p.z = w.spawn.z; p.yaw = w.spawnYaw; cam.yaw = p.yaw; cam.pitch = 0.12; cam.cd = 4.8; cam.px = p.x; cam.pz = p.z;
  // the mate 3 m ahead and 1.5 m to one side (or as near as the rock lets it be), so that the page's player does
  // not hide it, turned to face the camera
  let ok = false; for (const sd of [1.5, -1.5, 1, -1, 0.5]) for (let d = 3; d > 1.5 && !ok; d -= 0.3) {
    q.x = p.x + Math.sin(p.yaw) * d - Math.cos(p.yaw) * sd; q.z = p.z + Math.cos(p.yaw) * d + Math.sin(p.yaw) * sd;
    ok = w.fieldAt(q.x, q.z) > 0.8 && w.los(p.x, p.z, q.x, q.z); }
  q.yaw = p.yaw + Math.PI - 0.4; r.step(0.5);
  const m = DF.net().mates[0];
  window.__orig = {}; window.__fx = []; window.__nodes = [];
  for (const k of ["sprite", "ring"]) { const f = R[k]; window.__orig[k] = f; R[k] = (...a) => { window.__fx.push([k, ...a.slice(0, 8)]); return f.apply(R, a); }; }
  for (const k of ["drawNode", "placeNode"]) { const f = R[k]; window.__orig[k] = f; R[k] = (n, ...a) => { window.__nodes.push([k, n === m.fig.root]); return f.call(R, n, ...a); }; }
  return { pass: ok && !!m && m.clsId === "healer" && m.fig.root !== p.fig.root, ok, cls: m && m.clsId, d: m && Math.hypot(m.x - p.x, m.z - p.z).toFixed(2) }; })()`,
  },
  {
    name: "partner: a guarding healer mate",
    eval: `(() => { const r = window.__r, q = r.mate.p; Object.assign(q, { state: "guard", t: 0.5, guardT: 1 }); r.step(0.5); window.__fx = []; window.__nodes = []; return DF.net().mates[0].state; })()`,
    wait: 400,
    shot: "healer-mate-field",
  },
  {
    name: "partner: the field's rings are drawn round the mate, not this player",
    eval: `(() => { const { G } = DF, m = DF.net().mates[0], p = G.player;
  const rings = window.__fx.filter(([k, x, y, z, r0]) => k === "ring" && Math.abs(x - m.x) < 0.01 && Math.abs(z - m.z) < 0.01 && y > 0.3 && r0 > 0.9);
  const own = window.__fx.filter(([k, x, y, z, r0]) => k === "ring" && Math.abs(x - p.x) < 0.01 && Math.abs(z - p.z) < 0.01 && y > 0.3);
  return { pass: m.state === "guard" && rings.length >= 5 && own.length === 0 && window.__nodes.some(([k, mine]) => k === "drawNode" && mine), rings: rings.length, own: own.length, state: m.state }; })()`,
  },
  {
    name: "partner: a veiled healer mate",
    eval: `(() => { const r = window.__r, q = r.mate.p; Object.assign(q, { state: "free", t: 0, guardT: 0, veil: true }); r.step(0.5); const m = DF.net().mates[0];
  window.__fx = []; window.__nodes = []; return { veil: m.veil, k: +m.veilK.toFixed(2) }; })()`,
    wait: 400,
    shot: "healer-mate-veil",
  },
  {
    name: "partner: the veiled mate's body is placed, not drawn, and its motes are drawn",
    eval: `(() => { const m = DF.net().mates[0];
  const motes = window.__fx.filter(([k, x, y, z, s]) => k === "sprite" && s === 0.11 && Math.hypot(x - m.x, z - m.z) < 1.5);
  const placed = window.__nodes.some(([k, mine]) => k === "placeNode" && mine), solid = window.__nodes.some(([k, mine]) => k === "drawNode" && mine);
  return { pass: m.veil === true && m.veilK > 0.9 && placed && !solid && motes.length >= 15, veilK: m.veilK, placed, solid, motes: motes.length }; })()`,
  },
  {
    name: "partner: a healer mate's guardian",
    eval: `(() => { const r = window.__r, q = r.mate.p; Object.assign(q, { veil: false, wardOut: true }); r.step(0.5); window.__fx = []; window.__nodes = [];
  const m = DF.net().mates[0]; return { out: m.wardOut, veilK: m.veilK }; })()`,
    wait: 400,
    shot: "healer-mate-ward",
  },
  {
    name: "partner: the guardian is drawn at the mate's right shoulder, the body solid again",
    eval: `(() => { const m = DF.net().mates[0], hx = m.x - Math.cos(m.yaw) * DF.HEALER.wardSide, hz = m.z + Math.sin(m.yaw) * DF.HEALER.wardSide;
  const head = window.__fx.filter(([k, x, y, z, s]) => k === "sprite" && s === 0.17 && Math.hypot(x - hx, z - hz) < 0.4);
  const solid = window.__nodes.some(([k, mine]) => k === "drawNode" && mine);
  return { pass: m.wardOut === true && head.length >= 1 && solid && m.veilK === 0, heads: head.length, solid, veilK: m.veilK }; })()`,
  },
  {
    name: "partner: the guardian gone",
    eval: `(() => { const r = window.__r, q = r.mate.p; q.wardOut = false; r.step(0.6); window.__fx = []; return { out: DF.net().mates[0].wardOut }; })()`,
    wait: 300,
  },
  {
    name: "partner: nothing of the guardian once it is gone",
    eval: `(() => { const m = DF.net().mates[0], hx = m.x - Math.cos(m.yaw) * DF.HEALER.wardSide, hz = m.z + Math.sin(m.yaw) * DF.HEALER.wardSide;
  const head = window.__fx.filter(([k, x, y, z, s]) => k === "sprite" && s === 0.17 && Math.hypot(x - hx, z - hz) < 0.4);
  return { pass: m.wardOut === false && head.length === 0, heads: head.length }; })()`,
  },
  {
    name: "partner: a Mend that reached the mate",
    eval: `(() => { const m = DF.net().mates[0];
  m.mend = { left: DF.HEALER.mendT, rate: 0 }; window.__fx = []; window.__nodes = []; return { left: m.mend.left }; })()`,
    wait: 400,
    shot: "healer-mate-mend",
  },
  {
    name: "partner: the Mend's pool is at the mate's feet, and it runs out with no snapshot too",
    eval: `(() => { const { G } = DF, m = DF.net().mates[0], p = G.player;
  const pool = window.__fx.filter(([k, x, y, z, r0]) => k === "ring" && Math.abs(x - m.x) < 0.01 && Math.abs(z - m.z) < 0.01 && y < 0.2 && r0 === 0.5);
  const own = window.__fx.filter(([k, x, y, z, r0]) => k === "ring" && Math.abs(x - p.x) < 0.01 && Math.abs(z - p.z) < 0.01 && y < 0.2);
  // a mate with no snapshot to draw from still loses its mark: the page's clock goes on
  const nb = m.nb; m.nb = []; const before = m.mend && m.mend.left; DF.net().enemies(0.25); const after = m.mend && m.mend.left; m.nb = nb;
  return { pass: pool.length >= 1 && own.length === 0 && typeof before === "number" && after < before, pool: pool.length, own: own.length, before, after }; })()`,
  },
  {
    name: "partner: end",
    eval: `(() => { const R = DF.R; for (const k in window.__orig) R[k] = window.__orig[k]; DF.coopEnd("test"); return { pass: !DF.net() }; })()`,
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
  // Stillness: fading (the solid figure still drawn, the shimmer coming up), hidden in a cave and in the sewer
  {
    name: "look: the healer fading",
    eval: `(() => { DF.setClass("healer"); DF.newRun(99); const { G, cam } = DF; G.state = "play"; G.manual = true; DF.show("play");
  const p = G.player; G.enemies = []; G.projs = []; cam.yaw = p.yaw + Math.PI + 0.45; cam.pitch = 0.15; cam.cd = 2.8; cam.px = p.x; cam.pz = p.z;
  DF.sim(5, () => !p.veil); DF.sim(0.08); return p.veilK.toFixed(2); })()`,
    wait: 500,
    shot: "t36-fading",
  },
  {
    name: "look: the healer hidden",
    eval: `(() => { const { G } = DF; const p = G.player; DF.sim(0.5); DF.HUD.update(0.016); return p.veil + " " + p.veilK.toFixed(2); })()`,
    wait: 500,
    shot: "t36-hidden",
  },
  {
    name: "look: the healer hidden in the sewer, a drowned in front not woken",
    eval: `(() => { DF.setClass("healer"); DF.newRun(5, "sewer"); const { G, cam } = DF; G.state = "play"; G.manual = true; DF.show("play");
  const p = G.player, w = G.world; G.enemies = []; G.projs = [];
  DF.sim(5, () => !p.veil);
  // a drowned 5 m in front of the healer, facing them, on open floor in sight
  let q = null; for (let a = 0; a < 6.3 && !q; a += 0.2) { const x = p.x + Math.sin(a) * 5, z = p.z + Math.cos(a) * 5;
    if (w.fieldAt(x, z) >= 1 && w.waterAt(x, z) === 0 && w.los(p.x, p.z, x, z)) q = { x, z, a }; }
  if (!q) return "no spot";
  const d = DF.makeEnemy({ type: "drowned", x: q.x, z: q.z, yaw: q.a + Math.PI, node: -1 }); d.hx = d.x; d.hz = d.z; G.enemies = [d];
  p.yaw = q.a; cam.yaw = q.a + 0.45; cam.pitch = 0.25; cam.cd = 4; cam.px = p.x; cam.pz = p.z; DF.sim(1); DF.HUD.update(0.016);
  return { veil: p.veil, aware: d.aware }; })()`,
    wait: 500,
    shot: "t36-hidden-sewer",
  },
  {
    name: "look: the healer class card",
    eval: `(() => { DF.keys[DF.BIND.guard] = false; DF.show("title"); DF.show("pause"); DF.openMenu("class"); DF.setClass("healer"); DF.renderPicker(); return 1; })()`,
    wait: 500,
    shot: "t36-card",
  },
];
