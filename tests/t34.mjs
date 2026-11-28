// What a run counts for its record, solo: attacks landed, damage dealt, kills
// by type, damage taken, parries, perfect dodges, deaths, the boss fight, the
// gate and the mode.
// Run with: node build.mjs && SCRIPT=$PWD/tests/t34.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`. Hits are made with
// DF.hitEnemy on the enemies of cave 99, each made aware and turned to face
// the player first (face), so no ambush or backstab multiplies a hit; hurts
// with DF.hurtPlayer, as t33 does.
const step = (name, body) => ({
  name,
  eval: `(() => { const { G } = DF; G.manual = true;
  const fresh = (id = "assassin") => { DF.setClass(id); DF.newRun(99); G.state = "play"; G.manual = true; const p = G.player; p.iframe = 0; return p; };
  const face = (e) => { const p = G.player; e.aware = true; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); return e; };
  const pay = () => G.enemies.filter((e) => e.slot !== undefined && !e.def.boss && !e.hidden && !e.dead);
  const hit = (e, dmg, atk) => DF.hitEnemy(face(e), dmg, 0, { src: "melee", atk });
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  // a hit from in front of the player, which a guard faces
  const front = (dmg, o = {}) => { const p = G.player; return DF.hurtPlayer(dmg, null, { dmg, px: p.x + Math.sin(p.yaw), pz: p.z + Math.cos(p.yaw), ...o }); };
  ${body} })()`,
});
export default [
  step("a fresh run holds every counter at nothing", `
  const r = DF.runFresh();
  const c = { kills: JSON.stringify(r.kills) === "{}", zero: [r.landed, r.dealt, r.taken, r.parry, r.dodge, r.deaths].every((v) => v === 0),
    boss: r.boss === null, saved: r.saved === false, gate: r.gate === null, coop: r.coop === false };
  return { pass: Object.values(c).every(Boolean), c, r };`),
  step("a run counts its fighting", `
  fresh(); const hs = pay().filter((e) => e.type === "husk").slice(0, 3), h0 = hs.map((e) => e.hp);
  // one attack through three husks, then a second that kills the first
  for (const e of hs) hit(e, 2, 1);
  hit(hs[0], 999, 2); hit(hs[1], 3, 2);
  // a kill told twice is one kill
  DF.scoreKill(hs[0]); DF.kill(hs[0]);
  const removed = hs.reduce((s, e, j) => s + h0[j] - Math.max(0, e.hp), 0);
  const two = { landed: G.run.landed, dealt: G.run.dealt, kills: JSON.stringify(G.run.kills) };
  // an attack on an enemy that can pay no more still lands, though it is no combo hit
  const o = hs[2]; G.run.paid[o.slot] = o.def.hp; const combo = G.run.hits; hit(o, 1, 3);
  const spent = { landed: G.run.landed, hits: G.run.hits - combo };
  // as does one on a born rat; the late shot of attack 1 after attacks 3 and 4 (A, B, A) is no new one
  const b = pay().find((e) => !hs.includes(e)); b.born = true; hit(b, 1, 4); hit(hs[1], 1, 1);
  const more = G.run.landed;
  // damage over time and a foe's hit land nothing and deal nothing; a foe's kill is a kill
  const d0 = G.run.dealt, l0 = G.run.landed, f = pay().find((e) => !hs.includes(e) && e !== b && e.type === "husk");
  DF.hitEnemy(face(hs[1]), 2, 0, { src: "aoe", dot: true }); f.hp = 5; DF.hitEnemy(face(f), 22, 0, { src: "aoe", foe: true });
  const other = { dealt: G.run.dealt === d0, landed: G.run.landed === l0, kills: G.run.kills.husk };
  // a break forgets the attacks landed, as it does the combo's
  const q = pay().find((e) => !hs.includes(e) && e !== b); hit(q, 1, 5); DF.scoreBreak(); hit(q, 1, 5);
  const broke = G.run.landed - l0;
  const c = { two: two.landed === 2 && near(two.dealt, removed) && two.kills === JSON.stringify({ husk: 1 }) && hs[0].dead,
    spent: spent.landed === 3 && spent.hits === 0, more: more === 4,
    other: other.dealt && other.landed && other.kills === 2 && f.dead, broke: broke === 2 };
  return { pass: Object.values(c).every(Boolean), c, two, removed, spent, more, other, broke };`),
  step("a hit on the dummy changes nothing", `
  DF.enterHub(); G.state = "play"; G.manual = true; const d = G.enemies.find((o) => o.def.dummy), r0 = JSON.stringify(G.run);
  DF.hitEnemy(face(d), 10, 0, { src: "melee", atk: 1 }); DF.hitEnemy(face(d), 999, 0, { src: "melee", atk: 2 }); DF.kill(d);
  return { pass: JSON.stringify(G.run) === r0, run: G.run };`),
  step("it counts what the player suffers", `
  const out = {};
  let p = fresh(); p.state = "guard"; p.guardT = 1; p.stam = p.maxStam; let hp0 = p.hp;
  out.block = { res: front(20), lost: hp0 - p.hp, taken: G.run.taken };
  p.state = "free"; hp0 = p.hp; const t1 = G.run.taken;
  out.open = { res: front(5), lost: hp0 - p.hp, taken: G.run.taken - t1 };
  // a hold's tick is damage taken too
  p.state = "free"; hp0 = p.hp; const t2 = G.run.taken;
  out.tick = { res: DF.hurtPlayer(2, null, { dmg: 2, dot: true, px: p.x + 1, pz: p.z }), lost: hp0 - p.hp, taken: G.run.taken - t2 };
  p.state = "guard"; p.guardT = 0; p.stam = p.maxStam; const t3 = G.run.taken;
  out.parry = { res: front(20), parry: G.run.parry, taken: G.run.taken - t3 };
  p.state = "dodge"; p.iframe = 0.3; p.pdUsed = false;
  out.dodge = { res: front(20), dodge: G.run.dodge };
  // the same dodge again is no second perfect dodge
  front(20); out.dodge.again = G.run.dodge;
  DF.playerDie(); out.death = G.run.deaths;
  // a death keeps the run
  const kept = JSON.stringify([G.run.taken, G.run.parry, G.run.dodge, G.run.deaths]); DF.respawn();
  out.kept = JSON.stringify([G.run.taken, G.run.parry, G.run.dodge, G.run.deaths]) === kept;
  const c = { block: out.block.res === "block" && out.block.lost > 0 && near(out.block.taken, out.block.lost) && near(out.block.taken, 20 * DF.CLASSES.assassin.chip),
    open: out.open.res === "hit" && near(out.open.taken, 5) && near(out.open.lost, 5),
    tick: near(out.tick.taken, 2) && near(out.tick.lost, 2),
    parry: out.parry.res === "parry" && out.parry.parry === 1 && out.parry.taken === 0,
    dodge: out.dodge.res === "none" && out.dodge.dodge === 1 && out.dodge.again === 1,
    death: out.death === 1, kept: out.kept, fight: G.run.boss === null };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("the boss fight is timed while the player is in the chamber", `
  const p = fresh(), bc = G.world.boss, w = G.enemies.find((e) => e.def.boss), out = { type: w.type };
  // the Warden stays alive and out of the way: only the chamber is timed
  G.enemies = [];
  const keep = () => { p.iframe = 1; };
  DF.sim(0.5, keep); out.before = G.run.boss;
  const sx = p.x, sz = p.z; p.x = bc.x; p.z = bc.z;
  DF.sim(3, keep); const b = G.run.boss;
  out.in = { inBoss: G.inBoss, type: b && b.type, secs: b && b.secs };
  p.x = sx; p.z = sz; DF.sim(1, keep); out.out = { inBoss: G.inBoss, secs: b && b.secs };
  // a hit taken inside, a tier held inside, a death inside
  p.x = bc.x; p.z = bc.z; DF.sim(1 / 60, keep); p.iframe = 0; p.state = "free";
  const hp0 = p.hp; DF.hurtPlayer(5, null, { dmg: 5, px: p.x + 1, pz: p.z });
  out.hurt = { taken: b.taken, lost: hp0 - p.hp };
  G.run.tier = 2; DF.sim(1 / 60, keep); G.run.tier = 0; DF.sim(1 / 60, keep); out.tier = b.tier;
  DF.playerDie(); out.deaths = b.deaths; DF.respawn();
  // outside, a hit and a death are not the fight's
  p.x = sx; p.z = sz; DF.sim(1, keep); p.iframe = 0; p.state = "free";
  DF.hurtPlayer(5, null, { dmg: 5, px: p.x + 1, pz: p.z }); DF.playerDie(); DF.respawn();
  out.outside = { taken: b.taken, deaths: b.deaths, runDeaths: G.run.deaths };
  // once the boss is dead the fight is over
  p.x = bc.x; p.z = bc.z; DF.sim(1 / 60, keep); G.bossDead = true; const s1 = b.secs; DF.sim(1, keep); out.dead = b.secs - s1;
  const c = { type: out.type === "warden", before: out.before === null,
    in: out.in.inBoss && out.in.type === "warden" && Math.abs(out.in.secs - 3) <= 0.1,
    out: !out.out.inBoss && out.out.secs === out.in.secs,
    hurt: near(out.hurt.taken, 5) && near(out.hurt.lost, 5), tier: out.tier === 2, deaths: out.deaths === 1,
    outside: near(out.outside.taken, 5) && out.outside.deaths === 1 && out.outside.runDeaths === 2, dead: out.dead === 0 };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("the run knows its gate", `
  fresh(); const cave = { gate: G.run.gate, coop: G.run.coop };
  DF.enterHub(); G.manual = true; const hub = { gate: G.run.gate, coop: G.run.coop };
  DF.newRun(5, "D"); G.manual = true; const sewer = { gate: G.run.gate, coop: G.run.coop };
  const c = { cave: cave.gate === "E" && cave.coop === false, hub: hub.gate === null && hub.coop === false, sewer: sewer.gate === "D" && sewer.coop === false };
  return { pass: Object.values(c).every(Boolean), c, cave, hub, sewer };`),
];
