// ---------- the air moves, seen: the poses on a wall and a rope, the ropes, the pad's flash ----------
// docs/notes/height.md ("What is seen and heard") and rendering.md. Page code: the
// co-op host copy never holds it, and no core file may call a name declared here.
// Nothing is drawn at a fixed height: a pose adds bodyY(p), a rope hangs from its own
// top and the pad's ring lies on the top the pad was launched from.

// ---- the poses (block figures) ----
// Both go over the class's own arms, which posePlayer has set. The rigged Tanker
// follows them on its fallback, as on a ledge (RIG_FALLBACK, characters.md).
// First guesses, metres and radians.
const WALLPOSE = {
  lean: 0.22, // the body rolled out from the wall
  flush: 0.06, // the body's nearest point from the wall
  hand: 0.03, // the near hand's distance from it
  in_: 0.12, // seconds to come into the pose from the catch
  stride: 2.1, // radians of the legs' swing a metre run, as the ground's walk
};
const ROPEPOSE = {
  tilt: 0.22, // the body's lean along the swing, a share of the rope's angle
  grip: 0.035, // how far each hand is from the rope's line
  trail: 0.04, // how far the legs trail back, radians per m/s along the swing
  swing: 0.5, // how far they swing forward with the rope's angle, a share of it
  fwd: 0.05, // how far short of straight up the arms are, forward
};

// On a runnable wall: rolled out from it, with the near side in to it and the near
// arm up on it, the legs running as fast as the run goes and the far arm swinging
// against them. Which side the wall is on comes from the run's way and the face's
// normal.
function wallPose(f, p) {
  const r = p.wall,
    o = f.o,
    sc = f.root.s[1],
    // 1 when the wall is on the right of the run
    side = r.nx * r.tz - r.nz * r.tx > 0 ? 1 : -1,
    k = smooth(r.t / WALLPOSE.in_),
    phi = WALLPOSE.lean * k,
    cs = Math.cos(phi),
    sn = Math.sin(phi),
    ph = r.t * r.s * WALLPOSE.stride,
    s = Math.sin(ph) * 0.9,
    near = side > 0 ? f.armR : f.armL,
    far = side > 0 ? f.armL : f.armR;
  f.ledge = null;
  f.legR.r[0] = s;
  f.legL.r[0] = -s;
  f.hips.p[1] = o.leg - 0.06 + Math.abs(Math.cos(ph)) * 0.05;
  f.chest.r[0] = 0.12;
  f.chest.r[1] = f.chest.r[2] = 0;
  f.headN.r[0] = 0;
  if (f.cape) f.cape.r[0] = 0.8;
  // the far arm against its own leg
  far.r[0] = (far === f.armR ? -s : s) * 0.9 - 0.3;
  // rolled so that the head is out from the wall, and let in to it by the gap
  // the body's nearest point (the torso's bottom corner or a foot) would leave
  const shoulder = f.hips.p[1] + o.th * 0.93 * Math.cos(0.12),
    a = o.w / 2 + o.aw * 0.55,
    nearest = Math.max((o.w * 0.27 + o.lw / 2) * cs, (o.w / 2) * cs - f.hips.p[1] * sn) * sc,
    shift = Math.max(0, p.r - nearest - WALLPOSE.flush) * k;
  f.root.r[2] = -side * phi;
  f.root.p[0] -= r.nx * shift;
  f.root.p[2] -= r.nz * shift;
  // the near arm, up and over to the wall: the hand reaches it from the shoulder,
  // which the roll has moved
  const dist = p.r - shift - sc * (a * cs - shoulder * sn),
    up = PI - Math.asin(clamp((dist - WALLPOSE.hand) / (sc * o.al), -1, 1));
  near.r[0] = lerp(near.r[0], 0, k);
  near.r[1] = 0;
  near.r[2] = lerp(near.r[2], -side * (up - phi), k);
}

// The way a figure on a rope is drawn facing: along the swing's plane, toward
// whichever end the player already faces
function ropeYaw(p) {
  const r = p.rope,
    dx = r.x - r.r.x,
    dz = r.z - r.r.z,
    off = Math.hypot(dx, dz);
  if (off <= 0.05) return p.yaw;
  let a = Math.atan2(dx, dz);
  if (Math.abs(angDiff(p.yaw, a)) > PI / 2) a += PI;
  return p.yaw + angDiff(p.yaw, a) * smooth((off - 0.05) / 0.3);
}
// On a rope: both hands up on it, the body hanging from them and leaning along the
// swing, turned to face along it, the legs forward as the rope swings out and
// trailing at speed. The hands are where the rope's hands are, whatever the class's
// arms, so the figure is placed by them. The arms go straight up in the plane of
// the swing, as on a ledge, so that a weapon in the hand points back over the head.
function ropePose(f, p) {
  const r = p.rope,
    o = f.o,
    sc = f.root.s[1],
    yaw = ropeYaw(p),
    sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    // the rope's angle along the way faced, and the speed that way
    af = Math.atan2((r.x - r.r.x) * sy + (r.z - r.r.z) * cy, r.r.y - r.y),
    vf = r.vx * sy + r.vz * cy,
    tau = -clamp(ROPEPOSE.tilt * af, -0.3, 0.3),
    // each arm in to the rope's line over the shoulders, then up and a little forward
    zeta = Math.asin(clamp((o.w / 2 + o.aw * 0.55 - ROPEPOSE.grip) / o.al, -1, 1)),
    // the hands' height over the feet
    hh = (o.leg + o.th * 0.93 + o.al * Math.cos(zeta) * Math.cos(ROPEPOSE.fwd)) * sc;
  f.ledge = null;
  f.hips.p[1] = o.leg;
  f.chest.r[0] = f.chest.r[1] = f.chest.r[2] = 0;
  f.headN.r[0] = -0.25;
  for (const q of [f.armR.r, f.armL.r]) {
    q[0] = -(PI - ROPEPOSE.fwd);
    q[1] = 0;
  }
  f.armR.r[2] = zeta;
  f.armL.r[2] = -zeta;
  f.legR.r[0] = -ROPEPOSE.swing * af + ROPEPOSE.trail * vf + 0.15;
  f.legL.r[0] = -ROPEPOSE.swing * af + ROPEPOSE.trail * vf - 0.1;
  if (f.cape) f.cape.r[0] = clamp(0.4 + 0.08 * vf, 0, 1.4);
  // the body hangs from the hands: turned about them by tau
  f.root.r[0] = tau;
  f.root.r[1] = yaw;
  f.root.r[2] = 0;
  f.root.p[0] = p.x - hh * Math.sin(tau) * sy;
  f.root.p[1] = bodyY(p) + ROPE.hands - hh * Math.cos(tau);
  f.root.p[2] = p.z - hh * Math.sin(tau) * cy;
}

// ---- the ropes ----
// Each is a column of thin boxes from its top to its end. Free, it hangs with a
// small sway, for looks alone and the same for everyone. Held, it is the straight
// line from its top to the hands, eased into when caught and out of when let go,
// and bends there: what is left of it hangs plumb from the hands in front of the
// body, not through it.
const ROPE_LOOK = {
  w: 0.07, // thickness
  seg: 0.5, // length of a segment, about
  col: hexc(0xb08d57),
  sway: 0.05, // how far a free end swings, a share of the length
  in_: 12, // how fast the held line is taken, per second
  out: 3, // and let go of
  tail: 0.3, // how far in front of the body the rest hangs from the hands
};
// Per rope: its segments, how much of the held shape it draws now, that shape (the
// line's way, where the hands are along it and which way the tail lies) and the
// clock it was last drawn at
const ROPE_DRAW = new WeakMap();
function drawRopes() {
  const w = G.world;
  if (!w.ropes.length) return;
  const p = G.player,
    held = p && p.state === "rope" && p.rope ? p.rope : null;
  for (const r of w.ropes) {
    if (!towerNear(r) || !R.boxVisible([r.x - r.len, r.y - r.len, r.z - r.len, r.x + r.len, r.y, r.z + r.len])) continue;
    // the segments, and a vertex at the hands
    const n = Math.max(2, Math.ceil(r.len / ROPE_LOOK.seg));
    let d = ROPE_DRAW.get(r);
    if (!d) {
      d = { nodes: [], k: 0, dx: 0, dy: -1, dz: 0, hd: r.len / 2, fx: 0, fz: 0, t: G.t };
      for (let i = 0; i <= n; i++) d.nodes.push(part("box", ROPE_LOOK.col, ROPE_LOOK.w, 1, ROPE_LOOK.w));
      ROPE_DRAW.set(r, d);
    }
    const dt = clamp(G.t - d.t, 0, 0.1);
    d.t = G.t;
    if (held && held.r === r && held.d > 1e-6) {
      d.dx = (held.x - r.x) / held.d;
      d.dy = (held.y - r.y) / held.d;
      d.dz = (held.z - r.z) / held.d;
      d.hd = held.d;
      d.fx = Math.sin(ropeYaw(p));
      d.fz = Math.cos(ropeYaw(p));
      d.k = damp(d.k, 1, ROPE_LOOK.in_, dt);
    } else d.k = d.k < 0.001 ? 0 : damp(d.k, 0, ROPE_LOOK.out, dt);
    // the sway at rest, a bend that grows toward the end
    const sx = ROPE_LOOK.sway * Math.sin(G.t * 1.3 + r.x * 1.7 + r.z * 0.9),
      sz = ROPE_LOOK.sway * Math.sin(G.t * 1.1 + r.z * 1.3 + 2.1),
      // the held shape at u from the top: the line to the hands, then plumb from
      // them and out in front
      hx = r.x + d.dx * d.hd,
      hy = r.y + d.dy * d.hd,
      hz = r.z + d.dz * d.hd,
      at = (u) => {
        const t = Math.max(0, u - d.hd),
          out = ROPE_LOOK.tail * sat(t / 0.5);
        return [
          lerp(r.x + (sx * u * u) / r.len, u < d.hd ? r.x + d.dx * u : hx + d.fx * out, d.k),
          lerp(r.y - u, u < d.hd ? r.y + d.dy * u : hy - t, d.k),
          lerp(r.z + (sz * u * u) / r.len, u < d.hd ? r.z + d.dz * u : hz + d.fz * out, d.k),
        ];
      },
      // evenly, and once more at the hands
      us = Array.from({ length: n }, (_, i) => (r.len * (i + 1)) / n);
    us.push(Math.min(d.hd, r.len));
    us.sort((a, b) => a - b);
    let a = at(0);
    us.forEach((u, i) => {
      const b = at(u),
        v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        len = Math.hypot(v[0], v[1], v[2]),
        q = d.nodes[i];
      if (len < 1e-6) return;
      // the box lies along its local Y: turned about X, then Y, to the segment's way
      q.p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      q.r = [Math.atan2(Math.hypot(v[0], v[2]), v[1]), Math.atan2(v[0], v[2]), 0];
      q.s = [ROPE_LOOK.w, len + 0.02, ROPE_LOOK.w];
      R.drawNode(q);
      a = b;
    });
  }
}

// ---- the pad's flash ----
// A ring of light spreading over the top of the pad that threw the player, at the
// height it was thrown from (p.padFx, set by padLaunch), for as long as that lasts
// (JUMPPAD.fxT, core's, so the timer and the spread are one length).
const PADFX = { r0: 0.3, r1: 1.6, col: [0.25, 1, 0.65] };
function drawPadFx() {
  const p = G.player,
    f = p && p.padFx;
  if (!f) return;
  const k = 1 - sat(f.t / JUMPPAD.fxT),
    fade = 1 - k,
    r = lerp(PADFX.r0, PADFX.r1, Math.sqrt(k)),
    [cr, cg, cb] = PADFX.col;
  R.ring(f.x, f.y + 0.06, f.z, r - 0.14, r, cr, cg, cb, 0.9 * fade);
  R.ring(f.x, f.y + 0.06, f.z, r * 0.55 - 0.08, r * 0.55, cr, cg, cb, 0.6 * fade);
  R.flat(f.x, f.y + 0.05, f.z, 0.9, cr * 0.5, cg * 0.5, cb * 0.5, 0.6 * fade);
}
