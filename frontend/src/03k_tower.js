// ---------- the Lava Tower: sections of climbing wound round a square core ----------
// docs/notes/height.md ("The Lava Tower"). In the co-op host copy (no DOM, nothing of
// 05 or 07 on). Not seeded: it draws nothing at random, so that times can be compared.
// Built with the test world's kit (courseKit, 03i_course.js) from the Yard's pieces, and
// run by 06o_tower.js.

// Its layout, first guesses, in metres. lay is the layout's number: raise it with every
// change that makes times no longer comparable. core is half the width of the square in
// the middle; side the way from the middle of one landing to the middle of the next; land
// a landing's width; rise how much higher each is than the last; floor the world's floor;
// half the world's own half width; ceil its ceiling, over the top landing; door how far
// from the middle of the foot's landing and the top's the doorways back to the test world
// stand, to the left of the way (a doorway's frame is 3.2 m across, its reach 1 m).
const TOWER = { lay: 1, core: 25, side: 66, land: 6, rise: 9, floor: -12, half: 46, ceil: 40, door: 2.1 };
// The way the sections run, in turn, as [fx, fz]: round the core, which is on the right
const TOWER_WAYS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
// The stones' rows, as YARD_STONES has them but climbing: [the gap before it, how far up
// it is from the last, its stones], "=" for the one whole block, rest long, that holds to
// breathe on. The way to the landing is a gap and the last of the climb too. Who jumps from
// a stone as it comes back flies up to 12 m and can turn on the way, so no stone of the last
// two rows falls: from one there that flight goes round the landing to the next section.
// under is how far below the lava at its lowest (LAVA.under) a stone that falls goes, so
// that who stays on one is caught.
const TOWER_STONES = {
  rows: [
    [1.5, 0.5, "OxO"],
    [1.5, 0.6, "xOx"],
    [2, 0.6, "xxO"],
    [2, 0.7, "xOx"],
    [2, 0.7, "Oxx"],
    [2.5, 0.7, "="],
    [2.5, 0.7, "xOx"],
    [2.5, 0.7, "xOx"],
    [2, 0.7, "Oxx"],
    [2.5, 0.7, "Oxx"],
    [2, 0.8, "OOO"],
    [2, 0.8, "OOO"],
  ],
  rest: 5,
  under: 1,
};

// Section 1, from the landing's block from to the next one's, to
function towerStones(c, from, to) {
  const { rows, rest, under } = TOWER_STONES,
    { size, pitch } = YARD_STONES,
    half = pitch + size / 2;
  let u = 0,
    y = 0,
    v = 0;
  c.go(-TOWER.land / 2, 0, from, "walk");
  for (const [gap, up, row] of rows) {
    u += gap;
    y += up;
    if (row === "=") {
      c.go(u + rest / 2, v, c.add(u, u + rest, -half, half, y, y - 1), "jump");
      u += rest;
      continue;
    }
    const best = stoneRow(c, u, y, row, v, { kind: "fall", depth: y + LAVA.under + under });
    v = best.v;
    c.go(u + size / 2, v, best.b, "jump");
    u += size;
  }
  c.go(TOWER.side - TOWER.land / 2, 0, to, "jump");
}

// Section 2, the corridor: the Yard's walls and bumps (rushWalls), two ledges, its blades and
// arrows (rushBlades) 4.5 m up, and one more ledge to the next landing. ups are the ledges'
// walls, two to a climb. first is how long the ledge between the stretches is, and gap what
// is open before and after the last. fence is how far back along the landing's edge the wall
// at its inner corner goes: with the corridor's own side wall it keeps a plain jump from the
// last stones, turned over the landing, more than 0.5 m short of the corridor for every
// class (t78), late off the edge too. The half of that edge the stones' way comes in by is
// left open.
const TOWER_RUSH = { ups: [2.1, 2.4], first: 3.5, gap: 1.5, fence: 2.75 };
function towerRush(c, from, to) {
  const { land, rest, half: H, deep, towers, blades, walls } = YARD_RUSH,
    { ups, first, gap, fence } = TOWER_RUSH,
    { floor, wall } = rushParts(c),
    // where the walls come to their end, so far off that nobody on the landing is pushed
    end = walls.from - walls.way,
    up = ups[0] + ups[1],
    edge = TOWER.land / 2,
    ledge = (u0, u1, y) => c.go((u0 + u1) / 2, 0, floor(u0, u1, -H, H, y), "grab");
  c.add(-fence, 0, edge, edge + YARD_FENCE.thick, towers, -deep);
  c.go(-edge, 0, from, "walk");
  c.go(end - 1, 0, floor(0, end), "walk");
  for (const side of [-1, 1]) wall(0, end, side, towers);
  rushWalls(c);
  let u = land + rest;
  ledge(u, (u += first), ups[0]);
  ledge(u, (u += rest), up);
  rushBlades(c, u, up);
  u += blades.long;
  c.go(u + rest / 2, 0, floor(u, u + rest, -H, H, up), "dash");
  ledge(u + rest + gap, TOWER.side - TOWER.land - gap, up + ups[0]);
  c.go(TOWER.side - edge, 0, to, "grab");
}

// Section 3, the bobbing platforms: n of the Yard's (YARD_BOB), each opposite to the next and
// rise higher, gap apart: the slowest class's sprint jump from one at its highest lands 0.5 m
// in on the next at its lowest. low is how far over the landing the first is at its lowest:
// every class gets onto it from there, the slower ones by the hands, and it is 0.6 m too high
// for the hands from the last ledge of the corridor, so that nobody flies past the landing
// onto it (t78); start is the gap before it.
// What is left is the gap to the next landing, which is jumped to from the last one high.
const TOWER_BOB = { n: 5, rise: 1.175, gap: 6.4, low: 1.1, start: 3.5 };
function towerBob(c, from, to) {
  const { n, rise, gap, low, start } = TOWER_BOB,
    { long, amp, per } = YARD_BOB,
    W = COURSE_LOOK.lane;
  c.go(-TOWER.land / 2, 0, from, "walk");
  for (let i = 0; i < n; i++) {
    const u = start + i * (long + gap),
      y = low + amp + i * rise;
    // the way goes by its near edge, to have the rest to run up on
    c.go(u + 0.8, 0, c.add(u, u + long, -W, W, y, y - 1, { ax: "y", amp, per, ph: i % 2 ? 0 : 0.5 }), "bob");
  }
  c.go(TOWER.side - TOWER.land / 2, 0, to, "bob");
}

// Section 4, the ropes and wall runs: the test world's courses 9 to 11 at their own sizes
// (t78 "the runs"). In order along it:
// - pad: a pad start metres from the landing, off before the face of a block up metres long
//   that it throws onto, its throw clear metres over it;
// - ropes: n, out metres past that block and before the next, second metres long, and apart
//   from each other, each from over metres over the blocks and len long;
// - a ledge step metres up, and walls: near along +v and far along -v of the lane, from and
//   to metres past the ledge, high over it and deep under it, to run along, kick off and run
//   along again to the block over metres past the ledge;
// - a pad as the first, onto the next landing.
// fence is the wall at the landing's inner corner, from before its edge to past it: it
// keeps the first pad and the block over it out of reach of the last bobbing platform, for
// every class (t78), and is too high for a hand from that block. The edge it leaves open is
// where the way off the platforms comes in.
const TOWER_ROPES = {
  pad: { start: 2, long: 1.5, off: 0.5, clear: 0.5 },
  ropes: { out: 4, apart: 6, n: 3, over: 8, len: 6 },
  walls: { near: [-1, 7], far: [4, 10], over: 8.5, high: 6, deep: 4 },
  up: 7,
  second: 6.5,
  ledge: 4,
  step: 2,
  fence: { before: 1.25, past: 5.5, high: 7 },
};
function towerRopes(c, from, to) {
  const { pad, ropes: R, walls: A, up, second, ledge, step, fence } = TOWER_ROPES,
    W = COURSE_LOOK.lane,
    edge = TOWER.land / 2,
    end = TOWER.side - TOWER.land,
    lift = JUMPPAD.h - pad.clear,
    throws = (u, y) => c.add(u, u + pad.long, -W, W, y, y - 1, null, { pad: true });
  c.add(-fence.before, fence.past, edge, edge + YARD_FENCE.thick, fence.high, -YARD_FENCE.deep);
  c.go(-edge, 0, from, "walk");
  const p1 = throws(pad.start, 0);
  let u = pad.start + pad.long + pad.off,
    y = lift;
  // down past the pad, so that who sprints over it meets its face and drops back onto it
  const one = c.add(u, u + up, -W, W, y);
  c.go(u + 2.5, 0, one, "pad", [{ pad: p1 }]);
  u += up;
  c.go(u - 2.5, 0, one, "walk");
  const ropes = Array.from({ length: R.n }, (_, i) => ({ rope: c.rope(u + R.out + i * R.apart, 0, y + R.over, R.len) }));
  u += 2 * R.out + (R.n - 1) * R.apart;
  const two = c.add(u, u + second, -W, W, y, y - 1);
  c.go(u + 3, 0, two, "rope", ropes);
  u += second;
  y += step;
  // as wide from here on as the walls are apart, and their one beside it
  const three = c.add(u, u + ledge, -W, 2 * W, y, y - step - 1);
  c.go(u + 1, 0, three, "grab");
  // back from its edge and off to the side, to come at the first wall at a slant
  c.go(u + ledge - 2.5, -1.45, three, "walk");
  u += ledge;
  const wall = ([a, b], v, run) => c.add(u + a, u + b, v, v + 1, y + A.high, y - A.deep, null, { run }),
    near = wall(A.near, 2 * W, "v0"),
    far = wall(A.far, -W, "v1"),
    last = end - pad.off - pad.long,
    four = c.add(u + A.over, last, -W, 2 * W, y, y - 1);
  c.go(u + A.over + 4.5, 1, four, "wallrun", [{ wall: near }, { wall: far }]);
  // a pier under the landing, its face the landing's: who flies over the last pad meets that
  // and drops back onto it, as at the first
  c.add(end, end + 1, -W, W, TOWER.rise - 1, y - A.deep);
  c.go(end + edge, 0, to, "pad", [{ pad: throws(last, y) }]);
}

// Section 5, the swaying bridge: a block to climb onto, the Yard's planks, gusts and
// cannons (swayPlanks, swayWind, swayGuns), each plank rise over the last, a block rest long
// to breathe on, a second bridge with a plank for each share of a turn in more and gusts
// alone, and ledges to the next landing: the first rise over the last plank and ledge long,
// then hops.n more, hops.gap apart and each hops.up higher, as long as what is left allows,
// with gap open between the last and the landing.
// up is how high the first block is over the landing and first its length. It is under what
// the hands get to from the landing (2.9 m) and 0.6 m over what they get to from the throw
// of the last section's pad (2.1), so that nobody flies past the landing onto it (t78).
const TOWER_SWAY = { up: 2.7, first: 4, rise: 0.3, rest: 5, more: [0.75, 0.1, 0.45], ledge: 4.5, hops: { n: 2, gap: 2, up: 0.8 }, gap: 1.5 };
function towerSway(c, from, to) {
  const { up, first, rise, rest, more, ledge, hops, gap } = TOWER_SWAY,
    { gap: open, ph, size, amp } = YARD_SWAY,
    W = COURSE_LOOK.lane,
    edge = TOWER.land / 2,
    end = TOWER.side - TOWER.land,
    // a bridge from u on, its first plank at y. Returns where what follows it is and how high
    bridge = (u, y, shares) => {
      const { end: next } = swayPlanks(c, u + open, shares, y, rise),
        top = y + (shares.length - 1) * rise;
      swayWind(c, u, next, y, top);
      return [next, top + rise];
    };
  c.go(-edge, 0, from, "walk");
  c.go(first - 0.8, 0, c.add(0, first, -W, W, up), "grab");
  let [u, y] = bridge(first, up + rise, ph);
  swayGuns(c, first + open, up + rise, rise, -LAVA.under - 1);
  // as wide as the planks go to the sides
  const half = size / 2 + amp;
  c.go(u + rest - 0.8, 0, c.add(u, u + rest, -half, half, y, y - 1), "sway");
  [u, y] = bridge(u + rest, y + rise, more);
  c.go(u + ledge / 2, 0, c.add(u, u + ledge, -half, half, y, y - 1), "sway");
  u += ledge;
  const long = (end - gap - u) / hops.n - hops.gap;
  for (let i = 0; i < hops.n; i++) {
    u += hops.gap;
    y += hops.up;
    c.go(u + long / 2, 0, c.add(u, (u += long), -W, W, y, y - 1), "jump");
  }
  c.go(end + edge, 0, to, "grab");
}

// Section 6, the door maze and the spitter: rooms as the Yard's behind a map of its own
// (mazeRooms), and ledges up to the next landing. In order along it:
// - a floor as wide as the landing, from it to the maze's front, so far out that its door is
//   still shut as seen from the landing, and fence, the wall at the landing's inner corner,
//   which begins that far back along the landing's edge and turns out along the front: it
//   keeps the last ledge of the bridge, 1.7 m under the landing, off both (t78);
// - the maze, its floor a lip over the landing, low enough to walk up: so the landing is no
//   ground of a husk's, which keeps to its level. From its first room the way goes to the
//   other side than the Yard's does. Its walls are high for its doors: one going down can
//   be stood on, as high as a jump from the floor takes the feet (JUMP.h), and jumped from,
//   so off one door the hands get to 2 * JUMP.h + JUMP.reach, 4.2 m, and the walls are 0.5 m
//   over that. A second door after the first could give 5.5 m by the same sum, but searches
//   got to none at 30 and 60 steps a second (height.md). A door is as high and goes its
//   height into the floor, which deep must hold;
// - a porch, as wide as the maze, so long that nobody gets back from the first ledge onto the
//   maze's walls;
// - ledges, n of them, gap metres apart and as long as what is left allows, each as much over
//   the last as the landing is over them: too high for a jump, so each is climbed;
// - the spitter's own ledge against the core, post, from and to metres along, its near edge v
//   across, over metres over the second ledge, from where a jump gets to it.
const TOWER_MAZE = {
  maze: {
    ...YARD_MAZE,
    from: 4,
    high: 4.7,
    outer: 4.7,
    map: [
      "###o###",
      "# o o #",
      "#o#x#o#",
      "# o x #",
      "#x#o#o#",
      "# o xh#",
      "#o#x#x#",
      "# o o #",
      "#o#o#o#",
      "# x x #",
      "#o#x#o#",
      "# ohx #",
      "#x###o#",
    ],
    way: "BADEHGJKLOR",
  },
  lip: 0.3,
  fence: 1,
  porch: 7,
  ledges: { n: 3, gap: 1.5 },
  post: { from: 48, to: 53, v: 4, over: 0.85 },
};
function towerMaze(c, from, to) {
  const { maze, lip, fence, porch, ledges, post } = TOWER_MAZE,
    W = COURSE_LOOK.lane,
    edge = TOWER.land / 2,
    end = TOWER.side - TOWER.land,
    { thick, deep } = YARD_FENCE,
    start = maze.from - maze.thick / 2,
    top = lip + maze.high;
  c.go(-edge, 0, from, "walk");
  c.add(0, start, -edge, edge, 0, -deep);
  const { foes, u1, half, v } = mazeRooms(c, maze, { start, y: lip });
  c.add(-fence, start, edge, edge + thick, top, -deep);
  c.add(start - thick, start, edge + thick, half + maze.thick, top, -deep);
  let u = u1 + porch,
    y = lip;
  // as wide as the maze, so that it does not say where the way out is. The way goes straight
  // out of the door and then over to the ledges
  const out = c.add(u1, u, -half, half, y, y - deep);
  c.go(u1 + 1.5, v, out, "walk");
  c.go(u - 1, 0, out, "walk");
  const { n, gap } = ledges,
    up = (TOWER.rise - lip) / (n + 1),
    long = (end - u) / n - gap * ((n + 1) / n);
  for (let i = 0; i < n; i++) {
    u += gap;
    y += up;
    c.go(u + long / 2, 0, c.add(u, (u += long), -W, W, y, y - 1), "grab");
  }
  c.go(end + edge, 0, to, "grab");
  // the spitter in the middle of its ledge, turned half to the way and half back along it, so
  // that it has the porch and every ledge before it
  const over = lip + 2 * up + post.over,
    core = (TOWER.side - 2 * TOWER.core) / 2;
  c.add(post.from, post.to, post.v, core, over, over - 1);
  const [x, z] = c.L.at((post.from + post.to) / 2, (post.v + core) / 2);
  foes.push({ type: "spit", x, z, yaw: c.L.yaw + 0.75 * PI, node: -1, lv: c.L.oy + over });
  return { foes };
}

// The sections in order, easiest first: { id, name, v, build }. name is its sign, with its
// number; v how fast the lava rises under it, m/s, faster in each than in the last and so
// slow in the last that its three enemies can be killed on the way with 5 s to spare (t78
// holds both: lower the ones before it with it); build(c, from, to) puts it down in its
// lane's axes (courseKit's tools), u from 0 at the edge of the landing it leaves to
// TOWER.side - TOWER.land at the next one's, heights counted from the first. from and to
// are those landings' blocks. It must start its way on one and end it on the other, and
// join them by blocks of its own all the way. What it returns may have foes, spawns in
// the map's places and heights (c.L.at, c.L.oy).
const TOWER_SECTIONS = [
  { id: "stones", name: "1 Stones", v: 0.18, build: towerStones },
  { id: "corridor", name: "2 Corridor", v: 0.2, build: towerRush },
  { id: "bob", name: "3 Bobbing platforms", v: 0.22, build: towerBob },
  { id: "ropes", name: "4 Ropes and wall runs", v: 0.24, build: towerRopes },
  { id: "bridge", name: "5 Swaying bridge", v: 0.26, build: towerSway },
  { id: "maze", name: "6 Door maze", v: 0.28, build: towerMaze },
];

// The tower of the sections of list, courseWorld's shape with no course, a doorway to the
// test world on the foot and on the top (w.ways) and w.tower = { lay, lands, secs }:
// - lands, the landings, one more than the sections: { x0, x1, z0, z1, y, pad: { x, y, z,
//   yaw } }, the pad in the middle, looking along the section that begins there;
// - secs[i], { id, name, v, way, marks, foes }, goes from lands[i] to lands[i + 1]. way
//   and marks are a course's (courseKit).
// Every block, rope and hazard of a section has sec, its index. The core and the landings have
// none.
function genTower(list = TOWER_SECTIONS) {
  const { lay, core, side, land, rise, floor, half, ceil } = TOWER,
    kit = courseKit(),
    top = rise * list.length,
    way = (i) => TOWER_WAYS[i % TOWER_WAYS.length],
    lands = [],
    // the landings' blocks
    on = [],
    // where each section's blocks, ropes and hazards begin in the kit's lists
    from = [];
  // up past the reach of everything, so that nobody gets on it
  kit.add([0, top + rise, 0, core * 2, top + rise - floor, core * 2]);
  for (let i = 0; i <= list.length; i++) {
    const [fx, fz] = way(i),
      x = ((fz - fx) * side) / 2,
      z = (-(fx + fz) * side) / 2,
      y = rise * i,
      r = land / 2;
    lands.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y, pad: { x, y, z, yaw: Math.atan2(fx, fz) } });
    on.push(kit.add([x, y, z, land, 1, land]));
  }
  const secs = list.map(({ id, name, v, build }, i) => {
    const [fx, fz] = way(i),
      { x, y, z } = lands[i].pad,
      L = courseLane(x + (fx * land) / 2, z + (fz * land) / 2, fx, fz, y);
    from.push([kit.list.length, kit.ropes.length, kit.hazards.length]);
    const s = kit.section(id, name, L, (c) => build(c, on[i], on[i + 1]));
    return { id, name, v, way: s.way, marks: s.marks, foes: s.foes || [] };
  });
  // the doorways back to the test world, on the foot and on the top, to the left of the way
  // a player goes over the landing, as far from it as the landing allows, and looking in. So
  // none is on the line they run, nor within reach of the pad they stand on
  const door = (i) => {
    const [fx, fz] = way(i === list.length ? i - 1 : i),
      { x, y, z } = lands[i].pad,
      d = TOWER.door;
    return { x: x + fz * d, y, z: z - fx * d, yaw: Math.atan2(-fz, fx), to: "course", text: "To the test world" };
  };
  const w = courseWorld(
    kit,
    { half, floor, ceil: top + ceil, kill: floor },
    { spawn: lands[0].pad, spawnYaw: lands[0].pad.yaw, ways: [door(0), door(list.length)] },
  );
  secs.forEach((s, i) => {
    const [b0, r0, h0] = from[i],
      [b1, r1, h1] = from[i + 1] || [];
    for (const q of [...w.blocks.slice(b0, b1), ...w.ropes.slice(r0, r1), ...w.hazards.slice(h0, h1)]) q.sec = i;
    wayPlace(w, s.way);
  });
  w.tower = { lay, lands, secs };
  return w;
}
