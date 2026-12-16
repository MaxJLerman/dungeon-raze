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
// The jump's switch: off until the page turns it on as it opens (09_main.js,
// unless the address says jump=0), so the host copy never has it. Set only by
// setJump.
let jumpSwitch = false;
// Whether the page has the jump at all: its action in the binds, on the
// Controls screen and in the touch layout.
function jumpBuild() {
  return jumpSwitch;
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
// seconds a landing is still heard; runMem, the run the left thumb has let go
// of, { x, z, t }, as it was over the ground; rode, how far a block has carried
// them in this step, { x, y, z }; hang, the ledge held in "hang" and "climb",
// else null (ledgeAt); ledgeOff, the last one let go of, as hang was;
// ledgeCD, seconds until that one can be caught again; wall, wallChain, rope,
// ropeOff and ropeCD, the air moves' own (06k_airmove.js); slide, slideStuck and
// sepY, the enemy whose head they came down on, the way off it that made no
// headway, and the feet at the last separate (slidePush); and, for drawing alone,
// stepY, how far the figure is still drawn over or under the feet after a step
// they took at once (feetStep), and landT and landK, seconds left of a landing's
// crouch and how deep it is, 0 to 1.
const gravity = () => (8 * JUMP.h) / JUMP.air ** 2,
  leapV = () => (4 * JUMP.h) / JUMP.air;
// How long a press waits for its moment on the ground, as any other does, and
// how long a landing is heard
const PRESS_T = 0.3,
  NOISE_T = 0.2;
// How long a landing's crouch lasts, the fall that gives the deepest, and how
// fast the drawn figure makes up a step of the feet (a rate, as damp takes)
const LAND = { t: 0.12, deep: 6, ease: 18 };
// The furthest a body goes along an axis before what it meets is asked again
const PART = 0.25;
// The states gravity leaves alone, and those that become "air" when the ground
// goes. Any other runs on while the player falls.
const AFLOAT = { blink: 1, grapple: 1, execute: 1, hang: 1, climb: 1, wall: 1, rope: 1 },
  TO_AIR = { free: 1, guard: 1, dtail: 1, dodge: 1 };

// Puts the feet at y, at rest, and forgets any flight or press, and where the
// hazards last saw them (hazardsStep), as a body put somewhere did not move there
function heightClear(p, y = 0) {
  p.y = p.topY = y;
  p.vy = p.topV = p.coyT = p.jumpT = p.noise = 0;
  p.air = p.leapt = false;
  p.on = null;
  p.ride = { x: 0, z: 0 };
  p.runMem = { x: 0, z: 0, t: 0 };
  p.rode = { x: 0, y: 0, z: 0 };
  p.hang = p.ledgeOff = null;
  p.wall = p.wallChain = p.rope = p.ropeOff = p.padFx = null;
  p.ledgeCD = p.ropeCD = p.stepY = p.landT = p.landK = 0;
  p.slide = p.slideStuck = null;
  p.sepY = y;
  p.hazAt = null;
}
// The feet go to y at once, over a lip or down off one: the figure is drawn
// where they were and follows (LAND.ease), no further off than a lip is high
function feetStep(p, y) {
  p.stepY = clamp(p.stepY + p.y - y, -JUMP.step, JUMP.step);
  p.y = y;
}
// One step of what is for drawing alone
function lookStep(p, dt) {
  if (p.stepY) p.stepY = Math.abs(p.stepY) < 0.001 ? 0 : damp(p.stepY, 0, LAND.ease, dt);
  if (p.landT > 0) p.landT -= dt;
  if (p.padFx && (p.padFx.t -= dt) <= 0) p.padFx = null;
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
// height; the speed is the one they move at. Off a block it is as if they left
// it where it was when the step began (p.rode), at its speed then: so a jump
// ends at the same place at any frame rate.
function tryJump(p, dt) {
  if (!(p.jumpT > 0) || !jumpFrom(p)) return false;
  let up = 0;
  // the left thumb may have just left the stick to press it
  const m = p.runMem,
    kept = m.t > 0 && TOUCH.move.mag === 0;
  if (!p.air) {
    const wade = wadeUnder(p),
      t = G.world.blockT - dt;
    // a block going up adds to the jump; one going down takes nothing off it
    if (p.on) up = Math.max(0, blockSpeed(G.world, p.on, "y", t));
    if (kept) launch(p, m.x, m.z, p.cls.run * wade, t);
    else launch(p, p.vx * wade, p.vz * wade, p.cls.run, t);
  } else if (kept) setOff(p, m.x, m.z);
  p.vy = leapV() + up;
  p.leapt = true;
  p.topY = p.y;
  p.coyT = p.jumpT = 0;
  p.buf = null;
  p.tailGuard = false;
  p.state = "air";
  p.t = 0;
  SFX.jump();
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
// block they stood on, or held to, at the time t of its clock
function launch(p, vx, vz, max = p.cls.run, t = G.world.blockT) {
  const w = G.world,
    held = p.hang ? p.hang.b : p.on,
    // one that has just started over took its speed with it
    b = held && !streamOver(held) ? held : null;
  p.ride.x = b ? blockSpeed(w, b, "x", t) : 0;
  p.ride.z = b ? blockSpeed(w, b, "z", t) : 0;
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
      blockFar(b, p.x, p.z) < p.r &&
      !stoneLeft(p, b)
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
// the ground does. ix and iz are the stick's way, for a ledge it is pushed at,
// and for the air moves. wx and wz are how far the wind moves them in the step
// (windPush): a way like the rest, but no speed, so no flight begins with it or
// keeps it. Returns the first block touched, or null.
function bodyMove(p, dx, dz, dt, edge, ix = 0, iz = 0, wx = 0, wz = 0) {
  const w = G.world;
  // a ledge or a move held says where the player is (hangUpdate, airMoveStep)
  if (p.hang || airMoveHeld(p)) return null;
  if (!p.air && !w.blocks.length) {
    p.x += dx;
    p.z += dz;
    fallStep(p, dt);
    return null;
  }
  // a flight that began in this step began where the block was before it: what
  // the block has carried the player since is part of the way
  const off = p.air,
    ry = off ? p.rode.y : 0;
  if (off) {
    dx -= p.rode.x;
    dz -= p.rode.z;
  }
  const vx = dx / dt - p.kx,
    vz = dz / dt - p.kz,
    fall = p.air ? (Math.abs(p.vy) + gravity() * dt) * dt : 0,
    n = Math.max(1, Math.ceil(Math.max(Math.abs(dx + wx), Math.abs(dz + wz), fall) / PART));
  let hit = null;
  for (let i = 0; i < n; i++) {
    const air = p.air,
      x = p.x,
      z = p.z,
      mx = dx + wx,
      mz = dz + wz,
      b = air ? airPart(w, p, mx / n, mz / n) : groundPart(w, p, mx / n, mz / n, edge);
    hit = hit || b;
    if (air) {
      // how much of the part was made before something stopped it, on either axis
      const made = (d, m) => (d ? clamp((m * n) / d, 0, 1) : 1),
        met = mx || mz ? (Math.min(made(mx, p.x - x), made(mz, p.z - z)) * dt) / n : 0,
        // the top of the flight counts too, if it lies in what is left of the part
        top = p.vy / gravity();
      // the ledge first, with the stick alone, then the moves, which may need none
      if ((ix || iz) && (ledgeCatch(p, ix, iz, met) || (top > met && top <= dt / n && ledgeCatch(p, ix, iz, top))))
        return hit;
      if (airMoveCatch(p, ix, iz, met)) return hit;
    }
    fallStep(p, dt / n, vx, vz, ry / n);
    if (p.air && !air) {
      // the rest of the step goes at the speed that left the ground, less the
      // block's, which has carried the player for the whole step
      dx = (p.vx - p.ride.x + p.kx) * dt;
      dz = (p.vz - p.ride.z + p.kz) * dt;
    }
  }
  return hit;
}
// dt of standing or falling where the player is: gravity, what stops it, and
// the ground they follow or lose. vx and vz are the speed they leave it at, and
// ry how far a block has raised them already of the way up that begins now.
// Nothing is done on a flat floor, nor in a state that hangs free.
function fallStep(p, dt, vx = 0, vz = 0, ry = 0) {
  const w = G.world;
  if (AFLOAT[p.state]) return;
  if (!p.air) {
    if (!w.blocks.length && p.y === w.floorAt(p.x, p.z)) return;
    const s = footing(w, p);
    if (s) {
      if (s.y !== p.y) feetStep(p, s.y);
      // stepping onto a pad launches, at the speed of the step (a dodge's too)
      const onto = s.b && s.b.pad && s.b !== p.on;
      p.on = s.b;
      if (onto) padLaunch(p, s.b, vx, vz);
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
  y1 -= ry;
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
  // up onto a lip, or down off the one a climb went in over
  if (s.y > p.y || p.state === "climb") feetStep(p, s.y);
  p.y = s.y;
  p.vy = 0;
  p.air = false;
  p.on = s.b;
  p.coyT = 0;
  // the ground ends a chain of wall runs
  p.wallChain = null;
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
  if (p.state === "air" || p.state === "climb") p.state = "free";
  // a press that came in time jumps on the next step, however long that is
  if (p.jumpT > 0) p.jumpT = PRESS_T;
  landed(p, p.topY - s.y);
  // a landing on a pad is thrown up again, at the speed it arrived with
  if (s.b && s.b.pad) padLaunch(p, s.b);
}
// A landing, drop metres under the highest the feet have been: heard, from a
// jump or from far enough up (enemyUpdate). One that is no step down off a lip
// has its sound and bends the knees.
function landed(p, drop) {
  if (p.leapt || drop >= JUMP.noise) p.noise = NOISE_T;
  if (!p.leapt && drop <= JUMP.step + BLOCK_EPS) return;
  p.landT = LAND.t;
  p.landK = sat(drop / LAND.deep);
  SFX.land(drop);
}
// What the step of the blocks does to the player, before their own: the one
// stood on or held to (a ledge, or what an air move holds) carries them, and one
// that came up past falling feet catches them. p.rode is how far they were
// carried, which a catch is not.
function rideStep(p) {
  const { x, y, z } = p,
    stood = !p.air;
  if (p.hang) hangRide(p);
  else if (airMoveHeld(p)) airMoveRide(p);
  // a lift that rose past hanging feet has ended the hang, and catches them now
  if (!p.hang) standRide(p);
  const k = p.hang || airMoveHeld(p) || stood ? 1 : 0;
  p.rode.x = (p.x - x) * k;
  p.rode.y = (p.y - y) * k;
  p.rode.z = (p.z - z) * k;
}
function standRide(p) {
  const b = p.on;
  if (!AFLOAT[p.state])
    for (const c of G.world.blocks) {
      if (!(c.dy > 0 && c.y1 > p.y)) continue;
      if (c.mv.kind === "fall") {
        if (!stoneLifts(p, c)) continue;
      } else if (!p.air || c.y1 - c.dy > p.y + BLOCK_EPS || p.vy > blockSpeed(G.world, c, "y") || blockFar(c, p.x, p.z) > JUMP.foot) continue;
      if (p.air) return land(p, { y: c.y1, b: c });
      p.y = c.y1;
      p.on = c;
      return;
    }
  if (!b || !b.mv) return;
  // no longer over it: put elsewhere since
  if (blockFar(b, p.x + b.dx, p.z + b.dz) > p.r) {
    p.on = null;
    return;
  }
  const s = setDown(p, b, p.y);
  p.y = s ? s.y : b.y1;
  if (s) p.on = s.b;
  blockWalk(G.world, p, b.dx, b.dz, p.r, p.y, JUMP.body, JUMP.step);
}
// Whether a falling stone on its way back takes the player up with it, its top over
// their feet now: it has just come past them under the player, or past a lip over
// them at the side of one who has no room to be pushed out to. In a long step it
// comes up by more than a lip, so it takes one who stands on the ground there too.
function stoneLifts(p, c) {
  const far = blockFar(c, p.x, p.z);
  if (far >= p.r || stoneLeft(p, c)) return false;
  if (far <= JUMP.foot) return cameUp(c, p.y);
  if (!cameUp(c, p.y + JUMP.step)) return false;
  const s = jamOn(G.world, p, p.y, c.y1);
  return !!s && s.b === c;
}
// Whether the top of c came up past the height y in its last step
function cameUp(c, y) {
  return c.y1 > y && c.y1 - c.dy <= y + BLOCK_EPS;
}
// Whether a stone that came up past the feet of a player in the air is left behind by
// them, as by one who jumped off it: they rise faster, so its top is over their feet
// only until their own step is made, and it neither lifts them nor pushes them out.
// Its speed is asked of FALLER, as in the step it stops in it came at that too.
function stoneLeft(p, c) {
  return p.air && c.dy > 0 && c.mv.kind === "fall" && p.vy > FALLER.depth / FALLER.up && cameUp(c, p.y);
}
// The ground a stream, a stone or a door goes down into under a player whose feet
// were at y and rest on it, as supportAt gives it, once its top is under that; else
// null. So it sets them down there, and never takes them into it.
function setDown(p, b, y) {
  if (!blockSinks(b)) return null;
  const s = supportAt(G.world, p.x, p.z, y);
  return s.b !== b && s.y > b.y1 ? s : null;
}

// ---- the ledge grab ----
// p.hang is { b, nx, nz, ox, oz, t, y, up, k }: the block; the outward normal of
// the face held; where the player hangs, from the block's x0 and z0; seconds
// held; and how far the feet are under the top now. In "climb", up is the y it
// began at and k how far in over the top the player is.

// How far in over the edge a climb ends, and how far past touching a face may
// still be caught; the cosine of how far off straight the stick may point; and
// how fast a body caught high slides down to the length of its arms, m/s
const LEDGE = { in_: 0.5, near: 0.05, aim: Math.cos(PI / 3), sag: 5 },
  FACES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
// How straight the stick points into the face of h: 1 is straight at it, -1 away
const ledgePush = (h, ix, iz) => -(ix * h.nx + iz * h.nz);

// The ledge a player in the air takes hold of where they are, with the stick
// pushed toward ix, iz, as p.hang, or null: a face they touch, its top from
// JUMP.step to JUMP.reach over the feet, with room to climb up and stand there.
// Of several it is the one pushed at most squarely and most in front of them.
function ledgeAt(p, ix, iz) {
  if (!jumpOn() || p.state !== "air" || p.vy > JUMP.grabV) return null;
  let best = null,
    most = -1;
  for (const b of G.world.blocks) {
    const y = b.y1 - p.y;
    if (y < JUMP.step || y > JUMP.reach + BLOCK_EPS) continue;
    for (const [nx, nz] of FACES) {
      const push = ledgePush({ nx, nz }, ix, iz),
        // how far out from the face, and past its ends, the player's middle is
        out = nx ? (nx > 0 ? p.x - b.x1 : b.x0 - p.x) : nz > 0 ? p.z - b.z1 : b.z0 - p.z,
        past = nx ? Math.max(b.z0 - p.z, p.z - b.z1) : Math.max(b.x0 - p.x, p.x - b.x1),
        square = push - Math.max(past, 0);
      if (push < LEDGE.aim - 1e-9 || square <= most || out <= 0 || out > p.r + LEDGE.near || past > JUMP.foot) continue;
      const x = nx ? (nx > 0 ? b.x1 : b.x0) + nx * p.r : p.x,
        z = nz ? (nz > 0 ? b.z1 : b.z0) + nz * p.r : p.z,
        h = { b, nx, nz, ox: x - b.x0, oz: z - b.z0, t: 0, y, up: 0, k: 0 };
      if ((p.ledgeCD > 1e-6 && ledgeSame(p.ledgeOff, h)) || !ledgeTop(p, h)) continue;
      best = h;
      most = square;
    }
  }
  return best;
}
// Whether h is the ledge a, as p.hang: the same block, or one that carries on
// its edge, face and top level and no gap between, as tiles of a wall do
function ledgeSame(a, h) {
  if (a.nx !== h.nx || a.nz !== h.nz) return false;
  const face = (a.nx ? "x" : "z") + (a.nx + a.nz > 0 ? 1 : 0),
    lo = a.nx ? "z0" : "x0",
    hi = a.nx ? "z1" : "x1",
    level = (b) => Math.abs(b[face] - a.b[face]) <= BLOCK_EPS && Math.abs(b.y1 - a.b.y1) <= BLOCK_EPS;
  if (!level(h.b)) return false;
  let from = a.b[lo],
    to = a.b[hi];
  for (let more = true; more; ) {
    more = false;
    for (const b of G.world.blocks)
      if (b[lo] <= to + BLOCK_EPS && b[hi] >= from - BLOCK_EPS && (b[lo] < from || b[hi] > to) && level(b)) {
        from = Math.min(from, b[lo]);
        to = Math.max(to, b[hi]);
        more = true;
      }
  }
  return h.b[lo] >= from && h.b[hi] <= to;
}
// Whether the player fits with their feet at y, where a lip is no bar
// that is no more than JUMP.step over them and over the edge, whose height is
// top: it is walked over, as on the ground
function ledgeRoom(w, x, z, y, r, top) {
  const lip = clamp(top + JUMP.step - y, 0, JUMP.step);
  return (
    w.fieldAt(x, z) >= r &&
    w.ceilAt(x, z) >= y + JUMP.body - BLOCK_EPS &&
    blockFree(w, { x, z }, r, y, JUMP.body, lip)
  );
}
// Where a player holding h comes to stand, as { x, z, y, b, over }: the place,
// what their feet rest on there (supportAt), up to JUMP.step over or under the
// edge, and the height they go in at, that of the highest lip they pass over.
// Null when there is nothing to stand on, no edge to hold, or no room all the way
// from where they are.
function ledgeTop(p, h) {
  const w = G.world,
    b = h.b,
    r = p.r,
    x0 = b.x0 + h.ox,
    z0 = b.z0 + h.oz,
    far = r + LEDGE.in_,
    x = x0 - h.nx * far,
    z = z0 - h.nz * far;
  const s = supportAt(w, x, z, b.y1 + JUMP.step);
  if (s.y < b.y1 - JUMP.step - BLOCK_EPS || !ledgeRoom(w, x, z, s.y, r, b.y1)) return null;
  // a block flush with the face on top of this one leaves no edge between them
  const ex = x0 - h.nx * r,
    ez = z0 - h.nz * r;
  for (const c of w.blocks)
    if (c !== b && blockMeets(c, b.y1, b.y1 + JUMP.step) && blockFar(c, ex, ez) <= BLOCK_EPS) return null;
  let over = Math.max(b.y1, s.y);
  for (let k = h.k; k < far; k += PART)
    over = Math.max(over, supportAt(w, x0 - h.nx * k, z0 - h.nz * k, b.y1 + JUMP.step).y);
  if (h.k === 0 && !roomAt(w, x0, z0, b.y1 - h.y, r, h.y + over - b.y1 + JUMP.body)) return null;
  for (let k = h.k; k < far; k += PART)
    if (!ledgeRoom(w, x0 - h.nx * k, z0 - h.nz * k, over, r, b.y1)) return null;
  return { x, z, y: s.y, b: s.b, over };
}
// Takes hold of a ledge if there is one, dt into a part of a flight (bodyMove),
// as the part's own fall comes after it. Returns whether it did.
function ledgeCatch(p, ix, iz, dt) {
  const y = p.y;
  p.y += p.vy * dt - (gravity() * dt * dt) / 2;
  p.hang = ledgeAt(p, ix, iz);
  // the feet may have come down on something within the part: that is a landing
  if (!p.hang || !hangPlace(p)) {
    p.hang = null;
    p.y = y;
    return false;
  }
  p.vx = p.vz = p.vy = p.kx = p.kz = 0;
  p.coyT = 0;
  p.leapt = false;
  // a ledge ends a chain of wall runs
  p.wallChain = null;
  // a dodge pressed in the air is not one that lets go
  if (p.buf === "dodge") p.buf = null;
  hangState(p, "hang");
  return true;
}
// The hands take hold ("hang") or the pull up begins ("climb"): the one place
// for the sounds of both
function hangState(p, state) {
  p.state = state;
  p.t = 0;
  if (state === "climb") SFX.climb();
  else SFX.catchLedge();
}
// Puts the player where p.hang says, when there is room there. Returns whether
// there was.
function hangPlace(p) {
  const w = G.world,
    h = p.hang,
    x = h.b.x0 + h.ox - h.nx * h.k,
    z = h.b.z0 + h.oz - h.nz * h.k,
    y = h.b.y1 - h.y,
    room = h.k > 0 ? ledgeRoom(w, x, z, y, p.r, h.b.y1) : roomAt(w, x, z, y, p.r, JUMP.body);
  if (y < w.floorAt(x, z) - BLOCK_EPS || !room) return false;
  p.x = x;
  p.z = z;
  p.y = p.topY = y;
  return true;
}
// Lets go of the ledge, if one is held: a fall from rest, with the block's own
// speed. Everything that ends a hang but the climb's end comes through here; a
// state that has already changed is left as it is.
function hangDrop(p) {
  if (!p.hang) return;
  launch(p, 0, 0);
  p.ledgeOff = p.hang;
  p.hang = null;
  p.ledgeCD = JUMP.letGo;
  if (p.state === "hang" || p.state === "climb") {
    p.state = "air";
    p.t = 0;
  }
}
// The block held takes the player with it. What took them out of the two states
// (a close-up, a broken guard) has ended the hang, and so has a place with no room,
// and a stream that started over. One that goes into the ground under a player
// already in over its top sets them down there.
function hangRide(p) {
  const h = p.hang,
    y = p.y;
  if ((p.state !== "hang" && p.state !== "climb") || streamOver(h.b) || !hangPlace(p)) return hangDrop(p);
  const s = h.k > 0 ? setDown(p, h.b, y) : null;
  if (!s) return;
  p.hang = null;
  p.vx = p.vz = 0;
  land(p, s);
}
// A step of hanging or climbing: the stick toward the ledge or a press of Jump
// climbs, the stick away or a press of Dodge lets go. Either ends when the
// room on the ledge goes.
function hangUpdate(p, dt, ix, iz) {
  const h = p.hang,
    top = ledgeTop(p, h);
  if (!top) return hangDrop(p);
  h.t += dt;
  p.yaw = dampAng(p.yaw, Math.atan2(-h.nx, -h.nz), 16, dt);
  if (p.state === "hang") {
    const push = ledgePush(h, ix, iz);
    if (p.buf === "dodge" || push <= -LEDGE.aim) {
      if (p.buf === "dodge") p.buf = null;
      return hangDrop(p);
    }
    if (p.jumpT > 0 || push >= LEDGE.aim) {
      p.jumpT = 0;
      h.up = h.y;
      hangState(p, "climb");
      return;
    }
    hangSag(p, dt);
    return;
  }
  p.t += dt;
  p.jumpT = Math.max(0, p.jumpT - dt);
  if (p.t >= JUMP.climb - 1e-6) {
    p.x = top.x;
    p.z = top.z;
    p.hang = null;
    p.vx = top.b ? blockSpeed(G.world, top.b, "x") : 0;
    p.vz = top.b ? blockSpeed(G.world, top.b, "z") : 0;
    p.topY = top.y;
    land(p, top);
    return;
  }
  // straight up first and then straight in, so that no part of the way is in
  // the block
  const lift = top.over - h.b.y1,
    rise = h.up + lift,
    s = (p.t / JUMP.climb) * (rise + p.r + LEDGE.in_);
  h.y = Math.max(0, rise - s) - lift;
  h.k = Math.max(0, s - rise);
  if (!hangPlace(p)) hangDrop(p);
}
// A body caught with its feet high slides down to the length of its arms, or to
// rest on what is under it. Where that is something to stand on it lets go.
function hangSag(p, dt) {
  const w = G.world,
    h = p.hang,
    low = supportAt(w, p.x, p.z, p.y, p.r - BLOCK_EPS).y;
  h.y = Math.min(h.y + LEDGE.sag * dt, JUMP.reach, h.b.y1 - low);
  if (!hangPlace(p) || (h.y < JUMP.reach - BLOCK_EPS && supportAt(w, p.x, p.z, p.y).y >= p.y - BLOCK_EPS)) hangDrop(p);
}

// ---- height in fights ----
// With the jump off, or the player on the ground at the attacker's level,
// every hit is judged on the flat as ever. Else heights are compared: an
// enemy's attack covers a band of heights from its level (e.lv, 0 unless set;
// its own leap counts as that level), and hits only if the band meets the
// player's body, [p.y, p.y + JUMP.body] (docs/notes/height.md, "Fights").

// Two heights are one level: within BLOCK_EPS. Every comparison of levels asks
// it, never Math.abs by hand
const sameLevel = (a, b) => Math.abs(a - b) <= BLOCK_EPS;
// Whether the heights lo to hi meet the band bot to top: touching counts, with
// BLOCK_EPS to spare. A point is a band with lo and hi the same.
const bandMeets = (lo, hi, bot, top) => lo <= top + BLOCK_EPS && hi >= bot - BLOCK_EPS;
// How far the heights lo to hi are from the band bot to top, 0 where they meet
const bandGap = (lo, hi, bot, top) => Math.max(bot - hi, lo - top, 0);
// The player stands on the ground at level lv
function atLevel(p, lv) {
  return !p.air && sameLevel(p.y, lv);
}
// Whether an enemy's attack reaches the player's height. The band runs up
// atk.ground from the attacker's level for a ground attack, else up its own
// height and 0.2 m. With no attacker atk.lv is the level and atk.r the reach
// up and down from it, every height if not given (the crocodile's ceiling; a
// shot, which shotMeets has judged). A holder always reaches the one it holds.
// hurtPlayer, grabPlayer and rootPlayer ask it before anything else, so a hit
// that passes under gives no perfect dodge.
function atkReaches(e, atk) {
  if (!jumpOn()) return true;
  const p = G.player,
    lv = (e ? e.lv : atk.lv) || 0;
  if (atLevel(p, lv) || (e && p.hold && p.hold.by === e)) return true;
  let lo = lv,
    hi;
  if (atk.ground) hi = lv + atk.ground;
  // a type with no top (none in EDEF has none) is taken as a standing body,
  // never as reaching nothing
  else if (e) hi = lv + (e.def.top ?? JUMP.body) + 0.2;
  else {
    const r = atk.r ?? Infinity;
    lo = lv - r;
    hi = lv + r;
  }
  return lo <= p.y + JUMP.body && hi >= p.y;
}
// Whether a shot, at its height pr.y, meets a body whose feet are at lv and
// whose head is at top: on the flat as ever for a body at the level it was
// fired on (pr.lv), else only where it passes through it
function shotMeets(pr, lv, top) {
  return !jumpOn() || sameLevel(lv, pr.lv || 0) || (pr.y >= lv && pr.y <= top);
}
// The climb of an enemy's shot fired from (x, y, z) at spd, metres a second, to
// the player's middle where they are now; none at a player on the ground at
// its level, lv, so a shot fired there flies level as ever
function shotClimb(lv, x, y, z, spd) {
  const p = G.player;
  if (!jumpOn() || atLevel(p, lv)) return 0;
  return ((p.y + JUMP.body / 2 - y) * spd) / Math.max(1, Math.hypot(p.x - x, p.z - z));
}

// ---- the player's blows and bodies ----
// An enemy's body runs from its level, e.lv, up its top (JUMP.body for a type
// with none), its own leap counted as that level. The player's runs from the
// feet up JUMP.body. Touching counts, as for an enemy's attack.

// Whether an enemy's body meets the heights lo to hi: always with the jump off
function bodyIn(e, lo, hi) {
  if (!jumpOn()) return true;
  const lv = e.lv || 0;
  return lo <= lv + (e.def.top ?? JUMP.body) && hi >= lv;
}
// Whether a blow of the player's, covering lo to hi from the feet, can land on
// e: on one level as on the flat, else where the band meets its body. The
// melee aim, the Execute prompt and Blink's strike ask it too.
function blowReaches(e, lo = -0.3, hi = 2.2) {
  if (!jumpOn()) return true;
  const p = G.player;
  return atLevel(p, e.lv || 0) || bodyIn(e, p.y + lo, p.y + hi);
}
// Whether a burst, mine or cloud on the level lv, reaching r sideways, reaches
// e's height: r up and down, as an enemy's cloud reaches the player
// (atkReaches). Where it stands on the flat is the caller's to ask.
const burstReaches = (e, lv, r) => bodyIn(e, lv - r, lv + r);
// The level a shot of the player's bursts or sticks on where it stops at
// (x, z): with the jump on the one under it, so an orb that runs out in the air
// bursts over where it is; with it off the one it was fired on, as ever
const stopLv = (w, x, z, pr) => (jumpOn() || w.blocks.length ? supportAt(w, x, z, pr.y).y : pr.lv);
// Whether a shot that went from (ox, oy, oz) to where it is now stops: at a
// block in its way, or, with the jump on in any world, under the floor
const shotStops = (w, pr, ox, oy, oz) =>
  (w.blocks.length > 0 && blockRay(w, ox, oy, oz, pr.x, pr.y, pr.z) < 1) ||
  (jumpOn() && pr.y < w.floorAt(pr.x, pr.z));
// Whether a burst with its middle at (x, y, z) sees the middle of e's body: a
// block between shields it, as a wall does (w.los alone in a world without blocks)
function burstSees(x, y, z, e) {
  const w = G.world;
  if (!w.blocks.length) return w.los(x, z, e.x, e.z);
  return sees3(w, x, y, z, e.x, (e.lv || 0) + (e.def.top ?? JUMP.body) / 2, e.z);
}
// The player's eyes over the feet, for what they can see
const EYE_H = 1.6;
// Whether the player's eyes see the middle or the head of a body top high
// standing at (x, z) on the level lv, past walls and blocks (w.los alone in a
// world without blocks)
function eyesSee(x, z, lv, top) {
  const p = G.player,
    w = G.world;
  if (!w.blocks.length) return w.los(p.x, p.z, x, z);
  const y = p.y + EYE_H;
  return sees3(w, p.x, y, p.z, x, lv + top / 2, z) || sees3(w, p.x, y, p.z, x, lv + top - 0.1, z);
}
// Whether the player can see e: the lock and the ranged aim ask it, and cover
// hides from it
const inSight = (e) => eyesSee(e.x, e.z, e.lv || 0, e.def.top ?? JUMP.body);
// A blow asks for more than sight does: from the eyes or the middle of the one who
// strikes to the middle or the head of the other, straight at it or as far to a side
// as BLOW_SIDE of its radius. One clear line is enough, so that what is half out from
// a corner, over a low block or under a slab is still hit. At one whose feet are over
// the eyes the blow is struck from as high as those, so that the ledge it stands on
// does not shield it; that it is in reach is the caller's to ask, and so is the flat
// line, as blocks alone are asked here. None is clear through a wall of blocks or a
// shut door.
const BLOW_SIDE = 0.9;
// a and b are { x, z, r, y, eye, top }, eye and top over the feet at y
function blowPasses(a, b) {
  const w = G.world,
    d = Math.hypot(b.x - a.x, b.z - a.z) || 1,
    sx = ((b.z - a.z) / d) * b.r * BLOW_SIDE,
    sz = ((a.x - b.x) / d) * b.r * BLOW_SIDE;
  for (const from of [Math.max(a.eye, b.y - a.y), a.top / 2])
    for (const to of [b.top / 2, b.top - 0.1])
      for (const k of [0, 1, -1])
        if (blockRay(w, a.x, a.y + from, a.z, b.x + sx * k, b.y + to, b.z + sz * k) === 1) return true;
  return false;
}
const blowPlayer = (p) => ({ x: p.x, z: p.z, r: p.r, y: p.y, eye: EYE_H, top: JUMP.body });
function blowEnemy(e) {
  const top = e.def.top ?? JUMP.body;
  return { x: e.x, z: e.z, r: e.r, y: (e.lv || 0) + (e.y || 0), eye: top * E_EYE, top };
}
// Whether no block is in the way of the player's blow at e, and of e's at the player:
// always, unasked, in a world without blocks
const blowOpen = (e) => !G.world.blocks.length || blowPasses(blowPlayer(G.player), blowEnemy(e));
const swingOpen = (e) => !G.world.blocks.length || blowPasses(blowEnemy(e), blowPlayer(G.player));
// How far ahead a blast of the player's that goes off d metres before them does: short
// of a block that stands higher than their eyes, so never behind a wall or a door
function blastAhead(p, d) {
  const w = G.world,
    y = p.y + EYE_H;
  if (!w.blocks.length) return d;
  const k = blockRay(w, p.x, y, p.z, p.x + Math.sin(p.yaw) * d, y, p.z + Math.cos(p.yaw) * d);
  return k === 1 ? d : Math.max(0, d * k - 0.05);
}
// How high over its level the middle of a burst is
const BLAST_H = 0.8;
// Whether no block stands between two mines, so that a wire can join them and one's
// blast set off the other
const minesOpen = (m, o) =>
  !G.world.blocks.length || blockRay(G.world, m.x, m.lv + BLAST_H, m.z, o.x, o.lv + BLAST_H, o.z) === 1;
// What a shot fired along yaw is aimed at: the lock, else the enemy in sight
// within AIM.far nearest that line and within AIM.cone of it (wide enough for
// a volley's outer arrows), or null
const AIM = { far: 36, cone: 0.4 };
function aimTarget(yaw) {
  const p = G.player;
  if (p.lock && !p.lock.dead) return p.lock;
  let best = null,
    bs = AIM.cone;
  for (const e of G.enemies) {
    if (e.dead || e.state === "fall" || e.hidden || e.safe) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d > AIM.far) continue;
    const a = Math.abs(angDiff(yaw, Math.atan2(e.x - p.x, e.z - p.z)));
    if (a <= bs && inSight(e)) {
      bs = a;
      best = e;
    }
  }
  return best;
}
// The climb, metres a second, of a shot of the player's fired at speed from
// from ({ x, y, z }) along yaw: to the middle of its target, 0 with none or for
// one on the player's level, so that such a shot flies level as ever
function aimSlope(yaw, speed, from) {
  if (!jumpOn()) return 0;
  const p = G.player,
    t = aimTarget(yaw);
  if (!t || atLevel(p, t.lv || 0)) return 0;
  const y = (t.lv || 0) + (t.def.top ?? JUMP.body) / 2;
  return ((y - from.y) * speed) / Math.max(1, Math.hypot(t.x - from.x, t.z - from.z));
}
// Whether the player's body and e's meet in height
const bodiesMeet = (e) => bodyIn(e, G.player.y, G.player.y + JUMP.body);
// How fast a player come down on an enemy's head slides off it, m/s, a first
// guess: 0.1 m a step at 60 a second, so it is never thrown
const BODY_SLIDE = 6;
// The way off e nearest the angle a whose way out, just clear of it on its
// level, has room for the player (walls, the ceiling, blocks), but the way that
// last made no headway (p.slideStuck); null if there is none. Sixteen ways,
// nearest first, so the way kept from step to step does not flicker.
function slideWay(p, e, a, m) {
  const w = G.world,
    lv = e.lv || 0;
  for (let i = 0; i <= 8; i++)
    for (const s of i && i < 8 ? [1, -1] : [1]) {
      const b = a + (s * i * PI) / 8;
      if (p.slideStuck !== null && Math.abs(angDiff(b, p.slideStuck)) < 0.2) continue;
      if (roomAt(w, e.x + Math.sin(b) * (m + 0.05), e.z + Math.cos(b) * (m + 0.05), lv, p.r, JUMP.body)) return b;
    }
  return null;
}
// The push that takes the player out of e, whose bodies meet: (dx, dz) from e
// to them, d its length, m the sum of the radii. A player who came down on its
// head (their feet over it at the last separate, p.sepY) slides off at
// BODY_SLIDE, straight out from its middle (the way they face away from if
// right over it), or the nearest way with room if a wall or a block is there
// (slideWay); that goes on, on the ground too, until they are clear of it.
// Else null: the push of the flat, and so too with no way out. Returns
// { x, z }, the player's share alone.
function slidePush(p, e, dx, dz, d, m, dt) {
  if (!jumpOn()) return null;
  if (p.slide !== e) {
    if (p.sepY < (e.lv || 0) + (e.def.top ?? JUMP.body) - BLOCK_EPS) return null;
    p.slide = e;
    p.slideStuck = null;
  }
  const b = slideWay(p, e, d > 1e-3 ? Math.atan2(dx, dz) : p.yaw + PI, m);
  if (b === null) return null;
  // how far along b takes them clear: |(dx, dz) + t (sin b, cos b)| = m
  const u = dx * Math.sin(b) + dz * Math.cos(b),
    k = Math.min(-u + Math.sqrt(Math.max(0, u * u - d * d + m * m)), BODY_SLIDE * dt);
  return { x: Math.sin(b) * k, z: Math.cos(b) * k };
}

// ---- enemies on their level ----
// An enemy keeps to its level, e.lv (makeEnemy): it walks, routes and is
// pushed on the ground there (levelOf), which a block standing on it is not
// part of, so it goes round one and never off an edge. What it sees is in
// three dimensions. With no blocks its level is the world itself, and all is
// as it ever was (docs/notes/height.md, "Enemies on their level").

// The ground e moves on
const eWorld = (e) => levelOf(G.world, e.lv || 0);
// Whether e sleeps at its post behind its shut door, where nothing moves it: its level
// is not asked for then, as each door that opens has them all made again (doorWake)
const dozing = (e) => !!e.door && !e.aware && e.state === "idle" && !e.yank && doorShut(e.door);
// An enemy's eyes, as a share of its height over its feet, and the player's
// chest over theirs, which it looks for: first guesses
const E_EYE = 0.85,
  CHEST_H = 1.3;
// Whether e sees the player: no wall on the flat and no block between its eyes
// and the player's chest (w.los alone in a world without blocks)
function eSees(e) {
  const p = G.player,
    w = G.world;
  if (!w.blocks.length) return w.los(e.x, e.z, p.x, p.z);
  const y = (e.lv || 0) + (e.y || 0) + (e.def.top ?? JUMP.body) * E_EYE;
  return sees3(w, e.x, y, e.z, p.x, p.y + CHEST_H, p.z);
}
// The furthest point toward (x, z), on the straight line from e, that e can
// stand on at its level, as { x, z }: (x, z) itself with no blocks. A light
// grapple's yank asks it, so a pull never takes an enemy off an edge.
function levelReach(e, x, z) {
  const L = eWorld(e);
  if (L === G.world) return { x, z };
  const d = Math.hypot(x - e.x, z - e.z),
    n = Math.ceil(d / 0.1);
  let to = { x: e.x, z: e.z };
  for (let i = 1; i <= n; i++) {
    const qx = e.x + ((x - e.x) * i) / n,
      qz = e.z + ((z - e.z) * i) / n;
    if (L.fieldAt(qx, qz) < e.r) break;
    to = { x: qx, z: qz };
  }
  return to;
}
// The backstop, after e is pushed onto its level (separate): one that stands
// on its ground there is remembered (onX, onZ); one so far off it that the
// level's field no longer pulls it back (-LEVEL_OUT) goes back there
function levelKeep(e, L) {
  const f = L.fieldAt(e.x, e.z);
  if (f >= 0) {
    e.onX = e.x;
    e.onZ = e.z;
  } else if (f <= -LEVEL_OUT + 0.01) {
    e.x = e.onX;
    e.z = e.onZ;
    e.kx = e.kz = 0;
  }
}
// The longest reach of e's attacks, 0 for one that has none
function reachOf(e) {
  let r = 0;
  for (const k in e.def.atks) r = Math.max(r, e.def.atks[k].reach || 0);
  return r;
}
// Whether e could reach the player: its swing's band meets their body
// (atkReaches), and they are within its reach of ground it can stand on
const canReach = (e) => atkReaches(e, {}) && eWorld(e).fieldAt(G.player.x, G.player.z) >= e.r - reachOf(e);

// ---- cover: no sniping from a ledge ----
// A regular enemy that hunts, has no ranged attack and has not been able to
// reach the player for COVER.after seconds (e.nrT, which does not count while
// the player is in the air) breaks off: state "cover", to the nearest spot of
// its level within COVER.look that the player cannot see, or with none the
// one furthest from them. It comes back to the chase the moment it can reach
// them, and gives up its hunt after COVER.stay. Seconds and metres, first
// guesses but the design's 3 and 8.
const COVER = { after: 3, stay: 8, look: 14 };
// Whether e ever takes cover: in a world of blocks with the jump on (a height
// check, as every other), never a boss, the dummy, a ranged type or one bound
// to its footing
const coverable = (e) =>
  jumpOn() && G.world.blocks.length > 0 && !e.def.boss && !e.def.dummy && !e.def.ranged && !bound(e);
// The states an enemy that hunts breaks off from: the chase, the search, and
// an attack wound up or done, which could not reach anyway
const COVER_FROM = { chase: 1, search: 1, wind: 1, rec: 1 };
// Each step, before e's state's own: counts the time out of reach, and sends
// one that hunts to cover once it is long enough
function coverTick(e, dt) {
  const p = G.player;
  if (canReach(e)) e.nrT = 0;
  else if (e.aware && !p.air) e.nrT += dt;
  if (e.nrT >= COVER.after && COVER_FROM[e.state] && p.state !== "dead") {
    e.state = "cover";
    e.t = 0;
    e.atk = null;
    e.token = false;
    e.plan = null;
    e.route = null;
    e.fails = 0;
    e.cov = null;
    e.ct = 0;
  }
}
// The spot e takes cover at: { x, z, seen, px, pz }, a point of its level's
// grid that a body its size can walk to from where it is, within COVER.look:
// the nearest the player's eyes cannot see, else the one furthest from the
// player (seen true). px, pz are where the player was.
function coverSpot(e) {
  const p = G.player,
    w = G.world,
    L = eWorld(e),
    lv = e.lv || 0,
    top = e.def.top ?? JUMP.body,
    need = e.r + 0.25,
    n = Math.ceil(COVER.look),
    S = 2 * n + 1,
    ci = Math.round(e.x - w.minX),
    cj = Math.round(e.z - w.minZ),
    ok = new Uint8Array(S * S),
    pt = (a) => ({ x: ci + (a % S) - n + w.minX, z: cj + ((a / S) | 0) - n + w.minZ });
  for (let b = 0; b < S; b++)
    for (let a = 0; a < S; a++) {
      const i = ci + a - n,
        j = cj + b - n;
      if (i < 0 || j < 0 || i > w.W || j > w.H) continue;
      const x = i + w.minX,
        z = j + w.minZ;
      ok[b * S + a] = Math.hypot(x - e.x, z - e.z) <= COVER.look && L.fieldAt(x, z) >= need ? 1 : 0;
    }
  // from the nearest point it can stand on, as a route starts, over every way
  // but a diagonal past a corner
  let start = -1,
    sd = 2.5;
  for (let b = n - 2; b <= n + 2; b++)
    for (let a = n - 2; a <= n + 2; a++) {
      const q = pt(b * S + a),
        dd = Math.hypot(q.x - e.x, q.z - e.z);
      if (ok[b * S + a] && dd < sd) {
        sd = dd;
        start = b * S + a;
      }
    }
  const here = { x: e.x, z: e.z, seen: true, px: p.x, pz: p.z };
  if (start < 0) return here;
  const seen = new Uint8Array(S * S),
    got = [start];
  seen[start] = 1;
  for (let h = 0; h < got.length; h++) {
    const k = got[h],
      a = k % S,
      b = (k / S) | 0;
    for (let db = -1; db <= 1; db++)
      for (let da = -1; da <= 1; da++) {
        const a2 = a + da,
          b2 = b + db,
          k2 = b2 * S + a2;
        if ((!da && !db) || a2 < 0 || b2 < 0 || a2 >= S || b2 >= S || seen[k2] || !ok[k2]) continue;
        if (da && db && (!ok[b * S + a2] || !ok[b2 * S + a])) continue;
        seen[k2] = 1;
        got.push(k2);
      }
  }
  const pts = got.map(pt);
  for (const q of pts) q.d = Math.hypot(q.x - e.x, q.z - e.z);
  pts.sort((u, v) => u.d - v.d);
  for (const q of pts) if (!eyesSee(q.x, q.z, lv, top)) return { x: q.x, z: q.z, seen: false, px: p.x, pz: p.z };
  let far = pts[0];
  for (const q of pts) if (Math.hypot(q.x - p.x, q.z - p.z) > Math.hypot(far.x - p.x, far.z - p.z)) far = q;
  return { x: far.x, z: far.z, seen: true, px: p.x, pz: p.z };
}
// How often, seconds, an enemy in cover asks whether its spot still hides it,
// and how far the player must have moved for one with nowhere to hide to look
// again: first guesses
const COVER_ASK = 0.5,
  COVER_MOVED = 2;
// The state "cover": back to the chase once e can reach the player (coverTick
// has just asked), home after COVER.stay, and else to its spot, a new one when
// the player can see the old (or has moved, if it had nowhere to hide). Every
// move is through walkRoute, and so eStep.
function coverUpdate(e, dt, spd) {
  const p = G.player,
    d = e.def;
  e.t += dt;
  if (huntOver(e) || e.t >= COVER.stay) return giveUp(e);
  if (e.nrT === 0) {
    e.state = "chase";
    e.route = null;
    e.t = 0;
    return;
  }
  e.ct -= dt;
  const c = e.cov,
    stale =
      !c ||
      (e.ct <= 0 &&
        (c.seen ? Math.hypot(p.x - c.px, p.z - c.pz) > COVER_MOVED : eyesSee(c.x, c.z, e.lv || 0, d.top ?? JUMP.body)));
  // asked again every COVER_ASK, each foe a quarter of it later than the one
  // before it in the list, so foes that hid together do not search in one step
  if (e.ct <= 0) e.ct = COVER_ASK * (1 + (G.enemies.indexOf(e) % 4) / 4);
  if (stale) {
    e.cov = coverSpot(e);
    e.route = null;
  }
  const q = e.cov;
  if (Math.hypot(q.x - e.x, q.z - e.z) > 0.6) {
    if (!e.route && !setRoute(e, q.x, q.z)) return;
    if (walkRoute(e, d.speed * spd, dt)) e.route = null;
  } else e.yaw = turnTo(e.yaw, Math.atan2(p.x - e.x, p.z - e.z), d.turn * dt);
}

// ---- the classes' own moves among blocks ----
// Those that slide along the ground (Rush, Leap Shot's spring back, an
// execution's step in) stop where the ground at the player's level does, as a
// lunge does, and at a block. Those that place the player elsewhere (Blink,
// Grapple, the rifts) end on ground with room to stand, at the player's level
// or their target's, may cross a gap to get there, and never go through a
// block; with nowhere to end they refuse and spend nothing. In a world without
// blocks each is as it ever was (docs/notes/height.md, "Classes' moves").

// Whether a body with its feet at y goes straight on the flat from (ax, az) to
// (bx, bz) through no block: a line just over a lip (JUMP.step), one at its
// middle and one under its head. Always in a world without blocks.
function bodyPasses(w, ax, az, bx, bz, y) {
  if (!w.blocks.length) return true;
  for (const h of [JUMP.step + 0.02, JUMP.body / 2, JUMP.body - 0.02])
    if (blockRay(w, ax, y + h, az, bx, y + h, bz) < 1) return false;
  return true;
}
// The furthest point toward (x, z), on the straight line from the player, that
// they walk to at their level: short of a block that is a wall to them, and no
// further than the ground goes (a lip of JUMP.step is no edge), within a part
// of PART. (x, z) itself in a world without blocks. An execution's step in asks
// it; the move itself is not walked, so it must not leave the line.
function groundReach(p, x, z) {
  const w = G.world;
  if (!w.blocks.length) return { x, z };
  const dx = x - p.x,
    dz = z - p.z,
    n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / PART),
    o = { x: p.x, z: p.z, y: p.y, r: p.r };
  let to = { x: p.x, z: p.z };
  for (let i = 1; i <= n; i++) {
    o.x = p.x + (dx * i) / n;
    o.z = p.z + (dz * i) / n;
    if (!blockFree(w, o, p.r, o.y, JUMP.body, JUMP.step)) break;
    const s = footing(w, o);
    if (!s) break;
    o.y = s.y;
    to = { x: o.x, z: o.z };
  }
  return to;
}
// Puts the player's feet on the ground at y where they now are, at rest: the
// end of a move that placed them (Blink, Grapple)
function standHere(p, y) {
  heightClear(p, y);
  p.on = supportAt(G.world, p.x, p.z, y).b;
}
// Whether a column of room for the player stands at (x, z) from lo to hi:
// clear of blocks (a top at lo is what the feet are on) and under the ceiling
function colClear(w, x, z, lo, hi, r) {
  return blockFree(w, { x, z }, r, lo, hi - lo, 0) && w.ceilAt(x, z) >= hi - BLOCK_EPS;
}
// Whether the player can stand at (x, z) on the level lv beside e, and get
// there from it: Blink's spot by its target
function besideClear(e, x, z, lv) {
  const w = G.world;
  return standAt(w, x, z, lv, G.player.r) && bodyPasses(w, e.x, e.z, x, z, lv);
}
// Where a grapple reels the player to by e, along a (their way to it), gap
// short of its middle, as { x, z, y }. Among blocks: on e's level, as far from
// it as gap or as near as the two bodies allow, where they can stand and the
// reel has its way there (reelClear); else null. With no blocks, gap short of
// it at the player's own height, as ever.
function reelTo(e, a, gap) {
  const p = G.player,
    w = G.world,
    sx = Math.sin(a),
    sz = Math.cos(a);
  if (!w.blocks.length) return { x: e.x - sx * gap, z: e.z - sz * gap, y: p.y };
  const lv = e.lv || 0;
  for (let d = gap; d >= e.r + p.r + 0.05; d -= 0.1) {
    const x = e.x - sx * d,
      z = e.z - sz * d;
    if (standAt(w, x, z, lv, p.r) && reelClear(p, x, z, lv)) return { x, z, y: lv };
  }
  return null;
}
// A reel's way among blocks: straight up, if the end is higher, then across at
// the higher of the two heights, then down. Whether the body has room all the
// way to (x, z) with its feet at y.
function reelClear(p, x, z, y) {
  const w = G.world,
    hi = Math.max(p.y, y),
    n = Math.max(1, Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.2));
  if (!colClear(w, p.x, p.z, p.y, hi + JUMP.body, p.r) || !colClear(w, x, z, y, hi + JUMP.body, p.r)) return false;
  for (let i = 1; i < n; i++) {
    const qx = p.x + ((x - p.x) * i) / n,
      qz = p.z + ((z - p.z) * i) / n;
    if (!colClear(w, qx, qz, hi, hi + JUMP.body, p.r)) return false;
  }
  return true;
}
// A step of the reel among blocks, u of the way (0 to 1) by time along reelClear's
// way from g0, where it began, to (gx, gy, gz); at its end the feet are on the
// ground there
function reelStep(p, u) {
  const g = p.g0,
    hi = Math.max(g.y, p.gy),
    up = hi - g.y,
    across = Math.hypot(p.gx - g.x, p.gz - g.z),
    s = u * (up + across + hi - p.gy);
  if (u >= 1) {
    p.x = p.gx;
    p.z = p.gz;
    standHere(p, p.gy);
    return;
  }
  // on the way, nothing carries them
  p.on = null;
  if (s <= up) {
    p.x = g.x;
    p.z = g.z;
    p.y = g.y + s;
  } else if (s <= up + across) {
    const k = (s - up) / Math.max(across, 1e-9);
    p.x = lerp(g.x, p.gx, k);
    p.z = lerp(g.z, p.gz, k);
    p.y = hi;
  } else {
    p.x = p.gx;
    p.z = p.gz;
    p.y = hi - (s - up - across);
  }
}
