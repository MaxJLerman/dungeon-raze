// The Pale Mother's bad trip (docs/notes/grove.md "The bad trip", rendering.md "The bad trip",
// d-enemies.md "The Pale Mother"): the base by her stage, a burst's spike and its fade, the fade on
// leaving, her death and a death; figures drawn bigger on screen only, the player drawn true, false
// shapes at the edges and never targets, reduced motion, the hall and the main menu drawn with no
// trip, god mode. Run with: SCRIPT=$PWD/frontend/tests/t42.mjs node frontend/test.mjs smoke (and DEVICE=iphone-se).
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
const astep = (name, body) => ({ name, eval: `(async () => { const { G, cam } = DF; G.manual = true; ${body} })()` });

// Grove 5, the Fighter, the Pale Mother alone in her heart glade, the player 8 m from her in it;
// keys up, no blots, no clouds, no trip. keep() tops health and stamina up; wake() wakes her
// through her alert; stage(n) puts her in stage n past its roar, her cooldown held out, and lets
// the base settle; attack(kind) winds one attack of hers up by hand and runs it to the end of its
// act, the player held where they stand. frame() waits for a real frame; log(fn) records what
// each R.drawNode and R.drawWorld of the next frame drew with (R.tripV, the trip's last values).
const mom = (name, body, mk = astep) => mk(name, `DF.setClass("fighter"); DF.setRM(false); DF.newRun(5, "grove"); DF.show("play"); G.state = "play";
  const p = G.player, w = G.world, B = w.boss; G.blots = []; G.clouds = []; G.projs = []; p.lock = null;
  for (const k in DF.keys) DF.keys[k] = false;
  const e = DF.motherOf(); if (!e) return { pass: false, why: "no mother" };
  G.enemies = [e];
  const keep = () => { p.hp = p.maxHp; p.posture = 0; };
  const spot = (d, a0 = e.yaw) => { for (let k = 0; k < 64; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d;
      if (w.fieldAt(x, z) >= 1.2 && w.los(e.x, e.z, x, z)) { p.x = x; p.z = z; p.state = "free"; p.iframe = 0; p.vx = p.vz = 0; return { x, z, a }; } } return null; };
  if (!spot(8)) return { pass: false, why: "no floor 8 m from her" };
  DF.sim(1 / 60);
  // (her cooldown held out, so no attack of hers starts before a step means it to)
  const wake = () => { DF.alertE(e, true); DF.sim(0.5, () => { keep(); e.cd = 99; }); };
  const stage = (n, secs = 3) => { DF.motherStage(n); DF.sim(secs, () => { keep(); e.cd = 99; }); };
  const attack = (kind) => { G.blots = []; G.trip.spike = 0; keep(); p.state = "free"; p.iframe = 0; G.grabGrace = 0;
    const x = p.x, z = p.z; e.aware = true; e.atk = e.def.atks[kind]; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false;
    let acted = false;
    DF.sim(4, () => { p.posture = 0; p.x = x; p.z = z; if (e.state === "act") acted = true; else if (acted) return false; });
    return { acted, hurt: p.hp < p.maxHp, spike: G.trip.spike }; };
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const log = async (n = 1) => { const R = DF.R, dn = R.drawNode, dw = R.drawWorld, out = [];
    R.drawNode = function (root, rim) { out.push({ root, k: R.tripV.k, hue: R.tripV.hue, dark: R.tripV.dark, s: root.s.slice() }); return dn.apply(this, arguments); };
    R.drawWorld = function () { out.push({ world: true, k: R.tripV.k, hue: R.tripV.hue, dark: R.tripV.dark }); return dw.apply(this, arguments); };
    try { for (let i = 0; i < n; i++) { out.length = 0; await frame(); } } finally { R.drawNode = dn; R.drawWorld = dw; } return out; };
  try { ${body} } finally { for (const k in DF.keys) DF.keys[k] = false; DF.DEV.god = false; }`);

// A spore puffer d m ahead of the player on open floor at the Grove's start, unaware, the only
// enemy; the camera behind the player. In mom's scope (the mother is dropped from G.enemies).
const puffer = `const at = (d) => { for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (w.fieldAt(x, z) >= 1.5 && w.los(p.x, p.z, x, z)) return { x, z, a }; } return null; };
  const n0 = w.nodes[0]; p.x = n0.x; p.z = n0.z; p.state = "free"; p.vx = p.vz = 0;
  const q0 = at(5); if (!q0) return { pass: false, why: "no floor 5 m from the start" };
  const f = DF.makeEnemy({ type: "puffer", x: q0.x, z: q0.z, yaw: q0.a + Math.PI, node: -1 }); G.enemies = [f];
  p.yaw = q0.a; cam.yaw = q0.a; cam.pitch = 0.3; cam.px = p.x; cam.pz = p.z; cam.cd = DF.cam.dist;
  const place = (d) => { f.x = p.x + Math.sin(p.yaw) * d; f.z = p.z + Math.cos(p.yaw) * d; f.vx = f.vz = 0; f.state = "idle"; f.aware = false; f.hp = f.def.hp; f.t = 0; };
  // one step at a spike of s, the puffer held where it stood and from attacking
  const trip = (s) => { const x = f.x, z = f.z; G.trip.spike = s; f.cd = 99; DF.sim(1 / 60, keep); f.x = x; f.z = z; };`;

// For the shots: the player d m from her and the camera behind them looking at her at the
// given pitch, on the first heading from her facing where both stand in the open and no stalk,
// tall cap or curtain is near the camera's line to her (again: the same heading, kept)
const view = `const tall = [...w.stalks, ...w.props.filter((q) => q.kind === "tall" || q.kind === "curtain")];
  const segD = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t); };
  let va = null; const off = 0.22;
  const view = (d, pitch, again) => { for (let k = 0; k < 64; k++) { const a = again && va !== null ? va : e.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1,
      P = { x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d }, D = DF.cam.dist * Math.cos(pitch), C = { x: P.x + Math.sin(a + off) * D, z: P.z + Math.cos(a + off) * D };
      if (!again && (w.fieldAt(P.x, P.z) < 1.5 || w.fieldAt(C.x, C.z) < 1 || !w.los(C.x, C.z, e.x, e.z) || !w.los(C.x, C.z, P.x, P.z)
        || tall.some((q) => (segD(q, C, e) < q.r + 0.7 && Math.hypot(q.x - e.x, q.z - e.z) > e.r + q.r + 0.5) || segD(q, C, P) < q.r + 0.7))) continue;
      va = a; p.x = P.x; p.z = P.z; p.yaw = a + Math.PI; p.lock = null; cam.yaw = a + off + Math.PI; cam.pitch = pitch; cam.px = p.x; cam.pz = p.z; cam.cd = DF.cam.dist; return true; } return false; };
  // a few tenths of a second of her fight with real frames between, so false shapes come and go
  const settle = async (n, each) => { for (let i = 0; i < n; i++) { DF.sim(0.1, () => { keep(); e.cd = 99; if (each) each(); }); view(9, 0.05, true); await frame(); } };`;

// a stage's shot: her in stage n, the base settled, a few false shapes about
const stageShot = (n) => ({
  ...mom(`shot: stage ${n}`, `${view} if (!view(9, 0.05)) return { pass: false, why: "no clear view" };
    wake(); stage(${n}); G.trip.spike = 0; await settle(12, () => { G.trip.spike = 0; });
    return { pass: Math.abs(G.trip.base - DF.MOTHER.tripBase[${n}]) < 1e-9 && e.phase === ${n}, base: G.trip.base, k: G.trip.k, ghosts: DF.tripGhosts.length };`),
  wait: 600,
  shot: `t42-stage${n}`,
});

const steps = [
  mom("the base steps with her stage", `
    // out of her chamber, nothing; awake in it, each stage's base
    const n0 = w.nodes[0], back = { x: p.x, z: p.z }; p.x = n0.x; p.z = n0.z; DF.sim(1, keep); const asleep = G.trip.base; p.x = back.x; p.z = back.z; DF.sim(1 / 60, keep);
    wake(); const got = [];
    for (const n of [1, 2, 3, 4]) { stage(n); got.push(G.trip.base); }
    const want = DF.MOTHER.tripBase, ok = got.every((b, i) => Math.abs(b - want[i + 1]) < 1e-9);
    return { pass: asleep === 0 && ok && JSON.stringify(want) === "[0,0.15,0.35,0.55,0.75]" && Math.abs(G.trip.k - 0.75) < 1e-9 && G.inBoss, asleep, got, k: G.trip.k };`, step),
  mom("a burst spikes it and it fades", `
    wake(); stage(1); spot(6); const r = attack("burst"), hit = r.acted && r.hurt && Math.abs(r.spike - 0.4) < 0.01;
    G.trip.spike = 0; DF.tripSpike(); const plain = G.trip.spike;
    DF.sim(4 + 2 / 60, () => { keep(); e.cd = 99; }); const after = G.trip.spike;
    stage(4); DF.tripSpike(); DF.tripSpike(); DF.tripUpdate(0);
    return { pass: hit && plain === 0.4 && after === 0 && G.trip.k === 1 && DF.tripAmount() === 1 && G.trip.spike === 0.25, r, plain, after, k: G.trip.k, spike: G.trip.spike };`, step),
  mom("it fades on leaving, her death and a death", `
    // each from stage 4 with a spike on top (k 1): the seconds until k is 0. A death puts a fresh
    // mother in G.enemies (respawn), so high() reads her anew
    const high = () => { const m = DF.motherOf(); spot(8); DF.alertE(m, true); DF.sim(0.5, () => { keep(); m.cd = 99; }); DF.motherStage(4); DF.sim(3, () => { keep(); m.cd = 99; }); DF.tripSpike(); DF.tripUpdate(0); return G.trip.k === 1; };
    const until = (each) => { let n = 0; DF.sim(3, () => { keep(); if (each) each(); if (G.trip.k === 0) return false; n++; }); return G.trip.k === 0 ? n / 60 : -1; };
    const c = {};
    c.high1 = high(); const n0 = w.nodes[0]; p.x = n0.x; p.z = n0.z; c.leave = until(() => { p.x = n0.x; p.z = n0.z; });
    c.high2 = high(); DF.playerDie(); DF.sim(0.2); DF.respawn(); G.state = "play"; c.respawn = G.trip.k === 0 && G.trip.base === 0 && G.trip.spike === 0;
    G.enemies = [DF.motherOf()]; c.high3 = high(); DF.kill(DF.motherOf()); c.death = until();
    // nothing of this left in the store, nor recorded when the next step leaves the run
    G.bossDead = false; DF.resetCleared(); DF.runsDrop();
    const ok = c.high1 && c.high2 && c.high3 && c.leave >= 0 && c.leave <= 2 + 1 / 60 && c.death >= 0 && c.death <= 2 + 1 / 60 && c.respawn;
    return { pass: ok, ...c };`, step),
  mom("figures grow on screen only", `${puffer}
    // the same frame twice: k 0, then k 1 (a spike of 1); what the puffer's root was drawn at,
    // its name tag's place, and its true size
    f.aware = true; trip(0); await log(6);
    const tag = () => { const d = [...document.querySelectorAll("#ebars .eb")].find((x) => x.style.display === "block"); return d ? (d.style.transform.match(/-?[\\d.]+/g) || []).map(Number) : null; };
    const sc = f.fig.o.sc, at0 = (await log()).find((o) => o.root === f.fig.root), tag0 = tag();
    trip(1); await frame(); const at1 = (await log()).find((o) => o.root === f.fig.root), tag1 = tag();
    const k1 = G.trip.k, grow = at1 && at1.s[0] / sc, s0 = at0 && at0.s[0] / sc;
    const restored = f.fig.root.s.every((v) => v === sc) && f.fig.o.sc === sc;
    // the Fighter's light attack, the player pinned: a puffer at its true reach is hit, one at
    // 1.3 times its radius past the reach (drawn inside the bigger figure) is not
    // (each swing from rest, the puffer out of reach until the move is known, then at dist(move))
    const moves = [];
    const swing = (dist) => { DF.sim(1.5, keep); place(9); p.state = "free"; const x = p.x, z = p.z, yaw = p.yaw; trip(1); f.hp = f.def.hp;
      DF.taps[DF.BIND.light] = true; DF.sim(1 / 60, keep); const m = DF.MOVES[p.move], d = dist(m); moves.push(p.move);
      DF.sim(0.6, () => { keep(); p.x = x; p.z = z; p.vx = p.vz = 0; G.trip.spike = 1; f.x = x + Math.sin(yaw) * d; f.z = z + Math.cos(yaw) * d; });
      return f.hp < f.def.hp; };
    const near = swing((m) => m.range + f.r - 0.1), far = swing((m) => m.range + f.r * 1.3), m = DF.MOVES[moves[0]];
    const c = { s0: Math.abs(s0 - 1) < 1e-9, grow: grow >= 1 + 0.4 * k1 * 0.7 - 1e-6 && grow <= 1 + 0.4 * k1 + 1e-6 && grow > 1.25, restored,
      tag: !!tag0 && !!tag1 && tag0.length === 2 && Math.abs(tag0[0] - tag1[0]) < 0.6 && Math.abs(tag0[1] - tag1[1]) < 0.6, near, far: !far, k1: k1 > 0.99 };
    return { pass: Object.values(c).every((v) => v === true), ...c, sc, s0, grow, k1, tag0, tag1, range: m.range, r: f.r };`),
  mom("the player is drawn true", `${puffer}
    f.aware = true; trip(1); const got = await log(2);
    const pl = got.find((o) => o.root === p.fig.root), en = got.find((o) => o.root === f.fig.root), wo = got.find((o) => o.world), k = G.trip.k;
    const c = { player: !!pl && pl.k === 0 && pl.hue === 0 && pl.dark === 0, enemy: !!en && en.k === k && Math.abs(en.dark - 0.45 * k) < 1e-9 && en.hue > 0,
      world: !!wo && wo.k === k && wo.dark === 0 && wo.hue === en.hue };
    return { pass: Object.values(c).every((v) => v === true), ...c, pl: pl && { k: pl.k, hue: pl.hue, dark: pl.dark }, en: en && { k: en.k, hue: en.hue, dark: en.dark }, wo, k };`),
  mom("a hidden lurkcap is drawn as the caps are", `${puffer}
    // a lurkcap hidden among the caps 6 m off is drawn at k 1 as the world is (its hue turned, never
    // darker or larger), so the trip does not give it away; shown, it is drawn as any enemy
    const q = at(6); if (!q) return { pass: false, why: "no floor 6 m from the start" };
    const L = DF.makeEnemy({ type: "lurkcap", x: q.x, z: q.z, yaw: q.a + Math.PI, node: -1 }); L.hidden = true; G.enemies = [f, L];
    f.aware = true; trip(1); const sc = L.fig.o.sc; let got = await log(2);
    const hid = got.find((o) => o.root === L.fig.root), en = got.find((o) => o.root === f.fig.root), wo = got.find((o) => o.world), k = G.trip.k;
    L.hidden = false; trip(1); got = await log(2); const shown = got.find((o) => o.root === L.fig.root);
    const c = { k: k > 0.99, hidden: !!hid && !!wo && hid.dark === 0 && hid.k === wo.k && hid.hue === wo.hue && hid.s.every((v) => Math.abs(v - sc) < 1e-9),
      enemy: !!en && Math.abs(en.dark - 0.45 * k) < 1e-9, shown: !!shown && Math.abs(shown.dark - 0.45 * G.trip.k) < 1e-9 && shown.s[0] / sc > 1.25 };
    return { pass: Object.values(c).every((v) => v === true), ...c, hid: hid && { k: hid.k, hue: hid.hue, dark: hid.dark, s: hid.s[0] / sc }, shown: shown && { dark: shown.dark, s: shown.s[0] / sc } };`),
  mom("false shapes stay at the edges and are never targets", `${puffer}
    // Review Focus 4: 10 s at k 1 with real frames, the puffer ahead to lock on to
    f.aware = true; f.cd = 99; trip(1); const cv = document.getElementById("c"), seen = new Set(); const bad = []; let most = 0, locks = 0, lockBad = 0, inEnemies = 0;
    for (let i = 0; i < 100; i++) {
      DF.sim(0.1, () => { keep(); G.trip.spike = 1; f.cd = 99; f.state = "idle"; f.aware = false; });
      await frame();
      const gs = DF.tripGhosts; most = Math.max(most, gs.length);
      for (const g of gs) { seen.add(g); if (G.enemies.includes(g)) inEnemies++;
        // its point 1 m up, and 1 m to each side across the view: all out of the middle third, on one side
        const R = DF.R, us = [0, -1, 1].map((k) => R.toScreen(g.x + R.cam.rx * k, 1, g.z + R.cam.rz * k)).map((q) => q && q[0] / cv.clientWidth);
        if (us.some((u) => u === null) || !us.every((u) => (u - 0.5) * Math.sign(us[0] - 0.5) > 1 / 6)) bad.push(us); }
      const L = DF.pickLock(); if (L) { locks++; if (!G.enemies.includes(L) || gs.includes(L)) lockBad++; }
    }
    // the minimap with false shapes about, and with none: the same pixels
    const map = () => { const c = document.getElementById("map"); return Array.from(c.getContext("2d").getImageData(0, 0, c.width, c.height).data).join(","); };
    const pause = () => new Promise((r) => setTimeout(r, 300));
    const had = DF.tripGhosts.length; await pause(); await frame(); const withG = map();
    G.trip.spike = 0; DF.sim(1 / 60, keep); await frame(); const none = DF.tripGhosts.length; await pause(); await frame(); const without = map();
    const c = { spawned: seen.size >= 3, most: most <= 3 && most > 0, edges: bad.length === 0, enemies: inEnemies === 0 && G.enemies.length === 1, locks: locks > 0 && lockBad === 0,
      map: had > 0 && none === 0 && withG === without };
    return { pass: Object.values(c).every((v) => v === true), ...c, seen: seen.size, most, bad: bad.slice(0, 5), locks, lockBad, had };`),
  mom("reduced motion's trip", `${puffer}
    DF.setRM(true); f.aware = true; trip(1); let ghosts = 0; const hues = [], grows = [];
    for (let i = 0; i < 30; i++) { DF.sim(0.1, () => { keep(); G.trip.spike = 1; f.cd = 99; f.state = "idle"; });
      const got = await log(); ghosts = Math.max(ghosts, DF.tripGhosts.length); const en = got.find((o) => o.root === f.fig.root);
      if (en) { hues.push(en.hue); grows.push(en.s[0] / f.fig.o.sc); } }
    const flat = (a) => a.length === 30 && a.every((v) => Math.abs(v - a[0]) < 1e-9), k = G.trip.k;
    const c = { ghosts: ghosts === 0, hue: flat(hues) && Math.abs(hues[0] - 0.9) < 1e-9, grow: flat(grows) && Math.abs(grows[0] - (1 + 0.4 * k)) < 1e-6 };
    return { pass: Object.values(c).every((v) => v === true), ...c, hues: hues.slice(0, 3), grows: grows.slice(0, 3), k };`),
  mom("the hall and the menu draw no trip", `
    // Review Focus 2: k 1 and the player swallowed, then out to the hall, and again to the main menu
    const ring = () => document.getElementById("swallow");
    const most = (got) => Math.max(...got.map((o) => o.k));
    const held = async () => { wake(); stage(3); spot(6); attack("swallow"); if (p.state !== "held") return false; G.trip.spike = 1; DF.sim(1, () => { keep(); e.cd = 99; G.trip.spike = 1; });
      const got = await log(2); return p.state === "held" && !ring().hidden && most(got) > 0.99; };
    const c = {};
    c.held1 = await held(); DF.enterHub(); G.state = "play"; let got = await log(); c.hall = got.length > 0 && most(got) === 0 && ring().hidden && G.zone === "hub";
    DF.newRun(5, "grove"); DF.show("play"); G.state = "play";
    { const m = DF.motherOf(); G.enemies = [m]; }
    const p2 = G.player, m2 = DF.motherOf();
    // the same set-up in the fresh run (mom's names are bound to the first)
    c.held2 = await (async () => { const a = m2.yaw; p2.x = m2.x + Math.sin(a) * 6; p2.z = m2.z + Math.cos(a) * 6; DF.sim(1 / 60); DF.alertE(m2, true); DF.sim(0.5, () => { m2.cd = 99; });
      DF.motherStage(3); DF.sim(3, () => { p2.hp = p2.maxHp; m2.cd = 99; }); p2.state = "free"; p2.iframe = 0; G.grabGrace = 0; const x = p2.x, z = p2.z;
      m2.atk = m2.def.atks.swallow; m2.state = "wind"; m2.t = 0; m2.cd = 99; m2.hitDone = false; let acted = false;
      DF.sim(4, () => { p2.hp = p2.maxHp; p2.x = x; p2.z = z; if (m2.state === "act") acted = true; else if (acted) return false; });
      G.trip.spike = 1; DF.sim(1, () => { p2.hp = p2.maxHp; m2.cd = 99; G.trip.spike = 1; }); const got = await log(2); return p2.state === "held" && !ring().hidden && most(got) > 0.99; })();
    DF.toTitle(); got = await log(); c.title = got.length > 0 && most(got) === 0 && ring().hidden && G.state === "title";
    DF.show("play"); G.state = "play";
    return { pass: Object.values(c).every((v) => v === true), ...c };`),
  mom("god mode takes no spike", `
    wake(); stage(1); spot(6); G.trip.spike = 0; DF.DEV.god = true; DF.tripSpike(); const plain = G.trip.spike; const r = attack("burst");
    return { pass: plain === 0 && r.acted && G.trip.spike === 0, plain, r };`, step),
  // ---- the look ----
  stageShot(1),
  stageShot(2),
  stageShot(3),
  stageShot(4),
  {
    ...mom("shot: a burst's spike", `${view} if (!view(9, 0.05)) return { pass: false, why: "no clear view" };
      wake(); stage(2); DF.tripSpike(); await settle(8);
      return { pass: G.trip.spike > 0.3 && G.trip.k > 0.6, k: G.trip.k, ghosts: DF.tripGhosts.length };`),
    wait: 600,
    shot: "t42-spike",
  },
  {
    ...mom("shot: reduced motion", `${view} if (!view(9, 0.05)) return { pass: false, why: "no clear view" };
      wake(); stage(4); DF.setRM(true); await settle(8, () => { G.trip.spike = 1; });
      // held on for the shot; the next step turns it off
      DF.setRM(true); DF.tripUpdate(0); return { pass: G.trip.k === 1 && DF.tripGhosts.length === 0, k: G.trip.k };`),
    wait: 600,
    shot: "t42-rm",
  },
  step("reduced motion off", `DF.setRM(false); return { pass: G.rm === false };`),
];
// a phone at k 1: the HUD, the controls and the player's figure drawn true
if (process.env.DEVICE)
  steps.push({
    ...mom("shot: the phone at k 1", `${view} if (!view(9, 0.05)) return { pass: false, why: "no clear view" };
      wake(); stage(4); await settle(12, () => { G.trip.spike = 1; }); DF.tripUpdate(0);
      return { pass: G.trip.k === 1, k: G.trip.k, ghosts: DF.tripGhosts.length };`),
    wait: 600,
    shot: "t42-phone",
  });
export default steps;
