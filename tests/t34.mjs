// What a run counts for its record, solo: attacks landed, damage dealt, kills
// by type, damage taken, parries, perfect dodges, deaths, the boss fight, the
// gate and the mode; then the record a cleared run leaves and the store that
// keeps it (06e_records.js). Each step that touches the store starts with
// DF.runsDrop(), since the page's localStorage lasts across steps.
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
  // the Warden killed, so the run is cleared
  const clear = () => { const w = G.enemies.find((e) => e.def.boss); DF.kill(w); return G.bossDead; };
  // into the exit gate over the dead boss, until the win screen's state
  const outGate = () => { const p = G.player; DF.sim(3, () => { p.iframe = 1; if (G.gate) { p.x = G.gate.x; p.z = G.gate.z; } if (G.state === "win") return false; }); return G.state === "win"; };
  // a record as the store keeps one, for the store's own steps
  const rec = (at, score, o = {}) => ({ v: 1, mode: "gate", at, gate: "E", cls: "assassin", coop: false, mate: null, secs: 60, score, tier: 0, long: 0, broke: 0,
    kills: {}, landed: 0, dealt: 0, taken: 0, parry: 0, dodge: 0, deaths: 0, boss: null, ...o });
  const RK = "dungeon-raze.runs.v1";
  ${body} })()`,
});
export default [
  step("a fresh run holds every counter at nothing", `
  const r = DF.runFresh();
  const c = { kills: JSON.stringify(r.kills) === "{}", zero: [r.landed, r.dealt, r.taken, r.parry, r.dodge, r.deaths].every((v) => v === 0),
    boss: r.boss === null, saved: r.saved === false, late: r.late === false, gate: r.gate === null, coop: r.coop === false };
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
  // ---- the record and the store (06e_records.js) ----
  step("a record holds the run", `
  const p = fresh(), bc = G.world.boss, w = G.enemies.find((e) => e.def.boss);
  // some fighting, a hurt and two seconds of the boss fight, then the kill
  const h = pay().find((e) => e.type === "husk"); hit(h, 2.4, 1); hit(h, 999, 2);
  p.state = "free"; DF.hurtPlayer(3.3, null, { dmg: 3.3, px: p.x + 1, pz: p.z });
  G.enemies = [w]; p.x = bc.x; p.z = bc.z; w.x = bc.x + 40;
  DF.sim(2, () => { p.iframe = 1; });
  G.run.parry = 2; G.run.dodge = 3; G.run.broke = 4; G.runT = 61.6;
  DF.kill(w);
  DF.runsDrop(); const kills = G.run.kills, run = JSON.parse(JSON.stringify(G.run)), r = DF.runRecord();
  const keys = ["v", "mode", "at", "gate", "cls", "coop", "mate", "secs", "score", "tier", "long", "broke", "kills", "landed", "dealt", "taken", "parry", "dodge", "deaths", "boss"];
  const c = { keys: JSON.stringify(Object.keys(r).sort()) === JSON.stringify(keys.slice().sort()),
    head: r.v === 1 && r.mode === "gate" && r.gate === "E" && r.cls === "assassin" && r.coop === false && r.mate === null && Math.abs(r.at - Date.now()) < 5000,
    secs: r.secs === 62, score: r.score === run.score && r.score > 0, tier: r.tier === run.best, long: r.long === run.long && r.long > 0,
    counts: r.broke === 4 && r.parry === 2 && r.dodge === 3 && r.landed === run.landed && r.deaths === run.deaths,
    whole: r.dealt === Math.round(run.dealt) && r.taken === Math.round(run.taken) && r.taken === 3 && Number.isInteger(r.dealt),
    kills: r.kills !== kills && JSON.stringify(r.kills) === JSON.stringify(run.kills) && r.kills.husk === 1 && r.kills.warden === 1,
    boss: !!r.boss && run.boss !== null && r.boss !== G.run.boss && r.boss.type === "warden" && r.boss.secs === Math.round(run.boss.secs) && r.boss.secs === 2 &&
      r.boss.taken === run.boss.taken && r.boss.deaths === run.boss.deaths && r.boss.tier === run.boss.tier,
    // the record is made, not written
    unwritten: DF.runsAll().length === 0 && G.run.saved === false };
  return { pass: Object.values(c).every(Boolean), c, r };`),
  step("a cleared run is written on each way out", `
  const out = {};
  const ways = { gate: () => outGate(), base: () => DF.toBase(), title: () => DF.toTitle(), cave: () => DF.enterCave("E", 5) };
  for (const k in ways) {
    // fresh() first: it leaves the run before, which may be cleared
    fresh(); DF.runsDrop(); const cleared = clear(), score = G.run.score;
    ways[k]();
    const all = DF.runsAll(), r = all[0] || {};
    out[k] = { cleared, n: all.length, ok: r.gate === "E" && r.cls === "assassin" && r.coop === false && r.v === 1 && r.mode === "gate" && r.score === score && score > 0 };
  }
  G.state = "play";
  const c = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, o.cleared && o.n === 1 && o.ok]));
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("a run left with the boss alive writes nothing", `
  // the exit gate is there only over a dead boss; the death screen's two ways are Return to base and Exit
  fresh(); DF.runsDrop(); const out = {};
  const ways = { base: () => DF.toBase(), title: () => DF.toTitle(), cave: () => DF.enterCave("E", 5),
    deadBase: () => { DF.playerDie(); G.state = "dead"; DF.toBase(); }, deadTitle: () => { DF.playerDie(); G.state = "dead"; DF.toTitle(); } };
  for (const k in ways) { fresh(); G.run.score = 500; ways[k](); out[k] = DF.runsAll().length; }
  G.state = "play";
  return { pass: Object.values(out).every((n) => n === 0), out };`),
  step("the win screen and the swap after it write once", `
  const out = {};
  for (const k of ["base", "title"]) {
    fresh(); DF.runsDrop(); clear();
    const win = outGate(), atWin = DF.runsAll().length, saved = G.run.saved;
    // the win screen's own call again, then the swap
    DF.runEnd(); const again = DF.runsAll().length;
    if (k === "base") DF.toBase(); else DF.toTitle();
    out[k] = { win, atWin, saved, again, after: DF.runsAll().length };
  }
  G.state = "play";
  const c = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, o.win && o.atWin === 1 && o.saved === true && o.again === 1 && o.after === 1]));
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("nothing is written under the dev menu's switches", `
  if (!DF.DEV) return { pass: true, skipped: "a release build has no dev menu" };
  const out = {};
  // god mode, by each way out
  fresh(); DF.runsDrop(); DF.devGod(true);
  clear(); DF.toBase(); out.godBase = DF.runsAll().length;
  fresh(); clear(); outGate(); out.godGate = DF.runsAll().length; DF.toTitle(); out.godTitle = DF.runsAll().length;
  DF.devGod(false);
  // a run the dev menu started, left for a world it did not
  DF.devBoss("E", 5); G.manual = true; clear(); DF.toBase(); out.boss = DF.runsAll().length;
  DF.devGate("E"); G.manual = true; clear(); DF.enterCave("E", 5); out.gate = DF.runsAll().length;
  // with the switches off a run is recorded again
  fresh(); clear(); DF.toBase(); out.after = DF.runsAll().length;
  G.state = "play";
  const c = { god: out.godBase === 0 && out.godGate === 0 && out.godTitle === 0, run: out.boss === 0 && out.gate === 0, after: out.after === 1 };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("a run is at stake in a dungeon whose boss is alive", `
  fresh(); const out = { cave: DF.runAtStake() };
  if (DF.DEV) { DF.devGod(true); out.god = DF.runAtStake(); DF.devGod(false); }
  clear(); out.dead = DF.runAtStake();
  DF.enterHub(); G.manual = true; out.hub = DF.runAtStake();
  DF.newRun(5, "D"); G.manual = true; out.sewer = DF.runAtStake();
  const c = { cave: out.cave === true, god: out.god !== true, dead: out.dead === false, hub: out.hub === false, sewer: out.sewer === true };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("the newest 50 and the bests are kept", `
  DF.runsDrop(); const out = {};
  // 60 of one key, the 3rd the highest score
  for (let i = 0; i < 60; i++) DF.runsAdd(rec(1000 + i, i === 2 ? 9000 : 100 + i));
  let all = DF.runsAll(); const third = all.find((r) => r.at === 1002);
  out.sixty = { n: all.length, third: !!third && third.score === 9000, order: all.every((r, i) => i === 0 || all[i - 1].at < r.at),
    newest: all.slice(1).every((r) => r.at >= 1010) && all[all.length - 1].at === 1059, stored: JSON.parse(localStorage.getItem(RK)).runs.length };
  // a higher score later: the 3rd is neither newest nor best now
  DF.runsAdd(rec(2000, 9500)); all = DF.runsAll();
  out.beaten = { n: all.length, third: all.some((r) => r.at === 1002), top: all.some((r) => r.at === 2000), oldest: all[0].at };
  // the bests of one gate and class, solo and co-op, outlive 50 newer runs of another class
  DF.runsDrop();
  DF.runsAdd(rec(10, 700)); DF.runsAdd(rec(11, 600, { coop: true, mate: { cls: "fighter", score: 5 } })); DF.runsAdd(rec(12, 300)); DF.runsAdd(rec(13, 300, { coop: true }));
  for (let i = 0; i < 50; i++) DF.runsAdd(rec(100 + i, 50, { cls: "ranger" }));
  all = DF.runsAll();
  out.modes = { n: all.length, solo: all.some((r) => r.at === 10), coop: all.some((r) => r.at === 11), others: all.some((r) => r.at === 12 || r.at === 13), first: all[0].at, second: all[1].at };
  // a tie keeps the older; the list handed in is not changed
  const list = [rec(5, 100), rec(3, 100), rec(4, 50)], copy = JSON.stringify(list), kept = DF.runsKeep(list);
  out.pure = { same: JSON.stringify(list) === copy, ats: kept.map((r) => r.at) };
  const tie = [];
  for (let i = 0; i < 52; i++) tie.push(rec(i, i < 2 ? 800 : 10));
  out.tie = DF.runsKeep(tie).map((r) => r.at).slice(0, 2);
  // what runsAll hands out cannot change the store
  const got = DF.runsAll(); got.reverse(); got.length = 1; out.copy = DF.runsAll().length === 52 && DF.runsAll()[0].at === 10;
  out.keys = [DF.runBestKey(rec(1, 1)), DF.runBestKey(rec(1, 1, { coop: true, gate: "D", cls: "ranger" }))];
  const c = { sixty: out.sixty.n === 51 && out.sixty.third && out.sixty.order && out.sixty.newest && out.sixty.stored === 51,
    beaten: out.beaten.n === 50 && !out.beaten.third && out.beaten.top && out.beaten.oldest === 1011,
    modes: out.modes.n === 52 && out.modes.solo && out.modes.coop && !out.modes.others && out.modes.first === 10 && out.modes.second === 11,
    pure: out.pure.same && JSON.stringify(out.pure.ats) === "[3,4,5]", tie: JSON.stringify(out.tie) === "[0,2]",
    copy: out.copy, keys: out.keys[0] === "E|assassin|1" && out.keys[1] === "D|ranger|2" };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("a store that will not parse is an empty store", `
  const good = rec(1, 10), out = {};
  const load = (raw) => { DF.runsDrop(); localStorage.setItem(RK, raw); return DF.runsAll().length; };
  out.text = load("not json");
  out.array = load("[]");
  out.v2 = load(JSON.stringify({ v: 2, runs: [good] }));
  out.runs = load(JSON.stringify({ v: 1, runs: { 0: good } }));
  out.mixed = load(JSON.stringify({ v: 1, runs: [null, "a run", 7, [], { at: "1", score: 1, gate: "E", cls: "x" }, { at: 2, score: 1, gate: "E" }, good] }));
  // a class no one knows is still a record, for the ledger to show as it can
  out.odd = load(JSON.stringify({ v: 1, runs: [rec(3, 1, { cls: "<b>nobody</b>", kills: { gone: 2 } })] }));
  // a bad store is written over by the next add
  load("not json"); DF.runsAdd(good); const s = JSON.parse(localStorage.getItem(RK));
  out.rewrite = s.v === 1 && s.runs.length === 1 && s.runs[0].at === 1;
  DF.runsDrop();
  const c = { text: out.text === 0, array: out.array === 0, v2: out.v2 === 0, runs: out.runs === 0, mixed: out.mixed === 1, odd: out.odd === 1, rewrite: out.rewrite };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("a write that fails keeps the record for the session", `
  fresh(); DF.runsDrop(); const set = Storage.prototype.setItem, out = {};
  Storage.prototype.setItem = () => { throw new Error("full"); };
  try {
    try { DF.runsAdd(rec(7, 70)); out.threw = false; } catch (e) { out.threw = e.message; }
    clear();
    try { DF.toBase(); out.threwOut = false; } catch (e) { out.threwOut = e.message; }
  } finally { Storage.prototype.setItem = set; }
  const all = DF.runsAll();
  out.n = all.length; out.at = all[0] && all[0].at; out.stored = localStorage.getItem(RK);
  G.state = "play"; DF.runsDrop();
  const c = { threw: out.threw === false && out.threwOut === false, kept: out.n === 2 && out.at === 7, stored: out.stored === null };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("two runs in one millisecond are both kept", `
  fresh(); DF.runsDrop(); const now = Date.now, out = {};
  Date.now = () => 123456;
  try { fresh(); clear(); DF.toBase(); fresh(); clear(); DF.toBase(); } finally { Date.now = now; }
  G.state = "play";
  const all = DF.runsAll(); out.ats = all.map((r) => r.at);
  DF.runsAdd(rec(5, 1)); DF.runsAdd(rec(5, 2)); out.n = DF.runsAll().length;
  // read back from the key, both are there
  DF.runsAll(); const raw = localStorage.getItem(RK); DF.runsDrop(); localStorage.setItem(RK, raw); out.loaded = DF.runsAll().length;
  DF.runsDrop();
  const c = { two: JSON.stringify(out.ats) === "[123456,123456]", added: out.n === 4, loaded: out.loaded === 4 };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("the settings are untouched", `
  // the settings saved, and a cleared run under way (its kill saves the cleared gate) before they are read
  DF.setBind("interact", DF.BIND.interact); fresh(); clear();
  const before = localStorage.getItem("dungeon-raze.v2");
  DF.runsDrop(); DF.runsAdd(rec(1, 1)); DF.toBase(); DF.runsAll(); DF.runsDrop();
  const after = localStorage.getItem("dungeon-raze.v2");
  G.state = "play";
  return { pass: typeof before === "string" && before.length > 0 && after === before, before: before && before.length, same: after === before };`),
];
