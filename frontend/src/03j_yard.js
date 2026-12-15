// ---------- the Obstacle Yard: the courses of the obstacle pieces ----------
// docs/notes/height.md ("The Obstacle Yard"). In the co-op host copy (no DOM,
// nothing of 05 or 07 on). Not seeded: it draws nothing at random. A second world of
// courses, made as the test world is (courseKit, 03i_course.js).

// Its layout, first guesses: mid is half the width of the middle platform, which runs
// along z from -40 to 40, and the rest as COURSE_LOOK's. The courses run out from its +x
// side; the -x side is kept for five more.
const YARD_LOOK = { half: 76, floor: -12, ceil: 40, kill: -3, mid: 6 };
// The rushing corridor, every number a first guess. All of it is along the lane, from
// its start: half is half its width, high its walls' height past the first landing and
// deep how far its floor and walls go down, so that what has gone into them does not
// show under them.
// - walls: one stream, its blocks from from to from + long at the far end, way metres
//   toward the start at v1 to v. One is wall high and two are bump high, evenly apart.
// - slot: where the floor ends before the landing at land. They come up in it, as what
//   comes up takes with it whoever stands there. gate is the height under the block
//   over it, which keeps one lifted there from jumping on over the rest, and towers that
//   of the walls from the start to the landing: one who rides the wall and jumps off its
//   top has their feet 5.8 m up, and takes hold of what is up to 1.6 m over them.
// - hides: what they pass a player by in, alcoves back metres into the side wall and one
//   pit down metres deep, from open to the wall at +v: long enough that one pushed into
//   it is under the wall before they reach its other side.
// - blades: one to a lane, each wide, as far out of step as ph says.
// - guns: two, every seconds apart, in to the stretch from either end: where no blade goes.
// - rollers: three, apart metres from each other and then none for the rest of the
//   stream's way, which begins far short of the end and stops near past the landing. The
//   floor is out from out[0] to out[1], further than any jump goes, so that the wall is
//   the only way: a hit costs no more than its push, so on a whole floor who sprints on
//   and takes the hits, guards or dodges is past all three in 1 to 8 s. They run on two
//   rails there, each rail wide, too narrow to stand on.
const YARD_RUSH = {
  half: 2.5,
  high: 5,
  deep: 6,
  walls: { from: 28, long: 1, way: 24, v: 4, v1: 7, wall: 4.5, bump: 0.8 },
  slot: 26.7,
  land: 29.5,
  gate: 6.5,
  towers: 9,
  hides: [
    { pit: true, u0: 7.5, u1: 10.5, side: 1 },
    { u0: 11.3, u1: 13.3, side: -1 },
    { u0: 17.3, u1: 19.3, side: 1 },
    { u0: 23.3, u1: 25.3, side: -1 },
  ],
  back: 1.4,
  open: 0.4,
  down: 2,
  blades: { long: 10, r: 0.7, v: 4, wide: 0.8, lanes: [-1.67, 0, 1.67], ph: [0, 2 / 3, 1 / 3], in: 0.95 },
  guns: { in: 0.5, y: 1, every: 2 },
  rollers: { long: 14, r: 0.7, v: 4, apart: 2.6, near: 0.8, far: 0.1, out: [3, 11], rail: 0.15 },
  rest: 3,
};
// The stones: each is size metres square, pitch from the next in its row. A row is
// [the gap before it, its stones toward +v], "O" one that holds and "x" one that falls.
// Every row has one that holds, 2.5 m at most from one that holds in the row before. The
// first lets go of who walks straight on. last is the gap to the end. First guesses.
const YARD_STONES = {
  size: 2.5,
  pitch: 3.5,
  rows: [
    [1.5, "OxO"],
    [1.5, "xOx"],
    [2, "xxO"],
    [2, "xOx"],
    [2.5, "xOx"],
    [2, "Oxx"],
    [2.5, "Oxx"],
  ],
  last: 2,
};
// The bobbing platforms, n of them, each long metres along the course and going amp up
// and down in per seconds, opposite to the next, gap metres off. At its lowest each is
// level with the two ends, where the first is walked onto and the last walked off. So a
// gap is 2 * amp up or down at the turn: the slowest class's sprint jump goes 5 m on the
// level, and about 7.9 m from the highest to the lowest. First guesses.
const YARD_BOB = { n: 3, long: 5, amp: 2.5, per: 6, gap: 7 };

// The rushing corridor in its lane: walls and bumps, a landing, blades and arrows, a
// landing, rollers and a wall to run along, and the end
function yardRush(c, s) {
  const R = YARD_RUSH,
    { half: H, deep, slot, land, hides, rest } = R,
    out = H + R.back + 0.6,
    floor = (u0, u1, v0 = -H, v1 = H, y = 0) => c.add(u0, u1, v0, v1, y, -deep),
    // the side wall at v of the sign side, from inn out, its top at y
    wall = (u0, u1, side, y = R.high, inn = H, more = null) =>
      c.add(u0, u1, side < 0 ? -out : inn, side < 0 ? -inn : out, y, -deep, null, more),
    stream = (u0, u1, y, y0, len, { v, v1 = v }, ph) => c.add(u0, u1, -H, H, y, y0, { kind: "stream", ax: "u", len, v, v1, ph });
  c.go(3, 0, s, "walk");
  // 1. walls and bumps
  const W = R.walls,
    pit = hides.find((h) => h.pit);
  floor(4, pit.u0);
  floor(pit.u0, pit.u1, -H, R.open);
  const after = floor(pit.u1, slot),
    // what is stood on in each hiding place, in order
    in_ = hides.map((h) =>
      h.pit ? floor(h.u0, h.u1, R.open, H, -R.down) : floor(h.u0, h.u1, h.side < 0 ? -H - R.back : H, h.side < 0 ? -H : H + R.back),
    );
  for (const side of [-1, 1]) {
    let u = 4;
    for (const h of hides) {
      if (h.pit || h.side !== side) continue;
      wall(u, h.u0, side, R.towers);
      wall(h.u0, h.u1, side, R.towers, H + R.back);
      u = h.u1;
    }
    wall(u, land + rest, side, R.towers);
  }
  c.add(slot, land, -H, H, R.towers, R.gate);
  [W.wall, W.bump, W.bump].forEach((y, i) => stream(W.from, W.from + W.long, y, 0, -W.way, W, i / 3));
  c.sign(5, 0, 4.6, "Walls " + W.v1 + " to " + W.v + " m/s");
  hides.forEach((h, i) => c.go(h.pit ? h.u1 - 1 : (h.u0 + h.u1) / 2, h.pit ? (R.open + H) / 2 : h.side * (H + R.back / 2), in_[i], "dash"));
  const one = floor(land, land + rest);
  c.mark("corridor", +(land - slot).toFixed(1), after, one, (slot + land) / 2, "Gap " + +(land - slot).toFixed(1) + " m");
  c.go(land + rest / 2, 0, one, "dash");
  // 2. blades and arrows
  const B = R.blades,
    A = R.guns,
    b0 = land + rest,
    b1 = b0 + B.long;
  floor(b0, b1);
  B.lanes.forEach((v, i) => {
    const mv = { kind: "stream", ax: "u", len: 2 * B.in - B.long, v: B.v, ph: B.ph[i] };
    c.hazard({ kind: "blade", u: b1 - B.in, v, y: 0, r: B.r, wide: B.wide, axle: "v", mv });
  });
  // the first fires toward +v and the second, half a turn later, toward -v
  c.hazard({ kind: "gun", shot: "arrow", u: b0 + A.in, v: -H, y: A.y, yaw: -PI / 2, every: A.every, ph: 0.5 });
  c.hazard({ kind: "gun", shot: "arrow", u: b1 - A.in, v: H, y: A.y, yaw: PI / 2, every: A.every, ph: 1 });
  c.sign(b0 + 1, 0, 3.4, "Blades " + B.v + " m/s");
  wall(b0, b1, -1);
  wall(b0, b1, 1);
  const two = floor(b1, b1 + rest);
  c.go(b1 + rest / 2, 0, two, "dash");
  // 3. nowhere to hide
  const Q = R.rollers,
    r0 = b1 + rest,
    r1 = r0 + Q.long,
    len = Q.near + Q.far - Q.long;
  floor(r0, r0 + Q.out[0]);
  floor(r0 + Q.out[1], r1);
  for (const side of [-1, 1]) c.add(r0 + Q.out[0], r0 + Q.out[1], side < 0 ? -H : H - Q.rail, side < 0 ? Q.rail - H : H, -Q.r, -Q.r - 0.2);
  wall(b1, r1, -1);
  const run = wall(b1, r1, 1, R.high, H, { run: "v0" });
  for (let i = 0; i < 3; i++) {
    const mv = { kind: "stream", ax: "u", len, v: Q.v, ph: (i * Q.apart) / -len };
    c.hazard({ kind: "blade", u: r1 - Q.far, v: 0, y: 0, r: Q.r, wide: 2 * H, axle: "v", mv });
  }
  c.sign(r0, 0, 3.4, "Rollers " + Q.apart + " m apart, " + Q.v + " m/s");
  const end = floor(r1, r1 + 6);
  c.go(r1 + 3, 0, end, "wallrun", [{ wall: run, over: true }]);
  return { lava: true };
}

// The Yard. Places are kept for "bridge" at z 0 and "maze" at 16.
function genYard() {
  const K = YARD_LOOK,
    W = COURSE_LOOK.lane,
    kit = courseKit(),
    lane = (z) => courseLane(K.mid, z, 1, 0);
  kit.add([0, 0, 0, K.mid * 2, 1, 80]);
  kit.course("corridor", "1 Rushing corridor", lane(-30), 66, 5, K.kill, yardRush);
  kit.course("stones", "2 Falling stones", lane(-14), 44, 6, K.kill, (c, s) => {
    const { size, pitch, rows, last } = YARD_STONES,
      half = pitch + size / 2;
    let u = 4,
      v = 0,
      was = s,
      signed = null;
    for (const [gap, row] of rows) {
      u += gap;
      // the way goes by the one that holds nearest to the last it went by
      let best = null;
      [...row].forEach((kind, i) => {
        const mid = (i - 1) * pitch,
          b = c.add(u, u + size, mid - size / 2, mid + size / 2, 0, -1, kind === "x" ? { kind: "fall" } : null);
        if (kind === "O" && (!best || Math.abs(mid - v) < Math.abs(best.mid - v))) best = { mid, b };
      });
      // a gap has a sign where it is not as wide as the one before
      if (gap !== signed) c.mark("stones", gap, was, best.b, u - gap / 2, "Gap " + gap + " m", { v: (v + best.mid) / 2 });
      c.go(u + size / 2, best.mid, best.b, "jump");
      u += size;
      v = best.mid;
      was = best.b;
      signed = gap;
    }
    u += last;
    const end = c.add(u, u + 6, -half, half, 0);
    c.go(u + 3, v, end, "jump");
    return { lava: true };
  });
  kit.course("bob", "5 Bobbing platforms", lane(32), 40, 4, K.kill, (c, s) => {
    const { n, long, amp, per, gap } = YARD_BOB,
      // clear of what they pass, as the test world's lift is
      off = 0.2;
    c.go(3.6, 0, s, "walk");
    let u = 4 + off,
      was = null;
    for (let i = 0; i < n; i++) {
      // the first starts half way, going down, and is level with the start 1.5 s in
      const b = c.add(u, u + long, -W, W, amp, amp - 1, { ax: "y", amp, per, ph: i % 2 ? 0 : 0.5 });
      // near its near edge, to have the rest to run up on
      c.go(u + 0.8, 0, b, was === null ? "wait" : "bob");
      if (was !== null) c.mark("bob", gap, was, b, u - gap / 2, "Gap " + gap + " m, from high to low", { by: b });
      was = b;
      u += long + gap;
    }
    u += off - gap;
    c.go(u - off - 0.5, 0, was, "walk");
    const end = c.add(u, u + 6, -W, W, 0);
    c.go(u + 0.8, 0, end, "wait");
    c.go(u + 3, 0, end, "walk");
    return { lava: true };
  });
  return courseWorld(kit, K, {
    spawn: { x: 0, z: -30, y: 0 },
    ways: [{ x: 0, y: 0, z: -38, yaw: 0, to: "course", text: "To the test world" }],
  });
}
// The worlds made of courses, by the name enterCourse and a doorway's to have for them
const COURSE_WORLDS = { course: genCourse, yard: genYard };
