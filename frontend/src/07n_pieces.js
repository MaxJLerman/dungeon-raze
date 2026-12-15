// ---------- the obstacle pieces, drawn ----------
// docs/notes/height.md ("Obstacle pieces") and rendering.md. Page code: the co-op
// host copy never holds it, and no core file may call a name declared here. What
// shakes and glows here is drawing alone: the block itself is where its clock says.

// Every number a first guess. A stone set off shakes by shake metres until it goes,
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
  };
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

// ---- doors ----
// The meshes of a door of the size of b, its lower corner at 0: the door with a
// handle near one edge of each broad side, and the frame round it, which stays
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
    leaf = meshSink(),
    frame = meshSink(),
    hy = Math.min(1.05, h / 2),
    hu = W - K.frameW - 0.22;
  blockFaces(leaf, { x0: 0, x1: w, y0: 0, y1: h, z0: 0, z1: d, pad: false, run: b.run }, K);
  for (const [v0, v1] of [
    [-0.06, 0],
    [D, D + 0.06],
  ])
    boxFaces(leaf, box(hu - 0.05, hu + 0.05, hy - 0.16, hy + 0.16, v0, v1), K.brass, K.brassGlow);
  // the posts and the lintel, a little past the door every way, so that no two
  // faces share a place
  const e = 0.015,
    o = K.out;
  boxFaces(frame, box(-e, K.frameW, 0, h + e, -o, D + o), K.frame);
  boxFaces(frame, box(W - K.frameW, W + e, 0, h + e, -o, D + o), K.frame);
  boxFaces(frame, box(K.frameW, W - K.frameW, h - K.frameW, h + e, -o, D + o), K.frame);
  return { leaf: sinkMesh(leaf), frame: sinkMesh(frame) };
}

// The pieces of the world w that need a mesh of their own, as { b, mesh, part }, part
// "hot" for a stone's, "leaf" or "frame" for a door's. blockDraws makes and frees them
// with the blocks' own. A real door and a fake are made alike.
function pieceDraws(w) {
  const out = [];
  for (const b of w.blocks) {
    if (b.door) {
      const m = doorMeshes(b);
      out.push({ b, mesh: m.leaf, part: "leaf" }, { b, mesh: m.frame, part: "frame" });
    } else if (b.mv && b.mv.kind === "fall") out.push({ b, mesh: stoneMesh(b), part: "hot" });
  }
  return out;
}
// The pieces in view. A door that is all the way down is not drawn, as the floor
// over it may be thinner than it is high; its frame stands where it was.
function drawPieces() {
  for (const { b, mesh, part } of blockDraws(G.world).pieces) {
    if (part === "hot") {
      drawHot(b, mesh);
      continue;
    }
    const y = part === "frame" && b.mv ? b.base.y0 : b.y0,
      o = DOOR_LOOK.out;
    if (part === "leaf" && b.mv && b.mv.top - b.y1 >= b.mv.deep - BLOCK_EPS) continue;
    if (R.boxVisible([b.x0 - o, y, b.z0 - o, b.x1 + o, y + b.y1 - b.y0 + o, b.z1 + o])) R.drawMesh(mesh, b.x0, y, b.z0);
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
