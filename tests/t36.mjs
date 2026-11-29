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
    name: "look: the healer class card",
    eval: `(() => { DF.keys[DF.BIND.guard] = false; DF.show("title"); DF.show("pause"); DF.openMenu("class"); DF.setClass("healer"); DF.renderPicker(); return 1; })()`,
    wait: 500,
    shot: "t36-card",
  },
];
