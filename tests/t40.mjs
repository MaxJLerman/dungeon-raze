// The spore puffer, the root crawler and the snare (docs/notes/d-enemies.md,
// docs/notes/player.md "Roots"). Run with: SCRIPT=$PWD/tests/t40.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
// Grove 5, the Fighter, every enemy gone, one enemy of the given type `dist` m in front of
// the player and facing them; no blots, no clouds, keys up
const arenaOf = (type, dist, name, body) => step(name, `DF.setClass("fighter"); DF.newRun(5, "grove"); DF.show("play"); G.state = "play";
  const p = G.player, w = G.world; G.blots = []; G.clouds = []; G.projs = []; p.lock = null;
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
  // the crawler comes, tells and snares; false if it never did
  const snare = () => { let ok = false; DF.sim(6, () => { keep(); if (p.root > 0) { ok = true; return false; } }); return ok; };
  try { ${body} } finally { for (const k in DF.keys) DF.keys[k] = false; }`);
const puffer = (name, body) => arenaOf("puffer", 3, name, body);
const crawler = (name, body) => arenaOf("crawler", 4, name, body);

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
  step("put back", `DF.setClass("fighter"); DF.newRun(5, "grove"); return { pass: true };`),
];
