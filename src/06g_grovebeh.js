// ---- Glowcap Grove's enemies: their tables and hooks ----
// The Grove's types are added to EDEF here, at load time, so rankDefs (which
// reads EDEF when a run starts) scales them as it scales every other type.
// Their bodies are in 05c_grovebodies.js and their effects in 07d_grovefx.js
// (docs/notes/d-enemies.md, the Grove's enemies).

// ---- the spore puffer ----
// Slow and bulbous. It swells through a wind-up (its pose) and sprays a cone of
// spores ahead of it: a hit blots the screen as well as hurting. It dies into
// a spore cloud that blots and hurts nobody.
EDEF.puffer = {
  name: "Spore Puffer",
  sc: 1,
  eye: [0.85, 0.95, 0.3],
  threat: 1,
  hp: 40,
  posture: 30,
  speed: 1.6,
  turn: 3,
  r: 0.6,
  sight: 14,
  cd: 2.4,
  poise: 0,
  top: 1.6,
  atks: {
    spray: { style: "cast", kind: "spray", wind: 0.9, act: 0.35, rec: 0.8, dmg: 6, reach: 4, arc: 0.6, trig: 4 },
  },
};
// A spore cloud ("spore" in G.clouds): r its radius, life how long it lasts,
// tick how often it blots a player inside it (cloudsUpdate). It hurts nobody.
const SPORE = { r: 1.2, life: 3, tick: 0.5 };
EBEH.puffer = {
  // the spray reaches a player within reach and arc of its facing with a
  // clear line (a stalk gives cover), once an attack, any step of the act; a
  // block, a parry or a dodge takes it whole
  act(e, dt, c) {
    const a = e.atk;
    if (a.kind !== "spray" || e.hitDone) return;
    if (c.dist > a.reach || Math.abs(angDiff(e.yaw, c.toP)) > a.arc) return;
    if (!c.w.los(e.x, e.z, c.p.x, c.p.z)) return;
    e.hitDone = true;
    if (hurtPlayer(a.dmg, e, a) === "hit") blotPlayer(2);
  },
  death(e) {
    G.clouds.push({ kind: "spore", x: e.x, z: e.z, lv: e.lv || 0, r: SPORE.r, t: 0, tick: 0 });
  },
};

// ---- the root crawler ----
// Under the floor (hidden) it comes for a player it can see, through eStep.
// Within its snare's reach it holds still for the snare's wind-up, the tell
// (crawlerTell, the ripple 07d draws), then surfaces: a player still within
// reach and not invulnerable is hit and rooted (rootPlayer). It stays up
// while the root holds, else for the snare's rec, hittable, then sinks and
// waits its cd before the next snare. Any hit that lands on it cuts its root.
//   e.cw     "under" (hidden, coming), "tell" (hidden, still), "up" (shown),
//            "snare" (shown, holding the player's root)
//   e.upT    the time left up when it holds no root
//   e.rearmT the time left before it may tell again
//   e.ux, uz where it surfaced: it stays there while up; e.upAt when (G.t),
//            for the drawing
EDEF.crawler = {
  name: "Root Crawler",
  sc: 1,
  eye: [0.95, 0.9, 0.55],
  threat: 1,
  hp: 34,
  posture: 30,
  speed: 3.0,
  turn: 8,
  r: 0.45,
  sight: 12,
  cd: 4,
  poise: 0,
  top: 1.0,
  ambush: true,
  atks: {
    // no trig: only its own step starts it. wind is the tell, rec the time up
    snare: { kind: "snare", style: "thrust", wind: 0.7, act: 0.1, rec: 1, dmg: 4, reach: 1.2, unb: true },
  },
};
// max: how long a root holds, in seconds, at most
const ROOT = { max: 2 };
// the states whose shared timers run while it is up: a flinch, a recoil, a stagger
const CRAWL_BUSY = { hit: 1, recoil: 1, stagger: 1 };
// True while the crawler is still under the player, about to surface.
function crawlerTell(e) {
  return !e.dead && e.hidden && e.cw === "tell";
}
function crawlerSink(e) {
  e.hidden = true;
  e.cw = "under";
  e.aware = false;
  e.state = "idle";
  e.t = 0;
  e.atk = null;
  e.token = false;
  e.posture = 0;
  e.rearmT = e.def.cd;
}
function crawlerRise(e, c) {
  const p = c.p,
    a = e.def.atks.snare;
  e.hidden = false;
  e.aware = true;
  e.ux = e.x;
  e.uz = e.z;
  e.state = "rec";
  e.t = 0;
  e.atk = a;
  e.cw = "up";
  e.upT = a.rec;
  e.upAt = G.t;
  SFX.thud(false);
  if (!c.alive || c.dist > a.reach || p.iframe > 0) return;
  hurtPlayer(a.dmg, e, a);
  if (rootPlayer(e, ROOT.max)) e.cw = "snare";
}
EBEH.crawler = {
  hit(e) {
    if (G.player.rootBy === e) releaseRoot();
    return null;
  },
  step(e, dt, c) {
    const p = c.p,
      a = e.def.atks.snare;
    e.rearmT = Math.max(0, (e.rearmT || 0) - dt);
    if (!e.cw) e.cw = "under";
    if (e.hidden) {
      e.kx = e.kz = 0;
      if (e.cw === "tell") {
        e.t += dt;
        if (e.t >= a.wind) crawlerRise(e, c);
        return true;
      }
      const sees = c.alive && !unseen(e) && c.dist <= e.def.sight && c.w.los(e.x, e.z, p.x, p.z);
      if (!sees) return true;
      if (c.dist <= a.reach) {
        if (e.rearmT === 0) {
          e.cw = "tell";
          e.t = 0;
          e.atk = a;
          SFX.tele(true);
        }
        return true;
      }
      e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
      eStep(e, c.dx / c.dist, c.dz / c.dist, e.def.speed, dt);
      // under the floor it is in no one's way, but it keeps out of the rock
      c.w.resolve(e, e.r);
      return true;
    }
    // up: held where it surfaced
    e.x = e.ux;
    e.z = e.uz;
    e.kx = e.kz = 0;
    if (e.cw === "snare" && !(p.root > 0 && p.rootBy === e)) {
      // the root is over, however it ended: it lets go
      e.cw = "up";
      e.upT = 0;
    }
    e.upT -= dt;
    if (CRAWL_BUSY[e.state]) return false;
    if (e.cw === "up" && e.upT <= 0) {
      crawlerSink(e);
      return true;
    }
    e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
    return true;
  },
};

// ---- the wailcap ----
// A mushroom that never moves or attacks: it takes no token and never calls
// eStep, and it is aloof (the shared sight never wakes it and it wakes no
// neighbour). Its step watches all round: once it sees the player it winds
// up for WAIL.wind, glowing, then screams (wail), waking every regular enemy
// of its own glade. It screams again WAIL.every s after the last scream while
// it still sees the player. Killing it in the wind-up stops the scream.
//   e.wailT  the time into the wind-up, or -1 when it is not winding up
//   e.wailCD the time left before it may wind up again
//   e.wailAt when (G.t) it last screamed, for the drawing
EDEF.wailcap = {
  name: "Wailcap",
  sc: 1,
  eye: [1, 0.45, 0.85],
  threat: 0,
  hp: 20,
  posture: 10,
  speed: 0,
  turn: 0,
  r: 0.5,
  sight: 10,
  cd: 1,
  poise: 2,
  top: 1.4,
  aloof: true,
  atks: {},
};
// wind: the wind-up before a scream, every: from one scream to the next while
// it still sees the player, forget: how long out of its sight before it is
// unaware again (as a search's look, PURSUIT.look), in seconds
const WAIL = { wind: 1.0, every: 4, forget: 2.5 };
// True while a wailcap winds up to scream.
function wailWinding(e) {
  return !e.dead && e.type === "wailcap" && e.wailT >= 0;
}
// The scream: every regular enemy of e's glade that is not hunting yet is
// woken toward where e sees the player.
function wail(e, c) {
  const p = c.p;
  e.lsx = p.x;
  e.lsz = p.z;
  e.lvx = p.vx;
  e.lvz = p.vz;
  e.wailAt = G.t;
  SFX.wail();
  for (const o of G.enemies)
    if (o !== e && o.node === e.node && !o.dead && !o.def.ambush && !o.def.dummy && !o.def.boss && !o.aware)
      alertE(o, true, e);
}
EBEH.wailcap = {
  step(e, dt, c) {
    // rooted where it first stood: whatever shoved it, it stands there
    if (e.wailT === undefined) {
      e.hx = e.x;
      e.hz = e.z;
    }
    e.x = e.hx;
    e.z = e.hz;
    e.kx = e.kz = 0;
    if (e.wailT === undefined) {
      e.wailT = -1;
      e.wailCD = 0;
    }
    // a stagger loses the wind-up; its timer is the shared one
    if (e.state === "stagger") {
      e.wailT = -1;
      return false;
    }
    const sees = c.alive && !unseen(e) && c.dist <= e.def.sight && c.w.los(e.x, e.z, c.p.x, c.p.z);
    // out of its sight for WAIL.forget, it is unaware again: it is in no
    // fight (scoreFighting) once nothing it sees is there. Never in a wind-up
    e.wailLost = sees || e.wailT >= 0 ? 0 : (e.wailLost || 0) + dt;
    if (e.aware && e.wailLost >= WAIL.forget) {
      e.aware = false;
      e.state = "idle";
      e.t = 0;
    }
    if (e.wailT >= 0) {
      e.wailT += dt;
      if (e.wailT >= WAIL.wind) {
        wail(e, c);
        e.wailT = -1;
        e.wailCD = WAIL.every - WAIL.wind;
      }
      return true;
    }
    e.wailCD = Math.max(0, e.wailCD - dt);
    if (sees && e.wailCD === 0) {
      // it has seen the player, so a hit on it is no ambush (aloof: this
      // wakes nothing else)
      alertE(e, true);
      e.wailT = 0;
      SFX.tele(false);
    }
    return true;
  },
};

// ---- the lurkcap ----
// It stands hidden among the glowing caps, drawn as one of them (disguise,
// 07_render.js). A player within LURK.reveal with a clear line wakes it: it
// shows itself and lashes at once, its lash striking `chain` times one after
// the other (the shared rec would read chain as the name of the next attack,
// so its step runs the lash's rec itself). Then it fights where it stands,
// creeping at its speed, lashing whenever the player is in reach.
//   e.lashN how many strikes of the lash have begun
EDEF.lurkcap = {
  name: "Lurkcap",
  sc: 1,
  eye: [0.85, 1, 0.9],
  threat: 1,
  hp: 45,
  posture: 40,
  speed: 0.6,
  turn: 4,
  r: 0.55,
  sight: 10,
  cd: 1.4,
  poise: 1,
  top: 1.2,
  ambush: true,
  disguise: true,
  atks: {
    lash: { style: "sweep", wind: 0.35, act: 0.12, rec: 0.6, dmg: 10, reach: 2.2, arc: 1.2, chain: 2 },
  },
};
// reveal: how near the player comes before it shows itself, in metres
const LURK = { reveal: 2.5 };
function lurkLash(e) {
  e.atk = e.def.atks.lash;
  e.plan = null;
  e.state = "wind";
  e.t = 0;
  e.lashN = 1;
  SFX.tele(false);
}
EBEH.lurkcap = {
  step(e, dt, c) {
    const a = e.def.atks.lash,
      near = c.alive && !unseen(e) && c.dist <= LURK.reveal && c.w.los(e.x, e.z, c.p.x, c.p.z);
    if (e.hidden) {
      e.kx = e.kz = 0;
      if (!near) return true;
      // it shows itself and strikes at once, with no token: an ambush
      e.hidden = false;
      alertE(e, true);
      e.yaw = c.toP;
      lurkLash(e);
      SFX.thud(false);
      return true;
    }
    if (e.atk === a && e.state === "rec") {
      if (e.lashN < a.chain) {
        // the next strike follows the last at once
        e.lashN++;
        e.state = "act";
        e.t = 0;
        e.hitDone = false;
        SFX.whoosh(true);
        return true;
      }
      e.t += dt;
      if (e.t >= a.rec) {
        e.token = false;
        e.cd = e.def.cd * (0.6 + Math.random() * 0.7);
        e.state = "chase";
        e.atk = null;
      }
      return true;
    }
    // shown and left alone, it takes notice again only up close
    if (!e.aware && near) alertE(e, true);
    return false;
  },
  // its own steering: it creeps toward the player and lashes in reach
  chase(e, dt, c) {
    const a = e.def.atks.lash;
    e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
    if (c.dist <= a.reach + e.r * 0.3) {
      if (e.cd <= 0 && Math.abs(angDiff(e.yaw, c.toP)) < 0.7 && takeToken(e)) lurkLash(e);
    } else eStep(e, c.dx / c.dist, c.dz / c.dist, e.def.speed, dt);
    return true;
  },
};

// ---- the overgrown husk, brute and spitter ----
// The cave's three types with fungus on them: they fight exactly as the
// cave's, but the first killing blow leaves one on 1 health (clingFloor), once.
// While it clings (clingT) it sags and glows (05c, 07d).
//   e.clung  true once it has clung on
//   e.clingT the time left of its sagging and glowing
function overgrow(type, name) {
  const d = EDEF[type],
    atks = {};
  for (const [k, a] of Object.entries(d.atks)) atks[k] = { ...a };
  return { ...d, name, cling: true, atks };
}
EDEF.ohusk = overgrow("husk", "Overgrown Husk");
EDEF.obrute = overgrow("brute", "Overgrown Brute");
EDEF.ospit = overgrow("spit", "Overgrown Spitter");
// the least health a hit may leave (the hpFloor hook): 1 for the first blow
// that would kill it, else nothing. It runs after every hit, so it tests the
// health itself. The dummy never clings
function clingFloor(e) {
  if (e.hp <= 0 && !e.clung && !e.def.dummy) {
    e.clung = true;
    e.clingT = 1.5;
    return 1;
  }
  return -Infinity;
}
const CLING_BEH = {
  hpFloor: clingFloor,
  step(e, dt) {
    if (e.clingT > 0) e.clingT = Math.max(0, e.clingT - dt);
    return false;
  },
};
EBEH.ohusk = CLING_BEH;
EBEH.obrute = CLING_BEH;
EBEH.ospit = CLING_BEH;
