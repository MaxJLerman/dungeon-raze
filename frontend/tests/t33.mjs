// Score and combo, solo: what a hit and a kill pay, how combo hits count,
// the tiers, the meter, what breaks a combo and what does not.
// Run with: node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t33.mjs node frontend/test.mjs smoke
// and under touch on every device: node frontend/tests/touch-all.mjs frontend/tests/t33.mjs smoke
// Every step returns an object with a boolean `pass`. Most hits are made with
// DF.hitEnemy on the enemies of cave 99; an enemy is made aware and turned to
// face the player first (face), so no ambush or backstab multiplies a hit.
// The real-attack steps press keys (K) and run DF.sim, with the enemies put
// by hand along the most open way from the player (lane, put, hold).
//
// The HUD steps drive DF.HUD.update themselves (frames(n), n steps of 1/60 s)
// and read the DOM; no real frame runs inside a step. A shot step freezes the
// block: it pauses its animations at a set time and holds HUD.update until the
// next step, which puts it back (thaw).
const step = (name, body) => ({
  name,
  eval: `(() => { const { G } = DF; G.manual = true;
  if (DF.HUD.held) { DF.HUD.update = DF.HUD.held; DF.HUD.held = null; }
  const el = (id) => document.getElementById(id), cl = () => el("combo").classList;
  const frames = (n) => { for (let i = 0; i < n; i++) DF.HUD.update(1 / 60); };
  const FX = ["up", "down", "brk"], fxOn = () => FX.filter((c) => cl().contains(c));
  const freeze = (ms) => { for (const a of el("score").getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; }
    DF.HUD.held = DF.HUD.update; DF.HUD.update = () => {}; };
  const fresh = (id = "assassin") => { DF.setClass(id); DF.newRun(99); G.state = "play"; G.manual = true; const p = G.player; p.iframe = 0; return p; };
  const face = (e) => { const p = G.player; e.aware = true; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); return e; };
  const pay = () => G.enemies.filter((e) => e.slot !== undefined && !e.def.boss && !e.hidden && !e.dead);
  const hit = (e, dmg, atk) => DF.hitEnemy(face(e), dmg, 0, { src: "melee", atk });
  const boss = () => G.enemies.find((e) => e.def.boss);
  const last = () => G.msgs[G.msgs.length - 1] || {};
  // for real attacks: K(a) presses action a for one step; lane(len) turns the
  // player and the camera along the most open way from where they stand;
  // put(e, d, s) sets e d metres ahead on that way and s to its right, facing
  // the player, and hold() keeps every enemy put there where it was put, aware
  // and facing, and the player out of harm, each step
  const K = (a) => { DF.taps[DF.BIND[a]] = true; };
  const lane = (len) => { const p = G.player, w = G.world; let best = -1, by = 0;
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; let m = 99;
      for (let d = 0; d <= len; d += 0.5) m = Math.min(m, w.fieldAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d));
      if (m > best) { best = m; by = a; } }
    p.yaw = DF.cam.yaw = by; DF.cam.px = p.x; DF.cam.pz = p.z; return best; };
  const spots = new Map();
  const put = (e, d, s = 0) => { const p = G.player, a = p.yaw;
    e.x = e.hx = p.x + Math.sin(a) * d - Math.cos(a) * s; e.z = e.hz = p.z + Math.cos(a) * d + Math.sin(a) * s;
    e.state = "idle"; e.kx = e.kz = 0; spots.set(e, [e.x, e.z]); return face(e); };
  const hold = () => { G.player.iframe = 1; for (const [e, [x, z]] of spots) if (!e.dead) { e.x = x; e.z = z; e.kx = e.kz = 0; face(e); } };
  // the steps (DF.sim's i) at which each of es first lost health
  const track = (es) => { const h0 = es.map((e) => e.hp), at = es.map(() => -1);
    return { at, h0, see: (i) => es.forEach((e, j) => { if (at[j] < 0 && e.hp < h0[j]) at[j] = i; }),
      paid: () => es.reduce((s, e, j) => s + Math.round((h0[j] - Math.max(0, e.hp)) * 10), 0) }; };
  // the parts of the block that show outside rect r or overflow their own box
  // (bad), and those a wrapper that hides its overflow has pushed wholly out
  // of sight (gone: given way); a part the wrapper cuts is bad
  const spill = (r) => { const s = el("score"), bad = [], gone = [];
    const out = (q, w) => q.left < w.left - 0.5 || q.right > w.right + 0.5 || q.top < w.top - 0.5 || q.bottom > w.bottom + 0.5;
    for (const n of s.querySelectorAll("*")) {
      if (n.closest("[hidden]") || !n.getClientRects().length) continue;
      const q = n.getBoundingClientRect(), nm = n.id || n.className || "wrap", clips = getComputedStyle(n).overflow !== "visible";
      let c = n.parentElement; while (c !== s && getComputedStyle(c).overflow === "visible") c = c.parentElement;
      const w = c.getBoundingClientRect();
      if (c !== s && (q.top >= w.bottom - 0.5 || q.bottom <= w.top + 0.5 || q.left >= w.right - 0.5 || q.right <= w.left + 0.5)) { gone.push(nm); continue; }
      if (out(q, r) || (c !== s && out(q, w)) || (!clips && n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 1)) bad.push(nm);
    }
    return { bad, gone }; };
  // under touch the layout's score box; a box of NaN fails every check
  const tbox = () => DF.TOUCH.on ? (DF.TOUCH.layout && DF.TOUCH.layout.score) || { x: NaN, y: NaN, w: NaN, h: NaN } : null;
  const shows = (id) => el(id).getClientRects().length > 0;
  // under touch with the ally's score shown (allyV and its multiplier x2^at):
  // what gave way, whether it gave way in order (the hit count, the ally's
  // multiplier, the word ALLY, then the ally's score), whether the row reads
  // own score, own multiplier, then the ally's, and how far past the box's
  // right edge anything shows
  const allyRow = (B, score, tier, av, at) => {
    const a = el("ally");
    fresh(); DF.show("play"); hit(pay()[0], 0.5, 1); Object.assign(G.run, { score, tier, hits: DF.tierNeed(4, tier), meter: 1 });
    el("allyV").textContent = av; el("allyM").textContent = "\u00d7" + 2 ** at; a.hidden = false; frames(40);
    const { bad, gone } = spill({ left: B.x, right: B.x + B.w, top: B.y, bottom: B.y + B.h });
    const g = (k) => gone.includes(k), r = (id) => el(id).getBoundingClientRect();
    const v = r("scoreV"), x = r("comboX"), q = r("allyV"), same = (p, o) => p.top < o.bottom && o.top < p.bottom;
    const row = same(v, x) && x.left >= v.right && (g("allyV") || (same(q, x) && q.left >= x.right));
    const right = Math.max(...[...el("score").querySelectorAll("*")].filter((n) => n.getClientRects().length && !gone.includes(n.id || n.className))
      .map((n) => n.getBoundingClientRect().right)) - (B.x + B.w);
    const hitsOut = g("ht") || !shows("comboN");
    const order = (!g("allyM") || hitsOut) && (!g("aw") || g("allyM")) && (!g("allyV") || g("aw")) && !g("scoreV") && !g("comboX");
    const own = !bad.includes("scoreV") && !bad.includes("comboX") && v.left >= B.x - 0.5 && x.right <= B.x + B.w + 0.5;
    a.hidden = true; el("allyV").textContent = el("allyM").textContent = ""; frames(1);
    return { fit: !bad.length && right <= 0.5, row, order, own, gone, bad, right: +right.toFixed(1) }; };
  // n distinct attacks round the enemies that can pay; where the tier rose
  const climb = (id, n) => { fresh(id); const es = pay(), ups = []; let k = 0, f = G.run.fxN;
    for (let i = 1; i <= n; i++) { hit(es[i % es.length], 0.5, i); const r = G.run;
      if (r.tier !== k) { ups.push({ at: i, tier: r.tier, fx: r.fx, fxN: r.fxN - f, msg: last().text, cls: last().cls }); k = r.tier; f = r.fxN; }
      else if (r.fxN !== f) ups.push({ at: i, stray: r.fx }); }
    return ups; };
  ${body} })()`,
});
export default [
  step("chain lengths", `
  const n = {}; for (const id in DF.CLASSES) n[id] = DF.chainLen(DF.CLASSES[id]);
  const ids = Object.keys(n);
  return { pass: ids.length === 9 && n.assassin === 4 && ids.every((id) => id === "assassin" || n[id] === 3), n };`),
  step("tiers for the Assassin", `
  const ups = climb("assassin", 28), w = [[4, "good"], [12, "crit"], [28, "hot"]];
  const ok = ups.length === 3 && ups.every((u, i) => u.at === w[i][0] && u.tier === i + 1 && u.fx === "up" && u.fxN === 1 &&
    u.msg === "COMBO \\u00d7" + 2 ** (i + 1) && u.cls === w[i][1]);
  return { pass: ok && G.run.hits === 28, ups, hits: G.run.hits };`),
  step("tiers for a three-hit class", `
  const ups = climb("fighter", 21);
  const ok = ups.length === 3 && ups.every((u, i) => u.at === [3, 9, 21][i] && u.tier === i + 1 && u.fx === "up" && u.fxN === 1);
  return { pass: ok && DF.tierNeed(3, 4) === 45 && DF.tierNeed(4, 5) === 124, ups };`),
  step("a hit pays the health it takes at the tier before it", `
  fresh(); const es = pay(), e = es[0], h0 = e.hp; hit(e, 10, 1);
  const first = { score: G.run.score, took: h0 - e.hp };
  hit(es[1], 1, 2); hit(es[2], 1, 3); const s3 = G.run.score; hit(es[3], 1, 4);
  const reach = { tier: G.run.tier, paid: G.run.score - s3 }; const s4 = G.run.score; hit(es[4], 1, 5);
  const after = G.run.score - s4;
  // overkill: a hit of 50 on 5 health pays the 5, and the kill its bonus
  const o = es[5]; o.hp = 5; const s5 = G.run.score; hit(o, 50, 6);
  const over = G.run.score - s5, want = 5 * 10 * 2 + Math.round(o.def.hp * 0.5 * 10 * 2);
  // and no enemy pays more than its full health: 32 of e's 42 are left to pay
  const s6 = G.run.score; DF.scoreHit(e, 100, { atk: 7 }); const cap = G.run.score - s6;
  const c = { hundred: first.score === 100 && first.took === 10, reach: reach.tier === 1 && reach.paid === 10, after: after === 20,
    over: o.dead && over === want, cap: cap === (e.def.hp - 10) * 10 * 2 };
  return { pass: Object.values(c).every(Boolean), c, first, reach, after, over, want, cap };`),
  step("one attack through three enemies is one hit", `
  fresh(); const es = pay(); for (const e of es.slice(0, 3)) hit(e, 2, 7);
  return { pass: G.run.hits === 1 && G.run.score === 60, hits: G.run.hits, score: G.run.score };`),
  step("one shot over several steps is one hit", `
  let p = fresh(), es = pay(); p.iframe = 5; hit(es[0], 1, 9); DF.sim(0.1); hit(es[1], 1, 9); const shot = G.run.hits;
  p = fresh(); es = pay(); p.iframe = 5; const plain = (e) => DF.hitEnemy(face(e), 1, 0, { src: "melee" });
  plain(es[0]); plain(es[1]); const same = G.run.hits; DF.sim(1 / 60); plain(es[2]); const next = G.run.hits;
  return { pass: shot === 1 && same === 1 && next === 2, shot, same, next };`),
  step("attacks in the order A, B, A count two", `
  // a volley, a swing, then a late shot of the volley
  fresh(); const es = pay(); hit(es[0], 0.5, 1); hit(es[1], 0.5, 2); hit(es[2], 0.5, 1);
  return { pass: G.run.hits === 2, hits: G.run.hits, atk: G.run.atk };`),
  // ---- real attacks, by input and DF.sim ----
  step("a real swing through two enemies is one hit, the next swing another", `
  // b is out of reach when the swing lands on a, and is put in reach on the
  // next step, still in the swing: one hit over two steps
  const p = fresh(); spots.clear(); lane(8); const es = pay().slice(0, 2), [a, b] = es; G.enemies = es;
  put(a, 1.6); put(b, 7); const w = track(es); let moved = false;
  K("light"); DF.sim(0.45, (i) => { hold(); w.see(i); if (w.at[0] >= 0 && !moved) { moved = true; put(b, 1.4, 0.5); } });
  const one = { hits: G.run.hits, score: G.run.score, at: w.at.slice(), paid: w.paid() };
  DF.sim(0.5, hold); put(a, 1.6); put(b, 1.6, 0.5); K("light"); DF.sim(0.45, hold);
  const c = { both: one.at[0] >= 0 && one.at[1] > one.at[0], one: one.hits === 1 && one.score > 0 && one.score === one.paid, two: G.run.hits === 2 };
  return { pass: Object.values(c).every(Boolean), c, one, hits: G.run.hits };`),
  step("a piercing arrow over several steps is one hit, a volley another", `
  // the Ranger's drawn shot through two enemies 5 m apart, then its volley
  const p = fresh("ranger"); spots.clear(); lane(14); const es = pay().slice(0, 2), [a, b] = es; G.enemies = es;
  put(a, 5); put(b, 10); p.focus = 100; const w = track(es);
  K("heavy"); DF.sim(1.2, (i) => { hold(); w.see(i); });
  const one = { hits: G.run.hits, at: w.at.slice(), score: G.run.score, paid: w.paid() };
  p.state = "free"; p.posture = 0; put(a, 5); put(b, 10); K("special"); DF.sim(1, hold);
  const c = { both: one.at[0] >= 0 && one.at[1] > one.at[0], one: one.hits === 1 && one.score === one.paid, volley: G.run.hits === 2 && p.focus < 100 };
  return { pass: Object.values(c).every(Boolean), c, one, hits: G.run.hits, focus: p.focus };`),
  step("a tool counts once", `
  // the Fighter's Rend, a wave through two enemies, after a swing
  const p = fresh("fighter"); spots.clear(); lane(12); const es = pay().slice(0, 2), [a, b] = es; G.enemies = es;
  put(a, 1.8); put(b, 8); K("light"); DF.sim(0.6, hold); const swing = G.run.hits;
  p.state = "free"; put(a, 3); put(b, 7); const w = track(es); let wave = false;
  K("tool"); DF.sim(1, (i) => { hold(); w.see(i); wave = wave || G.projs.some((q) => q.kind === "wave"); });
  const c = { swing: swing === 1, wave, both: w.at[0] >= 0 && w.at[1] > w.at[0], once: G.run.hits === 2 };
  return { pass: Object.values(c).every(Boolean), c, swing, at: w.at, hits: G.run.hits };`),
  step("a solo execution pays the health left and the kill bonus, and counts one hit", `
  const p = fresh(); spots.clear(); lane(6); const e = pay()[0]; G.enemies = [e]; put(e, 2);
  e.hp = e.def.hp * 0.6; e.state = "stagger"; e.t = 0; e.dur = 3; const left = e.hp, s0 = G.run.score;
  K("light"); DF.sim(1.2, () => { G.player.iframe = 1; });
  const want = Math.round(left * 10) + Math.round(e.def.hp * 0.5 * 10), gain = G.run.score - s0;
  return { pass: e.dead && gain === want && G.run.hits === 1, dead: e.dead, gain, want, hits: G.run.hits, state: p.state };`),
  step("a kill pays its bonus once", `
  fresh(); const e = pay()[0], s0 = G.run.score; hit(e, 999, 1); const gain = G.run.score - s0;
  const want = e.def.hp * 10 + Math.round(e.def.hp * 0.5 * 10);
  const s1 = G.run.score; DF.kill(e); const again = G.run.score - s1;
  const w = boss(), s2 = G.run.score; DF.scoreKill(w); const bonus = G.run.score - s2; DF.scoreKill(w); const twice = G.run.score - s2;
  const c = { dead: e.dead, gain: gain === want, again: again === 0, boss: bonus === w.def.hp * 10, twice: twice === bonus };
  return { pass: Object.values(c).every(Boolean), c, gain, want, bonus };`),
  step("the killing blow that reaches a tier pays its bonus at the tier before", `
  fresh(); const es = pay(); for (let i = 1; i <= 3; i++) hit(es[i], 0.5, i);
  const e = es[0], s0 = G.run.score; hit(e, 999, 4); const gain = G.run.score - s0;
  const want = e.def.hp * 10 + Math.round(e.def.hp * 0.5 * 10);
  // one never hit pays at the tier in force
  const u = es[6], s1 = G.run.score; DF.kill(u); const unhit = G.run.score - s1;
  // a kill that comes later, after the combo is broken (as a co-op page's
  // kill event does), pays at the tier its last hit was paid at: so does a boss
  const o = es[4], w = boss(); hit(o, 1, 5); DF.scoreHit(w, 0, { atk: 6 });
  G.player.iframe = 5; DF.scoreBreak(); DF.sim(1 / 60); const broken = G.run.tier === 0 && G.run.hits === 0;
  const s2 = G.run.score; DF.kill(o); const late = G.run.score - s2;
  const s3 = G.run.score; DF.scoreKill(w); const lateBoss = G.run.score - s3;
  const c = { blow: e.dead && gain === want, unhit: unhit === Math.round(u.def.hp * 0.5 * 10 * 2), broken,
    late: o.dead && late === Math.round(o.def.hp * 0.5 * 10 * 2), boss: lateBoss === w.def.hp * 10 * 2 };
  return { pass: Object.values(c).every(Boolean), c, gain, want, unhit, late, lateBoss };`),
  step("the meter drains a tier at a time", `
  const p = fresh(), e = pay()[0], ex = p.x + 8, ez = p.z; G.enemies = [e];
  e.x = ex; e.z = ez; for (let i = 1; i <= 12; i++) hit(e, 0.5, i);
  const pin = () => { e.x = ex; e.z = ez; e.aware = true; p.iframe = 1; }, top = { tier: G.run.tier, f: G.run.fxN };
  DF.sim(5.1, pin); const one = { tier: G.run.tier, hits: G.run.hits, meter: G.run.meter, fx: G.run.fx, fxN: G.run.fxN - top.f };
  DF.sim(5.1, pin); const zero = { tier: G.run.tier, hits: G.run.hits, meter: G.run.meter, fx: G.run.fx, fxN: G.run.fxN - top.f };
  const c = { top: top.tier === 2, one: one.tier === 1 && one.hits === DF.tierNeed(4, 1) && one.meter > 0.95 && one.fx === "down" && one.fxN === 1,
    zero: zero.tier === 0 && zero.hits === 0 && zero.fx === "down" && zero.fxN === 2, best: G.run.best === 2 && G.run.long === 12 };
  return { pass: Object.values(c).every(Boolean), c, one, zero };`),
  step("the best tier and the longest combo hold when a break comes before the next step", `
  const p = fresh(), es = pay(); for (let i = 1; i <= 12; i++) hit(es[i % es.length], 0.5, i);
  const top = G.run.tier; p.iframe = 0; DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 1 });
  const now = { hits: G.run.hits, best: G.run.best, long: G.run.long };
  // and the steps after lower neither
  p.iframe = 5; DF.sim(0.1); const later = { best: G.run.best, long: G.run.long };
  return { pass: top === 2 && now.hits === 0 && now.best === 2 && now.long === 12 && later.best === 2 && later.long === 12, top, now, later };`),
  step("the meter holds out of combat", `
  const out = {};
  // an aware enemy close by that cannot be hit: hidden, safe (the eel under
  // the water), aloft (the crocodile in the wall) or falling (a Drop)
  const flag = { hidden: { hidden: true }, safe: { safe: true }, aloft: { aloft: true }, fall: { state: "fall", y: 50, vy: 0 } };
  for (const k of ["unaware", "far", "hidden", "safe", "aloft", "fall"]) {
    const p = fresh(), es = pay(), e = es[1]; for (let i = 1; i <= 5; i++) hit(es[0], 0.5, i);
    G.enemies = [e]; const ex = p.x + (k === "far" ? 31 : k === "unaware" ? 25 : 10), ez = p.z;
    Object.assign(e, { x: ex, z: ez, hx: ex, hz: ez, aware: k !== "unaware", state: k === "unaware" ? "idle" : "chase" }, flag[k]);
    const was = JSON.stringify([G.run.hits, G.run.tier, G.run.meter]);
    DF.sim(20, () => { e.x = ex; e.z = ez; if (k !== "unaware") e.aware = true; if (flag[k]) Object.assign(e, flag[k]); p.iframe = 1; });
    out[k] = { same: JSON.stringify([G.run.hits, G.run.tier, G.run.meter]) === was, hits: G.run.hits, tier: G.run.tier, aware: e.aware };
  }
  // the same enemy with no flag drains it (the control)
  const p = fresh(), es = pay(), e = es[1]; for (let i = 1; i <= 5; i++) hit(es[0], 0.5, i);
  G.enemies = [e]; const ex = p.x + 10, ez = p.z; Object.assign(e, { x: ex, z: ez, hx: ex, hz: ez, aware: true, state: "chase" });
  DF.sim(1, () => { e.x = ex; e.z = ez; e.aware = true; p.iframe = 1; }); const drains = G.run.meter < 0.9;
  const held = ["far", "hidden", "safe", "aloft", "fall"].every((k) => out[k].same);
  return { pass: out.unaware.same && !out.unaware.aware && out.unaware.hits === 5 && held && drains, drains, out };`),
  step("an unblocked hit breaks it", `
  const p = fresh(), es = pay(); for (let i = 1; i <= 5; i++) hit(es[i], 0.5, i);
  const s0 = G.run.score, tier = G.run.tier, res = DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 1 });
  const c = { res: res === "hit", tier: tier === 1, hits: G.run.hits === 0 && G.run.tier === 0 && G.run.meter === 0, broke: G.run.broke === 1,
    score: G.run.score === s0, fx: G.run.fx === "break", msg: G.msgs.some((m) => m.text === "COMBO BROKEN" && m.cls === "bad") };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a block, a parry and a perfect dodge keep it", `
  const out = {};
  for (const k of ["block", "parry", "dodge", "chip kills"]) {
    const p = fresh(), es = pay(); for (let i = 1; i <= 5; i++) hit(es[i], 0.5, i);
    const was = JSON.stringify([G.run.hits, G.run.tier, G.run.meter, G.run.broke]);
    if (k === "dodge") { p.state = "dodge"; p.iframe = 0.3; p.pdUsed = false; }
    else { p.state = "guard"; p.guardT = k === "parry" ? 0 : 1; p.posture = 0; }
    if (k === "chip kills") p.hp = 0.5;
    const hp0 = p.hp, res = DF.hurtPlayer(20, null, { dmg: 20, px: p.x + Math.sin(p.yaw), pz: p.z + Math.cos(p.yaw) });
    out[k] = { res, lost: +(hp0 - p.hp).toFixed(2), same: JSON.stringify([G.run.hits, G.run.tier, G.run.meter, G.run.broke]) === was, hits: G.run.hits, broke: G.run.broke };
  }
  const c = { chip: DF.CLASSES.assassin.chip === 0.12, block: out.block.res === "block" && out.block.lost > 0 && out.block.same,
    parry: out.parry.res === "parry" && out.parry.same, dodge: out.dodge.res === "none" && out.dodge.same,
    kills: out["chip kills"].res === "block" && G.player.state === "dead" && out["chip kills"].hits === 0 && out["chip kills"].broke === 1 };
  return { pass: Object.values(c).every(Boolean), c, out };`),
  step("after a death the same enemies pay nothing", `
  fresh(); const e = pay()[0], s = e.slot, w = boss(); hit(e, 999, 1); DF.scoreHit(w, w.def.hp, { atk: 2 });
  const s1 = G.run.score, dead = e.dead; DF.playerDie(); const broke = G.run.hits === 0; DF.respawn();
  const e2 = G.enemies.find((o) => o.slot === s); G.run.meter = 0; hit(e2, 5, 3);
  const a = { score: G.run.score - s1, hits: G.run.hits, meter: G.run.meter }; hit(e2, 999, 4);
  const b = { score: G.run.score - s1, hits: G.run.hits, dead: e2.dead };
  hit(boss(), 1, 5); const w2 = { score: G.run.score - s1, hits: G.run.hits };
  const c = { dead, broke, fresh: e2 !== e, a: a.score === 0 && a.hits === 0 && a.meter === 1, b: b.dead && b.score === 0 && b.hits === 0,
    boss: w2.hits === 1 && w2.score === 0 };
  return { pass: Object.values(c).every(Boolean), c, a, b, w2 };`),
  step("the dummy, born rats, fall bloaters and damage over time pay nothing", `
  DF.enterHub(); G.state = "play"; const d = G.enemies.find((o) => o.def.dummy), r0 = JSON.stringify(G.run);
  DF.hitEnemy(face(d), 10, 0, { src: "melee", atk: 1 }); const dummy = JSON.stringify(G.run) === r0;
  fresh(); const es = pay(), r1 = JSON.stringify(G.run), h0 = es[0].hp;
  DF.hitEnemy(face(es[0]), 5, 0, { src: "aoe", dot: true }); const dot = JSON.stringify(G.run) === r1 && es[0].hp < h0;
  const out = {};
  for (const [k, e] of [["born", es[1]], ["fromFall", es[2]]]) {
    e[k] = true; G.run.meter = 0.5; hit(e, 5, k === "born" ? 2 : 3); const m = G.run.meter; hit(e, 999, k === "born" ? 4 : 5);
    out[k] = { meter: m, hits: G.run.hits, score: G.run.score, dead: e.dead };
  }
  const none = (o) => o.meter === 1 && o.hits === 0 && o.score === 0 && o.dead;
  return { pass: dummy && dot && none(out.born) && none(out.fromFall), dummy, dot, out };`),
  step("a kill by damage over time pays no bonus", `
  // the player's hit first: the kill by the tick still pays nothing, though
  // it is a kill in the run's count (t34)
  const bare = () => JSON.stringify({ ...G.run, kills: null });
  fresh(); const e = face(pay()[0]); hit(e, 5, 1); const was = bare(); e.hp = 3;
  DF.hitEnemy(e, 5, 0, { src: "aoe", dot: true });
  return { pass: e.dead && bare() === was && G.run.kills[e.type] === 1, dead: e.dead, run: G.run };`),
  step("an eel's shock on another enemy pays nothing", `
  fresh(); const e = face(pay()[0]), h0 = e.hp; G.run.meter = 0.5; const was = JSON.stringify(G.run);
  DF.hitEnemy(e, 22, 0, { src: "aoe", foe: true });
  return { pass: e.hp < h0 && JSON.stringify(G.run) === was && G.run.hits === 0 && G.run.score === 0 && G.run.meter === 0.5, took: h0 - e.hp, run: G.run };`),
  step("an eel's shock that kills pays no bonus", `
  // a kill in the run's count all the same (t34)
  const bare = () => JSON.stringify({ ...G.run, kills: null });
  fresh(); const e = face(pay()[0]); e.hp = 10; const was = bare();
  DF.hitEnemy(e, 22, 0, { src: "aoe", foe: true });
  return { pass: e.dead && bare() === was && G.run.score === 0 && G.run.kills[e.type] === 1, dead: e.dead, run: G.run };`),
  step("a hit that takes nothing off a boss still counts", `
  fresh(); G.run.meter = 0; DF.scoreHit(boss(), 0, { atk: 99 });
  return { pass: G.run.hits === 1 && G.run.meter === 1 && G.run.score === 0, run: G.run };`),
  step("a class change breaks the combo", `
  fresh("assassin"); const es = pay(); for (let i = 1; i <= 4; i++) hit(es[i], 0.5, i); const t1 = G.run.tier;
  // picking the class already in play changes nothing
  const r0 = JSON.stringify(G.run); DF.setClass("assassin"); const same = JSON.stringify(G.run) === r0;
  DF.setClass("fighter"); const after = { tier: G.run.tier, hits: G.run.hits, broke: G.run.broke }; let at = 0;
  for (let i = 1; i <= 3 && !at; i++) { hit(es[i], 0.5, 10 + i); if (G.run.tier === 1) at = i; }
  return { pass: same && t1 === 1 && after.tier === 0 && after.hits === 0 && after.broke === 1 && at === 3, same, t1, after, at };`),
  step("a new world starts clean", `
  const p = fresh(), es = pay(); p.iframe = 5; for (let i = 1; i <= 5; i++) hit(es[i], 0.5, i); DF.sim(1 / 60);
  // all but the gate, its rank and the mode, which newRun sets (t34)
  const bare = (r) => JSON.stringify({ ...r, gate: null, rank: null, coop: false }), clean = bare(DF.runFresh());
  const left = G.run.score; DF.enterHub(); const lr = G.lastRun;
  const hub = !!lr && lr.score === left && lr.best === 1 && lr.mate === null && bare(G.run) === clean && G.run.gate === null && G.run.rank === null && G.run.coop === false;
  DF.enterCave("cave", 99);
  const cave = bare(G.run) === clean && G.run.gate === "cave" && G.run.rank === "E" && G.run.coop === false && G.atkN === 0;
  // each enemy's slot is its place in the spawn list
  const S = G.world.spawns, slots = G.enemies.every((e) => S[e.slot] && S[e.slot].type === e.type && S[e.slot].x === e.hx && S[e.slot].z === e.hz)
    && new Set(G.enemies.map((e) => e.slot)).size === G.enemies.length;
  // the hall scored nothing, so leaving it leaves no last run
  const none = G.lastRun === null;
  // a run with a mate (co-op) is kept at a score of 0 too, for the line on the way out
  fresh(); G.run.mate = { cls: "mage", score: 50, tier: 1 }; DF.enterHub(); const m = G.lastRun;
  const mate = !!m && m.score === 0 && !!m.mate && m.mate.score === 50;
  return { pass: left > 0 && hub && cave && slots && none && mate, left, lr, slots, none, m, run: G.run };`),
  // ---- the HUD ----
  step("the block sits under the bars", `
  fresh(); DF.show("play"); frames(1);
  const s = el("score"), v = el("vitals"), a = s.getBoundingClientRect(), b = v.getBoundingClientRect();
  // the co-op partner's bar hangs under the vitals: the block clears it too
  const m = el("mateBar"); m.hidden = false; const mb = m.getBoundingClientRect(); m.hidden = true;
  const cave = { shown: !s.hidden && a.height > 0, left: Math.abs(a.left - b.left) < 0.5, gap: +(a.top - b.bottom).toFixed(1),
    outside: !v.contains(s) && s.parentNode === el("hud"), mate: +(a.top - mb.bottom).toFixed(1) };
  // under touch it fills the layout's score box, a row under the vitals
  const B = tbox(), n = (x) => +x.toFixed(1);
  const box = B ? { x: n(a.left - B.x), y: n(a.top - B.y), w: n(a.width - B.w), h: n(a.height - B.h) } : null;
  const placed = B ? Object.values(box).every((d) => Math.abs(d) <= 1) && cave.gap >= 6 : cave.gap >= 12;
  DF.enterHub(); G.state = "play"; G.manual = true; frames(1); const hub = s.hidden && s.getBoundingClientRect().height === 0;
  fresh(); frames(1); const back = !s.hidden;
  return { pass: cave.shown && cave.left && placed && cave.outside && cave.mate > 0 && hub && back, touch: !!B, box, cave, hub, back };`),
  step("the combo shows only with a hit", `
  // a break left playing by an earlier step holds the combo until it ends (0.7 s)
  fresh(); DF.show("play"); frames(60); const none = !cl().contains("show");
  const read = () => ({ x: el("comboX").textContent, n: el("comboN").textContent, hits: el("comboN").parentNode.textContent.replace(/\\s+/g, " ").trim(),
    next: el("comboNext").textContent, t: [0, 1, 2, 3].filter((i) => cl().contains("t" + i)).join(), show: cl().contains("show") });
  const es = pay(); hit(es[0], 0.5, 1); frames(1); const one = read();
  for (let i = 2; i <= 12; i++) hit(es[i % es.length], 0.5, i); frames(1); const two = read();
  climb("assassin", 28); frames(1); const three = read();
  const c = { none, one: one.show && one.x === "\\u00d71" && one.n === "1" && one.hits === "1 HITS" && one.next === "NEXT \\u00d72 AT 4" && one.t === "0",
    two: two.x === "\\u00d74" && two.t === "2" && two.next === "NEXT \\u00d78 AT 28" && two.n === "12",
    three: three.x === "\\u00d78" && three.t === "3" && three.next === "NEXT \\u00d716 AT 60" };
  return { pass: Object.values(c).every(Boolean), c, one, two, three };`),
  step("the meter bar follows the meter", `
  fresh(); DF.show("play"); hit(pay()[0], 0.5, 1); const want = [1, 0.62, 0.25, 0.04], got = [];
  const f = el("comboF"), w = f.parentNode.getBoundingClientRect().width;
  for (const m of want) { G.run.meter = m; frames(1); got.push(+(f.getBoundingClientRect().width / w).toFixed(3)); }
  // under touch a 3 px bar along the bottom of the score box, its full width
  const B = tbox(), r = f.parentNode.getBoundingClientRect();
  const size = B ? Math.abs(r.left - B.x) <= 1 && Math.abs(r.width - B.w) <= 1 && Math.abs(r.height - 3) <= 0.5 && Math.abs(r.bottom - (B.y + B.h)) <= 1
    : Math.abs(w - 150) < 0.5;
  return { pass: size && got.every((g, i) => Math.abs(g - want[i]) <= 0.02), touch: !!B, bar: [r.left, r.top, r.width, r.height].map((x) => +x.toFixed(1)), w, got };`),
  step("the score counts up to its value", `
  fresh(); DF.show("play"); frames(1); G.run.tier = 3; hit(pay()[0], 999, 1);
  const want = G.run.score.toLocaleString("en-US"); frames(1); const mid = el("scoreV").textContent; let at = 0;
  for (let i = 2; i <= 36 && !at; i++) { frames(1); if (el("scoreV").textContent === want) at = i; }
  const midN = +mid.replace(/,/g, "");
  return { pass: want.includes(",") && midN > 0 && midN < G.run.score && at > 0, want, mid, at };`),
  step("tier up, tier drop and break animate once each", `
  const p = fresh(), e = pay()[0], ex = p.x + 8, ez = p.z; G.enemies = [e]; e.x = ex; e.z = ez;
  DF.show("play"); frames(1);
  const pin = () => { e.x = ex; e.z = ez; e.aware = true; p.iframe = 1; };
  const play = () => { const on = fxOn().join(), x = el("comboX").textContent; frames(60); const off = fxOn().join(); frames(60);
    return { on, x, off, later: fxOn().join() }; };
  for (let i = 1; i <= 12; i++) hit(e, 0.5, i); frames(1); const up = play();
  G.run.meter = 0.01; DF.sim(0.1, pin); frames(1); const down = play();
  p.iframe = 0; DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 1 }); frames(1);
  const brk = { fx: G.run.fx, on: fxOn().join(), keep: [el("comboX").textContent, el("comboN").textContent, cl().contains("show")].join() };
  frames(20); brk.mid = [el("comboX").textContent, el("comboN").textContent, cl().contains("show")].join();
  frames(40); brk.off = fxOn().join(); brk.show = cl().contains("show");
  const c = { up: up.on === "up" && up.x === "\\u00d74" && up.off === "" && up.later === "",
    down: down.on === "down" && down.x === "\\u00d72" && down.off === "" && down.later === "",
    brk: brk.fx === "break" && brk.on === "brk" && brk.keep === "\\u00d72,4,true" && brk.mid === brk.keep && brk.off === "" && !brk.show };
  return { pass: Object.values(c).every(Boolean), c, up, down, brk };`),
  step("as a break ends nothing of the combo shows", `
  // real frames are drawn between the HUD's steps here, so the styles and the
  // show fade run as in play. Under touch the break moves the row and the
  // meter, not #combo: when it ends they must not show again while #combo
  // fades. Each sample is #combo's opacity times its row's or meter's
  const p = fresh(); DF.show("play"); frames(1); const es = pay(); for (let i = 1; i <= 12; i++) hit(es[i % es.length], 0.5, i); frames(60);
  return (async () => {
    const real = DF.HUD.update, raf = () => new Promise((r) => requestAnimationFrame(r));
    const c = el("combo"), op = (q) => +getComputedStyle(q).opacity;
    const seen = () => +(op(c) * Math.max(op(c.querySelector(".cr")), op(c.querySelector(".bar")))).toFixed(3);
    DF.HUD.update = () => {};
    try {
      p.iframe = 0; DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 1 });
      let n = 0; const during = [];
      while (n < 60) { real(1 / 60); n++; if (!cl().contains("brk")) break; if (n === 6) during.push(seen()); await raf(); }
      const after = [seen()];
      for (let i = 0; i < 8; i++) { await raf(); real(1 / 60); after.push(seen()); }
      return { pass: n === Math.ceil(0.7 * 60) && during[0] > 0.5 && Math.max(...after) < 0.02 && !cl().contains("show"), n, during, after };
    } finally { DF.HUD.update = real; }
  })();`),
  step("reduced motion animates nothing", `
  DF.setRM(true); const p = fresh(), e = pay()[0], ex = p.x + 8, ez = p.z; G.enemies = [e]; e.x = ex; e.z = ez;
  DF.show("play"); frames(1);
  const pin = () => { e.x = ex; e.z = ez; e.aware = true; p.iframe = 1; }, seen = new Set();
  const css = () => el("score").getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length;
  const watch = (n) => { for (let i = 0; i < n; i++) { DF.HUD.update(1 / 60); for (const c of fxOn()) seen.add(c); if (css()) seen.add("css"); } };
  for (let i = 1; i <= 12; i++) hit(e, 0.5, i); watch(1);
  const up = { x: el("comboX").textContent, s: el("scoreV").textContent === G.run.score.toLocaleString("en-US") }; watch(60);
  G.run.meter = 0.01; DF.sim(0.1, pin); watch(1); const down = el("comboX").textContent; watch(60);
  p.iframe = 0; DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 1 }); watch(1); const brk = { fx: G.run.fx, show: cl().contains("show") }; watch(60);
  DF.setRM(false);
  return { pass: seen.size === 0 && up.x === "\\u00d74" && up.s && down === "\\u00d72" && brk.fx === "break" && !brk.show, seen: [...seen], up, down, brk };`),
  step("big numbers fit", `
  fresh(); DF.show("play"); hit(pay()[0], 0.5, 1); Object.assign(G.run, { score: 12345678, tier: 7, hits: DF.tierNeed(4, 7), meter: 1 }); frames(40);
  const s = el("score"), r = s.getBoundingClientRect(), B = tbox();
  const text = [el("scoreV").textContent, el("comboX").textContent, el("comboNext").textContent];
  const textOk = text.join() === "12,345,678,\\u00d7128,NEXT \\u00d7256 AT 1020";
  if (!B) { const { bad } = spill(r); return { pass: innerWidth === 1280 && r.right < 360 && !bad.length && textOk, right: r.right, bad, text }; }
  // under touch: inside the layout's box, one row; the next-tier line is
  // hidden, and only the hit count may give way
  const { bad, gone } = spill({ left: B.x, right: B.x + B.w, top: B.y, bottom: B.y + B.h });
  const c = { box: Math.abs(r.left - B.x) <= 1 && Math.abs(r.top - B.y) <= 1 && Math.abs(r.width - B.w) <= 1 && Math.abs(r.height - B.h) <= 1,
    fit: !bad.length, onlyHits: gone.every((g) => g === "ht" || g === "comboN"), next: !shows("comboNext"), label: !el("score").querySelector(".l").getClientRects().length,
    seen: !gone.includes("scoreV") && !gone.includes("comboX"), text: textOk };
  // with room, as at 12,345 and x8, the hit count shows
  Object.assign(G.run, { score: 12345, tier: 3, hits: DF.tierNeed(4, 3) }); frames(40);
  const small = spill({ left: B.x, right: B.x + B.w, top: B.y, bottom: B.y + B.h });
  c.hits = !small.bad.length && !small.gone.length && shows("comboN");
  return { pass: Object.values(c).every(Boolean), ...c, bad, gone, small, w: B.w, text };`),
  step("under touch the ally follows in the row", `
  if (!tbox()) return { pass: true, skip: "not touch" };
  // a co-op score: the ally's follows the player's score, multiplier and hit
  // count in the same row. When the row is short of room it gives way in
  // order, the hit count, then the ally's multiplier, then the word ALLY,
  // and never past the box's right edge; the two scores and the player's
  // multiplier always stay
  const B = tbox(), out = {};
  const cases = [[12345, 3, "8,420", 1], [1234567, 3, "8,420", 1], [1234567, 3, "1,234,567", 5], [12345678, 7, "12,345,678", 7]];
  for (const [score, tier, av, at] of cases) out[score + "/" + av] = allyRow(B, score, tier, av, at);
  // on a box 210 px wide or more everything shows at 12,345 beside 8,420
  const all = B.w < 210 || !out["12345/8,420"].gone.length;
  const ok = (o) => o.fit && o.row && o.order && o.own && !o.gone.includes("allyV");
  return { pass: all && Object.values(out).every(ok), w: B.w, all, out };`),
  step("under touch on the smallest screens the score sits beside the vitals", `
  if (!tbox()) return { pass: true, skip: "not touch" };
  return (async () => {
    const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // the window cannot be resized in fullscreen; leaving it pauses, and fresh plays again
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (e) {} await new Promise((r) => setTimeout(r, 150)); }
    const w0 = innerWidth, h0 = innerHeight, f0 = DF.TOUCH.fakeInsets;
    // the size and insets come back even if a check throws
    try {
      DF.TOUCH.fakeInsets = { l: 24, r: 24, t: 0, b: 0 }; await __viewport(498, 280); await draw(); await draw(); DF.TOUCH.relayout(); await draw();
      const L = DF.TOUCH.layout, B = L.score, v = L.vitals;
      fresh(); DF.show("play"); hit(pay()[0], 0.5, 1); Object.assign(G.run, { score: 12345678, tier: 7, hits: DF.tierNeed(4, 7), meter: 1 }); frames(40);
      const r = el("score").getBoundingClientRect(), { bad, gone } = spill({ left: B.x, right: B.x + B.w, top: B.y, bottom: B.y + B.h });
      const c = { side: B.y === v.y && B.x > v.x + v.w && L.boss.y > v.y, box: Math.abs(r.left - B.x) <= 1 && Math.abs(r.top - B.y) <= 1 && Math.abs(r.width - B.w) <= 1,
        hits: !shows("comboN"), fit: !bad.length && !gone.length, seen: shows("scoreV") && shows("comboX") };
      // in co-op at the worst case: here the ally's score may give way too,
      // last, but the player's score and multiplier stay whole
      const coop = allyRow(B, 12345678, 7, "12,345,678", 7), small = allyRow(B, 12345, 3, "8,420", 1);
      c.coop = coop.fit && coop.row && coop.order && coop.own;
      c.small = small.fit && small.row && small.order && small.own;
      return { pass: Object.values(c).every(Boolean), ...c, B, bad, gone, coop, small };
    } finally {
      DF.TOUCH.fakeInsets = f0; await __viewport(w0, h0); await draw(); await draw(); DF.TOUCH.relayout(); await draw();
    }
  })();`),
  step("the win screen names the score", `
  fresh(); Object.assign(G.run, { score: 12345678, best: 7 }); DF.show("win"); const t = el("winStats").textContent; DF.show("play");
  const i = t.indexOf("Score 12,345,678"), j = t.indexOf("Best \\u00d7128");
  return { pass: i >= 0 && j > i, t };`),
  // shots, for looking at: a tier up to x4 0.1 s in, a break 0.25 s in, and a
  // combo at x8 at rest. The HUD runs for the time the animation is frozen at.
  { ...step("shot: tier up", `
  fresh(); DF.show("play"); frames(1); const es = pay(); for (let i = 1; i <= 12; i++) hit(es[i % es.length], 0.5, i);
  frames(6); const on = fxOn().join(); freeze(100); return { pass: on === "up" && G.run.tier === 2 };`), wait: 700, shot: "t33-tierup" },
  { ...step("shot: break", `
  const p = fresh(); DF.show("play"); frames(1); const es = pay(); for (let i = 1; i <= 12; i++) hit(es[i % es.length], 0.5, i);
  frames(60); p.iframe = 0; DF.hurtPlayer(5, null, { dmg: 5, px: p.x, pz: p.z + 1 }); frames(15);
  const on = fxOn().join(); freeze(250); return { pass: on === "brk" };`), wait: 700, shot: "t33-break" },
  { ...step("shot: combo", `
  climb("assassin", 33); DF.show("play"); G.run.meter = 0.6; frames(60); const on = fxOn().join(); freeze(0);
  return { pass: on === "" && G.run.tier === 3 && cl().contains("show") };`), wait: 700, shot: "t33-combo" },
  step("thaw", `return { pass: !DF.HUD.held };`),
];
