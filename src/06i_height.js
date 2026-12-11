// ---- the jump and height ----
// docs/notes/height.md. In the co-op host copy (no DOM, nothing of 05 or 07 on).

// Every number of the jump, each a first guess. Metres, seconds and m/s.
const JUMP = {
  h: 1.3, // the top of a jump, every class
  air: 0.7, // up and back down to the same level, every class
  steer: 10, // how hard the stick bends the flight, m/s a second
  late: 0.1, // a jump still works this long after leaving an edge
  early: 0.1, // a press this long before landing jumps on landing
  step: 0.35, // a lip this low is walked over
  reach: 1.6, // a ledge top this far above the feet can be caught
  climb: 0.45, // pulling up onto it
  fall: 25, // the fastest fall
  foot: 0.2, // how far past an edge the player's centre still stands
  carry: 0.25, // how long the run is remembered once the left thumb leaves the stick
  noise: 1, // a fall this far is heard, as any landing from a jump is
  letGo: 0.3, // a ledge let go of cannot be caught again for this long
  grabV: 2, // a ledge is caught only while rising slower than this
  body: 1.8, // the player's height
};
// Whether this build has the jump at all: its action in the binds, on the
// Controls screen and in the touch layout. Only the dev files switch it on
// (DEV.jump), so a release build never has it.
function jumpBuild() {
  return !!(DEV && DEV.jump);
}
// Whether the player can jump now, and whether height counts in a fight.
// Co-op knows nothing of height yet.
function jumpOn() {
  return jumpBuild() && !NET;
}

// ---- the player's own height ----
// On the player: y, the feet; vy; air, off the ground in any state; on, the
// block stood on, or null; topY, the highest since leaving the ground; leapt,
// whether a jump left it; topV, the speed they left it at; ride, the speed of
// the block they left, { x, z }; coyT, seconds left in which a jump still works
// after the ground went; jumpT, seconds a pressed jump still waits; noise,
// seconds a landing is still heard; and runMem, the run the left thumb has let
// go of, { x, z, t }, as it was over the ground.
const gravity = () => (8 * JUMP.h) / JUMP.air ** 2,
  leapV = () => (4 * JUMP.h) / JUMP.air;
// How long a press waits for its moment on the ground, as any other does, and
// how long a landing is heard
const PRESS_T = 0.3,
  NOISE_T = 0.2;
// The furthest a body goes along an axis before what it meets is asked again
const PART = 0.25;
// The states gravity leaves alone, and those that become "air" when the ground
// goes. Any other runs on while the player falls.
const AFLOAT = { blink: 1, grapple: 1, execute: 1, hang: 1, climb: 1 },
  TO_AIR = { free: 1, guard: 1, dtail: 1, dodge: 1 };

// Puts the feet at y, at rest, and forgets any flight or press
function heightClear(p, y = 0) {
  p.y = p.topY = y;
  p.vy = p.topV = p.coyT = p.jumpT = p.noise = 0;
  p.air = p.leapt = false;
  p.on = null;
  p.ride = { x: 0, z: 0 };
  p.runMem = { x: 0, z: 0, t: 0 };
}
// A press of Jump waits: in the air for a landing, on the ground for a state
// that allows it
function jumpPress(p) {
  p.jumpT = p.air ? JUMP.early : PRESS_T;
}
// Whether a jump may start now: from free, a dodge's tail or an attack's
// recovery, or just after the ground went
function jumpFrom(p) {
  if (p.root > 0) return false;
  if (p.air) return p.state === "air" && p.coyT > 1e-6;
  if (p.state === "attack") return p.t > MOVES[p.move].wind + MOVES[p.move].act;
  return p.state === "free" || p.state === "dtail";
}
// Leaves the ground if a press is waiting and the player may. Always the same
// height; the speed is the one they move at.
function tryJump(p) {
  if (!(p.jumpT > 0) || !jumpFrom(p)) return false;
  let up = 0;
  // the left thumb may have just left the stick to press it
  const m = p.runMem,
    kept = m.t > 0 && TOUCH.move.mag === 0;
  if (!p.air) {
    const wade = wadeUnder(p);
    // a block going up adds to the jump; one going down takes nothing off it
    if (p.on) up = Math.max(0, blockSpeed(G.world, p.on, "y"));
    if (kept) launch(p, m.x, m.z, p.cls.run * wade);
    else launch(p, p.vx * wade, p.vz * wade);
  } else if (kept) setOff(p, m.x, m.z);
  p.vy = leapV() + up;
  p.leapt = true;
  p.topY = p.y;
  p.coyT = p.jumpT = 0;
  p.buf = null;
  p.tailGuard = false;
  p.state = "air";
  p.t = 0;
  return true;
}
// How much of the player's speed the water they stand in leaves them
function wadeUnder(p) {
  return wadeMul(G.world.waterAt(p.x, p.z), WATER.slow);
}
// The flight's speed: the player's own, held to max, and that of the block they
// left
function setOff(p, vx, vz, max = p.cls.run) {
  const k = Math.min(1, max / Math.max(Math.hypot(vx, vz), 1e-9));
  p.vx = vx * k + p.ride.x;
  p.vz = vz * k + p.ride.z;
  p.topV = Math.hypot(p.vx, p.vz);
}
// Off the ground at the player's own speed over it, held to max, and that of the
// block they stood on
function launch(p, vx, vz, max) {
  const w = G.world,
    b = p.on;
  p.ride.x = b ? blockSpeed(w, b, "x") : 0;
  p.ride.z = b ? blockSpeed(w, b, "z") : 0;
  setOff(p, vx, vz, max);
  p.vy = 0;
  p.topY = p.y;
  p.air = true;
  p.leapt = false;
  p.on = null;
}
// The state of a player with no ground under them
function toAir(p) {
  if (!p.air || !TO_AIR[p.state]) return;
  p.state = "air";
  p.t = 0;
  p.tailGuard = false;
}
// Bends the flight toward the stick, il how far it is pushed (0 to 1), and
// returns the speed to move at this step as [x, z]: the mean of before and
// after, so that a flight is the same at any frame rate. A push that would run
// on the ground steers up to the take-off speed or a walk, whichever is more;
// a smaller one to that much of a walk.
function airSteer(p, ix, iz, il, dt) {
  const x = p.vx,
    z = p.vz;
  if (il > 0) {
    const v = il >= 0.6 ? Math.max(p.topV, p.cls.walk) : p.cls.walk * il,
      dx = ix * v - x,
      dz = iz * v - z,
      k = Math.min(1, (JUMP.steer * dt) / Math.max(Math.hypot(dx, dz), 1e-9));
    p.vx += dx * k;
    p.vz += dz * k;
  }
  return [(x + p.vx) / 2, (z + p.vz) / 2];
}
// Off the ground, takes from a knock (kx, kz) what would move the player faster
// than a sprint past the block they left; vx and vz are the flight's speed
function knockHold(p, vx, vz) {
  if (!p.kx && !p.kz) return;
  const ox = vx - p.ride.x,
    oz = vz - p.ride.z,
    max = Math.max(p.cls.run, Math.hypot(ox, oz)),
    k = Math.min(1, max / Math.max(Math.hypot(ox + p.kx, oz + p.kz), 1e-9));
  if (k === 1) return;
  p.kx = (ox + p.kx) * k - ox;
  p.kz = (oz + p.kz) * k - oz;
}
// Remembers the run of a player on a touch screen for JUMP.carry after the
// thumb leaves the stick, for a jump alone (tryJump). playerUpdate counts it
// down, in every state.
function runKeep(p) {
  if (!(TOUCH.move.mag > 0) || (p.state !== "free" && p.state !== "air")) return;
  const wade = p.air ? 1 : wadeUnder(p),
    m = p.runMem;
  m.x = p.vx * wade - (p.air ? p.ride.x : 0);
  m.z = p.vz * wade - (p.air ? p.ride.z : 0);
  m.t = JUMP.carry;
}

// The room over the player's head, less than 0 when there is none
function headroom(w, p) {
  return Math.min(w.ceilAt(p.x, p.z), blockUnder(w, p.x, p.z, p.y + JUMP.step, p.r)) - p.y - JUMP.body;
}
// What holds up a body whose middle is past every edge: a top between lo and hi
// beside a gap too narrow for the body to fall into, as supportAt gives it, or
// null
function jamOn(w, p, lo, hi) {
  const s = supportAt(w, p.x, p.z, hi, p.r),
    y = s.y - JUMP.step - 0.01,
    o = { x: p.x, z: p.z };
  if (!s.b || s.y < lo) return null;
  blockPush(w, o, p.r, y, JUMP.body, 0);
  return blockFree(w, o, p.r, y, JUMP.body, 0) ? null : s;
}
// What a player on the ground stands on now: a lip within JUMP.step up, with
// room over it, or down is walked over. Null when the ground has gone.
function footing(w, p) {
  const s = supportAt(w, p.x, p.z, p.y + clamp(headroom(w, p), 0, JUMP.step)),
    low = p.y - JUMP.step - BLOCK_EPS;
  return s.y >= low ? s : jamOn(w, p, low, p.y);
}
// One flat part of a move on the ground. With edge the player stops where the
// ground at their level ends. Returns the block touched, or null.
function groundPart(w, p, dx, dz, edge) {
  const x = p.x,
    z = p.z,
    go = (k, skip) => {
      p.x = x;
      p.z = z;
      return blockWalk(w, p, dx * k, dz * k, p.r, p.y, JUMP.body, skip);
    },
    walk = (k) => {
      const b = go(k, JUMP.step),
        h = headroom(w, p);
      // a lip there is no room to stand on is a wall
      return h < JUMP.step ? go(k, Math.max(0, h)) : b;
    };
  let hit = walk(1);
  if (edge && !footing(w, p)) {
    for (const k of [0.5, 0.25, 0.125, 0]) if (!footing(w, p)) hit = walk(k);
    // what is left of the lunge does not slide them off after it
    p.vx = p.vz = 0;
  }
  return hit;
}
// One flat part of a move in the air. Any top over the feet is a wall, but one
// within JUMP.step is kept off only by what the feet are under it, from
// JUMP.foot at the top's own height: so a body leaving an edge is not thrown
// off it, and one about to rise over it can be over it as it does.
function airPart(w, p, dx, dz) {
  const hit = blockWalk(w, p, dx, dz, p.r, p.y, JUMP.body, JUMP.step);
  let deep = 0;
  for (const b of w.blocks)
    if (
      blockWall(b, p.y, JUMP.body, 0) &&
      !blockWall(b, p.y, JUMP.body, JUMP.step) &&
      blockFar(b, p.x, p.z) < p.r
    )
      deep = Math.max(deep, b.y1 - p.y);
  if (deep > 0) {
    const over = p.vy > 0 && p.vy ** 2 / (2 * gravity()) > deep;
    blockPush(w, p, lerp(JUMP.foot, p.r, over ? 0 : Math.min(1, deep / JUMP.step)), p.y, JUMP.body, 0);
  }
  return hit;
}
// The player's move over a step of dt, dx and dz on the flat with the knock in
// them, and their rise or fall with it. In parts, each no longer than PART on
// any axis, so that nothing is passed through. With edge the move ends where
// the ground does. Returns the first block touched, or null.
function bodyMove(p, dx, dz, dt, edge) {
  const w = G.world;
  if (!p.air && !w.blocks.length) {
    p.x += dx;
    p.z += dz;
    fallStep(p, dt);
    return null;
  }
  const vx = dx / dt - p.kx,
    vz = dz / dt - p.kz,
    fall = p.air ? (Math.abs(p.vy) + gravity() * dt) * dt : 0,
    n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), fall) / PART));
  let hit = null;
  for (let i = 0; i < n; i++) {
    const air = p.air,
      b = air ? airPart(w, p, dx / n, dz / n) : groundPart(w, p, dx / n, dz / n, edge);
    hit = hit || b;
    fallStep(p, dt / n, vx, vz);
    if (p.air && !air) {
      // the rest of the step goes at the speed that left the ground
      dx = (p.vx + p.kx) * dt;
      dz = (p.vz + p.kz) * dt;
    }
  }
  return hit;
}
// dt of standing or falling where the player is: gravity, what stops it, and
// the ground they follow or lose. vx and vz are the speed they leave it at.
// Nothing is done on a flat floor, nor in a state that hangs free.
function fallStep(p, dt, vx = 0, vz = 0) {
  const w = G.world;
  if (AFLOAT[p.state]) return;
  if (!p.air) {
    if (!w.blocks.length && p.y === w.floorAt(p.x, p.z)) return;
    const s = footing(w, p);
    if (s) {
      p.y = s.y;
      p.on = s.b;
    } else {
      launch(p, vx, vz);
      knockHold(p, p.vx, p.vz);
      p.coyT = JUMP.late;
      toAir(p);
    }
    return;
  }
  const g = gravity(),
    y = p.y,
    v = p.vy;
  let v1 = v - g * dt,
    y1 = y + ((v + v1) / 2) * dt;
  if (v1 < -JUMP.fall) {
    // the rest of the step at the fastest fall
    const t = Math.max(0, (v + JUMP.fall) / g);
    v1 = -JUMP.fall;
    y1 = y + ((v + v1) / 2) * t + v1 * (dt - t);
  }
  const roof = Math.min(w.ceilAt(p.x, p.z), blockUnder(w, p.x, p.z, y + JUMP.body, p.r)) - JUMP.body;
  if (v > 0) p.topY = Math.max(p.topY, Math.min(roof, v1 > 0 ? y1 : y + (v * v) / (2 * g)));
  if (y1 > roof) {
    y1 = roof;
    v1 = Math.min(v1, 0);
  }
  p.coyT = Math.max(0, p.coyT - dt);
  let s = supportAt(w, p.x, p.z, y);
  if (y1 > s.y) s = v1 < 0 ? jamOn(w, p, y1, Math.max(y, y1 + JUMP.step)) : null;
  if (s) land(p, s);
  else {
    p.y = y1;
    p.vy = v1;
    p.jumpT = Math.max(0, p.jumpT - dt);
    toAir(p);
  }
}
// The feet come down on s (supportAt), and the flight is over
function land(p, s) {
  const w = G.world;
  p.y = s.y;
  p.vy = 0;
  p.air = false;
  p.on = s.b;
  p.coyT = 0;
  if (s.b) {
    p.vx -= blockSpeed(w, s.b, "x");
    p.vz -= blockSpeed(w, s.b, "z");
  }
  if (p.runMem.t > 0) {
    p.runMem.x = p.vx;
    p.runMem.z = p.vz;
  }
  // on the ground vx and vz are the speed before the water slows it
  const wade = wadeUnder(p);
  if (wade < 1) {
    const k = Math.min(1 / wade, Math.max(1, p.cls.run / Math.max(Math.hypot(p.vx, p.vz), 1e-9)));
    p.vx *= k;
    p.vz *= k;
  }
  if (p.state === "air") p.state = "free";
  // a press that came in time jumps on the next step, however long that is
  if (p.jumpT > 0) p.jumpT = PRESS_T;
  landed(p, p.topY - s.y);
}
// A landing, drop metres under the highest the feet have been: heard, from a
// jump or from far enough up (enemyUpdate)
function landed(p, drop) {
  if (p.leapt || drop >= JUMP.noise) p.noise = NOISE_T;
}
// What the step of the blocks does to the player, before their own: the one
// stood on carries them, and one that came up past falling feet catches them
function rideStep(p) {
  const b = p.on;
  if (p.air && !AFLOAT[p.state])
    for (const c of G.world.blocks)
      if (
        c.dy > 0 &&
        c.y1 > p.y &&
        c.y1 - c.dy <= p.y + BLOCK_EPS &&
        p.vy <= blockSpeed(G.world, c, "y") &&
        blockFar(c, p.x, p.z) <= JUMP.foot
      )
        return land(p, { y: c.y1, b: c });
  if (!b || !b.mv) return;
  // no longer over it: put elsewhere since
  if (blockFar(b, p.x + b.dx, p.z + b.dz) > p.r) {
    p.on = null;
    return;
  }
  p.y = b.y1;
  blockWalk(G.world, p, b.dx, b.dz, p.r, p.y, JUMP.body, JUMP.step);
}
