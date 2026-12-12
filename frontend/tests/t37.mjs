// The per-rank table (RANK_SCALE, rankDefs, rankScale, turnLimit) and Glowcap
// Grove's first branch. Run with: SCRIPT=$PWD/frontend/tests/t37.mjs node frontend/test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({
  name,
  eval: `(async () => { const { G, cam } = DF; G.manual = true;
  ${body} })()`,
});
// the most attack tokens held at once by five aware husks round the player,
// in a run of the gate gid, over four seconds
const tokens = (gid) => `
  ${gid ? `DF.newRun(5, "${gid}");` : "DF.newRun(5);"} DF.show("play"); G.state = "play";
  const p = G.player, n = G.world.nodes[0];
  G.enemies = [];
  const hu = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const e = DF.makeEnemy({ type: "husk", x: p.x + Math.sin(a) * 5, z: p.z + Math.cos(a) * 5, yaw: a + Math.PI, node: n.id });
    G.enemies.push(e); hu.push(e);
    e.aware = true; e.state = "chase"; e.tg = 0;
  }
  p.hp = p.maxHp = 1e9;
  let most = 0;
  DF.sim(4, () => { let k = 0; for (const e of hu) if (e.token && !e.dead) k++; if (k > most) most = k; });
  return { pass: most === WANT, most };`;
export default [
  step("E gates and the hall are untouched", `
  DF.newRun(5); const a = DF.G.edef === null && DF.turnLimit() === 2;
  DF.newRun(5, "sewer"); const b = DF.G.edef === null && DF.turnLimit() === 2;
  DF.enterHub(); const c = DF.G.edef === null;
  return { pass: a && b && c && DF.rankDefs("E") === null, a, b, c };`),
  step("D scales health, damage and wind-ups, and leaves EDEF alone", `
  const before = JSON.stringify(DF.EDEF);
  const d = DF.rankDefs("D"), h = DF.EDEF.husk, s = h.atks.swipe;
  const keys = Object.keys(DF.EDEF);
  return { pass: d.husk.hp === Math.round(h.hp * 1.25)
    && d.husk.atks.swipe.dmg === Math.round(s.dmg * 1.2)
    && Math.abs(d.husk.atks.swipe.wind - s.wind * 0.9) < 1e-9
    && d.husk.speed === h.speed && d.dummy === DF.EDEF.dummy
    && d.warden.hp === Math.round(DF.EDEF.warden.hp * 1.25)
    && JSON.stringify(Object.keys(d)) === JSON.stringify(keys)
    && JSON.stringify(DF.EDEF) === before
    && d.husk.atks !== h.atks && s === DF.EDEF.husk.atks.swipe };`),
  step("every attack of every type is scaled, none is NaN", `
  const d = DF.rankDefs("D"); let bad = [], n = 0;
  for (const [k, def] of Object.entries(DF.EDEF)) {
    if (def.dummy) continue;
    for (const [an, a] of Object.entries(def.atks || {})) {
      const b = d[k].atks[an]; n++;
      if (b === a || (a.wind !== undefined && !(Math.abs(b.wind - a.wind * 0.9) < 1e-9))
        || (a.dmg !== undefined && b.dmg !== Math.round(a.dmg * 1.2))) bad.push(k + "." + an);
    }
  }
  return { pass: bad.length === 0 && n > 10, bad, n };`),
  step("a D run uses D's table, and keeps it through a death", `
  DF.newRun(5, "grove"); const t = DF.G.edef && DF.G.edef.husk.hp === Math.round(DF.EDEF.husk.hp * 1.25);
  DF.respawn();
  return { pass: !!t && DF.G.edef.husk.hp === Math.round(DF.EDEF.husk.hp * 1.25) && DF.turnLimit() === 3 };`),
  step("three attack at once in D", tokens("grove").replace("WANT", "3")),
  step("two attack at once in E", tokens(null).replace("WANT", "2")),
  step("co-op composes rank first, then two", `
  const two = DF.coopTwoDefs(), twoD = DF.coopTwoDefs(DF.rankDefs("D"));
  return { pass: two.husk.hp === DF.coopTwoDefs(DF.EDEF).husk.hp && twoD.husk.hp > DF.rankDefs("D").husk.hp
    && twoD.husk.hp === Math.round(Math.round(DF.EDEF.husk.hp * 1.25) * 1.3)
    && twoD.dummy === DF.EDEF.dummy, a: twoD.husk.hp };`),
  step("rankScale", `
  return { pass: DF.rankScale("D").plan === 5 && DF.rankScale("E").plan === 4
    && DF.rankScale("S") === DF.RANK_SCALE.E && DF.rankScale("D") === DF.RANK_SCALE.D };`),
];
