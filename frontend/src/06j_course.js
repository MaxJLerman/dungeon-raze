// ---- a world of blocks as a place to be ----
// docs/notes/height.md. In the co-op host copy (no DOM, nothing of 05 or 07 on
// but what t26-build lists).

// clear air and an even light, as a jump is judged by what is seen far off
const ENV_COURSE = { amb: [0.5, 0.53, 0.6], fog: [0.035, 0.045, 0.065], fogD: 0.011 };
// Puts the player at the start of the world w (blockWorld), its moving blocks at
// the start of their clock. The zone is "course": no run, and so nothing to
// record, no map, score or run timer, and no gate left, so Return to base goes
// to the hall's own start, or from a world with a doorway in the hall in front of that
// (toBase).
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

// ---- the worlds of courses: the test world and the Obstacle Yard (COURSE_WORLDS) ----
// G.course is { at, rise, trap, came } there and null in every other world
// (resetRun): at, the id of the course the player last stood in, null on the
// middle platform; rise, on the rising floor's course alone, { y, v, on, i }:
// its top, its speed, whether it is rising and which climb it is under; trap,
// on the fight's alone, { t, x, z, lv }: the seconds since its last slam, its
// spot and its level; came, whether they came by a doorway and have held the move
// ever since, so that no doorway takes them yet.

// Opens the test world, or the world of courses of another name, with the player
// at the course id's pad, or at the middle with none
function enterCourse(id = null, world = "course") {
  enterBlocks(COURSE_WORLDS[world]());
  G.course = { at: courseOf(G.world, id) ? id : null, rise: null, came: false };
  courseReset();
}
// The rising floor of climb i of the course c, where it starts, still
function riseFresh(c, i = 0) {
  const k = c.climbs[i];
  return { y: k.from, v: k.v, on: false, i };
}
// The trap of the course c, at the start of its clock, or null with none
const trapFresh = (c) => (c && c.trap ? { t: 0, x: c.trap.x, z: c.trap.z, lv: c.trap.y } : null);
// The enemies of the course id (the one the player is at if not given), made
// anew at their posts on their levels: the fight's foes, none on any other.
// Made when the player walks into the course and at its every start; they
// have no slot, so they pay no score (scorePays). A door one is posted behind is shut
// again, as nothing else keeps it asleep; the rest of the course goes on as it was.
function courseFoes(id = G.course && G.course.at) {
  const c = courseOf(G.world, id);
  foesMake((c && c.foes) || []);
}
// The world's enemies, made anew from a list of spawns in place of those there are
function foesMake(list) {
  const p = G.player;
  G.enemies = list.map((s) => makeEnemy(s));
  for (const e of G.enemies) if (e.door) doorReset(G.world, e.door, p);
  // nothing of the player's may hold on to a foe that is gone
  if (p) {
    p.lock = null;
    p.gT = null;
  }
}
// The world of blocks w from its start, with a fresh player at pad, { x, y, z, yaw }: its
// clock at 0, full health and nothing left of the last go. Nothing is recorded (the zone
// has no run). G.course and G.climb are null after it (resetRun).
function blocksBegin(w, pad) {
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
}
// Starts the course the player is at over: its moving blocks at the start of
// their clock, its rising floor at its start, and the player at its pad, or
// the middle's spawn (blocksBegin).
function courseReset() {
  const w = G.world,
    { at, came } = G.course,
    c = courseOf(w, at),
    pad = c ? c.pad : { x: w.spawn.x, y: w.spawnY, z: w.spawn.z, yaw: w.spawnYaw };
  blocksBegin(w, pad);
  if (c && c.foes) courseFoes(at);
  G.course = { at, rise: c && c.climbs ? riseFresh(c) : null, trap: trapFresh(c), came: !!came };
}
// The doorway of the world w the player p stands within the reach of, or undefined
function wayUnder(w, p) {
  if (p.air) return undefined;
  return (w.ways || []).find((q) => sameLevel(p.y, q.y) && Math.hypot(p.x - q.x, p.z - q.z) <= COURSE_WAY.near);
}
// Through the doorway way, of a world of courses (w.ways) or of the hall
// (hubDoorways): to the tower, which may ask first, or to a world of courses, where
// no doorway takes the player until they let the move go
function wayGo(way) {
  if (way.to === "tower") return towerGo(way);
  SFX.cross();
  enterCourse(null, way.to);
  G.course.came = true;
}
// One step of a world of courses, after the blocks' and before the player's: a
// player squeezed by a moving block, under a course's kill height or touched
// by the rising floor starts the course over, and one in a doorway goes to its
// world. Where they arrive the doorway back is right behind them, so one who backed
// into it would go to and fro without end: none takes them again until they have let
// the move go once (came). A dead one waits for respawn.
function courseUpdate(dt) {
  const k = G.course;
  if (!k) return;
  const w = G.world,
    p = G.player;
  // asked in every state, so that letting go always counts
  if (k.came && !moveAsked()) k.came = false;
  if (p.state === "dead") return;
  if (courseSqueezed(w, p)) return courseReset();
  const under = wayUnder(w, p),
    way = !k.came && !G.askOff && under;
  // "Stay out" of the tower's doorway keeps it quiet until they have left it
  if (!under) G.askOff = false;
  if (way) return wayGo(way);
  // the course stood in, and its rising floor
  if (!p.air) {
    const c = courseAt(w, p.x, p.z),
      id = c ? c.id : null,
      was = courseOf(w, k.at);
    if (id !== k.at) {
      k.rise = c && c.climbs ? riseFresh(c) : null;
      k.trap = trapFresh(c);
    }
    k.at = id;
    // walking into the fight makes its foes; out of it, they go
    if (c !== was && ((c && c.foes) || (was && was.foes))) courseFoes();
  }
  const c = courseOf(w, k.at);
  if (p.y < (c ? c.kill : w.midKill)) return courseReset();
  if (k.trap) trapStep(k.trap, dt);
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
// One step of the fight's trap: the red ring COURSE_TRAP.warn before each slam,
// and the slam, which hurts a player within its r as a ground attack does
function trapStep(tr, dt) {
  const T = COURSE_TRAP,
    p = G.player,
    was = tr.t;
  tr.t += dt;
  if (was < T.every - T.warn && tr.t >= T.every - T.warn)
    G.rings.push({ x: tr.x, z: tr.z, y: tr.lv, r: T.r, t: 0, dur: T.warn, kind: "warn", c: RED });
  if (tr.t < T.every) return;
  tr.t -= T.every;
  SFX.slam();
  G.shake = Math.max(G.shake, 0.6);
  G.rings.push({ x: tr.x, z: tr.z, y: tr.lv, r: T.r, t: 0, dur: 0.45, kind: "shock", c: RED });
  sparks(tr.x, tr.lv + 0.3, tr.z, 30, [1, 0.5, 0.2], 9, 0.6, 0.16);
  if (Math.hypot(p.x - tr.x, p.z - tr.z) < T.r)
    hurtPlayer(T.dmg, null, { dmg: T.dmg, px: tr.x, pz: tr.z, lv: tr.lv, ground: 0.4 });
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
// beside a lift's top, or riding one, is never squeezed; but a stream going down is
// a wall until it is gone, however low (blockWall). A stream is judged by
// the way it goes, not by its coming up or going down, and one that meets a body
// with its side or a corner may also push it out past that, as into an alcove. A
// falling stone is judged by its fall, as a lift is, and a door never squeezes.
function courseSqueezed(w, p) {
  const roomFor = (o) => blockFree(w, o, p.r - SQUEEZE_IN, p.y, JUMP.body, JUMP.step) && w.fieldAt(o.x, o.z) >= p.r;
  for (const b of w.blocks) {
    const far = blockFar(b, p.x, p.z);
    if (!b.mv || b.door || !blockWall(b, p.y, JUMP.body, JUMP.step) || far >= p.r - SQUEEZE_IN) continue;
    const ax = b.mv.kind === "fall" ? "y" : b.mv.ax,
      stream = b.mv.kind === "stream",
      // a stream that has just started over has no travel, but still its way
      d = stream ? b.mv.len : b["d" + ax];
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
    if (roomFor(o)) continue;
    if (!stream || far === 0) return true;
    const q = { x: p.x, z: p.z };
    blockPush(w, q, p.r, p.y, JUMP.body, JUMP.step);
    if (!roomFor(q)) return true;
  }
  return false;
}
