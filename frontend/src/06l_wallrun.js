// ---- the wall run ----
// docs/notes/height.md, "The wall run". An entry of AIRMOVES (06k_airmove.js). In
// the co-op host copy (no DOM, nothing of 05 or 07 on).
//
// p.wall is { b, nx, nz, tx, tz, o, h0, t, s }: the block; the outward normal of
// the face run along; the run's way along it (unit); the place along the face from
// the block's lower corner on that axis; the feet's height at the start less the
// block's top, so that a moving block carries the run; seconds run; and the flat
// speed along the face. p.wallChain is { y, faces: [{ b, nx, nz }] }: the start
// height of the last run of a chain of them, and every face run in it, until the
// player lands, catches a ledge or a rope, or is thrown by a pad.

// Every number a first guess. Seconds, metres, m/s and m/s².
const WALLRUN = {
  t: 1, // how long a run lasts
  vy: 2, // the speed up as it starts
  g: 6, // the pull of its curve: a small rise, then a sink
  fallV: 9, // the fastest fall a wall still catches: a kick's full jump, back under its start
  aimLo: Math.cos((70 * PI) / 180), // the stick into the wall: at most 70 degrees off straight in
  aimHi: Math.cos((20 * PI) / 180), // and at least 20, as straight in is never a run
  along: 1.5, // the least flat speed along the face a catch needs: the stick's slant is the rule, and the run goes at a walk or more
  push: 6, // the kick off it, away from the wall: to a face 4.3 to 5.5 m off
  stepT: 0.25, // seconds between footsteps
  first: 1, // the face must go on this far the way of the run, covering the body, for a run to start
};

// The name of the face with the outward normal nx, nz, as in b.run
const wallFace = (nx, nz) => (nx ? "x" : "z") + (nx + nz > 0 ? 1 : 0);
// How long the face of b with the normal nx, nz is, along it
const wallLen = (b, nx) => (nx ? b.z1 - b.z0 : b.x1 - b.x0);
// Whether b covers a body with its feet at y, from the feet to the head
const wallCovers = (b, y) => b.y0 <= y + BLOCK_EPS && b.y1 >= y + JUMP.body - BLOCK_EPS;
// Where a body o along the face of b with the normal nx, nz stands: p.r out
// from it
function wallSpot(p, b, nx, nz, o) {
  return {
    x: nx ? (nx > 0 ? b.x1 : b.x0) + nx * p.r : b.x0 + o,
    z: nz ? (nz > 0 ? b.z1 : b.z0) + nz * p.r : b.z0 + o,
  };
}
// Whether two faces, each { b, nx, nz }, are one wall: the same normal, the
// face's plane within BLOCK_EPS, and spans along it that overlap or touch
function wallSame(a, c) {
  if (a.nx !== c.nx || a.nz !== c.nz) return false;
  const f = wallFace(a.nx, a.nz),
    lo = a.nx ? "z0" : "x0",
    hi = a.nx ? "z1" : "x1";
  return Math.abs(a.b[f] - c.b[f]) <= BLOCK_EPS && a.b[lo] <= c.b[hi] + BLOCK_EPS && a.b[hi] >= c.b[lo] - BLOCK_EPS;
}

// Whether the face of b met o along it covers a body with its feet at y over
// the run's first WALLRUN.first, going the way t (1 or -1) at s: the face goes on
// that far, and b covers the body from the curve's lowest to its highest over it
function wallFirst(b, nx, o, t, y, s) {
  const left = t > 0 ? wallLen(b, nx) - o : o,
    T = Math.min(WALLRUN.first / s, WALLRUN.t),
    top = Math.min(WALLRUN.vy / WALLRUN.g, T),
    hi = WALLRUN.vy * top - (WALLRUN.g * top * top) / 2,
    lo = Math.min(0, WALLRUN.vy * T - (WALLRUN.g * T * T) / 2);
  return left >= WALLRUN.first && wallCovers(b, y + lo) && wallCovers(b, y + hi);
}
// Takes the player onto a runnable face they touch, dt into a part of a flight
// (bodyMove): rising no faster than JUMP.grabV, as the ledge asks, and falling no
// faster than WALLRUN.fallV, the face going on WALLRUN.first the way of the run
// and covering the body over it (wallFirst: no run on a low block or a thin
// post), the stick into it at a slant, and the flight going along it at
// WALLRUN.along or more past the block's own speed. In a chain, no higher than its last start and
// on no face of it. Of several faces, the one pushed at most squarely. Returns
// whether it took them.
function wallCatch(p, ix, iz, dt) {
  const w = G.world,
    g = gravity(),
    y = p.y + p.vy * dt - (g * dt * dt) / 2,
    ch = p.wallChain;
  const vy = p.vy - g * dt;
  if (!(ix || iz) || vy > JUMP.grabV || vy < -WALLRUN.fallV || (ch && y > ch.y + BLOCK_EPS)) return false;
  let best = null,
    most = -1;
  for (const b of w.blocks) {
    if (!b.run || !wallCovers(b, y)) continue;
    for (const [nx, nz] of FACES) {
      const push = ledgePush({ nx, nz }, ix, iz);
      if (!b.run[wallFace(nx, nz)] || push < WALLRUN.aimLo || push > WALLRUN.aimHi || push <= most) continue;
      // how far out from the face the middle is, and where along it
      const out = nx ? (nx > 0 ? p.x - b.x1 : b.x0 - p.x) : nz > 0 ? p.z - b.z1 : b.z0 - p.z,
        o = nx ? p.z - b.z0 : p.x - b.x0;
      if (out <= 0 || out > p.r + LEDGE.near || o < 0 || o > wallLen(b, nx)) continue;
      if (ch && ch.faces.some((f) => wallSame(f, { b, nx, nz }))) continue;
      // the way the stick points along the face, and the flight's speed that way
      const tx = nx ? 0 : Math.sign(ix),
        tz = nx ? Math.sign(iz) : 0,
        along = (p.vx - blockSpeed(w, b, "x")) * tx + (p.vz - blockSpeed(w, b, "z")) * tz,
        s = wallSpot(p, b, nx, nz, o);
      if (along < WALLRUN.along || !roomAt(w, s.x, s.z, y, p.r, JUMP.body)) continue;
      const sp = clamp(along, p.cls.walk, p.cls.run);
      if (!wallFirst(b, nx, o, tx + tz, y, sp)) continue;
      best = { b, nx, nz, tx, tz, o, h0: y - b.y1, t: 0, s: sp };
      most = push;
    }
  }
  if (!best) return false;
  p.wall = best;
  if (!wallPlace(p)) {
    p.wall = null;
    return false;
  }
  p.kx = p.kz = 0;
  p.coyT = p.jumpT = 0;
  p.leapt = false;
  // a dodge pressed in the air is not one that lets go
  if (p.buf === "dodge") p.buf = null;
  if (!p.wallChain) p.wallChain = { y, faces: [] };
  p.wallChain.y = y;
  p.wallChain.faces.push({ b: best.b, nx: best.nx, nz: best.nz });
  p.state = "wall";
  p.t = 0;
  SFX.wallCatch();
  return true;
}
// Puts the player where p.wall says: o along the face, p.r out from it, and
// the feet on the run's curve, worked out exactly from its start. Only where
// the place is on the face, the block covers the body, the feet are not under
// the floor and there is room; returns whether it was.
function wallPlace(p) {
  const w = G.world,
    r = p.wall,
    b = r.b,
    s = wallSpot(p, b, r.nx, r.nz, r.o),
    y = b.y1 + r.h0 + WALLRUN.vy * r.t - (WALLRUN.g * r.t * r.t) / 2;
  if (
    r.o < 0 ||
    r.o > wallLen(b, r.nx) ||
    !wallCovers(b, y) ||
    y < w.floorAt(s.x, s.z) - BLOCK_EPS ||
    !roomAt(w, s.x, s.z, y, p.r, JUMP.body)
  )
    return false;
  p.x = s.x;
  p.z = s.z;
  p.y = p.topY = y;
  p.vx = r.tx * r.s + blockSpeed(w, b, "x");
  p.vz = r.tz * r.s + blockSpeed(w, b, "z");
  p.vy = WALLRUN.vy - WALLRUN.g * r.t;
  return true;
}
// Off the wall, away from it at push, with the speed along it and the block's
// own, but none of a stream's that has just started over, which took it with it (as
// in launch): a flight from where the player is. A state that has already changed is
// left as it is.
function wallOff(p, push) {
  const w = G.world,
    r = p.wall,
    over = streamOver(r.b);
  p.ride.x = over ? 0 : blockSpeed(w, r.b, "x");
  p.ride.z = over ? 0 : blockSpeed(w, r.b, "z");
  p.vx = r.tx * r.s + r.nx * push + p.ride.x;
  p.vz = r.tz * r.s + r.nz * push + p.ride.z;
  p.vy = WALLRUN.vy - WALLRUN.g * r.t;
  p.topV = Math.hypot(p.vx, p.vz);
  p.topY = p.y;
  p.air = true;
  p.on = null;
  p.coyT = 0;
  p.wall = null;
  if (p.state === "wall") {
    p.state = "air";
    p.t = 0;
  }
}
// Lets go of the wall, if one is held: the fall keeps the speed along the face.
// Everything that ends a run but the kick comes through here.
function wallLetGo(p) {
  if (!p.wall) return;
  SFX.wallOff();
  wallOff(p, 0);
}
// Jump on the wall: away from it at WALLRUN.push, the speed along it kept, and
// up at a jump's speed
function wallKick(p) {
  wallOff(p, WALLRUN.push);
  p.vy = leapV();
  p.leapt = true;
  p.jumpT = 0;
  p.buf = null;
  SFX.jump();
}
// A step on the wall: Dodge lets go, Jump kicks off, and the stick let go or
// turned from the wall lets go. Else the run goes on along the face, until its
// time is out, the face ends, the block no longer covers the body or there is no
// room. A step that ends it is flown from where the player was (playerUpdate).
function wallStep(p, dt, ix, iz) {
  const r = p.wall,
    t = r.t,
    o = r.o;
  p.yaw = dampAng(p.yaw, Math.atan2(r.tx, r.tz), 16, dt);
  if (p.buf === "dodge") {
    p.buf = null;
    return wallLetGo(p);
  }
  if (p.jumpT > 0) return wallKick(p);
  if (ledgePush(r, ix, iz) <= 0 || t >= WALLRUN.t - 1e-9) return wallLetGo(p);
  r.t = Math.min(t + dt, WALLRUN.t);
  r.o = o + r.s * (r.t - t) * (r.tx + r.tz);
  if (!wallPlace(p)) {
    r.t = t;
    r.o = o;
    return wallLetGo(p);
  }
  if (Math.floor(r.t / WALLRUN.stepT + 1e-9) > Math.floor(t / WALLRUN.stepT + 1e-9)) SFX.wallStep();
}
// The block run along takes the player with it; a place with no room lets go, and
// so does a stream that started over
function wallRide(p) {
  if (streamOver(p.wall.b) || !wallPlace(p)) wallLetGo(p);
}

AIRMOVES.push({ state: "wall", catch: wallCatch, ride: wallRide, step: wallStep, drop: wallLetGo, held: (p) => !!p.wall });
