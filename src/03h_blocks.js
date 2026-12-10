// ---------- blocks: solid boxes over the map, and a world made of them ----------
// docs/notes/height.md. In the co-op host copy (no DOM, nothing of 05 or 07 on).
// A world's blocks (w.blocks) lie straight to the map's axes. Every world has the
// list, empty but in a world of blocks, and with it empty each question below
// gives the answer the world gave before there were blocks.
// A block is { x0, x1, y0, y1, z0, z1, mv, dx, dy, dz }. mv is null or, for one
// that moves, { ax, amp, per, ph, lo, hi }: it lies amp * sin(TAU * (t / per +
// ph)) along the axis ax from its middle place, lo to hi. dx, dy and dz are how
// far its last step took it.
// JUMP (06i_height.js) is declared after this file: read it only when a
// function runs.

// Heights and gaps this close count as touching and no more, so that feet on a
// top, a head at an underside and a body flush with a side stay so after rounding.
const BLOCK_EPS = 0.001;
// how often blockPush looks again for a block the last push left it in
const BLOCK_PASSES = 8;

// Blocks from [x, y, z, w, h, d, mv?]: x and z its middle, y its top, w, h and d
// its size along x, y and z. A moving one is where its clock's 0 puts it.
function makeBlocks(list) {
  return list.map(([x, y, z, w, h, d, mv = null]) => {
    const b = {
      x0: x - w / 2,
      x1: x + w / 2,
      y0: y - h,
      y1: y,
      z0: z - d / 2,
      z1: z + d / 2,
      mv: null,
      dx: 0,
      dy: 0,
      dz: 0,
    };
    if (mv) {
      const { ax, amp, per, ph = 0 } = mv;
      b.mv = { ax, amp, per, ph, lo: b[ax + "0"], hi: b[ax + "1"] };
      blockStart(b);
    }
    return b;
  });
}
// A moving block put where its clock says. The place is worked out from the
// clock and never added up, so the same clock always gives the same place.
function blockPlace(b, t) {
  const { ax, amp, per, ph, lo, hi } = b.mv,
    off = amp * Math.sin(TAU * (t / per + ph)),
    was = b[ax + "0"];
  b[ax + "0"] = lo + off;
  b[ax + "1"] = hi + off;
  b["d" + ax] = b[ax + "0"] - was;
}
// A moving block put at its clock's 0, with no travel: nobody is carried there
function blockStart(b) {
  blockPlace(b, 0);
  b.dx = b.dy = b.dz = 0;
}
// Starts the world's clock and its moving blocks over
function blocksReset(w) {
  if (!w.blocks.length) return;
  w.blockT = 0;
  for (const b of w.blocks) if (b.mv) blockStart(b);
}
// Moves the world's clock on and its moving blocks with it
function blocksStep(w, dt) {
  if (!w.blocks.length) return;
  w.blockT = (w.blockT || 0) + dt;
  for (const b of w.blocks) if (b.mv) blockPlace(b, w.blockT);
}
// How far (x, z) is from a block's footprint on the flat, 0 over it
function blockFar(b, x, z) {
  return Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));
}
// Whether a block reaches into the heights y to top
function blockMeets(b, y, top) {
  return b.y1 > y + BLOCK_EPS && b.y0 < top - BLOCK_EPS;
}
// What a body with its feet at y stands on: the highest top at or under y whose
// footprint, pad wider on every side, holds the point, as { y, b }; with none the
// floor, b null. Of tops level with each other it is the one the point is over
// or nearest to. A top under the floor is no support.
function supportAt(w, x, z, y, pad = JUMP.foot) {
  let top = w.floorAt(x, z),
    on = null,
    far = Infinity;
  for (const b of w.blocks) {
    if (b.y1 > y + BLOCK_EPS || b.y1 < top - BLOCK_EPS) continue;
    if (x < b.x0 - pad || x > b.x1 + pad || z < b.z0 - pad || z > b.z1 + pad) continue;
    const d = blockFar(b, x, z);
    if (b.y1 <= top + BLOCK_EPS && d >= far) continue;
    top = b.y1;
    on = b;
    far = d;
  }
  return { y: top, b: on };
}
// Whether an upright body of radius r and height h fits with its feet at y:
// clear of every block, of the walls and of the ceiling. What is under it is
// not asked (standAt).
function roomAt(w, x, z, y, r, h) {
  if (w.fieldAt(x, z) < r || w.ceilAt(x, z) < y + h - BLOCK_EPS) return false;
  for (const b of w.blocks)
    if (blockMeets(b, y, y + h) && blockFar(b, x, z) < r - BLOCK_EPS) return false;
  return true;
}
// Whether the player could stand with their feet at y: something to stand on
// within 0.05 m of it, and room for them on that
function standAt(w, x, z, y, r) {
  const s = supportAt(w, x, z, y + 0.05);
  return Math.abs(s.y - y) <= 0.05 + BLOCK_EPS && roomAt(w, x, z, s.y, r, JUMP.body);
}
// Pushes o out on the flat of every block that meets a body of radius r from y
// to y + h, but those whose top is at or under y + skip (a lip walked over).
// Returns the block it was furthest into, or null when it touched none. Each
// pass leaves the block the body is furthest into, so the order of the list
// does not matter and a seam in a wall of blocks does not catch. Between two
// blocks with no room it ends after BLOCK_PASSES with the body still in one of
// them (roomAt says so), and never takes o through a block.
function blockPush(w, o, r, y, h, skip) {
  if (!w.blocks.length) return null;
  const top = y + h,
    low = y + skip,
    solid = (b) => b.y1 > low + BLOCK_EPS && blockMeets(b, y, top),
    sx = o.x,
    sz = o.z;
  let first = null;
  for (let i = 0; i < BLOCK_PASSES; i++) {
    let hit = null,
      deep = BLOCK_EPS,
      out = null;
    for (const b of w.blocks) {
      if (!solid(b)) continue;
      const d = blockFar(b, o.x, o.z);
      if (r - d <= deep && d > 0) continue;
      // with its middle in the block it leaves by a face
      const e = d > 0 ? null : blockExit(w, b, o, r, solid),
        in_ = e ? r + e.d : r - d;
      if (in_ <= deep) continue;
      hit = b;
      deep = in_;
      out = e;
    }
    if (!hit) break;
    first = first || hit;
    if (out) {
      o.x = out.x;
      o.z = out.z;
    } else {
      const cx = clamp(o.x, hit.x0, hit.x1),
        cz = clamp(o.z, hit.z0, hit.z1),
        k = r / Math.hypot(o.x - cx, o.z - cz);
      o.x = cx + (o.x - cx) * k;
      o.z = cz + (o.z - cz) * k;
    }
  }
  // pushed off one block and out of the far side of another: back to where it was
  if (first)
    for (const b of w.blocks)
      if (solid(b) && blockFar(b, sx, sz) > 0 && blockLine(b, sx, b.y0, sz, o.x, b.y0, o.z) < 1) {
        o.x = sx;
        o.z = sz;
        break;
      }
  return first;
}
// Where a body whose middle is in block b leaves it, as { x, z, d }, d the way to
// the face: by the nearest face that is open where it leaves, or the nearest of
// all when none is. A face with another block or rock against it (a seam) is not
// open; one with another block near it is, and the next pass leaves that.
function blockExit(w, b, o, r, solid) {
  // fx and fz: a point just outside the face
  const n = 0.01,
    ways = [
      { x: b.x0 - r, z: o.z, d: o.x - b.x0, fx: b.x0 - n, fz: o.z },
      { x: b.x1 + r, z: o.z, d: b.x1 - o.x, fx: b.x1 + n, fz: o.z },
      { x: o.x, z: b.z0 - r, d: o.z - b.z0, fx: o.x, fz: b.z0 - n },
      { x: o.x, z: b.z1 + r, d: b.z1 - o.z, fx: o.x, fz: b.z1 + n },
    ].sort((p, q) => p.d - q.d);
  return (
    ways.find(
      (q) =>
        w.fieldAt(q.x, q.z) > 0 &&
        !w.blocks.some((c) => c !== b && solid(c) && blockFar(c, q.fx, q.fz) === 0),
    ) || ways[0]
  );
}
// The lowest underside at or above y over any part of a body of radius r, or
// Infinity. The ceiling is not asked (ceilAt).
function blockUnder(w, x, z, y, r) {
  let low = Infinity;
  for (const b of w.blocks)
    if (b.y0 > y - BLOCK_EPS && b.y0 < low && blockFar(b, x, z) < r - BLOCK_EPS) low = b.y0;
  return low;
}
// How far along the line from a to b one block is met, 0 to 1 (0 from inside
// it), or 1 when it is not. A line that only touches is not stopped, so one may
// start or end on a face and run along a top; one along the plane where two
// blocks meet is stopped, as each holds its lower faces (x0, y0, z0).
function blockLine(b, ax, ay, az, bx, by, bz) {
  let t0 = 0,
    t1 = 1;
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? ax : i === 1 ? ay : az,
      d = (i === 0 ? bx : i === 1 ? by : bz) - a,
      lo = i === 0 ? b.x0 : i === 1 ? b.y0 : b.z0,
      hi = i === 0 ? b.x1 : i === 1 ? b.y1 : b.z1;
    if (d === 0) {
      if (a < lo || a >= hi) return 1;
      continue;
    }
    const p = (lo - a) / d,
      q = (hi - a) / d;
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
    if (t0 >= t1) return 1;
  }
  return t0;
}
// How far along the line from a to b the first block stands, 0 to 1, or 1 when
// none does
function blockRay(w, ax, ay, az, bx, by, bz) {
  let t = 1;
  for (const b of w.blocks) t = Math.min(t, blockLine(b, ax, ay, az, bx, by, bz));
  return t;
}
// A clear line between two points at their heights: no wall on the flat
// (w.los) and no block
function sees3(w, ax, ay, az, bx, by, bz) {
  return w.los(ax, az, bx, bz) && blockRay(w, ax, ay, az, bx, by, bz) === 1;
}
// How far a point is from the nearest block, less than 0 inside one (how deep),
// or Infinity with none
function blockGap(w, x, y, z) {
  let g = Infinity;
  for (const b of w.blocks) {
    const qx = Math.max(b.x0 - x, x - b.x1),
      qy = Math.max(b.y0 - y, y - b.y1),
      qz = Math.max(b.z0 - z, z - b.z1);
    g = Math.min(
      g,
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0),
    );
  }
  return g;
}

// ---- a world made only of blocks ----
// The look of its mesh, a first guess: plain greys, every edge of a top marked
// by a bright rim on the top and down the side. side is for the faces along x,
// sideZ for those along z, so that a corner shows. glow is the rim's.
const BLOCK_LOOK = {
  rim: 0.08,
  glow: 0.35,
  edge: hexc(0xffd873),
  top: hexc(0xaab2bf),
  side: hexc(0x5c6472),
  sideZ: hexc(0x4c5361),
  under: hexc(0x3a3f4a),
  floor: [hexc(0x23272f), hexc(0x2b303a)],
  tile: 2,
};
// An open square world, half metres each way from 0, 0, with a flat floor at
// the height floor, a ceiling at ceil (not drawn) and the blocks of list
// (makeBlocks). spawn is { x, z, y }, y the height of the start (spawnY, 0 if
// not given). labels are the world's, as the hall's ({ x, y, z, text, range,
// rank }, rank null for a plain sign). It returns every field genWorld does,
// and labels, spawnY and blockT, the moving blocks' clock. Those are not in its
// mesh, which cannot move.
function blockWorld({
  half = 40,
  floor = 0,
  ceil = 30,
  list = [],
  spawn = { x: 0, z: 0 },
  spawnYaw = 0,
  labels = [],
} = {}) {
  const edge = Math.ceil(half) + 3,
    W = edge * 2,
    F = new Float32Array((W + 1) * (W + 1));
  for (let j = 0; j <= W; j++)
    for (let i = 0; i <= W; i++)
      F[j * (W + 1) + i] = Math.max(-3, half - Math.max(Math.abs(i - edge), Math.abs(j - edge)));
  const blocks = makeBlocks(list),
    { P, C } = blockMesh(blocks, half, floor);
  return {
    seed: 0,
    nodes: [],
    edges: [],
    start: null,
    boss: null,
    path: [],
    minX: -edge,
    minZ: -edge,
    W,
    H: W,
    ...fieldFns(F, -edge, -edge, W, W),
    ceilAt: () => ceil,
    floorAt: () => floor,
    blocks,
    blockT: 0,
    bodies: [],
    grates: [],
    wallTunnels: [],
    shafts: [],
    pieces: null,
    pieceGrid: null,
    pieceAt: () => -1,
    cut: 0,
    big: false,
    pos: new Float32Array(P),
    col: new Uint8Array(C),
    mat: null,
    lights: [],
    halos: [],
    shrines: [],
    spawns: [],
    spawn: { x: spawn.x, z: spawn.z },
    spawnY: spawn.y || 0,
    plaques: [],
    spawnYaw,
    heart: null,
    stalks: [],
    props: [],
    sounds: null,
    labels,
  };
}
// Its mesh: the floor in tiles, and the blocks that do not move
function blockMesh(blocks, half, floor) {
  const K = BLOCK_LOOK,
    sink = meshSink(),
    quad = (a, b, c, d, col, glow) => {
      sink.tri(a, b, c, col, glow);
      sink.tri(a, c, d, col, glow);
    },
    // a level rectangle at y, and an upright one over the line from a to b
    flat = (x0, z0, x1, z1, y, col, glow) =>
      x1 > x0 && z1 > z0 && quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], col, glow),
    wall = (ax, az, bx, bz, y0, y1, col, glow) =>
      y1 > y0 && quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col, glow);
  for (let i = 0, x = -half; x < half; i++, x += K.tile)
    for (let j = 0, z = -half; z < half; j++, z += K.tile)
      flat(x, z, Math.min(x + K.tile, half), Math.min(z + K.tile, half), floor, K.floor[(i + j) % 2]);
  for (const { x0, x1, y0, y1, z0, z1, mv } of blocks) {
    if (mv) continue;
    const rx = Math.min(K.rim, (x1 - x0) / 2),
      rz = Math.min(K.rim, (z1 - z0) / 2),
      yr = Math.max(y0, y1 - K.rim);
    flat(x0 + rx, z0 + rz, x1 - rx, z1 - rz, y1, K.top);
    flat(x0, z0, x1, z0 + rz, y1, K.edge, K.glow);
    flat(x0, z1 - rz, x1, z1, y1, K.edge, K.glow);
    flat(x0, z0 + rz, x0 + rx, z1 - rz, y1, K.edge, K.glow);
    flat(x1 - rx, z0 + rz, x1, z1 - rz, y1, K.edge, K.glow);
    flat(x0, z0, x1, z1, y0, K.under);
    for (const [ax, az, bx, bz, col] of [
      [x0, z0, x1, z0, K.side],
      [x0, z1, x1, z1, K.side],
      [x0, z0, x0, z1, K.sideZ],
      [x1, z0, x1, z1, K.sideZ],
    ]) {
      wall(ax, az, bx, bz, y0, yr, col);
      wall(ax, az, bx, bz, yr, y1, K.edge, K.glow);
    }
  }
  return sink;
}
