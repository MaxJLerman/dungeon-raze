// ---- the obstacle pieces: what sets a stone falling and a door open ----
// docs/notes/height.md, "Obstacle pieces". In the co-op host copy (no DOM, nothing
// of 05 or 07 on). How the pieces move is in 03h_blocks.js (FALLER, DOOR). Nothing
// here may name a course: any world of blocks can place them.

// Sets off the pieces the player p is at, asked in update just before the blocks'
// step: a falling stone they stand on or hang from, and a door they are near. Each
// makes its sound there, so none is made far from the player.
function blocksWake(w, p) {
  if (!w.blocks.length) return;
  const held = p.hang ? p.hang.b : p.on;
  for (const b of w.blocks) {
    if (b.door) doorWake(w, b, p);
    else if (b === held && b.mv && b.mv.kind === "fall" && b.began === null) {
      b.began = w.blockT;
      SFX.crack();
    }
  }
}
// A real door opens for a player within DOOR.near whose body meets its heights; a
// fake one rattles once each time they come within DOOR.rattle (b.close: they are)
function doorWake(w, b, p) {
  const far = blockMeets(b, p.y, p.y + JUMP.body) ? blockFar(b, p.x, p.z) - BLOCK_EPS : Infinity;
  if (b.door === "fake") {
    const close = far <= DOOR.rattle;
    if (close && !b.close) SFX.rattle();
    b.close = close;
    return;
  }
  if (!doorShut(b) || far > DOOR.near) return;
  b.began = w.blockT;
  SFX.door();
  // it is no wall to routes from now on, and those that went round it are asked anew
  levelsStale(w);
  for (const e of G.enemies) e.route = null;
}
