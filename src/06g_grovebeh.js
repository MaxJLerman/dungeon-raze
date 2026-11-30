// ---- Glowcap Grove's enemies: their tables and hooks ----
// The Grove's types are added to EDEF here, at load time, so rankDefs (which
// reads EDEF when a run starts) scales them as it scales every other type.
// Their bodies are in 05c_grovebodies.js and their effects in 07d_grovefx.js
// (docs/notes/d-enemies.md, the Grove's enemies).

// ---- the spore puffer ----
// Slow and bulbous. It swells through a wind-up (EPOSE) and sprays a cone of
// spores ahead of it: a hit blots the screen as well as hurting. It dies into
// a spore cloud that blots and hurts nobody.
EDEF.puffer = {
  name: "Spore Puffer",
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
    G.clouds.push({ kind: "spore", x: e.x, z: e.z, r: SPORE.r, t: 0, tick: 0 });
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
// t: how long a root holds, in seconds, at most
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
