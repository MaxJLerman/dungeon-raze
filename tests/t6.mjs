const cls = (id, body) =>
  `(() => { DF.setClass('${id}'); DF.newRun(99); const { G, cam } = DF; G.state = 'play'; G.manual = true; const p = G.player; const tp = (sel, dist) => { const e = G.enemies.find(sel); const a = e.yaw; p.x = e.x + Math.sin(a) * dist; p.z = e.z + Math.cos(a) * dist; G.world.resolve(p, 0.6); p.yaw = Math.atan2(e.x - p.x, e.z - p.z); cam.yaw = p.yaw; cam.px = p.x; cam.pz = p.z; return e; }; const K = (a) => { DF.taps[DF.BIND[a]] = true; }; ${body} })()`;
const fight = (id, dist) =>
  cls(
    id,
    `const e = tp((e) => e.type === 'brute', ${dist}); const h0 = e.hp; p.focus = 100; let log = [];
  K('light'); DF.sim(0.9, (i) => { if (i % 12 === 0) K('light'); }); log.push('chain ' + (h0 - e.hp).toFixed(0)); let h = e.hp;
  DF.sim(1.2); p.hp = p.maxHp; p.posture = 0; p.state = 'free'; K('heavy'); DF.sim(1.3); log.push('heavy ' + (h - e.hp).toFixed(0)); h = e.hp;
  p.hp = p.maxHp; p.posture = 0; p.state = 'free'; K('tool'); DF.sim(1.0); log.push('tool ' + (h - e.hp).toFixed(0) + ' left ' + p.tool); h = e.hp;
  p.hp = p.maxHp; p.state = 'free'; K('special'); DF.sim(1.5); log.push('special ' + (h - e.hp).toFixed(0) + ' focus ' + (p.focus | 0) + ' buff ' + p.buff);
  K('dodge'); DF.keys[DF.BIND.left] = true; DF.sim(0.6); DF.keys[DF.BIND.left] = false;
  return { cls: p.cls.name, hp: p.maxHp, log, edead: e.dead, estate: e.state, nan: !(p.x === p.x), pstate: p.state };`,
  );
export default [
  { name: "assassin", eval: fight("assassin", 2.4) },
  { name: "fighter", eval: fight("fighter", 2.8) },
  { name: "tanker", eval: fight("tanker", 2.4) },
  { name: "mage", eval: fight("mage", 9) },
  { name: "ranger", eval: fight("ranger", 10) },
  { name: "healer", eval: fight("healer", 2.4) },
  { name: "enforcer", eval: fight("enforcer", 8) },
  { name: "sapper", eval: fight("sapper", 2.6) },
  {
    name: "sapper slam blasts in front",
    eval: cls("sapper", `
  const e = tp((e) => e.type === 'brute', 2.6); e.state = 'idle'; const h0 = e.hp, p0 = e.posture, hp0 = p.hp; K('heavy');
  // read just after the slam lands at 0.45 s, before the brute it woke can swing back
  DF.sim(0.55);
  const hit = e.hp < h0, post = e.posture - p0;
  return { pass: hit && p.hp === hp0 && post >= 50, hit, post, hurt: hp0 - p.hp }; `),
  },
  {
    name: "mine arms and blows on an enemy",
    eval: cls("sapper", `
  const e = tp((e) => e.type === 'husk', 6); e.state = 'idle'; const h0 = e.hp, hp0 = p.hp; K('tool'); DF.sim(0.3);
  // the husk is held on the mine, so only the arming decides when it goes off
  const m = G.mines[0], early = !!m, hold = () => { if (!e.dead) { e.x = m.x + 0.2; e.z = m.z; } };
  DF.sim(0.2, hold); const waited = G.mines.length === 1;
  DF.sim(0.8, hold); return { pass: early && waited && G.mines.length === 0 && e.hp < h0 && p.hp === hp0, early, waited, left: G.mines.length, hurt: hp0 - p.hp }; `),
  },
  {
    name: "two mines wire up and a crossing sets both off",
    eval: cls("sapper", `
  const e = tp((e) => e.type === 'brute', 12); e.state = 'idle'; const a = DF.plantMine(p.x, p.z), b = DF.plantMine(p.x + 4, p.z);
  const wired = a.links.includes(b) && b.links.includes(a); DF.sim(1); e.x = p.x + 2; e.z = p.z + 0.3; DF.sim(0.2);
  return { pass: wired && G.mines.length === 0, wired, left: G.mines.length }; `),
  },
  {
    name: "a mine sets off its neighbour and the cap holds",
    eval: cls("sapper", `
  const e = tp((e) => e.type === 'husk', 12); e.state = 'idle'; DF.plantMine(p.x + 5, p.z); DF.plantMine(p.x + 7, p.z + 2); DF.sim(1);
  DF.boomMine(G.mines[0]); DF.sim(0.4); const chained = G.mines.length === 0;
  // no enemies from here: the player alone, standing among armed mines
  G.enemies = []; G.projs = [];
  for (let i = 0; i < 12; i++) DF.plantMine(p.x + (i % 4), p.z + (i >> 2)); const capped = G.mines.length === DF.MINE.cap;
  const linked = G.mines.every((m) => m.links.every((o) => G.mines.includes(o)));
  const hp0 = p.hp; DF.sim(2); const safe = p.hp === hp0 && G.mines.length === DF.MINE.cap;
  return { pass: chained && capped && linked && safe, chained, capped, linked, n: G.mines.length, safe, lost: hp0 - p.hp }; `),
  },
  {
    name: "sapper execution kicks a charge that hurts the next one",
    eval: cls("sapper", `
  const e = tp((e) => e.type === 'husk', 2), o = G.enemies.find((x) => x !== e && x.type === 'brute');
  const dir = Math.atan2(e.x - p.x, e.z - p.z); o.x = e.x + Math.sin(dir) * 4; o.z = e.z + Math.cos(dir) * 4; o.state = 'idle';
  const h0 = o.hp, hp0 = p.hp, ex = e.x, ez = e.z; e.state = 'stagger'; e.t = 0; e.dur = 3; DF.startExecute(e); DF.sim(1);
  const flew = Math.hypot(e.x - ex, e.z - ez);
  return { pass: e.dead && flew > 2 && o.hp < h0 && p.hp === hp0, dead: e.dead, flew, hurt: h0 - o.hp, lost: hp0 - p.hp }; `),
  },
  {
    name: "sapper is hidden until unlocked",
    eval: `(() => { DF.UNLOCKED.clear();
  const c = { hidden: DF.CLASSES.sapper.hidden === true, out: !DF.pickable().includes('sapper') };
  DF.unlockClass('sapper'); c.in = DF.pickable().includes('sapper'); DF.UNLOCKED.clear(); DF.saveOpt();
  return { pass: Object.values(c).every(Boolean), c }; })()`,
  },
  { name: "riftwalker", eval: fight("riftwalker", 4.2) },
  {
    name: "riftwalker cuts reach about 5 m",
    eval: cls("riftwalker", `
  const e = tp((e) => e.type === 'brute', 4.6); e.state = 'idle'; const h0 = e.hp, p0 = [p.x, p.z]; K('light');
  DF.sim(0.5, () => { if (e.state !== 'hit') e.state = 'idle'; });
  const moved = Math.hypot(p.x - p0[0], p.z - p0[1]);
  return { pass: e.hp < h0 && moved < 1, hurt: h0 - e.hp, moved }; `),
  },
  {
    name: "riftwalker's third cut throws a shard",
    eval: cls("riftwalker", `
  const e = tp((e) => e.type === 'brute', 9); e.state = 'idle'; let shard = false; K('light');
  DF.sim(1.4, (i) => { if (i % 18 === 0) K('light'); e.state = 'idle'; if (G.projs.some((q) => q.kind === 'shard' && q.own !== 'e')) shard = true; });
  return { pass: shard, shard }; `),
  },
  {
    name: "riftwalker execution drops the body and the landing hurts the next one",
    eval: cls("riftwalker", `
  const e = tp((e) => e.type === 'husk', 2), o = G.enemies.find((x) => x !== e && x.type === 'brute');
  // only these two, so nothing else can reach the player
  G.enemies = [e, o]; G.projs = []; o.x = e.x + 1.5; o.z = e.z; o.state = 'idle'; const h0 = o.hp, hp0 = p.hp; e.state = 'stagger'; e.t = 0; e.dur = 3; DF.startExecute(e);
  let top = 0; DF.sim(1.6, () => { top = Math.max(top, e.y); if (o.state !== 'hit') o.state = 'idle'; });
  return { pass: e.dead && top > 1 && o.hp < h0 && p.hp === hp0 && e.y === 0, dead: e.dead, top, hurt: h0 - o.hp, lost: hp0 - p.hp, y: e.y }; `),
  },
  {
    name: "riftwalker execution on the boss and the dummy",
    eval: cls("riftwalker", `
  const wd = tp((e) => e.def.boss, 2.5); wd.state = 'stagger'; wd.t = 0; wd.dur = 3; const h0 = wd.hp, at = [wd.x, wd.z]; DF.startExecute(wd); DF.sim(0.5);
  const boss = h0 - wd.hp >= 119 && Math.hypot(wd.x - at[0], wd.z - at[1]) < 0.5 && !(wd.y > 0.05);
  DF.enterHub(); const d = G.enemies.find((e) => e.def.dummy), d0 = [d.x, d.z]; d.state = 'stagger'; d.t = 0; d.dur = 3; DF.startExecute(d); DF.sim(1);
  const dummy = !d.dead && Math.hypot(d.x - d0[0], d.z - d0[1]) < 0.01 && !(d.y > 0.05);
  return { pass: boss && dummy, boss, dummy, lost: h0 - wd.hp }; `),
  },
  {
    name: "riftwalker is hidden until unlocked",
    eval: `(() => { DF.UNLOCKED.clear();
  const c = { hidden: DF.CLASSES.riftwalker.hidden === true, out: !DF.pickable().includes('riftwalker') };
  DF.unlockClass('riftwalker'); c.in = DF.pickable().includes('riftwalker'); DF.UNLOCKED.clear(); DF.saveOpt();
  return { pass: Object.values(c).every(Boolean), c }; })()`,
  },
  {
    name: "enforcer shotgun and execution",
    eval: cls("enforcer", `
  const e = tp((e) => e.type === 'brute', 3); K('heavy'); let most = 0;
  DF.sim(0.6, () => { most = Math.max(most, G.projs.filter((q) => q.kind === 'pellet').length); });
  p.state = 'free'; p.tool = 0; e.state = 'stagger'; e.t = 0; e.dur = 3; DF.startExecute(e); DF.sim(0.2);
  const back = Math.hypot(p.x - e.x, p.z - e.z); const rnd = Math.random; Math.random = () => 0.99; // no kill refill
  DF.sim(1, () => !p.exDone); Math.random = rnd; const tool = p.tool;
  return { pass: most === 7 && back > e.r + 3.5 && tool === 1, most, back, tool }; `),
  },
  {
    name: "sticky bomb",
    eval: cls("enforcer", `
  const e = tp((e) => e.type === 'brute', 6); e.state = 'idle'; const h0 = e.hp; K('tool'); let stuck = null;
  DF.sim(1, () => { const b = G.bombs[0]; if (b && b.e) stuck = b.e; });
  e.x += 2; DF.sim(0.05); const b = G.bombs[0], follows = b && Math.hypot(b.x - e.x, b.z - e.z) < e.r + 0.6;
  DF.sim(2.5); const c = { stuck: stuck === e, follows, gone: G.bombs.length === 0, hurt: e.hp < h0 };
  return { pass: Object.values(c).every(Boolean), c }; `),
  },
  {
    name: "sticky bomb hurts its thrower at half",
    eval: cls("enforcer", `
  const e = tp((e) => e.type === 'brute', 6); e.state = 'idle'; p.iframe = 0;
  G.bombs.push({ x: p.x + 1, y: 1, z: p.z, e: null, ox: 0, oz: 0, t: 0.05 }); const hp0 = p.hp; DF.sim(0.2);
  return { pass: Math.abs(hp0 - p.hp - 22.5) < 0.6, lost: hp0 - p.hp }; `),
  },
  {
    name: "sticky bomb dodged and cleared",
    eval: cls("enforcer", `
  G.bombs.push({ x: p.x + 1, y: 1, z: p.z, e: null, ox: 0, oz: 0, t: 0.05 }); p.iframe = 1; const hp0 = p.hp; DF.sim(0.2);
  const dodged = p.hp === hp0;
  G.bombs.push({ x: p.x + 1, y: 1, z: p.z, e: null, ox: 0, oz: 0, t: 2 }); DF.enterHub();
  return { pass: dodged && G.bombs.length === 0, dodged, left: G.bombs.length }; `),
  },
  {
    name: "sticky bomb on a dying enemy",
    eval: cls("enforcer", `
  const e = tp((e) => e.type === 'husk', 5); G.bombs.push({ x: e.x, y: 1, z: e.z, e, ox: 0, oz: 0, t: 1 });
  DF.hitEnemy(e, 999, 0, {}); const at = [e.x, e.z]; DF.sim(0.3); const b = G.bombs[0];
  const dropped = b && b.e === null && Math.hypot(b.x - at[0], b.z - at[1]) < 1; DF.sim(1);
  return { pass: dropped && G.bombs.length === 0, dropped }; `),
  },
  {
    name: "grapple pulls light enemies, pulls you to heavy ones",
    eval: cls("enforcer", `
  const out = {};
  for (const type of ['husk', 'brute']) {
    const e = tp((e) => e.type === type, 9); e.state = 'idle'; p.state = 'free'; p.focus = 100; p.lock = e;
    const e0 = [e.x, e.z], p0 = [p.x, p.z]; K('special'); DF.sim(0.8);
    out[type] = { gap: +Math.hypot(p.x - e.x, p.z - e.z).toFixed(2), eMoved: Math.hypot(e.x - e0[0], e.z - e0[1]) > 3,
      pMoved: Math.hypot(p.x - p0[0], p.z - p0[1]) > 3, focus: p.focus | 0 };
  }
  const c = { husk: out.husk.eMoved && !out.husk.pMoved && out.husk.gap < 2.5,
    brute: out.brute.pMoved && !out.brute.eMoved && out.brute.gap < 3, cost: out.husk.focus <= 66 };
  return { pass: Object.values(c).every(Boolean), c, out }; `),
  },
  {
    name: "grapple keeps a stagger",
    eval: cls("enforcer", `
  // a staggered enemy grappled to, or yanked in, stays open to an execution
  const out = {};
  for (const type of ['husk', 'brute']) {
    const e = tp((e) => e.type === type, 9); e.state = 'stagger'; e.t = 0; e.dur = 3; p.state = 'free'; p.focus = 100; p.lock = e;
    K('special'); DF.sim(0.8); out[type] = e.state;
  }
  return { pass: out.husk === 'stagger' && out.brute === 'stagger', out }; `),
  },
  {
    name: "grapple leaves time to follow up",
    eval: cls("enforcer", `
  // after the pull, the enemy is still reeling for a while
  const out = {};
  for (const type of ['husk', 'brute']) {
    const e = tp((e) => e.type === type, 9); e.state = 'idle'; p.state = 'free'; p.focus = 100; p.lock = e;
    K('special'); let t = 0, began = false, done = -1, freed = -1;
    DF.sim(2, () => { t += 1 / 60; if (e.yank || p.state === 'grapple') began = true;
      if (began && done < 0 && !e.yank && p.state === 'free') done = t; if (done >= 0 && freed < 0 && e.state !== 'hit') freed = t; return freed < 0; });
    out[type] = +(freed - done).toFixed(2);
  }
  return { pass: out.husk >= 0.4 && out.brute >= 0.4, out }; `),
  },
  {
    name: "grapple has its own pose",
    eval: cls("enforcer", `
  // reeled in: the hook arm out ahead, leaning in, legs trailing
  const e = tp((e) => e.type === 'brute', 9); e.state = 'idle'; p.state = 'free'; p.focus = 100; p.lock = e;
  K('special'); DF.sim(0.1); const f = p.fig, inG = p.state === 'grapple'; DF.posePlayer(p);
  const c = { inG, arm: f.armR.r[0] < -1.3, lean: f.chest.r[0] > 0.25, legs: f.legL.r[0] > 0.3 || f.legR.r[0] > 0.3 };
  return { pass: Object.values(c).every(Boolean), c }; `),
  },
  {
    name: "grapple with no target spends nothing",
    eval: cls("enforcer", `
  for (const e of G.enemies) e.dead = true; p.focus = 100; p.lock = null; K('special'); DF.sim(0.3);
  return { pass: p.focus >= 99 && p.state === 'free', focus: p.focus, state: p.state }; `),
  },
  {
    name: "fortress parry",
    eval: cls(
      "tanker",
      `const e = tp((e) => e.type === 'brute', 3); e.aware = true; e.state = 'chase'; e.plan = e.def.atks.crush; e.cd = 0; p.focus = 100; K('special'); DF.keys[DF.BIND.guard] = true; K('guard'); DF.sim(4, () => e.state !== 'recoil' && e.state !== 'stagger'); DF.keys[DF.BIND.guard] = false; return { hp: p.hp, estate: e.state, po: e.posture | 0, buff: p.buff };`,
    ),
  },
  {
    name: "fighter armor",
    eval: cls(
      "fighter",
      `const e = tp((e) => e.type === 'husk' && e.node >= 0, 2.2); e.aware = true; e.state = 'chase'; e.cd = 0; let interrupted = 0, swings = 0; DF.sim(6, (i) => { if (p.state === 'free') { K('light'); swings++; } if (p.state === 'hit') interrupted++; if (p.hp < 40) p.hp = p.maxHp; }); return { interrupted, swings, kills: G.kills };`,
    ),
  },
  {
    name: "nothing drains: chain, heavy, dodge, sprint",
    eval: cls("fighter", `
  for (const e of G.enemies) e.dead = true; const B = DF.BIND; let dodged = false, sprinted = false;
  K('light'); DF.sim(0.9, (i) => { if (i % 12 === 0) K('light'); }); K('heavy'); DF.sim(1.3);
  DF.keys[B.fwd] = true; DF.keys[B.sprint] = true; DF.sim(3, () => { if (p.sprint) sprinted = true; });
  const stillSprinting = p.sprint; DF.keys[B.sprint] = false; DF.keys[B.fwd] = false; DF.sim(0.3);
  K('dodge'); DF.sim(0.2, () => { if (p.state === 'dodge') dodged = true; });
  return { pass: p.stam === undefined && p.posture === 0 && sprinted && stillSprinting && dodged, stam: p.stam, posture: p.posture, sprinted, stillSprinting, dodged }; `),
  },
  {
    name: "a block fills posture, a parry empties it",
    eval: `(() => { const out = {}; let pass = true; for (const id of ['fighter', 'tanker', 'healer']) {
  DF.setClass(id); DF.newRun(99); const { G, cam } = DF; G.state = 'play'; G.manual = true; const p = G.player;
  const e = G.enemies.find((e) => e.type === 'brute'); p.x = e.x + Math.sin(e.yaw) * 2; p.z = e.z + Math.cos(e.yaw) * 2; p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
  p.state = 'guard'; p.guardT = 5; p.iframe = 0; const r1 = DF.hurtPlayer(20, e, {}); const filled = p.posture, want = 20 * p.cls.blockMul;
  p.guardT = 0; p.parryWin = p.cls.parry; const r2 = DF.hurtPlayer(20, e, {}); const after = p.posture;
  const ok = r1 === 'block' && Math.abs(filled - want) < 1e-6 && r2 === 'parry' && Math.abs(after - Math.max(0, filled - 20)) < 1e-6;
  out[id] = { r1, filled, want, r2, after }; pass = pass && ok; } return { pass, out }; })()`,
  },
  {
    name: "posture drains after the delay",
    eval: cls("fighter", `
  for (const e of G.enemies) e.dead = true; p.state = 'free'; p.posture = 60; p.postDelay = 0.9; DF.sim(0.85); const held = p.posture;
  DF.sim(0.5); const out = 60 - p.posture;
  p.posture = 60; p.postDelay = 0.9; DF.keys[DF.BIND.guard] = true; DF.sim(0.85); const heldG = p.posture, inGuard = p.state === 'guard'; DF.sim(0.5); const inG = 60 - p.posture; DF.keys[DF.BIND.guard] = false;
  return { pass: held === 60 && Math.abs(out - 38 * 0.45) < 2 && heldG === 60 && inGuard && Math.abs(inG - 12 * 0.45) < 2, held, out, heldG, inG }; `),
  },
  {
    name: "a full bar breaks the guard",
    eval: cls("fighter", `
  const e = tp((e) => e.type === 'brute', 2); e.state = 'idle'; for (const o of G.enemies) if (o !== e) o.dead = true; e.cd = 99;
  DF.keys[DF.BIND.guard] = true; DF.sim(0.1); p.guardT = 5; p.iframe = 0; p.posture = p.maxPosture - 1; DF.hurtPlayer(20, e, {});
  const broke = p.state === 'gbreak'; let again = false; DF.sim(1.1, () => { e.cd = 99; e.state = 'idle'; }); const up = p.state === 'guard', left = p.posture;
  DF.sim(0.3, () => { e.cd = 99; e.state = 'idle'; if (p.state === 'gbreak') again = true; }); DF.keys[DF.BIND.guard] = false;
  return { pass: broke && up && Math.abs(left - p.maxPosture * 0.5) < 2 && !again, broke, up, left, half: p.maxPosture * 0.5, again }; `),
  },
  {
    name: "hit out of a guard break still leaves half",
    eval: cls("fighter", `
  const e = tp((e) => e.type === 'brute', 2); e.state = 'idle'; for (const o of G.enemies) if (o !== e) o.dead = true; e.cd = 99;
  DF.keys[DF.BIND.guard] = true; DF.sim(0.1); p.guardT = 5; p.iframe = 0; p.posture = p.maxPosture - 1; DF.hurtPlayer(20, e, {});
  const broke = p.state === 'gbreak'; DF.sim(0.2, () => { e.cd = 99; e.state = 'idle'; }); const r = DF.hurtPlayer(10, e, {}), hitSt = p.state;
  DF.sim(0.6, () => { e.cd = 99; e.state = 'idle'; }); const st = p.state, left = p.posture; DF.keys[DF.BIND.guard] = false;
  return { pass: broke && hitSt === 'hit' && Math.abs(left - p.maxPosture * 0.5) < 1e-6, broke, r, hitSt, st, left, half: p.maxPosture * 0.5 }; `),
  },
  {
    name: "a guard tap in the tail parries after it",
    eval: cls("fighter", `
  const e = tp((e) => e.type === 'brute', 4); for (const o of G.enemies) if (o !== e) o.dead = true; e.state = 'idle'; e.cd = 99;
  K('dodge'); DF.sim(1, () => p.state !== 'dtail'); const inTail = p.state === 'dtail'; K('guard'); DF.sim(1 / 60);
  DF.sim(0.3, () => p.state !== 'guard'); const st = p.state; p.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.iframe = 0; const r = DF.hurtPlayer(10, e, {});
  return { pass: inTail && st === 'guard' && r === 'parry', inTail, st, r }; `),
  },
  {
    name: "a light in the tail finishes a staggered enemy",
    eval: cls("fighter", `
  const e = tp((e) => e.type === 'brute', 2.2); for (const o of G.enemies) if (o !== e) o.dead = true; e.state = 'idle'; e.cd = 99;
  K('dodge'); DF.sim(1, () => p.state !== 'dtail'); const inTail = p.state === 'dtail'; DF.stagger(e); e.x = p.x + Math.sin(p.yaw) * 1.5; e.z = p.z + Math.cos(p.yaw) * 1.5;
  K('light'); DF.sim(1 / 60);
  return { pass: inTail && p.state === 'execute', inTail, st: p.state, est: e.state }; `),
  },
  {
    name: "fortress never fills posture",
    eval: cls("tanker", `
  const e = tp((e) => e.type === 'brute', 2); p.buff = 'fortress'; p.buffT = 6; p.state = 'guard'; p.guardT = 5; p.iframe = 0;
  const r = [DF.hurtPlayer(30, e, {}), DF.hurtPlayer(30, e, {}), DF.hurtPlayer(30, e, {})];
  return { pass: p.posture === 0, posture: p.posture, r }; `),
  },
  {
    name: "a dodge is safe for 0.15 s only",
    eval: `(() => { const out = {}; let pass = true; const warp = Object.keys(DF.CLASSES).find((id) => DF.CLASSES[id].dodge.warp);
  for (const id of ['fighter', warp]) { DF.setClass(id); DF.newRun(99); const { G } = DF; G.state = 'play'; G.manual = true; const p = G.player;
    const e = G.enemies.find((e) => e.type === 'brute'); for (const o of G.enemies) if (o !== e) o.dead = true; e.state = 'idle'; e.cd = 99;
    p.x = e.x + Math.sin(e.yaw) * 4; p.z = e.z + Math.cos(e.yaw) * 4;
    DF.taps[DF.BIND.dodge] = true; DF.sim(0.1); const early = DF.hurtPlayer(10, e, {});
    DF.sim(1); p.hp = p.maxHp; p.state = 'free'; p.iframe = 0;
    DF.taps[DF.BIND.dodge] = true; DF.sim(0.2); const st = p.state, h0 = p.hp, late = DF.hurtPlayer(10, e, {});
    const ok = early === 'none' && late !== 'none' && p.hp < h0; out[id] = { early, late, st, lost: h0 - p.hp }; pass = pass && ok; }
  return { pass, out }; })()`,
  },
  {
    name: "a dodge ends in the tail",
    eval: `(() => { const out = {}; let pass = true;
  for (const id of Object.keys(DF.CLASSES)) { DF.setClass(id); DF.newRun(99); const { G } = DF; G.state = 'play'; G.manual = true; const p = G.player;
    for (const o of G.enemies) o.dead = true; const seq = []; let tailT = 0, last = p.state, dodges = 0, pressed = false, gap = 0;
    DF.taps[DF.BIND.dodge] = true;
    DF.sim(1.6, () => { if (p.state !== last) { seq.push(p.state); if (p.state === 'dodge') dodges++; last = p.state; } if (p.state === 'free' && dodges === 1) gap++; if (p.state === 'dtail') { tailT += 1 / 60; if (!pressed && dodges === 1) { pressed = true; DF.taps[DF.BIND.dodge] = true; } } });
    const want = p.cls.dodge.tail, ok = seq.join(',') === 'dodge,dtail,free,dodge,dtail,free' && gap === 1 && dodges === 2 && Math.abs(tailT - 2 * want) <= 2.5 / 60;
    out[id] = { seq: seq.join(','), tailT: +tailT.toFixed(3), dodges, gap }; pass = pass && ok; }
  return { pass, out }; })()`,
  },
  {
    name: "a light or heavy in the tail",
    eval: cls("fighter", `
  for (const e of G.enemies) e.dead = true; const into = (a) => { p.state = 'free'; p.buf = null; DF.sim(0.5); K('dodge'); DF.sim(1, () => p.state !== 'dtail'); const inTail = p.state === 'dtail'; K(a); DF.sim(1 / 60); return { inTail, st: p.state, move: p.move }; };
  const l = into('light'), h = into('heavy');
  return { pass: l.inTail && l.st === 'attack' && l.move === p.cls.dash && h.inTail && h.st === 'attack' && h.move === p.cls.heavy, l, h }; `),
  },
  {
    name: "a perfect dodge skips the tail and opens a counter",
    eval: cls("fighter", `
  const e = tp((e) => e.type === 'brute', 4); for (const o of G.enemies) if (o !== e) o.dead = true; e.state = 'idle'; e.cd = 99;
  K('dodge'); DF.sim(0.05); const r = DF.hurtPlayer(10, e, {}), pd = p.pdUsed, open = p.pdT; let tail = false;
  DF.sim(0.6, () => { if (p.state === 'dtail') tail = true; });
  return { pass: r === 'none' && pd === true && open > 0.7 && !tail && p.state === 'free', r, pd, open, tail, st: p.state }; `),
  },
  {
    name: "the counter doubles posture once",
    eval: cls("fighter", `
  const e = tp((e) => e.type === 'brute', 2); for (const o of G.enemies) if (o !== e) o.dead = true;
  const gain = (pd) => { e.posture = 0; e.state = 'idle'; e.hp = e.def.hp; p.pdT = pd; DF.hitEnemy(e, 5, 9, { src: 'melee' }); return e.posture; };
  const plain = gain(0), counter = gain(0.8), left = p.pdT, after = gain(left);
  return { pass: plain > 0 && Math.abs(counter - 2 * plain) < 1e-6 && left === 0 && Math.abs(after - plain) < 1e-6, plain, counter, left, after }; `),
  },
  {
    name: "the counter window runs out",
    eval: cls("fighter", `
  for (const e of G.enemies) e.dead = true; p.pdT = 0.8; DF.sim(0.9);
  return { pass: p.pdT === 0, left: p.pdT }; `),
  },
  {
    name: "a dodge the player did not press earns nothing",
    eval: cls("ranger", `
  const e = tp((e) => e.type === 'brute', 6); for (const o of G.enemies) if (o !== e) o.dead = true; e.state = 'idle'; e.cd = 99;
  K('tool'); DF.sim(0.05); const st = p.state, r = DF.hurtPlayer(10, e, {});
  return { pass: st === 'dodge' && r === 'none' && !p.pdUsed && !(p.pdT > 0), st, r, pd: p.pdUsed, pdT: p.pdT }; `),
  },
  {
    name: "vstep is safe for 0.15 s",
    eval: `(() => ({ pass: DF.MOVES.vstep.ifr === 0.15, ifr: DF.MOVES.vstep.ifr }))()`,
  },
  {
    name: "leap shot has no tail",
    eval: cls("ranger", `
  for (const e of G.enemies) e.dead = true; let leapt = false, tail = false; K('tool');
  DF.sim(1.5, () => { if (p.state === 'dodge') leapt = true; if (p.state === 'dtail') tail = true; });
  return { pass: leapt && !tail, leapt, tail }; `),
  },
  ...[
    [0, "t6-post0", (b, f) => b.classList.contains("idle") && !b.classList.contains("warn")],
    [0.5, "t6-post50", (b, f) => !b.classList.contains("idle") && !b.classList.contains("warn") && f.style.width === "50%"],
    [0.8, "t6-post80", (b, f) => !b.classList.contains("idle") && b.classList.contains("warn")],
  ].map(([k, shot, ok]) => ({
    name: "posture bar at " + k * 100 + "%",
    wait: 400,
    shot,
    eval: cls("fighter", `
  for (const e of G.enemies) e.dead = true; p.posture = p.maxPosture * ${k}; DF.HUD.update(0.016);
  const b = document.getElementById('stBar'), f = document.getElementById('stF'), ok = (${ok})(b, f);
  return { pass: ok, cls: b.className, width: f.style.width }; `),
  })),
  {
    name: "the class card says Guard",
    eval: `(() => { DF.setClass('tanker'); DF.renderPicker(); const s = document.querySelector('.picker .kit .stat'); const t = s ? s.textContent : '';
  return { pass: /Guard 120/.test(t) && !/Stamina/.test(t), t }; })()`,
  },
  {
    name: "rebind",
    eval: `(() => { const b0 = Object.assign({}, DF.BIND); DF.setBind('dodge', 'KeyF'); const r = { dodge: DF.BIND.dodge, heavy: DF.BIND.heavy }; DF.setBind('dodge', b0.dodge); return { r, restored: DF.BIND.dodge === b0.dodge && DF.BIND.heavy === b0.heavy, saved: !!localStorage.getItem('dungeon-raze.v2') }; })()`,
  },
  {
    name: "bot soak all classes",
    eval: `(() => { const out = {}; for (const id of Object.keys(DF.CLASSES)) { DF.setClass(id); DF.newRun(4242); const { G } = DF; G.state = 'play'; G.manual = true; const p = G.player, w = G.world, B = DF.BIND; const path = w.path.map((i) => w.nodes[i]); let pi = 1, nan = 0, deaths = 0;
      DF.sim(150, (i) => { const n = path[pi]; DF.cam.yaw = Math.atan2(n.x - p.x, n.z - p.z) + Math.sin(i * 0.01) * 0.8; DF.keys[B.fwd] = true; if (Math.hypot(n.x - p.x, n.z - p.z) < 4 && pi < path.length - 1) pi++; if (i % 19 === 0) DF.taps[B.light] = true; if (i % 97 === 0) DF.taps[B.dodge] = true; if (i % 131 === 0) DF.taps[B.heavy] = true; if (i % 211 === 0) DF.taps[B.special] = true; if (i % 173 === 0) DF.taps[B.lock] = true; if (i % 151 === 0) DF.taps[B.tool] = true; DF.keys[B.guard] = i % 500 > 440; if (i % 257 === 0) DF.taps[B.heal] = true; if (p.x !== p.x) nan++; for (const e of G.enemies) if (e.x !== e.x) nan++; if (p.state === 'dead' && p.t > 2) { deaths++; DF.respawn(); pi = 1; } });
      DF.keys[B.fwd] = false; DF.keys[B.guard] = false; out[id] = { nan, deaths, kills: G.kills, pi }; } return out; })()`,
  },
];
