// What a run counts for its record, solo: attacks landed, damage dealt, kills
// by type, damage taken, parries, perfect dodges, deaths, the boss fight, the
// gate and the mode; then the record a cleared run leaves and the store that
// keeps it (06e_records.js); the ledger that shows them (08f_ledger.js); and
// the question asked before a run is left unrecorded (09_main.js, "Abandon
// the run?"). Each step that touches the store starts with
// DF.runsDrop(), since the page's localStorage lasts across steps.
// Run with: node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t34.mjs node frontend/test.mjs smoke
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
  const rec = (at, score, o = {}) => ({ v: 1, mode: "gate", at, gate: "cave", rank: "E", twist: null, cls: "assassin", coop: false, mate: null, secs: 60, score, tier: 0, long: 0, broke: 0,
    kills: {}, landed: 0, dealt: 0, taken: 0, parry: 0, dodge: 0, deaths: 0, boss: null, ...o });
  const RK = "dungeon-raze.runs.v1";
  ${body} })()`,
});
// An async step for the ledger (08f_ledger.js). open(list) builds the hall, a
// store of the records given and opens the screen as a test does, with
// DF.show("ledger"), resolving once a frame has drawn it. The mouse lock is
// stood in for, as in t8, so a refusal cannot set G.noLock for later steps.
// mk makes a believable record of a gate's cleared run; at(d, h, m) is a
// local time in November 2026.
const lstep = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, LG } = DF; G.manual = true;
  const $ = (id) => document.getElementById(id), scr = $("scr-ledger"), up = () => !!scr && scr.classList.contains("show");
  const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const key = (code) => dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));
  const rows = () => [...document.querySelectorAll("#lgList .lg-row")];
  const seen = (e) => !!e && e.getClientRects().length > 0;
  const txt = (e) => (e ? e.textContent.trim() : null);
  const at = (d, h, m) => new Date(2026, 10, d, h, m).getTime();
  const rec = (at, score, o = {}) => ({ v: 1, mode: "gate", at, gate: "cave", rank: "E", twist: null, cls: "assassin", coop: false, mate: null, secs: 60, score, tier: 0, long: 0, broke: 0,
    kills: {}, landed: 0, dealt: 0, taken: 0, parry: 0, dodge: 0, deaths: 0, boss: null, ...o });
  const mk = (gate, cls, t, score, o = {}) => rec(t, score, { gate, cls, secs: 700, tier: 2, long: 30, broke: 4,
    kills: gate === "sewer" ? { rat: 14, drowned: 9, bloater: 5, eel: 3, siren: 2, grabber: 2, croc: 1 } : { husk: 21, spit: 8, brute: 4, warden: 1 },
    landed: 160, dealt: 5200, taken: 240, parry: 6, dodge: 3, deaths: 1,
    boss: { type: gate === "sewer" ? "croc" : "warden", secs: 150, taken: 60, deaths: 0, tier: 1 }, ...o });
  // ten runs over nine days: both gates, five classes, a co-op one, a best beaten
  const fill = () => [
    mk("cave", "ranger", at(20, 19, 5), 11880, { secs: 1010, tier: 1, long: 18, broke: 9, landed: 140, dealt: 4380, taken: 410, parry: 1, dodge: 2, deaths: 2 }),
    mk("cave", "assassin", at(21, 21, 40), 16420, { secs: 812, long: 26, broke: 7, parry: 4, dodge: 6 }),
    mk("cave", "fighter", at(23, 18, 12), 21350, { coop: true, mate: { cls: "tanker", score: 18240 }, secs: 905, tier: 3, long: 41, broke: 6, kills: { husk: 34, spit: 12, brute: 7, warden: 1 }, landed: 228, dealt: 8120, taken: 355, parry: 7, dodge: 1, deaths: 1,
      boss: { type: "warden", secs: 214, taken: 120, deaths: 1, tier: 2 } }),
    mk("cave", "assassin", at(24, 20, 3), 24880, { secs: 688, tier: 3, long: 52, broke: 3, kills: { husk: 24, spit: 9, brute: 5, warden: 1 }, landed: 151, dealt: 5480, taken: 165, parry: 9, dodge: 8, deaths: 0,
      boss: { type: "warden", secs: 121, taken: 34, deaths: 0, tier: 3 } }),
    mk("cave", "tanker", at(25, 17, 48), 13960, { secs: 940, tier: 1, long: 20, broke: 5, taken: 520, parry: 12, dodge: 0, deaths: 1 }),
    mk("sewer", "assassin", at(26, 22, 15), 29710, { secs: 1104, tier: 3, long: 44, broke: 8, landed: 248, dealt: 9020, taken: 380, parry: 5, dodge: 7, deaths: 2,
      boss: { type: "croc", secs: 263, taken: 140, deaths: 1, tier: 2 } }),
    mk("cave", "mage", at(27, 13, 30), 15120, { secs: 760, long: 24, broke: 6, parry: 0, dodge: 4 }),
    mk("cave", "assassin", at(27, 19, 55), 21300, { secs: 702, long: 38, broke: 5, parry: 6, dodge: 7 }),
    mk("sewer", "fighter", at(28, 10, 12), 26470, { secs: 1180, tier: 2, long: 33, broke: 10, kills: { rat: 22, drowned: 11, bloater: 6, eel: 4, siren: 3, grabber: 3, brood: 1, croc: 1 }, landed: 262, dealt: 9610, taken: 470, parry: 8, dodge: 2, deaths: 2,
      boss: { type: "croc", secs: 301, taken: 165, deaths: 1, tier: 1 } }),
    mk("sewer", "assassin", at(28, 14, 32), 41760, { secs: 642, tier: 4, long: 63, broke: 4, kills: { rat: 30, drowned: 12, bloater: 9, eel: 5, siren: 3, croc: 1 }, landed: 214, dealt: 6890, taken: 312, parry: 9, dodge: 4, deaths: 1,
      boss: { type: "croc", secs: 185, taken: 87.6, deaths: 1, tier: 2 } }),
  ];
  const idx = (t) => DF.runsAll().findIndex((r) => r.at === t);
  // it waits out the ledger's guard (ENTER_GUARD) unless wait is false, so a press after it is taken
  const open = async (list = [], wait = true) => { DF.enterHub(); G.state = "play"; G.manual = true; DF.runsDrop(); for (const r of list) DF.runsAdd(r); DF.show("ledger"); await draw(); if (wait) await sleep(420); return up(); };
  // the stat lines on show, by section heading and label: [value, difference, its class]
  const lines = () => { const o = {}; for (const s of document.querySelectorAll("#lgGrid .lg-sec")) { const h = txt(s.querySelector("h3"));
    for (const l of s.querySelectorAll(".lg-st")) { const d = l.querySelector(".d"); o[h + "/" + txt(l.querySelector(".k"))] = [txt(l.querySelector(".v")), txt(d), d.classList.contains("up") ? "up" : d.classList.contains("dn") ? "dn" : ""]; } }
    return o; };
  const heads = () => [...document.querySelectorAll("#lgGrid .lg-sec h3")].map(txt);
  // the buttons on show under 44 px tall, and what reaches outside the screen: anything past its sides, or a
  // scroller, chip line or foot past its top or bottom
  const short = () => [...scr.querySelectorAll("button")].filter(seen).filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => b.id || b.className);
  const outside = () => [...scr.querySelectorAll("*")].filter(seen).filter((e) => { const r = e.getBoundingClientRect(), box = e.matches("#lgList, .lg-body, .lg-foot, #lgChips");
    return r.width > 0 && (r.left < -0.5 || r.right > innerWidth + 0.5 || (box && (r.top < -0.5 || r.bottom > innerHeight + 0.5))); }).map((e) => e.id || e.className || e.tagName);
  const tall = () => short().length === 0, fits = () => outside().length === 0 && scr.scrollWidth <= scr.clientWidth;
  const cv = $("c"), lock = { n: 0 }, was = cv.requestPointerLock;
  cv.requestPointerLock = () => { lock.n++; return Promise.reject(new Error("test")); };
  try { ${body} } finally { cv.requestPointerLock = was; G.noLock = false; } })()`,
  ...extra,
});
// a fake standard pad, for the ledger's controller steps: pad(b) holds button
// b down (-1 for none), press(b) presses and lets go, each with a poll
const PAD = `const mkPad = (b) => ({ id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", index: 0, connected: true, mapping: "standard", timestamp: performance.now(),
    buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: i === b, value: i === b ? 1 : 0 })), axes: [0, 0, 0, 0] });
  const was2 = Object.getOwnPropertyDescriptor(navigator, "getGamepads"); let pads = [];
  Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => pads });
  const pad = (b) => { pads = [mkPad(b)]; DF.PAD.poll(1 / 60); };
  const press = (b) => { pad(b); pad(-1); };
  const unpad = () => { pads = []; DF.PAD.poll(1 / 60); DF.PAD.setActive(false); if (was2) Object.defineProperty(navigator, "getGamepads", was2); else delete navigator.getGamepads; };`;
// An async step for the leaving question (#scr-abandon, 09_main.js). ON names
// the screen each of the four buttons that ask sits on; cave() is cave E 99
// in play; from(id) opens id's screen (the death screen with the player dead);
// ask(id) opens it, clicks the button and resolves a drawn frame later;
// ready() waits out the guard against a press already on its way. The mouse
// lock is stood in for, as in t8, so a refusal cannot set G.noLock.
const qstep = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G } = DF; G.manual = true;
  const $ = (id) => document.getElementById(id), scr = $("scr-abandon"), up = () => !!scr && scr.classList.contains("show");
  const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ready = () => sleep(420);
  const key = (code) => dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));
  const txt = (e) => (e ? e.textContent.trim() : null);
  const ON = { btnBase: "pause", btnExit: "pause", btnDeadBase: "dead", btnDeadExit: "dead" }, ASKERS = Object.keys(ON);
  const cave = () => { DF.enterCave("cave", 99); G.manual = true; DF.show("play"); return G.player; };
  const from = (id) => { if (ON[id] === "dead") { const p = G.player; p.state = "dead"; p.hp = 0; p.t = 2; } DF.show(ON[id]); };
  const ask = async (id) => { from(id); $(id).click(); await draw(); return up(); };
  const cv = $("c"), lock = { n: 0 }, was = cv.requestPointerLock;
  cv.requestPointerLock = () => { lock.n++; return Promise.reject(new Error("test")); };
  try { ${body} } finally { cv.requestPointerLock = was; G.noLock = false; } })()`,
  ...extra,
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
  let p = fresh(); p.state = "guard"; p.guardT = 1; p.posture = 0; let hp0 = p.hp;
  out.block = { res: front(20), lost: hp0 - p.hp, taken: G.run.taken };
  p.state = "free"; hp0 = p.hp; const t1 = G.run.taken;
  out.open = { res: front(5), lost: hp0 - p.hp, taken: G.run.taken - t1 };
  // a hold's tick is damage taken too
  p.state = "free"; hp0 = p.hp; const t2 = G.run.taken;
  out.tick = { res: DF.hurtPlayer(2, null, { dmg: 2, dot: true, px: p.x + 1, pz: p.z }), lost: hp0 - p.hp, taken: G.run.taken - t2 };
  p.state = "guard"; p.guardT = 0; p.posture = 0; const t3 = G.run.taken;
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
  step("a blow past the player's health counts only the health they had", `
  const out = {};
  // in the boss's chamber, so the fight counts it too; the Warden kept out of the way
  let p = fresh(); const bc = G.world.boss; G.enemies = []; p.x = bc.x; p.z = bc.z;
  DF.sim(1 / 60, () => { p.iframe = 1; }); p.iframe = 0; p.state = "free";
  // a hit that takes health and leaves the player standing still breaks the combo
  G.run.hits = 3; p.hp = 50; DF.hurtPlayer(5, null, { dmg: 5, px: p.x + 1, pz: p.z });
  out.open = { broke: G.run.broke, hits: G.run.hits, taken: G.run.taken };
  // a killing blow of 60 at 5 health
  p.state = "free"; p.hp = 5; G.run.hits = 3; const t0 = G.run.taken, b = G.run.boss, b0 = b && b.taken;
  DF.hurtPlayer(60, null, { dmg: 60, px: p.x + 1, pz: p.z });
  out.over = { taken: G.run.taken - t0, boss: b && b.taken - b0, dead: p.state === "dead", hits: G.run.hits };
  // a block's chip that kills: only what was left
  p = fresh(); p.state = "guard"; p.guardT = 1; p.posture = 0; p.hp = 0.5;
  const t1 = G.run.taken; DF.hurtPlayer(200, null, { dmg: 200, px: p.x + Math.sin(p.yaw), pz: p.z + Math.cos(p.yaw) });
  out.chip = { taken: G.run.taken - t1, dead: p.state === "dead" };
  G.state = "play";
  const c = { open: out.open.broke === 1 && out.open.hits === 0 && near(out.open.taken, 5),
    over: near(out.over.taken, 5) && near(out.over.boss, 5) && out.over.dead && out.over.hits === 0,
    chip: near(out.chip.taken, 0.5) && out.chip.dead };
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
  DF.newRun(5, "sewer"); G.manual = true; const sewer = { gate: G.run.gate, coop: G.run.coop };
  const c = { cave: cave.gate === "cave" && cave.coop === false, hub: hub.gate === null && hub.coop === false, sewer: sewer.gate === "sewer" && sewer.coop === false };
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
  const keys = ["v", "mode", "at", "gate", "rank", "twist", "cls", "coop", "mate", "secs", "score", "tier", "long", "broke", "kills", "landed", "dealt", "taken", "parry", "dodge", "deaths", "boss"];
  const c = { keys: JSON.stringify(Object.keys(r).sort()) === JSON.stringify(keys.slice().sort()),
    head: r.v === 1 && r.mode === "gate" && r.gate === "cave" && r.rank === "E" && r.twist === null && r.cls === "assassin" && r.coop === false && r.mate === null && Math.abs(r.at - Date.now()) < 5000,
    // the run's time floored, as the win screen writes it; the boss's rounded
    secs: r.secs === 61, score: r.score === run.score && r.score > 0, tier: r.tier === run.best, long: r.long === run.long && r.long > 0,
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
  const ways = { gate: () => outGate(), base: () => DF.toBase(), title: () => DF.toTitle(), cave: () => DF.enterCave("cave", 5) };
  for (const k in ways) {
    // fresh() first: it leaves the run before, which may be cleared
    fresh(); DF.runsDrop(); const cleared = clear(), score = G.run.score;
    ways[k]();
    const all = DF.runsAll(), r = all[0] || {};
    out[k] = { cleared, n: all.length, ok: r.gate === "cave" && r.cls === "assassin" && r.coop === false && r.v === 1 && r.mode === "gate" && r.score === score && score > 0 };
  }
  G.state = "play";
  const c = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, o.cleared && o.n === 1 && o.ok]));
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("a run left with the boss alive writes nothing", `
  // the exit gate is there only over a dead boss; the death screen's two ways are Return to base and Exit
  fresh(); DF.runsDrop(); const out = {};
  const ways = { base: () => DF.toBase(), title: () => DF.toTitle(), cave: () => DF.enterCave("cave", 5),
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
  // a run in which god mode was ever on saves nothing: on for the kill and off before leaving, or on and off with a step between
  fresh(); DF.devGod(true); clear(); DF.devGod(false); DF.toBase(); out.godOff = DF.runsAll().length; DF.runsDrop();
  fresh(); DF.devGod(true); DF.sim(1 / 60, () => { G.player.iframe = 1; }); DF.devGod(false); clear(); DF.toBase(); out.godOnce = DF.runsAll().length; DF.runsDrop();
  // a run the dev menu started, left for a world it did not
  DF.devBoss("cave", 5); G.manual = true; clear(); DF.toBase(); out.boss = DF.runsAll().length;
  DF.devGate("cave"); G.manual = true; clear(); DF.enterCave("cave", 5); out.gate = DF.runsAll().length;
  // with the switches off a run is recorded again
  fresh(); clear(); DF.toBase(); out.after = DF.runsAll().length;
  G.state = "play";
  const c = { god: out.godBase === 0 && out.godGate === 0 && out.godTitle === 0, godOff: out.godOff === 0 && out.godOnce === 0, run: out.boss === 0 && out.gate === 0, after: out.after === 1 };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("a run is at stake in a dungeon whose boss is alive", `
  fresh(); const out = { cave: DF.runAtStake() };
  if (DF.DEV) { DF.devGod(true); out.god = DF.runAtStake(); DF.devGod(false); }
  clear(); out.dead = DF.runAtStake();
  DF.enterHub(); G.manual = true; out.hub = DF.runAtStake();
  DF.newRun(5, "sewer"); G.manual = true; out.sewer = DF.runAtStake();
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
  out.keys = [DF.runBestKey(rec(1, 1)), DF.runBestKey(rec(1, 1, { coop: true, gate: "sewer", cls: "ranger" }))];
  // the best of each key, worked out once for the store and the ledger: the highest score, the older of a tie, in any order given
  const bl = [rec(5, 100), rec(3, 100), rec(4, 50), rec(6, 70, { cls: "ranger" }), rec(7, 80, { coop: true })], bcopy = JSON.stringify(bl);
  out.best = { ats: DF.runsBest(bl).map((r) => r.at).sort((a, b) => a - b), same: JSON.stringify(bl) === bcopy, own: DF.runsBest(bl).every((r) => bl.includes(r)) };
  const c = { sixty: out.sixty.n === 51 && out.sixty.third && out.sixty.order && out.sixty.newest && out.sixty.stored === 51,
    beaten: out.beaten.n === 50 && !out.beaten.third && out.beaten.top && out.beaten.oldest === 1011,
    modes: out.modes.n === 52 && out.modes.solo && out.modes.coop && !out.modes.others && out.modes.first === 10 && out.modes.second === 11,
    pure: out.pure.same && JSON.stringify(out.pure.ats) === "[3,4,5]", tie: JSON.stringify(out.tie) === "[0,2]",
    copy: out.copy, keys: out.keys[0] === "cave|assassin|1" && out.keys[1] === "sewer|ranger|2",
    best: JSON.stringify(out.best.ats) === "[3,6,7]" && out.best.same && out.best.own };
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
  step("a store of a later version is left alone", `
  const out = {}, later = JSON.stringify({ v: 2, runs: [{ v: 2, at: 1, score: 5, gate: "E", cls: "assassin", extra: true }], more: "a later build's" });
  DF.runsDrop(); localStorage.setItem(RK, later);
  out.before = DF.runsAll().length;
  DF.runsAdd(rec(9, 90)); DF.runsAdd(rec(10, 100));
  // byte for byte as it was; the records live for the session
  out.same = localStorage.getItem(RK) === later; out.session = DF.runsAll().map((r) => r.at);
  // a cleared run left over it is not written either
  fresh(); clear(); DF.toBase(); G.state = "play"; out.after = localStorage.getItem(RK) === later; out.n = DF.runsAll().length;
  // with no usable v (missing, or not a number) it is the wrong shape, and written over as before
  const over = (raw) => { DF.runsDrop(); localStorage.setItem(RK, raw); DF.runsAdd(rec(3, 30)); const s = JSON.parse(localStorage.getItem(RK)); return s.v === 1 && s.runs.length === 1 && s.runs[0].at === 3; };
  out.none = over(JSON.stringify({ runs: [rec(1, 1)] })); out.str = over(JSON.stringify({ v: "2", runs: [] })); out.arr = over("[1,2]");
  DF.runsDrop();
  const c = { before: out.before === 0, same: out.same, session: JSON.stringify(out.session) === "[9,10]", after: out.after && out.n === 3, none: out.none, str: out.str, arr: out.arr };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("old E and D records read as the cave and the sewer", `
  DF.runsDrop(); localStorage.setItem(RK, JSON.stringify({ v: 1, runs: [
    { v: 1, mode: "gate", at: 1, gate: "E", cls: "fighter", score: 10, secs: 60 },
    { v: 1, mode: "gate", at: 2, gate: "D", cls: "fighter", score: 20, secs: 60 },
    { v: 1, mode: "gate", at: 3, gate: "Q", cls: "fighter", score: 30, secs: 60 }] }));
  const a = DF.runsAll();
  const c = { n: a.length === 3, cave: a[0].gate === "cave" && a[0].rank === "E" && a[0].twist === null, sewer: a[1].gate === "sewer" && a[1].rank === "E" && a[1].twist === null,
    // a gate the game does not know keeps its id and gets no rank
    odd: a[2].gate === "Q" && a[2].rank === undefined && a[2].twist === null,
    // a record that has a rank keeps it, and a twist
    keeps: JSON.stringify(DF.runMigrate({ gate: "cave", rank: "S", twist: "x" })) === JSON.stringify({ gate: "cave", rank: "S", twist: "x" }),
    name: DF.gateName("sewer") === "The Sewer" && DF.gateName("Q") === "Q" && DF.gateName("__proto__") === "__proto__" };
  DF.runsDrop();
  return { pass: Object.values(c).every(Boolean), c, a };`),
  step("adding to a carried-over store makes no duplicates", `
  DF.runsDrop(); localStorage.setItem(RK, JSON.stringify({ v: 1, runs: [
    { v: 1, mode: "gate", at: 1, gate: "E", cls: "fighter", score: 10, secs: 60 },
    { v: 1, mode: "gate", at: 2, gate: "D", cls: "fighter", score: 20, secs: 60 }] }));
  const before = DF.runsBest(DF.runsAll()).map((r) => DF.runBestKey(r)).sort().join();
  DF.runsAdd({ v: 1, mode: "gate", at: 3, gate: "cave", rank: "E", twist: null, cls: "ranger", score: 5, secs: 60 });
  const a = DF.runsAll(), after = DF.runsBest(a.filter((r) => r.cls === "fighter")).map((r) => DF.runBestKey(r)).sort().join();
  // a second add, and the store as the next page load reads it
  DF.runsAdd({ v: 1, mode: "gate", at: 4, gate: "sewer", rank: "E", twist: null, cls: "ranger", score: 6, secs: 60 });
  const b = DF.runsAll(); const disk = JSON.parse(localStorage.getItem(RK)).runs;
  const c = { n: a.length === 3, same: before === after && after === "cave|fighter|1,sewer|fighter|1", n2: b.length === 4, disk: disk.length === 4 };
  DF.runsDrop();
  return { pass: Object.values(c).every(Boolean), c, before, after };`),
  step("two pages of the game on one store keep each other's records", `
  DF.runsDrop(); const out = {};
  // another page of the same browser: it reads the key and writes its own record on it
  const other = (r) => { const d = JSON.parse(localStorage.getItem(RK)); d.runs.push(r); localStorage.setItem(RK, JSON.stringify(d)); };
  const ats = () => JSON.parse(localStorage.getItem(RK)).runs.map((r) => r.at);
  DF.runsAdd(rec(1000, 10)); other(rec(2000, 20));
  // the cache is not read again on every call
  out.cached = DF.runsAll().map((r) => r.at);
  DF.runsAdd(rec(3000, 30));
  out.key = ats(); out.all = DF.runsAll().map((r) => r.at);
  // again, and nothing is doubled: the same record on the key and in the cache is one, two alike from two runs are two
  other(rec(4000, 40)); DF.runsAdd(rec(5000, 50)); DF.runsAdd(rec(5000, 50));
  out.key2 = ats(); out.all2 = DF.runsAll().map((r) => r.at);
  // a page that loads the key now has them all
  const raw = localStorage.getItem(RK); DF.runsDrop(); localStorage.setItem(RK, raw); out.loaded = DF.runsAll().map((r) => r.at);
  DF.runsDrop();
  const c = { cached: JSON.stringify(out.cached) === "[1000]", key: JSON.stringify(out.key) === "[1000,2000,3000]", all: JSON.stringify(out.all) === "[1000,2000,3000]",
    key2: JSON.stringify(out.key2) === "[1000,2000,3000,4000,5000,5000]", all2: JSON.stringify(out.all2) === JSON.stringify(out.key2),
    loaded: JSON.stringify(out.loaded) === JSON.stringify(out.key2) };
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
  // ---- the ledger (08f_ledger.js) ----
  lstep("a cleared sewer run is recorded, and the ledger shows it", `
  // the sewer end to end: a couple of seconds in the crocodile's cavern, the kill, out by the gate
  DF.setClass("fighter"); DF.newRun(5, "sewer"); G.state = "play"; G.manual = true; DF.runsDrop();
  const p = G.player, bc = G.world.boss, croc = G.enemies.find((e) => e.def.boss), out = { type: croc && croc.type, gate: G.run.gate, stake: DF.runAtStake() };
  p.x = bc.x + bc.r * 0.5; p.z = bc.z;
  DF.sim(2, () => { p.iframe = 1; p.hp = p.maxHp; });
  out.inBoss = G.inBoss; out.secs = G.run.boss && G.run.boss.secs;
  DF.kill(croc); out.dead = G.bossDead;
  DF.sim(3, () => { p.iframe = 1; if (G.gate) { p.x = G.gate.x; p.z = G.gate.z; } if (G.state === "win") return false; });
  out.win = G.state === "win";
  const all = DF.runsAll(), r = all[0] || {};
  out.n = all.length; out.rec = { gate: r.gate, cls: r.cls, boss: r.boss && r.boss.type, kill: r.kills && r.kills[croc.type], secs: r.boss && r.boss.secs };
  DF.enterHub(); G.state = "play"; G.manual = true; DF.show("ledger"); await draw(); await sleep(420);
  out.heads = [...document.querySelectorAll("#lgGrid .lg-sec h3")].map(txt); out.lgGate = txt($("lgGate"));
  out.chips = [...document.querySelectorAll("#lgChips .lg-chip")].map(txt); out.row = txt(rows()[0] && rows()[0].querySelector(".lg-g"));
  DF.ledgerClose(); DF.runsDrop();
  const c = { sewer: out.gate === "sewer" && out.stake === true && out.inBoss === true && Math.abs(out.secs - 2) <= 0.1 && out.dead && out.win,
    rec: out.n === 1 && out.rec.gate === "sewer" && out.rec.cls === "fighter" && out.rec.boss === out.type && out.type === "croc" && out.rec.kill === 1 && out.rec.secs === 2,
    ledger: out.heads.includes("Boss · Old Sluicejaw") && out.lgGate === "The Sewer · E-rank" && JSON.stringify(out.chips) === JSON.stringify(["ALL GATES", "The Sewer"]) && out.row === "E" };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  lstep("the ledger lists the runs, newest first", `
  const A = at(20, 9, 5), B = at(28, 14, 32);
  const shown = await open([rec(A, 1200, { cls: "fighter" }), rec(A + 1000, 34567, { gate: "sewer" }), rec(B, 1234567, { cls: "ranger", coop: true, mate: { cls: "mage", score: 900 } }), rec(A + 2000, 800, { cls: "fighter" })]);
  const all = DF.runsAll(), rs = rows(), r0 = rs[0], tags = (r) => [...r.querySelectorAll(".lg-tag")].map(txt);
  const c = { shown, state: G.state === "ledger",
    order: JSON.stringify(rs.map((r) => all[+r.dataset.i].at)) === JSON.stringify([B, A + 2000, A + 1000, A]),
    buttons: rs.every((r) => r.tagName === "BUTTON"),
    first: txt(r0.querySelector(".lg-g")) === "E" && txt(r0.querySelector(".lg-c")) === "Ranger" && txt(r0.querySelector(".lg-d")) === "28 Nov, 14:32" && txt(r0.querySelector(".s")) === "1,234,567",
    // co-op on the co-op run; Best on each key's best: E ranger for two, D assassin, and the higher of the two E fighters
    tags: JSON.stringify(rs.map(tags)) === JSON.stringify([["co-op", "Best"], [], ["Best"], ["Best"]]),
    rest: txt(rs[1].querySelector(".lg-c")) === "Fighter" && txt(rs[2].querySelector(".lg-g")) === "E" && txt(rs[2].querySelector(".s")) === "34,567" && txt(rs[3].querySelector(".lg-d")) === "20 Nov, 09:05",
    sel: LG.sel === all[+r0.dataset.i] && r0.classList.contains("sel") && rs.filter((r) => r.classList.contains("sel")).length === 1 && LG.pin === null && LG.filter === "ALL",
    // no title and no subheading
    bare: !scr.querySelector("h1") && !scr.querySelector(".sub"),
    hud: !$("hud").classList.contains("show"), only: document.querySelectorAll(".scr.show").length === 1 };
  return { pass: Object.values(c).every(Boolean), c, rows: rs.map((r) => r.textContent) };`),
  lstep("the chips filter by gate", `
  await open(fill());
  const chips = () => [...document.querySelectorAll("#lgChips .lg-chip")], all = DF.runsAll();
  const c = { chips: JSON.stringify(chips().map(txt)) === JSON.stringify(["ALL GATES", "The Cave", "The Sewer"]) && chips()[0].classList.contains("on"), all: rows().length === 10 };
  chips()[2].click();
  c.d = LG.filter === "sewer" && rows().length === 3 && rows().every((r) => all[+r.dataset.i].gate === "sewer" && txt(r.querySelector(".lg-g")) === "E") &&
    chips()[2].classList.contains("on") && !chips()[0].classList.contains("on") && LG.sel.gate === "sewer";
  // the run on show follows the filter: the newest of the gate
  DF.ledgerFilter("cave");
  c.e = rows().length === 7 && rows().every((r) => all[+r.dataset.i].gate === "cave") && LG.sel.gate === "cave" && LG.sel.at === at(27, 19, 55) && rows()[0].classList.contains("sel");
  chips()[0].click(); c.back = LG.filter === "ALL" && rows().length === 10;
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("a run's breakdown", `
  await open(fill());
  const all = DF.runsAll(), top = all[all.length - 1];
  const c = { sel: LG.sel === top && top.at === at(28, 14, 32),
    head: txt($("lgGate")) === "The Sewer · E-rank" && txt($("lgCls")) === "Assassin" && txt($("lgMeta")) === "28 Nov 2026 · Time 10:42 · solo" && txt($("lgScore")) === "41,760" && txt($("lgMate")) === "" };
  const boss = "Boss · Old Sluicejaw", L = lines();
  c.heads = JSON.stringify(heads()) === JSON.stringify(["Combo", "Fighting", "Kills by enemy", boss]);
  c.cols = JSON.stringify([...$("lgGrid").children].map((col) => [...col.querySelectorAll("h3")].map(txt))) === JSON.stringify([["Combo", "Fighting"], ["Kills by enemy", boss]]);
  const want = { "Combo/Highest multiplier": "×16", "Combo/Longest combo": "63", "Combo/Times the combo broke": "4",
    "Fighting/Kills": "60", "Fighting/Attacks landed": "214", "Fighting/Attacks per kill": "3.6", "Fighting/Damage dealt": "6,890", "Fighting/Damage taken": "312",
    "Fighting/Parries": "9", "Fighting/Perfect dodges": "4", "Fighting/Deaths": "1",
    [boss + "/Time to kill"]: "3:05", [boss + "/Damage taken"]: "88", [boss + "/Deaths to it"]: "1", [boss + "/Best multiplier held"]: "×4" };
  c.lines = JSON.stringify(Object.keys(L)) === JSON.stringify(Object.keys(want)) && Object.entries(want).every(([k, v]) => L[k][0] === v && L[k][1] === "" && L[k][2] === "");
  // a bar per enemy type, by its name, the most killed first and full
  const bars = [...document.querySelectorAll("#lgGrid .lg-bar")].map((b) => [txt(b.querySelector(".k")), txt(b.querySelector(".v")), Math.round(parseFloat(b.querySelector(".t i").style.width))]);
  c.bars = JSON.stringify(bars) === JSON.stringify([["Rat", "30", 100], ["Drowned", "12", 40], ["Bloater", "9", 30], ["Eel", "5", 17], ["Siren", "3", 10], ["Old Sluicejaw", "1", 3]]);
  // a co-op run: the partner's class and score under the score
  DF.ledgerPick(idx(at(23, 18, 12)));
  c.coop = LG.sel.at === at(23, 18, 12) && txt($("lgGate")) === "The Cave · E-rank" && txt($("lgCls")) === "Fighter" && txt($("lgMeta")) === "23 Nov 2026 · Time 15:05 · co-op" &&
    txt($("lgScore")) === "21,350" && txt($("lgMate")) === "Ally · Tanker · 18,240" && heads()[3] === "Boss · The Ossuary Warden";
  // with no kills, a dash for attacks per kill
  DF.runsAdd(rec(at(28, 23, 0), 500, { kills: {}, landed: 12 })); DF.ledgerPick(idx(at(28, 23, 0)));
  const L2 = lines(); c.none = L2["Fighting/Kills"][0] === "0" && L2["Fighting/Attacks per kill"][0] === "–" && !heads().includes("Kills by enemy");
  return { pass: Object.values(c).every(Boolean), c, L, bars };`),
  lstep("pinning compares", `
  const A = rec(at(25, 12, 0), 9000, { tier: 2, long: 30, broke: 5, kills: { husk: 10, warden: 1 }, landed: 50, dealt: 1000, taken: 300, parry: 3, dodge: 2, deaths: 1,
    boss: { type: "warden", secs: 200, taken: 50, deaths: 1, tier: 1 } });
  const B = rec(at(26, 12, 0), 8000, { tier: 3, long: 20, broke: 5, kills: { husk: 14, warden: 1 }, landed: 60, dealt: 900, taken: 250, parry: 1, dodge: 2, deaths: 2,
    boss: { type: "warden", secs: 150, taken: 70, deaths: 1, tier: 2 } });
  const snap = JSON.stringify([A, B]);
  await open([A, B]);
  const iA = idx(A.at), iB = idx(B.at), row = (i) => rows().find((r) => +r.dataset.i === i), pin = () => $("btnLedgerPin"), tags = (r) => [...r.querySelectorAll(".lg-tag")].map(txt);
  const c = { start: LG.sel.at === B.at && txt(pin()) === "COMPARE WITH THIS RUN" && !rows().some((r) => r.classList.contains("pin")) && txt($("lgCmp")) === "Not comparing." };
  DF.ledgerPick(iA); DF.ledgerPin();
  c.pinned = LG.pin === DF.runsAll()[iA] && row(iA).classList.contains("pin") && tags(row(iA)).includes("Pinned") && !row(iB).classList.contains("pin") && !tags(row(iB)).includes("Pinned") && txt(pin()) === "UNPIN";
  // the pinned run itself shows no differences
  c.self = Object.values(lines()).every((l) => l[1] === "" && l[2] === "");
  row(iB).click();
  const boss = "Boss · The Ossuary Warden", L = lines();
  const want = { "Combo/Highest multiplier": ["×8", "▲ vs ×4", "up"], "Combo/Longest combo": ["20", "▼ 10", "dn"], "Combo/Times the combo broke": ["5", "=", ""],
    "Fighting/Kills": ["15", "▲ 4", "up"], "Fighting/Attacks landed": ["60", "▲ 10", ""], "Fighting/Attacks per kill": ["4.0", "▼ 0.5", "up"], "Fighting/Damage dealt": ["900", "▼ 100", ""],
    "Fighting/Damage taken": ["250", "▼ 50", "up"], "Fighting/Parries": ["1", "▼ 2", "dn"], "Fighting/Perfect dodges": ["2", "=", ""], "Fighting/Deaths": ["2", "▲ 1", "dn"],
    [boss + "/Time to kill"]: ["2:30", "▼ 0:50", "up"], [boss + "/Damage taken"]: ["70", "▲ 20", "dn"], [boss + "/Deaths to it"]: ["1", "=", ""], [boss + "/Best multiplier held"]: ["×4", "▲ vs ×2", "up"] };
  c.diff = JSON.stringify(L) === JSON.stringify(want);
  c.cmp = LG.sel.at === B.at && LG.pin.at === A.at && txt($("lgCmp")).startsWith("Compared with 25 Nov") && txt(pin()) === "COMPARE WITH THIS RUN" && row(iA).classList.contains("pin");
  // the pinned run's button unpins it
  row(iA).click(); pin().click(); c.unpin = LG.pin === null && txt(pin()) === "COMPARE WITH THIS RUN" && !rows().some((r) => r.classList.contains("pin"));
  // the pin is not kept: the screen opened again has none
  DF.ledgerPin(); row(iB).click(); DF.ledgerClose(); const closed = G.state === "play" && !up();
  DF.show("ledger"); await draw();
  c.again = closed && up() && LG.pin === null && LG.sel.at === B.at && LG.filter === "ALL" && !rows().some((r) => r.classList.contains("pin")) &&
    Object.values(lines()).every((l) => l[1] === "") && txt($("lgCmp")) === "Not comparing.";
  // nothing was written on the records, nor in the store
  c.clean = JSON.stringify(DF.runsAll()) === snap && JSON.stringify(JSON.parse(localStorage.getItem("dungeon-raze.runs.v1")).runs) === snap;
  // a multiplier's difference names the pinned run's multiplier: lower (A against B), then equal (a third run with B's)
  const mx = () => { const l = lines(); return [l["Combo/Highest multiplier"], l[boss + "/Best multiplier held"]].map((x) => x.slice(1)); };
  DF.ledgerPick(idx(B.at)); DF.ledgerPin(); DF.ledgerPick(idx(A.at)); const lower = mx();
  c.lower = JSON.stringify(lower) === JSON.stringify([["▼ vs ×8", "dn"], ["▼ vs ×4", "dn"]]);
  const C = rec(at(27, 12, 0), 7000, { tier: 3, boss: { type: "warden", secs: 99, taken: 1, deaths: 0, tier: 2 } });
  DF.runsAdd(C); DF.ledgerPick(idx(C.at)); const equal = mx();
  c.equal = LG.pin.at === B.at && JSON.stringify(equal) === JSON.stringify([["=", ""], ["=", ""]]);
  return { pass: Object.values(c).every(Boolean), c, L, lower, equal };`),
  lstep("an empty ledger says so", `
  const shown = await open([]);
  const c = { shown, line: txt($("lgList")) === "No runs recorded yet.", rows: rows().length === 0, sel: LG.sel === null,
    body: !seen(scr.querySelector(".lg-body")), back: seen($("btnLedgerBack")), chips: !seen($("lgChips")), runs: !seen($("btnLedgerList")) };
  // the line with Back beneath it, centred on the screen
  const rg = document.createRange(); rg.selectNodeContents(scr.querySelector(".lg-none"));
  const t = rg.getBoundingClientRect(), b = $("btnLedgerBack").getBoundingClientRect(), mid = (r) => (r.left + r.right) / 2;
  const box = { line: [t.left, t.top, t.right, t.bottom].map(Math.round), back: [b.left, b.top, b.right, b.bottom].map(Math.round), w: innerWidth, h: innerHeight };
  c.centred = Math.abs(mid(t) - innerWidth / 2) < 2 && Math.abs(mid(b) - innerWidth / 2) < 2 && b.top >= t.bottom && b.top - t.bottom < 48 &&
    Math.abs((t.top + b.bottom) / 2 - innerHeight / 2) < 4;
  DF.ledgerPin(); DF.ledgerPick(0); DF.ledgerFilter("cave");
  c.calm = LG.pin === null && LG.sel === null && rows().length === 0 && txt($("lgList")) === "No runs recorded yet.";
  return { pass: Object.values(c).every(Boolean), c, box };`, { wait: 600, shot: "t34-ledger-empty" }),
  lstep("a damaged record shows what it can", `
  const odd = rec(at(1, 1, 0), 10, { cls: "nobody", kills: { ghost: 3, husk: 2 }, boss: null });
  const bare = rec(at(2, 1, 0), 20, { coop: true, mate: "someone" });
  for (const k of ["kills", "landed", "boss", "secs", "tier"]) delete bare[k];
  const weird = rec(at(3, 1, 0), 30, { gate: "Q", rank: null, cls: "constructor", coop: true, mate: { cls: 7 }, kills: [4, 5], long: "many", boss: { type: "ghost", secs: "long", taken: null } });
  const full = rec(at(4, 1, 0), 40, { kills: { husk: 3 }, landed: 9, boss: { type: "warden", secs: 90, taken: 10, deaths: 0, tier: 1 } });
  const out = {}, bars = () => [...document.querySelectorAll("#lgGrid .lg-bar .k")].map(txt);
  try {
    out.shown = await open([odd, bare, weird, full]);
    DF.ledgerPick(idx(odd.at)); out.odd = { cls: txt($("lgCls")), heads: heads(), bars: bars(), row: txt(rows().find((r) => +r.dataset.i === idx(odd.at)).querySelector(".lg-c")) };
    DF.ledgerPick(idx(bare.at)); out.bare = { heads: heads(), lines: Object.keys(lines()), meta: txt($("lgMeta")), mate: txt($("lgMate")) };
    DF.ledgerPick(idx(weird.at));
    out.weird = { cls: txt($("lgCls")), gate: txt($("lgGate")), heads: heads(), lines: Object.keys(lines()), mate: txt($("lgMate")), chips: [...document.querySelectorAll("#lgChips .lg-chip")].map(txt) };
    // compared with a run that lacks a number, that line shows no difference
    DF.ledgerPick(idx(odd.at)); DF.ledgerPin(); DF.ledgerPick(idx(full.at)); out.vsOdd = lines();
    DF.ledgerPick(idx(bare.at)); DF.ledgerPin(); DF.ledgerPick(idx(full.at)); out.vsBare = lines();
    out.threw = false;
  } catch (e) { out.threw = e.message; }
  if (out.threw !== false) return { pass: false, out };
  const W = "Boss · The Ossuary Warden";
  const c = { shown: out.shown,
    odd: out.odd.cls === "nobody" && out.odd.row === "nobody" && JSON.stringify(out.odd.bars) === JSON.stringify(["ghost", "Husk"]) && !out.odd.heads.some((h) => h.startsWith("Boss")),
    bare: !out.bare.heads.includes("Kills by enemy") && !out.bare.heads.some((h) => h.startsWith("Boss")) &&
      !out.bare.lines.some((l) => /Kills$|Attacks landed|Attacks per kill|Highest multiplier/.test(l)) && out.bare.lines.includes("Fighting/Damage dealt") &&
      out.bare.meta === "2 Nov 2026 · co-op" && out.bare.mate === "",
    weird: out.weird.cls === "constructor" && out.weird.gate === "Q" && !out.weird.heads.includes("Kills by enemy") && !out.weird.heads.some((h) => h.startsWith("Boss")) &&
      !out.weird.lines.includes("Combo/Longest combo") && !out.weird.lines.includes("Fighting/Kills") && out.weird.chips.join("|") === "ALL GATES|The Cave|Q" && out.weird.mate === "",
    vsOdd: out.vsOdd[W + "/Time to kill"][1] === "" && out.vsOdd[W + "/Best multiplier held"][1] === "" && out.vsOdd["Fighting/Kills"][1] === "▼ 2",
    vsBare: out.vsBare["Fighting/Kills"][1] === "" && out.vsBare["Fighting/Attacks per kill"][1] === "" && out.vsBare["Fighting/Attacks landed"][1] === "" && out.vsBare["Fighting/Damage dealt"][1] === "=" };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  lstep("stored text is shown as text", `
  const bad = "<img src=x onerror=window.__x=1>";
  delete window.__x;
  const B = rec(at(5, 5, 5), 50, { cls: bad, gate: bad, rank: null, coop: true, mate: { cls: bad, score: 1 }, kills: { [bad]: 2 }, boss: { type: bad, secs: 10, taken: 1, deaths: 0, tier: 0 } });
  await open([B, rec(at(6, 6, 6), 60)]);
  DF.ledgerPick(idx(B.at)); DF.ledgerPin();
  const c = { cls: txt($("lgCls")) === bad, gate: txt($("lgGate")) === bad, mate: txt($("lgMate")) === "Ally · " + bad + " · 1",
    row: rows().some((r) => txt(r.querySelector(".lg-c")) === bad && txt(r.querySelector(".lg-g")) === "?"),
    chip: [...document.querySelectorAll("#lgChips .lg-chip")].some((e) => txt(e) === bad),
    bar: [...document.querySelectorAll("#lgGrid .lg-bar .k")].some((e) => txt(e) === bad), boss: heads().includes("Boss · " + bad) };
  // the comparing line names the pinned run
  DF.ledgerPick(idx(at(6, 6, 6))); c.cmp = txt($("lgCmp")).includes(bad);
  await sleep(300);
  c.none = window.__x === undefined && !scr.querySelector("img");
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("it closes back to play", `
  const list = fill(), c = {};
  const back = () => G.state === "play" && !up() && G.zone === "hub" && $("hud").classList.contains("show") && document.querySelectorAll(".scr.show").length === 0;
  ${PAD}
  try {
    // the HUD is hidden, and solo the game stands still under it
    await open(list); c.hud = !$("hud").classList.contains("show");
    const t0 = G.t; G.manual = false; await draw(); await draw(); G.manual = true; c.still = G.t === t0 && G.state === "ledger" && up();
    await open(list); $("btnLedgerBack").click(); c.button = back() && $("btnLedgerBack").hasAttribute("data-back") && txt($("btnLedgerBack")) === "Back";
    if (!DF.TOUCH.on) {
      // Space is the dodge and does nothing here; Esc closes it and asks for no mouse lock
      await open(list); key("Space"); c.space = G.state === "ledger" && up();
      const n0 = lock.n; key("Escape"); c.esc = back() && lock.n === n0;
    }
    await open(list); pad(-1); pad(-1); press(1); c.b = back();
    if (DF.TOUCH.on) { await open(list); dispatchEvent(new PopStateEvent("popstate")); c.touchBack = back(); }
  } finally { unpad(); }
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("a press on its way does nothing", `
  // For ENTER_GUARD (350 ms) after it opens nothing on the ledger is taken,
  // and a press inside the guard starts it again, as at the gate's question:
  // a real click or tap at a row's place, a chip, the pin, Enter on a
  // focused row, Esc, a controller's A and B, the touch Back gesture and Back.
  const list = fill(), c = {}, narrow = matchMedia("(max-height: 420px), (max-width: 760px)").matches;
  ${PAD}
  const mid = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  let tid = 70;
  const poke = async (e) => { const [x, y] = mid(e);
    // a tap's click comes a moment after the finger lifts; each press here is well inside 350 ms of the last
    if (DF.TOUCH.on) { const k = tid++; await __touch("touchStart", [{ id: k, x, y }]); await __touch("touchEnd", [{ id: k, x, y }]); await sleep(150); } else await __click(x, y); };
  const quiet = () => { const all = DF.runsAll(); return G.state === "ledger" && up() && LG.sel === all[all.length - 1] && LG.pin === null && LG.filter === "ALL" && LG.one === false; };
  const chip = () => document.querySelectorAll("#lgChips .lg-chip")[2];
  try {
    await open(list, false); const t0 = performance.now(), row = rows()[2], i = +row.dataset.i;
    await poke(row); c.row = quiet();
    await poke(chip()); c.chip = quiet();
    if (!narrow) { await poke($("btnLedgerPin")); c.pin = quiet(); }
    // a key turns a touch page's controls off, so the keys are the desktop page's
    if (!DF.TOUCH.on) { row.focus(); await __key("Enter"); c.enter = quiet(); row.blur(); key("Escape"); c.esc = quiet(); }
    pad(-1); pad(-1); press(0); c.a = quiet(); press(1); c.b = quiet();
    if (DF.TOUCH.on) { dispatchEvent(new PopStateEvent("popstate")); c.touchBack = quiet(); }
    await poke($("btnLedgerBack")); c.back = quiet();
    // each press starts the guard again: two more, under 350 ms apart (a tap's own wait counted), and more than 350 ms since it opened, still nothing
    const gap = DF.TOUCH.on ? 80 : 200;
    await sleep(gap); await poke(row); c.again = quiet(); await sleep(gap); await poke(row); c.restart = quiet() && performance.now() - t0 > 400;
    // past the guard the same click picks the row
    await sleep(420); await poke(row); c.after = G.state === "ledger" && LG.sel === DF.runsAll()[i] && LG.one === true;
    await poke($("btnLedgerBack")); c.closed = G.state === "play" && !up();
    // DF.ledgerClose keeps the guard too
    await open(list, false); DF.ledgerClose(); c.direct = G.state === "ledger" && up(); await sleep(420); DF.ledgerClose(); c.directLater = G.state === "play" && !up();
  } finally { unpad(); }
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("a controller walks the list", `
  // the newest 50 of one key and ten older bests of others: 60 rows
  const list = [], ten = [["sewer", "assassin"], ["sewer", "fighter"], ["sewer", "tanker"], ["sewer", "mage"], ["sewer", "ranger"], ["cave", "assassin"], ["cave", "tanker"], ["cave", "mage"], ["cave", "ranger"], ["cave", "enforcer"]];
  ten.forEach(([g, cls], i) => list.push(mk(g, cls, at(1, 8, i), 5000 + i)));
  for (let i = 0; i < 50; i++) list.push(mk("cave", "fighter", at(10, 8, i), 1000 + i * 10));
  const narrow = matchMedia("(max-height: 420px), (max-width: 760px)").matches, c = {};
  ${PAD}
  try {
    c.shown = await open(list); c.n = rows().length === 60;
    pad(-1); pad(-1);
    const all = DF.runsAll(), at0 = () => (DF.PAD.focus && DF.PAD.focus.classList.contains("lg-row") ? rows().indexOf(DF.PAD.focus) : -1);
    c.first = at0() === 0;
    press(13); c.down = at0() === 1; press(13); c.down2 = at0() === 2; press(12); c.up = at0() === 1;
    press(0); const r1 = rows()[1]; c.a = LG.sel === all[+r1.dataset.i] && r1.classList.contains("sel");
    // a narrow screen shows the run, with the focus on the way back to the list
    if (narrow) { c.runs = DF.PAD.focus === $("btnLedgerList"); press(0); }
    c.kept = at0() === 1;
    for (let i = 0; i < 40; i++) press(13);
    const lr = $("lgList").getBoundingClientRect(), fr = DF.PAD.focus.getBoundingClientRect();
    c.far = at0() === 41 && $("lgList").scrollTop > 0 && fr.top >= lr.top - 1 && fr.bottom <= lr.bottom + 1;
  } finally { unpad(); }
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("a world swap under it closes it", `
  const shown = await open(fill());
  DF.enterHub(); G.manual = true; await draw();
  const c = { shown, play: G.state === "play" && !up() && document.querySelectorAll(".scr.show").length === 0 && $("hud").classList.contains("show") };
  // core opens it by its state, and the frame loop shows it
  G.state = "ledger"; await draw(); c.core = up() && rows().length === 10 && LG.pin === null && !$("hud").classList.contains("show");
  DF.enterCave("cave", 5); G.manual = true; await draw(); c.cave = G.state === "play" && !up() && G.zone === "cave";
  DF.enterHub(); G.manual = true; await draw();
  return { pass: Object.values(c).every(Boolean), c };`),
  // the shots: a full ledger, then one compared with a pinned run
  lstep("a full ledger", `
  const shown = await open(fill());
  return { pass: shown && rows().length === 10 && LG.sel.at === at(28, 14, 32) };`, { wait: 600, shot: "t34-ledger" }),
  lstep("a full ledger, compared", `
  await open(fill()); DF.ledgerPick(idx(at(24, 20, 3))); DF.ledgerPin(); DF.ledgerPick(idx(at(27, 19, 55)));
  return { pass: LG.pin.at === at(24, 20, 3) && LG.sel.at === at(27, 19, 55) && rows().some((r) => r.classList.contains("pin")) };`, { wait: 600, shot: "t34-ledger-pinned" }),
  // a narrow screen (the smallest phone): one column at a time
  lstep("one column at a time: the list", `
  if (!matchMedia("(max-height: 420px), (max-width: 760px)").matches) return { pass: true, skipped: "a wide screen" };
  const shown = await open(fill());
  const c = { shown, list: seen($("lgList")) && rows().length === 10, run: !seen(scr.querySelector(".lg-body")), runs: !seen($("btnLedgerList")), back: seen($("btnLedgerBack")),
    tall: tall(), fits: fits() };
  return { pass: Object.values(c).every(Boolean), c, short: short(), out: outside() };`, { wait: 600, shot: "t34-ledger-list" }),
  lstep("one column at a time: a tap shows the run", `
  if (!matchMedia("(max-height: 420px), (max-width: 760px)").matches) return { pass: true, skipped: "a wide screen" };
  await open(fill()); const all = DF.runsAll(), r = rows()[2], b = r.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  if (DF.TOUCH.on) { await __touch("touchStart", [{ id: 1, x, y }]); await __touch("touchEnd", [{ id: 1, x, y }]); await sleep(150); } else r.click();
  const c = { picked: LG.one === true && LG.sel === all[+r.dataset.i], list: !seen($("lgList")), run: seen(scr.querySelector(".lg-body")) && txt($("lgCls")) === txt(r.querySelector(".lg-c")) && txt($("lgScore")) === txt(r.querySelector(".s")),
    runs: seen($("btnLedgerList")) && txt($("btnLedgerList")) === "Runs", back: seen($("btnLedgerBack")), tall: tall(), fits: fits() };
  return { pass: Object.values(c).every(Boolean), c, short: short(), out: outside() };`, { wait: 600, shot: "t34-ledger-run" }),
  lstep("one column at a time: Runs goes back to the list", `
  if (!matchMedia("(max-height: 420px), (max-width: 760px)").matches) return { pass: true, skipped: "a wide screen" };
  await open(fill()); DF.ledgerPick(idx(at(23, 18, 12))); const was = seen($("btnLedgerList")), b = $("btnLedgerList").getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  if (DF.TOUCH.on) { await __touch("touchStart", [{ id: 1, x, y }]); await __touch("touchEnd", [{ id: 1, x, y }]); await sleep(150); } else $("btnLedgerList").click();
  const c = { was, one: LG.one === false && LG.sel.at === at(23, 18, 12), list: seen($("lgList")), run: !seen(scr.querySelector(".lg-body")), runs: !seen($("btnLedgerList")),
    sel: +rows().find((r) => r.classList.contains("sel")).dataset.i === idx(at(23, 18, 12)), tall: tall(), fits: fits() };
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("one column at a time: Runs comes back to a row far down the list", `
  if (!matchMedia("(max-height: 420px), (max-width: 760px)").matches) return { pass: true, skipped: "a wide screen" };
  const list = [];
  for (let i = 0; i < 40; i++) list.push(mk("cave", "fighter", at(10, 8, i), 1000 + i * 10));
  const tap = async (e) => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    if (DF.TOUCH.on) { await __touch("touchStart", [{ id: 1, x, y }]); await __touch("touchEnd", [{ id: 1, x, y }]); await sleep(150); } else e.click(); };
  // the 35th row, scrolled to as a finger would, then picked
  // a phone with no controller: no pad focus, nothing focused
  const far = async (pick) => { await open(list); DF.PAD.setFocus(null); if (document.activeElement) document.activeElement.blur();
    const r = rows()[34], i = +r.dataset.i; r.scrollIntoView({ block: "center" }); await draw();
    const top0 = $("lgList").scrollTop; await pick(r); return { i, top0, picked: LG.one === true && LG.sel === DF.runsAll()[i] }; };
  const back = async (i, how) => { await how(); await draw();
    const s = document.querySelector("#lgList .lg-row.sel"), lr = $("lgList").getBoundingClientRect(), sr = s && s.getBoundingClientRect();
    return { back: LG.one === false && seen($("lgList")) && !!s && +s.dataset.i === i, inView: !!sr && sr.top >= lr.top - 1 && sr.bottom <= lr.bottom + 1,
      list: [lr.top, lr.bottom].map(Math.round), row: sr && [sr.top, sr.bottom].map(Math.round), focus: document.activeElement === document.body ? "none" : document.activeElement.id || document.activeElement.className, pad: !!DF.PAD.focus }; };
  // as on iOS, where a tap focuses no button, so no focus is given back to the row to scroll it
  const a = await far((r) => DF.ledgerPick(+r.dataset.i)), ios = await back(a.i, () => $("btnLedgerList").click());
  // a tap here, which in Chromium focuses the button (and the focus goes back to the row)
  const b = await far(tap), tapped = await back(b.i, () => tap($("btnLedgerList")));
  const c = { far: a.top0 > 0 && b.top0 > 0, picked: a.picked && b.picked, ios: ios.back && ios.inView && ios.focus === "none" && !ios.pad, tapped: tapped.back && tapped.inView, fits: fits() };
  return { pass: Object.values(c).every(Boolean), c, a, ios, b, tapped };`),
  // ---- the leaving question (09_main.js, #scr-abandon) ----
  qstep("leaving a run asks first", `
  const out = {};
  for (const id of ASKERS) {
    const p = cave(), w = G.world, run = G.run; G.run.score = 500;
    const shown = await ask(id);
    const kids = [...scr.children].map((e) => e.tagName + (e.className ? "." + e.className : "")).join(" ");
    const btn = [...scr.querySelectorAll("button")].map((b) => b.id + ":" + txt(b)).join("|");
    out[id] = { shown, state: G.state === "abandon", q: txt($("abandonQ")) === "Abandon the run?", sub: txt($("abandonSub")) === "Its score will not be recorded.",
      kids: kids === "H1 P.sub DIV.row", btn: btn === "btnAbandon:Abandon|btnKeep:Keep fighting",
      first: $("btnKeep").hasAttribute("data-padfirst") && !$("btnAbandon").hasAttribute("data-padfirst"),
      only: document.querySelectorAll(".scr.show").length === 1, hud: $("hud").classList.contains("show"),
      // the cave as it was: the same world, run and player, dead where it was asked on the death screen
      same: G.zone === "cave" && G.world === w && G.run === run && G.player === p && G.run.score === 500 && (ON[id] === "dead") === (p.state === "dead") };
  }
  DF.enterHub(); G.manual = true; DF.show("play");
  const c = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, Object.values(o).every(Boolean)]));
  return { pass: Object.values(c).every(Boolean), c, out };`),
  qstep("Abandon leaves and Keep fighting returns", `
  const out = {};
  for (const id of ASKERS) {
    const p = cave(), w = G.world, dead = ON[id] === "dead"; G.run.score = 500; DF.runsDrop();
    await ask(id); await ready(); $("btnKeep").click(); await draw();
    const back = { state: G.state === ON[id], screen: $("scr-" + ON[id]).classList.contains("show") && !up(), cave: G.zone === "cave" && G.world === w && G.run.score === 500,
      dead: dead ? p.state === "dead" && G.player === p : p.state !== "dead" };
    // asked again from the screen it came back to, Abandon does what the button did
    $(id).click(); await draw(); const again = up(); await ready(); $("btnAbandon").click(); await draw();
    const left = id.endsWith("Base") ? G.zone === "hub" && G.state === "play" && G.player.state !== "dead" && !up() && document.querySelectorAll(".scr.show").length === 0
      : G.state === "title" && G.zone === "hub" && $("scr-title").classList.contains("show") && !up();
    out[id] = { ...back, again, left, none: DF.runsAll().length === 0 };
  }
  DF.enterHub(); G.manual = true; DF.show("play");
  const c = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, Object.values(o).every(Boolean)]));
  return { pass: Object.values(c).every(Boolean), c, out };`),
  qstep("nothing is asked where nothing is lost", `
  const out = {}, acted = (id) => !up() && (id.endsWith("Base") ? G.zone === "hub" && G.state === "play" : G.state === "title" && G.zone === "hub");
  // the hall (whose pause screen has no Return to base)
  for (const id of ["btnExit", "btnDeadBase", "btnDeadExit"]) { DF.enterHub(); G.manual = true; DF.show("play"); from(id); $(id).click(); await draw(); out["hall " + id] = acted(id); }
  // a cave whose boss is dead
  for (const id of ASKERS) { cave(); DF.kill(G.enemies.find((e) => e.def.boss)); from(id); $(id).click(); await draw(); out["cleared " + id] = acted(id); }
  // under god mode, which saves nothing (local builds only)
  if (DF.DEV) { DF.devGod(true); for (const id of ASKERS) { cave(); from(id); $(id).click(); await draw(); out["god " + id] = acted(id); } DF.devGod(false); }
  DF.enterHub(); G.manual = true; DF.show("play"); DF.runsDrop();
  return { pass: Object.values(out).every(Boolean), out };`),
  qstep("a press on its way does not answer", `
  // real time: a try whose waits ran long says nothing and is made again
  let c = null;
  for (let i = 0; i < 6 && !c; i++) {
    cave(); const shown = await ask("btnBase"), t0 = performance.now();
    // at once: the call itself, a click on each answer and, on a keyboard, Enter on Abandon and Esc
    DF.abandonAnswer(true); DF.abandonAnswer(false); $("btnAbandon").click(); $("btnKeep").click();
    if (!DF.TOUCH.on) { $("btnAbandon").focus(); key("Enter"); key("Escape"); }
    const early = up() && G.state === "abandon" && G.zone === "cave";
    // each press inside the guard starts it again: a click, Enter (a tap on touch), a click, 200 ms apart
    await sleep(200); const t1 = performance.now(); $("btnAbandon").click();
    await sleep(200); const t2 = performance.now(); if (DF.TOUCH.on) $("btnAbandon").click(); else { $("btnAbandon").focus(); key("Enter"); }
    await sleep(200); const t3 = performance.now(); $("btnAbandon").click();
    if (t1 - t0 > 330 || t2 - t1 > 330 || t3 - t2 > 330) { DF.enterHub(); G.manual = true; continue; }
    c = { shown, early, held: up() && G.state === "abandon" && G.zone === "cave" };
    // Space answers nothing, past the guard too
    await ready();
    if (!DF.TOUCH.on) { $("btnAbandon").focus(); key("Space"); $("btnKeep").focus(); key("Space"); c.space = up() && G.state === "abandon" && G.zone === "cave"; }
    await ready(); $("btnAbandon").click(); c.then = !up() && G.zone === "hub" && G.state === "play";
  }
  if (document.activeElement) document.activeElement.blur();
  DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: !!c && Object.values(c).every(Boolean), c };`),
  qstep("every input answers", `
  const c = {}, back = (s = "pause") => G.state === s && !up() && $("scr-" + s).classList.contains("show") && G.zone === "cave";
  ${PAD}
  const ps = history.pushState; let pushed = 0;
  try {
    if (!DF.TOUCH.on) {
      // Esc is Keep fighting, and asks for no mouse lock
      cave(); await ask("btnBase"); await ready(); const n0 = lock.n; key("Escape"); c.esc = back() && lock.n === n0;
      // Enter answers as the focused button, Keep fighting with none
      await ask("btnBase"); await ready(); if (document.activeElement) document.activeElement.blur(); key("Enter"); c.enter = back();
      await ask("btnDeadBase"); await ready(); $("btnKeep").focus(); key("Enter"); c.enterKeep = back("dead") && G.player.state === "dead";
      await ask("btnDeadExit"); await ready(); $("btnAbandon").focus(); key("Enter"); c.enterAbandon = G.state === "title" && G.zone === "hub" && !up();
      document.activeElement.blur();
    }
    // a controller: A on the focus the screen opens with, and B, are Keep fighting
    cave(); pad(-1); await ask("btnBase"); await ready(); pad(-1);
    c.focus = DF.PAD.focus === $("btnKeep"); press(0); c.a = back();
    await ask("btnExit"); await ready(); pad(-1); press(1); c.b = back();
    await ask("btnDeadBase"); await ready(); pad(-1); press(1); c.bDead = back("dead") && G.player.state === "dead";
    unpad();
    // the touch Back gesture is Keep fighting, and arms another entry for the next Back
    if (DF.TOUCH.on) {
      history.pushState = function (...a) { pushed++; return ps.apply(this, a); };
      cave(); await ask("btnExit"); await ready(); dispatchEvent(new PopStateEvent("popstate")); c.touchBack = back() && pushed === 1;
      await ask("btnDeadExit"); await ready(); dispatchEvent(new PopStateEvent("popstate")); c.touchDead = back("dead") && pushed === 2;
    }
  } finally { history.pushState = ps; unpad(); }
  DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: Object.values(c).every(Boolean), c };`),
  qstep("the answers are clear of the buttons that asked", `
  // a second click on the button that asked must not land on an answer
  const at = {}, box = (id) => { const r = $(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  cave(); for (const id of ASKERS) { from(id); at[id] = box(id); }
  cave(); const shown = await ask("btnBase"), ans = { solo: [box("btnAbandon"), box("btnKeep")] };
  // the host's longer line (t28) moves nothing onto them either
  $("abandonSub").textContent = "Both of you go back and the score is not recorded."; ans.host = [box("btnAbandon"), box("btnKeep")];
  const over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], under = [];
  for (const [k, list] of Object.entries(ans)) for (const [id, r] of Object.entries(at)) if (list.some((b) => over(r, b))) under.push(k + " " + id);
  const all = [...Object.values(at), ...ans.solo, ...ans.host], sized = all.every((r) => r[2] > r[0] && r[3] > r[1]);
  const fits = [...ans.solo, ...ans.host].every((r) => r[0] >= 0 && r[1] >= 0 && r[2] <= innerWidth && r[3] <= innerHeight);
  DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: shown && sized && fits && under.length === 0, under, at, ans };`),
  qstep("a world swap under the question closes it", `
  cave(); const shown = await ask("btnBase");
  DF.enterHub(); G.manual = true; await draw();
  const c = { shown, hall: G.state === "play" && !up() && G.zone === "hub" && document.querySelectorAll(".scr.show").length === 0 && $("hud").classList.contains("show") };
  // asked on the death screen, under another cave
  cave(); c.shown2 = await ask("btnDeadExit"); DF.enterCave("cave", 5); G.manual = true; await draw();
  c.cave = G.state === "play" && !up() && G.zone === "cave" && G.player.state !== "dead" && document.querySelectorAll(".scr.show").length === 0;
  // nothing is left to answer
  await ready(); DF.abandonAnswer(true); c.calm = G.state === "play" && G.zone === "cave" && !up();
  DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: Object.values(c).every(Boolean), c };`),
  // the shot: the question over the pause screen, the HUD under it
  qstep("the question, to look at", `
  // well after arriving: the gate's name has gone from the message area
  cave(); G.msgs = []; G.run.score = 12345; const shown = await ask("btnBase");
  return { pass: shown && G.state === "abandon" };`, { wait: 600, shot: "t34-abandon" }),
  step("after the question's shot", `
  DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: G.state === "play" && G.zone === "hub" };`),
  step("the ledger's steps leave an empty store", `
  DF.enterHub(); G.state = "play"; G.manual = true; DF.runsDrop();
  return { pass: DF.runsAll().length === 0 && localStorage.getItem(RK) === null && G.state === "play" };`),
];
