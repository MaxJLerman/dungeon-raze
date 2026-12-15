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
// breathe on. The way to the landing is a gap and the last of the climb too. under is how
// far below the lava at its lowest (LAVA.under) a stone that falls goes, so that who
// stays on one is caught.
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
    [2, 0.8, "xOx"],
    [2, 0.8, "xOx"],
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

// The sections in order, easiest first: { id, name, v, build }. name is its sign, with its
// number; v how fast the lava rises under it, m/s; build(c, from, to) puts it down in its
// lane's axes (courseKit's tools), u from 0 at the edge of the landing it leaves to
// TOWER.side - TOWER.land at the next one's, heights counted from the first. from and to
// are those landings' blocks. It must start its way on one and end it on the other, and
// join them by blocks of its own all the way. What it returns may have foes, spawns in
// the map's places and heights (c.L.at, c.L.oy).
const TOWER_SECTIONS = [{ id: "stones", name: "1 Stones", v: 0.2, build: towerStones }];

// The tower of the sections of list, courseWorld's shape with no course, a doorway to the
// test world on the foot and on the top (w.ways) and w.tower = { lay, lands, secs }:
// - lands, the landings, one more than the sections: { x0, x1, z0, z1, y, pad: { x, y, z,
//   yaw } }, the pad in the middle, looking along the section that begins there;
// - secs[i], { id, name, v, way, marks, foes }, goes from lands[i] to lands[i + 1]. way
//   and marks are a course's (courseKit).
// Every block and hazard of a section has sec, its index. The core and the landings have
// none.
function genTower(list = TOWER_SECTIONS) {
  const { lay, core, side, land, rise, floor, half, ceil } = TOWER,
    kit = courseKit(),
    top = rise * list.length,
    way = (i) => TOWER_WAYS[i % TOWER_WAYS.length],
    lands = [],
    // the landings' blocks
    on = [],
    // where each section's blocks and hazards begin in the kit's lists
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
    from.push([kit.list.length, kit.hazards.length]);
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
    const [b0, h0] = from[i],
      [b1, h1] = from[i + 1] || [];
    for (const q of [...w.blocks.slice(b0, b1), ...w.hazards.slice(h0, h1)]) q.sec = i;
    wayPlace(w, s.way);
  });
  w.tower = { lay, lands, secs };
  return w;
}
