// ---- the rope swing ----
// docs/notes/height.md, "The rope". An entry of AIRMOVES (06k_airmove.js). In
// the co-op host copy (no DOM, nothing of 05 or 07 on).
//
// p.rope is { r, d, x, y, z, vx, vy, vz, t, acc, a, up }: the rope held (of
// w.ropes, { x, y, z, len }); how far the hands are from its top; the hands'
// place and velocity; seconds held; the time owed to the sub-steps, under half
// of ROPE.dt either way and 0 when the steps are a whole number of them; and,
// for the creak, the last angle off straight down and whether it was growing.
// The feet are always the hands less ROPE.hands straight down.

// Every number a first guess. Metres, seconds, m/s and m/s².
const ROPE = {
  reach: 0.35, // how far past the body's radius the rope is caught
  hands: 2.1, // the hands over the feet
  pump: 6, // what the stick adds along the swing, m/s²
  maxA: 1.3, // the highest swing, off straight down: under level, so never over the top
  hop: 3, // the speed up a Jump adds as it lets go
  letGo: 0.4, // a rope let go of is not caught again for this long
  dt: 1 / 240, // the swing's sub-step
  top: 0.5, // the hands are never taken nearer the rope's top than this: there is nothing to swing on
};
// Under this flat speed the pump goes the stick's way, not the swing's
const ROPE_SLOW = 0.3,
  // a swing's peak past this angle creaks
  ROPE_CREAK = 0.6;

// The height of the feet hanging straight down from where the hands hold
function ropeRestY(p) {
  const r = p.rope;
  return r.r.y - r.d - ROPE.hands;
}
// Whether a body with its feet at x, y, z has room on a rope: the body and the
// arms up to the hands clear of blocks, walls and the ceiling, and the feet not
// under the floor
function ropeRoom(w, p, x, y, z) {
  return y >= w.floorAt(x, z) - BLOCK_EPS && roomAt(w, x, z, y, p.r, ROPE.hands);
}
// The rope the body reaches where it is, or null: its middle within p.r +
// ROPE.reach of the rope's line at rest, and the hands between its end and
// ROPE.top under its top. Not the one let go of while p.ropeCD runs. Of several,
// the nearest.
// Returns { r, d }, d how far under the top the hands would take it.
function ropeAt(w, p) {
  const hy = p.y + ROPE.hands;
  let best = null,
    far = Infinity;
  for (const r of w.ropes) {
    if (p.ropeCD > 1e-6 && r === p.ropeOff) continue;
    const f = Math.hypot(p.x - r.x, p.z - r.z);
    if (f > p.r + ROPE.reach || f >= far || !bandMeets(hy, hy, r.y - r.len, r.y - ROPE.top)) continue;
    best = { r, d: clamp(r.y - hy, ROPE.top, r.len) };
    far = f;
  }
  return best;
}
// Takes the player onto a rope they reach, dt into a part of a flight
// (bodyMove), at the height of that moment: the hands on the rope's line, with
// the flight's speed, less its part along the rope, as the swing's. Only where
// the body has room there. Ends a chain of wall runs and forgets a jump or a
// dodge waiting. Returns whether it took them.
function ropeCatch(p, ix, iz, dt) {
  const w = G.world;
  if (!w.ropes.length) return false;
  const g = gravity(),
    y = p.y;
  p.y += p.vy * dt - (g * dt * dt) / 2;
  const at = ropeAt(w, p);
  if (!at || !ropeRoom(w, p, at.r.x, at.r.y - at.d - ROPE.hands, at.r.z)) {
    p.y = y;
    return false;
  }
  p.rope = {
    r: at.r,
    d: at.d,
    x: at.r.x,
    y: at.r.y - at.d,
    z: at.r.z,
    vx: p.vx,
    vy: p.vy - g * dt,
    vz: p.vz,
    t: 0,
    acc: 0,
    a: 0,
    up: false,
  };
  ropeAlong(p.rope);
  ropePlace(p);
  p.kx = p.kz = 0;
  p.coyT = p.jumpT = 0;
  p.leapt = false;
  if (p.buf === "dodge") p.buf = null;
  p.wallChain = null;
  p.state = "rope";
  p.t = 0;
  SFX.ropeCatch();
  return true;
}
// Takes out of the hands' velocity its part along the rope, so that they go
// round its top
function ropeAlong(r) {
  if (r.d < 1e-6) {
    r.vx = r.vy = r.vz = 0;
    return;
  }
  const ux = (r.x - r.r.x) / r.d,
    uy = (r.y - r.r.y) / r.d,
    uz = (r.z - r.r.z) / r.d,
    v = r.vx * ux + r.vy * uy + r.vz * uz;
  r.vx -= v * ux;
  r.vy -= v * uy;
  r.vz -= v * uz;
}
// Puts the player where the hands are: the feet ROPE.hands under them, with the
// hands' velocity as theirs, for whatever reads it
function ropePlace(p) {
  const r = p.rope;
  p.x = r.x;
  p.z = r.z;
  p.y = p.topY = r.y - ROPE.hands;
  p.vx = r.vx;
  p.vy = r.vy;
  p.vz = r.vz;
  p.air = true;
  p.on = null;
}
// One sub-step of h of the swing: gravity and the stick's pump, the hands moved
// by the velocity and put back at d from the top, the velocity's part along the
// rope taken out, and the angle held to ROPE.maxA. A sub-step whose body has no
// room is not taken and the velocity is lost into what stopped it. Returns
// whether a peak past ROPE_CREAK was passed.
function ropeSwing(p, h, ix, iz) {
  const w = G.world,
    r = p.rope,
    top = r.r;
  // hands at the top itself have nothing to swing on
  if (r.d < 1e-6) return false;
  let vx = r.vx,
    vy = r.vy - gravity() * h,
    vz = r.vz;
  // the pump: along the flat swing, the more the stick goes with it
  const s = Math.hypot(vx, vz),
    fx = s >= ROPE_SLOW ? vx / s : ix,
    fz = s >= ROPE_SLOW ? vz / s : iz,
    k = ROPE.pump * (ix * fx + iz * fz) * h;
  vx += k * fx;
  vz += k * fz;
  // moved, then back on the sphere round the top
  let dx = r.x + vx * h - top.x,
    dy = r.y + vy * h - top.y,
    dz = r.z + vz * h - top.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-9) {
    dx = dz = 0;
    dy = -r.d;
  } else {
    dx *= r.d / len;
    dy *= r.d / len;
    dz *= r.d / len;
  }
  // past the highest swing: back to it, and nothing more away from straight down
  let f = Math.hypot(dx, dz),
    a = Math.atan2(f, -dy);
  const past = a > ROPE.maxA;
  if (past) {
    const q = (r.d * Math.sin(ROPE.maxA)) / f;
    dx *= q;
    dz *= q;
    dy = -r.d * Math.cos(ROPE.maxA);
    f = r.d * Math.sin(ROPE.maxA);
    a = ROPE.maxA;
  }
  const x = top.x + dx,
    y = top.y + dy,
    z = top.z + dz;
  if (!ropeRoom(w, p, x, y - ROPE.hands, z)) {
    r.vx = r.vy = r.vz = 0;
    return false;
  }
  r.x = x;
  r.y = y;
  r.z = z;
  r.vx = vx;
  r.vy = vy;
  r.vz = vz;
  ropeAlong(r);
  if (past && f > 1e-9) {
    // the way the angle grows: out on the flat and up
    const ca = Math.cos(a),
      sa = Math.sin(a),
      ex = (dx / f) * ca,
      ez = (dz / f) * ca,
      out = r.vx * ex + r.vy * sa + r.vz * ez;
    if (out > 0) {
      r.vx -= out * ex;
      r.vy -= out * sa;
      r.vz -= out * ez;
    }
  }
  const up = a >= r.a,
    peak = r.up && !up && r.a > ROPE_CREAK;
  r.up = up;
  r.a = a;
  return peak;
}
// Off the rope, with the hands' velocity and up more up: a flight from where the
// player is. The rope is not caught again for ROPE.letGo. A state that has
// already changed is left as it is.
function ropeLeave(p, up) {
  const r = p.rope;
  p.vx = r.vx;
  p.vy = r.vy + up;
  p.vz = r.vz;
  p.ride.x = p.ride.z = 0;
  p.topV = Math.hypot(p.vx, p.vz);
  p.topY = p.y;
  p.air = true;
  p.on = null;
  p.coyT = 0;
  p.ropeOff = r.r;
  p.ropeCD = ROPE.letGo;
  p.rope = null;
  if (p.state === "rope") {
    p.state = "air";
    p.t = 0;
  }
}
// Lets go of the rope, if one is held, with the swing's speed alone. Everything
// that ends a swing but Jump comes through here.
function ropeLetGo(p) {
  if (!p.rope) return;
  SFX.ropeOff();
  ropeLeave(p, 0);
}
// Jump on the rope: off it with the swing's speed and ROPE.hop more up
function ropeJump(p) {
  ropeLeave(p, ROPE.hop);
  p.leapt = true;
  p.jumpT = 0;
  p.buf = null;
  SFX.jump();
}
// A step on the rope: Dodge lets go, Jump leaps off, else the swing goes on in
// fixed sub-steps of ROPE.dt, as many as the step and the time owed make, so it
// is the same at any rate. A step that lets go is flown from where the player
// was (playerUpdate).
function ropeStep(p, dt, ix, iz) {
  const r = p.rope;
  if (p.buf === "dodge") {
    p.buf = null;
    return ropeLetGo(p);
  }
  if (p.jumpT > 0) return ropeJump(p);
  const n = Math.round((r.acc + dt) / ROPE.dt);
  r.acc += dt - n * ROPE.dt;
  r.t += dt;
  let creak = false;
  for (let i = 0; i < n; i++) creak = ropeSwing(p, ROPE.dt, ix, iz) || creak;
  ropePlace(p);
  if (creak) SFX.ropeCreak();
}
// Ropes do not move; a block that has come into the body lets go
function ropeRide(p) {
  const r = p.rope;
  if (!ropeRoom(G.world, p, r.x, r.y - ROPE.hands, r.z)) ropeLetGo(p);
}

AIRMOVES.push({ state: "rope", catch: ropeCatch, ride: ropeRide, step: ropeStep, drop: ropeLetGo, held: (p) => !!p.rope });
