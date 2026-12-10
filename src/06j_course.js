// ---- a world of blocks as a place to be ----
// docs/notes/height.md. In the co-op host copy (no DOM, nothing of 05 or 07 on
// but what t26-build lists).

// clear air and an even light, as a jump is judged by what is seen far off
const ENV_COURSE = { amb: [0.5, 0.53, 0.6], fog: [0.035, 0.045, 0.065], fogD: 0.011 };
// Puts the player at the start of the world w (blockWorld), its moving blocks at
// the start of their clock. The zone is "course": no run, and so nothing to
// record, no map, score or run timer, and no gate left, so Return to base goes
// to the hall's own start.
function enterBlocks(w) {
  // leaving a co-op run ends co-op before the world goes, as enterHub does
  if (NET && NET.client) coopEnd("left");
  G.zone = "course";
  G.grade = null;
  G.gid = null;
  setEnv(ENV_COURSE);
  blocksReset(w);
  G.world = w;
  SFX.setEcho(!!w.sewer);
  R.setWorld(w.pos, w.col, w.mat, w.pieces);
  resetRun();
  G.player = makePlayer(OPT.cls);
  G.checkpoint = null;
  spawnEnemies();
  snapCam();
}
