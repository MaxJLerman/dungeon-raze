// ---------- moving blocks and the rising floor, drawn ----------
// docs/notes/height.md and rendering.md ("Blocks"). The world's mesh holds only
// the blocks that do not move. Each moving one has a mesh of its own made as the
// still ones are (blockFaces), at the place it was given (b.base), and is drawn
// moved to where its clock puts it: so it has the material, the faces' turning and the
// see-through rule of the rest. A stream's is made by streamFaces, in a look of its own.
// Doors, a fake too, and a stone set off are drawn by 07n_pieces.js.

// The meshes for the world they were made for: movers by block, the rising floor's
// by climb, the pieces' (pieceDraws) and the Lava Tower's lava (towerSheet, null in any
// other world). Freed when the world changes.
const BLOCK_DRAW = { w: null, movers: [], rises: [], pieces: [], sheet: null };
// The mesh of what is in a meshSink
const sinkMesh = (s) => R.mesh(new Float32Array(s.P), new Uint8Array(s.C), new Uint8Array(s.M));
// The box of a moving block where it was given
function blockGiven(b) {
  const { x0, y0, z0 } = b.base;
  return { x0, x1: x0 + b.x1 - b.x0, y0, y1: y0 + b.y1 - b.y0, z0, z1: z0 + b.z1 - b.z0, pad: b.pad, run: b.run };
}
// The rising floor's look, a first guess: a hot glowing top over dark red sides,
// DEEP metres down from its top, so that it reaches past the floor
const RISE_LOOK = { top: hexc(0xff6a2a), side: hexc(0x8a2410), glow: 0.8, deep: 30 };
// The meshes of the world w, made when it is first drawn
function blockDraws(w) {
  const d = BLOCK_DRAW;
  if (d.w === w) return d;
  for (const m of [...d.movers, ...d.rises]) R.freeMesh(m.mesh);
  freePieces(d.pieces);
  if (d.sheet) R.freeMesh(d.sheet);
  d.w = w;
  d.movers = [];
  d.rises = [];
  for (const b of w.blocks) {
    if (!b.mv || b.door) continue;
    const sink = meshSink();
    if (b.mv.kind === "stream") streamFaces(sink, b);
    else blockFaces(sink, blockGiven(b));
    d.movers.push({ b, mesh: sinkMesh(sink) });
  }
  d.pieces = pieceDraws(w);
  d.sheet = w.tower ? towerSheet() : null;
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
      d.rises.push({ k, mesh: sinkMesh(sink) });
    }
  return d;
}
// The moving blocks of the world, each where its clock puts it, those in view and near
// enough (towerNear), but a stone that is hot (stoneHot): drawPieces has that
function drawBlocks() {
  for (const { b, mesh } of blockDraws(G.world).movers) {
    if (!towerNear(b) || stoneHot(b) > 0 || !R.boxVisible([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1])) continue;
    R.drawMesh(mesh, b.x0 - b.base.x0, b.y0 - b.base.y0, b.z0 - b.base.z0);
  }
}
// The rising floor under the climb it is for, at its height
function drawRise() {
  const r = G.course && G.course.rise;
  if (!r) return;
  const q = blockDraws(G.world).rises[r.i];
  if (q) R.drawMesh(q.mesh, 0, r.y, 0);
}
