// ---------- the Obstacle Yard: the courses of the obstacle pieces ----------
// docs/notes/height.md ("The Obstacle Yard"). In the co-op host copy (no DOM,
// nothing of 05 or 07 on). Not seeded: it draws nothing at random. A second world of
// courses, made as the test world is (courseKit, 03i_course.js).

// Its layout, first guesses: mid is half the width of the middle platform, which runs
// along z from -40 to 40, and the rest as COURSE_LOOK's. The courses run out from its +x
// side; the -x side is kept for five more.
const YARD_LOOK = { half: 76, floor: -12, ceil: 40, kill: -3, mid: 6 };
// The walls between two courses that would be in a jump's reach of each other, high metres
// over the middle: over the hands of one who jumps from a bobbing platform on its way up,
// 8.1 m, or from a falling stone as it comes back, 7.2. Each stands inside its course's
// lane, thick metres, and goes down deep metres, into the lava.
const YARD_FENCE = { high: 8.6, thick: 0.4, deep: 5 };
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
// The swaying bridge: planks size metres square, gap apart, each amp to each side in per
// seconds, begun at its share ph of a turn. Where each number comes from is in
// docs/notes/height.md.
// - wind: a gust every every seconds from each side in turn, the first from -v at first.
//   It blows over the planks alone, half metres to each side of the middle.
// - guns: one cannon a side, its muzzle out metres from the middle and y over the planks,
//   every seconds apart: at is the plank it fires across and from its side (-1 or 1), and
//   first its first shot, so timed that it never pushes the way a gust does within a second
//   of it. Each has a post under it and a butt over the way from it, high metres high, that
//   stops its balls, as they would fly on over the next courses. The post is in reach of a
//   plank and the butt of neither, or one could stand on it and get on to the next course.
const YARD_SWAY = {
  size: 3,
  gap: 1,
  amp: 1.2,
  per: 5,
  ph: [0, 0.35, 0.7, 0.05, 0.4],
  wind: { every: 10, first: 2, half: 6, low: -1, high: 5 },
  guns: { out: 5, y: 1, every: 5, at: [{ plank: 1, from: -1, first: 5 }, { plank: 3, from: 1, first: 4.5 }] },
  post: { long: 1.6, wide: 2, deep: 5, high: 3.6 },
};
// The door maze. map is it from above, its first line the pad's side and -v at the left:
// a room, " " or "h", is at every odd place of an odd line, cell metres from the middle of
// one to the next, and what is between two of them is "#" a wall, "o" a real door or "x" a
// fake. "h" has a husk in it, posted behind the one real door it has. way is the way
// through, its rooms named A to O line by line from the pad's side.
// Walls are thick and high metres, out of reach of every hand, and doors wide across and as
// high. The two outer walls go from the pad on past the end, as the bridge is a jump from
// both, and the one on its side is outer metres high, out of reach from its cannon's post
// too. No higher than it must be: the camera looks over them. from is how far out the
// first wall is: far enough that its door is still shut as seen from the pad. The walls'
// middles lie on whole metres of the map: a level's field has a point each metre
// (levelMake), and a thin wall between two of them is none to it.
const YARD_MAZE = {
  from: 7,
  cell: 4,
  thick: 0.4,
  high: 3.2,
  outer: 3.5,
  wide: 1.8,
  deep: 5,
  map: [
    "###o###",
    "# o o #",
    "#o#x#o#",
    "# ohx #",
    "#x#x#o#",
    "# o o #",
    "#o#o#o#",
    "# x x #",
    "#o#o#o#",
    "# x xh#",
    "#o#x###",
  ],
  way: "BCFIHGJM",
};
// The bobbing platforms, n of them, each long metres along the course and going amp up
// and down in per seconds, opposite to the next, gap metres off. At its lowest each is
// level with the two ends, where the first is walked onto and the last walked off. So a
// gap is 2 * amp up or down at the turn: the slowest class's sprint jump goes 5 m on the
// level, and about 7.9 m from the highest to the lowest. First guesses.
const YARD_BOB = { n: 3, long: 5, amp: 2.5, per: 6, gap: 7 };

// What the rushing corridor's stretches are put down with, here and in the Lava Tower
// (03k_tower.js): floor(u0, u1, v0, v1, y), and wall(u0, u1, side, y, inn, more), the side
// wall at v of the sign side from inn out, its top at y. Both go down to deep.
function rushParts(c) {
  const { half: H, deep, high, back } = YARD_RUSH,
    out = H + back + 0.6;
  return {
    floor: (u0, u1, v0 = -H, v1 = H, y = 0) => c.add(u0, u1, v0, v1, y, -deep),
    wall: (u0, u1, side, y = high, inn = H, more = null) =>
      c.add(u0, u1, side < 0 ? -out : inn, side < 0 ? -inn : out, y, -deep, null, more),
  };
}
// The stretch of walls and bumps, from where they come to their end on, and the landing after
// it: the way goes from one hiding place to the next and onto that. Returns the floor before
// the slot and the landing, { after, one }.
function rushWalls(c) {
  const R = YARD_RUSH,
    { half: H, slot, land, hides, rest, walls: W } = R,
    { floor, wall } = rushParts(c),
    u0 = W.from - W.way,
    stream = (u, y, ph) => c.add(u, u + W.long, -H, H, y, 0, { kind: "stream", ax: "u", len: -W.way, v: W.v, v1: W.v1, ph }),
    pit = hides.find((h) => h.pit);
  floor(u0, pit.u0);
  floor(pit.u0, pit.u1, -H, R.open);
  const after = floor(pit.u1, slot),
    // what is stood on in each hiding place, in order
    in_ = hides.map((h) =>
      h.pit ? floor(h.u0, h.u1, R.open, H, -R.down) : floor(h.u0, h.u1, h.side < 0 ? -H - R.back : H, h.side < 0 ? -H : H + R.back),
    );
  for (const side of [-1, 1]) {
    let u = u0;
    for (const h of hides) {
      if (h.pit || h.side !== side) continue;
      wall(u, h.u0, side, R.towers);
      wall(h.u0, h.u1, side, R.towers, H + R.back);
      u = h.u1;
    }
    wall(u, land + rest, side, R.towers);
  }
  c.add(slot, land, -H, H, R.towers, R.gate);
  [W.wall, W.bump, W.bump].forEach((y, i) => stream(W.from, y, i / 3));
  hides.forEach((h, i) => c.go(h.pit ? h.u1 - 1 : (h.u0 + h.u1) / 2, h.pit ? (R.open + H) / 2 : h.side * (H + R.back / 2), in_[i], "dash"));
  const one = floor(land, land + rest);
  c.go(land + rest / 2, 0, one, "dash");
  return { after, one };
}
// The stretch of blades and arrows, from b0 on at the height y
function rushBlades(c, b0, y = 0) {
  const { half: H, high, blades: B, guns: A } = YARD_RUSH,
    { floor, wall } = rushParts(c),
    b1 = b0 + B.long;
  floor(b0, b1, -H, H, y);
  B.lanes.forEach((v, i) => {
    const mv = { kind: "stream", ax: "u", len: 2 * B.in - B.long, v: B.v, ph: B.ph[i] };
    c.hazard({ kind: "blade", u: b1 - B.in, v, y, r: B.r, wide: B.wide, axle: "v", mv });
  });
  // the first fires toward +v and the second, half a turn later, toward -v
  const gun = (u, v, yaw, ph) => c.hazard({ kind: "gun", shot: "arrow", u, v, y: y + A.y, yaw, every: A.every, ph, lv: y });
  gun(b0 + A.in, -H, -PI / 2, 0.5);
  gun(b1 - A.in, H, PI / 2, 1);
  wall(b0, b1, -1, y + high);
  wall(b0, b1, 1, y + high);
}

// The rushing corridor in its lane: walls and bumps, a landing, blades and arrows, a
// landing, rollers and a wall to run along, and the end
function yardRush(c, s) {
  const R = YARD_RUSH,
    { half: H, slot, land, rest, walls: W, blades: B } = R,
    { floor, wall } = rushParts(c);
  c.go(3, 0, s, "walk");
  // 1. walls and bumps, from the start's end on
  c.sign(5, 0, 4.6, "Walls " + W.v1 + " to " + W.v + " m/s");
  const { after, one } = rushWalls(c);
  c.mark("corridor", +(land - slot).toFixed(1), after, one, (slot + land) / 2, "Gap " + +(land - slot).toFixed(1) + " m");
  // 2. blades and arrows
  const b0 = land + rest,
    b1 = b0 + B.long;
  rushBlades(c, b0);
  c.sign(b0 + 1, 0, 3.4, "Blades " + B.v + " m/s");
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

// What a swaying bridge is put down with, here and in the Lava Tower (03k_tower.js).
// Its planks from from on, one for each share of a turn in ph, the first with its top at y
// and each rise over the last. Returns their indexes and, as end, where what follows them is.
function swayPlanks(c, from, ph, y = 0, rise = 0) {
  const { size, gap, amp, per } = YARD_SWAY,
    half = size / 2,
    pitch = size + gap,
    planks = ph.map((at, i) => {
      const u = from + i * pitch,
        top = y + i * rise,
        b = c.add(u, u + size, -half, half, top, top - 1, { ax: "v", amp, per, ph: at });
      // near its far edge, out of the way of a ball over its middle
      c.go(u + size - 0.5, 0, b, "sway");
      return b;
    });
  return { planks, end: from + ph.length * pitch };
}
// The gusts across it from each side in turn, from u0 to u1, its lowest plank at y and its
// highest at top
function swayWind(c, u0, u1, y = 0, top = y) {
  const { half, low, high, every, first } = YARD_SWAY.wind;
  for (const [side, n] of [
    [1, 0],
    [-1, 0.5],
  ])
    c.hazard({ kind: "wind", u0, u1, v0: -half, v1: half, y0: y + low, y1: top + high, du: 0, dv: side, every, ph: first / every + n });
}
// Its cannons, each on its post with its butt over the way, where the planks are
// swayPlanks(c, from, ph, y, rise)'s. Posts and butts go down to foot, into the lava
function swayGuns(c, from, y = 0, rise = 0, foot = -YARD_SWAY.post.deep) {
  const { size, gap, guns, post } = YARD_SWAY;
  for (const { plank, from: side, first } of guns.at) {
    const u = from + plank * (size + gap) + size / 2,
      lv = y + plank * rise,
      stand = (way, high) => {
        const [v0, v1] = [way * (guns.out + 0.1), way * (guns.out + 0.1 + post.long)].sort((a, b) => a - b);
        c.add(u - post.wide / 2, u + post.wide / 2, v0, v1, lv + high, foot);
      };
    c.hazard({ kind: "gun", shot: "ball", u, v: side * guns.out, y: lv + guns.y, yaw: (side * PI) / 2, every: guns.every, ph: first / guns.every, lv });
    // the barrel's radius under the muzzle
    stand(side, guns.y - 0.6);
    stand(-side, post.high);
  }
}
// The swaying bridge in its lane: the planks, the gusts across them, and the cannons
function yardSway(c, s) {
  const { size, gap, amp, ph } = YARD_SWAY,
    half = size / 2,
    from = 4 + gap,
    { planks, end: u1 } = swayPlanks(c, from, ph);
  c.mark("bridge", gap, s, planks[0], from - gap / 2, "Gap " + gap + " m, planks", { by: planks[0] });
  swayWind(c, 4, u1);
  swayGuns(c, from);
  const end = c.add(u1, u1 + 6, -half - amp, half + amp, 0);
  c.go(u1 + 3, 0, end, "sway");
  return { lava: true };
}

// A door maze, here and in the Lava Tower (03k_tower.js), from its map (M, as YARD_MAZE): the
// floor, its top at y and from start on, the walls and doors on it, the husks, and the way
// through its rooms. The two walls along its sides run the whole way, from start to past
// metres beyond its last wall, those across it stop at them, and the short ones along it stop
// at those across: no two overlap, or their tops would flicker. Returns { foes, u1, half, v }:
// the husks, where its last wall ends, half the width of its floor and where across the lane
// the way goes out.
function mazeRooms(c, M, { start, past = 0, y = 0 }) {
  const { from, cell, thick, high, outer, wide, deep, map, way } = M,
    t = thick / 2,
    cols = (map[0].length - 1) / 2,
    side = (cols * cell) / 2,
    // the place along the lane of line i of the map, and across it of column j
    uAt = (i) => from + (i * cell) / 2,
    vAt = (j) => (j * cell) / 2 - side,
    u1 = uAt(map.length - 1) + t,
    // the block of each door, by its line and column
    doors = {},
    // a wall from p0 to p1, broken by the doors among the marks [i, j, its middle]; put
    // adds a part of it
    line = (p0, p1, marks, put) => {
      let p = p0;
      for (const [i, j, m] of marks) {
        const kind = { o: "real", x: "fake" }[map[i][j]];
        if (!kind) continue;
        put(p, m - wide / 2);
        p = m + wide / 2;
        doors[i + " " + j] = put(m - wide / 2, p, kind === "real" ? { kind: "door" } : null, { door: kind });
      }
      put(p, p1);
    },
    floor = c.add(start, u1, t - side, side - t, y, y - deep),
    foes = [];
  for (const v of [-side, side]) c.add(start, u1 + past, v - t, v + t, y + (v < 0 ? outer : high), y - deep);
  map.forEach((row, i) => {
    const u = uAt(i);
    if (i % 2 === 0) {
      const marks = [...row].map((_, j) => [i, j, vAt(j)]).filter(([, j]) => j % 2);
      line(t - side, side - t, marks, (a, b, mv, more) => c.add(u - t, u + t, a, b, y + high, y, mv, more));
      return;
    }
    for (let j = 2; j < row.length - 1; j += 2)
      line(u - cell / 2 + t, u + cell / 2 - t, [[i, j, u]], (a, b, mv, more) => c.add(a, b, vAt(j) - t, vAt(j) + t, y + high, y, mv, more));
  });
  // each husk stands in the middle of its room and looks at its door
  map.forEach((row, i) => {
    const j = row.indexOf("h");
    if (j < 0) return;
    const [di, dj] = [[-1, 0], [1, 0], [0, -1], [0, 1]].find(([a, b]) => map[i + a][j + b] === "o"),
      [x, z] = c.L.at(uAt(i), vAt(j)),
      [dx, dz] = c.L.at(uAt(i + di), vAt(j + dj));
    foes.push({ type: "husk", x, z, yaw: Math.atan2(dx - x, dz - z), node: -1, lv: c.L.oy + y, door: doors[i + di + " " + (j + dj)] });
  });
  let v = 0;
  for (const name of way) {
    const n = name.charCodeAt(0) - 65;
    c.go(uAt(2 * Math.floor(n / cols) + 1), (v = vAt(2 * (n % cols) + 1)), floor, "walk");
  }
  return { foes, u1, half: side - t, v };
}
// The door maze in its lane
function yardMaze(c) {
  const { foes, u1, half, v } = mazeRooms(c, YARD_MAZE, { start: 4, past: 6.8 }),
    // as wide as the maze, so that it does not say where the way out is
    end = c.add(u1, u1 + 6, -half, half, 0, -YARD_MAZE.deep);
  c.go(u1 + 3, v, end, "walk");
  return { lava: true, foes };
}

// One row of stones over the lane from u, their tops at y, as a row of YARD_STONES names
// them; fall is how those that fall move. Returns the one that holds nearest to v, where
// the way last was, as { b, v }: its index and its middle.
function stoneRow(c, u, y, row, v, fall = { kind: "fall" }) {
  const { size, pitch } = YARD_STONES;
  let best = null;
  [...row].forEach((kind, i) => {
    const mid = (i - 1) * pitch,
      b = c.add(u, u + size, mid - size / 2, mid + size / 2, y, y - 1, kind === "x" ? fall : null);
    if (kind === "O" && (!best || Math.abs(mid - v) < Math.abs(best.v - v))) best = { b, v: mid };
  });
  return best;
}
// The wall between a course and the one beside it, on the sign side of its lane, its outer
// face half metres from the lane's line: from the middle to the course's far end at len,
// so that nobody gets round it either
function yardFence(c, side, half, len) {
  const { high, thick, deep } = YARD_FENCE,
    [v0, v1] = side < 0 ? [-half, thick - half] : [half - thick, half];
  c.add(0, len, v0, v1, high, -deep);
}

// The Yard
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
      const best = stoneRow(c, u, 0, row, v);
      // a gap has a sign where it is not as wide as the one before, by the lane's middle: never
      // over the stones that hold, or it gives the way away
      if (gap !== signed) c.mark("stones", gap, was, best.b, u - gap / 2, "Gap " + gap + " m");
      c.go(u + size / 2, best.v, best.b, "jump");
      u += size;
      v = best.v;
      was = best.b;
      signed = gap;
    }
    u += last;
    const end = c.add(u, u + 6, -half, half, 0);
    c.go(u + 3, v, end, "jump");
    for (const side of [-1, 1]) yardFence(c, side, 5.9, 44);
    return { lava: true };
  });
  kit.course("bridge", "3 Swaying bridge", lane(0), 32, 7, K.kill, yardSway);
  kit.course("maze", "4 Door maze", lane(16), 34, 7, K.kill, yardMaze);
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
    yardFence(c, -1, 3.9, 40);
    return { lava: true };
  });
  return courseWorld(kit, K, {
    spawn: { x: 0, z: -30, y: 0 },
    ways: [{ x: 0, y: 0, z: -38, yaw: 0, to: "course", text: "To the test world" }],
  });
}
// The worlds made of courses, by the name enterCourse and a doorway's to have for them
const COURSE_WORLDS = { course: genCourse, yard: genYard };
