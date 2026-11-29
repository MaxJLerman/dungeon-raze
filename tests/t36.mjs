// The Healer, stage 1 (task 1): the class, its mace with life steal, its card.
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
  return { pass: Math.abs(p.hp - (30 + p.maxHp / 3)) < 0.5 && !p.mend && p.state === "free", hp: p.hp, dummy: !!d }; })()`,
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
    name: "look: the healer class card",
    eval: `(() => { DF.keys[DF.BIND.guard] = false; DF.show("title"); DF.show("pause"); DF.openMenu("class"); DF.setClass("healer"); DF.renderPicker(); return 1; })()`,
    wait: 500,
    shot: "t36-card",
  },
];
