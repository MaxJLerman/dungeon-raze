// The Pale Mother's fight (docs/notes/grove.md, d-enemies.md "The Pale Mother", enemies.md
// "The boss", player.md holds). The shared boss pieces (a boss's own roar line, stage timing and
// light) and a hold's press and limit; then her: her place, her marks and roar, her burst and
// sweep, leaving, her death and the exit. Run with: SCRIPT=$PWD/tests/t41.mjs node test.mjs smoke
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
  const keep = () => { p.hp = p.maxHp; p.stam = p.maxStam; };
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
    DF.sim(4, () => { p.stam = p.maxStam; if (!dodged && !o.free) { p.x = x; p.z = z; }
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
  mom("spore burst: hit, guard, dodge, stalk", `
    wake(); const c = {};
    spot(8); const hit = attack("burst"); c.hit = hit.acted && hit.hurt && hit.blots >= 1 && hit.spike > 0;
    spot(8); const guard = attack("burst", { lock: e, guard: true }); c.guard = guard.acted && guard.blots === 0 && guard.spike === 0;
    spot(8); const dodge = attack("burst", { dodge: 0.1 }); c.dodge = dodge.acted && dodge.dodged && !dodge.hurt && dodge.blots === 0;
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
  // ---- the look: her awake in the heart, a burst landing, a sweep's cracks. Each from
  // behind the player d m off her, on the first heading with nothing tall in the camera's way ----
  { ...mom("shot: the Pale Mother in her heart", `${view} if (!view(9, 0.05)) return { pass: false, why: "no clear view" };
    wake(); view(9, 0.05, true); return { pass: e.aware && e.state !== "idle" };`), wait: 600, shot: "t41-mother" },
  { ...mom("shot: her spore burst landing", `${view} if (!view(7, 0.3)) return { pass: false, why: "no clear view" };
    wake(); const r = attack("burst"); DF.sim(0.12, keep); view(7, 0.3, true); return { pass: r.acted && e.state === "rec" };`), wait: 600, shot: "t41-burst" },
  { ...mom("shot: her root sweep's cracks", `${view} if (!view(4, 0.45)) return { pass: false, why: "no clear view" };
    wake(); e.atk = e.def.atks.sweep; e.state = "wind"; e.t = 0; e.cd = 99;
    DF.sim(2, () => { keep(); if (e.t >= e.atk.wind * e.def.stageTm[0] * 0.85) return false; }); view(4, 0.45, true); return { pass: e.state === "wind" };`), wait: 600, shot: "t41-sweep" },
];
