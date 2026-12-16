// ---------- the obstacle pieces, drawn ----------
// docs/notes/height.md ("Obstacle pieces") and rendering.md. Page code: the co-op
// host copy never holds it, and no core file may call a name declared here. What
// shakes and glows here is drawing alone: the block itself is where its clock says.

// Every number a first guess. Each danger has a look of its own that holds in every
// world. A stone set off shakes by shake metres until it goes,
// and is drawn in its hot colours with glowing cracks from then until cool seconds
// after it fell. A door is wood with a brass handle on each side, in a pale frame
// that stands where it was once it is down.
const STONE_LOOK = {
    ...BLOCK_LOOK,
    edge: hexc(0xff8a2a),
    glow: 0.75,
    // darker than the stone was, so that the cracks stand out
    top: hexc(0x6e6460),
    shake: 0.04,
    cool: 1.2,
    crack: hexc(0xff6a1a),
    crackGlow: 1,
    wide: 0.07,
    light: [1, 0.42, 0.1],
  },
  DOOR_LOOK = {
    ...BLOCK_LOOK,
    side: hexc(0x8a5430),
    sideZ: hexc(0x7a4828),
    frame: hexc(0xd8cdb4),
    frameW: 0.16,
    out: 0.07,
    brass: hexc(0xffc94a),
    brassGlow: 0.5,
  },
  // what goes by as a stream is dark plates, its rim and the chevrons on every side but
  // under it pale, out metres off the plates and as many as are nearest to cell metres
  // each. They point the way it goes: on its front down, as a mark on the ground that
  // comes at one does to the eye, and on its back up
  STREAM_LOOK = {
    ...BLOCK_LOOK,
    edge: hexc(0xdfe9f2),
    glow: 0.5,
    top: hexc(0x1c222c),
    side: hexc(0x1c222c),
    sideZ: hexc(0x171c25),
    under: hexc(0x10141a),
    mark: hexc(0xdfe9f2),
    markGlow: 0.5,
    cell: [2.5, 1.5],
    out: 0.02,
  },
  // what hits is red-hot metal: teeth that glow to their points (tooth metres apart
  // round the blade, as deep as root leaves of its radius), on a dark body. A long
  // one is made of rings of teeth at most ring metres wide, each turned half a tooth
  // from the next, with gap of its width bare between them. It turns at spin radians
  // a second.
  BLADE_LOOK = {
    tooth: 0.5,
    root: 0.66,
    ring: 0.5,
    gap: 0.3,
    hub: 0.3,
    spin: 9,
    body: hexc(0x2c2226),
    face: hexc(0x4a3034),
    hot: hexc(0x7a1c12),
    tip: hexc(0xff4a18),
    hotGlow: 0.3,
    tipGlow: 0.9,
    light: [1, 0.3, 0.08],
  },
  // a gun's barrel of sides faces: along it from the muzzle back, [metres back, radius,
  // red-hot] for a cannon, an arrow's being small of that size. bore is the hole's
  // radius. The flash grows to flash metres. A cannon's ball is ball metres across.
  GUN_LOOK = {
    sides: 14,
    barrel: [
      [0, 0.6, true],
      [0.18, 0.6, true],
      [0.18, 0.5, false],
      [1.1, 0.58, false],
      [1.35, 0.36, false],
    ],
    bore: 0.46,
    small: 0.4,
    hole: hexc(0x0c0809),
    flash: 1.1,
    light: [1, 0.5, 0.14],
    ball: 0.86,
    iron: hexc(0x5a1a10),
    ember: [0.55, 0.1, 0.02],
  },
  // wind is pale streaks: one to each per cubic metres of its box, least to most of
  // them, each as long as len seconds of their own speed and wide across, dim while the
  // gust is only on its way
  WIND_LOOK = { per: 5, least: 14, most: 70, speed: 8, len: [0.12, 0.4], wide: 0.035, c: [0.62, 0.8, 1], dim: 0.55, fade: 1 },
  // lava is a glowing sheet under plates of dark crust of sides corners, one to each
  // square of tile metres but for the share open, every other row half a plate along, each
  // corner from in to out of a plate's half size from its middle. A share warm of them
  // is still red. It heaves by heave metres, and embers sparks rise from it, each rise
  // metres in life seconds.
  LAVA_LOOK = {
    tile: 2,
    sides: 7,
    in: 0.72,
    out: 1.12,
    open: 0.07,
    warm: 0.22,
    over: 0.04,
    heave: 0.03,
    hot: hexc(0xff3e0a),
    hotGlow: 0.75,
    crust: [hexc(0x35201c), hexc(0x281917)],
    red: hexc(0x7a2410),
    redGlow: 0.35,
    side: hexc(0x2c2422),
    embers: 14,
    rise: 1.6,
    life: 3,
    light: [1, 0.45, 0.12],
  },
  // a doorway to another world is a frame of pale blue stone, high by wide metres
  // inside, with the hall's portals' glow in it, and no leaf or handle
  WAY_LOOK = { wide: 2.5, high: 3.4, post: 0.34, deep: 0.5, stone: hexc(0x7688a6), trim: hexc(0x66d9ff), trimGlow: 0.8, light: [0.3, 0.75, 1] };
// A plain box of one colour into a meshSink, all MAT.BLOCK, its faces going round
// anticlockwise seen from outside as blockFaces's do
function boxFaces(sink, { x0, x1, y0, y1, z0, z1 }, col, glow = 0) {
  const quad = (a, b, c, d) => {
    sink.tri(a, b, c, col, glow, MAT.BLOCK);
    sink.tri(a, c, d, col, glow, MAT.BLOCK);
  };
  quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]);
  quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
}

// ---- stones ----
// How hot a falling stone is drawn, 0 (as any other block) to 1: from the moment it
// is set off until it has cooled, down where it fell to
function stoneHot(b) {
  if (!b.mv || b.mv.kind !== "fall" || b.began === null) return 0;
  const u = G.world.blockT - b.began,
    { shake } = FALLER;
  return u < shake ? 0.4 + (0.6 * u) / shake : sat(1 - (u - shake) / STONE_LOOK.cool);
}
// The hot look of the stone b, at the place it was given: its own faces in the hot
// colours, and cracks over its top from the middle out, each bent once
function stoneMesh(b) {
  const K = STONE_LOOK,
    g = blockGiven(b),
    sink = meshSink(),
    y = g.y1 + 0.01,
    mx = (g.x0 + g.x1) / 2,
    mz = (g.z0 + g.z1) / 2,
    rx = (g.x1 - g.x0) / 2,
    rz = (g.z1 - g.z0) / 2,
    // from p to q on the top, wide at p and a point at q
    crack = (p, q, w0, w1) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        nx = (q[1] - p[1]) / l,
        nz = -(q[0] - p[0]) / l,
        at = (o, w) => [o[0] + nx * w, y, o[1] + nz * w];
      sink.tri(at(p, w0), at(p, -w0), at(q, -w1), K.crack, K.crackGlow, MAT.BLOCK);
      sink.tri(at(p, w0), at(q, -w1), at(q, w1), K.crack, K.crackGlow, MAT.BLOCK);
    };
  blockFaces(sink, g, K);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3 * Math.sin(i * 5.1),
      c = a + (i % 2 ? 0.45 : -0.45),
      m = [mx + Math.sin(a) * rx * 0.45, mz + Math.cos(a) * rz * 0.45],
      e = [mx + clamp(Math.sin(c) * 1.1, -0.95, 0.95) * rx, mz + clamp(Math.cos(c) * 1.1, -0.95, 0.95) * rz];
    crack([mx, mz], m, K.wide, K.wide * 0.8);
    crack(m, e, K.wide * 0.8, 0.01);
  }
  return sinkMesh(sink);
}

// ---- streams ----
// A block that goes as a stream into a meshSink, at the place it was given: its faces in
// STREAM_LOOK, and the chevrons that point the way it goes
function streamFaces(sink, b) {
  const K = STREAM_LOOK,
    g = blockGiven(b),
    size = [g.x1 - g.x0, g.y1 - g.y0, g.z1 - g.z0],
    mid = [(g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, (g.z0 + g.z1) / 2],
    s = Math.sign(b.mv.len),
    way = b.mv.ax === "x" ? [s, 0, 0] : [0, 0, s],
    side = [way[2], 0, -way[0]],
    up = [0, 1, 0],
    neg = (v) => v.map((q) => -q),
    long = (v) => Math.abs(v[0] * size[0] + v[1] * size[1] + v[2] * size[2]),
    // chevrons over the face that looks along n, each pointing along p
    marks = (n, p) => {
      // with q as right and p as up, one who looks at the face sees it unmirrored
      const q = [p[1] * n[2] - p[2] * n[1], p[2] * n[0] - p[0] * n[2], p[0] * n[1] - p[1] * n[0]],
        w = long(q) - 2 * K.rim,
        h = long(p) - 2 * K.rim,
        nq = Math.max(1, Math.round(w / K.cell[q[1] ? 1 : 0])),
        np = Math.max(1, Math.round(h / K.cell[1])),
        half = (0.8 * w) / nq / 2,
        thick = (0.36 * h) / np,
        rise = Math.min(thick, half),
        at = (a, e) => mid.map((m, i) => m + n[i] * (long(n) / 2 + K.out) + q[i] * a + p[i] * e);
      // a face no wider than its rims has none
      if (w <= 0 || h <= 0) return;
      for (let i = 0; i < nq; i++)
        for (let j = 0; j < np; j++) {
          const a = ((i + 0.5) / nq - 0.5) * w,
            e = ((j + 0.5) / np - 0.5) * h - (rise + thick) / 2,
            quad = (c, d, f, k) => {
              sink.tri(c, d, f, K.mark, K.markGlow, MAT.BLOCK);
              sink.tri(c, f, k, K.mark, K.markGlow, MAT.BLOCK);
            };
          quad(at(a - half, e), at(a, e + rise), at(a, e + rise + thick), at(a - half, e + thick));
          quad(at(a, e + rise), at(a + half, e), at(a + half, e + thick), at(a, e + rise + thick));
        }
    };
  blockFaces(sink, g, K);
  marks(way, neg(up));
  marks(neg(way), up);
  marks(side, way);
  marks(neg(side), way);
  marks(up, way);
}

// ---- doors ----
// The meshes of a door of the size of b, its lower corner at 0: the leaf with a
// handle near one edge of each broad side, the frame round it, which stays, and shut,
// the two in one, so that a door costs one draw but for the half second it moves
function doorMeshes(b) {
  const K = DOOR_LOOK,
    w = b.x1 - b.x0,
    h = b.y1 - b.y0,
    d = b.z1 - b.z0,
    // the door's width is along x, or along z if that is the longer
    along = w >= d,
    W = along ? w : d,
    D = along ? d : w,
    box = (u0, u1, y0, y1, v0, v1) =>
      along ? { x0: u0, x1: u1, y0, y1, z0: v0, z1: v1 } : { x0: v0, x1: v1, y0, y1, z0: u0, z1: u1 },
    hy = Math.min(1.05, h / 2),
    hu = W - K.frameW - 0.22;
  const leaf = (sink) => {
    blockFaces(sink, { x0: 0, x1: w, y0: 0, y1: h, z0: 0, z1: d, pad: false, run: b.run }, K);
    for (const [v0, v1] of [
      [-0.06, 0],
      [D, D + 0.06],
    ])
      boxFaces(sink, box(hu - 0.05, hu + 0.05, hy - 0.16, hy + 0.16, v0, v1), K.brass, K.brassGlow);
  };
  // the posts and the lintel, a little past the door every way, so that no two
  // faces share a place
  const frame = (sink) => {
    const e = 0.015,
      o = K.out;
    boxFaces(sink, box(-e, K.frameW, 0, h + e, -o, D + o), K.frame);
    boxFaces(sink, box(W - K.frameW, W + e, 0, h + e, -o, D + o), K.frame);
    boxFaces(sink, box(K.frameW, W - K.frameW, h - K.frameW, h + e, -o, D + o), K.frame);
  };
  const made = (...parts) => {
    const sink = meshSink();
    for (const part of parts) part(sink);
    return sinkMesh(sink);
  };
  return { leaf: made(leaf), frame: made(frame), shut: made(leaf, frame) };
}
// What tells one door's meshes from another's: its size and the faces to run along. A fake
// is never told from a real one.
const doorLike = (b) => [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0].map((v) => v.toFixed(3)).join() + JSON.stringify(b.run);
// A door where it is: shut, one mesh; going down, its leaf and, where it was, its frame;
// down, the frame alone, as the floor over it may be thinner than it is high
function drawDoor(b, { leaf, frame, shut }) {
  const o = DOOR_LOOK.out,
    y = b.mv ? b.base.y0 : b.y0,
    top = y + b.y1 - b.y0,
    down = y - b.y0;
  if (!R.boxVisible([b.x0 - o, y - down, b.z0 - o, b.x1 + o, top + o, b.z1 + o])) return;
  if (!down) {
    R.drawMesh(shut, b.x0, y, b.z0);
    return;
  }
  R.drawMesh(frame, b.x0, y, b.z0);
  if (down < b.mv.deep - BLOCK_EPS) R.drawMesh(leaf, b.x0, b.y0, b.z0);
}

// ---- blades ----
// The mesh of the blade h, its middle at 0: rings of teeth round its axle, each with
// a face at both ends
function bladeMesh(h) {
  const K = BLADE_LOOK,
    sink = meshSink(),
    n = Math.max(8, Math.round((TAU * h.r) / K.tooth)),
    half = TAU / n / 2,
    rings = Math.ceil(h.wide / K.ring),
    root = h.r * K.root,
    mid = (root + h.r) / 2,
    // the point at the angle a from straight up, d from the axle and u along it
    at = (a, d, u) => {
      const s = Math.sin(a) * d,
        c = Math.cos(a) * d;
      return h.axle === "x" ? [u, c, -s] : [s, c, u];
    },
    tri = (a, b, c, col, glow) => sink.tri(a, b, c, col, glow, MAT.BLOCK),
    quad = (a, b, c, d, col, glow) => {
      tri(a, b, c, col, glow);
      tri(a, c, d, col, glow);
    };
  for (let k = 0; k < rings; k++) {
    const wide = h.wide / rings,
      b0 = k * wide - h.wide / 2,
      b1 = b0 + wide,
      bare = rings > 1 ? (K.gap * wide) / 2 : 0,
      [u0, u1] = [b0 + bare, b1 - bare];
    for (let i = 0; i < n; i++) {
      const a = 2 * half * (i + (k % 2) / 2),
        [l, r] = [a - half, a + half],
        // half way up the tooth's two sides
        [lm, rm] = [a - half / 2, a + half / 2];
      if (bare) quad(at(l, root, b0), at(l, root, b1), at(r, root, b1), at(r, root, b0), K.body, 0);
      quad(at(l, root, u0), at(l, root, u1), at(lm, mid, u1), at(lm, mid, u0), K.hot, K.hotGlow);
      quad(at(lm, mid, u0), at(lm, mid, u1), at(a, h.r, u1), at(a, h.r, u0), K.tip, K.tipGlow);
      quad(at(a, h.r, u0), at(a, h.r, u1), at(rm, mid, u1), at(rm, mid, u0), K.tip, K.tipGlow);
      quad(at(rm, mid, u0), at(rm, mid, u1), at(r, root, u1), at(r, root, u0), K.hot, K.hotGlow);
      // the two ends, the near one turned the other way
      for (const [u, q] of [
        [u1, (x, y, z, col, g) => tri(x, z, y, col, g)],
        [u0, tri],
      ]) {
        const o = at(0, 0, u);
        q(o, at(l, h.r * K.hub, u), at(r, h.r * K.hub, u), K.hot, K.hotGlow);
        q(at(l, h.r * K.hub, u), at(l, root, u), at(r, root, u), i % 2 ? K.face : K.body, 0);
        q(at(l, h.r * K.hub, u), at(r, root, u), at(r, h.r * K.hub, u), i % 2 ? K.face : K.body, 0);
        q(at(l, root, u), at(lm, mid, u), at(rm, mid, u), K.hot, K.hotGlow);
        q(at(l, root, u), at(rm, mid, u), at(r, root, u), K.hot, K.hotGlow);
        q(at(lm, mid, u), at(a, h.r, u), at(rm, mid, u), K.tip, K.tipGlow);
      }
    }
  }
  return sinkMesh(sink);
}
// A blade where its clock says, turning as if it rolled the way it goes; one that
// sways or stands still turns one way. Its light lies on the ground it stands on or
// is half sunk in.
function drawBlade(h, mesh) {
  const { x, y, z } = h.at,
    [ex, ez] = h.axle === "x" ? [h.wide / 2, h.r] : [h.r, h.wide / 2];
  if (!R.boxVisible([x - ex, y - h.r, z - ez, x + ex, y + h.r, z + ez])) return;
  const way = (h.mv && h.mv.kind === "stream" ? Math.sign(h.mv.len) : 1) * (h.axle === "x" ? 1 : -1);
  R.drawMesh(mesh, x, y, z, { ax: h.axle, a: (way * BLADE_LOOK.spin * G.world.blockT) % TAU });
  const n = Math.ceil(h.wide),
    [r, g, b] = BLADE_LOOK.light;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * h.wide,
      [gx, gz] = h.axle === "x" ? [x + u, z] : [x, z + u],
      gy = supportAt(G.world, gx, gz, y + h.r).y;
    if (bandMeets(gy, gy, y - h.r, y + h.r)) R.flat(gx, gy + 0.04, gz, h.r * 2, r, g, b, 0.35);
  }
}

// ---- guns ----
// The mesh of the gun h, its muzzle at 0 and its barrel running back from it
function gunMesh(h) {
  const K = GUN_LOOK,
    size = h.shot === "ball" ? 1 : K.small,
    sink = meshSink(),
    [fx, fz] = [Math.sin(h.yaw), Math.cos(h.yaw)],
    // the point back metres behind the muzzle, d from the middle line, side i
    at = (back, d, i) => {
      const a = (i / K.sides) * TAU,
        s = Math.cos(a) * d * size,
        b = back * size;
      return [fz * s - fx * b, Math.sin(a) * d * size, -fx * s - fz * b];
    },
    tri = (a, b, c, col, glow) => sink.tri(a, b, c, col, glow, MAT.BLOCK),
    last = K.barrel[K.barrel.length - 1];
  for (let i = 0; i < K.sides; i++) {
    for (let k = 1; k < K.barrel.length; k++) {
      const [b0, r0] = K.barrel[k - 1],
        [b1, r1, hot] = K.barrel[k],
        col = hot ? BLADE_LOOK.hot : i % 2 ? BLADE_LOOK.face : BLADE_LOOK.body,
        glow = hot ? BLADE_LOOK.hotGlow : 0;
      tri(at(b1, r1, i), at(b1, r1, i + 1), at(b0, r0, i + 1), col, glow);
      tri(at(b1, r1, i), at(b0, r0, i + 1), at(b0, r0, i), col, glow);
    }
    // the lip round the hole, the hole, and the back end
    const lip = K.barrel[0][1];
    tri(at(0, K.bore, i), at(0, lip, i), at(0, lip, i + 1), BLADE_LOOK.tip, BLADE_LOOK.hotGlow);
    tri(at(0, K.bore, i), at(0, lip, i + 1), at(0, K.bore, i + 1), BLADE_LOOK.tip, BLADE_LOOK.hotGlow);
    tri(at(0, 0, 0), at(0, K.bore, i), at(0, K.bore, i + 1), K.hole, 0);
    tri(at(last[0], 0, 0), at(last[0], last[1], i + 1), at(last[0], last[1], i), BLADE_LOOK.body, 0);
  }
  return sinkMesh(sink);
}
// A gun, and the flash that grows in its muzzle until it fires
function drawGun(h, mesh) {
  const K = GUN_LOOK,
    size = h.shot === "ball" ? 1 : K.small,
    far = 2 * size,
    { x, y, z } = h;
  if (!R.boxVisible([x - far, y - far, z - far, x + far, y + far, z + far])) return;
  R.drawMesh(mesh, x, y, z);
  const k = gunWarn(h, G.world.blockT);
  if (!k) return;
  const [r, g, b] = K.light,
    s = K.flash * size * (0.25 + 0.75 * k),
    fx = x + Math.sin(h.yaw) * 0.12,
    fz = z + Math.cos(h.yaw) * 0.12;
  R.sprite(fx, y, fz, s, r, g, b, 1.2 * k);
  R.sprite(fx, y, fz, s * 0.4, 1, 0.9, 0.6, 1.8 * k);
}
// A cannon's ball in the air: red-hot iron in its own glow, with sparks behind it
let ballNode = null;
function drawBall(pr) {
  const K = GUN_LOOK,
    [r, g, b] = pr.c;
  if (!ballNode) {
    ballNode = part("sph", K.iron, K.ball, K.ball, K.ball);
    ballNode.em = K.ember;
  }
  ballNode.p = [pr.x, pr.y, pr.z];
  R.drawNode(ballNode, [r * 0.8, g * 0.8, b * 0.8]);
  R.sprite(pr.x, pr.y, pr.z, K.ball * 1.1, r, g, b, 0.5);
  for (let i = 1; i <= 4; i++)
    R.sprite(pr.x - pr.vx * 0.035 * i, pr.y, pr.z - pr.vz * 0.035 * i, K.ball * 0.6 * (1 - i * 0.17), r, g, b, 0.7 - i * 0.14);
}

// ---- wind ----
// The wind h: streaks along its way, from the moment it warns until it has blown out.
// Each has a place of its own in the box and goes round and round it on the blocks'
// clock, faint at its ends.
function drawWind(h) {
  const K = WIND_LOOK,
    t = G.world.blockT,
    blow = windBlow(h, t),
    k = Math.max(K.dim * windWarn(h, t), blow);
  if (!k || !R.boxVisible([h.x0, h.y0, h.z0, h.x1, h.y1, h.z1])) return;
  const size = [h.x1 - h.x0, h.y1 - h.y0, h.z1 - h.z0],
    n = clamp(Math.round((size[0] * size[1] * size[2]) / K.per), K.least, K.most),
    long = K.speed * lerp(K.len[0], K.len[1], blow);
  for (let i = 0; i < n; i++) {
    const go = K.speed * (0.8 + 0.4 * frac(i * 0.755)) * t,
      ux = frac(i * 0.618 + (h.dx * go) / size[0]),
      uy = frac(i * 0.414 + 0.07),
      uz = frac(i * 0.732 + (h.dz * go) / size[2]),
      x = h.x0 + ux * size[0],
      y = h.y0 + uy * size[1],
      z = h.z0 + uz * size[2],
      // how near the face it goes out or came in by
      edge = Math.min(h.dx ? Math.min(ux, 1 - ux) * size[0] : Infinity, h.dz ? Math.min(uz, 1 - uz) * size[2] : Infinity),
      a = k * sat(edge / K.fade) * (0.6 + 0.4 * frac(i * 0.29)),
      // across it and to the camera, so that its broad side is seen
      cx = R.cam.x - x,
      cy = R.cam.y - y,
      cz = R.cam.z - z,
      sx = -h.dz * cy,
      sy = h.dz * cx - h.dx * cz,
      sz = h.dx * cy,
      w = K.wide / (Math.hypot(sx, sy, sz) || 1);
    if (a <= 0) continue;
    R.ribbon(
      4,
      (u, s) => {
        const q = (s ? 1 : -1) * w,
          d = (u - 1) * long;
        return [x + h.dx * d + sx * q, y + sy * q, z + h.dz * d + sz * q];
      },
      K.c[0],
      K.c[1],
      K.c[2],
      (u) => a * Math.sin(u * PI),
    );
  }
}

// ---- lava and doorways ----
// The mesh of a pool of lava over the box { x0, x1, z0, z1 }, its top at 0, its sides of
// rock going down deep metres: one draw, and nothing in it moves. K is its look
function lavaMesh({ x0, x1, z0, z1 }, deep, K = LAVA_LOOK) {
  const sink = meshSink(),
    nx = Math.max(1, Math.round((x1 - x0) / K.tile)),
    nz = Math.max(1, Math.round((z1 - z0) / K.tile)),
    w = (x1 - x0) / nx,
    d = (z1 - z0) / nz,
    quad = (a, b, c, e, col, glow = 0) => {
      sink.tri(a, b, c, col, glow, 0);
      sink.tri(a, c, e, col, glow, 0);
    };
  quad([x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], K.hot, K.hotGlow);
  quad([x1, -deep, z0], [x0, -deep, z0], [x0, 0, z0], [x1, 0, z0], K.side);
  quad([x0, -deep, z1], [x1, -deep, z1], [x1, 0, z1], [x0, 0, z1], K.side);
  quad([x0, -deep, z0], [x0, -deep, z1], [x0, 0, z1], [x0, 0, z0], K.side);
  quad([x1, -deep, z1], [x1, -deep, z0], [x1, 0, z0], [x1, 0, z1], K.side);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i <= nx; i++) {
      const h = (k) => hash2(i * 7 + k * 31, j * 13 + k * 17),
        mx = x0 + (i + (j % 2) / 2) * w,
        mz = z0 + (j + 0.5) * d,
        // the plate's corner n, held to the pool
        at = (n) => {
          const a = ((n % K.sides) / K.sides) * TAU + h(20),
            r = lerp(K.in, K.out, h(n % K.sides)) / 2;
          return [clamp(mx + Math.sin(a) * r * w, x0, x1), K.over, clamp(mz + Math.cos(a) * r * d, z0, z1)];
        },
        warm = h(10) < K.warm;
      if (h(9) < K.open) continue;
      for (let n = 0; n < K.sides; n++)
        sink.tri([clamp(mx, x0, x1), K.over, mz], at(n), at(n + 1), warm ? K.red : K.crust[(i + j) % 2], warm ? K.redGlow : 0, 0);
    }
  return sinkMesh(sink);
}
// The pool of the course k at its kill height, and the embers over it. They stay well
// under the stones' tops, so that nothing of it hides where those are.
function drawLava({ box, kill }, mesh) {
  const K = LAVA_LOOK,
    { x0, x1, z0, z1 } = box,
    t = G.t;
  if (!R.boxVisible([x0, G.world.floorAt(x0, z0), z0, x1, kill + K.rise, z1])) return;
  R.drawMesh(mesh, 0, kill + K.heave * Math.sin(t * 0.9), 0);
  const [r, g, b] = K.light;
  for (let i = 0; i < K.embers; i++) {
    const q = t / K.life + i / K.embers,
      n = Math.floor(q),
      u = q - n;
    R.sprite(
      lerp(x0, x1, hash2(i, n)),
      kill + u * K.rise,
      lerp(z0, z1, hash2(i + 50, n)),
      0.09,
      r,
      g,
      b,
      1.2 * Math.sin(u * PI),
    );
  }
}
// The frame of the doorway q, its foot at 0
function wayMesh(q) {
  const K = WAY_LOOK,
    sink = meshSink(),
    half = K.wide / 2,
    // u across the way through, v along it
    along = Math.abs(Math.cos(q.yaw)) > 0.5,
    box = (u0, u1, y0, y1, v, col, glow) =>
      boxFaces(sink, along ? { x0: u0, x1: u1, y0, y1, z0: -v, z1: v } : { x0: -v, x1: v, y0, y1, z0: u0, z1: u1 }, col, glow);
  for (const s of [-1, 1]) {
    const [a, b] = [s * half, s * (half + K.post)].sort((m, n) => m - n),
      [c, e] = [s * half, s * (half - 0.07)].sort((m, n) => m - n);
    box(a, b, 0, K.high + K.post, K.deep / 2, K.stone);
    box(c, e, 0, K.high - 0.07, K.deep / 2 - 0.1, K.trim, K.trimGlow);
  }
  box(-half, half, K.high, K.high + K.post, K.deep / 2, K.stone);
  box(-half, half, K.high - 0.07, K.high, K.deep / 2 - 0.1, K.trim, K.trimGlow);
  return sinkMesh(sink);
}
// The doorway q: its frame, the glow in it, and its light on the ground before it
function drawWay(q, mesh) {
  const K = WAY_LOOK,
    far = K.wide / 2 + K.post,
    [r, g, b] = K.light;
  if (!R.boxVisible([q.x - far, q.y, q.z - far, q.x + far, q.y + K.high + K.post, q.z + far])) return;
  R.drawMesh(mesh, q.x, q.y, q.z);
  portalGlow(q.x, q.y, q.z, q.yaw, K.light);
  R.flat(q.x, q.y + 0.04, q.z, 2, r, g, b, 0.3);
}
// The part of v over a whole number, 0 to 1
const frac = (v) => v - Math.floor(v);

// The pieces of the world w that need a mesh of their own, as { b, mesh, part }, part
// "hot" for a stone's or "door", whose mesh is all of doorMeshes's, or { h, mesh, part } for a hazard's,
// "blade" or "gun", and in a world of courses { k, mesh, part: "lava" } for a course's pool
// and { q, mesh, part: "way" } for a doorway and { q, mesh, part: "book" } for a lectern's
// desk and open book (07o_tower.js). blockDraws makes and frees them with the
// blocks' own. Doors of one size share their meshes, a real one and a fake too.
function pieceDraws(w) {
  const out = [],
    doors = {};
  for (const b of w.blocks) {
    if (b.door) {
      const like = doorLike(b);
      out.push({ b, mesh: (doors[like] = doors[like] || doorMeshes(b)), part: "door" });
    } else if (b.mv && b.mv.kind === "fall") out.push({ b, mesh: stoneMesh(b), part: "hot" });
  }
  for (const h of w.hazards) {
    if (h.kind === "blade") out.push({ h, mesh: bladeMesh(h), part: "blade" });
    else if (h.kind === "gun") out.push({ h, mesh: gunMesh(h), part: "gun" });
  }
  for (const k of w.courses || [])
    if (k.lava) out.push({ k, mesh: lavaMesh(k.box, k.kill - w.floorAt(k.box.x0, k.box.z0)), part: "lava" });
  for (const q of w.ways || []) out.push({ q, mesh: wayMesh(q), part: "way" });
  // the hall's own lectern is in its mesh, and names no book
  if (w.lectern && w.lectern.book) out.push({ q: w.lectern, mesh: lecternMesh(w.lectern), part: "book" });
  return out;
}
// Frees the meshes of the list that pieceDraws made, each once though doors share theirs
function freePieces(list) {
  for (const m of new Set(list.flatMap(({ mesh, part }) => (part === "door" ? Object.values(mesh) : [mesh])))) R.freeMesh(m);
}
// The pieces in view and near enough (towerNear). Wind has no mesh.
function drawPieces() {
  for (const h of G.world.hazards) if (h.kind === "wind" && towerNear(h)) drawWind(h);
  for (const { b, h, k, q, mesh, part } of blockDraws(G.world).pieces) {
    if (!towerNear(b || h || k || q)) continue;
    if (part === "lava") {
      drawLava(k, mesh);
      continue;
    }
    if (part === "way") {
      drawWay(q, mesh);
      continue;
    }
    if (part === "book") {
      drawLectern(q, mesh);
      continue;
    }
    if (part === "blade") {
      drawBlade(h, mesh);
      continue;
    }
    if (part === "gun") {
      drawGun(h, mesh);
      continue;
    }
    if (part === "hot") drawHot(b, mesh);
    else drawDoor(b, mesh);
  }
}
// A stone set off: shaking until it goes, its cracks alight and a glow over its top
function drawHot(b, mesh) {
  const hot = stoneHot(b);
  if (!hot || !R.boxVisible([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1])) return;
  const u = G.world.blockT - b.began,
    k = u < FALLER.shake ? STONE_LOOK.shake * hot : 0,
    [r, g, bl] = STONE_LOOK.light;
  R.drawMesh(mesh, b.x0 - b.base.x0 + k * Math.sin(u * 71), b.y0 - b.base.y0, b.z0 - b.base.z0 + k * Math.sin(u * 83 + 1));
  R.flat((b.x0 + b.x1) / 2, b.y1 + 0.04, (b.z0 + b.z1) / 2, Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2, r, g, bl, 0.22 * hot);
}
