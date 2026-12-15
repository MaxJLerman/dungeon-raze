// The Pale Mother's fight (docs/notes/grove.md, d-enemies.md "The Pale Mother", enemies.md
// "The boss", player.md holds). The shared boss pieces (a boss's own roar line, stage timing and
// light) and a hold's press and limit; then her: her place, her marks and roar, her burst and
// sweep, leaving, her death and the exit. Run with: SCRIPT=$PWD/frontend/tests/t41.mjs node frontend/test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
const astep = (name, body) => ({ name, eval: `(async () => { const { G, cam } = DF; G.manual = true; ${body} })()` });
// cave 99, the Fighter, one boss-type enemy of the given kind 3 m from the player
const boss = (name, body) => step(name, `DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
  const p = G.player; for (const k in DF.keys) DF.keys[k] = false;
  const mk = (extra) => { const e = DF.makeEnemy({ type: "warden", x: p.x + 3, z: p.z, yaw: Math.PI / 2, node: -1 }); G.enemies = [e]; e.aware = true;
    if (extra) e.def = Object.assign(Object.create(DF.EDEF.warden), extra); return e; };
  ${body}`);
// a husk standing in for a holder (it has no hook for "hold", so only the player's side runs)
const held = (name, body) => step(name, `DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
  const p = G.player; for (const k in DF.keys) DF.keys[k] = false; G.enemies = [];
  const e = DF.makeEnemy({ type: "husk", x: p.x + 3, z: p.z, yaw: 0, node: -1 }); G.enemies = [e];
  // takes the hold with these options, runs until it ends (a press of dodge every \`every\` s if given);
  // the time it lasted in steps, or -1 if it never began
  const run = (o, every = 0, cap = 8) => { p.state = "free"; p.hold = null; p.iframe = 0; G.grabGrace = 0; e.state = "hold"; e.t = 0;
    if (!DF.grabPlayer(e, { dps: 0, tx: p.x, tz: p.z, speed: 0, ...o })) return -1;
    let n = 0; DF.sim(cap, () => { p.hp = p.maxHp; e.state = "hold"; n++; if (every && n % Math.round(every * 60) === 0) DF.taps[DF.BIND.dodge] = true; if (p.state !== "held") return false; });
    DF.taps[DF.BIND.dodge] = false; return n / 60; };
  ${body}`);

// Grove 5 (or seed), the Fighter, the Pale Mother alone in her heart glade, the player in it;
// keys up, no blots, no clouds. spot(d) puts the player d m from her on the first heading from
// her facing with open floor and a clear line to her; keep() tops health and stamina up.
const mom = (name, body, seed = 5, mk = step) => mk(name, `DF.setClass("fighter"); DF.newRun(${seed}, "grove"); DF.show("play"); G.state = "play";
  const p = G.player, w = G.world, B = w.boss; G.blots = []; G.clouds = []; G.projs = []; p.lock = null;
  for (const k in DF.keys) DF.keys[k] = false;
  const e = DF.motherOf(); if (!e) return { pass: false, why: "no mother" };
  G.enemies = [e];
  const keep = () => { p.hp = p.maxHp; p.posture = 0; };
  const spot = (d, a0 = e.yaw) => { for (let k = 0; k < 64; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d;
      if (w.fieldAt(x, z) >= 1.2 && w.los(e.x, e.z, x, z)) { p.x = x; p.z = z; p.state = "free"; p.iframe = 0; p.vx = p.vz = 0; return { x, z, a }; } } return null; };
  if (!spot(8)) return { pass: false, why: "no floor 8 m from her" };
  DF.sim(1 / 60);
  // she wakes and stands through her alert into the fight
  const wake = () => { DF.alertE(e, true); DF.sim(0.5, keep); };
  // one attack wound up by hand and run to the end of its act, the player held where they
  // stand; a dodge pressed at \`dodge\` s into the act. What it did to the player.
  const attack = (kind, o = {}) => { G.blots = []; G.trip.spike = 0; keep(); p.state = "free"; p.iframe = 0; p.lock = o.lock || null; G.grabGrace = 0;
    const x = p.x, z = p.z; e.aware = true; e.atk = e.def.atks[kind]; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false;
    let acted = false, dodged = false;
    DF.sim(4, () => { p.posture = 0; if (!dodged && !o.free) { p.x = x; p.z = z; }
      if (o.guard) { DF.keys[DF.BIND.guard] = true; p.yaw = Math.atan2(e.x - p.x, e.z - p.z); }
      if (o.dodge !== undefined && !dodged && e.state === "act" && e.t >= o.dodge) { DF.taps[DF.BIND.dodge] = true; dodged = true; }
      if (e.state === "act") acted = true; else if (acted) return false; });
    DF.keys[DF.BIND.guard] = false;
    return { acted, dodged, hurt: p.hp < p.maxHp, hp: p.hp, blots: G.blots.length, spike: G.trip.spike, guard: p.state }; };
  try { ${body} } finally { for (const k in DF.keys) DF.keys[k] = false; }`);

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
      va = a; p.x = P.x; p.z = P.z; p.yaw = a + Math.PI; p.lock = null; cam.yaw = a + off + Math.PI; cam.pitch = pitch; cam.px = p.x; cam.pz = p.z; cam.cd = DF.cam.dist; return true; } return false; };`;

// Her growths and the swallow, inside mom: mine() her living growths; stage(n) puts her in stage n
// past its roar with her cooldown held out; raise() runs her grow act once by hand; growth(type)
// one rising growth of that type alone with her (raised until one comes: the type is drawn by
// weight); before(g, d) the player d m in front of g, g facing them; hold(each) runs the hold
// to its end, the steps it lasted
const brood = `const mine = () => G.enemies.filter((o) => o.mom === e && o.grown && !o.dead);
  const stage = (n) => { wake(); DF.motherStage(n); DF.sim(1.2, () => { keep(); e.cd = 99; }); };
  const raise = () => { e.atk = e.def.atks.grow; e.state = "act"; e.t = 0; e.hitDone = false; e.cd = 99; DF.sim(1 / 60, keep); return mine(); };
  const growth = (type) => { for (let k = 0; k < 40; k++) { const g = raise().find((o) => o.type === type && o.rise > 0);
      if (g) { G.enemies = G.enemies.filter((o) => o === e || o === g); return g; } DF.motherWither(e); } return null; };
  const before = (g, d) => { for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d;
      if (w.fieldAt(x, z) >= 1 && w.los(g.x, g.z, x, z) && Math.hypot(x - e.x, z - e.z) > e.r + 2) { p.x = x; p.z = z; p.vx = p.vz = 0; p.state = "free"; g.yaw = Math.atan2(x - g.x, z - g.z); return true; } } return false; };
  const hold = (each) => { let n = 0; DF.sim(8, () => { p.posture = 0; e.cd = 99; if (p.state !== "held") return false; n++; if (each) each(n); }); return n; };
  const ring = () => document.getElementById("swallow");
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));`;

// Her root lanes, inside mom (after brood): dirs(yaw) forward, back, right and left as the camera
// at yaw sees them; laneRun(yaw, each) winds her lanes up by hand at the player's spot with the
// camera at yaw (unless yaw is null) and runs from the wind-up's start until her lanes are all gone,
// each(i) on every step (false stops it); the lanes it made, in order. head(l) a lane's head now;
// reach(l, P) whether its head comes within its hit of P; count(secs, at) the wind-ups of each
// kind over secs of her own fight, god mode on, the player pinned where they stand and her
// choices drawn from a seeded Math.random (so the counts are the same each run)
const lanes = `const dirs = (yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw); return [[s, c], [-s, -c], [-c, s], [c, -s]]; };
  const made = [];
  const laneRun = (yaw, each) => { keep(); p.state = "free"; p.iframe = 0; p.kx = p.kz = p.vx = p.vz = 0; G.grabGrace = 0; if (yaw !== null) cam.yaw = yaw; e.aware = true; G.lanes = [];
    e.atk = e.def.atks.lanes; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false; made.length = 0; let went = false;
    DF.sim(8, (i) => { e.cd = 99; p.posture = 0; for (const l of G.lanes) if (!made.includes(l)) made.push(l);
      if (G.lanes.length) went = true; else if (went && !(e.lane2 > 0)) return false; if (each && each(i) === false) return false; });
    return made.slice(); };
  const head = (l) => { const d = Math.min(l.s * l.t, l.len); return { x: l.x0 + l.dx * d, z: l.z0 + l.dz * d }; };
  const reach = (l, P) => Math.hypot(l.x0 + l.dx * l.len - P.x, l.z0 + l.dz * l.len - P.z) <= l.w / 2 + 0.4 + 1e-6;
  const count = (secs, at) => { const n = {}, rnd = Math.random; let sd = 12345; DF.DEV.god = true;
    Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    try { DF.sim(secs, () => { keep(); p.x = at.x; p.z = at.z; p.state = "free"; if (e.state === "wind" && e.t === 0 && e.atk) n[e.atk.kind] = (n[e.atk.kind] || 0) + 1; }); }
    finally { DF.DEV.god = false; Math.random = rnd; } return n; };`;

export default [
  boss("a boss's own roar line", `
    const roar = (e) => { G.msgs.length = 0; e.hp = e.def.hp * 0.52; DF.hitEnemy(e, e.def.hp * 0.07, 0, { src: "melee" });
      return { phase: e.phase, state: e.state, said: G.msgs.map((m) => m.text) }; };
    const own = roar(mk({ lines: { 2: "Test stirs" } }));
    const plain = roar(mk());
    const noLine = roar(mk({ lines: { 3: "Only the third" } }));
    return { pass: own.phase === 2 && own.state === "roar" && own.said.at(-1) === "Test stirs"
      && plain.said.at(-1) === "The Warden burns hotter" && noLine.said.at(-1) === "The Warden burns hotter", own, plain, noLine };`),
  boss("per-stage timing", `
    // the steps a wind-up of the boss's first attack lasts, in a given phase
    const wind = (e, ph) => { e.phase = ph; e.hp = e.def.hp * 0.2; e.atk = Object.values(e.def.atks)[0]; e.state = "wind"; e.t = 0; e.cd = 99;
      let n = 0; DF.sim(4, () => { p.hp = p.maxHp; n++; if (e.state !== "wind") return false; }); return { n: n / 60, w: e.atk.wind }; };
    const a = wind(mk({ stageTm: [1, 0.85, 0.72, 0.61] }), 3);
    const b = wind(mk({ stageTm: [1, 0.85, 0.72, 0.61] }), 4);
    const c = wind(mk(), 2);
    const d = wind(mk(), 1);
    const ok = (r, k) => Math.abs(r.n - r.w * k) <= 2 / 60;
    return { pass: ok(a, 0.72) && ok(b, 0.61) && ok(c, 0.85) && ok(d, 1), a, b, c, d };`),
  held("a hold's press and limit", `
    const none = run({ press: 0.175, limit: 5 });
    const some = run({ press: 0.175, limit: 5 }, 0.25);
    const plain = run({});
    const ok = (v, x) => Math.abs(v - x) <= 2 / 60;
    return { pass: ok(none, 5) && some >= 2.2 && some <= 3.2 && ok(plain, 2), none, some, plain };`),
  held("the Warden's co-op seize keeps its meaning", `
    const c = run({ max: 3, mash: () => false }, 0.25);
    const m = run({ max: 3, mash: () => false, press: 0.175, limit: 5 }, 0.25);
    const ok = (v, x) => Math.abs(v - x) <= 2 / 60;
    return { pass: ok(c, 3) && ok(m, 3), c, m };`),
  // ---- the Pale Mother ----
  step("she is in the heart and never moves", `
    const bad = [];
    for (const s of [1, 7, 99]) { const g = DF.genGrove(s), hn = g.nodes[g.heart.node], m = g.spawns.filter((q) => q.type === "mother");
      if (!(g.boss === hn && hn.kind === "heart" && m.length === 1 && m[0].x === hn.x && m[0].z === hn.z && m[0].node === hn.id && m[0].kind === "boss" && g.spawns[g.spawns.length - 1] === m[0]))
        bad.push([s, g.boss && g.boss.id, hn.id, m.length]); }
    return { pass: bad.length === 0, bad };`),
  mom("she stays rooted and turns slowly", `
    wake(); const x0 = e.x, z0 = e.z, B0 = { x: B.x, z: B.z }; let most = 0, prev = e.yaw, aware = true, a = Math.atan2(p.x - e.x, p.z - e.z);
    DF.sim(10, () => { keep(); a += 1.2 / 60; p.x = e.x + Math.sin(a) * 8; p.z = e.z + Math.cos(a) * 8; p.state = "free";
      most = Math.max(most, Math.abs(DF.angDiff(e.yaw, prev)) * 60); prev = e.yaw; if (!e.aware) aware = false; });
    most = Math.max(most, Math.abs(DF.angDiff(e.yaw, prev)) * 60);
    return { pass: e.x === x0 && e.z === z0 && x0 === B0.x && z0 === B0.z && most <= DF.MOTHER.turn + 1e-6 && most > 0.3 && aware && G.inBoss,
      moved: Math.hypot(e.x - x0, e.z - z0), most, aware, inBoss: G.inBoss };`),
  mom("D's table makes her 1125", `
    const d = DF.EDEF.mother;
    return { pass: e.hp === 1125 && e.def.hp === 1125 && d.hp === 900 && d.boss === true && d.arena === true && d.poise === 2 && d.name === "The Pale Mother" && d.fell === "THE PALE MOTHER FALLS"
      && JSON.stringify(d.marks) === "[0.75,0.5,0.25]" && d.stageTm.length === 4 && d.lines[2] === "Her brood stirs" && d.lines[3] === "The Pale Mother hungers" && d.lines[4] === "The roots wake"
      && JSON.stringify(d.light) === JSON.stringify(DF.MOTHER.light), hp: e.hp, def: e.def.hp };`),
  mom("the marks hold her health", `
    // Review Focus 5: four hits of 5000, each waiting out the roar: phases 2, 3, 4, then dead;
    // a plain hit and an execution alike, and no hit passes two marks
    const H = e.def.hp, M = e.def.marks, out = {};
    for (const src of ["melee", "exec"]) {
      DF.motherReset(e); keep(); wake(); const got = [];
      for (let k = 0; k < 4; k++) { const ph0 = e.phase; DF.hitEnemy(e, 5000, 0, { src, heavy: src === "exec" });
        got.push({ ph0, ph: e.phase, hp: +e.hp.toFixed(3), dead: e.dead, roar: e.state === "roar" });
        DF.sim(1.2, keep); }
      out[src] = got.every((r, k) => k < 3 ? r.ph === k + 2 && r.ph0 === k + 1 && Math.abs(r.hp - (H * M[k] - 0.01)) < 1e-3 && !r.dead && r.roar : r.dead) ? true : got;
      // revived for the next way of hitting
      Object.assign(e, { dead: false, gone: false, state: "idle" }); G.enemies = [e]; G.bossDead = false; G.gate = null;
    }
    return { pass: out.melee === true && out.exec === true, ...out };`),
  mom("no damage during her roar", `
    wake(); DF.hitEnemy(e, 5000); const roar = e.state === "roar", hp0 = e.hp;
    DF.hitEnemy(e, 50, 20, { src: "melee" }); const held = e.hp === hp0;
    DF.sim(1.2, keep); const after = e.state !== "roar"; DF.hitEnemy(e, 50, 0, { src: "melee" });
    return { pass: roar && held && after && e.hp < hp0, roar, held, after, hp: e.hp, hp0 };`),
  mom("each stage shortens her timing", `
    wake(); const a = e.def.atks.burst, out = [];
    for (const ph of [1, 2, 3, 4]) { e.phase = ph; e.atk = a; e.state = "wind"; e.t = 0; e.cd = 99; let n = 0;
      DF.sim(3, () => { keep(); n++; if (e.state !== "wind") return false; }); out.push(+(n / 60).toFixed(3)); }
    const want = [1, 0.85, 0.72, 0.61].map((k) => 1.0 * 0.9 * k);
    return { pass: a.wind === 0.9 && out.every((v, i) => Math.abs(v - want[i]) <= 2 / 60), out, want };`),
  mom("her wind-up's flash peaks as it ends, in each stage", `
    // the shared "lands now" flash over her vent (07_render.js) in a frame drawn on the wind-up's
    // last step, and with it at its very end: its k read back from the flash's alpha, (k - 0.8) * 4
    wake(); const R = DF.R, a = e.def.atks.burst, sc = e.fig.o.sc, out = {};
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const flash = async () => { const sp = R.sprite; let al = -1;
      R.sprite = function (x, y, z, s, r, g, b, A) { if (r === 1 && g === 0.95 && b === 0.7 && Math.abs(s - 1.6 * sc) < 1e-9) al = Math.max(al, A); return sp.apply(this, arguments); };
      try { await frame(); } finally { R.sprite = sp; } return al < 0 ? 0 : 0.8 + al / 4; };
    cam.px = p.x; cam.pz = p.z; await frame();
    for (const ph of [1, 2, 3, 4]) { e.phase = ph; e.atk = a; e.state = "wind"; e.t = 0; e.cd = 99; const wd = a.wind * e.def.stageTm[ph - 1];
      DF.sim(3, () => { keep(); e.cd = 99; if (e.t + 1 / 60 >= wd) return false; });
      const last = await flash(), want = e.t / wd; e.t = wd - 1e-9; const end = await flash();
      out[ph] = { wind: e.state === "wind", last: +last.toFixed(4), want: +want.toFixed(4), end: +end.toFixed(4),
        ok: e.state === "wind" && Math.abs(last - want) < 1e-6 && last > 1 - 1 / 60 / wd - 1e-6 && Math.abs(end - 1) < 1e-6 }; }
    return { pass: [1, 2, 3, 4].every((ph) => out[ph].ok), ...out };`, 5, astep),
  mom("spore burst: hit, guard, dodge, stalk", `
    wake(); const c = {};
    spot(8); const hit = attack("burst"); c.hit = hit.acted && hit.hurt && hit.blots >= 1 && hit.spike > 0;
    spot(8); const guard = attack("burst", { lock: e, guard: true }); c.guard = guard.acted && guard.blots === 0 && guard.spike === 0;
    // the burst lands as its 0.3 s act ends: a dodge 0.2 s in is inside its 0.15 s window
    spot(8); const dodge = attack("burst", { dodge: 0.2 }); c.dodge = dodge.acted && dodge.dodged && !dodge.hurt && dodge.blots === 0;
    // a stalk of the heart between her and the player: the burst lands short of it
    let at = null;
    for (const st of w.stalks) { const d = Math.hypot(st.x - e.x, st.z - e.z); if (d > B.r - 4) continue;
      const ux = (st.x - e.x) / d, uz = (st.z - e.z) / d;
      for (let k = st.r + 1; k < st.r + 3 && !at; k += 0.25) { const x = st.x + ux * k, z = st.z + uz * k;
        if (w.fieldAt(x, z) >= 1 && !w.los(e.x, e.z, x, z) && Math.hypot(x - e.x, z - e.z) < B.r - 1) at = { x, z }; } if (at) break; }
    if (at) { p.x = at.x; p.z = at.z; const r = attack("burst"); c.stalk = r.acted && !r.hurt && r.blots === 0; c.stalkAt = at; }
    else c.stalk = "no stalk in this heart";
    return { pass: c.hit && c.guard && c.dodge && c.stalk === true, ...c, hit, guard, dodge };`),
  mom("root sweep hurts close in and not out", `
    wake(); const c = {};
    spot(3); const near = attack("sweep"); c.near = near.acted && near.hurt;
    spot(6); const far = attack("sweep"); c.far = far.acted && !far.hurt;
    spot(3); const dodge = attack("sweep", { dodge: 0 }); c.dodge = dodge.acted && dodge.dodged && !dodge.hurt;
    return { pass: Object.values(c).every((v) => v === true), ...c, near, far, dodge };`),
  mom("leaving resets her", `
    wake(); const ph = DF.motherStage(3), mid = { ph, hp: e.hp, want: e.def.hp * 0.5 - 0.01, phase: e.phase };
    DF.sim(1.2, keep);
    // out past her chamber's edge and its pad
    const n0 = w.nodes[0]; p.x = n0.x; p.z = n0.z; p.state = "free";
    DF.sim(0.2, keep);
    return { pass: ph === 3 && Math.abs(mid.hp - mid.want) < 1e-6 && !G.inBoss && e.hp === e.def.hp && e.phase === 1 && e.state === "idle" && !e.aware && e.x === B.x && e.z === B.z && e.yaw === e.hyaw && !G.bossSeen,
      mid, hp: e.hp, phase: e.phase, state: e.state, aware: e.aware, inBoss: G.inBoss };`),
  step("her death opens the exit and clears the run", `
    DF.setClass("fighter"); DF.resetCleared(); DF.runsDrop(); DF.newRun(3, "grove"); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world, B = w.boss, e = DF.motherOf();
    if (!e) return { pass: false, why: "no mother" };
    const shut = G.gate === null && !DF.gateCleared("grove");
    G.msgs.length = 0; DF.kill(e);
    const c = { shut, dead: G.bossDead === true, gate: !!G.gate && G.gate.x === B.x && G.gate.z === B.z && B.x === e.x && B.z === e.z,
      said: G.msgs.some((m) => m.text === "THE PALE MOTHER FALLS") };
    p.x = B.x; p.z = B.z; p.state = "free"; p.hp = p.maxHp;
    DF.sim(2, () => { if (G.state === "win") return false; });
    const all = DF.runsAll();
    c.win = G.state === "win"; c.cleared = DF.gateCleared("grove") === true;
    c.record = all.length === 1 && all[0].gate === "grove" && all[0].rank === "D";
    G.state = "play";
    return { pass: Object.values(c).every((v) => v === true), ...c, n: all.length, r: all[0] && { gate: all[0].gate, rank: all[0].rank } };`),
  mom("the boss bar shows three notches", `
    DF.alertE(e, true); const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    await frame(); await frame();
    const n = document.querySelectorAll("#boss .mk").length, shown = document.getElementById("boss").classList.contains("show");
    return { pass: n === 3 && shown, n, shown };`, 5, astep),
  // ---- her growths ----
  mom("growths come with stage 2 and keep the cap", `${brood}
    wake(); const seen = new Map(), out = {};
    // secs of her own fight; at killAt s every growth is killed, so she must raise more. The most
    // alive at once and how many were raised
    const run = (secs, killAt) => { let most = 0, made = 0;
      DF.sim(secs, (i) => { keep(); const m = mine();
        for (const g of m) if (!seen.has(g)) { made++; seen.set(g, { her: Math.hypot(g.hx - e.x, g.hz - e.z), you: Math.hypot(g.hx - p.x, g.hz - p.z), floor: w.fieldAt(g.hx, g.hz) }); }
        most = Math.max(most, m.length);
        if (killAt && i === Math.round(killAt * 60)) for (const g of m) DF.kill(g); });
      return { most, made }; };
    out[1] = run(20);
    DF.motherStage(2); out[2] = run(30, 15);
    DF.motherStage(3); out[3] = run(20);
    DF.motherStage(4); out[4] = run(20);
    const bad = [...seen].filter(([g, s]) => !["puffer", "crawler", "wailcap"].includes(g.type) || !g.grown || !g.inArena || g.slot !== undefined || g.mom !== e
      || s.her < 5 - 1e-6 || s.her > 10 + 1e-6 || s.you < 2.4 || s.floor < 1).map(([g, s]) => ({ type: g.type, ...s }));
    return { pass: out[1].most === 0 && out[2].most === 2 && out[2].made >= 3 && out[3].most === 3 && out[4].most === 4 && bad.length === 0 && seen.size > 0,
      out, bad, types: [...seen.keys()].map((g) => g.type) };`),
  mom("a rising growth cannot be hit or hit back", `${brood}
    stage(2); const g = growth("puffer"); if (!g) return { pass: false, why: "no puffer" };
    if (!before(g, 3)) return { pass: false, why: "no floor before it" };
    const hp0 = g.hp, rising = { safe: g.safe, rise: g.rise, y: g.y }; let took = false, acted = false, n = 0;
    DF.sim(0.95, () => { keep(); e.cd = 99; DF.hitEnemy(g, 5, 0, { src: "melee" }); if (g.hp < hp0) took = true;
      if (g.state === "wind" || g.state === "act") acted = true; n++; });
    const still = { safe: g.safe, rise: g.rise };
    DF.sim(0.1, () => { keep(); e.cd = 99; });
    const up = { safe: g.safe, rise: g.rise, y: g.y, aware: g.aware }, hp1 = g.hp;
    DF.hitEnemy(g, 5, 0, { src: "melee" }); const hits = g.hp < hp1;
    let attacks = false; DF.sim(5, () => { keep(); e.cd = 99; if (g.state === "wind" || g.state === "act") { attacks = true; return false; } });
    return { pass: rising.safe === true && Math.abs(rising.rise - 1) < 1e-9 && rising.y < 0 && !took && !acted && still.safe && still.rise > 0
      && !up.safe && !(up.rise > 0) && up.y === 0 && up.aware && hits && attacks, rising, still, up, took, acted, hits, attacks };`),
  mom("growths pay no score but keep the meter", `${brood}
    stage(2); const g = growth("puffer"); if (!g) return { pass: false, why: "no puffer" };
    before(g, 2); DF.sim(1.1, () => { keep(); e.cd = 99; });
    g.aware = true; const s0 = G.run.score, h0 = G.run.hits; G.run.meter = 0.5;
    DF.hitEnemy(g, 5, 0, { src: "melee", atk: 7 }); const a = { score: G.run.score - s0, hits: G.run.hits - h0, meter: G.run.meter, hurt: g.hp < g.def.hp };
    DF.hitEnemy(g, 999, 0, { src: "melee", atk: 8 }); const b = { score: G.run.score - s0, hits: G.run.hits - h0, dead: g.dead };
    return { pass: a.hurt && a.score === 0 && a.hits === 0 && a.meter === 1 && b.dead && b.score === 0 && b.hits === 0, a, b };`),
  mom("growths wither when she resets or dies", `${brood}
    stage(4); raise(); DF.sim(1.2, () => { keep(); e.cd = 99; }); raise();
    const n0 = mine().length; G.clouds = []; const k0 = G.kills;
    DF.motherReset(e);
    const reset = { had: n0, left: G.enemies.filter((o) => o.grown).length, kills: G.kills - k0, clouds: G.clouds.length };
    spot(8); stage(4); raise(); DF.sim(1.2, () => { keep(); e.cd = 99; }); DF.motherWither(e); raise(); DF.sim(0.4, () => { keep(); e.cd = 99; });
    const n1 = mine().length, rising = mine().filter((o) => o.rise > 0).length; G.clouds = []; const k1 = G.kills;
    DF.kill(e); DF.sim(1 / 60);
    const died = { had: n1, rising, left: G.enemies.filter((o) => o.grown).length, kills: G.kills - k1, clouds: G.clouds.length };
    return { pass: reset.had === 4 && reset.left === 0 && reset.kills === 0 && reset.clouds === 0
      && died.had === 4 && died.rising === 4 && died.left === 0 && died.kills === 1 && died.clouds === 0, reset, died };`),
  // ---- the swallow ----
  mom("the swallow: tell, dodge, step out", `${brood}
    stage(3); const c = {};
    // standing still: seized, and she holds
    const s0 = spot(6), still = attack("swallow"); c.still = still.acted && p.state === "held" && !!p.hold && p.hold.by === e && e.state === "hold";
    c.aim = !!e.sw && Math.hypot(e.sw.x - s0.x, e.sw.z - s0.z) < 0.01;
    // let go, and out of the grace
    e.state = "rec"; e.t = 0; DF.sim(1.7, () => { keep(); e.cd = 99; }); c.freed = p.state !== "held" && !p.hold;
    // 2 m sideways off the root's line in the wind-up
    const s1 = spot(6); let side = null;
    p.iframe = 0; G.grabGrace = 0; e.atk = e.def.atks.swallow; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false;
    DF.sim(0.5, () => { keep(); p.x = s1.x; p.z = s1.z; });
    const ux = (e.sw.x - e.x) / Math.hypot(e.sw.x - e.x, e.sw.z - e.z), uz = (e.sw.z - e.z) / Math.hypot(e.sw.x - e.x, e.sw.z - e.z);
    for (const sg of [1, -1]) { const x = s1.x - uz * 2 * sg, z = s1.z + ux * 2 * sg; if (!side && w.fieldAt(x, z) >= 1) side = { x, z }; }
    if (!side) return { pass: false, why: "no floor to the side" };
    let acted = false; DF.sim(4, () => { keep(); p.x = side.x; p.z = side.z; if (e.state === "act") acted = true; else if (acted) return false; });
    c.side = acted && p.state !== "held" && !p.hold;
    // a dodge in the act
    spot(6); const dodge = attack("swallow", { dodge: 0 }); c.dodge = dodge.acted && dodge.dodged && p.state !== "held" && !p.hold;
    return { pass: Object.values(c).every((v) => v === true), ...c };`),
  mom("inside her: heals, hurts, the ring shows", `${brood}
    stage(3); const H = e.def.hp, cap = H * 0.5 - 0.01;
    e.hp = H * 0.3; spot(6); attack("swallow"); if (p.state !== "held") return { pass: false, why: "not seized" };
    const hp0 = p.hp, mh0 = e.hp; let inside = 0, most = e.hp;
    const each = () => { if (Math.hypot(p.x - e.x, p.z - e.z) <= DF.MOTHER.r + 1) inside++; most = Math.max(most, e.hp); };
    let n = 0; DF.sim(1.5, () => { p.posture = 0; e.cd = 99; n++; each(); });
    await frame(); await frame(); const shown = !ring().hidden;
    n += hold(each); const secs = n / 60, took = hp0 - p.hp, healed = e.hp - mh0, rate = healed / (inside / 60) / H;
    await frame(); await frame(); const after = ring().hidden;
    // from just under the stage's start: never above it
    DF.sim(1.7, () => { keep(); e.cd = 99; }); e.hp = cap - 5; spot(6); attack("swallow"); const seized = p.state === "held"; let top = e.hp;
    hold(() => { top = Math.max(top, e.hp); });
    const c = { secs: Math.abs(secs - 5) <= 1.5 / 60, took: took / 5 >= 3.2 && took / 5 <= 4.4, rate: Math.abs(rate - 0.03) < 0.002, shown, after,
      seized, capped: top <= cap + 1e-9 && Math.abs(top - cap) < 1e-6, phase: e.phase === 3 };
    return { pass: Object.values(c).every((v) => v === true), c, secs, took, rate, inside, top, cap };`, 5, astep),
  mom("struggling frees in 2 to 3 s", `${brood}
    stage(3); spot(6); attack("swallow"); if (p.state !== "held") return { pass: false, why: "not seized" };
    const n = hold((k) => { p.hp = p.maxHp; if (k % 15 === 0) DF.taps[DF.BIND.dodge] = true; }), secs = n / 60;
    DF.taps[DF.BIND.dodge] = false;
    return { pass: secs >= 2.2 && secs <= 3.2, secs };`),
  mom("god mode is never swallowed", `${brood}
    stage(3); spot(6); DF.DEV.god = true; let r; try { r = attack("swallow"); } finally { DF.DEV.god = false; }
    return { pass: r.acted && p.state !== "held" && !p.hold, acted: r.acted, state: p.state };`),
  mom("a death while swallowed", `${brood}
    // Review Focus 1: growths up, the player held inside her, then dead and back at the rest point
    stage(3); raise(); spot(6); attack("swallow"); if (p.state !== "held") return { pass: false, why: "not seized" };
    DF.sim(1, () => { e.cd = 99; }); await frame(); await frame(); const shownBefore = !ring().hidden, had = mine().length;
    DF.playerDie(); DF.sim(0.5); DF.respawn(); G.state = "play"; DF.sim(1 / 60);
    await frame(); await frame();
    const m = DF.motherOf(), c = { hold: p.hold === null && p.state !== "held", growths: !G.enemies.some((o) => o.grown),
      her: !!m && m.hp === m.def.hp && m.phase === 1, ring: ring().hidden, trip: G.trip.k === 0, before: shownBefore && had > 0 };
    return { pass: Object.values(c).every((v) => v === true), ...c, had, hp: m && m.hp, phase: m && m.phase };`, 5, astep),
  // ---- the swallow by stage, and the root lanes ----
  mom("the swallow comes more often in stage 4", `${brood} ${lanes}
    // three minutes of her own fight in each of stages 3 and 4, the player 7 m off (inside the
    // swallow's and the burst's trigger, outside the sweep's), never seized or hurt (god mode)
    const at = spot(7); stage(3); spot(7); e.cd = 0; const s3 = count(180, at);
    stage(4); spot(7); e.cd = 0; const s4 = count(180, at);
    const per = (n) => (n || 0) / 3, sw3 = per(s3.swallow), sw4 = per(s4.swallow), ln4 = per(s4.lanes);
    // per minute: stage 4's swallows clearly more than stage 3's, and its lanes not crowded out
    return { pass: sw4 >= 1.5 * sw3 && sw3 >= 2 && ln4 >= 0.5 * sw4 && ln4 >= 4 && !s3.lanes, sw3, sw4, ln4, s3, s4 };`),
  mom("lanes come with stage 4 only", `${brood} ${lanes}
    const at = spot(7), seen = {};
    for (const n of [1, 2, 3, 4]) { DF.motherStage(n); spot(7); let k = 0;
      DF.DEV.god = true; try { DF.sim(30, () => { keep(); p.x = at.x; p.z = at.z; if ((e.atk && e.atk.kind === "lanes") || G.lanes.length) k++; }); } finally { DF.DEV.god = false; }
      seen[n] = k; }
    return { pass: !seen[1] && !seen[2] && !seen[3] && seen[4] > 0 && e.def.atks.lanes.from === 4 && e.def.atks.lanes.trig === 40, seen };`),
  mom("four lanes from four sides", `${brood} ${lanes}
    stage(4); const P = spot(6), D = dirs(0.7), out = laneRun(0.7);
    const bad = out.map((l, i) => { const [ux, uz] = D[i], k = Math.hypot(l.x0 - P.x, l.z0 - P.z),
        along = (l.x0 - P.x) * ux + (l.z0 - P.z) * uz, off = Math.abs((l.x0 - P.x) * uz - (l.z0 - P.z) * ux);
        return { i, k, ok: k <= 12 + 1e-6 && k > 1 && Math.abs(along - k) < 1e-6 && off < 1e-6 && Math.abs(l.dx + ux) < 1e-9 && Math.abs(l.dz + uz) < 1e-9
          && l.len <= k + 1e-6 && l.w === 1 && l.s >= 10 && l.by === e }; }).filter((r) => !r.ok);
    return { pass: out.length === 4 && bad.length === 0 && out.filter((l) => Math.hypot(l.x0 - P.x, l.z0 - P.z) > 11.99).length >= 1, n: out.length, bad,
      ks: out.map((l) => +Math.hypot(l.x0 - P.x, l.z0 - P.z).toFixed(2)), lens: out.map((l) => +l.len.toFixed(2)) };`),
  mom("no lane starts under laneMin", `${brood} ${lanes}
    // the player in her chamber with a wall close ahead (as the camera sees it): pulled in, that
    // lane would start under laneMin from them, so it is never laid, the tell leaves it out too,
    // and no lane starts nearer; the other three are laid
    const M = DF.MOTHER, MIN = 3, raw = (P, ux, uz) => { let k = M.laneOut; while (k > 0.25 && w.fieldAt(P.x + ux * k, P.z + uz * k) < M.laneW / 2) k -= 0.25; return k; };
    let found = null;
    for (let a = 0; a < 128 && !found; a++) for (const gap of [1, 1.5, 2, 2.5]) {
      const an = (a / 128) * Math.PI * 2, ux = Math.sin(an), uz = Math.cos(an), d = B.r - gap, P = { x: B.x + ux * d, z: B.z + uz * d };
      if (w.fieldAt(P.x, P.z) < 1.2 || Math.hypot(P.x - e.x, P.z - e.z) < e.r + 2) continue;
      const D = dirs(an), ks = D.map(([x, z]) => raw(P, x, z));
      if (ks[0] >= 0.5 && ks[0] < MIN && ks.slice(1).every((k) => k >= MIN)) { found = { P, yaw: an, ks }; break; } }
    if (!found) return { pass: false, why: "no spot with a wall close ahead" };
    stage(4); const { P, yaw } = found; p.x = P.x; p.z = P.z; let tell = -1;
    const out = laneRun(yaw, () => { keep(); p.x = P.x; p.z = P.z; p.state = "free"; if (e.state === "wind" && e.ln && tell < 0) tell = DF.laneLines(e.ln, e.ln.yaw, w).length; });
    const D = dirs(yaw), near = out.map((l) => Math.hypot(l.x0 - P.x, l.z0 - P.z)), ahead = out.filter((l) => Math.abs(l.dx + D[0][0]) < 1e-9 && Math.abs(l.dz + D[0][1]) < 1e-9);
    return { pass: M.laneMin === MIN && out.length === 3 && tell === 3 && ahead.length === 0 && near.every((k) => k >= MIN), laneMin: M.laneMin, n: out.length, tell, ahead: ahead.length,
      near: near.map((k) => +k.toFixed(2)), ks: found.ks, P };`),
  mom("standing still is hit, stepping out is not", `${brood} ${lanes}
    stage(4); const P = spot(6), yaw = Math.atan2(e.x - P.x, e.z - P.z), dmg = e.def.atks.lanes.dmg;
    // at P all through: hurt once by each lane that reaches it
    const still = laneRun(yaw, () => { p.x = P.x; p.z = P.z; p.state = "free"; });
    const lost = p.maxHp - p.hp; const want = still.filter((l) => reach(l, P)).length, hits = still.filter((l) => l.hit).length;
    // 2 m diagonally off P (between two lanes' lines) through the wind-up: never hurt
    const D = dirs(yaw); let side = null;
    for (const [i, j] of [[0, 2], [0, 3], [1, 2], [1, 3]]) { const x = P.x + (D[i][0] + D[j][0]) * Math.SQRT1_2 * 2, z = P.z + (D[i][1] + D[j][1]) * Math.SQRT1_2 * 2;
      if (!side && w.fieldAt(x, z) >= 1) side = { x, z }; }
    if (!side) return { pass: false, why: "no floor diagonally off" };
    p.x = P.x; p.z = P.z; let hurt = false;
    const out = laneRun(yaw, (i) => { if (i > 0) { p.x = side.x; p.z = side.z; } p.state = "free"; if (p.hp < p.maxHp) hurt = true; });
    const aimed = out.length === 4 && out.every((l) => Math.abs((l.x0 - P.x) * l.dz - (l.z0 - P.z) * l.dx) < 1e-6);
    return { pass: want >= 2 && hits === want && Math.abs(lost - want * dmg) < 1e-6 && !hurt && aimed, want, hits, lost, dmg, hurt, aimed };`),
  mom("a dodge carries through", `${brood} ${lanes}
    // facing along the camera, so a dodge with no stick goes straight back, along the back lane's line
    stage(4); const P = spot(6), yaw = Math.atan2(e.x - P.x, e.z - P.z), d0 = G.run.dodge; let dodged = false, hurt = false;
    const out = laneRun(yaw, () => { if (p.hp < p.maxHp) hurt = true;
      if (dodged) return; p.x = P.x; p.z = P.z; p.yaw = yaw;
      if (G.lanes.some((l) => reach(l, P) && Math.hypot(head(l).x - P.x, head(l).z - P.z) <= 1.3)) { DF.taps[DF.BIND.dodge] = true; dodged = true; } });
    const reached = out.filter((l) => reach(l, P)).length;
    return { pass: dodged && !hurt && G.run.dodge > d0 && reached >= 2, dodged, hurt, perfect: G.run.dodge - d0, reached };`),
  mom("faster and two waves later in the stage", `${brood} ${lanes}
    stage(4); const P = spot(6), yaw = 0.3; G.lanes = []; e.cd = 99;
    e.t4 = 0; DF.laneWave(e, P, yaw); const early = { n: G.lanes.length, s: G.lanes.map((l) => l.s) };
    let more = 0; DF.sim(1.5, () => { keep(); e.cd = 99; p.x = P.x; p.z = P.z; more = Math.max(more, G.lanes.length); });
    // late in the stage: faster, and a second wave 0.8 s on at where the player went, as the camera then sees it
    G.lanes = []; e.t4 = 20; DF.laneWave(e, P, yaw); const first = G.lanes.slice(), late = first.map((l) => l.s);
    const Q = spot(6, e.yaw + 1.2), yaw2 = 1.9; cam.yaw = yaw2; let at = -1, second = [];
    DF.sim(1.5, (i) => { keep(); e.cd = 99; p.x = Q.x; p.z = Q.z; p.kx = p.kz = 0; cam.yaw = yaw2; const nw = G.lanes.filter((l) => !first.includes(l) && !second.includes(l));
      if (nw.length) { if (at < 0) at = i; second.push(...nw); } });
    const D = dirs(yaw2), aimed = second.length === 4 && second.every((l, i) => Math.abs(l.dx + D[i][0]) < 1e-9 && Math.abs(l.dz + D[i][1]) < 1e-9
      && Math.abs((l.x0 - Q.x) * l.dz - (l.z0 - Q.z) * l.dx) < 1e-6);
    return { pass: early.n === 4 && early.s.every((s) => s === 10) && more === 4 && first.length === 4 && late.every((s) => s === 14)
      && Math.abs(at - 48) <= 1 && aimed && second.every((l) => l.s === 14) && Math.hypot(Q.x - P.x, Q.z - P.z) > 2, early, more, late, at, n2: second.length, aimed };`),
  mom("walls stop them", `${brood} ${lanes}
    // a stalk between the player and a lane's start, with open floor beyond it within 12 m: the
    // player inside her chamber on open floor 2 to 4 m from the stalk's face
    let found = null;
    for (const st of w.stalks) { for (let a = 0; a < 64 && !found; a++) for (const gap of [2, 3, 4]) {
      const an = (a / 64) * Math.PI * 2, ux = Math.sin(an), uz = Math.cos(an), P = { x: st.x + ux * (st.r + gap), z: st.z + uz * (st.r + gap) };
      if (Math.hypot(P.x - B.x, P.z - B.z) > B.r - 1.5 || Math.hypot(P.x - e.x, P.z - e.z) < e.r + 2 || w.fieldAt(P.x, P.z) < 1.2) continue;
      if (w.fieldAt(P.x - ux * 12, P.z - uz * 12) < 1) continue;
      found = { st, P, yaw: Math.atan2(-ux, -uz), d: st.r + gap }; break; } if (found) break; }
    if (!found) return { pass: false, why: "no stalk with open floor beyond it" };
    stage(4); const { st, P, yaw } = found; p.x = P.x; p.z = P.z; let past = false;
    const out = laneRun(yaw, () => { keep(); p.x = P.x; p.z = P.z; p.state = "free"; const l = made[0]; if (!l) return;
      const h = head(l); if (Math.hypot(h.x - P.x, h.z - P.z) < found.d - st.r) past = true; });
    const l = out[0];
    return { pass: !!l && l.len < 12 && Math.hypot(l.x0 - P.x, l.z0 - P.z) > 11.99 && !past && !l.hit, len: l && l.len, past, hit: l && l.hit, stalk: { x: st.x, z: st.z, r: st.r }, P };`),
  mom("her death mid-attack", `${brood} ${lanes}
    // Review Focus 3: a lane in flight, the player held inside her, a growth rising; then she dies
    // (the growths' rise held long enough to outlast the swallow's wind-up of 1.26 s)
    stage(3); spot(6); for (const g of raise()) g.rise = 3; e.phase = 4; attack("swallow");
    const held = p.state === "held" && !!p.hold && p.hold.by === e;
    DF.laneWave(e, { x: p.x, z: p.z }, cam.yaw);
    const pre = { held, lanes: G.lanes.length, rising: mine().filter((g) => g.rise > 0).length };
    DF.kill(e); const now = G.lanes.length; DF.sim(1 / 60);
    const c = { pre: pre.held && pre.lanes === 4 && pre.rising > 0, lanes: now === 0 && G.lanes.length === 0,
      hold: p.hold === null && p.state !== "held", growths: !G.enemies.some((o) => o.grown), gate: !!G.gate };
    return { pass: Object.values(c).every((v) => v === true), ...c, b: pre };`),
  mom("lanes form round the player under a lock", `${brood} ${lanes}
    // Review Focus 4: locked on her, the camera turns to her; the lanes follow the camera and meet at the player
    stage(4); const P = spot(8, e.yaw + 0.8); p.lock = e; cam.yaw = Math.atan2(e.x - P.x, e.z - P.z) + 1.4;
    for (let i = 0; i < 120; i++) DF.camUpdate(1 / 60);
    const toHer = Math.atan2(e.x - P.x, e.z - P.z), turned = Math.abs(DF.angDiff(cam.yaw, toHer)) < 0.05;
    let yaw0 = null; const out = laneRun(null, (i) => { keep(); p.x = P.x; p.z = P.z; p.kx = p.kz = 0; p.lock = e; DF.camUpdate(1 / 60); if (i === 0) yaw0 = cam.yaw; });
    const D = dirs(yaw0), ok = out.length === 4 && out.every((l, i) => Math.abs(l.dx + D[i][0]) < 1e-9 && Math.abs(l.dz + D[i][1]) < 1e-9
      && Math.abs((l.x0 - P.x) * l.dz - (l.z0 - P.z) * l.dx) < 1e-6 && (l.x0 - P.x) * l.dx + (l.z0 - P.z) * l.dz < 0);
    p.lock = null;
    return { pass: turned && ok, turned, ok, yaw0, toHer, n: out.length };`),
  // ---- the look: her awake in the heart, a burst landing, a sweep's cracks. Each from
  // behind the player d m off her, on the first heading with nothing tall in the camera's way ----
  { ...mom("shot: the Pale Mother in her heart", `${view} if (!view(9, 0.05)) return { pass: false, why: "no clear view" };
    wake(); view(9, 0.05, true); return { pass: e.aware && e.state !== "idle" };`), wait: 600, shot: "t41-mother" },
  { ...mom("shot: her spore burst landing", `${view} if (!view(7, 0.3)) return { pass: false, why: "no clear view" };
    wake(); const r = attack("burst"); DF.sim(0.12, keep); view(7, 0.3, true); return { pass: r.acted && e.state === "rec" };`), wait: 600, shot: "t41-burst" },
  { ...mom("shot: her root sweep's cracks", `${view} if (!view(4, 0.45)) return { pass: false, why: "no clear view" };
    wake(); e.atk = e.def.atks.sweep; e.state = "wind"; e.t = 0; e.cd = 99;
    DF.sim(2, () => { keep(); if (e.t >= e.atk.wind * e.def.stageTm[0] * 0.85) return false; }); view(4, 0.45, true); return { pass: e.state === "wind" };`), wait: 600, shot: "t41-sweep" },
  // her growths half out of the floor round her; the swallow's root most of the way to the
  // player; the player inside her, with the ring round them
  // (the camera behind the player 3.5 m past the first growth that has open floor there, on
  // the line from her, so the growth stands between the player and her)
  // what is drawn round a growth as it rises: its ring and its clods, each within 2 m of it, in a
  // frame while it is half up and in one once it is out
  mom("a rising growth is drawn with the floor breaking round it", `${brood}
    stage(2); const g = growth("puffer"), R = DF.R, was = { ring: R.ring, sprite: R.sprite };
    const count = async () => { const n = { rings: 0, clods: 0 }, near = (x, z) => Math.hypot(x - g.x, z - g.z) < 2;
      R.ring = function (x, y, z, ...a) { if (near(x, z)) n.rings++; return was.ring.call(this, x, y, z, ...a); };
      R.sprite = function (x, y, z, ...a) { if (near(x, z)) n.clods++; return was.sprite.call(this, x, y, z, ...a); };
      await frame(); await frame(); R.ring = was.ring; R.sprite = was.sprite; return n; };
    p.x = g.x + 6; p.z = g.z; G.clouds = []; g.rise = 0.5; const up = await count();
    g.rise = 0; const out = await count();
    return { pass: up.rings > out.rings && up.clods >= out.clods + 12, up, out };`, 5, astep),
  { ...mom("shot: her growths rising", `${brood}
    stage(4); raise(); DF.sim(0.55, () => { keep(); e.cd = 99; });
    const g0 = mine().filter((g) => !g.hidden).find((g) => { const a = Math.atan2(g.x - e.x, g.z - e.z), d = Math.hypot(g.x - e.x, g.z - e.z) + 3.5;
      const x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d; if (w.fieldAt(x, z) < 1.5) return false;
      p.x = x; p.z = z; p.yaw = a + Math.PI; cam.yaw = a + 0.25 + Math.PI; cam.pitch = 0.3; cam.px = x; cam.pz = z; cam.cd = DF.cam.dist; return true; });
    return { pass: !!g0 && mine().length === 4 && mine().every((g) => g.rise > 0) };`), wait: 600, shot: "t41-growths" },
  { ...mom("shot: the swallow's root", `${brood} ${view} if (!view(8, 0.6)) return { pass: false, why: "no clear view" };
    stage(3); view(8, 0.6, true); p.iframe = 0; G.grabGrace = 0; e.atk = e.def.atks.swallow; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false;
    DF.sim(2, () => { keep(); if (e.t >= e.atk.wind * e.def.stageTm[2] * 0.7) return false; }); view(8, 0.6, true);
    // turned off the root's line, so the player's figure does not hide it
    cam.yaw += 0.6; return { pass: e.state === "wind" && !!e.sw };`), wait: 600, shot: "t41-swallow-tell" },
  { ...mom("shot: inside her", `${brood} ${view} if (!view(6, 0.2)) return { pass: false, why: "no clear view" };
    stage(3); view(6, 0.2, true); attack("swallow"); DF.sim(1.2, () => { keep(); e.cd = 99; }); cam.px = p.x; cam.pz = p.z;
    return { pass: p.state === "held" && p.hold.by === e };`), wait: 600, shot: "t41-swallow-inside" },
  // her root lanes from above and behind the player: the four furrows late in the wind-up, their
  // lines running in to the player; then the four racing in, about two thirds of the way
  { ...mom("shot: the root lanes' tell", `${brood} ${view} if (!view(8, 0.95)) return { pass: false, why: "no clear view" };
    stage(4); view(8, 0.95, true); keep(); p.kx = p.kz = 0; e.atk = e.def.atks.lanes; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false; G.lanes = [];
    const x = p.x, z = p.z; DF.sim(2, () => { keep(); p.x = x; p.z = z; if (e.t >= e.atk.wind * e.def.stageTm[3] * 0.85) return false; }); view(8, 0.95, true);
    return { pass: e.state === "wind" && !!e.ln && Math.hypot(e.ln.x - x, e.ln.z - z) < 1e-6 };`), wait: 600, shot: "t41-lanes-tell" },
  { ...mom("shot: the root lanes racing in", `${brood} ${view} if (!view(8, 0.95)) return { pass: false, why: "no clear view" };
    stage(4); view(8, 0.95, true); keep(); p.kx = p.kz = 0; e.atk = e.def.atks.lanes; e.state = "wind"; e.t = 0; e.cd = 99; e.hitDone = false; G.lanes = [];
    const x = p.x, z = p.z; DF.sim(3, () => { keep(); p.x = x; p.z = z; if (G.lanes.length && G.lanes[0].t >= 0.75) return false; }); view(8, 0.95, true);
    return { pass: G.lanes.length === 4 };`), wait: 600, shot: "t41-lanes-run" },
];
