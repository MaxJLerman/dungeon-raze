// The spore puffer, the root crawler and the snare (docs/notes/d-enemies.md,
// docs/notes/player.md "Roots"). Run with: SCRIPT=$PWD/tests/t40.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
const astep = (name, body) => ({ name, eval: `(async () => { const { G, cam } = DF; G.manual = true; ${body} })()` });
// Grove 5, the Fighter, every enemy gone, one enemy of the given type `dist` m in front of
// the player and facing them; no blots, no clouds, keys up
// (the heart and her chamber are taken away, so G.inBoss stays false in its arenas)
const arenaOf = (type, dist, name, body, mk = step) => mk(name, `DF.setClass("fighter"); DF.newRun(5, "grove"); DF.show("play"); G.state = "play";
  const p = G.player, w = G.world; w.heart = null; w.boss = null; G.blots = []; G.clouds = []; G.projs = []; p.lock = null;
  for (const k in DF.keys) DF.keys[k] = false;
  G.enemies = []; const e = DF.makeEnemy({ type: "${type}", x: p.x, z: p.z + ${dist}, yaw: Math.PI, node: -1 }); w.resolve(e, e.r); G.enemies.push(e);
  // straight ahead if that is floor, else the first heading round the player with floor and a clear line
  if (w.fieldAt(e.x, e.z) < 1) for (let a = 0.4; a < 6.3; a += 0.4) { const x = p.x + Math.sin(a) * ${dist}, z = p.z + Math.cos(a) * ${dist};
    if (w.fieldAt(x, z) >= 1 && w.los(p.x, p.z, x, z)) { e.x = x; e.z = z; e.yaw = Math.atan2(p.x - x, p.z - z); e.hx = x; e.hz = z; e.hyaw = e.yaw; break; } }
  if (w.fieldAt(e.x, e.z) < 1) return { pass: false, why: "arena not open floor" };
  const keep = () => { p.hp = p.maxHp; p.stam = p.maxStam; };
  const stam = () => { p.stam = p.maxStam; };
  // looking at the pair from the side, a little above
  const look = () => { const a = Math.atan2(e.x - p.x, e.z - p.z) + 0.9; p.lock = null; cam.yaw = a; cam.pitch = 0.45; cam.px = p.x; cam.pz = p.z; };
  // for the shots: the player and every enemy moved together into a glade, away from the lit
  // start's plinth, to a spot where both stand on open floor in sight of each other and nothing
  // tall stands between the camera (off the line to the enemy by off, as look and the shots set
  // it) and either of them
  const segD = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t); };
  // (every enemy within 8 m of the one in front is kept in view too)
  const clearView = (P, E, off, Es) => { const cy = Math.atan2(E.x - P.x, E.z - P.z) + off, C = { x: P.x - Math.sin(cy) * cam.dist, z: P.z - Math.cos(cy) * cam.dist };
    if (w.fieldAt(C.x, C.z) < 0.8 || !w.los(C.x, C.z, P.x, P.z) || !Es.every((o) => w.los(C.x, C.z, o.x, o.z) && w.fieldAt(o.x, o.z) >= 1.2)) return false;
    return ![...w.stalks, ...w.props.filter((q) => q.kind === "tall" || q.kind === "curtain")].some((q) => segD(q, C, P) < q.r + 0.7 || Es.some((o) => segD(q, C, o) < q.r + 0.7)); };
  const shift = (off = 0.9) => { const near = G.enemies.filter((o) => Math.hypot(o.x - e.x, o.z - e.z) < 8);
    for (const n of w.nodes) { if (n.kind !== "glade") continue;
    for (let k = 0; k < 9; k++) { const a = k * 0.7, d = k ? n.r * 0.45 : 0, dx = n.x + Math.sin(a) * d - p.x, dz = n.z + Math.cos(a) * d - p.z, P = { x: p.x + dx, z: p.z + dz }, E = { x: e.x + dx, z: e.z + dz };
      if (w.fieldAt(P.x, P.z) < 1.5 || w.fieldAt(E.x, E.z) < 1.5 || !w.los(P.x, P.z, E.x, E.z) || !clearView(P, E, off, near.map((o) => ({ x: o.x + dx, z: o.z + dz })))) continue;
      p.x += dx; p.z += dz; for (const o of G.enemies) { o.x += dx; o.z += dz; o.hx += dx; o.hz += dz; } return true; } } return false; };
  // the crawler comes, tells and snares; false if it never did
  const snare = () => { let ok = false; DF.sim(6, () => { keep(); if (p.root > 0) { ok = true; return false; } }); return ok; };
  try { ${body} } finally { for (const k in DF.keys) DF.keys[k] = false; }`);
const puffer = (name, body) => arenaOf("puffer", 3, name, body);
const crawler = (name, body) => arenaOf("crawler", 4, name, body);
const wailcap = (name, body) => arenaOf("wailcap", 4, name, body);
const lurkcap = (name, body, dist = 5, mk) => arenaOf("lurkcap", dist, name, body, mk);
const ohusk = (name, body) => arenaOf("ohusk", 3, name, body);
// a husk behind the wailcap (2 m further from the player, facing away, so it
// never sees the player itself) in node n, and the same far off in node m
const pair = `const away = Math.atan2(e.x - p.x, e.z - p.z), put = (type, d, node) => { const o = DF.makeEnemy({ type, x: e.x + Math.sin(away) * d, z: e.z + Math.cos(away) * d, yaw: away, node }); G.enemies.push(o); return o; };
  e.node = 3; const A = put("husk", 2, 3), B = put("husk", 40, 4);`;

export default [
  step("the types, the tables and the exports", `
    const D = DF.EDEF, pu = D.puffer, cr = D.crawler, s = pu.atks.spray;
    const c = {
      puffer: pu.name === "Spore Puffer" && pu.threat === 1 && pu.hp === 40 && pu.posture === 30 && pu.speed === 1.6 && pu.r === 0.6 && pu.sight === 14,
      spray: s.style === "cast" && s.kind === "spray" && s.wind === 0.9 && s.act === 0.35 && s.rec === 0.8 && s.dmg === 6 && s.reach === 4 && s.arc === 0.6 && s.trig === 4,
      crawler: cr.name === "Root Crawler" && cr.threat === 1 && cr.hp === 34 && cr.posture === 30 && cr.speed === 3.0 && cr.r === 0.45 && cr.sight === 12 && cr.ambush === true,
      spore: DF.SPORE.r === 1.2 && DF.SPORE.life === 3 && DF.SPORE.tick === 0.5,
      root: DF.ROOT.max === 2,
      fns: [DF.rootPlayer, DF.releaseRoot, DF.crawlerTell, DF.cloudsUpdate].every((f) => typeof f === "function"),
      bodies: typeof DF.EFIG.puffer === "function" && typeof DF.EFIG.crawler === "function" && !!DF.EPOSE.puffer && !!DF.EPOSE.crawler,
      hooks: !!DF.EBEH.puffer && !!DF.EBEH.crawler,
    };
    const wc = D.wailcap, lc = D.lurkcap, l = lc && lc.atks.lash;
    c.wailcap = !!wc && wc.name === "Wailcap" && wc.threat === 0 && wc.hp === 20 && wc.posture === 10 && wc.speed === 0 && wc.r === 0.5 && wc.sight === 10 && Object.keys(wc.atks).length === 0;
    c.lurkcap = !!lc && lc.name === "Lurkcap" && lc.threat === 1 && lc.hp === 45 && lc.posture === 40 && lc.speed === 0.6 && lc.r === 0.55 && lc.ambush === true && lc.disguise === true;
    c.lash = !!l && l.style === "sweep" && l.wind === 0.35 && l.act === 0.12 && l.rec === 0.6 && l.dmg === 10 && l.reach === 2.2 && l.arc === 1.2 && l.chain === 2;
    c.overgrown = [["ohusk", "husk", "Overgrown Husk"], ["obrute", "brute", "Overgrown Brute"], ["ospit", "spit", "Overgrown Spitter"]].every(([o, b, n]) => { const d = D[o];
      return !!d && d.name === n && d.cling === true && d.hp === D[b].hp && d.threat === D[b].threat && d.speed === D[b].speed && JSON.stringify(d.atks) === JSON.stringify(D[b].atks)
        && DF.EBEH[o] && DF.EBEH[o].hpFloor === DF.clingFloor && typeof DF.EFIG[o] === "function"; });
    c.more = typeof DF.EFIG.wailcap === "function" && typeof DF.EFIG.lurkcap === "function" && !!DF.EBEH.wailcap && !!DF.EBEH.lurkcap && typeof DF.SFX.wail === "function";
    return { pass: Object.values(c).every((v) => v === true), ...c };`),

  // ---- the spore puffer ----
  puffer("swells, then sprays a blot", `
    DF.alertE(e, true); let windT = 0, acted = false;
    DF.sim(8, () => { stam(); if (e.state === "wind") windT += 1 / 60; if (e.state === "act") { acted = true; return false; } });
    DF.sim(0.5, () => { stam(); if (e.state !== "act") return false; });
    return { pass: acted && windT >= 0.8 && p.hp < p.maxHp && G.blots.length >= 1, acted, windT, hp: p.hp, blots: G.blots.length };`),
  puffer("a guarded spray leaves no blot", `
    DF.alertE(e, true); p.lock = e; cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.yaw = cam.yaw;
    DF.keys[DF.BIND.guard] = true; let acted = false, guard = true;
    DF.sim(8, () => { stam(); if (e.state === "wind" && p.state !== "guard") guard = false; if (e.state === "act") { acted = true; return false; } });
    DF.sim(0.5, () => { stam(); if (e.state !== "act") return false; });
    return { pass: acted && guard && G.blots.length === 0 && p.hp > p.maxHp - 3, acted, guard, blots: G.blots.length, hp: p.hp };`),
  puffer("a spray dodged leaves no blot", `
    DF.alertE(e, true); let acted = false;
    DF.sim(8, () => { stam(); if (e.state === "wind" && e.t >= e.atk.wind - 0.1 && p.state !== "dodge") DF.taps[DF.BIND.dodge] = true;
      if (e.state === "act") { acted = true; return false; } });
    DF.sim(0.5, () => { stam(); if (e.state !== "act") return false; });
    return { pass: acted && G.blots.length === 0 && p.hp === p.maxHp, acted, blots: G.blots.length, hp: p.hp };`),
  puffer("its death leaves a spore cloud that blots and hurts nobody", `
    DF.kill(e);
    const cl = G.clouds[0], c = { one: G.clouds.length === 1, kind: !!cl && cl.kind === "spore", r: !!cl && cl.r === DF.SPORE.r };
    if (!cl) return { pass: false, ...c };
    p.x = cl.x + 0.5; p.z = cl.z; p.state = "free"; p.iframe = 0; keep();
    const h = DF.makeEnemy({ type: "husk", x: cl.x - 0.5, z: cl.z, yaw: 0, node: -1 }); G.enemies.push(h);
    const hp0 = p.hp, hh0 = h.hp;
    // the husk is held still and unaware, so only the cloud could touch either
    DF.sim(1.1, () => { stam(); h.x = cl.x - 0.5; h.z = cl.z; h.state = "idle"; h.aware = false; p.x = cl.x + 0.5; p.z = cl.z; });
    c.blots = G.blots.length >= 2; c.player = p.hp === hp0; c.husk = h.hp === hh0;
    DF.sim(2.1, stam);
    c.gone = G.clouds.length === 0;
    return { pass: Object.values(c).every((v) => v === true), ...c, n: G.blots.length, hp: p.hp, hh: h.hp };`),
  puffer("a bloater's cloud still hurts", `
    G.enemies = []; const b = DF.makeEnemy({ type: "bloater", x: p.x + 0.4, z: p.z, yaw: 0, node: -1 }); G.enemies.push(b);
    p.iframe = 0; keep(); const hp0 = p.hp;
    DF.kill(b);
    const cl = G.clouds[0];
    DF.sim(0.6, () => { stam(); p.x = b.x - 0.4; p.z = b.z; });
    return { pass: !!cl && cl.kind === undefined && cl.r === DF.CLOUD.r && p.hp < hp0 && G.blots.length === 0, kind: cl && cl.kind, hp: p.hp, hp0, blots: G.blots.length };`),

  // ---- the root crawler ----
  crawler("hidden while it comes", `
    const d0 = Math.hypot(e.x - p.x, e.z - p.z); let hid = true, hp0 = e.hp, refused = true;
    DF.sim(3, () => { keep(); const d = Math.hypot(e.x - p.x, e.z - p.z); if (d <= 1.25) return false;
      if (!e.hidden) hid = false; DF.hitEnemy(e, 10); if (e.hp !== hp0) refused = false; });
    const d1 = Math.hypot(e.x - p.x, e.z - p.z);
    return { pass: hid && refused && d1 < d0 - 2 && e.hp === hp0, hid, refused, d0, d1, hp: e.hp };`),
  crawler("a ripple warns before the snare", `
    let tell = 0, tellOff = false;
    const ok = (() => { let r = false; DF.sim(6, () => { keep(); if (p.root > 0) { r = true; return false; } if (DF.crawlerTell(e)) tell += 1 / 60; else if (tell > 0) tellOff = true; }); return r; })();
    return { pass: ok && tell >= 0.6 && !tellOff && p.rootBy === e && !e.hidden, ok, tell, tellOff, root: p.root };`),
  crawler("rooted: no walking, no dodge, no sprint; turn, attack and guard work", `
    if (!snare()) return { pass: false, why: "no snare" };
    const c = {}, again = () => DF.rootPlayer(e, DF.ROOT.max);
    // the snare's own flinch first
    DF.sim(0.4, keep); again();
    cam.yaw = p.yaw;
    let x0 = p.x, z0 = p.z;
    DF.keys[DF.BIND.fwd] = true; DF.sim(1, keep); DF.keys[DF.BIND.fwd] = false;
    c.walk = Math.hypot(p.x - x0, p.z - z0) < 0.05; c.walkD = Math.hypot(p.x - x0, p.z - z0);
    again(); DF.taps[DF.BIND.dodge] = true; let dodged = false; DF.sim(0.2, () => { keep(); if (p.state === "dodge") dodged = true; });
    c.dodge = !dodged && p.state !== "dodge";
    again(); let sprint = false; x0 = p.x; z0 = p.z;
    DF.keys[DF.BIND.sprint] = true; DF.keys[DF.BIND.fwd] = true; DF.sim(0.5, () => { keep(); if (p.sprint) sprint = true; });
    DF.keys[DF.BIND.sprint] = false; DF.keys[DF.BIND.fwd] = false;
    c.sprint = !sprint && Math.hypot(p.x - x0, p.z - z0) < 0.05;
    again(); const y0 = p.yaw; DF.keys[DF.BIND.right] = true; DF.sim(0.5, keep); DF.keys[DF.BIND.right] = false;
    c.turn = Math.abs(DF.angDiff(p.yaw, y0)) > 0.5; c.dyaw = DF.angDiff(p.yaw, y0);
    again(); DF.taps[DF.BIND.light] = true; DF.sim(2 / 60, keep);
    c.attack = p.state === "attack";
    DF.sim(1.2, () => { keep(); if (p.state === "free") return false; });
    again(); DF.keys[DF.BIND.guard] = true; DF.sim(0.2, keep);
    c.guard = p.state === "guard"; DF.keys[DF.BIND.guard] = false;
    c.still = p.root > 0;
    return { pass: Object.values(c).every((v) => v === true || typeof v === "number"), ...c, state: p.state };`),
  crawler("a hit on the crawler cuts you free", `
    if (!snare()) return { pass: false, why: "no snare" };
    const hp0 = e.hp, was = p.root;
    DF.hitEnemy(e, 5);
    return { pass: was > 0 && e.hp < hp0 && p.root === 0 && p.rootBy === null, was, root: p.root, hp: e.hp };`),
  crawler("it lets go after 2 s and sinks", `
    if (!snare()) return { pass: false, why: "no snare" };
    DF.sim(1.9, keep); const mid = p.root > 0;
    DF.sim(0.2, keep);
    const free = p.root === 0;
    DF.sim(0.2, keep);
    // it waits before it can snare again, however close the player stands
    let again = false; DF.sim(3.5, () => { keep(); if (p.root > 0) again = true; });
    return { pass: mid && free && e.hidden && !again, mid, free, hidden: e.hidden, again };`),
  crawler("a dodge during the ripple dodges the snare", `
    let told = false;
    DF.sim(6, () => { keep(); if (DF.crawlerTell(e) && e.t >= e.atk.wind - 0.15) { told = true; return false; } });
    if (!told) return { pass: false, why: "no tell" };
    cam.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    DF.keys[DF.BIND.fwd] = true; DF.taps[DF.BIND.dodge] = true;
    let up = false; DF.sim(0.5, () => { keep(); if (!e.hidden) { up = true; return false; } });
    DF.keys[DF.BIND.fwd] = false;
    const root0 = p.root === 0;
    let upT = 0, hit = false; const hp0 = e.hp;
    DF.sim(2, () => { keep(); if (e.hidden) return false; upT += 1 / 60; if (!hit && upT >= 0.5) { hit = true; DF.hitEnemy(e, 5); } });
    return { pass: up && root0 && p.root === 0 && upT >= 0.8 && upT <= 1.4 && e.hp < hp0 && e.hidden, up, root0, upT, hp: e.hp, hp0 };`),
  crawler("a death, a class change and god mode never leave you rooted", `
    // Review Focus 2
    const c = {}, e2 = DF.makeEnemy({ type: "crawler", x: p.x + 1, z: p.z, yaw: 0, node: -1 });
    try {
      c.snared = snare();
      DF.playerDie(); DF.respawn(); c.respawn = G.player.root === 0 && !G.player.rootBy;
      const q = G.player; q.iframe = 0;
      c.again = DF.rootPlayer(e2, DF.ROOT.max) === true && q.root > 0;
      DF.setClass("healer"); c.setClass = G.player.root === 0 && !G.player.rootBy;
      DF.setClass("fighter"); G.player.iframe = 0;
      c.iframe = (() => { G.player.iframe = 0.3; const r = DF.rootPlayer(e2, 2); G.player.iframe = 0; return r === false && G.player.root === 0; })();
      DF.rootPlayer(e2, 2); DF.newRun(5, "grove"); c.newRun = G.player.root === 0;
      if (DF.DEV) { DF.DEV.god = true; G.state = "play"; c.god = DF.rootPlayer(e2, 2) === false && G.player.root === 0; }
    } finally { if (DF.DEV) DF.DEV.god = false; DF.setClass("fighter"); }
    return { pass: Object.values(c).every((v) => v === true), ...c };`),

  crawler("rooted, only an ordinary enemy gives way", `
    // Ruling R4: the dummy, a boss and a bound body never yield; an ordinary enemy gives way to rooted feet
    const by = DF.makeEnemy({ type: "crawler", x: p.x + 3, z: p.z, yaw: 0, node: -1 }), c = {};
    const press = (type) => { const o = DF.makeEnemy({ type, x: p.x + 0.5, z: p.z, yaw: 0, node: -1 }); G.enemies = [o];
      p.state = "free"; p.iframe = 0; const r = DF.rootPlayer(by, DF.ROOT.max);
      const px = p.x, pz = p.z, ox = o.x, oz = o.z; DF.separate();
      return { r, pm: Math.hypot(p.x - px, p.z - pz), om: Math.hypot(o.x - ox, o.z - oz) }; };
    const d = press("dummy"); c.dummy = d.r && d.om < 1e-9 && d.pm > 0.3;
    const h = press("husk"); c.husk = h.r && h.pm < 1e-9 && h.om > 0.3;
    DF.releaseRoot();
    return { pass: Object.values(c).every((v) => v === true), ...c, d, h };`),
  // Ruling R6: a rooted execution happens where the player stands, with no
  // lunge; one beyond the first light swing's reach is refused and the light
  // attack goes as ever. A husk, staggered, the player rooted by a crawler aside
  arenaOf("husk", 1.6, "rooted, an execution is in place, and refused beyond reach", `
    const by = DF.makeEnemy({ type: "crawler", x: p.x + 30, z: p.z, yaw: 0, node: -1 }), c = {}, reach = DF.MOVES[p.cls.chain].range;
    // a fresh husk, staggered, gap m from the player's edge to its, on the
    // first heading from the arena's with open floor and a clear line
    const a0 = Math.atan2(e.x - p.x, e.z - p.z);
    const husk = (gap) => { for (let k = 0; k < 16; k++) { const a = a0 + k * 0.4, d = gap + e.r, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
        if (w.fieldAt(x, z) < 1 || !w.los(p.x, p.z, x, z)) continue;
        const o = DF.makeEnemy({ type: "husk", x, z, yaw: a + Math.PI, node: -1 }); G.enemies = [o]; DF.stagger(o); o.dur = 9; return o; } return null; };
    const tryExec = (gap, rooted) => {
      const o = husk(gap);
      if (!o) return { why: "no floor at " + gap };
      p.state = "free"; p.iframe = 0; p.stam = p.maxStam; p.lock = null; p.buf = null;
      const r = rooted ? DF.rootPlayer(by, DF.ROOT.max) : true, x0 = p.x, z0 = p.z;
      let exec = false, attack = false;
      DF.taps[DF.BIND.light] = true;
      DF.sim(0.6, () => { if (rooted && p.root > 0) p.root = DF.ROOT.max; if (p.state === "execute") exec = true; if (p.state === "attack") attack = true; });
      const moved = Math.hypot(p.x - x0, p.z - z0);
      DF.releaseRoot(); DF.sim(1, () => p.state !== "free");
      return { r, exec, attack, moved, dead: o.dead };
    };
    const near = tryExec(1.2, true); c.near = near.r === true && near.exec && near.dead && near.moved < 1e-9;
    // not rooted, the same execution still goes to the enemy
    const free = tryExec(2.5, false); c.free = free.exec && free.dead && free.moved > 1;
    const far = tryExec(Math.min(3.6, reach + 0.3), true); c.far = far.r === true && !far.exec && far.attack && far.moved < 1e-9 && !far.dead;
    return { pass: Object.values(c).every((v) => v === true), ...c, near, free, far, reach };`),
  step("a stalk gives cover from the spray", `
    // either side of a thin stalk, 3.95 m apart: the spray is wound up by hand and lands, or not
    DF.setClass("fighter"); let at = null;
    for (const seed of [5, 1, 7, 99, 2, 9, 3, 4, 6, 8, 11, 12]) {
      DF.newRun(seed, "grove"); DF.show("play"); G.state = "play"; const w = G.world;
      for (const st of w.stalks) {
        if (st.r > 1.35) continue; const off = (3.95 - 2 * st.r) / 2;
        for (let a = 0; a < 6.28 && !at; a += 0.3) {
          const ux = Math.sin(a), uz = Math.cos(a), ex = st.x + ux * (st.r + off), ez = st.z + uz * (st.r + off), px = st.x - ux * (st.r + off), pz = st.z - uz * (st.r + off);
          if (w.fieldAt(ex, ez) < 0.6 || w.fieldAt(px, pz) < 0.5 || w.los(ex, ez, px, pz)) continue;
          // a clear spot for the control, as far from the puffer
          for (let b = 0.6; b < 3.2 && !at; b += 0.2) for (const sg of [1, -1]) { const q = a + Math.PI + sg * b, cx = ex + Math.sin(q) * 3.6, cz = ez + Math.cos(q) * 3.6;
            if (!at && w.fieldAt(cx, cz) >= 0.9 && w.los(ex, ez, cx, cz)) at = { ex, ez, px, pz, cx, cz }; }
        }
        if (at) break;
      }
      if (at) break;
    }
    if (!at) return { pass: false, why: "no thin stalk with floor both sides" };
    const p = G.player;
    const spray = (x, z) => { G.enemies = []; G.blots = []; G.projs = []; p.x = x; p.z = z; p.state = "free"; p.iframe = 0; p.hp = p.maxHp; p.lock = null;
      const e = DF.makeEnemy({ type: "puffer", x: at.ex, z: at.ez, yaw: 0, node: -1 }); G.enemies.push(e);
      e.yaw = Math.atan2(x - e.x, z - e.z); e.aware = true; e.atk = e.def.atks.spray; e.state = "wind"; e.t = e.atk.wind;
      DF.sim(0.6, () => { p.stam = p.maxStam; p.x = x; p.z = z; });
      return { hurt: p.hp < p.maxHp, blots: G.blots.length, d: Math.hypot(x - e.x, z - e.z) }; };
    const behind = spray(at.px, at.pz), clear = spray(at.cx, at.cz);
    return { pass: !behind.hurt && behind.blots === 0 && clear.hurt && clear.blots >= 1, behind, clear };`),
  step("the dev menu's gate still enters the Grove", `
    if (!DF.devGate) return { pass: true, skipped: "release build" };
    DF.devGate("grove"); G.manual = true;
    return { pass: G.state === "play" && G.world.sounds === "grove" && !!G.world.heart && G.player.root === 0, state: G.state };`),

  // ---- the wailcap ----
  wailcap("it winds up, then wakes its own glade only", `${pair}
    const c = {}; let token = false; const x0 = e.x, z0 = e.z;
    DF.sim(0.9, () => { keep(); if (e.token) token = true; });
    c.quiet = !A.aware && !B.aware;
    DF.sim(0.3, () => { keep(); if (e.token) token = true; });
    c.woke = A.aware && !B.aware;
    // nothing else near it from here on, so only the wailcap could move it
    DF.kill(A);
    DF.sim(3.8, () => { keep(); if (e.token) token = true; });
    c.still = e.x === x0 && e.z === z0; c.token = !token;
    return { pass: Object.values(c).every((v) => v === true), ...c, a: A.aware, b: B.aware, dx: e.x - x0, dz: e.z - z0 };`),
  wailcap("killed in the wind-up, it never screams", `${pair}
    DF.sim(0.5, keep); const winding = !A.aware; DF.kill(e);
    DF.sim(2, keep);
    return { pass: winding && !A.aware && !B.aware, winding, a: A.aware };`),
  wailcap("it screams again while it still sees you", `${pair}
    const n = { k: 0 }, keepWail = DF.SFX.wail; DF.SFX.wail = () => n.k++;
    try { DF.sim(1.2, keep); const one = n.k; DF.sim(4, keep); return { pass: one === 1 && n.k === 2, one, two: n.k }; }
    finally { DF.SFX.wail = keepWail; }`),
  wailcap("out of its sight, it is no longer a fight and the meter holds", `${pair}
    DF.sim(1.2, keep); const screamed = A.aware && e.aware; DF.kill(A); DF.kill(B);
    // the player out of its sight (past its 10 m) but within SCORE.near
    let at = null; for (let a = 0; a < 6.3 && !at; a += 0.2) for (const d of [14, 18, 22]) { const x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d;
      if (!at && w.fieldAt(x, z) > 1) at = { x, z }; }
    if (!at) return { pass: false, why: "no spot" };
    p.x = at.x; p.z = at.z;
    DF.sim(0.5, keep); const still = DF.scoreFighting();
    DF.sim(2.5, keep); const c = { screamed, fightingAtFirst: still, unaware: !e.aware, notFighting: !DF.scoreFighting() };
    // a combo on the go now: with nothing fighting, its meter does not drain
    G.run.hits = 3; G.run.tier = 1; G.run.meter = 0.5; const m0 = G.run.meter; DF.sim(2, keep); c.meter = G.run.meter >= m0 && G.run.tier === 1;
    c.near = Math.hypot(p.x - e.x, p.z - e.z) <= DF.SCORE.near && Math.hypot(p.x - e.x, p.z - e.z) > e.def.sight;
    return { pass: Object.values(c).every((v) => v === true), ...c, m0, m1: G.run.meter, tier: G.run.tier, d: Math.hypot(p.x - e.x, p.z - e.z) };`),
  wailcap("the dummy, a boss and an ambush type are not woken by it", `${pair}
    // far behind, out of each other's reach and of their own sight of the player
    const D = put("dummy", 22, 3), W = put("warden", 34, 3), C = put("crawler", 20, 3); C.x += 6;
    DF.sim(1.5, () => { keep(); D.x = D.hx; });
    const c = { screamed: A.aware, dummy: D.state === "idle" && D.alertIn <= 0, boss: !W.aware, crawler: !C.aware && C.hidden };
    return { pass: Object.values(c).every((v) => v === true), ...c };`),

  // ---- the lurkcap ----
  lurkcap("hidden and untargetable until close", `
    const hp0 = e.hp; cam.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.yaw = cam.yaw;
    DF.hitEnemy(e, 10); const lock = DF.pickLock();
    DF.sim(1, keep);
    return { pass: e.hidden && e.hp === hp0 && lock !== e && e.hidden, hidden: e.hidden, hp: e.hp, lock: !!lock };`),
  lurkcap("within 2.5 m it reveals and lashes twice", `
    let n = 0, last = p.hp, shown = false, done = false;
    DF.sim(3, () => { p.stam = p.maxStam; if (p.hp < last) n++; p.hp = p.maxHp; last = p.hp; if (!e.hidden) shown = true;
      if (shown && e.state === "chase") { done = true; return false; } });
    return { pass: done && n === 2 && e.hidden === false, done, n, hidden: e.hidden };`, 1.6),
  lurkcap("after its lash it fights where it stands, and lashes again", `
    let shown = false; DF.sim(3, () => { keep(); if (!e.hidden) shown = true; if (shown && e.state === "chase") return false; });
    const x0 = e.x, z0 = e.z; let again = false;
    DF.sim(4, () => { keep(); if (e.state === "act") again = true; });
    const moved = Math.hypot(e.x - x0, e.z - z0);
    return { pass: shown && again && moved < 1.5 && !e.hidden, shown, again, moved };`, 1.6),
  lurkcap("drawn as a cap while hidden", `
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    await frame(); await frame();
    return { pass: e.def.disguise === true && e.hidden && e.vis === true, disguise: e.def.disguise, hidden: e.hidden, vis: e.vis };`, 5, astep),

  // ---- the overgrown types ----
  ohusk("the first killing blow leaves it on 1, once", `
    DF.hitEnemy(e, 999); const c = { one: e.hp === 1, clung: e.clung === true, clingT: e.clingT === 1.5, alive: !e.dead };
    DF.hitEnemy(e, 1); c.dead = e.dead;
    return { pass: Object.values(c).every((v) => v === true), ...c, hp: e.hp };`),
  ohusk("damage over time kills a clung one", `
    DF.hitEnemy(e, 999); const clung = e.clung && e.hp === 1;
    const b = DF.makeEnemy({ type: "bloater", x: e.x, z: e.z, yaw: 0, node: -1 }); G.enemies.push(b); DF.kill(b);
    p.x = e.x + 6; const x = e.x, z = e.z;
    DF.sim(1.2, () => { keep(); if (!e.dead) { e.x = x; e.z = z; } });
    return { pass: clung && e.dead, clung, dead: e.dead, hp: e.hp };`),
  step("the dummy never clings", `
    const d = DF.clingFloor({ hp: -5, def: DF.EDEF.dummy }), o = DF.clingFloor({ hp: 5, def: DF.EDEF.ohusk });
    return { pass: d === -Infinity && o === -Infinity, d, o };`),
  step("a D overgrown husk has D's health", `DF.newRun(5, "grove");
    const E = DF.EDEF, g = G.edef;
    return { pass: g.ohusk.hp === Math.round(E.ohusk.hp * 1.25) && g.obrute.hp === Math.round(E.obrute.hp * 1.25) && g.wailcap.hp === Math.round(E.wailcap.hp * 1.25), ohusk: g.ohusk.hp };`),

  // ---- shots ----
  { ...puffer("shot: the puffer's swell", `
    DF.alertE(e, true); let at = false;
    DF.sim(8, () => { stam(); if (e.state === "wind" && e.t >= e.atk.wind * 0.8) { at = true; return false; } });
    look(); G.blots = [];
    return { pass: at, state: e.state };`), wait: 600, shot: "t40-puffer-swell" },
  { ...puffer("shot: the puffer's spray", `
    DF.alertE(e, true); let at = false;
    DF.sim(8, () => { stam(); if (e.state === "act" && e.t >= e.atk.act * 0.6) { at = true; return false; } });
    look();
    return { pass: at, state: e.state, blots: G.blots.length };`), wait: 600, shot: "t40-puffer-spray" },
  { ...crawler("shot: the crawler's ripple", `
    let at = false;
    DF.sim(6, () => { keep(); if (DF.crawlerTell(e) && e.t >= 0.3) { at = true; return false; } });
    look();
    return { pass: at };`), wait: 600, shot: "t40-crawler-ripple" },
  { ...crawler("shot: the snare", `
    const ok = snare(); DF.sim(0.25, keep);
    look();
    return { pass: ok && p.root > 0, root: p.root };`), wait: 600, shot: "t40-crawler-snare" },
  { ...wailcap("shot: the wailcap's scream", `${pair} const sh = shift();
    let at = false; DF.sim(2, () => { keep(); if (e.wailAt !== undefined && G.t - e.wailAt >= 0.15) { at = true; return false; } });
    look();
    return { pass: at && sh, sh };`), wait: 600, shot: "t40-wailcap-scream" },
  // a real lurkcap of Grove 5, among the caps the dressing put round it, from 4 m
  { ...step("shot: a lurkcap among the caps", `DF.setClass("fighter"); DF.newRun(5, "grove"); DF.show("play"); G.state = "play";
    const p = G.player, w = G.world; w.heart = null; G.blots = [];
    const all = G.enemies.filter((o) => o.type === "lurkcap");
    if (!all.length) return { pass: false, why: "no lurkcap in Grove 5" };
    for (const e of all) {
    // 3.5 m off, the camera turned 0.9 off the line to it, with nothing tall between the camera and either of them
    const segD = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t); };
    const tall = [...w.stalks, ...w.props.filter((q) => q.kind === "tall" || q.kind === "curtain")];
    let at = null; for (let a = 0; a < 6.3 && !at; a += 0.15) { const x = e.x + Math.sin(a) * 3.5, z = e.z + Math.cos(a) * 3.5, cy = Math.atan2(e.x - x, e.z - z) - 0.9,
        C = { x: x - Math.sin(cy) * cam.dist, z: z - Math.cos(cy) * cam.dist };
      if (w.fieldAt(x, z) > 1.5 && w.fieldAt(C.x, C.z) > 0.8 && w.los(x, z, e.x, e.z) && w.los(C.x, C.z, e.x, e.z) && !tall.some((t) => segD(t, C, e) < t.r + 0.7 || segD(t, C, { x, z }) < t.r + 0.7)) at = { x, z }; }
      if (!at) continue;
      G.enemies = [e]; p.x = at.x; p.z = at.z; p.lock = null; const yaw = Math.atan2(e.x - p.x, e.z - p.z); p.yaw = yaw; cam.yaw = yaw - 0.9; cam.pitch = 0.4; cam.px = p.x; cam.pz = p.z;
      const caps = w.props.filter((q) => q.kind === "cap" && Math.hypot(q.x - e.x, q.z - e.z) < 2).length;
      return { pass: e.hidden && caps >= 2, caps, n: all.length }; }
    return { pass: false, why: "no clear view of any lurkcap", n: all.length };`), wait: 600, shot: "t40-lurkcap-hidden" },
  { ...lurkcap("shot: the lurkcap's lash", `
    const sh = shift(); let at = false; DF.sim(2, () => { keep(); if (e.state === "act" && e.t >= e.atk.act * 0.5) { at = true; return false; } });
    look();
    return { pass: at && sh, sh };`, 1.6), wait: 600, shot: "t40-lurkcap-lash" },
  { ...ohusk("shot: the overgrown types", `
    const away = Math.atan2(e.x - p.x, e.z - p.z) + Math.PI / 2;
    for (const [t, d] of [["obrute", 2.6], ["ospit", -2.2]]) { const o = DF.makeEnemy({ type: t, x: e.x + Math.sin(away) * d, z: e.z + Math.cos(away) * d, yaw: e.yaw, node: -1 }); G.enemies.push(o); }
    const sh = shift(0.35);
    const a = Math.atan2(e.x - p.x, e.z - p.z) + 0.35; p.lock = null; cam.yaw = a; cam.pitch = 0.3; cam.px = p.x; cam.pz = p.z;
    return { pass: G.enemies.length === 3 && sh, sh };`), wait: 600, shot: "t40-overgrown" },
  { ...ohusk("shot: an overgrown husk clinging on", `
    const sh = shift(); DF.hitEnemy(e, 999); DF.sim(0.4, keep);
    look();
    return { pass: e.clung && e.clingT > 0 && !e.dead && sh, sh, clingT: e.clingT };`), wait: 600, shot: "t40-overgrown-cling" },
  step("put back", `DF.setClass("fighter"); DF.newRun(5, "grove"); return { pass: true };`),
];
