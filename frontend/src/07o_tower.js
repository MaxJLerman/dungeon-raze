// ---------- the Lava Tower, drawn: its lava ----------
// docs/notes/height.md ("The Lava Tower") and rendering.md ("Lava and doorways"). Page
// code: the co-op host copy never holds it, and no core file may call a name declared here.

// First guesses. look is the sheet's (lavaMesh), in the colours of the test world's rising
// floor: hot cracks between plates of a darker skin tile metres across, which tell how far
// down it is. sea is how far it goes past the edge of the world, metres, where the fog has
// nearly all of it, as ending at the edge it looked like a tray. lift is how far over the
// lava's own height it is drawn, so that a block's top level with the lava is under it and
// does not flicker. A bubble may come up in each square of cell metres: near the player
// (full, metres on the flat) most do, and none past far. One swells to one of size metres in
// the first swell of its life seconds, then bursts.
const TOWER_LOOK = {
  look: {
    ...LAVA_LOOK,
    tile: 4,
    open: 0.05,
    warm: 0.3,
    hot: RISE_LOOK.top,
    hotGlow: RISE_LOOK.glow,
    crust: [RISE_LOOK.side, hexc(0x6a1a0c)],
    red: hexc(0xb23a14),
    redGlow: 0.5,
  },
  sea: 64,
  lift: 0.02,
  cell: 3,
  full: 8,
  far: 28,
  size: [0.25, 0.75],
  life: [1.8, 3.4],
  swell: 0.82,
  light: [1, 0.62, 0.2],
};
// How far from the middle the lava goes
const towerSea = () => TOWER.half + TOWER_LOOK.sea;
// The mesh of the lava over the whole of the tower's world, its top at 0. It goes on under
// the core, which hides it there, so that no crack shows where the two meet.
function towerSheet() {
  const h = towerSea();
  return lavaMesh({ x0: -h, x1: h, z0: -h, z1: h }, LAVA.under, TOWER_LOOK.look);
}
// The lava of the climb under way, where it is: one draw, and the bubbles among the
// effects. Under reduced motion it lies still, with none.
function drawTowerLava() {
  const C = G.climb;
  if (!C) return;
  const y = C.lava.y + TOWER_LOOK.lift,
    h = towerSea();
  if (!R.boxVisible([-h, y, -h, h, y + 1, h])) return;
  R.drawMesh(blockDraws(G.world).sheet, 0, y, 0);
  if (!G.rm) drawLavaBubbles(y + TOWER_LOOK.look.over);
}
// The bubbles on lava at the height y. Each square has its own clock and, each time round,
// a new place and size, all from the game's clock: so a bubble stays where it came up as
// the player moves, and a pause holds it.
function drawLavaBubbles(y) {
  const K = TOWER_LOOK,
    p = G.player,
    [r, g, b] = K.light,
    at = (v) => Math.floor(v / K.cell),
    top = TOWER.half - 1,
    core = TOWER.core - 0.5;
  for (let i = at(p.x - K.far); i <= at(p.x + K.far); i++)
    for (let j = at(p.z - K.far); j <= at(p.z + K.far); j++) {
      const own = hash2(i, j),
        q = G.t / lerp(K.life[0], K.life[1], own) + own * 7,
        n = Math.floor(q),
        u = q - n,
        h = (k) => hash2(i * 31 + n * 7 + k * 101, j * 17 + n * 13 + k * 57),
        x = (i + h(1)) * K.cell,
        z = (j + h(2)) * K.cell,
        d = Math.hypot(x - p.x, z - p.z),
        // how surely there is one here, eased out so that none is gone at once
        a = sat((sat((K.far - d) / (K.far - K.full)) - h(3)) * 5);
      if (a <= 0 || Math.max(Math.abs(x), Math.abs(z)) > top || Math.max(Math.abs(x), Math.abs(z)) < core) continue;
      const s = lerp(K.size[0], K.size[1], h(4)),
        up = smooth(sat(u / K.swell)) * s;
      if (u < K.swell) {
        // a dome with the sheet dark round its foot
        R.blob(x, z, up * 1.5, 0.75 * a, 0, 1, y + 0.02);
        R.sprite(x, y + up * 0.35, z, up, r, g, b, 1.1 * a);
        continue;
      }
      // burst: a ring going out, and drops thrown up
      const k = (u - K.swell) / (1 - K.swell),
        left = a * (1 - k);
      R.ring(x, y + 0.04, z, s * (0.8 + 0.7 * k), s * (1 + 0.9 * k), r, g, b, 0.9 * left);
      for (let m = 0; m < 3; m++) {
        const w = (m + h(5)) * 2.1,
          o = s * (0.3 + 0.9 * k);
        R.sprite(x + Math.sin(w) * o, y + s * (0.4 + 3.2 * k - 3.4 * k * k), z + Math.cos(w) * o, 0.14, r, g, b, 1.4 * left);
      }
    }
}

// ---------- the lectern of the climbs ----------
// The test world's lectern (w.lectern, 03i_course.js) stands as a plain block, and this is
// drawn on it: a desk sloped toward the reader, in the hall's timber, with the book open on
// it and its pages glowing as the ledger's do. First guesses, metres: the desk goes up to
// back and down to front over the block's top (COURSE_LECTERN.high), hw and deep its half
// width and half depth (inside the block's), lift the pages' gap over the desk and spine the
// gap between the two.
const LECTERN_LOOK = {
  back: 1.3,
  front: 1.06,
  hw: 0.36,
  deep: 0.34,
  lift: 0.012,
  spine: 0.04,
  wood: hexc(0x6b4a2e),
  page: hexc(0xe6d6ae),
  glow: 0.9,
};
// A quad into a meshSink, wound as boxFaces's are whichever way round its corners are given:
// out is the way its front looks
function lecternQuad(sink, [a, b, c, d], out, col, glow = 0) {
  const n = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ],
    flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0,
    [p, q, r, s] = flip ? [d, c, b, a] : [a, b, c, d];
  sink.tri(p, q, r, col, glow, MAT.BLOCK);
  sink.tri(p, r, s, col, glow, MAT.BLOCK);
}
// The mesh of the lectern q, its foot at 0 and its middle at the origin, its front toward
// where its yaw looks
function lecternMesh(q) {
  const { back, front, hw, deep, lift, spine, wood, page, glow } = LECTERN_LOOK,
    top = COURSE_LECTERN.high,
    sink = meshSink(),
    [fx, fz] = [Math.sin(q.yaw), Math.cos(q.yaw)],
    [rx, rz] = [-Math.cos(q.yaw), Math.sin(q.yaw)],
    // u to the lectern's right, v toward its front (where the reader stands), y up
    at = (u, v, y) => [rx * u + fx * v, y, rz * u + fz * v],
    slope = (v) => lerp(back, front, (v + deep) / (2 * deep)),
    shade = (k) => wood.map((c) => c * k);
  // the desk, a wedge on the block: its sloped top, back, front and sides
  lecternQuad(sink, [at(-hw, -deep, back), at(hw, -deep, back), at(hw, deep, front), at(-hw, deep, front)], [0, 1, 0], wood);
  lecternQuad(sink, [at(-hw, -deep, top), at(hw, -deep, top), at(hw, -deep, back), at(-hw, -deep, back)], [-fx, 0, -fz], shade(0.7));
  lecternQuad(sink, [at(-hw, deep, top), at(hw, deep, top), at(hw, deep, front), at(-hw, deep, front)], [fx, 0, fz], shade(0.8));
  for (const s of [-1, 1]) {
    const side = [at(s * hw, -deep, top), at(s * hw, deep, top), at(s * hw, deep, front), at(s * hw, -deep, back)];
    lecternQuad(sink, side, [rx * s, 0, rz * s], shade(0.75));
  }
  // the book: its two pages, a hair over the desk
  const [v0, v1] = [-deep + 0.06, deep - 0.06];
  for (const [u0, u1] of [
    [-hw + 0.04, -spine / 2],
    [spine / 2, hw - 0.04],
  ])
    lecternQuad(
      sink,
      [at(u0, v0, slope(v0) + lift), at(u1, v0, slope(v0) + lift), at(u1, v1, slope(v1) + lift), at(u0, v1, slope(v1) + lift)],
      [0, 1, 0],
      page,
      glow,
    );
  return sinkMesh(sink);
}
// The lectern q: its desk and book, when in view
function drawLectern(q, mesh) {
  if (R.boxVisible([q.x - 0.6, 0, q.z - 0.6, q.x + 0.6, 1.5, q.z + 0.6])) R.drawMesh(mesh, q.x, 0, q.z);
}
