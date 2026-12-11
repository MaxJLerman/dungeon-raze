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

// ---- the test world (genCourse, 03i_course.js) ----
// G.course is { at, rise } there and null in every other world (resetRun): at,
// the id of the course the player last stood in, null on the middle platform;
// rise, on the rising floor's course alone, { y, v, on, i }: its top, its
// speed, whether it is rising and which climb it is under.

// Opens the test world, with the player at the course id's pad, or at the
// middle with none
function enterCourse(id = null) {
  enterBlocks(genCourse());
  G.course = { at: courseOf(G.world, id) ? id : null, rise: null };
  courseReset();
}
// The rising floor of climb i of the course c, where it starts, still
function riseFresh(c, i = 0) {
  const k = c.climbs[i];
  return { y: k.from, v: k.v, on: false, i };
}
// Starts the course the player is at over: its moving blocks at the start of
// their clock, its rising floor at its start, and the player at its pad, or
// the middle's spawn, with full health and nothing left of the last go. Nothing
// is recorded (the zone has no run).
function courseReset() {
  const w = G.world,
    at = G.course.at,
    c = courseOf(w, at),
    pad = c ? c.pad : { x: w.spawn.x, y: w.spawnY, z: w.spawn.z, yaw: w.spawnYaw };
  blocksReset(w);
  resetRun();
  const p = (G.player = makePlayer(OPT.cls));
  p.x = pad.x;
  p.z = pad.z;
  p.yaw = pad.yaw;
  heightClear(p, pad.y);
  G.checkpoint = null;
  spawnEnemies();
  snapCam();
  G.course = { at, rise: c && c.climbs ? riseFresh(c) : null };
}
// One step of the test world, after the blocks' and before the player's: a
// player squeezed by a moving block, under a course's kill height or touched
// by the rising floor starts the course over. A dead one waits for respawn.
function courseUpdate(dt) {
  const k = G.course;
  if (!k) return;
  const w = G.world,
    p = G.player;
  if (p.state === "dead") return;
  if (courseSqueezed(w, p)) return courseReset();
  // the course stood in, and its rising floor
  if (!p.air) {
    const c = courseAt(w, p.x, p.z),
      id = c ? c.id : null;
    if (id !== k.at) k.rise = c && c.climbs ? riseFresh(c) : null;
    k.at = id;
  }
  const c = courseOf(w, k.at);
  if (p.y < (c ? c.kill : w.midKill)) return courseReset();
  const r = k.rise;
  if (!r) return;
  const inside = (a) => p.x >= a.x0 && p.x <= a.x1 && p.z >= a.z0 && p.z <= a.z1;
  // standing on a later climb's landing ends the climb behind
  if (!p.air)
    for (let i = r.i + 1; i < c.climbs.length; i++)
      if (inside(c.climbs[i].land)) {
        k.rise = riseFresh(c, i);
        return;
      }
  const cl = c.climbs[r.i];
  // it starts with the first jump made on the landing or the climb
  if (!r.on && p.air && p.leapt && (inside(cl) || inside(cl.land))) r.on = true;
  if (r.on) r.y = Math.min(cl.to, r.y + r.v * dt);
  if (inside(cl) && p.y <= r.y) courseReset();
}
// How far into a body a moving block must be before it counts as in it
const SQUEEZE_IN = 0.01;
// Whether a moving block has come into the player with nowhere for them to go,
// asked after the blocks' step and before the player's, so before anything has
// pushed them out of it. Out is the way the block goes: a body it comes into
// from the side has room past the block's face; one it comes down on with its
// middle outside it has room just off its edge, where the player's own step
// pushes it; one it comes down on with its middle under it, in the air, has
// room under it, and is put there now. Lips (JUMP.step) are no wall, so a player
// beside a lift's top, or riding one, is never squeezed.
function courseSqueezed(w, p) {
  const roomFor = (o) => blockFree(w, o, p.r - SQUEEZE_IN, p.y, JUMP.body, JUMP.step) && w.fieldAt(o.x, o.z) >= p.r;
  for (const b of w.blocks) {
    const far = blockFar(b, p.x, p.z);
    if (!b.mv || !blockWall(b, p.y, JUMP.body, JUMP.step) || far >= p.r - SQUEEZE_IN) continue;
    const ax = b.mv.ax,
      d = b["d" + ax];
    if (ax === "y") {
      // a block going up is under the feet: it carries them
      if (d >= 0) continue;
      if (far > 0) {
        // the nearest place clear of it, straight out from its edge
        const x = clamp(p.x, b.x0, b.x1),
          z = clamp(p.z, b.z0, b.z1),
          k = p.r / far;
        if (roomFor({ x: x + (p.x - x) * k, z: z + (p.z - z) * k })) continue;
        return true;
      }
      const y = b.y0 - JUMP.body - BLOCK_EPS;
      if (!p.air || AFLOAT[p.state] || y < supportAt(w, p.x, p.z, p.y).y) return true;
      p.y = y;
      p.vy = Math.min(p.vy, blockSpeed(w, b, "y"));
      continue;
    }
    const o = { x: p.x, z: p.z };
    o[ax] = d > 0 ? b[ax + "1"] + p.r : b[ax + "0"] - p.r;
    if (!roomFor(o)) return true;
  }
  return false;
}
