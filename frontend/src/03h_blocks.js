// ---------- blocks: solid boxes over the map, and a world made of them ----------
// docs/notes/height.md. In the co-op host copy (no DOM, nothing of 05 or 07 on).
// A world's blocks (w.blocks) lie straight to the map's axes. Every world has the
// list, empty but in a world of blocks, and with it empty each question below
// gives the answer the world gave before there were blocks.
// A block is { x0, x1, y0, y1, z0, z1, mv, dx, dy, dz, run, pad, door }. mv is null or
// how it moves, by its kind (mvAt): with none it sways, { ax, amp, per, ph, lo,
// hi }, amp * sin(TAU * (t / per + ph)) along the axis ax from its middle place,
// lo to hi; a "stream" travels one way, over and over (STREAM); a "fall" and a
// "door" go down once set off (FALLER, DOOR) and have began, the clock when they
// were, or null. One that moves also has base, { x0, y0, z0 }, its place as given,
// which its clock's place is counted from. dx, dy and dz are how far its last step took it. run is null or
// { x0, x1, z0, z1 }, which of its faces can be run along (the wall run), and pad
// whether its top is a jump pad. door is "real", "fake" (a still block that looks
// like one and never opens) or null. A fake also has close, whether the player is near
// and it has rattled at them (doorWake, 06n_pieces.js).
// JUMP (06i_height.js) is declared after this file: read it only when a
// function runs.

// Heights and gaps this close count as touching and no more, so that feet on a
// top, a head at an underside and a body flush with a side stay so after rounding.
const BLOCK_EPS = 0.001;
// How often blockPush looks again for a block the last push left it in. Most
// pushes need one or two; two corners only just too near each other for the body
// need the most, as each push undoes most of the last.
const BLOCK_PASSES = 100;
// A stream is mv of { kind: "stream", ax: "x" | "z", len, v, v1, ph, sink }: the
// block goes len metres (signed) along ax from the place given, then starts over
// there. v1 is its speed where it starts (v if not given) and v where it ends,
// both over 0. It comes up out of the ground over the first sink metres of its
// way and goes down into it over the last, first guess.
const STREAM = { sink: 1.5 };
// A falling stone is mv of { kind: "fall", depth }. Set off by a player who stands on it or
// hangs from it (blocksWake, 06n_pieces.js), it holds for shake, falls as the player
// does to depth under its place, comes back up over up from gone after its fall
// began, and waits to be set off again. Seconds and metres, first guesses. One given a
// depth of its own comes back at the same speed, so it takes longer the deeper it goes.
const FALLER = { shake: 0.5, gone: 4, up: 0.6, depth: 5 };
// A door is mv of { kind: "door" }: set off by a player within near of it who could see
// it (doorSeen, 06n_pieces.js), it goes down into the ground over t and stays there
// until the blocks start over. A fake is a still block (more.door) that rattles at a
// player within rattle of it, by the same rule.
const DOOR = { near: 3, t: 0.5, rattle: 1 };

// Blocks from [x, y, z, w, h, d, mv?, more?]: x and z its middle, y its top, w, h
// and d its size along x, y and z. A moving one is where its clock's 0 puts it.
// more is { run, pad, door }, all optional: run the names of the faces that can be run
// along, of "x0 x1 z0 z1" (as "x0 z1"), pad true for a jump pad, and door "fake" for
// a door that never opens ("real" goes with an mv of that kind, which gives it
// too). A stream's mv also gets deep, how far under its place it starts and ends: its height and
// 0.05 m, so that its top is never level with the ground it went into; wide and
// high, its size along ax and up; turn, how many whole ways it has made; over,
// whether it started over in its last step; and heard, the turn it was last heard in
// (streamWake).
function makeBlocks(list) {
  return list.map(([x, y, z, w, h, d, mv = null, more = {}]) => {
    const run = more.run ? more.run.split(/\s+/) : null;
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
      run: run && { x0: run.includes("x0"), x1: run.includes("x1"), z0: run.includes("z0"), z1: run.includes("z1") },
      pad: !!more.pad,
      door: more.door || (mv && mv.kind === "door" ? "real" : null),
    };
    if (mv) {
      b.base = { x0: b.x0, y0: b.y0, z0: b.z0 };
      b.mv = MV_MAKE[mv.kind || "sway"](mv, b);
      blockStart(b);
    }
    if (b.door === "fake") b.close = false;
    return b;
  });
}
// The mv of the block b, as it is kept, from the one given
function swayMv({ ax, amp, per, ph = 0 }, b) {
  return { ax, amp, per, ph, lo: b[ax + "0"], hi: b[ax + "1"] };
}
function streamMv({ ax, len, v, v1 = v, ph = 0, sink = STREAM.sink }, b) {
  const high = b.y1 - b.y0;
  return { kind: "stream", ax, len, v, v1, ph, sink, deep: high + 0.05, wide: b[ax + "1"] - b[ax + "0"], high, turn: 0, over: false, heard: null };
}
// What goes down where it stands: top is the height of its top when up, and last
// the clock it was set off at the last time it has come back from. depth is there on a
// stone that was given one alone (fallAt)
function dropMv({ kind, depth }, b) {
  const high = b.y1 - b.y0,
    mv = { kind, high, top: b.y1, deep: high + 0.05, last: null };
  return depth === undefined ? mv : { ...mv, depth };
}
const MV_MAKE = { sway: swayMv, stream: streamMv, fall: dropMv, door: dropMv };
// Where what moves by mv is at the time t of the clock, from the place it was
// given: { d, dy, v, vy, turn }, d metres along mv.ax and dy metres up (0 or
// less), v and vy the speed of each, and turn how many whole ways a stream has
// made, or 1 once a falling stone is back. For a stone and a door t is the seconds
// since it was set off (blockClock). Asks mv alone, so it serves what is no block too.
function mvAt(mv, t) {
  if (mv.kind === "stream") return streamAt(mv, t);
  if (mv.kind === "fall") return fallAt(t, mv.depth);
  if (mv.kind === "door") return doorAt(mv, t);
  const { amp, per, ph = 0 } = mv,
    a = TAU * (t / per + ph);
  return { d: amp * Math.sin(a), dy: 0, v: ((amp * TAU) / per) * Math.cos(a), vy: 0, turn: 0 };
}
function streamAt({ len, v, v1 = v, ph = 0, sink = STREAM.sink, deep = 0 }, t) {
  const L = Math.abs(len),
    way = Math.sign(len),
    // its speed falls by k for each metre it goes, so it is v1 * exp(-k * age)
    k = (v1 - v) / L,
    T = k ? Math.log(v1 / v) / k : L / v,
    q = t / T + ph,
    turn = Math.floor(q),
    age = T * (q - turn),
    s = k ? (v1 / k) * (1 - Math.exp(-k * age)) : v * age,
    speed = k ? v1 * Math.exp(-k * age) : v,
    up = s < sink,
    down = !up && L - s < sink,
    slope = (deep / sink) * speed;
  return {
    d: way * s,
    dy: up ? -deep * (1 - s / sink) : down ? -deep * (1 - (L - s) / sink) : 0,
    v: way * speed,
    vy: up ? slope : down ? -slope : 0,
    turn,
  };
}
// A stone t seconds after it was set off, which sinks depth metres
function fallAt(t, depth = FALLER.depth) {
  const { shake, gone } = FALLER,
    up = FALLER.up * (depth / FALLER.depth),
    s = t - shake,
    back = s - gone,
    at = (dy, vy, turn = 0) => ({ d: 0, dy, v: 0, vy, turn });
  if (s <= 0) return at(0, 0);
  // a rounding short of back is back
  if (back >= up - 1e-9) return at(0, 0, 1);
  if (back > 0) return at((depth * back) / up - depth, depth / up);
  const g = gravity(),
    y = (g * s * s) / 2;
  return y < depth ? at(-y, -g * s) : at(-depth, 0);
}
function doorAt({ deep = 0 }, t) {
  const k = clamp(t / DOOR.t, 0, 1);
  return { d: 0, dy: -deep * k, v: 0, vy: k > 0 && k < 1 ? -deep / DOOR.t : 0, turn: 0 };
}
// The time a moving block's place is counted on, at the time t of the world's clock:
// that clock, but for one that waits to be set off the seconds since it was, 0
// before. One that has come back still counts from its last time, so that its
// speed a moment ago can be asked.
function blockClock(b, t) {
  if (b.began === undefined) return t;
  const from = b.began ?? b.mv.last;
  return from === null ? 0 : Math.max(0, t - from);
}
// Whether a block is a door that is shut: a fake, or a real one not set off. One on
// its way down is not.
function doorShut(b) {
  return b.door === "fake" || (b.door === "real" && b.began === null);
}
// A moving block put where its clock says. The place is worked out from the
// clock and never added up, so the same clock always gives the same place. A
// stream that starts over in the step has not travelled: it carries and pushes
// nobody back to its start.
function blockPlace(b, t) {
  if (b.began !== undefined) return dropPlace(b, t);
  const { ax, lo, hi } = b.mv,
    m = mvAt(b.mv, t),
    was = b[ax + "0"];
  if (b.mv.kind === "stream") {
    const y = b.y0,
      over = (b.mv.over = m.turn !== b.mv.turn);
    b[ax + "0"] = b.base[ax + "0"] + m.d;
    b[ax + "1"] = b[ax + "0"] + b.mv.wide;
    b.y0 = b.base.y0 + m.dy;
    b.y1 = b.y0 + b.mv.high;
    b["d" + ax] = over ? 0 : b[ax + "0"] - was;
    b.dy = over ? 0 : b.y0 - y;
    b.mv.turn = m.turn;
    return;
  }
  b[ax + "0"] = lo + m.d;
  b[ax + "1"] = hi + m.d;
  b["d" + ax] = b[ax + "0"] - was;
}
// The same for a stone and a door. A stone that is back waits to be set off again.
function dropPlace(b, t) {
  const m = mvAt(b.mv, blockClock(b, t)),
    y = b.y0;
  b.y0 = b.base.y0 + m.dy;
  b.y1 = b.mv.top + m.dy;
  b.dy = b.y0 - y;
  if (!m.turn || b.began === null) return;
  b.mv.last = b.began;
  b.began = null;
}
// A moving block put at its clock's 0, not set off, with no travel: nobody is
// carried there
function blockStart(b) {
  if (b.mv.kind === "fall" || b.mv.kind === "door") b.began = b.mv.last = null;
  blockPlace(b, 0);
  b.dx = b.dy = b.dz = 0;
  if (b.mv.over) b.mv.over = false;
  if (b.mv.kind === "stream") b.mv.heard = null;
}
// Starts the world's clock over, with its moving blocks and its hazards
function blocksReset(w) {
  if (!w.blocks.length) return;
  w.blockT = 0;
  // a door that shuts again is a wall again to the levels
  if (w.blocks.some((b) => b.door === "real" && !doorShut(b))) levelsStale(w);
  for (const b of w.blocks) {
    if (b.mv) blockStart(b);
    if (b.door === "fake") b.close = false;
  }
  hazardsReset(w);
}
// Shuts a door that has been set off, at once and alone, the clock going on. Not on the
// body p of radius r, if one is in the doorway: it stays open then.
function doorReset(w, b, p) {
  if (doorShut(b) || (p && blockFar(b, p.x, p.z) < p.r)) return;
  blockStart(b);
  levelsStale(w);
}
// Moves the world's clock on and its moving blocks with it
function blocksStep(w, dt) {
  if (!w.blocks.length) return;
  w.blockT = (w.blockT || 0) + dt;
  for (const b of w.blocks) if (b.mv) blockPlace(b, w.blockT);
}
// How fast a block moves along the axis ax ("x", "y" or "z") at the time t of the
// world's clock, now if not given
function blockSpeed(w, b, ax, t = w.blockT) {
  if (!b.mv) return 0;
  if (b.mv.ax === ax) return mvAt(b.mv, t).v;
  return ax === "y" ? mvAt(b.mv, blockClock(b, t)).vy : 0;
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
// Whether a block is a wall to a body from y to y + h: it reaches into those
// heights and its top is over y + skip, so it is no lip to be walked over. A
// stream or a door going down is never a lip: it stays a wall until it is gone, or
// the last of it would go into the feet of the body at its side.
function blockWall(b, y, h, skip) {
  return blockMeets(b, y, y + h) && (b.y1 > y + skip + BLOCK_EPS || (blockSinks(b) && b.mv.kind !== "fall"));
}
// Whether a block is one that goes down into the ground (a stream, a stone, a
// door) and did in its last step
function blockSinks(b) {
  return b.dy < 0 && !!b.mv && !!b.mv.kind;
}
// Whether a block is a stream that started over in its last step: what is held or
// stood on there has gone
function streamOver(b) {
  return !!b.mv && b.mv.over === true;
}
// Whether a body of radius r is clear of every block that is a wall to it. Only
// blocks are asked (roomAt asks the walls and the ceiling too).
function blockFree(w, o, r, y, h, skip) {
  for (const b of w.blocks)
    if (blockWall(b, y, h, skip) && blockFar(b, o.x, o.z) < r - BLOCK_EPS) return false;
  return true;
}
// Whether a middle going from a to o on the flat would go into or through one of
// walls (blockWalls) that it is not in already
function blockCross(walls, a, o) {
  const out = walls.filter((b) => blockFar(b, a.x, a.z) > 0);
  return blocksLine(out, a.x, 0, a.z, o.x, 0, o.z) < 1;
}
// The footprints of the blocks that are walls to a body, all of one height, as a
// low block beside a high one is one wall to it; b is the block
function blockWalls(w, y, h, skip) {
  return w.blocks
    .filter((b) => blockWall(b, y, h, skip))
    .map((b) => ({ x0: b.x0, x1: b.x1, y0: -1, y1: 1, z0: b.z0, z1: b.z1, b }));
}
// Pushes o out on the flat of every block that meets a body of radius r from y
// to y + h, but those whose top is at or under y + skip (a lip walked over).
// Returns the block it was furthest into, or null when it touched none. Each
// pass leaves the block the body is furthest into, so the order of the list
// does not matter and a seam in a wall of blocks does not catch. No pass takes
// the middle into or through another block: the pushing stops there. So where
// there is no room between two blocks the body is left without it (blockFree).
function blockPush(w, o, r, y, h, skip) {
  if (blockFree(w, o, r, y, h, skip)) return null;
  const walls = blockWalls(w, y, h, skip);
  let first = null;
  for (let i = 0; i < BLOCK_PASSES; i++) {
    let hit = null,
      deep = BLOCK_EPS,
      to = null;
    for (const b of walls) {
      const d = blockFar(b, o.x, o.z);
      if (r - d <= deep && d > 0) continue;
      // with its middle in the block it leaves by a face
      const e = d > 0 ? null : blockExit(w, walls, b, o, r),
        in_ = e ? r + e.d : r - d;
      if (in_ <= deep) continue;
      hit = b;
      deep = in_;
      to = e;
    }
    if (!hit) break;
    first = first || hit.b;
    if (!to) {
      const x = clamp(o.x, hit.x0, hit.x1),
        z = clamp(o.z, hit.z0, hit.z1),
        k = r / Math.hypot(o.x - x, o.z - z);
      to = { x: x + (o.x - x) * k, z: z + (o.z - z) * k };
    }
    if (blockCross(walls, o, to)) break;
    o.x = to.x;
    o.z = to.z;
  }
  return first;
}
// Where a body whose middle is in b, one of walls, leaves it, as { x, z, d }, d
// the way to the face: by the nearest face that is open where it leaves, or the
// nearest of all when none is. A face with another block or rock against it (a
// seam) is not open; one with another block near it is, and the next pass leaves
// that.
function blockExit(w, walls, b, o, r) {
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
        !walls.some((c) => c !== b && blockFar(c, q.fx, q.fz) === 0),
    ) || ways[0]
  );
}
// One flat part of a body's move, best under r long, and the push out of what it
// meets (blockPush). Returns the block touched, or null. A body that began clear
// of blocks always ends clear: where the whole move would not, it goes along one
// axis alone, the longer first, and else it stays. So it slides along a wall and
// is kept out of a gap too narrow for it, which pushes alone would let it creep
// into. One that began without room (a moving block came over it) is not held to
// that, so that it can get out. With no blocks it adds dx and dz and no more.
// Only blocks are asked: the walls are the caller's (w.resolve).
function blockWalk(w, o, dx, dz, r, y, h, skip) {
  if (!w.blocks.length) {
    o.x += dx;
    o.z += dz;
    return null;
  }
  const from = { x: o.x, z: o.z },
    held = blockFree(w, o, r, y, h, skip),
    // from clear of everything, a step this short cannot take the middle through
    // a block and end clear
    sure = held && Math.hypot(dx, dz) < r,
    wide = Math.abs(dx) >= Math.abs(dz);
  let hit = null;
  for (let i = 0; i < 3; i++) {
    o.x = from.x + (i === 0 || (i === 1) === wide ? dx : 0);
    o.z = from.z + (i === 0 || (i === 1) !== wide ? dz : 0);
    if (!sure && blockCross(blockWalls(w, y, h, skip), from, o)) continue;
    // null when the step met nothing, as nearly all do
    const b = blockPush(w, o, r, y, h, skip);
    hit = hit || b;
    if (!b) return hit;
    if (!held || blockFree(w, o, r, y, h, skip)) return hit;
  }
  o.x = from.x;
  o.z = from.z;
  return held ? hit : blockPush(w, o, r, y, h, skip);
}
// The lowest underside at or above y over any part of a body of radius r, or
// Infinity. The ceiling is not asked (ceilAt).
function blockUnder(w, x, z, y, r) {
  let low = Infinity;
  for (const b of w.blocks)
    if (b.y0 > y - BLOCK_EPS && b.y0 < low && blockFar(b, x, z) < r - BLOCK_EPS) low = b.y0;
  return low;
}
// How far along the line from a to b it goes into the box b less e on every side,
// 0 to 1 (0 from inside it), or 1 when it does not
function blockLine(b, e, ax, ay, az, bx, by, bz) {
  let t0 = 0,
    t1 = 1;
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? ax : i === 1 ? ay : az,
      d = (i === 0 ? bx : i === 1 ? by : bz) - a,
      lo = (i === 0 ? b.x0 : i === 1 ? b.y0 : b.z0) + e,
      hi = (i === 0 ? b.x1 : i === 1 ? b.y1 : b.z1) - e;
    if (d === 0) {
      if (a <= lo || a >= hi) return 1;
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
// How far along the line from a to b the first of a list of boxes stands, 0 to 1,
// or 1 when none does. Touching is not meeting: a line is stopped only
// BLOCK_EPS into a box, so it may start or end on any face, run along one, or be
// a rounding under a top. Boxes that share a face are one there: what that leaves
// open between them is filled (blockJoins), and then, as that still leaves a
// thread open where the edges of three or four boxes meet, once more.
function blocksLine(list, ax, ay, az, bx, by, bz) {
  const e = BLOCK_EPS;
  let t = 1,
    near = null;
  for (const b of list) {
    if (blockLine(b, -2 * e, ax, ay, az, bx, by, bz) === 1) continue;
    t = Math.min(t, blockLine(b, e, ax, ay, az, bx, by, bz));
    (near = near || []).push(b);
  }
  if (!near || near.length < 2) return t;
  const cut = near.map((b) => ({ x0: b.x0 + e, x1: b.x1 - e, y0: b.y0 + e, y1: b.y1 - e, z0: b.z0 + e, z1: b.z1 - e }));
  for (const j of blockJoins([...cut, ...blockJoins(cut)])) t = Math.min(t, blockLine(j, 0, ax, ay, az, bx, by, bz));
  return t;
}
// The boxes that fill the cracks between those of a list: for every two face to
// face along one axis, no further apart than the cut of both and a rounding,
// what lies between them, a little into each
function blockJoins(list) {
  const e = BLOCK_EPS,
    out = [];
  for (let i = 0; i < list.length; i++)
    for (let k = i + 1; k < list.length; k++) {
      const j = {};
      let cracks = 0;
      for (const ax of ["x", "y", "z"]) {
        const lo = Math.max(list[i][ax + "0"], list[k][ax + "0"]),
          hi = Math.min(list[i][ax + "1"], list[k][ax + "1"]),
          crack = lo >= hi;
        // one crack fills; two is an edge, and further apart is open
        if (crack) cracks += lo - hi <= 3 * e ? 1 : 3;
        j[ax + "0"] = crack ? hi - e / 2 : lo;
        j[ax + "1"] = crack ? lo + e / 2 : hi;
      }
      if (cracks === 1) out.push(j);
    }
  return out;
}
// How far along the line from a to b the first block stands, 0 to 1 (0 from
// inside one), or 1 when none does
function blockRay(w, ax, ay, az, bx, by, bz) {
  return blocksLine(w.blocks, ax, ay, az, bx, by, bz);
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

// ---- a level: the ground at one height, for the bodies on it ----
// An enemy keeps to its level (e.lv): it walks, routes and is pushed out of
// what it meets on the ground there, never off it (docs/notes/height.md,
// "Enemies on their level").

// How far outside its ground a level's field is true, metres; further out it
// stays at -LEVEL_OUT
const LEVEL_OUT = 6;
// The level lv of the world w, as fieldFns makes of a field: { fieldAt,
// resolve, los, route }, and everything else of w through it. Its field holds,
// at each point of w's grid, the distance inside the ground at lv (the tops at
// lv, and the floor where it is at lv) less every block that stands in a
// body's way there (a top over lv that reaches into lv to lv + JUMP.body), and
// no more than w's own field (walls, rock); true to LEVEL_OUT outside. Moving
// blocks are left out, but a shut door, which is a wall (doorShut). Made once a
// level and kept on w (w.levels), anew when w's list of blocks grows or shrinks.
// With no blocks it is w itself.
function levelOf(w, lv) {
  if (!w.blocks.length) return w;
  let L = w.levels;
  if (!L || L.n !== w.blocks.length) L = w.levels = { n: w.blocks.length, m: new Map() };
  const k = Math.round(lv * 1000) / 1000;
  let f = L.m.get(k);
  if (!f) L.m.set(k, (f = levelMake(w, k)));
  return f;
}
// Forgets w's levels, so each is made again when next asked: after its field
// changes (a cave-in's rock, as it comes down and as it goes; a door, as it is set
// off and as it shuts)
function levelsStale(w) {
  if (w.levels) w.levels = null;
}
function levelMake(w, lv) {
  const { minX, minZ, W, H } = w,
    W1 = W + 1,
    e = BLOCK_EPS,
    still = w.blocks.filter((b) => !b.mv),
    tops = still.filter((b) => Math.abs(b.y1 - lv) <= e),
    walls = w.blocks.filter((b) => (!b.mv || doorShut(b)) && b.y1 > lv + e && blockMeets(b, lv, lv + JUMP.body));
  // the floor, where it is at lv, as one top over the whole grid. It is taken
  // as flat, asked at the grid's middle: no world has a floor of two heights
  if (Math.abs(w.floorAt(minX + W / 2, minZ + H / 2) - lv) <= e)
    tops.push({ x0: minX - 1, x1: minX + W + 1, z0: minZ - 1, z1: minZ + H + 1 });
  const ground = (x, z) =>
    tops.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) &&
    !walls.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
  // The edges of the ground, as segments: every side of a top or a wall, cut
  // where the side of another crosses it, and of the pieces those whose two
  // sides are not both ground nor both not
  const segs = [],
    all = [...tops, ...walls],
    d = 1e-4;
  for (const b of all)
    for (const [ax, at, lo, hi] of [
      ["x", b.x0, b.z0, b.z1],
      ["x", b.x1, b.z0, b.z1],
      ["z", b.z0, b.x0, b.x1],
      ["z", b.z1, b.x0, b.x1],
    ]) {
      // a side at x = at (ax "x"), running in z from lo to hi, or the other way
      const o = ax === "x" ? "z" : "x",
        cuts = [lo, hi];
      for (const c of all)
        if (c[ax + "0"] <= at + e && c[ax + "1"] >= at - e)
          for (const v of [c[o + "0"], c[o + "1"]]) if (v > lo && v < hi) cuts.push(v);
      cuts.sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const a = cuts[i],
          c = cuts[i + 1];
        if (c - a < e) continue;
        const m = (a + c) / 2,
          gin = ax === "x" ? ground(at - d, m) : ground(m, at - d),
          gout = ax === "x" ? ground(at + d, m) : ground(m, at + d);
        if (gin !== gout) segs.push(ax === "x" ? [at, a, at, c] : [a, at, c, at]);
      }
    }
  // the distance to the nearest edge, out to LEVEL_OUT
  const D = new Float32Array(W1 * (H + 1)).fill(LEVEL_OUT);
  for (const [x0, z0, x1, z1] of segs) {
    const i0 = Math.max(0, Math.floor(x0 - LEVEL_OUT - minX)),
      i1 = Math.min(W, Math.ceil(x1 + LEVEL_OUT - minX)),
      j0 = Math.max(0, Math.floor(z0 - LEVEL_OUT - minZ)),
      j1 = Math.min(H, Math.ceil(z1 + LEVEL_OUT - minZ));
    for (let j = j0; j <= j1; j++) {
      const z = j + minZ,
        dz = Math.max(z0 - z, 0, z - z1);
      for (let i = i0; i <= i1; i++) {
        const x = i + minX,
          q = Math.hypot(Math.max(x0 - x, 0, x - x1), dz),
          k = j * W1 + i;
        if (q < D[k]) D[k] = q;
      }
    }
  }
  const F = new Float32Array(W1 * (H + 1));
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const x = i + minX,
        z = j + minZ,
        k = j * W1 + i;
      F[k] = Math.min(ground(x, z) ? D[k] : -D[k], w.fieldAt(x, z));
    }
  const f = fieldFns(F, minX, minZ, W, H);
  return Object.assign(Object.create(w), { lv, F, fieldAt: f.fieldAt, resolve: f.resolve, los: f.los, route: f.route });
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
  // the top of a jump pad, a bright green that glows more than a rim
  pad: hexc(0x35f0a0),
  padGlow: 0.75,
  // a face a wall run may use: a band of its own colour along the middle third
  // of its height
  run: hexc(0x4fb4ff),
  runGlow: 0.45,
  tile: 2,
};
// An open square world, half metres each way from 0, 0, with a flat floor at
// the height floor, a ceiling at ceil (not drawn) and the blocks of list
// (makeBlocks). spawn is { x, z, y }, y the height of the start (spawnY, 0 if
// not given). labels are the world's, as the hall's ({ x, y, z, text, range,
// rank }, rank null for a plain sign), and ropes its ropes ({ x, y, z, len }: the
// top each hangs from and its length). hazards are what only hits or pushes
// (makeHazards, 06n_pieces.js). It returns every field genWorld does,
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
  ropes = [],
  hazards = [],
} = {}) {
  const edge = Math.ceil(half) + 3,
    W = edge * 2,
    F = new Float32Array((W + 1) * (W + 1));
  for (let j = 0; j <= W; j++)
    for (let i = 0; i <= W; i++)
      F[j * (W + 1) + i] = Math.max(-3, half - Math.max(Math.abs(i - edge), Math.abs(j - edge)));
  const blocks = makeBlocks(list),
    { P, C, M } = blockMesh(blocks, half, floor);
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
    ropes,
    hazards: makeHazards(hazards),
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
    mat: blocks.length ? new Uint8Array(M) : null,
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
// Its mesh: the floor in tiles, and the blocks that do not move (07l_blocks.js
// draws those that do, and 07n_pieces.js every door, a fake too, so that both look
// the same). A world whose blocks are all of those gets one empty triangle of
// MAT.BLOCK, as that byte is what makes R.setWorld pick the see-through program.
function blockMesh(blocks, half, floor) {
  const K = BLOCK_LOOK,
    sink = meshSink();
  for (let i = 0, x = -half; x < half; i++, x += K.tile)
    for (let j = 0, z = -half; z < half; j++, z += K.tile) {
      const x1 = Math.min(x + K.tile, half),
        z1 = Math.min(z + K.tile, half),
        col = K.floor[(i + j) % 2];
      sink.tri([x, floor, z], [x, floor, z1], [x1, floor, z1], col, 0, 0);
      sink.tri([x, floor, z], [x1, floor, z1], [x1, floor, z], col, 0, 0);
    }
  const here = blocks.filter((b) => !b.mv && !b.door);
  for (const b of here) blockFaces(sink, b);
  if (blocks.length && !here.length) sink.tri([0, floor, 0], [0, floor, 0], [0, floor, 0], K.top, 0, MAT.BLOCK);
  return sink;
}
// A block's faces into a meshSink, all MAT.BLOCK and going round anticlockwise
// seen from outside, as the shader draws no inside of one: a light top, darker
// sides, a bright rim round the top's every edge, on the top and down the side,
// and a band along each face a wall run may use (run). K is its colours.
function blockFaces(sink, { x0, x1, y0, y1, z0, z1, pad, run }, K = BLOCK_LOOK) {
  const quad = (a, b, c, d, col, glow) => {
      sink.tri(a, b, c, col, glow, MAT.BLOCK);
      sink.tri(a, c, d, col, glow, MAT.BLOCK);
    },
    // a level rectangle at y that faces up, and an upright one over the line from a
    // to b, which faces +z when b is at more x and -x when it is at more z
    flat = (x0, z0, x1, z1, y, col, glow) =>
      x1 > x0 && z1 > z0 && quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], col, glow),
    wall = (ax, az, bx, bz, y0, y1, col, glow) =>
      y1 > y0 && quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col, glow),
    rx = Math.min(K.rim, (x1 - x0) / 2),
    rz = Math.min(K.rim, (z1 - z0) / 2),
    yr = Math.max(y0, y1 - K.rim);
  flat(x0 + rx, z0 + rz, x1 - rx, z1 - rz, y1, pad ? K.pad : K.top, pad ? K.padGlow : 0);
  flat(x0, z0, x1, z0 + rz, y1, K.edge, K.glow);
  flat(x0, z1 - rz, x1, z1, y1, K.edge, K.glow);
  flat(x0, z0 + rz, x0 + rx, z1 - rz, y1, K.edge, K.glow);
  flat(x1 - rx, z0 + rz, x1, z1 - rz, y1, K.edge, K.glow);
  quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], K.under);
  // the runnable band's bottom and top, under the rim
  const ya = Math.min(yr, y0 + (y1 - y0) / 3),
    yb = Math.min(yr, y0 + (2 * (y1 - y0)) / 3);
  for (const [ax, az, bx, bz, col, face] of [
    [x1, z0, x0, z0, K.side, "z0"],
    [x0, z1, x1, z1, K.side, "z1"],
    [x0, z0, x0, z1, K.sideZ, "x0"],
    [x1, z1, x1, z0, K.sideZ, "x1"],
  ]) {
    if (run && run[face]) {
      wall(ax, az, bx, bz, y0, ya, col);
      wall(ax, az, bx, bz, ya, yb, K.run, K.runGlow);
      wall(ax, az, bx, bz, yb, yr, col);
    } else wall(ax, az, bx, bz, y0, yr, col);
    wall(ax, az, bx, bz, yr, y1, K.edge, K.glow);
  }
}
