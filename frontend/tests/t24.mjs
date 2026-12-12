// D enemies batch 2: shared support for bound types (water, wall), hidden and safe enemies, ambush types.
// Run with: SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke
// Test types (__w, __b, __a) are registered inside each step and deleted at its end.
const TYPES = `const dropTypes = () => { for (const k of ["__w", "__b", "__a"]) { delete DF.EDEF[k]; delete DF.EBEH[k]; } };`;
const step = (name, body) => ({
  name,
  eval: `(() => { const { G, cam } = DF; G.manual = true; ${TYPES} try { ${body} } finally { dropTypes(); } })()`,
});
// a real sewer pool (D, seed 5): a bound enemy "__w" at the deepest point of the largest pool, and
// `P`, dry floor three metres past the shore along the nearest heading with such a spot
const pool = (name, body, cls = "fighter", T = "__w") =>
  step(name, `DF.setClass("${cls}"); DF.newRun(5, "sewer"); DF.show("play"); G.state = "play";
  const p = G.player, w = G.world; G.enemies = []; G.projs = [];
  if ("${T}" === "__w") { DF.EDEF.__w = { ...DF.EDEF.rat, bound: "water", hp: 9999 }; DF.EBEH.__w = { foot: DF.waterFoot }; }
  const keep = () => { p.hp = p.maxHp; p.posture = 0; };
  const big = w.bodies.filter((b) => w.nodes[b.room] && w.nodes[b.room].kind === "pool").sort((a, b) => b.n - a.n)[0];
  if (!big) return { pass: false, why: "no pool body" };
  let at = null, bd = -1;
  for (let x = big.x - 25; x <= big.x + 25; x += 0.5) for (let z = big.z - 25; z <= big.z + 25; z += 0.5) {
    if (w.waterAt(x, z) !== 1 || w.bodyAt(x, z) !== big.id || w.fieldAt(x, z) < 1) continue;
    let m = 99; for (let k = 0; k < 8; k++) { let d = 0; while (d < 12 && w.waterAt(x + Math.sin(k * 0.785) * d, z + Math.cos(k * 0.785) * d) >= 0.5) d += 0.5; m = Math.min(m, d); }
    if (m > bd) { bd = m; at = { x, z }; } }
  if (!at) return { pass: false, why: "no deep point" };
  const e = DF.makeEnemy({ type: "${T}", x: at.x, z: at.z, yaw: 0, node: -1 }); e.hx = e.x; e.hz = e.z; G.enemies.push(e);
  // the shore along the nearest heading with open dry floor three metres past it, in sight
  let sh = null;
  for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a); let s = 0;
    while (s < 30 && w.waterAt(e.x + sx * s, e.z + sz * s) >= 0.5) s += 0.25;
    const P = { x: e.x + sx * (s + 3), z: e.z + sz * (s + 3) };
    if (w.waterAt(P.x, P.z) === 0 && w.fieldAt(P.x, P.z) >= 1 && w.los(e.x, e.z, P.x, P.z) && (!sh || s < sh.s)) sh = { a, s, P }; }
  if (!sh) return { pass: false, why: "no dry spot past the shore" };
  p.x = sh.P.x; p.z = sh.P.z; cam.px = p.x; cam.pz = p.z;
  const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), foot = () => DF.waterFoot(e, e.x, e.z);
  ${body}`);
// cave 99 with the class set, one helper to place a type of enemy d metres from the player, in front of it
const cls = (name, id, body) =>
  step(name, `DF.setClass("${id}"); DF.newRun(99); DF.show("play"); G.state = "play"; const p = G.player, w = G.world;
  DF.EDEF.__b = { ...DF.EDEF.husk, bound: "water" };
  const K = (a) => { DF.taps[DF.BIND[a]] = true; };
  const h0 = G.enemies.find((q) => q.type === "husk");
  const mk = (type, dist) => { const e = DF.makeEnemy({ type, x: h0.x, z: h0.z, yaw: h0.yaw, node: -1 });
    G.enemies = [e]; G.projs = []; e.state = "idle"; const a = e.yaw; p.x = e.x + Math.sin(a) * dist; p.z = e.z + Math.cos(a) * dist; w.resolve(p, 0.6);
    p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z; p.state = "free"; p.hp = p.maxHp; return e; };
  ${body}`);
// a husk or rat on an open cave 99 spot dist metres from the player, other enemies gone
const field = (name, body) =>
  step(name, `DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play"; const p = G.player, w = G.world; G.enemies = [];
  const keep = () => { p.hp = p.maxHp; p.posture = 0; };
  const spot = (dist, from = 0, min = 1) => { for (let a = from; a < from + 6.3; a += 0.3) { const x = p.x + Math.sin(a) * dist, z = p.z + Math.cos(a) * dist;
    if (w.fieldAt(x, z) >= min && w.los(p.x, p.z, x, z)) return { x, z, a }; } return null; };
  ${body}`);
// the push checks of "a water-bound body stays in its own pool", shared with the bloater
const STAYS = `
    const out = {}, a = sh.a;
    out.start = foot();
    DF.eStep(e, Math.sin(a), Math.cos(a), 10, 1); out.step = foot();
    // taken to the shore and a little over it: the step that would leave the water is refused
    e.x = at.x; e.z = at.z; DF.eStep(e, Math.sin(a), Math.cos(a), 1, sh.s * 2); out.over = foot();
    e.x = at.x; e.z = at.z; e.okx = e.x; e.okz = e.z; e.kx = 40 * Math.sin(a); e.kz = 40 * Math.cos(a); DF.sim(0.3, keep); out.kick = foot();
    e.x = at.x; e.z = at.z; e.okx = e.x; e.okz = e.z; e.kx = 40; e.kz = 0; DF.sim(0.3, keep); out.kickX = foot();
    // a second enemy pushed into it
    for (const first of [true, false]) {
      e.x = at.x; e.z = at.z; e.okx = e.x; e.okz = e.z; e.kx = e.kz = 0;
      const o = DF.makeEnemy({ type: "husk", x: e.x + Math.sin(sh.a) * 0.5, z: e.z + Math.cos(sh.a) * 0.5, yaw: 0, node: -1 });
      G.enemies = first ? [e, o] : [o, e]; const x0 = e.x, z0 = e.z; DF.separate(); const moved = D(e, { x: x0, z: z0 });
      DF.sim(1 / 60, keep); out["push" + first] = foot() && moved < 0.01; out["moved" + first] = moved; }
    // the player is shoved with weight 1: the enemy keeps its place
    G.enemies = [e]; e.x = at.x; e.z = at.z; p.x = e.x + 0.3; p.z = e.z; p.state = "free"; const p0 = D(p, e); DF.separate();
    out.player = D(e, at) < 0.01 && D(p, e) >= e.r + p.r - 0.01 && D(p, e) > p0;
    return { pass: out.start && out.step && out.over && out.kick && out.kickX && out.pushtrue && out.pushfalse && out.player, out, shore: sh.s, deep: bd };`;
// the eel's pool: B is another body of the same room; spotA(d) and spotB(d) are free water points of the two bodies,
// the nearest to d metres from the eel (from the middle of B), 0.9 m or more from the ones already taken
const EELSET = `
  const B = w.bodies.find((q) => q.room === big.room && q.id !== big.id);
  if (!B) return { pass: false, why: "no second body" };
  const taken = [], mkr = (type, s) => { const q = DF.makeEnemy({ type, x: s.x, z: s.z, yaw: 0, node: -1 }); q.hx = q.x; q.hz = q.z; return q; };
  const spot = (b, ox, oz, d) => { let best = null, bs = 1e9;
    for (let x = b.x - 25; x <= b.x + 25; x += 0.5) for (let z = b.z - 25; z <= b.z + 25; z += 0.5) {
      if (w.waterAt(x, z) !== 1 || w.bodyAt(x, z) !== b.id || w.fieldAt(x, z) < 1 || taken.some((q) => Math.hypot(q.x - x, q.z - z) < 0.9)) continue;
      const s = Math.abs(Math.hypot(x - ox, z - oz) - d); if (s < bs) { bs = s; best = { x, z }; } }
    if (best) taken.push(best); return best; };
  const spotA = (d) => spot(big, e.x, e.z, d), spotB = (d) => spot(B, B.x, B.z, d);
  const aggro = (q) => { DF.alertE(q, true); q.aware = true; q.state = "chase"; };
`;
// the siren's set-up: E0 is a footing spot about 1.2 m in from the shore on a heading (sh.a, dir) with open dry floor
// out to 8 m from E0, bank(d) the point d metres from E0 along it; setUp(d) puts her at E0 awake and the player at bank(d) facing her, free and unhurt;
// force(k) starts an attack (the lunge from its wind, the song from its act); SHOT() points the camera past the player at her
const SIRENSET = `
  const S = DF.SIREN, A = DF.EDEF.siren.atks;
  const dry = (q) => w.waterAt(q.x, q.z) === 0 && w.fieldAt(q.x, q.z) >= 1 && w.los(E0.x, E0.z, q.x, q.z);
  // the heading with the nearest shore that has open dry floor out to 8 m from E0
  let dir = null, E0 = null, bank = null;
  for (let k = 0; k < 48 && !dir; k++) { const a = (k / 48) * Math.PI * 2, u = { x: Math.sin(a), z: Math.cos(a) }; let s = 0;
    while (s < 30 && w.waterAt(at.x + u.x * s, at.z + u.z * s) >= 0.5) s += 0.25;
    for (let j = 1.2; j <= s; j += 0.1) { const q = { x: at.x + u.x * (s - j), z: at.z + u.z * (s - j) }; if (DF.waterFoot(e, q.x, q.z)) { E0 = q; break; } }
    if (!E0) continue;
    bank = (d) => ({ x: E0.x + u.x * d, z: E0.z + u.z * d });
    if ([3.5, 5, 8].every((d) => dry(bank(d)))) { dir = u; sh.a = a; } else E0 = null; }
  if (!dir) return { pass: false, why: "no shore with open dry floor past it" };
  const setUp = (d) => {
    e.x = e.okx = E0.x; e.z = e.okz = E0.z; e.kx = e.kz = 0; e.yaw = sh.a; e.grabCD = 0;
    const q = bank(d); p.x = q.x; p.z = q.z; p.yaw = sh.a + Math.PI; cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z;
    p.state = "free"; p.hold = null; p.iframe = 0; p.kx = p.kz = 0; keep(); G.grabGrace = 0;
    // these steps test her in one pool: no move to another, hunting or patrolling
    e.hopCD = 99; e.patrolT = 99;
    DF.alertE(e, true); e.aware = true; e.state = "chase"; return q; };
  const force = (k) => { e.atk = A[k]; e.state = k === "song" ? "act" : "wind"; e.t = 0; e.hitDone = false; };
  const SHOT = () => { const face = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = face + 0.45; cam.pitch = 0.22; p.yaw = face; cam.px = p.x; cam.pz = p.z; };
`;
// the siren between pools: a pool room of seed 5 with two bodies further apart than a leap (A and F, the
// furthest pair) and B, the body of that room nearest A. pts(id) her footing in body id, near(a, b) the nearest
// pair of points of two bodies and their distance; place(id) puts her at the deep point of body id, its post
// hers; far(id) a dry, open point in her sight, out of her reach from every point of A and at least
// SIREN.hopGain + 0.5 m nearer body id, nearest id; aware() sets her hunting; ctx() the hook argument
const HOPSET = `
  const S = DF.SIREN, A = DF.EDEF.siren.atks, trig = DF.sirenTrig(e, A.lunge);
  const pts = (id) => DF.sirenPts(e, id);
  const near = (a, b) => { let best = { d: 1e9 }; for (const q of pts(a)) for (const r of pts(b)) { const d = Math.hypot(q.x - r.x, q.z - r.z); if (d < best.d) best = { a: q, b: r, d }; } return best; };
  let RA = null, RB = null, RF = null;
  for (const n of w.nodes) { if (n.kind !== "pool") continue;
    const ids = w.bodies.filter((b) => b.room === n.id).map((b) => b.id); if (ids.length < 3) continue;
    let fp = null; for (const a of ids) for (const b of ids) if (a < b) { const d = near(a, b).d; if (d > S.leapGap + 1 && (!fp || d > fp.d)) fp = { a, b, d }; }
    if (!fp) continue; RA = fp.a; RF = fp.b;
    RB = ids.filter((i) => i !== RA && i !== RF).sort((x, y) => near(RA, x).d - near(RA, y).d)[0]; break; }
  if (RA === null) return { pass: false, why: "no pool room with a far pool" };
  const place = (id) => { let at = null, bd = -1;
    for (const q of pts(id)) { let m = 99; for (let k = 0; k < 8; k++) { let d = 0; while (d < 12 && w.waterAt(q.x + Math.sin(k * 0.785) * d, q.z + Math.cos(k * 0.785) * d) >= 0.5) d += 0.5; m = Math.min(m, d); }
      if (m > bd) { bd = m; at = q; } }
    e.x = e.okx = e.hx = at.x; e.z = e.okz = e.hz = at.z; e.body = id; e.kx = e.kz = 0; e.hop = null; e.hidden = false; e.y = 0; e.goal = null;
    e.state = "idle"; e.aware = false; e.hopCD = 0; e.grabCD = 0; return at; };
  const minD = (q, id) => Math.min(...pts(id).map((r) => Math.hypot(r.x - q.x, r.z - q.z)));
  const far = (id) => { const c = near(RA, id).b; let best = null;
    for (let x = Math.round(c.x) - 14; x <= c.x + 14; x += 0.5) for (let z = Math.round(c.z) - 14; z <= c.z + 14; z += 0.5) {
      const q = { x, z }; if (w.waterAt(x, z) !== 0 || w.fieldAt(x, z) < 1 || !w.los(e.x, e.z, x, z) || D(q, e) > 18) continue;
      const own = minD(q, e.body), to = minD(q, id); if (own <= trig + 0.5 || to > own - S.hopGain - 0.5) continue;
      if (!best || to < best.to) best = { x, z, to, own }; }
    return best; };
  const pin = (q) => () => { keep(); p.x = q.x; p.z = q.z; p.state = p.state === "held" ? p.state : "free"; };
  const aware = () => { DF.alertE(e, true); e.aware = true; e.state = "chase"; e.lost = 0; };
  const ctx = () => { const dx = p.x - e.x, dz = p.z - e.z; return { p, w, dx, dz, dist: Math.hypot(dx, dz), toP: Math.atan2(dx, dz), alive: true }; };
  const bodyOf = () => w.bodyAt(e.x, e.z);
  // she leaps from A toward B and is held at the first step she is in the air and over dry floor, wet === false, or
  // over water, wet === true, and at least minY up; AP where the player is pinned
  let AP = null;
  const toAir = (wet = false, minY = 1) => { place(RA); AP = far(RB); if (!AP) return false; p.x = AP.x; p.z = AP.z; cam.px = p.x; cam.pz = p.z; aware();
    let air = false; DF.sim(6, () => { pin(AP)(); if (e.hop && e.hop.ph === "air" && e.y >= minY && (w.waterAt(e.x, e.z) >= 0.5) === wet) { air = true; return false; } }); return air; };
  // a dry, open point 25 to 40 m from her, past her sight but near enough that she is updated: FP
  let FP = null;
  for (let a = 0; a < 6.3 && !FP; a += 0.2) for (let d = 25; d <= 40 && !FP; d += 1) { const x = Math.round((w.bodies[RA].x + Math.sin(a) * d) * 2) / 2, z = Math.round((w.bodies[RA].z + Math.cos(a) * d) * 2) / 2;
    if (w.waterAt(x, z) === 0 && w.fieldAt(x, z) >= 1) FP = { x, z }; }
  // idle in A, the player at FP, out of her sight
  const idle = () => { place(RA); p.x = FP.x; p.z = FP.z; cam.px = p.x; cam.pz = p.z; };
  // the camera behind the player, looking past them at q
  const look = (q) => { const face = Math.atan2(q.x - p.x, q.z - p.z); cam.yaw = face + 0.45; cam.pitch = 0.22; p.yaw = face; cam.px = p.x; cam.pz = p.z; };
  const deep = (x, z) => { for (let k = 0; k < 8; k++) if (w.waterAt(x + Math.sin(k * 0.785), z + Math.cos(k * 0.785)) < 0.5) return false; return true; };
`;
// the player 2.5 m short of the bloater at `at` and to its right, the camera behind the player looking down on both
const SHOTCAM = `const a = 2.4, fx = Math.sin(a), fz = Math.cos(a), rx = -fz, rz = fx; cam.yaw = a; cam.pitch = 0.5;
    p.x = at.x - fx * 2.5 + rx * 1.4; p.z = at.z - fz * 2.5 + rz * 1.4; w.resolve(p, 0.6); p.yaw = a; p.state = "free"; cam.px = p.x; cam.pz = p.z; DF.sim(0.3);`;
const draw = `const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`;

// cave 99, the Fighter, a husk (set to state "hold" by hand) as the holder; `mk(dx)` stands the player dx metres in front of it
const hold = (name, body) =>
  step(name, `DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play"; const p = G.player, w = G.world; G.projs = [];
  const h0 = G.enemies.find((q) => q.type === "husk");
  const mk = (dx = 2) => { const e = DF.makeEnemy({ type: "husk", x: h0.x, z: h0.z, yaw: h0.yaw, node: -1 }); G.enemies = [e]; e.state = "idle";
    p.x = e.x + Math.sin(e.yaw) * dx; p.z = e.z + Math.cos(e.yaw) * dx; w.resolve(p, 0.6); p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.px = p.x; cam.pz = p.z;
    p.state = "free"; p.hp = p.maxHp; p.posture = 0; p.iframe = 0; p.kx = p.kz = 0; G.grabGrace = 0; return e; };
  const grab = (e, o) => { e.state = "hold"; return DF.grabPlayer(e, { dps: 0, tx: p.x, tz: p.z, speed: 0, ...o }); };
  ${body}`);


// sewer seed 5 with a grate that has open floor in front: the grabber "e" made at it as placement will (0.4 m out along
// the grate's yaw, facing out, `hx, hz` its spot). put(f, s) stands the player f m along its facing and s m to its right, free
// and unhurt; F and R are those two directions. Async, so a step can wait for the HUD.
const grabber = (name, body, cls = "fighter") => ({
  name,
  eval: `(async () => { const { G, cam } = DF; G.manual = true; DF.setClass("${cls}"); DF.newRun(5, "sewer"); DF.show("play"); G.state = "play";
  const p = G.player, w = G.world; G.projs = []; ${draw}
  const slots = () => [...document.querySelectorAll("#ebars .eb")].filter((d) => d.style.display !== "none").map((d) => ({ name: d.querySelector(".tag").textContent }));
  const keep = () => { p.hp = p.maxHp; p.posture = 0; }, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const S = DF.GRAB, A = DF.EDEF.grabber.atks.grab;
  let g = null, F = null, R = null;
  for (const q of w.grates) { const f = { x: Math.sin(q.yaw), z: Math.cos(q.yaw) }, r = { x: -f.z, z: f.x }, o = { x: q.x + f.x * 0.4, z: q.z + f.z * 0.4 };
    const ok = (d, s) => { const x = o.x + f.x * d + r.x * s, z = o.z + f.z * d + r.z * s; return w.fieldAt(x, z) >= 0.8 && w.los(o.x, o.z, x, z); };
    if ([1.5, 2.4, 3.5, 5].every((d) => ok(d, 0)) && ok(0.4, 1.5) && ok(0.4, -1.5) && w.fieldAt(o.x, o.z) >= 0.36) { g = q; F = f; R = r; break; } }
  if (!g) return { pass: false, why: "no grate with open floor in front" };
  const e = DF.makeEnemy({ type: "grabber", x: g.x + F.x * 0.4, z: g.z + F.z * 0.4, yaw: g.yaw, node: -1 }); e.hx = e.x; e.hz = e.z; e.hyaw = g.yaw; G.enemies = [e];
  const put = (f, s) => { p.x = e.x + F.x * f + R.x * s; p.z = e.z + F.z * f + R.z * s; w.resolve(p, p.r); p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z;
    p.state = "free"; p.hold = null; p.iframe = 0; p.kx = p.kz = 0; G.grabGrace = 0; p.lock = null; keep(); };
  // the camera looks along the wall, so the arm shows from the side
  const SHOT = () => { cam.yaw = Math.atan2(R.x, R.z); cam.pitch = 0.3; p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.px = p.x; cam.pz = p.z; };
  ${body}
  })()`,
});

export default [
  // ---- the helpers themselves ----
  step("bound is read from the definition, wallFoot holds the post", `
    const w = { ...DF.EDEF.husk, bound: "wall" };
    const a = { def: w }, b = { def: DF.EDEF.husk }, c = { hx: 3, hz: 4 };
    const c1 = { bound: DF.bound(a), plain: !DF.bound(b), boss: !DF.bound({ def: DF.EDEF.warden }),
      post: DF.wallFoot(c, 3, 4) === true, near: DF.wallFoot(c, 3.005, 4) === true, off: DF.wallFoot(c, 3.02, 4) === false && DF.wallFoot(c, 3, 3.98) === false };
    return { pass: Object.values(c1).every(Boolean) && typeof DF.waterGoal === "function" && typeof DF.waterFoot === "function", c1 };`),
  pool("a water-bound body stays in its own pool", STAYS),
  pool("a cave-in across its pool leaves it on water outside the rubble", `
    // thrown from the dry floor through the enemy
    DF.startCaveIn(e.x, e.z); DF.sim(2, keep);
    const c = { hit: e.hp < 9999, rubble: G.caveins.some((q) => q.phase === "stand"), foot: foot(), room: w.fieldAt(e.x, e.z) >= e.r, alive: !e.dead };
    return { pass: Object.values(c).every(Boolean), c, at: [e.x, e.z] };`, "sapper"),
  pool("keepFooting puts a body whose last spot is gone on the nearest footing", `
    // rock lands on the spot it stood on: the nearest point it can stand on is used, within 4 m
    e.x = at.x; e.z = at.z; DF.keepFooting(e);
    const id = w.addRock(at.x - 0.5, at.z, at.x + 0.5, at.z, 1.2); DF.keepFooting(e);
    const c = { moved: D(e, at) > 0.2, near: D(e, at) <= 4, foot: foot(), room: w.fieldAt(e.x, e.z) >= e.r, ok: D(e, { x: e.okx, z: e.okz }) < 0.001 };
    // nothing within 4 m: it stays put
    w.clearRocks(); e.x = 1e5; e.z = 1e5; const q = { x: e.x, z: e.z }; e.okx = 1e5; e.okz = 1e5; DF.keepFooting(e); c.stays = D(e, q) < 0.001;
    return { pass: Object.values(c).every(Boolean), c };`),
  // ---- the class tools treat a bound type like the boss ----
  cls("an Enforcer grapple pulls the player to a bound type", "enforcer", `
    const run = (type) => { const e = mk(type, 9); p.focus = 100; p.lock = e; const e0 = [e.x, e.z], p0 = [p.x, p.z]; let g = false, y = false;
      K("special"); DF.sim(0.8, () => { if (p.state === "grapple") g = true; if (e.yank) y = true; });
      return { g, y, e: Math.hypot(e.x - e0[0], e.z - e0[1]), p: Math.hypot(p.x - p0[0], p.z - p0[1]), yank: e.yank || null }; };
    const b = run("__b"), h = run("husk");
    const c = { pulled: b.g && b.p > 3, still: b.e < 0.5, noYank: !b.y && b.yank === null, control: h.y && !h.g && h.e > 3 };
    return { pass: Object.values(c).every(Boolean), c, b, h };`),
  cls("a Riftwalker execution leaves a bound type where it stands", "riftwalker", `
    const run = (type) => { const e = mk(type, 2); e.state = "stagger"; e.t = 0; e.dur = 3; const at = [e.x, e.z]; let top = 0, fell = false;
      DF.startExecute(e); DF.sim(1.6, () => { top = Math.max(top, e.y); if (e.state === "fall") fell = true; p.hp = p.maxHp; });
      return { dead: e.dead, top, fell, away: Math.hypot(e.x - at[0], e.z - at[1]) }; };
    const b = run("__b"), h = run("husk");
    const c = { dead: b.dead, flat: b.top < 0.05 && !b.fell, here: b.away < 0.01, control: h.dead && h.top > 1 };
    return { pass: Object.values(c).every(Boolean), c, b, h };`),
  cls("a Drop hole under a bound type does not take it", "riftwalker", `
    const run = (type) => { const e = mk(type, 6); let fell = false; DF.startDrop(e.x, e.z);
      DF.sim(DF.DROP.fuse + 0.4, () => { if (e.state === "fall") fell = true; p.hp = p.maxHp; }); return { fell, y: e.y, state: e.state }; };
    const b = run("__b"), h = run("husk");
    return { pass: !b.fell && h.fell, b, h };`),
  cls("a rift pair across a bound type leaves it on its side", "riftwalker", `
    const run = (type) => { const e = mk(type, 6), o = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: 0, node: -1 });
      const A = { x: e.x, y: 0, z: e.z + 0.5, yaw: 0, t: 0, life: 20, id: 901 }, B = { x: e.x + 12, y: 0, z: e.z, yaw: 0, t: 0, life: 20, id: 902 };
      G.rifts = [A, B]; const at = [e.x, e.z]; G.enemies = [e];
      DF.riftBodies({ p: [p.x, p.z], e: new Map([[e, [e.x, e.z + 1.2]]]) }); G.rifts = []; return Math.hypot(e.x - at[0], e.z - at[1]); };
    const b = run("__b"), h = run("husk");
    return { pass: b < 0.01 && h > 5, b, h };`),
  cls("a Sapper execution kicks no bound type and the charge goes off on it", "sapper", `
    const run = (type) => { const e = mk(type, 2), a = Math.atan2(p.x - e.x, p.z - e.z), o = DF.makeEnemy({ type: "husk", x: e.x + Math.sin(a) * 1.2, z: e.z + Math.cos(a) * 1.2, yaw: 0, node: -1 });
      G.enemies = [e, o]; o.state = "idle"; const o0 = o.hp; e.state = "stagger"; e.t = 0; e.dur = 3; const at = [e.x, e.z]; let kick = false;
      DF.startExecute(e); DF.sim(1, () => { if (e.kick) kick = true; p.hp = p.maxHp; });
      return { dead: e.dead, kick, away: Math.hypot(e.x - at[0], e.z - at[1]), hurt: o0 - o.hp }; };
    const b = run("__b"), h = run("husk");
    return { pass: b.dead && !b.kick && b.away < 0.01 && b.hurt > 0 && h.dead && h.kick && h.away > 1, b, h };`),
  // ---- the goal hook and routes ----
  pool("a water-bound type waits at the edge nearest the player", `
    DF.EBEH.__w.goal = DF.waterGoal; DF.EBEH.__w.canAttack = () => false;
    DF.alertE(e, true); e.state = "chase";
    let mid = null; DF.sim(6, (i) => { keep(); if (i === 299) mid = { x: e.x, z: e.z }; });
    // the footing point nearest the player, found by a finer scan than the hook's
    let best = null, bdist = 1e9;
    for (let x = e.x - 14; x <= e.x + 14; x += 0.25) for (let z = e.z - 14; z <= e.z + 14; z += 0.25) if (DF.waterFoot(e, x, z)) { const d = Math.hypot(x - p.x, z - p.z); if (d < bdist) { bdist = d; best = { x, z }; } }
    const toP = Math.atan2(p.x - e.x, p.z - e.z);
    const c = { near: D(e, best) < 1, face: Math.abs(DF.angDiff(e.yaw, toP)) < 0.3, still: !!mid && D(e, mid) < 0.2, foot: foot(), left: D(e, at) > 1 };
    return { pass: Object.values(c).every(Boolean), c, off: D(e, best), yaw: DF.angDiff(e.yaw, toP), moved: mid && D(e, mid) };`),
  pool("a goal hook leaves the attack choice alone", `
    // the player is on the enemy: it winds up an attack at once even though it steers for its goal point
    DF.EBEH.__w.goal = () => ({ x: e.x + 0.1, z: e.z });
    p.x = e.x + 1.0; p.z = e.z; DF.alertE(e, true); e.state = "chase"; e.cd = 0; let wind = false;
    DF.sim(3, () => { keep(); if (e.state === "wind") wind = true; });
    return { pass: wind, wind };`),
  step("a footed type walks routes straight", `
    DF.newRun(99); DF.show("play"); G.state = "play";
    const W = 16, H = 12, F = new Float32Array(17 * 13);
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) F[j * 17 + i] = j !== 6 ? 2 : i === 3 ? 0.8 : i === 12 || i === 13 ? 2 : -1;
    const f = { ...DF.fieldFns(F, 0, 0, W, H), blocks: [] }, real = G.world;
    DF.EDEF.__w = { ...DF.EDEF.husk, bound: "water", r: 0.9 }; DF.EBEH.__w = { foot: () => true };
    const run = (type) => { G.world = f; G.routeN = 0; const e = DF.makeEnemy({ type, x: 3, z: 2, yaw: 0, node: -1 }); e.r = 0.9; const ok = DF.setRoute(e, 3, 10); G.world = real; return { ok, n: e.route.length, e }; };
    const a = run("__w"), b = run("husk");
    const c = { footed: a.ok && a.n === 1 && a.e.route[0].x === 3 && a.e.route[0].z === 10, plain: b.ok && b.n > 1 };
    return { pass: Object.values(c).every(Boolean), c, a: a.n, b: b.n };`),
  // ---- hidden, safe and ambush ----
  {
    name: "hidden enemies cannot be hit, locked, aimed at or drawn",
    eval: `(async () => { const { G, cam } = DF; G.manual = true; DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; ${draw}
    G.enemies = []; let sp = null; for (let a = 0; a < 6.3 && !sp; a += 0.3) { const x = p.x + Math.sin(a) * 4, z = p.z + Math.cos(a) * 4; if (w.fieldAt(x, z) >= 1 && w.los(p.x, p.z, x, z)) sp = { x, z, a }; }
    if (!sp) return { pass: false, why: "no spot" };
    const e = DF.makeEnemy({ type: "husk", x: sp.x, z: sp.z, yaw: sp.a + Math.PI, node: -1 }); G.enemies.push(e); cam.yaw = sp.a; p.yaw = sp.a; cam.px = p.x; cam.pz = p.z;
    const hp = e.hp; await draw(); const c = { seen: e.vis === true, lockable: DF.pickLock() === e };
    e.hidden = true; DF.hitEnemy(e, 30, 10, { src: "melee" }); DF.explode(e.x, e.z, 5, 30, 10, DF.MAGENTA);
    c.hp = e.hp === hp && e.state === "idle" && !e.aware && e.posture === 0;
    c.noLock = DF.pickLock() === null; await draw(); c.noDraw = e.vis === false;
    e.hidden = false; e.safe = true; DF.hitEnemy(e, 30, 10, { src: "melee" }); c.safeHp = e.hp === hp && !e.aware && e.posture === 0 && e.flash === 0;
    c.safeLock = DF.pickLock() === e; await draw(); c.safeDraw = e.vis === true;
    e.safe = false; DF.hitEnemy(e, 30, 10, { src: "melee" }); c.back = e.hp < hp;
    return { pass: Object.values(c).every(Boolean), c }; })()`,
  },
  field("a hidden enemy is skipped by the melee loop, shots, mines and separate", `
    const q = spot(1.6); if (!q) return { pass: false, why: "no spot" };
    const mk = () => { const e = DF.makeEnemy({ type: "husk", x: q.x, z: q.z, yaw: q.a + Math.PI, node: -1 }); G.enemies = [e]; return e; };
    const out = {};
    // a swing
    let e = mk(); e.hidden = true; p.yaw = q.a; p.state = "free"; DF.taps[DF.BIND.light] = true; DF.sim(0.6, keep); out.swing = e.hp === e.def.hp;
    // a shot
    e = mk(); e.hidden = true; G.projs.push({ x: q.x - Math.sin(q.a) * 1, y: 1, z: q.z - Math.cos(q.a) * 1, vx: Math.sin(q.a) * 20, vz: Math.cos(q.a) * 20, life: 0.5, own: "p", dmg: 9, post: 5, kind: "bolt", c: [1, 1, 1] });
    DF.sim(0.3, keep); out.shot = e.hp === e.def.hp; G.projs = [];
    // a mine
    e = mk(); e.hidden = true; const m = DF.plantMine(q.x, q.z); DF.sim(1.2, keep); out.mine = G.mines.includes(m); G.mines = [];
    // separate
    e = mk(); e.hidden = true; const o = DF.makeEnemy({ type: "husk", x: q.x + 0.3, z: q.z, yaw: 0, node: -1 }); const e0 = [e.x, e.z]; out.sep = true;
    for (const order of [[e, o], [o, e]]) { G.enemies = order; DF.separate(); if (e.x !== e0[0] || e.z !== e0[1]) out.sep = false; }
    return { pass: Object.values(out).every(Boolean), out };`),
  field("a safe enemy is passed over by shots, mines, wires and aim assist", `
    // e safe 3 m out, o 6 m out on the same line behind it
    let a = null; for (let t = 0; t < 6.3 && a === null; t += 0.1) { const ok = (d) => w.fieldAt(p.x + Math.sin(t) * d, p.z + Math.cos(t) * d) >= 1.2;
      const side = (k) => w.fieldAt(p.x + Math.sin(t) * 4.5 - Math.cos(t) * k, p.z + Math.cos(t) * 4.5 + Math.sin(t) * k) >= 0.4;
      if ([2, 3, 4.5, 6].every(ok) && side(1.4) && side(-1.4) && w.los(p.x, p.z, p.x + Math.sin(t) * 6, p.z + Math.cos(t) * 6)) a = t; }
    if (a === null) return { pass: false, why: "no line" };
    const at = (d, side = 0) => ({ x: p.x + Math.sin(a) * d - Math.cos(a) * side, z: p.z + Math.cos(a) * d + Math.sin(a) * side });
    const mk = (q) => { const e = DF.makeEnemy({ type: "husk", x: q.x, z: q.z, yaw: a + Math.PI, node: -1 }); e.hx = e.x; e.hz = e.z; return e; };
    const hold = (es) => () => { keep(); for (const e of es) { e.cd = 99; e.state = "idle"; e.x = e.hx; e.z = e.hz; } };
    const out = {}, p0 = { x: p.x, z: p.z };
    // a shot flies past the safe one and lands on the one behind
    for (const safe of [true, false]) { const e = mk(at(3)), o = mk(at(6)); e.safe = safe; G.enemies = [e, o]; G.projs = [];
      G.projs.push({ x: p.x + Math.sin(a) * 0.7, y: 1.25, z: p.z + Math.cos(a) * 0.7, vx: Math.sin(a) * 24, vz: Math.cos(a) * 24, life: 1, own: "p", dmg: 9, post: 5, kind: "bolt", c: [1, 1, 1] });
      DF.sim(0.5, hold([e, o])); out[safe ? "shotSafe" : "shotControl"] = safe ? e.hp === e.def.hp && o.hp < o.def.hp : e.hp < e.def.hp && o.hp === o.def.hp; G.projs = []; }
    // a mine at its feet, and a wire across it, set off only by one that is not safe
    for (const safe of [true, false]) { const e = mk(at(4.5)); e.safe = safe; G.enemies = [e]; G.mines = [];
      const m = DF.plantMine(e.x, e.z); DF.sim(1.2, hold([e])); out[safe ? "mineSafe" : "mineControl"] = safe === G.mines.includes(m);
      G.mines = []; const s1 = at(4.5, 1.4), s2 = at(4.5, -1.4), m1 = DF.plantMine(s1.x, s1.z), m2 = DF.plantMine(s2.x, s2.z);
      const wired = m1.links.includes(m2) || m2.links.includes(m1); DF.sim(1.2, hold([e]));
      out[safe ? "wireSafe" : "wireControl"] = wired && safe === (G.mines.includes(m1) && G.mines.includes(m2)); G.mines = []; }
    p.x = p0.x; p.z = p0.z;
    // aim assist: the safe one dead ahead is passed over for one off to the side, unless it is locked
    const e = mk(at(3)), o = mk(at(3.5, 1.2)); G.enemies = [e, o]; p.lock = null; cam.yaw = a;
    const toE = Math.atan2(e.x - p.x, e.z - p.z), toO = Math.atan2(o.x - p.x, o.z - p.z), near = (x, y) => Math.abs(DF.angDiff(x, y)) < 1e-6;
    out.aimControl = near(DF.aimYaw(a), toE) && near(DF.aimRanged(), toE);
    e.safe = true; out.aimSafe = near(DF.aimYaw(a), toO) && near(DF.aimRanged(), toO);
    p.lock = e; out.aimLock = near(DF.aimYaw(a), toE) && near(DF.aimRanged(), toE); p.lock = null;
    return { pass: Object.values(out).every(Boolean), out };`),
  field("a hidden enemy is not the relock target and not a staggered execution", `
    const a = spot(3), b = spot(5, 1.5); if (!a || !b) return { pass: false, why: "no spots" };
    const e1 = DF.makeEnemy({ type: "husk", x: a.x, z: a.z, yaw: 0, node: -1 }), e2 = DF.makeEnemy({ type: "husk", x: b.x, z: b.z, yaw: 0, node: -1 });
    G.enemies = [e1, e2]; e1.aware = e2.aware = true; e1.hidden = true; p.lock = e2; DF.kill(e2);
    const c = { relock: p.lock === null };
    e1.state = "stagger"; e1.t = 0; e1.dur = 3; p.x = e1.x + 1; p.z = e1.z; p.state = "free"; p.yaw = Math.atan2(e1.x - p.x, e1.z - p.z); DF.taps[DF.BIND.light] = true; DF.sim(0.3, keep);
    c.noExec = p.state !== "execute" && !e1.dead;
    return { pass: Object.values(c).every(Boolean), c, state: p.state };`),
  field("ambush types take no part in packs", `
    DF.EDEF.__a = { ...DF.EDEF.rat, ambush: true };
    const near = spot(3), far = spot(9, 3.1); if (!near || !far) return { pass: false, why: "no spots" };
    // one hunting that sees the player and one idle, out of its own sight (facing away, beyond 3 m)
    const run = (callerType, idleType) => { G.enemies = [];
      const c = DF.makeEnemy({ type: callerType, x: near.x, z: near.z, yaw: near.a + Math.PI, node: -1 }), o = DF.makeEnemy({ type: idleType, x: far.x, z: far.z, yaw: far.a, node: -1 });
      G.enemies = [c, o]; c.hx = c.x; c.hz = c.z; o.hx = o.x; o.hz = o.z; c.aware = true; c.state = "chase"; c.lost = 0; c.lsx = p.x; c.lsz = p.z; c.lvx = c.lvz = 0;
      DF.sim(1, () => { keep(); c.cd = 9; }); return { woke: o.aware || o.state !== "idle", state: o.state }; };
    const r = { control: run("rat", "rat"), amb: run("rat", "__a"), caller: run("__a", "rat") };
    return { pass: r.control.woke && !r.amb.woke && !r.caller.woke, r };`),
  field("a neighbour's alert never wakes an ambush type, and an ambush type's alert wakes no neighbour", `
    DF.EDEF.__a = { ...DF.EDEF.rat, ambush: true };
    const a = spot(3), b = spot(4, 1.0), c = spot(5, 2.0); if (!a || !b || !c) return { pass: false, why: "no spots" };
    const mk = (type, q) => { const e = DF.makeEnemy({ type, x: q.x, z: q.z, yaw: 0, node: -1 }); e.alertIn = -1; return e; };
    const r = mk("rat", a), amb = mk("__a", b), h = mk("husk", c);
    G.enemies = [r, amb, h]; DF.alertE(r, true);
    const out = { control: h.alertIn > 0 && h.alertBy === r, skipped: !(amb.alertIn > 0) && amb.alertBy === null && !amb.aware };
    // the other way: an ambush type alerted (a hit on it) wakes neither the rat nor the husk
    const r2 = mk("rat", a), amb2 = mk("__a", b), h2 = mk("husk", c);
    G.enemies = [r2, amb2, h2]; DF.alertE(amb2, true);
    out.self = amb2.aware; out.none = !(r2.alertIn > 0) && !(h2.alertIn > 0) && !r2.aware && !h2.aware;
    return { pass: Object.values(out).every(Boolean), out };`),
  field("a lock on an enemy that turns hidden is dropped", `
    const q = spot(4); if (!q) return { pass: false, why: "no spot" };
    const e = DF.makeEnemy({ type: "husk", x: q.x, z: q.z, yaw: 0, node: -1 }); e.aware = true; G.enemies = [e]; e.cd = 99;
    p.lock = e; DF.sim(2 / 60, () => { keep(); e.cd = 99; }); const kept = p.lock === e;
    e.hidden = true; DF.sim(2 / 60, keep);
    return { pass: kept && p.lock === null, kept, lock: !!p.lock };`),
  field("husks and rats separate, take a hit and route as before", `
    const q = spot(6, 0, 2.5) || spot(9, 0, 2.5) || spot(12, 0, 2.5); if (!q) return { pass: false, why: "no spot" };
    const out = {}, p0 = { x: p.x, z: p.z };
    // two unbound bodies overlapping share the push equally, whichever is first
    for (const type of ["husk", "rat"]) {
      p.x = p0.x; p.z = p0.z; const a = DF.makeEnemy({ type, x: q.x, z: q.z, yaw: 0, node: -1 }), b = DF.makeEnemy({ type, x: q.x + 0.2, z: q.z, yaw: 0, node: -1 });
      G.enemies = [a, b]; const ax = a.x, bx = b.x; DF.separate();
      out[type + "Sep"] = Math.abs((a.x - ax) + (b.x - bx)) < 1e-9 && Math.abs(Math.abs(a.x - ax) - Math.abs(b.x - bx)) < 1e-9 && a.x < ax && b.x > bx;
      // the player is pushed by weight 0.6 (no poise) or 1, as the old rule gave
      const c = DF.makeEnemy({ type, x: q.x, z: q.z, yaw: 0, node: -1 }); G.enemies = [c]; p.x = c.x + 0.3; p.z = c.z; p.state = "free"; const cx = c.x; DF.separate();
      out[type + "Push"] = c.x < cx && !c.hidden && !c.safe;
      // a hit lands: damage, flash, hunt, posture
      const h = DF.makeEnemy({ type, x: q.x, z: q.z, yaw: 0, node: -1 }); G.enemies = [h]; const hp = h.hp; DF.hitEnemy(h, 5, 10, { src: "melee" });
      out[type + "Hit"] = h.hp < hp && h.flash > 0 && h.aware && h.posture > 0;
      out[type + "Flags"] = !h.hidden && !h.safe && !h.def.bound && !h.def.ambush;
    }
    // a route round a corner still has more than one point for both
    const W = 16, H = 12, F = new Float32Array(17 * 13);
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) F[j * 17 + i] = j !== 6 ? 2 : i === 3 ? 0.8 : i === 12 || i === 13 ? 2 : -1;
    const f = { ...DF.fieldFns(F, 0, 0, W, H), blocks: [] }, real = G.world;
    for (const type of ["husk", "rat"]) { G.world = f; G.routeN = 0; const e = DF.makeEnemy({ type, x: 3, z: 2, yaw: 0, node: -1 }); e.r = 0.9; DF.setRoute(e, 3, 10); G.world = real; out[type + "Route"] = e.route.length > 1; }
    return { pass: Object.values(out).every(Boolean), out };`),
  // ---- being held ----
  hold("a hold lasts HOLD.max and lets go", `
    const e = mk(); const ok = grab(e, { dps: 5 });
    DF.sim(1.9); const mid = p.state, hasHold = !!p.hold && p.hold.by === e;
    DF.sim(0.2);
    const c = { ok, mid: mid === "held", hasHold, free: p.state === "free", safe: p.iframe > 0, grace: G.grabGrace > 0, gone: p.hold === null };
    return { pass: Object.values(c).every(Boolean), c, state: p.state, iframe: p.iframe, grace: G.grabGrace };`),
  hold("each dodge press cuts the hold by HOLD.mash", `
    const run = (code) => { const e = mk(); grab(e, { dps: 0 }); let dodged = false;
      DF.sim(0.8, (i) => { if (i % 6 === 0 && i < 24) DF.taps[code] = true; if (p.state === "dodge") dodged = true; });
      return { free: p.state === "free", dodged }; };
    const k = run(DF.BIND.dodge), t = run("T:dodge");
    const c = { kFree: k.free, kDodge: !k.dodged, tFree: t.free, tDodge: !t.dodged };
    return { pass: Object.values(c).every(Boolean), c, k, t };`),
  hold("a hold with no mashing is not cut short by other buttons", `
    const e = mk(); grab(e, { dps: 0 });
    DF.sim(1.5, (i) => { DF.taps[DF.BIND.light] = true; DF.taps[DF.BIND.heavy] = true; DF.taps[DF.BIND.tool] = true; DF.taps[DF.BIND.heal] = true; DF.taps[DF.BIND.special] = true; });
    return { pass: p.state === "held" && p.hold.t > 1.4 && p.hold.t < 1.6, state: p.state, t: p.hold && p.hold.t };`),
  hold("a hold drags the player", `
    const e = mk(); let T = null;
    for (let a = 0; a < 6.3 && !T; a += 0.3) { const x = p.x + Math.sin(a) * 3, z = p.z + Math.cos(a) * 3;
      if (w.fieldAt(x, z) >= 1 && w.los(p.x, p.z, x, z) && Math.hypot(x - e.x, z - e.z) > 4) T = { x, z }; }
    if (!T) return { pass: false, why: "no target" };
    grab(e, { tx: T.x, tz: T.z, speed: 4 }); DF.sim(1);
    const d = Math.hypot(p.x - T.x, p.z - T.z);
    return { pass: d < 0.3 && p.state === "held", d };`),
  hold("held damage ticks through hurtPlayer and ignores guard", `
    const run = (pre) => { const e = mk(); p.state = pre; p.hp = p.maxHp; const hp0 = p.hp; const ok = grab(e, { dps: 10 }); DF.sim(2.2); return { ok, loss: hp0 - p.hp, state: p.state }; };
    const a = run("free"), b = run("guard");
    const c = { aTook: a.ok && Math.abs(a.loss - 20) <= 1, bTook: b.ok && Math.abs(b.loss - 20) <= 1, same: Math.abs(a.loss - b.loss) < 0.01 };
    return { pass: Object.values(c).every(Boolean), c, a, b };`),
  hold("a dot tick through guard and a perfect dodge window does neither", `
    const e = mk(); p.state = "guard"; p.guardT = 0; const hp0 = p.hp;
    const r = DF.hurtPlayer(4, e, { dmg: 4, dot: true });
    const c = { hit: r === "hit" && hp0 - p.hp === 4, state: p.state === "guard", kb: p.kx === 0 && p.kz === 0 };
    p.state = "dodge"; p.iframe = 0.3; p.pdUsed = false; const f0 = p.focus; const r2 = DF.hurtPlayer(4, e, { dmg: 4, dot: true });
    c.none = r2 === "none" && p.focus === f0 && !p.pdUsed;
    return { pass: Object.values(c).every(Boolean), c, r, r2 };`),
  hold("the holder's death or stagger frees the player", `
    const run = (how) => { const e = mk(); grab(e, { dps: 0 }); DF.sim(0.3); const was = p.state; how(e); DF.sim(1 / 60); return { was, now: p.state }; };
    const k = run((e) => DF.kill(e)), s = run((e) => DF.stagger(e));
    const c = { kHeld: k.was === "held", kFree: k.now === "free", sHeld: s.was === "held", sFree: s.now === "free" };
    return { pass: Object.values(c).every(Boolean), c, k, s };`),
  hold("a holder killed just before a tick deals it no damage", `
    const e = mk(); grab(e, { dps: 10 }); DF.sim(DF.HOLD.tick - 1 / 60 - 1e-6); const hp0 = p.hp, was = p.state, tick = p.hold && p.hold.tick;
    DF.kill(e); DF.sim(1 / 60);
    return { pass: was === "held" && p.hp === hp0 && p.state !== "held" && p.hold === null, was, loss: hp0 - p.hp, state: p.state, tick };`),
  hold("no grab during a dodge or the grace, and one holder at a time", `
    const e = mk(), o = DF.makeEnemy({ type: "husk", x: e.x, z: e.z, yaw: 0, node: -1 }); G.enemies = [e, o];
    const c = {}; const g = (en) => { en.state = "hold"; return DF.grabPlayer(en, { dps: 0, tx: p.x, tz: p.z, speed: 0 }); };
    p.iframe = 0.3; c.iframe = g(e) === false; p.iframe = 0;
    for (const st of ["dead", "execute", "blink", "inspect", "grapple"]) { p.state = st; c[st] = g(e) === false; } p.state = "free";
    G.state = "pause"; c.pause = g(e) === false; G.state = "play";
    c.first = g(e) === true; c.second = g(o) === false && p.hold.by === e;
    DF.releaseHold(); c.grace = G.grabGrace > 0 && g(e) === false;
    DF.sim(DF.HOLD.grace + 0.1); p.iframe = 0; c.after = g(e) === true;
    return { pass: Object.values(c).every(Boolean), c };`),
  hold("a hit just before the grab leaves no knockback, and a grab may take a hit player", `
    const e = mk(); DF.hurtPlayer(10, e, { dmg: 10 }); const was = p.state, kick = Math.hypot(p.kx, p.kz);
    const ok = grab(e, { dps: 0 }); DF.sim(0.05);
    return { pass: was === "hit" && kick > 1 && ok && p.state === "held" && p.kx === 0 && p.kz === 0 && p.vx === 0 && p.vz === 0, was, kick, ok, state: p.state };`),
  hold("other hits land on a held player but do not free them", `
    const e = mk(), o = DF.makeEnemy({ type: "husk", x: e.x + 3, z: e.z, yaw: 0, node: -1 }); G.enemies = [e, o]; grab(e, { dps: 0 });
    const hp0 = p.hp; const r = DF.hurtPlayer(15, o, { dmg: 15 }); DF.sim(0.2);
    return { pass: r === "hit" && hp0 - p.hp === 15 && p.state === "held" && p.kx === 0 && p.kz === 0, r, loss: hp0 - p.hp, state: p.state };`),
  hold("dying while held ends the hold", `
    const e = mk(); p.hp = 3; grab(e, { dps: 10 }); DF.sim(0.7);
    const c = { dead: p.state === "dead", noHold: p.hold === null, rec: e.state === "rec", grace: G.grabGrace === 0 };
    DF.respawn(); c.free = p.state === "free" && p.hold === null && G.grabGrace === 0;
    return { pass: Object.values(c).every(Boolean), c, state: p.state, est: e.state };`),
  hold("a new run clears a hold", `
    const e = mk(); grab(e, { dps: 0 }); DF.sim(0.2); DF.newRun(99); const q = DF.G.player;
    return { pass: q.state === "free" && q.hold === null && DF.G.grabGrace === 0 };`),
  hold("a hold carries on through a pause menu", `
    const e = mk(); grab(e, { dps: 0 }); DF.sim(0.5); const t0 = p.hold.t;
    DF.show("pause"); DF.show("play"); G.state = "play";
    return { pass: p.state === "held" && !!p.hold && p.hold.t === t0, state: p.state, t0 };`),
  {
    name: "the prompt names the dodge input while held",
    eval: `(async () => { const { G, cam } = DF; G.manual = true; DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; ${draw}
    const h0 = G.enemies.find((q) => q.type === "husk"); const e = DF.makeEnemy({ type: "husk", x: h0.x, z: h0.z, yaw: h0.yaw, node: -1 }); G.enemies = [e];
    p.x = e.x + Math.sin(e.yaw) * 2; p.z = e.z + Math.cos(e.yaw) * 2; w.resolve(p, 0.6); cam.px = p.x; cam.pz = p.z; cam.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    const el = document.getElementById("prompt"); await draw(); const before = el.textContent;
    e.state = "hold"; DF.grabPlayer(e, { dps: 0, tx: p.x, tz: p.z, speed: 0 }); DF.sim(0.2); await draw();
    const during = el.textContent, shown = el.style.display === "block", dodge = document.querySelector("#prompt kbd").textContent;
    DF.releaseHold(); DF.sim(0.1); await draw(); const after = el.textContent;
    return { pass: during.includes("Break free") && shown && dodge === DF.keyName(DF.BIND.dodge) && !before.includes("Break free") && !after.includes("Break free"), before, during, dodge, after }; })()`,
  },
  {
    name: "a held player is drawn struggling",
    eval: `(async () => { const { G, cam } = DF; G.manual = true; DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; ${draw}
    const h0 = G.enemies.find((q) => q.type === "husk"); const e = DF.makeEnemy({ type: "husk", x: h0.x, z: h0.z, yaw: h0.yaw, node: -1 }); G.enemies = [e];
    p.x = e.x + Math.sin(e.yaw) * 2; p.z = e.z + Math.cos(e.yaw) * 2; w.resolve(p, 0.6); p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    cam.px = p.x; cam.pz = p.z; cam.yaw = p.yaw + Math.PI; cam.pitch = 0.25;
    e.state = "hold"; DF.grabPlayer(e, { dps: 0, tx: p.x, tz: p.z, speed: 0 }); DF.taps[DF.BIND.dodge] = true; DF.sim(0.3); await draw();
    const f = p.fig; const arms = [f.armR.r[0], f.armL.r[0]];
    const c = { armsUp: arms[0] < -1.2 && arms[1] < -1.2, held: p.state === "held" };
    return { pass: Object.values(c).every(Boolean), c, arms }; })()`,
    shot: "t24-held",
  },
  // ---- the bloater ----
  pool("a bloater stays in water", STAYS, "fighter", "bloater"),
  step("a bloater in a gutter follows the player along the tunnel without leaving it", `
    DF.setClass("fighter"); DF.newRun(5, "sewer"); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; G.enemies = []; G.projs = [];
    // a tunnel gutter (a body with no room) with a straight run: its water points ordered along the long axis,
    // and for each metre of the run a dry spot 2.8 m to the side
    const tries = [];
    for (const b of w.bodies.filter((q) => q.room === -1 && q.n >= 30)) {
      const pts = []; for (let x = b.x - 40; x <= b.x + 40; x += 0.5) for (let z = b.z - 40; z <= b.z + 40; z += 0.5) if (w.waterAt(x, z) >= 0.5 && w.bodyAt(x, z) === b.id) pts.push([x, z]);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI, ux = Math.sin(a), uz = Math.cos(a), nx = uz, nz = -ux;
        const us = pts.map((q) => q[0] * ux + q[1] * uz), lo = Math.min(...us);
        for (const dir of [1, -1]) {
          const path = []; let ok = true;
          for (let t = 0; t <= 6.001 && ok; t += 0.5) {
            const u = dir > 0 ? lo + 0.3 + t : Math.max(...us) - 0.3 - t, sl = pts.filter((q, i) => Math.abs(us[i] - u) <= 0.5);
            if (!sl.length) { ok = false; break; }
            const c = [sl.reduce((m, q) => m + q[0], 0) / sl.length, sl.reduce((m, q) => m + q[1], 0) / sl.length];
            let sp = null; for (const sd of [1, -1]) { const x = c[0] + nx * sd * 2.8, z = c[1] + nz * sd * 2.8; if (w.waterAt(x, z) === 0 && w.fieldAt(x, z) >= 0.6 && w.los(c[0], c[1], x, z)) { sp = { x, z }; break; } }
            if (!sp) ok = false; else path.push({ c, sp });
          }
          if (ok) tries.push({ b, path, pts });
        }
      }
    }
    if (!tries.length) return { pass: false, why: "no straight gutter run" };
    const run = tries[0], first = run.path[0];
    // it starts on the water point with room for its body nearest the start of the run
    const st = run.pts.filter((q) => w.fieldAt(q[0], q[1]) >= 0.5).sort((q, o) => Math.hypot(q[0] - first.c[0], q[1] - first.c[1]) - Math.hypot(o[0] - first.c[0], o[1] - first.c[1]))[0];
    const e = DF.makeEnemy({ type: "bloater", x: st[0], z: st[1], yaw: 0, node: -1 }); e.hx = e.x; e.hz = e.z; G.enemies = [e];
    const place = (i) => { const f = Math.min(1, i / 600) * (run.path.length - 1), j = Math.min(run.path.length - 2, Math.floor(f)), k = f - j, A = run.path[j].sp, B = run.path[j + 1].sp;
      p.x = A.x + (B.x - A.x) * k; p.z = A.z + (B.z - A.z) * k; p.hp = p.maxHp; p.posture = 0; };
    place(0); DF.alertE(e, true); e.state = "chase";
    let bad = 0, jump = 0, last = { x: e.x, z: e.z }, total = 0;
    DF.sim(10, (i) => { place(i); const d = Math.hypot(e.x - last.x, e.z - last.z); jump = Math.max(jump, d); total += d; last = { x: e.x, z: e.z }; if (!DF.waterFoot(e, e.x, e.z)) bad++; });
    const c = { alive: !e.dead, foot: bad === 0, moved: total >= 2, smooth: jump <= 0.5 };
    return { pass: Object.values(c).every(Boolean), c, bad, jump, total, n: run.path.length, body: run.b.id };`),
  pool("its burst leaves a cloud that hurts everyone in it", `
    // the player 1 m from the burst on one side, a rat 1 m off on the other that is stunned (so it stays in the gas) and a
    // free rat 1 m off to the side, which runs for the player and so out of the cloud after a tick
    const mkr = (x, z) => { const r = DF.makeEnemy({ type: "rat", x, z, yaw: 0, node: -1 }); r.hx = r.x; r.hz = r.z; G.enemies.push(r); return r; };
    const r = mkr(e.x - 1, e.z), f = mkr(e.x, e.z + 1);
    r.state = "stagger"; r.t = 0; r.dur = 4; r.posture = 0;
    p.x = e.x + 1; p.z = e.z; p.state = "free"; cam.px = p.x; cam.pz = p.z; p.iframe = 0;
    keep(); const hp0 = p.hp; let hurt = false; DF.kill(e);
    const made = G.clouds.length === 1 && G.clouds[0].r === DF.CLOUD.r;
    DF.sim(3, () => { r.cd = f.cd = 99; if (p.state === "hit") hurt = true; });
    const loss = hp0 - p.hp, ideal = DF.CLOUD.dmg * 6;
    DF.sim(0.2, () => { r.cd = f.cd = 99; });
    const c = { made, player: Math.abs(loss - ideal) <= DF.CLOUD.dmg, never: !hurt, rat: r.dead || r.hp <= 0, free: f.hp < 18, gone: G.clouds.length === 0 };
    return { pass: Object.values(c).every(Boolean), c, loss, ideal, rat: r.hp, free: f.hp };`, "fighter", "bloater"),
  pool("the cloud ignores guard", `
    const run = (guard) => { G.enemies = []; G.clouds = []; p.x = e.x + 1; p.z = e.z; p.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.state = guard ? "guard" : "free"; p.iframe = 0; p.guardT = 5; keep(); const hp0 = p.hp;
      G.clouds.push({ x: e.x, z: e.z, r: DF.CLOUD.r, t: 0, tick: 0 }); let st = true;
      DF.sim(3.2, () => { p.posture = 0; if (guard) { p.state = "guard"; p.yaw = Math.atan2(e.x - p.x, e.z - p.z); DF.keys[DF.BIND.guard] = true; } if (p.state === "hit" || p.state === "gbreak") st = false; });
      DF.keys[DF.BIND.guard] = false; return { loss: hp0 - p.hp, st }; };
    const a = run(false), b = run(true);
    const c = { took: a.loss >= DF.CLOUD.dmg * 5 && a.loss <= DF.CLOUD.dmg * 7, same: Math.abs(a.loss - b.loss) < 0.01, still: a.st && b.st };
    return { pass: Object.values(c).every(Boolean), c, a, b };`, "fighter", "bloater"),
  pool("it can be hit from the bank", `
    // the player on dry floor just past the shore, the bloater awake: it comes to the shore, in reach of a light attack
    const P2 = { x: e.x + Math.sin(sh.a) * (sh.s + 0.7), z: e.z + Math.cos(sh.a) * (sh.s + 0.7) };
    if (w.waterAt(P2.x, P2.z) !== 0 || w.fieldAt(P2.x, P2.z) < 0.6) return { pass: false, why: "no dry bank", P2 };
    p.x = P2.x; p.z = P2.z; cam.px = p.x; cam.pz = p.z; DF.alertE(e, true); e.state = "chase";
    const range = DF.MOVES[p.cls.chain].range; let t = null;
    DF.sim(10, (i) => { keep(); if (D(e, p) <= range) { t = i / 60; return false; } });
    const hp0 = e.hp; DF.hitEnemy(e, 5, 5, { src: "melee" });
    const c = { near: t !== null, hurt: e.hp < hp0, foot: foot() };
    return { pass: Object.values(c).every(Boolean), c, t, range, d: D(e, p) };`, "fighter", "bloater"),
  pool("a cloud tick is damage only: no knock, flinch, focus or hitstop for what it hurts", `
    // a husk (42 hp, held on its spot) outlasts the cloud's first ticks, so it shows what a tick does to a living enemy
    const h = DF.makeEnemy({ type: "husk", x: e.x + 1, z: e.z, yaw: 0, node: -1 }); h.hx = h.x; h.hz = h.z; G.enemies = [h]; DF.alertE(h, true);
    p.x = e.x - 8; p.z = e.z; cam.px = p.x; cam.pz = p.z; keep(); p.focus = 10; G.hitstop = 0;
    G.clouds = [{ x: h.x, z: h.z, r: DF.CLOUD.r, t: 0, tick: 0 }]; let hit = false, knock = 0, stop = 0;
    DF.sim(1.2, () => { h.cd = 99; h.x = h.hx; h.z = h.hz; keep(); if (h.state === "hit") hit = true; knock = Math.max(knock, Math.hypot(h.kx, h.kz)); stop = Math.max(stop, G.hitstop); });
    const c = { dmg: Math.abs((42 - h.hp) - DF.CLOUD.dmg * 2) <= DF.CLOUD.dmg, noHit: !hit, noKnock: knock === 0, focus: p.focus === 10, stop: stop === 0 };
    return { pass: Object.values(c).every(Boolean), c, hp: h.hp, posture: h.posture };`, "fighter", "bloater"),
  pool("a cloud can burst another bloater", `
    // the player stands 1 m the other side of the burst, so the second bloater floats through the gas toward them
    const b2 = DF.makeEnemy({ type: "bloater", x: e.x + 1, z: e.z, yaw: 0, node: -1 }); b2.hx = b2.x; b2.hz = b2.z; G.enemies.push(b2);
    p.x = e.x - 1; p.z = e.z; cam.px = p.x; cam.pz = p.z; keep(); DF.kill(e); let max = G.clouds.length;
    DF.sim(3, () => { keep(); max = Math.max(max, G.clouds.length); });
    return { pass: b2.dead && max === 2, dead: b2.dead, hp: b2.hp, max };`, "fighter", "bloater"),
  { name: "the bloater, one on the water", eval: `(() => { const { G, cam } = DF; G.manual = true; DF.setClass("fighter"); DF.newRun(5, "sewer"); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; G.enemies = []; G.projs = [];
    const big = w.bodies.filter((b) => w.nodes[b.room] && w.nodes[b.room].kind === "pool").sort((a, b) => b.n - a.n)[0];
    let at = null, bd = -1; for (let x = big.x - 25; x <= big.x + 25; x += 0.5) for (let z = big.z - 25; z <= big.z + 25; z += 0.5) {
      if (w.waterAt(x, z) !== 1 || w.bodyAt(x, z) !== big.id || w.fieldAt(x, z) < 1) continue;
      let m = 99; for (let k = 0; k < 8; k++) { let d = 0; while (d < 12 && w.waterAt(x + Math.sin(k * 0.785) * d, z + Math.cos(k * 0.785) * d) >= 0.5) d += 0.5; m = Math.min(m, d); }
      if (m > bd) { bd = m; at = { x, z }; } }
    const e = DF.makeEnemy({ type: "bloater", x: at.x, z: at.z, yaw: 0, node: -1 }); e.hx = e.x; e.hz = e.z; G.enemies = [e];
    ${SHOTCAM}
    e.yaw = a + 2.6; DF.sim(0.2);
    return { pass: true, at, bd }; })()`, wait: 400, shot: "t24-bloater" },
  { name: "the cloud a moment after a burst", eval: `(() => { const { G, cam } = DF; G.manual = true; DF.setClass("fighter"); DF.newRun(5, "sewer"); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; G.enemies = []; G.projs = [];
    const big = w.bodies.filter((b) => w.nodes[b.room] && w.nodes[b.room].kind === "pool").sort((a, b) => b.n - a.n)[0];
    let at = null, bd = -1; for (let x = big.x - 25; x <= big.x + 25; x += 0.5) for (let z = big.z - 25; z <= big.z + 25; z += 0.5) {
      if (w.waterAt(x, z) !== 1 || w.bodyAt(x, z) !== big.id || w.fieldAt(x, z) < 1) continue;
      let m = 99; for (let k = 0; k < 8; k++) { let d = 0; while (d < 12 && w.waterAt(x + Math.sin(k * 0.785) * d, z + Math.cos(k * 0.785) * d) >= 0.5) d += 0.5; m = Math.min(m, d); }
      if (m > bd) { bd = m; at = { x, z }; } }
    const e = DF.makeEnemy({ type: "bloater", x: at.x, z: at.z, yaw: 0, node: -1 }); e.hx = e.x; e.hz = e.z; G.enemies = [e];
    ${SHOTCAM}
    DF.kill(e); DF.sim(0.8, () => { p.hp = p.maxHp; });
    return { pass: G.clouds.length === 1, n: G.clouds.length }; })()`, wait: 400, shot: "t24-cloud" },
  // ---- the eel ----
  pool("an eel stays in water", STAYS, "fighter", "eel"),
  pool("the eel's shock hurts only those in its pool", EELSET + `
    // a rat and a bloater are not needed here: a rat in each pool, a second eel in A, and the player in A, in B or on dry floor
    const run = (where) => {
      taken.length = 0; const rA = mkr("rat", spotA(4)), rB = mkr("rat", spotB(0)), e2 = mkr("eel", spotA(3));
      G.enemies = [e, rA, rB, e2]; for (const q of [rA, rB, e2]) { q.hx = q.x; q.hz = q.z; }
      const s = where === "A" ? spotA(2.5) : where === "B" ? spotB(1) : sh.P;
      p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; p.state = "free"; p.iframe = 0; p.hp = p.maxHp; p.kx = p.kz = 0;
      e.shockT = 0; e.glowT = 0; G.shocks = []; aggro(e);
      e.shockT = DF.EEL.every - 0.01; let fired = false;
      DF.sim(DF.EEL.glow + 0.6, () => { for (const q of G.enemies) q.cd = 99; if (G.shocks.length) fired = true; });
      return { loss: p.maxHp - p.hp, fired, rA: rA.dead || rA.hp < DF.EDEF.rat.hp, rB: !rB.dead && rB.hp === DF.EDEF.rat.hp, e2: !e2.dead && e2.hp === DF.EDEF.eel.hp, shocks: G.shocks.length };
    };
    const a = run("A"), b = run("B"), d = run("dry");
    const c = { inA: Math.abs(a.loss - DF.EEL.dmg) < 0.01 && a.fired, inB: b.loss === 0 && b.fired, dry: d.loss === 0 && d.fired,
      ratA: a.rA && b.rA && d.rA, ratB: a.rB && b.rB && d.rB, eels: a.e2 && b.e2 && d.e2 };
    return { pass: Object.values(c).every(Boolean), c, a, b, d };`, "fighter", "eel"),
  pool("it warns first", EELSET + `
    const s = spotA(2.5); p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; p.hp = p.maxHp; p.iframe = 0; G.shocks = [];
    aggro(e); e.shockT = DF.EEL.every - 0.01; let max = 0;
    DF.sim(1.0, () => { e.cd = 99; max = Math.max(max, e.glowT || 0); });
    const c = { glowing: e.glowT > 0 && max <= DF.EEL.glow, noDmg: p.hp === p.maxHp, noShock: G.shocks.length === 0, notSafe: e.safe === false };
    DF.sim(0.5, () => { e.cd = 99; });
    c.then = p.hp < p.maxHp && G.shocks.length === 1 && e.glowT === 0 && e.shockT < 1;
    return { pass: Object.values(c).every(Boolean), c, glowT: e.glowT };`, "fighter", "eel"),
  pool("an idle eel never shocks", EELSET + `
    // the player on the bank behind it, out of its notice: it stays unaware for 20 s
    const back = () => { e.yaw = Math.atan2(p.x - e.x, p.z - e.z) + Math.PI; };
    p.hp = p.maxHp; G.shocks = []; back();
    let bad = 0; DF.sim(20, (i) => { e.cd = 99; keep(); back(); if (e.aware || e.shockT > 0 || e.glowT > 0) bad++; });
    // the player in its pool, so that a shock would hurt: still nothing while it has not noticed
    const s = spotA(3.6); p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; back();
    DF.sim(10, () => { e.cd = 99; keep(); back(); if (e.aware || e.shockT > 0 || e.glowT > 0) bad++; });
    // a hunt that ends in the middle of its count starts again from nothing
    aggro(e); e.shockT = DF.EEL.every - 0.5; DF.sim(0.1, () => { e.cd = 99; keep(); }); const mid = e.shockT > 0;
    e.aware = false; e.state = "idle"; back(); DF.sim(0.1, () => { e.cd = 99; keep(); back(); });
    const c = { none: G.shocks.length === 0 && bad === 0, p: p.hp === p.maxHp, counted: mid, reset: e.shockT === 0 && !(e.glowT > 0) };
    return { pass: Object.values(c).every(Boolean), c, shockT: e.shockT, bad };`, "fighter", "eel"),
  pool("a shock sets off a bloater", EELSET + `
    const bl = mkr("bloater", spotA(4)); G.enemies = [e, bl]; bl.hx = bl.x; bl.hz = bl.z;
    const s = spotB(0); p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; keep(); G.clouds = [];
    aggro(e); e.shockT = DF.EEL.every - 0.01; DF.sim(DF.EEL.glow + 0.4, () => { e.cd = 99; keep(); });
    const c = { dead: bl.dead, cloud: G.clouds.length === 1 || bl.dead && G.clouds.length >= 1 };
    return { pass: Object.values(c).every(Boolean), c, hp: bl.hp, clouds: G.clouds.length };`, "fighter", "eel"),
  pool("it can be hit only while surfaced", EELSET + `
    const s = spotA(2.5); p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; keep(); p.iframe = 0;
    aggro(e); e.shockT = 0; const hit = () => { const h = e.hp; DF.hitEnemy(e, 5, 5, { src: "melee" }); return e.hp < h; };
    DF.sim(0.05, () => { e.cd = 99; });
    const out = { under: e.state === "chase" && e.safe === true && !hit() };
    // glowing: the glow starts and the hit lands
    e.shockT = DF.EEL.every - 0.01; DF.sim(0.1, () => { e.cd = 99; keep(); });
    out.glow = e.glowT > 0 && e.safe === false && hit();
    // winding up a bite
    e.glowT = 0; e.shockT = 0; e.state = "wind"; e.atk = DF.EDEF.eel.atks.bite; e.t = 0; DF.sim(0.05, () => { e.cd = 99; keep(); });
    out.wind = e.state === "wind" && e.safe === false && hit();
    // flinching, recovering, staggered
    for (const st of ["rec", "hit", "recoil", "stagger"]) { e.state = st; e.t = 0; e.dur = 5; e.hitT = 5; e.atk = DF.EDEF.eel.atks.bite; e.safe = true; DF.sim(1 / 60, () => { e.cd = 99; keep(); }); out[st] = e.state === st && e.safe === false && hit(); }
    return { pass: Object.values(out).every(Boolean), out };`, "fighter", "eel"),
  pool("a water type does not shove a player standing in its pool", EELSET + `
    // the player in the eel's water, the eel alerted but never attacking: it stops short of them and waits, facing them
    const s = spotA(2.5); p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; p.state = "free"; aggro(e); const p0 = { x: p.x, z: p.z };
    let far = 0; DF.sim(4, () => { e.cd = 99; keep(); far = Math.max(far, D(p, p0)); });
    const toP = Math.atan2(p.x - e.x, p.z - e.z);
    const c = { still: far < 0.5, close: D(e, p) <= e.r + p.r + 1, notOn: D(e, p) >= e.r + p.r + 0.3, face: Math.abs(DF.angDiff(e.yaw, toP)) < 0.3, foot: foot() };
    return { pass: Object.values(c).every(Boolean), c, far, d: D(e, p), yaw: DF.angDiff(e.yaw, toP) };`, "fighter", "eel"),
  pool("a kill during the glow leaves no glow", EELSET + `
    aggro(e); e.glowT = 0.8; e.safe = false; DF.kill(e);
    return { pass: e.dead && e.glowT === 0, glowT: e.glowT };`, "fighter", "eel"),
  pool("it can be hit from the bank", EELSET + `
    // the player on dry floor 1.5 m past the shore, the eel awake: it comes to the shore and in reach of a light attack while surfaced
    const P2 = { x: e.x + Math.sin(sh.a) * (sh.s + 1.5), z: e.z + Math.cos(sh.a) * (sh.s + 1.5) };
    if (w.waterAt(P2.x, P2.z) !== 0 || w.fieldAt(P2.x, P2.z) < 0.6) return { pass: false, why: "no dry bank", P2 };
    p.x = P2.x; p.z = P2.z; cam.px = p.x; cam.pz = p.z; aggro(e);
    const range = DF.MOVES[p.cls.chain].range + e.r + p.r; let t = null, landed = false;
    DF.sim(10, (i) => { keep(); if (t === null && D(e, p) <= range && e.safe === false) { t = i / 60; const h = e.hp; DF.hitEnemy(e, 5, 5, { src: "melee" }); landed = e.hp < h; return false; } });
    const c = { near: t !== null, landed, foot: foot() };
    return { pass: Object.values(c).every(Boolean), c, t, range, d: D(e, p) };`, "fighter", "eel"),
  { ...pool("the eel, surfaced and biting at a shore", EELSET + `
    const P2 = { x: e.x + Math.sin(sh.a) * (sh.s + 1.5), z: e.z + Math.cos(sh.a) * (sh.s + 1.5) };
    p.x = P2.x; p.z = P2.z; p.state = "free"; aggro(e);
    const face = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = face - 1.3; cam.pitch = 0.3; p.yaw = face; cam.px = p.x; cam.pz = p.z;
    let seen = false; DF.sim(10, () => { keep(); p.x = P2.x; p.z = P2.z; cam.px = p.x; cam.pz = p.z; cam.yaw = face - 1.3; if (e.state === "wind" && e.t > 0.38) { seen = true; return false; } });
    return { pass: seen, st: e.state };`, "fighter", "eel"), wait: 400, shot: "t24-eel" },
  { ...pool("the shocked pool lit while the other is dark", EELSET + `
    // the player on the dry floor nearest the middle between the two pools, looking across both
    const mid = { x: (big.x + B.x) / 2, z: (big.z + B.z) / 2 }; let dry = null, dd = 1e9;
    for (let x = mid.x - 8; x <= mid.x + 8; x += 0.5) for (let z = mid.z - 8; z <= mid.z + 8; z += 0.5)
      if (w.waterAt(x, z) === 0 && w.fieldAt(x, z) >= 1 && Math.hypot(x - mid.x, z - mid.z) < dd) { dd = Math.hypot(x - mid.x, z - mid.z); dry = { x, z }; }
    p.x = dry.x; p.z = dry.z; p.state = "free"; aggro(e);
    e.shockT = DF.EEL.every - 0.01; let n = 0; DF.sim(4, () => { keep(); p.x = dry.x; p.z = dry.z; e.cd = 99; if (G.shocks.length && ++n > 6) return false; });
    const face = Math.atan2(B.x - big.x, B.z - big.z) + SIDE; cam.yaw = face; cam.pitch = 0.55; p.yaw = face; cam.px = p.x; cam.pz = p.z;
    return { pass: G.shocks.length === 1, n: G.shocks.length, dB: D(B, big), dry, dd };`.replace("SIDE", "-Math.PI / 2"), "fighter", "eel"), wait: 400, shot: "t24-eel-shock" },
  // ---- the siren ----
  pool("a siren stays in water", STAYS, "fighter", "siren"),
  pool("her lunge reaches 4 m onto the bank and drags the player in", SIRENSET + `
    const P0 = setUp(3.5); if (!dry(P0)) return { pass: false, why: "the bank is not dry", P0 };
    // where the line from the player through her crosses into the water
    let s = 0; while (s < 3.5 && w.waterAt(P0.x - dir.x * s, P0.z - dir.z * s) < 0.5) s += 0.05;
    const Sh = { x: P0.x - dir.x * s, z: P0.z - dir.z * s };
    force("lunge"); let held = false, free = null, stays = true;
    DF.sim(3, () => { keep(); e.cd = 99; if (!foot()) stays = false; if (p.state === "held") held = true; else if (held && !free) free = { x: p.x, z: p.z }; });
    const c = { held, free: !!free, wet: !!free && w.waterAt(free.x, free.z) >= 0.5 && w.bodyAt(free.x, free.z) === e.body,
      deep: !!free && Math.abs(D(free, Sh) - S.drag) <= 1, stays };
    return { pass: Object.values(c).every(Boolean), c, depth: free && D(free, Sh), shore: s };`, "fighter", "siren"),
  pool("out of reach, the lunge misses", SIRENSET + `
    const P0 = setUp(5); if (!dry(P0)) return { pass: false, why: "the bank is not dry", P0 };
    force("lunge"); let held = false, acted = false;
    DF.sim(3, () => { keep(); e.cd = 99; if (e.state === "act") acted = true; if (p.state === "held") held = true; });
    return { pass: acted && !held, acted, held };`, "fighter", "siren"),
  pool("rock between her and the player stops the lunge", SIRENSET + `
    const run = (rock) => { const P0 = setUp(3); if (!dry(P0)) return { why: "the bank is not dry" };
      // a short wall across the line, half way
      const m = { x: (E0.x + P0.x) / 2, z: (E0.z + P0.z) / 2 }, rx = -dir.z, rz = dir.x;
      if (rock) w.addRock(m.x - rx * 1.5, m.z - rz * 1.5, m.x + rx * 1.5, m.z + rz * 1.5, 0.3);
      const blocked = !w.los(e.x, e.z, p.x, p.z), may = DF.EBEH.siren.canAttack(e, { p, w });
      force("lunge"); let held = false, acted = false; const hp0 = p.hp;
      try { DF.sim(2, () => { p.posture = 0; e.cd = 99; if (e.state === "act") acted = true; if (p.state === "held") held = true; }); } finally { w.clearRocks(); }
      return { blocked, may, acted, held, hurt: p.hp < hp0 }; };
    const r = run(true), c0 = run(false);
    const c = { blocked: r.blocked, noStart: r.may === false, acted: r.acted, noGrab: !r.held && !r.hurt, control: !c0.blocked && c0.may === true && c0.held };
    return { pass: Object.values(c).every(Boolean), c, r, c0 };`, "fighter", "siren"),
  pool("she cannot grab again for SIREN.grabCD", SIRENSET + `
    const P0 = setUp(3.5); if (!dry(P0)) return { pass: false, why: "the bank is not dry", P0 };
    force("lunge"); let held = false;
    DF.sim(4, () => { keep(); if (p.state === "held") held = true; else if (held) return false; });
    if (!held || p.state === "held") return { pass: false, why: "no hold", held };
    // the player back on the bank in her reach, where she would grab at once (she may rake meanwhile); then
    // further back, out of the rake's reach and in the lunge's and the song's, so the next attack is one of those
    const P5 = bank(5), pin = (q) => () => { keep(); p.x = q.x; p.z = q.z; };
    const grab = () => e.state === "wind" && e.atk && e.atk.kind;
    let wind = false; DF.sim(S.grabCD - 0.5, () => { pin(P0)(); if (grab()) wind = true; });
    let again = null; DF.sim(8, (i) => { pin(P5)(); if (grab()) { again = i / 60; return false; } });
    return { pass: !wind && again !== null, wind, again, cd: e.grabCD };`, "fighter", "siren"),
  pool("she plans no attack she cannot start from the water", SIRENSET + `
    // a player on the bank 8 m from her, past every trigger but the song's: she only ever plans or winds up an
    // attack whose trigger the player is inside, and does not stand idle at the shore
    const P8 = setUp(8); if (!dry(P8)) return { pass: false, why: "the bank is not dry", P8 };
    const T = (a) => a.trig + e.r * 0.3; let bad = [], winds = 0, prev = null;
    DF.sim(10, () => { keep(); p.x = P8.x; p.z = P8.z; if (e.state === "wind" && prev !== "wind") { winds++; if (D(e, p) > T(e.atk) + 0.3) bad.push(D(e, p)); }
      if (e.plan && D(e, p) > T(e.plan) + 0.31) bad.push({ plan: D(e, p) }); prev = e.state; if (p.state === "held") return false; });
    return { pass: bad.length === 0 && winds > 0, bad: bad.slice(0, 5), winds };`, "fighter", "siren"),
  pool("while she cannot grab she rakes a player close by, and it can be blocked", SIRENSET + `
    const P0 = setUp(2.6); if (!dry(P0)) return { pass: false, why: "the bank is not dry", P0 };
    e.grabCD = S.grabCD; e.cd = 0; const pin = () => { p.posture = 0; p.x = P0.x; p.z = P0.z; };
    let raked = null, other = false, hp0 = p.hp, rake2 = false;
    DF.sim(4, (i) => { pin(); if (e.state === "wind" && e.atk) { if (e.atk.kind) other = true; if (e.atk === A.rake && raked === null) raked = i / 60; if (e.atk === A.rake2) rake2 = true; }
      if (rake2 && e.state === "rec" && e.atk === A.rake2) return false; });
    const lost = hp0 - p.hp;
    // the same rake against a guard: chip at most, no flinch
    setUp(2.6); e.grabCD = S.grabCD; e.cd = 99; const h1 = p.hp; let flinch = false, st = [];
    DF.keys[DF.BIND.guard] = true;
    try { DF.sim(0.6, () => { pin(); e.cd = 99; e.state = "chase"; }); force("rake"); DF.sim(1, () => { pin(); e.cd = 99; if (p.state === "hit") flinch = true; if (!st.includes(p.state)) st.push(p.state); if (e.state === "rec") return false; }); }
    finally { DF.keys[DF.BIND.guard] = false; }
    const c = { raked: raked !== null && raked < 2, chained: rake2, hurt: lost >= A.rake.dmg, noGrab: !other, blocked: !flinch && h1 - p.hp < A.rake.dmg, stillCD: e.grabCD > 0 };
    return { pass: Object.values(c).every(Boolean), c, raked, lost, chip: h1 - p.hp, st };`, "fighter", "siren"),
  pool("while she cannot grab she goes home from a player out of rake range", SIRENSET + `
    const P0 = setUp(8); if (!dry(P0)) return { pass: false, why: "the bank is not dry", P0 };
    e.grabCD = S.grabCD; e.cd = 0; let wind = false;
    DF.sim(2, () => { keep(); p.x = P0.x; p.z = P0.z; if (e.state === "wind") wind = true; });
    return { pass: !wind, wind };`, "fighter", "siren"),
  pool("the song pulls and a dodge breaks it", SIRENSET + `
    const P8 = setUp(8); if (!dry(P8)) return { pass: false, why: "the bank is not dry", P8 };
    force("song"); const d0 = D(p, e); DF.sim(1, () => { keep(); e.cd = 99; }); const pulled = d0 - D(p, e);
    setUp(8); force("song"); DF.sim(0.3, () => { keep(); e.cd = 99; });
    DF.taps[DF.BIND.dodge] = true; let rec = false, dodged = false;
    DF.sim(0.1, () => { keep(); e.cd = 99; if (p.state === "dodge") dodged = true; if (e.state === "rec") rec = true; });
    DF.sim(1, () => { keep(); e.cd = 99; if (p.state !== "dodge") return false; });
    // what is left of the dodge's slide may move them a little, but not toward her
    const q = { x: p.x, z: p.z }; DF.sim(0.6, () => { keep(); e.cd = 99; });
    const c = { pulled: pulled >= 2, dodged, rec, still: D(p, E0) >= D(q, E0) - 0.01 };
    return { pass: Object.values(c).every(Boolean), c, pulled, before: D(q, E0), after: D(p, E0) };`, "fighter", "siren"),
  pool("the song does nothing to a held player", SIRENSET + `
    const P8 = setUp(8); if (!dry(P8)) return { pass: false, why: "the bank is not dry", P8 };
    force("song"); p.state = "held"; p.hold = { by: { state: "hold", dead: false, x: p.x + 1, z: p.z }, t: 0, tick: 0, jolt: 0, dps: 0, tx: p.x, tz: p.z, speed: 0 };
    let moved = 0; DF.sim(0.5, () => { keep(); e.cd = 99; p.hold.t = 0; moved = Math.max(moved, D(p, P8)); });
    p.state = "free"; p.hold = null;
    return { pass: moved < 0.01, moved };`, "fighter", "siren"),
  pool("the player can walk against the song", SIRENSET + `
    const P5 = setUp(5); if (!dry(P5)) return { pass: false, why: "the bank is not dry", P5 };
    force("song"); cam.yaw = sh.a; p.yaw = sh.a; const d0 = D(p, E0); let sang = 0;
    DF.keys[DF.BIND.fwd] = true;
    try { DF.sim(2, () => { keep(); e.cd = 99; if (e.state === "act") sang++; }); } finally { DF.keys[DF.BIND.fwd] = false; }
    return { pass: D(p, E0) > d0 && sang >= 110, d0, d: D(p, E0), sang };`, "fighter", "siren"),
  // ---- the siren between pools ----
  pool("out of her reach, she leaps to the close pool", HOPSET + `
    place(RA); const P = far(RB); if (!P) return { pass: false, why: "no spot by B", RA, RB };
    p.x = P.x; p.z = P.z; cam.px = p.x; cam.pz = p.z; aware();
    let how = null, maxY = 0, hid = false, ended = false;
    DF.sim(6, () => { pin(P)(); if (e.hop) { how = how || e.hop.how; maxY = Math.max(maxY, e.y || 0); if (e.hidden) hid = true; } else if (how) { ended = true; return false; } });
    const c = { leap: how === "leap", high: maxY >= 0.8, shown: !hid, ended, out: e.state !== "hop", inB: bodyOf() === RB && e.body === RB,
      foot: DF.waterFoot(e, e.x, e.z), post: Math.hypot(e.hx - e.x, e.hz - e.z) < 1 };
    return { pass: Object.values(c).every(Boolean), c, how, maxY, st: e.state, body: e.body, at: bodyOf(), RA, RB };`, "fighter", "siren"),
  pool("out of her reach, she swims under to a far pool", HOPSET + `
    place(RA); const P = far(RF); if (!P) return { pass: false, why: "no spot by F", RA, RF };
    p.x = P.x; p.z = P.z; cam.px = p.x; cam.pz = p.z; aware();
    let how = null, hid = false, tell = 0, tellUp = 0, maxY = 0, ended = false;
    DF.sim(10, () => { pin(P)(); if (e.hop) { how = how || e.hop.how; maxY = Math.max(maxY, e.y || 0);
        if (e.hidden) { hid = true; if (DF.sirenTell(e)) tell++; } else if (hid && !tellUp) tellUp = tell; }
      else if (how) { ended = true; return false; } });
    // no attack starts while she is calm after coming up
    let wind = false; DF.sim(S.calm - 0.05, () => { pin(P)(); if (e.state === "wind") wind = true; });
    const c = { swim: how === "swim", hid, low: maxY === 0, tell: tell >= (S.tell - 0.1) * 60, ended, inF: bodyOf() === RF && e.body === RF, calm: !wind };
    return { pass: Object.values(c).every(Boolean), c, how, tell, st: e.state, body: e.body, at: bodyOf(), RA, RF };`, "fighter", "siren"),
  pool("in her reach she does not move", SIRENSET + `
    const P0 = setUp(3.5); if (!dry(P0)) return { pass: false, why: "the bank is not dry", P0 };
    e.hopCD = 0; const b0 = e.body; let hop = false;
    DF.sim(4, () => { keep(); p.x = P0.x; p.z = P0.z; if (e.hop) hop = true; });
    return { pass: !hop && e.body === b0, hop, body: e.body, b0 };`, "fighter", "siren"),
  pool("she does not move again for SIREN.hopCD", HOPSET + `
    place(RA); const P = far(RB); if (!P) return { pass: false, why: "no spot by B" };
    p.x = P.x; p.z = P.z; aware(); let how = null;
    DF.sim(6, () => { pin(P)(); if (e.hop) how = e.hop.how; else if (how) return false; });
    if (e.hop || e.body !== RB) return { pass: false, why: "no first leap", body: e.body };
    // the player back by A: out of her reach from B, with A nearer
    const Q = far(RA); if (!Q) return { pass: false, why: "no spot by A" };
    let early = false, later = null;
    DF.sim(S.hopCD - 0.2, () => { pin(Q)(); if (e.hop) early = true; });
    // once the cooldown is over she moves, a song she has begun (3.7 s) first
    DF.sim(8, (i) => { pin(Q)(); if (e.hop) { later = i / 60; return false; } });
    return { pass: !early && later !== null, early, later };`, "fighter", "siren"),
  pool("a line too tight for her body is never chosen", HOPSET + `
    place(RA); const P = far(RB); if (!P) return { pass: false, why: "no spot by B" };
    p.x = P.x; p.z = P.z; aware();
    const open = DF.sirenPick(e, ctx()); if (!open || open.how !== "leap") return { pass: false, why: "no leap to block", open };
    // a short wall across the leap's line, half way
    const m = { x: (open.lx + open.tx) / 2, z: (open.lz + open.tz) / 2 }, L = Math.hypot(open.tx - open.lx, open.tz - open.lz),
      ux = (open.tx - open.lx) / L, uz = (open.tz - open.lz) / L;
    w.addRock(m.x + uz * 1.5, m.z - ux * 1.5, m.x - uz * 1.5, m.z + ux * 1.5, 0.3);
    let r; try { r = DF.sirenPick(e, ctx()); } finally { w.clearRocks(); }
    const ok = r === null || DF.sirenClear(w, r.lx, r.lz, r.tx, r.tz, e.r);
    return { pass: ok, r, open };`, "fighter", "siren"),
  pool("a heavy hit in the air strands her on the floor, open, then she crawls back", HOPSET + `
    if (!toAir()) return { pass: false, why: "no leap" };
    DF.hitEnemy(e, 1, 999, { src: "melee", heavy: true }); DF.sim(1 / 60, pin(AP));
    const c = { floor: e.y === 0, strand: !!e.strand, stagger: e.state === "stagger", dur: e.dur === S.strand, dry: w.waterAt(e.x, e.z) < 0.5 };
    let back = null; DF.sim(S.strand + 6, (i) => { pin(AP)(); if (!e.strand && !e.hop) { back = i / 60; return false; } });
    Object.assign(c, { back: back !== null && back >= S.strand - 0.1, wet: w.waterAt(e.x, e.z) >= 0.5, body: e.body === RA || e.body === RB, foot: DF.waterFoot(e, e.x, e.z) });
    return { pass: Object.values(c).every(Boolean), c, back, st: e.state, y: e.y };`, "fighter", "siren"),
  pool("a heavy hit as she leaves her water drops her back in, not stranded", HOPSET + `
    if (!toAir(true, 0.01)) return { pass: false, why: "no leap over water" };
    DF.hitEnemy(e, 1, 999, { src: "melee", heavy: true }); DF.sim(1 / 60, pin(AP));
    const c = { notStranded: !e.strand, over: !e.hop, floor: e.y === 0, wet: w.waterAt(e.x, e.z) >= 0.5, foot: DF.waterFoot(e, e.x, e.z), body: e.body === RA };
    return { pass: Object.values(c).every(Boolean), c, st: e.state, body: e.body };`, "fighter", "siren"),
  pool("a stranded siren can be executed", HOPSET + `
    if (!toAir()) return { pass: false, why: "no leap" };
    DF.hitEnemy(e, 1, 999, { src: "melee", heavy: true }); DF.sim(0.3, pin(AP));
    // the player 1.5 m from her, facing her
    p.x = e.x + 1.5; p.z = e.z; p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    return { pass: e.strand === true && DF.nearestStaggered() === e, strand: e.strand, st: e.state };`, "fighter", "siren"),
  pool("killed in the air she falls to the floor", HOPSET + `
    if (!toAir()) return { pass: false, why: "no leap" };
    DF.hitEnemy(e, 9999, 0, { src: "melee" }); DF.sim(0.1, pin(AP));
    return { pass: e.state === "dead" && e.y === 0 && !e.hidden, st: e.state, y: e.y };`, "fighter", "siren"),
  pool("idle, she patrols by swimming to another pool of her room", HOPSET + `
    if (!FP) return { pass: false, why: "no far spot" };
    idle(); e.patrolT = 0.1; const hows = []; let ended = false, rose = null;
    DF.sim(10, () => { pin(FP)(); if (e.hop) { if (!hows.includes(e.hop.how)) hows.push(e.hop.how); if (e.hop.ph === "rise" && !rose) rose = { x: e.x, z: e.z, tx: e.hop.tx, tz: e.hop.tz }; } else if (hows.length) { ended = true; return false; } });
    const room = w.bodies[RA].room;
    const c = { swim: hows.length === 1 && hows[0] === "swim", ended, moved: e.body !== RA, sameRoom: w.bodies[e.body].room === room, idle: e.state === "idle",
      post: Math.hypot(e.hx - e.x, e.hz - e.z) < 1, deep: !!rose && deep(rose.tx, rose.tz) && Math.hypot(rose.x - rose.tx, rose.z - rose.tz) < 0.05, unaware: !e.aware };
    return { pass: Object.values(c).every(Boolean), c, hows, body: e.body, st: e.state };`, "fighter", "siren"),
  pool("the patrol waits SIREN.patrol between swims", HOPSET + `
    if (!FP) return { pass: false, why: "no far spot" };
    idle(); e.patrolT = 0.1; let went = false;
    DF.sim(10, () => { pin(FP)(); if (e.hop) went = true; else if (went) return false; });
    return { pass: went && !e.hop && e.patrolT >= S.patrol[0] - 0.05 && e.patrolT <= S.patrol[1], went, t: e.patrolT };`, "fighter", "siren"),
  pool("a wake-up mid-swim finishes the swim and comes up hunting", HOPSET + `
    if (!FP) return { pass: false, why: "no far spot" };
    idle(); e.patrolT = 0.1; let under = false, alertHidden = false, done = false;
    DF.sim(10, () => { pin(FP)(); if (e.hop && e.hop.ph === "under" && !under) { under = true; DF.alertE(e, true); }
      if (e.hidden && e.state === "alert") alertHidden = true; if (under && !e.hop) { done = true; return false; } });
    // hunting once up: chase, or already searching for a player she cannot see
    return { pass: under && done && !alertHidden && e.aware && (e.state === "chase" || e.state === "search"), under, done, alertHidden, st: e.state };`, "fighter", "siren"),
  pool("when a hunt ends she stays in the pool she is in", HOPSET + `
    if (!FP) return { pass: false, why: "no far spot" };
    place(RA); const P = far(RB); if (!P) return { pass: false, why: "no spot by B" };
    p.x = P.x; p.z = P.z; aware(); let how = null;
    DF.sim(6, () => { pin(P)(); if (e.hop) how = e.hop.how; else if (how) return false; });
    if (e.body !== RB) return { pass: false, why: "no leap", body: e.body };
    DF.giveUp(e); let hop = false; DF.sim(4, () => { pin(FP)(); if (e.hop) hop = true; });
    return { pass: !hop && e.body === RB && e.state === "idle", hop, body: e.body, st: e.state };`, "fighter", "siren"),
  pool("one pool alone in her room: no patrol", HOPSET + `
    if (!FP) return { pass: false, why: "no far spot" };
    idle(); const room = w.bodies[RA].room, others = w.bodies.filter((b) => b.room === room && b.id !== RA);
    // the room's other bodies taken out of it for this step
    for (const b of others) b.room = -9;
    let hop = false;
    try { e.patrolT = 0.1; DF.sim(3, () => { pin(FP)(); if (e.hop) hop = true; }); } finally { for (const b of others) b.room = room; }
    return { pass: !hop && e.state === "idle", hop, st: e.state };`, "fighter", "siren"),
  // ---- how her moves look: frontend/shots/t24-siren-* ----
  { ...pool("the leap, at its height", HOPSET + `
    if (!toAir(false, 1.0)) return { pass: false, why: "no leap" };
    look(e); return { pass: e.hop.ph === "air" && e.y >= 1, y: e.y };`, "fighter", "siren"), wait: 400, shot: "t24-siren-leap" },
  { ...pool("stranded on the floor", HOPSET + `
    if (!toAir()) return { pass: false, why: "no leap" };
    DF.hitEnemy(e, 1, 999, { src: "melee", heavy: true }); DF.sim(0.5, pin(AP));
    look(e); return { pass: e.strand === true && e.state === "stagger", st: e.state };`, "fighter", "siren"), wait: 400, shot: "t24-siren-strand" },
  { ...pool("the bubbles where she will come up", HOPSET + `
    place(RA); const P = far(RF); if (!P) return { pass: false, why: "no spot by F" };
    p.x = P.x; p.z = P.z; aware(); let got = false;
    DF.sim(10, () => { pin(P)(); if (DF.sirenTell(e) && e.hop.left <= S.tell - 0.5) { got = true; return false; } });
    if (!got) return { pass: false, why: "no tell" };
    look({ x: e.hop.tx, z: e.hop.tz }); return { pass: true, left: e.hop.left };`, "fighter", "siren"), wait: 400, shot: "t24-siren-surface" },
  pool("a leap lands just past the gap", HOPSET + `
    place(RA); const P = far(RB); if (!P) return { pass: false, why: "no spot by B" };
    p.x = P.x; p.z = P.z; aware(); const m = DF.sirenPick(e, ctx());
    const len = m && Math.hypot(m.tx - m.lx, m.tz - m.lz);
    return { pass: !!m && m.how === "leap" && len <= S.leapGap + 1.5, m, len };`, "fighter", "siren"),
  pool("a swim held up far from water ends in a pool, on its footing", HOPSET + `
    place(RA); const P = far(RF); if (!P) return { pass: false, why: "no spot by F" };
    p.x = P.x; p.z = P.z; aware(); let walled = false, done = false;
    try {
      DF.sim(14, () => { pin(P)();
        // once she is under, a wall across her line, seven tenths of the way on
        if (!walled && e.hop && e.hop.ph === "under") { walled = true;
          const h = e.hop, L = Math.hypot(h.tx - e.x, h.tz - e.z), ux = (h.tx - e.x) / L, uz = (h.tz - e.z) / L, m = { x: e.x + ux * L * 0.7, z: e.z + uz * L * 0.7 };
          w.addRock(m.x + uz * 3, m.z - ux * 3, m.x - uz * 3, m.z + ux * 3, 0.4); }
        if (walled && !e.hop) { done = true; return false; } });
    } finally { w.clearRocks(); }
    const c = { walled, done, shown: !e.hidden, foot: DF.waterFoot(e, e.x, e.z), hers: w.bodyAt(e.x, e.z) === e.body };
    return { pass: Object.values(c).every(Boolean), c, body: e.body, at: w.bodyAt(e.x, e.z), x: e.x, z: e.z };`, "fighter", "siren"),
  pool("stranded, a flinch or death leaves her on the floor", HOPSET + `
    if (!toAir()) return { pass: false, why: "no leap" };
    DF.hitEnemy(e, 1, 999, { src: "melee", heavy: true }); DF.sim(1 / 60, pin(AP));
    if (!e.strand) return { pass: false, why: "not stranded" };
    const hipY = () => e.fig.hips.p[1] * e.def.sc;
    e.state = "hit"; e.t = 0.05; DF.EPOSE.siren.pose(e); const hit = hipY();
    e.state = "dead"; e.t = 1.2; DF.EPOSE.siren.pose(e); const dead = hipY();
    return { pass: hit >= 0 && dead >= -0.05, hit, dead };`, "fighter", "siren"),
  pool("under the floor she cannot be hit", HOPSET + `
    place(RA); const P = far(RF); if (!P) return { pass: false, why: "no spot by F" };
    p.x = P.x; p.z = P.z; aware(); let under = false;
    DF.sim(8, () => { pin(P)(); if (e.hop && e.hop.ph === "under") { under = true; return false; } });
    if (!under) return { pass: false, why: "she never went under" };
    const hp = e.hp; DF.hitEnemy(e, 50, 50, { src: "aoe", fx: e.x, fz: e.z });
    return { pass: e.hp === hp && e.state === "hop" && e.hidden === true, hp: e.hp, st: e.state };`, "fighter", "siren"),
  pool("she can be hit from dry floor when she comes to the edge", `
    const P2 = { x: e.x + Math.sin(sh.a) * (sh.s + 1.5), z: e.z + Math.cos(sh.a) * (sh.s + 1.5) };
    if (w.waterAt(P2.x, P2.z) !== 0 || w.fieldAt(P2.x, P2.z) < 0.6) return { pass: false, why: "no dry bank", P2 };
    p.x = P2.x; p.z = P2.z; cam.px = p.x; cam.pz = p.z; DF.alertE(e, true); e.aware = true; e.state = "chase";
    // what the melee hit loop reaches: range plus her radius
    const range = DF.MOVES[p.cls.chain].range + e.r; let t = null, landed = false;
    DF.sim(10, (i) => { keep(); if (t === null && D(e, p) <= range) { t = i / 60; const h = e.hp; DF.hitEnemy(e, 5, 5, { src: "melee" }); landed = e.hp < h; return false; } });
    const c = { near: t !== null, landed, foot: foot() };
    return { pass: Object.values(c).every(Boolean), c, t, range, d: D(e, p) };`, "fighter", "siren"),
  // the Healer's Stillness (frontend/tests/t36.mjs has the rest)
  pool("a still healer in the sewer is not found by sight", SIRENSET + `
    // the healer on the bank 5 m from her, a drowned idle 3 m further along it, facing them
    const run = (veil) => {
      const P5 = setUp(5), Q = bank(8); if (!dry(P5) || !dry(Q)) return { why: "the bank is not dry" };
      const dr = DF.makeEnemy({ type: "drowned", x: Q.x, z: Q.z, yaw: 0, node: -1 }); dr.hx = dr.x; dr.hz = dr.z; dr.cd = 99;
      dr.yaw = dr.hyaw = Math.atan2(p.x - dr.x, p.z - dr.z);
      if (veil) { G.enemies = []; DF.sim(5, () => !p.veil); }
      G.enemies = [e, dr]; const hp0 = p.hp, touch = DF.HEALER.touch + p.r; let sang = false, held = false, near = 99;
      // both halves run 9 s: when the siren sings or the drowned lands a blow is not fixed, and a short hidden half could pass for want of time
      DF.sim(9, () => { dr.cd = 99; if (e.sing) sang = true; if (p.state === "held") held = true;
        near = Math.min(near, D(e, p) - e.r - touch, D(dr, p) - dr.r - touch); });
      return { veiled: p.veil === true, woke: dr.aware, sang, held, hurt: p.hp < hp0, st: e.state, near };
    };
    const h = run(true); DF.setClass("fighter"); const f = run(false);
    // hidden: nothing found them, and nothing came within touching distance; shown, they are found
    const c = { hidden: h.veiled && !h.woke && !h.sang && !h.held && !h.hurt && h.st !== "chase" && h.near > 0,
      control: f.woke && (f.sang || f.held || f.hurt) };
    return { pass: c.hidden && c.control, c, h, f };`, "healer", "siren"),
  pool("a still healer in an eel's water is not shocked", EELSET + `
    const s = spotA(3.5); p.x = s.x; p.z = s.z; cam.px = p.x; cam.pz = p.z; p.state = "free"; p.hp = p.maxHp; p.iframe = 0;
    const ex = e.x, ez = e.z, hold = () => { e.x = ex; e.z = ez; e.kx = e.kz = 0; e.cd = 99; };
    const shock = () => { G.shocks = []; aggro(e); e.glowT = 0; e.shockT = DF.EEL.every - 0.01; let fired = false;
      DF.sim(DF.EEL.glow + 0.6, () => { hold(); if (G.shocks.length) fired = true; }); return fired; };
    G.enemies = []; DF.sim(5, () => !p.veil); G.enemies = [e];
    const a = shock(), spared = a && p.hp === p.maxHp && p.veil === true;
    // shown, the same shock hurts
    DF.setClass("fighter"); p.hp = p.maxHp; const b = shock(), hurt = b && p.hp < p.maxHp;
    return { pass: spared && hurt, spared, hurt, a, b, hp: p.hp };`, "healer", "eel"),
  { ...pool("the siren, idle and low in the water", SIRENSET + `
    // a short boom (put back by the last step), the camera about 4 m from her and in front of her to one side, the
    // player out of the way 2.4 m short of her on the line of sight; no update runs, so she does not notice them
    e.state = "idle"; e.aware = false; e.x = e.okx = e.hx = E0.x; e.z = e.okz = e.hz = E0.z; e.yaw = e.hyaw = sh.a;
    const a = sh.a + Math.PI + 0.8, vx = Math.sin(a), vz = Math.cos(a), rx = -vz, rz = vx;
    p.x = e.x - vx * 2.4 - rx * 1.3; p.z = e.z - vz * 2.4 - rz * 1.3; p.state = "free"; p.yaw = a;
    cam.dist = 2.5; cam.yaw = a; cam.pitch = 0.45; cam.px = p.x; cam.pz = p.z;
    return { pass: e.state === "idle" && !e.aware };`, "fighter", "siren"), wait: 400, shot: "t24-siren" },
  { ...pool("the siren half way through the lunge's wind", SIRENSET + `
    setUp(3.5); force("lunge"); SHOT(); DF.sim(DF.EDEF.siren.atks.lunge.wind / 2, () => { keep(); SHOT(); });
    return { pass: e.state === "wind", st: e.state };`, "fighter", "siren"), wait: 400, shot: "t24-siren-lunge" },
  { ...pool("the siren raking at a player on the bank", SIRENSET + `
    // seen from the side, so the player does not hide her (the last step puts the boom back)
    setUp(2.4); force("rake"); const side = () => { SHOT(); cam.yaw += 0.75; cam.dist = 3; cam.pitch = 0.3; };
    side(); DF.sim(A.rake.wind + A.rake.act * 0.6, () => { keep(); e.cd = 99; side(); });
    return { pass: e.state === "act" && e.atk === A.rake, st: e.state };`, "fighter", "siren"), wait: 400, shot: "t24-siren-rake" },
  { ...pool("the siren singing to a player on the bank", SIRENSET + `
    setUp(6); force("song"); DF.sim(0.4, () => { keep(); e.cd = 99; }); SHOT();
    return { pass: e.sing === true, st: e.state };`, "fighter", "siren"), wait: 400, shot: "t24-siren-song" },
  { ...pool("the player held in her pool", SIRENSET + `
    setUp(3.5); force("lunge"); let n = 0; DF.sim(3, () => { keep(); if (p.state === "held" && ++n > 60) return false; });
    SHOT();
    return { pass: p.state === "held", st: p.state };`, "fighter", "siren"), wait: 400, shot: "t24-siren-hold" },
  // ---- the drain grabber ----
  grabber("hidden until it strikes", `
    put(5, 0); DF.sim(3, keep); await draw();
    const hp = e.hp, c = { hidden: e.hidden === true, vis: e.vis === false, noTag: slots().length === 0, noLock: DF.pickLock() === null, unaware: !e.aware && e.state === "idle", still: !!e.def.ambush };
    DF.hitEnemy(e, 20, 10, { src: "melee" }); DF.explode(e.x, e.z, 5, 30, 10, DF.MAGENTA);
    c.hp = e.hp === hp && e.posture === 0 && !e.aware && e.flash === 0;
    return { pass: Object.values(c).every(Boolean), c };`),
  grabber("it strikes a player passing in front, and holds them", `
    put(1.5, 0); let wind = null, held = null, who = false, near = 1e9; const hp0 = p.hp;
    DF.sim(2.6, (i) => { p.posture = 0; if (wind === null && e.state === "wind") wind = i / 60; if (held === null && p.state === "held") { held = i / 60; who = p.hold.by === e; }
      if (p.state === "held") near = Math.min(near, D(p, e)); });
    await draw();
    const c = { wind: wind !== null && wind <= 0.2, red: e.atk === A && A.unb === true, shown: e.hidden === false && e.aware, held: held !== null && held >= A.wind && held <= A.wind + A.act + 0.1, who,
      pulled: near <= e.r + p.r + 0.3, hurt: p.hp < hp0, post: D(e, { x: e.hx, z: e.hz }) < 0.001, tag: slots().length === 1 && slots()[0].name === "Drain Grabber" };
    return { pass: Object.values(c).every(Boolean), c, wind, held, near, hp: p.hp };`),
  grabber("a dodge through the strike leaves nothing to hold, and it shows for GRAB.show then hides", `
    put(1.5, 0); let held = false, seen = 0, hid = null, rearm = null, struck = false;
    DF.sim(5, (i) => { p.iframe = 1; p.state = "free"; p.x = e.x + F.x * 1.5; p.z = e.z + F.z * 1.5; if (e.state === "wind") struck = true; if (p.state === "held") held = true;
      if (!e.hidden) seen = i / 60; else if (hid === null && struck) { hid = i / 60; rearm = e.rearmT; return false; } });
    const total = A.wind + A.act + S.show;
    const c = { struck, noHold: !held, shown: seen >= total - 0.15, hid: hid !== null && hid <= total + 0.3, rearm: rearm !== null && rearm <= S.rearm && rearm > S.rearm - 0.2, unaware: !e.aware, state: e.state === "idle" };
    return { pass: Object.values(c).every(Boolean), c, seen, hid, total, rearm };`),
  grabber("it does not strike from the side, past GRAB.r or from behind the wall's line", `
    const run = (f, s) => { e.hidden = true; e.rearmT = 0; e.state = "idle"; put(f, s); let wind = false; DF.sim(3, () => { keep(); if (e.state === "wind" || !e.hidden) wind = true; }); return wind; };
    const c = { side: !run(0.4, 1.5), far: !run(3.5, 0), edge: !run(0.4, -1.5), near: run(2.4, 0) };
    return { pass: Object.values(c).every(Boolean), c };`),
  grabber("enough damage drives it back, frees the player and drops a lock", `
    put(1.5, 0); DF.sim(1.5, (i) => { keep(); if (p.state === "held") return false; });
    if (p.state !== "held") return { pass: false, why: "no hold" };
    p.lock = e; DF.sim(1 / 60, () => { p.hp = p.maxHp; }); const kept = p.lock === e;
    DF.hitEnemy(e, S.back - 1, 5, { src: "melee" }); DF.sim(2 / 60, () => { p.hp = p.maxHp; }); const stays = p.state === "held" && !e.hidden && e.dmgSince === S.back - 1;
    DF.hitEnemy(e, 1, 5, { src: "melee" }); const q = p.state; DF.sim(3 / 60, () => { p.hp = p.maxHp; });
    const c = { kept, stays, was: q === "held", hid: e.hidden === true, free: p.state === "free", out: e.state !== "hold", rearm: e.rearmT > S.rearm - 0.1 && e.rearmT <= S.rearm, hurt: e.hp === e.def.hp - S.back, unlock: p.lock === null, unaware: !e.aware, noDmg: e.dmgSince === 0 };
    return { pass: Object.values(c).every(Boolean), c, st: p.state };`),
  grabber("hits add up across the strike, a heavy flinch frees the player, a kill ends it", `
    put(1.5, 0); const wait = () => { DF.sim(1.5, () => { keep(); if (p.state === "held") return false; }); return p.state === "held"; };
    if (!wait()) return { pass: false, why: "no hold" };
    DF.hitEnemy(e, 9, 5, { src: "melee" }); DF.sim(3 / 60, keep); const mid = !e.hidden && p.state === "held";
    DF.hitEnemy(e, 9, 5, { src: "melee" }); DF.sim(3 / 60, keep); const sum = e.hidden && p.state === "free";
    // a heavy hit flinches it, which ends the hold; it stays shown and then hides when the flinch ends
    e.hidden = true; e.rearmT = 0; G.grabGrace = 0; p.iframe = 0; e.hp = e.def.hp; put(1.5, 0); const w2 = wait(); DF.hitEnemy(e, 5, 5, { src: "melee", heavy: true }); DF.sim(2 / 60, keep);
    const flinch = w2 && e.state === "hit" && p.state === "free" && !e.hidden;
    DF.sim(0.5, keep); const after = e.state !== "hit";
    // dead while holding
    e.hidden = true; e.rearmT = 0; G.grabGrace = 0; p.iframe = 0; e.hp = e.def.hp; e.dmgSince = 0; put(1.5, 0); const w3 = wait(); DF.kill(e); DF.sim(3 / 60, keep);
    const dead = w3 && e.dead && p.state === "free";
    return { pass: mid && sum && flinch && after && dead, mid, sum, flinch, after, dead };`),
  grabber("it re-arms after GRAB.rearm", `
    put(1.5, 0); DF.sim(1.5, (i) => { keep(); if (p.state === "held") return false; });
    DF.hitEnemy(e, S.back, 5, { src: "melee" }); DF.sim(3 / 60, keep);
    if (!e.hidden) return { pass: false, why: "not hidden" };
    let first = null, t0 = 0; DF.sim(S.rearm + 1.5, (i) => { p.state = "free"; p.hold = null; p.iframe = 0; G.grabGrace = 0; p.hp = p.maxHp; p.x = e.x + F.x * 1.5; p.z = e.z + F.z * 1.5;
      if (first === null && (e.state === "wind" || !e.hidden)) { first = i / 60; return false; } });
    const c = { late: first !== null && first >= S.rearm - 0.2, soon: first !== null && first <= S.rearm + 0.5 };
    return { pass: Object.values(c).every(Boolean), c, first };`),
  grabber("no strike while the grace after a release is on or the player is held", `
    put(1.5, 0); e.rearmT = 0; G.grabGrace = 1; let wind = false; DF.sim(0.9, () => { p.hp = p.maxHp; G.grabGrace = Math.max(G.grabGrace, 0.5); if (e.state === "wind" || !e.hidden) wind = true; });
    const a = !wind; G.grabGrace = 0; p.state = "held"; p.hold = { by: { state: "hold", dead: false, x: 0, z: 0 }, t: 0, tick: 0, jolt: 0, dps: 0, tx: p.x, tz: p.z, speed: 0 };
    DF.sim(0.5, () => { p.hold.t = 0; if (e.state === "wind" || !e.hidden) wind = true; });
    p.state = "free"; p.hold = null; const b = !wind;
    DF.sim(0.3, () => { p.hp = p.maxHp; }); const c = e.state === "wind";
    return { pass: a && b && c, a, b, c, st: e.state };`),
  grabber("it never moves and never joins a pack", `
    put(1.5, 0); const at = { x: e.x, z: e.z }; e.kx = 40; e.kz = -40; let far = 0;
    DF.sim(10, (i) => { keep(); if (i % 30 === 0) { e.kx = 40; e.kz = 40; } far = Math.max(far, D(e, at)); if (e.state === "chase" && !e.hidden) e.aware = true; });
    const moved = far;
    // a rat that sees the player does not wake it, and an alerted grabber wakes no rat
    e.hidden = true; e.aware = false; e.state = "idle"; e.rearmT = 99; e.kx = e.kz = 0; e.x = at.x; e.z = at.z;
    put(5, 0); const r = DF.makeEnemy({ type: "rat", x: e.x + F.x * 3.5 + R.x * 1.5, z: e.z + F.z * 3.5 + R.z * 1.5, yaw: e.yaw, node: -1 }); r.hx = r.x; r.hz = r.z; G.enemies = [e, r];
    DF.alertE(r, true); DF.sim(1.5, () => { keep(); r.cd = 99; });
    const a = { woke: !e.aware && e.hidden && e.alertIn <= 0 && e.state === "idle", ratAware: r.aware };
    G.enemies = [e, r]; r.aware = false; r.state = "idle"; r.alertIn = -1; r.alertBy = null; e.hidden = false; DF.alertE(e, true);
    const b = { rat: !r.aware && !(r.alertIn > 0) };
    return { pass: moved < 0.001 && a.woke && a.ratAware && b.rat, moved, a, b };`),
  { ...grabber("the grabber, reaching out of its grate at the player", `
    put(1.8, 0); e.rearmT = 0; let ok = false; DF.sim(2, () => { p.iframe = 1; p.state = "free"; p.x = e.x + F.x * 1.8; p.z = e.z + F.z * 1.8; p.hp = p.maxHp; if (e.state === "act" && e.t > 0.12) { ok = true; return false; } });
    SHOT();
    return { pass: ok && e.state === "act", st: e.state, t: e.t };`), wait: 400, shot: "t24-grabber" },
  { ...grabber("the grabber holding the player against its wall", `
    put(1.8, 0); e.rearmT = 0; let n = 0; DF.sim(3, () => { p.hp = p.maxHp; if (p.state === "held" && ++n > 20) return false; });
    SHOT();
    return { pass: p.state === "held", st: p.state };`), wait: 400, shot: "t24-grabber-hold" },
  // ---- placement ----
  step("no E types in D", `const bad = [];
    for (let s = 1; s <= 12; s++) for (const q of DF.genSewer(s).spawns) if (["husk", "brute", "spit", "warden"].includes(q.type)) bad.push({ s, type: q.type });
    return { pass: bad.length === 0, bad: bad.slice(0, 6) };`),
  step("pool rooms hold sirens or eels, never both, and never a brood mother", `const bad = []; let rooms = 0, sirens = 0, eels = 0, two = 0;
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s);
      for (const n of w.nodes) { const sp = w.spawns.filter((q) => q.node === n.id), c = (t) => sp.filter((q) => q.type === t).length;
        if (n.kind === "pool") { rooms++; const si = c("siren"), ee = c("eel"), ra = c("rat"), bl = c("bloater");
          sirens += si; eels += ee; if (ee === 2) two++;
          if (!((si === 1 && ee === 0) || (si === 0 && ee >= 1 && ee <= 2)) || ra < 2 || ra > 3 || bl < 1 || bl > 2 || c("brood") || sp.length !== si + ee + ra + bl || sp.some((q) => q.kind !== "pool")) bad.push({ s, room: n.id, si, ee, ra, bl });
        } else if (n.kind === "brood" && (c("siren") || c("eel"))) bad.push({ s, room: n.id, brood: true }); } }
    return { pass: bad.length === 0 && rooms > 8 && sirens > 0 && eels > 0 && two > 0, bad: bad.slice(0, 6), rooms, sirens, eels, two };`),
  step("the siren guards the crossing", `const bad = []; let n0 = 0;
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s);
      for (const q of w.spawns) if (q.type === "siren") { n0++; const n = w.nodes[q.node], x = n.cross;
        if (!x || Math.hypot(q.x - x.x, q.z - x.z) > 4) bad.push({ s, room: n.id, cross: x }); } }
    return { pass: bad.length === 0 && n0 > 3, bad: bad.slice(0, 6), n0 };`),
  step("crossingOf has a crossing in every pool room and none elsewhere", `const bad = [];
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s);
      for (const n of w.nodes) { const x = n.cross;
        if (n.kind === "pool" ? !x || x.a === x.b || w.bodies[x.a].room !== n.id || w.bodies[x.b].room !== n.id || w.waterAt(x.x, x.z) > 0.5 : x) bad.push({ s, room: n.id, kind: n.kind }); } }
    return { pass: bad.length === 0, bad: bad.slice(0, 6) };`),
  step("eels are in different bodies", `const bad = []; let two = 0, off = 0;
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s);
      for (const n of w.nodes) { const es = w.spawns.filter((q) => q.type === "eel" && q.node === n.id), ids = es.map((q) => w.bodyAt(q.x, q.z));
        if (new Set(ids).size !== ids.length || ids.includes(-1)) bad.push({ s, room: n.id, ids });
        if (es.length === 2) { two++; if (ids.some((b) => b !== n.cross.a && b !== n.cross.b)) off++; } } }
    return { pass: bad.length === 0 && two > 0, bad: bad.slice(0, 6), two, off };`),
  step("water-bound spawns stand on their footing", `const bad = []; let n0 = 0; const R = { siren: 0.6, eel: 0.45, bloater: 0.4 };
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s);
      for (const q of w.spawns) if (R[q.type]) { n0++; if (w.waterAt(q.x, q.z) < 0.5 || w.fieldAt(q.x, q.z) < R[q.type]) bad.push({ s, type: q.type, why: "grid" }); } }
    for (let s = 1; s <= 12; s++) { DF.newRun(s, "sewer");
      for (const e of G.enemies) if (R[e.type] && !DF.footOk(e, e.x, e.z)) bad.push({ s, type: e.type, why: "footOk" }); }
    return { pass: bad.length === 0 && n0 > 20, bad: bad.slice(0, 6), n0 };`),
  step("sirens and eels stand a metre in from the shore", `const bad = [];
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s);
      for (const q of w.spawns) if (q.type === "siren" || q.type === "eel") for (let k = 0; k < 16; k++) for (const r of [0.5, 1]) if (w.waterAt(q.x + Math.sin(k * 0.3927) * r, q.z + Math.cos(k * 0.3927) * r) !== 1) bad.push({ s, type: q.type });
    }
    return { pass: bad.length === 0, bad: bad.slice(0, 6) };`),
  step("grabbers sit at grates", `const bad = []; let n0 = 0, grates = 0;
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s); grates += w.grates.length;
      for (const q of w.spawns) if (q.type === "grabber") { n0++; const g = w.grates.find((g) => Math.hypot(g.x - q.x, g.z - q.z) <= 0.5);
        if (!g || Math.abs(Math.atan2(Math.sin(g.yaw - q.yaw), Math.cos(g.yaw - q.yaw))) > 1e-9 || q.kind !== "tunnel" || q.node !== -1 || w.fieldAt(q.x, q.z) < 0.35) bad.push({ s, q, g }); } }
    return { pass: bad.length === 0 && n0 > 0 && n0 < grates, bad: bad.slice(0, 4), n0, grates };`),
  step("some gutters hold a bloater, none on dry floor", `const bad = []; let gut = 0, held = 0;
    for (let s = 1; s <= 12; s++) { const w = DF.genSewer(s); gut += w.bodies.filter((b) => b.room === -1).length;
      for (const q of w.spawns) if (q.type === "bloater" && q.node === -1) { held++; if (q.kind !== "tunnel" || w.waterAt(q.x, q.z) !== 1 || w.bodies[w.bodyAt(q.x, q.z)].room !== -1) bad.push({ s, q }); } }
    return { pass: bad.length === 0 && held > 0 && held < gut, bad: bad.slice(0, 4), gut, held };`),
  // a pool room from its tunnel mouth, with everything awake, the player a few metres in
  ...["siren", "eel"].map((kind) => ({ ...step("a " + kind + " room with its enemies awake, for looking at", `window.__cd0 = window.__cd0 || cam.dist;
  let seed = 0; for (let s = 1; s <= 12 && !seed; s++) { const w = DF.genSewer(s); if (w.spawns.some((q) => q.type === "${kind}" && w.nodes[q.node].kind === "pool" && w.waterAt(q.x, q.z) === 1)) seed = s; }
  if (!seed) return { pass: false, why: "no ${kind} room" };
  DF.newRun(seed, "sewer"); DF.show("play"); G.state = "play";
  const w = G.world, p = G.player, T = G.enemies.find((e) => e.type === "${kind}"), n = w.nodes[T.node];
  const nb = n.adj.map((j) => w.nodes[j]).sort((a, b) => a.depth - b.depth)[0], ed = w.edges.find((e) => (e.a === n.id && e.b === nb.id) || (e.b === n.id && e.a === nb.id));
  const pts = ed.a === n.id ? ed.pts : ed.pts.slice().reverse(); let mouth = pts[0]; for (const q of pts) { mouth = q; if (Math.abs(q.x - n.x) >= n.hw || Math.abs(q.z - n.z) >= n.hd) break; }
  const a = Math.atan2(T.x - mouth.x, T.z - mouth.z); p.x = mouth.x + Math.sin(a) * 2.5; p.z = mouth.z + Math.cos(a) * 2.5; w.resolve(p, 0.6);
  p.yaw = cam.yaw = Math.atan2(T.x - p.x, T.z - p.z); cam.pitch = 0.35; cam.px = p.x; cam.pz = p.z; cam.cd = 5.6;
  let awake = 0; for (const e of G.enemies) if (e.node === n.id) { DF.alertE(e, true); awake++; }
  return { pass: awake >= 4 && G.enemies.some((e) => e.node === n.id && e.type === "rat") && G.enemies.some((e) => e.node === n.id && e.type === "bloater"), awake, seed, d: Math.hypot(T.x - p.x, T.z - p.z) }; `), wait: 500, shot: "t24-fight-pool-" + kind })),
  step("the class and the camera's boom are put back", `DF.setClass("fighter"); cam.dist = 5.6; return { pass: true };`),
];
