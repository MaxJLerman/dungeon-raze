// ---------- moving blocks and the rising floor, drawn ----------
// docs/notes/height.md and rendering.md ("Blocks"). The world's mesh holds only
// the blocks that do not move. Each moving one has a mesh of its own made as the
// still ones are (blockFaces), at the middle of its way, and is drawn moved to
// where its clock puts it: so it has the material, the faces' turning and the
// see-through rule of the rest.

// The meshes for the world they were made for: movers by block, and the rising
// floor's by climb. Freed when the world changes.
const BLOCK_DRAW = { w: null, movers: [], rises: [] };
// The rising floor's look, a first guess: a hot glowing top over dark red sides,
// DEEP metres down from its top, so that it reaches past the floor
const RISE_LOOK = { top: hexc(0xff6a2a), side: hexc(0x8a2410), glow: 0.8, deep: 30 };
// The meshes of the world w, made when it is first drawn
function blockDraws(w) {
  const d = BLOCK_DRAW;
  if (d.w === w) return d;
  for (const m of [...d.movers, ...d.rises]) R.freeMesh(m.mesh);
  d.w = w;
  d.movers = [];
  d.rises = [];
  for (const b of w.blocks) {
    if (!b.mv) continue;
    const { ax, lo, hi } = b.mv,
      mid = { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1, pad: b.pad, run: b.run },
      sink = meshSink();
    mid[ax + "0"] = lo;
    mid[ax + "1"] = hi;
    blockFaces(sink, mid);
    d.movers.push({ b, mesh: R.mesh(new Float32Array(sink.P), new Uint8Array(sink.C), new Uint8Array(sink.M)) });
  }
  const c = courseOf(w, "rise");
  if (c)
    for (const k of c.climbs) {
      const sink = meshSink(),
        K = RISE_LOOK,
        { x0, x1, z0, z1 } = k,
        y0 = -K.deep,
        quad = (a, b, e, f, col) => {
          sink.tri(a, b, e, col, K.glow, MAT.BLOCK);
          sink.tri(a, e, f, col, K.glow, MAT.BLOCK);
        };
      // its top at 0, moved up to the floor's height as it is drawn
      quad([x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], K.top);
      quad([x1, y0, z0], [x0, y0, z0], [x0, 0, z0], [x1, 0, z0], K.side);
      quad([x0, y0, z1], [x1, y0, z1], [x1, 0, z1], [x0, 0, z1], K.side);
      quad([x0, y0, z0], [x0, y0, z1], [x0, 0, z1], [x0, 0, z0], K.side);
      quad([x1, y0, z1], [x1, y0, z0], [x1, 0, z0], [x1, 0, z1], K.side);
      d.rises.push({ k, mesh: R.mesh(new Float32Array(sink.P), new Uint8Array(sink.C), new Uint8Array(sink.M)) });
    }
  return d;
}
// The moving blocks of the world, each where its clock puts it, those in view
function drawBlocks() {
  for (const { b, mesh } of blockDraws(G.world).movers) {
    if (!R.boxVisible([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1])) continue;
    const ax = b.mv.ax;
    R.drawMesh(mesh, ax === "x" ? b.x0 - b.mv.lo : 0, ax === "y" ? b.y0 - b.mv.lo : 0, ax === "z" ? b.z0 - b.mv.lo : 0);
  }
}
// The rising floor under the climb it is for, at its height
function drawRise() {
  const r = G.course && G.course.rise;
  if (!r) return;
  const q = blockDraws(G.world).rises[r.i];
  if (q) R.drawMesh(q.mesh, 0, r.y, 0);
}
