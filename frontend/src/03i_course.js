// ---------- the test world: a middle platform and its courses ----------
// docs/notes/height.md ("The test world"). In the co-op host copy (no DOM,
// nothing of 05 or 07 on). Not seeded: it draws nothing at random. What builds its
// courses (courseLane, courseKit, courseWorld) builds the Obstacle Yard's too
// (03j_yard.js), and the Lava Tower's sections (03k_tower.js).

// The sizes the courses are built to, from the design. Gaps are the clear
// distance between two blocks, the rest heights; rise is the rising floor's
// speed on each of its three climbs, m/s. hands are gaps the slowest class
// crosses only with its hands. fight are the heights of the blocks in the
// fight's pen.
const COURSE_SIZES = {
  steps: [0.3, 0.6, 0.9, 1.2],
  drops: [1, 3, 6],
  gaps: [1, 2, 3],
  sprint: [3.5, 4, 4.5, 5],
  walls: [1.6, 2, 2.4, 2.8],
  hands: [5.5, 6],
  rise: [0.5, 1, 1.6],
  fight: [1.3, 2.5],
};
// The rest of the layout, every number a first guess. mid: the middle
// platform's half width. lane: a course's half width. kill: how far under the
// middle the player starts over from it.
const COURSE_LOOK = { mid: 10, lane: 2, kill: -3, half: 66, floor: -12, ceil: 40 };
// The fight's trap: a slam every every seconds at its spot, warned warn seconds
// before by the Warden's red ring, r metres round and dmg strong, judged as a
// ground attack (0.4 m), so a jump clears it. every and warn are the design's,
// r and dmg first guesses.
const COURSE_TRAP = { every: 4, warn: 1, r: 2.5, dmg: 20 };
// A doorway to another world of courses (w.ways): how near its middle a player on the
// ground goes through it, and how high over its foot its sign is. Metres.
const COURSE_WAY = { near: 1, sign: 3.9 };

// A course's own axes: u from the middle's edge outward along (fx, fz), v to
// the right of that, (-fz, fx). The courses all lie straight to the map's axes.
// oy is the height the lane lies at: every height given in it counts from there.
function courseLane(ox, oz, fx, fz, oy = 0) {
  const at = (u, v) => [ox + fx * u - fz * v, oz + fz * u + fx * v],
    // the map's axis and its sign for each of the lane's
    axis = fx ? { u: ["x", fx], v: ["z", fx], y: ["y", 1] } : { u: ["z", fz], v: ["x", -fz], y: ["y", 1] };
  return {
    at,
    oy,
    yaw: Math.atan2(fx, fz),
    // the map's rectangle over u0..u1 and v0..v1, as { x0, x1, z0, z1 }
    area(u0, u1, v0, v1) {
      const [ax, az] = at(u0, v0),
        [bx, bz] = at(u1, v1);
      return { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
    },
    // how a piece moves, from the lane's axes ("u" | "v" | "y") to the map's: a sway's
    // amp and a stream's len turn round where the map's axis runs the other way. One
    // that only goes down (a fall, a door) has no axis and is left as it is
    mv(m) {
      if (!m || !m.ax) return m;
      const [ax, sign] = axis[m.ax];
      return m.kind === "stream" ? { ...m, ax, len: m.len * sign } : { ...m, ax, amp: m.amp * sign };
    },
    // a hazard (makeHazards) from the lane's axes to the map's: its place, u and v, or
    // wind's box, u0..u1 and v0..v1, and its way, du and dv; a blade's axle, "u" or "v",
    // and mv; a gun's yaw, 0 along u and a quarter turn toward -v, and lv, the lane's
    // own height if not given
    hazard({ u, v, u0, u1, v0, v1, du, dv, ...h }) {
      for (const k of ["y", "y0", "y1"]) if (h[k] !== undefined) h[k] += oy;
      if (h.kind === "gun") h.lv = (h.lv || 0) + oy;
      if (h.kind === "wind") {
        const [dx, dz] = [fx * du - fz * dv, fz * du + fx * dv];
        return { ...h, ...this.area(u0, u1, v0, v1), dx, dz };
      }
      const [x, z] = at(u, v),
        out = { ...h, x, z };
      if (h.axle) out.axle = axis[h.axle][0];
      if (h.mv) out.mv = this.mv(h.mv);
      if (h.yaw !== undefined) out.yaw = this.yaw + h.yaw;
      return out;
    },
    // a block over u0..u1 and v0..v1, its top at y, down to y0, as makeBlocks
    // takes it; mv in the lane's axes (mv, above);
    // more, { run, pad, door }, with run's faces named in the lane's axes ("v0 u1",
    // v0 the face at v0, facing -v), as makeBlocks takes it in the map's
    block(u0, u1, v0, v1, y, y0, mv, more) {
      const a = this.area(u0, u1, v0, v1),
        m = this.mv(mv),
        // the lane's face at an axis's low end is the map's at its low end
        // where the two run the same way
        face = (f) => axis[f[0]][0] + ((f[1] === "0") === (axis[f[0]][1] > 0) ? "0" : "1"),
        b = [(a.x0 + a.x1) / 2, y + oy, (a.z0 + a.z1) / 2, a.x1 - a.x0, y - y0, a.z1 - a.z0, m];
      if (more) b.push({ ...more, run: more.run && more.run.split(" ").map(face).join(" ") });
      return b;
    },
  };
}
// What builds a world of courses, filled as it is used: list (its blocks, as makeBlocks
// takes them), labels, ropes and hazards (blockWorld), and courses; add(block), which
// returns its index, course(...), which builds one, and section(...), which builds one of
// the Lava Tower's (03k_tower.js). courseWorld makes the world. Its courses are
// [{ id, name, pad: { x, y, z, yaw }, box, kill, way, marks, climbs, foes, trap, lava }]:
// - box, { x0, x1, z0, z1 }, is where the player is in it; kill the height
//   under which they start it over;
// - way is the line through it, [{ x, y, z, how, b }]: how is how to get to the
//   point from the one before ("walk", "sprint", "jump", "sprintjump", "grab"
//   or "wait", or one of the moves, "wallrun", "rope" or "pad"), b the index in
//   blocks of what it is on. A point on a moving block is where it is at the
//   clock's 0. "wait" means: stand at the point before until this one, where
//   its block has taken it, is within 2.5 m on the flat and JUMP.step in
//   height, then walk to it. "bob" means: stand at the point before until what
//   is stood on is 4 m or more over this one's block, then a sprint jump. A
//   move's point has via, what it uses on the way in order, each { wall } (an
//   index in blocks), { rope } (in the world's ropes) or { pad } (in blocks);
// - marks are the sizes it is built to, [{ kind, size, a, b, x, y, z }]: kind
//   what is measured, a key of COURSE_SIZES or one of ferry, lift, across,
//   tread, stones, bridge and bob, or the move a size is for (wallrun, rope or pad,
//   with of "up" where it is a height), a and b the blocks before and after,
//   x, y, z the middle of the edge or gap, its sign 1.2 m over it and 1 m to a
//   side;
// - climbs, on "rise" alone, the rising floor of each climb;
// - foes and trap, on "fight" alone: its enemies as spawns, each with its
//   level, lv, which courseFoes makes, and { x, y, z }, the spot where a slam
//   comes down (COURSE_TRAP);
// - lava, true where a pool of it is drawn at its kill, over its box.
function courseKit() {
  const K = COURSE_LOOK,
    list = [],
    labels = [],
    courses = [],
    ropes = [],
    hazards = [],
    add = (b) => list.push(b) - 1,
    top = (i) => list[i][1];
  // What a course or a section is built with in its lane's axes, and the way and the
  // marks it fills: c.L is the lane. Blocks with c.add, which returns the index, ropes
  // with c.rope and hazards with c.hazard, which return theirs, sizes with c.mark, the
  // way with c.go, signs with c.sign.
  const tools = (L) => {
    const way = [],
      marks = [],
      c = {
        L,
        add: (u0, u1, v0, v1, y, y0 = Math.min(-1, y - 1), mv, more) => add(L.block(u0, u1, v0, v1, y, y0, mv, more)),
        // a rope hanging len from its top at (u, v) and y
        rope: (u, v, y, len) => {
          const [x, z] = L.at(u, v);
          return ropes.push({ x, y: y + L.oy, z, len }) - 1;
        },
        // a hazard in the lane's axes (courseLane's hazard)
        hazard: (h) => hazards.push(L.hazard(h)) - 1,
        go: (u, v, b, how, via) => {
          const [x, z] = L.at(u, v);
          way.push(via ? { x, y: top(b), z, how, b, via } : { x, y: top(b), z, how, b });
        },
        sign: (u, v, y, text) => {
          const [x, z] = L.at(u, v);
          labels.push({ x, y: y + L.oy, z, text, range: 14, rank: null });
        },
        // by, for a size a moving block takes the player over, is its index, and
        // its top speed goes on the mark and its sign
        // of, on a move's mark, is what its size is: the gap between a and b, or
        // "up", b's top over a's
        mark(kind, size, a, b, u, text, { v = 0, by = null, of = null } = {}) {
          const y = Math.max(top(a), top(b)),
            [x, z] = L.at(u, v),
            m = by === null ? null : list[by][6],
            speed = m ? +((Math.abs(m.amp) * TAU) / m.per).toFixed(1) : null;
          marks.push(of ? { kind, size, a, b, x, y, z, by, speed, of } : { kind, size, a, b, x, y, z, by, speed });
          // to each side in turn, so that signs one behind another do not cover each other
          this.sign(u, v + (marks.length % 2 ? 1 : -1), y - L.oy + 1.2, text + (m ? ", " + speed + " m/s" : ""));
        },
      };
    return { c, way, marks };
  };
  // Each course is built by build(c, start) (tools). start is its first block, level with
  // the middle and against it. What build returns is added to the course.
  const course = (id, name, L, len, wide, kill, build) => {
    const { c, way, marks } = tools(L),
      start = c.add(0, 4, -K.lane, K.lane, 0, -1),
      pu = 2,
      [px, pz] = L.at(pu, 0);
    c.go(pu, 0, start, "walk");
    // high, so that the signs further on are not under it as seen from the pad
    c.sign(pu, 0, 3.2, name);
    const more = build(c, start) || {};
    courses.push({
      id,
      name,
      pad: { x: px, y: 0, z: pz, yaw: L.yaw },
      box: L.area(0, len, -wide, wide),
      kill,
      way,
      marks,
      ...more,
    });
  };
  // A section is built by build(c) alone, with no start block and no pad: only its name is
  // put up, over the lane's start. Returned with what build returns added to it.
  const section = (id, name, L, build) => {
    const { c, way, marks } = tools(L);
    c.sign(0, 0, 3.2, name);
    return { id, name, way, marks, ...build(c) };
  };
  return { list, labels, ropes, hazards, courses, add, course, section };
}
// Puts the points of a way that are on a moving block of w where the clock's 0 puts it
function wayPlace(w, way) {
  for (const q of way) {
    const b = w.blocks[q.b];
    if (b.mv) for (const ax of ["x", "y", "z"]) q[ax] += b[ax + "0"] - b.base[ax + "0"];
  }
}
// The world of what the kit has made (blockWorld), its look K a COURSE_LOOK's half,
// floor, ceil and kill. ways are its doorways, [{ x, y, z, yaw, to, text }]: a player on
// the ground within COURSE_WAY.near of one goes to the world to (COURSE_WORLDS); yaw is
// the way its front looks, text its sign. They are drawn and are no blocks. lectern is a
// book stand, { x, z, y, yaw, book }, null in a world with none: its block is the last of list
// (the test world's) and the player who stands before it can read the book it names.
function courseWorld({ list, labels, ropes, hazards, courses }, { half, floor, ceil, kill }, { spawn, spawnYaw = 0, ways, lectern = null }) {
  for (const q of ways) labels.push({ x: q.x, y: q.y + COURSE_WAY.sign, z: q.z, text: q.text, range: 14, rank: null });
  const w = blockWorld({ half, floor, ceil, list, spawn, spawnYaw, labels, ropes, hazards });
  for (const { way } of courses) wayPlace(w, way);
  w.courses = courses;
  w.ways = ways;
  w.lectern = lectern;
  // above the middle the player starts over at the spawn
  w.midKill = kill;
  return w;
}
// The lectern of the test world, beside the doorway to the Lava Tower, its front toward the
// spawn: its block (a stand 0.8 m square and 1 m high, the book drawn on it) is the last in
// the list, so that the hash of those before it holds. It stands on the middle platform, at
// y 0, in no walk: at least a body's radius (0.4 m) from the straight way from the spawn to
// each doorway and each pad and from each doorway's arrival spot to each pad and each other
// doorway's arrival spot (t77 measures it exactly). It was at z 8.5 first, where the way from
// the tower's arrival spot to the gaps' pad (5, 12) went through its corner.
const COURSE_LECTERN = { x: 2, z: 9.3, y: 0, yaw: Math.PI, book: "climbs", wide: 0.8, high: 1 };
// The test world: a middle platform at 0 with a course off each side's two lanes, the
// last of them a fight, the moves' three courses in the corners left free, behind the
// spawn the doorway to the Obstacle Yard and in front of it the one to the Lava Tower,
// and beside that the lectern of the climbs
function genCourse() {
  const K = COURSE_LOOK,
    kit = courseKit(),
    { add, course } = kit;
  // the middle platform
  add([0, 0, 0, K.mid * 2, 1, K.mid * 2]);
  const W = K.lane;
  // 1. Steps: up ledges of 0.3 to 1.2 m, then down drops of 1, 3 and 6 m
  course("steps", "1 Steps", courseLane(-K.mid / 2, K.mid, 0, 1), 32, 4, -9.5, (c, s) => {
    let u = 4,
      y = 0,
      was = s;
    const S = COURSE_SIZES;
    for (const h of S.steps) {
      const i = c.add(u, u + 3, -W, W, (y += h));
      c.mark("steps", h, was, i, u, "Step " + h + " m");
      c.go(u + 1.5, 0, i, h <= JUMP.step ? "walk" : "jump");
      was = i;
      u += 3;
    }
    for (const h of S.drops) {
      const len = h === 6 ? 6 : 3,
        i = c.add(u, u + len, -W, W, (y -= h));
      c.mark("drops", h, was, i, u, "Drop " + h + " m");
      c.go(u + 1.5, 0, i, "walk");
      was = i;
      u += len;
    }
  });
  // 2. Walking gaps of 1, 2 and 3 m
  course("gaps", "2 Walking gaps", courseLane(K.mid / 2, K.mid, 0, 1), 30, 4, K.kill, (c, s) => {
    let u = 4,
      was = s;
    for (const g of COURSE_SIZES.gaps) {
      const i = c.add(u + g, u + g + 5, -W, W, 0);
      c.mark("gaps", g, was, i, u + g / 2, "Gap " + g + " m");
      c.go(u + g + 2.5, 0, i, "jump");
      was = i;
      u += g + 5;
    }
  });
  // 3. Sprint gaps of 3.5 to 5 m, each with 7 m to run up on
  course("sprint", "3 Sprint gaps", courseLane(K.mid, K.mid / 2, 1, 0), 58, 4, K.kill, (c, s) => {
    // the start runs on for a run-up
    let u = 9,
      was = c.add(4, u, -W, W, 0, -1);
    c.go(8, 0, was, "sprint");
    for (const g of COURSE_SIZES.sprint) {
      const i = c.add(u + g, u + g + 7, -W, W, 0);
      c.mark("sprint", g, was, i, u + g / 2, "Sprint gap " + g + " m");
      c.go(u + g + 6, 0, i, "sprintjump");
      was = i;
      u += g + 7;
    }
  });
  // 4. Ledge grabs: walls of 1.6 to 2.8 m one on another, then gaps of 5.5 and
  // 6 m at the top, which the slowest class crosses only with its hands
  course("ledges", "4 Ledge grabs", courseLane(K.mid, -K.mid / 2, 1, 0), 52, 4, K.kill, (c, s) => {
    let u = 4,
      y = 0,
      was = s;
    const walls = COURSE_SIZES.walls;
    walls.forEach((h, k) => {
      // the last is long, to run up on for the first gap
      const len = k === walls.length - 1 ? 9 : 3,
        i = c.add(u, u + len, -W, W, (y += h));
      c.mark("walls", h, was, i, u, "Wall " + h + " m");
      c.go(u + (k === walls.length - 1 ? 6 : 1.5), 0, i, "grab");
      was = i;
      u += len;
    });
    for (const g of COURSE_SIZES.hands) {
      const i = c.add(u + g, u + g + 9, -W, W, y);
      c.mark("hands", g, was, i, u + g / 2, "Gap " + g + " m, hands");
      c.go(u + g + 6, 0, i, "sprintjump");
      was = i;
      u += g + 9;
    }
  });
  // 5. Tower: treads round a column, each 0.6 m over the last, so that the way
  // goes over itself every turn, and the column's top at the end
  course("tower", "5 Tower", courseLane(K.mid / 2, -K.mid, 0, -1), 13, 5, K.kill, (c) => {
    const cell = 2.6,
      tread = 2.2,
      mu = 4 + cell * 1.5,
      ring = [
        [-1, 0],
        [-1, 1],
        [0, 1],
        [1, 1],
        [1, 0],
        [1, -1],
        [0, -1],
        [-1, -1],
      ],
      n = 21,
      rise = 0.6,
      at = (i, j) => [mu + i * cell, j * cell];
    const treads = [];
    for (let k = 0; k < n; k++) {
      const [u, v] = at(...ring[k % 8]),
        b = c.add(u - tread / 2, u + tread / 2, v - tread / 2, v + tread / 2, rise * (k + 1), rise * (k + 1) - 0.5);
      c.go(u, v, b, "jump");
      treads.push(b);
    }
    // the rise of a tread, between the first two
    const [u0, v0] = at(...ring[0]),
      [, v1] = at(...ring[1]);
    c.mark("tread", rise, treads[0], treads[1], u0, "Treads " + rise + " m up", { v: (v0 + v1) / 2 });
    const [u, v] = at(0, 0),
      core = c.add(u - tread / 2, u + tread / 2, v - tread / 2, v + tread / 2, rise * (n + 1), -1);
    c.go(u, v, core, "jump");
    c.sign(u, v, rise * (n + 1) + 1.2, "Top " + rise * (n + 1) + " m");
  });
  // 6. Moving platforms: a ferry across a gap too wide to jump, a lift up 5 m,
  // and two that go side to side together, a jump from one to the other
  course("movers", "6 Moving platforms", courseLane(-K.mid / 2, -K.mid, 0, -1), 40, 5, K.kill, (c, s) => {
    c.go(3.6, 0, s, "walk");
    const ferry = c.add(8.2, 11.2, -1.5, 1.5, 0, -0.6, { ax: "u", amp: 3, per: 6 }),
      b = c.add(14.4, 18.4, -W, W, 0),
      lift = c.add(18.6, 21.6, -1.5, 1.5, 2.5, 1.5, { ax: "y", amp: 2.5, per: 6 }),
      cc = c.add(21.8, 25.8, -W, W, 5),
      d = c.add(26, 29, -1.5, 1.5, 5, 4.4, { ax: "v", amp: 2.5, per: 6 }),
      e = c.add(31.5, 34.5, -1.5, 1.5, 5, 4.4, { ax: "v", amp: 2.5, per: 6 }),
      f = c.add(34.7, 38.7, -W, W, 5);
    c.go(8.7, 0, ferry, "wait");
    c.go(10.7, 0, ferry, "walk");
    c.go(15.4, 0, b, "wait");
    c.go(17.9, 0, b, "walk");
    c.go(19.2, 0, lift, "wait");
    c.go(21, 0, lift, "walk");
    c.go(22.8, 0, cc, "wait");
    c.go(25.3, 0, cc, "walk");
    c.go(27.5, 0, d, "wait");
    c.go(33, 0, e, "jump");
    c.go(36.7, 0, f, "walk");
    c.mark("ferry", 10.4, s, b, 9.2, "Ferry over 10.4 m", { by: ferry });
    c.mark("lift", 5, b, cc, 20.1, "Lift 5 m", { by: lift });
    c.mark("across", 2.5, d, e, 30.25, "Jump 2.5 m", { by: d });
  });
  // 7. Rising floor: three climbs of four 1 m steps to a landing 5 m up, each
  // with a floor that rises behind once its first jump is made, at 0.5, 1 and
  // 1.6 m/s. It starts 3 m under the landing before and stops 0.5 m under the
  // one after. A step is 3.2 m long: the fastest walk's jump up 1 m lands about
  // 3 m on, so every class has room to land and run up to the next.
  const T = 3.2,
    climb = 4 * T + 4;
  course("rise", "7 Rising floor", courseLane(-K.mid, -K.mid / 2, -1, 0), 4 + 3 * climb + 1, 4, K.kill, (c) => {
    const climbs = [];
    COURSE_SIZES.rise.forEach((v, k) => {
      const u0 = 4 + climb * k,
        y0 = 5 * k;
      for (let j = 0; j < 4; j++) {
        const i = c.add(u0 + T * j, u0 + T * (j + 1), -W, W, y0 + j + 1);
        c.go(u0 + T * (j + 0.5), 0, i, "jump");
      }
      const next = c.add(u0 + 4 * T, u0 + 4 * T + 4, -W, W, y0 + 5);
      c.go(u0 + 4 * T + 1.5, 0, next, "jump");
      climbs.push({
        ...c.L.area(u0, u0 + 4 * T, -W - 0.5, W + 0.5),
        land: c.L.area(u0 - 4, u0, -W, W),
        from: y0 - 3,
        to: y0 + 4.5,
        v,
      });
      c.sign(u0 + 1, 0, y0 + 2.6, "Floor " + v + " m/s");
    });
    return { climbs };
  });
  // 8. Fight ledges: a pen past a gap of 1 m, so that its foes keep to it,
  // with blocks of 1.3 and 2.5 m on its floor, two husks (one up on the 2.5 m
  // block), a brute and a spitter, each posted over 15 m from the pad, out of
  // a husk's sight, and a spot where a slam comes down every few seconds
  course("fight", "8 Fight ledges", courseLane(-K.mid, K.mid / 2, -1, 0), 30, 4, K.kill, (c) => {
    const pen = c.add(5, 29, -7, 3, 0),
      low = c.add(11, 14, -1, 2, 1.3, 0),
      high = c.add(14, 20, -4, 2, 2.5, 0);
    // a block to be struck from the floor over, as a husk's swing reaches it
    c.add(22, 24, -6, -4, 1.3, 0);
    c.go(7, 0.5, pen, "jump");
    c.go(12.5, 0.5, low, "jump");
    c.go(17, -1, high, "jump");
    c.go(18.5, -1, high, "walk");
    c.mark("fight", COURSE_SIZES.fight[0], pen, low, 11, "Block 1.3 m", { v: 0.5 });
    c.mark("fight", COURSE_SIZES.fight[1], pen, high, 17, "Block 2.5 m", { v: -4 });
    const yaw = c.L.yaw + PI,
      foe = (type, u, v, lv) => {
        const [x, z] = c.L.at(u, v);
        return { type, x, z, yaw, node: -1, lv };
      },
      [tx, tz] = c.L.at(8, -4.5);
    c.sign(8, -4.5, 2, "Slam every " + COURSE_TRAP.every + " s");
    return {
      // wider than a lane's, toward +z, where nothing else lies
      box: c.L.area(0, 30, -8, 4),
      foes: [foe("husk", 24.5, 1, 0), foe("husk", 18.5, -2, 2.5), foe("brute", 26, -3, 0), foe("spit", 27, 1.5, 0)],
      trap: { x: tx, y: 0, z: tz },
    };
  });
  // The courses of the moves, one in each corner left free, each start block
  // against the middle's corner by 0.5 m of its side. Each runs out along the
  // map's x from the corner, and keeps to the side away from its neighbour's
  // lane. Sized for the slowest class with the moves' first guesses (WALLRUN,
  // ROPE, JUMPPAD), and every runnable face a block of its own: a run ends at the
  // end of its block.
  // The way in: two blocks level with the middle beside the start, one along
  // each of the corner's sides, 2 m of each into the empty edge of the
  // neighbouring lanes and 1 m clear of their blocks, so that the course's floor
  // meets the middle along 4 m and is walked to from the middle at a glance. s
  // is the side of the lane the middle is on (1 toward +v); the middle's side
  // along the lane is at v = 1.5 s
  const wayIn = (c, s) => {
    c.add(0, 4, 2 * s, 3.5 * s, 0);
    c.add(-2, 0, -0.5 * s, 1.5 * s, 0);
  };
  // 9. Wall runs: a wall beside a gap the run crosses, two walls facing across
  // a pit (a run, a kick, a run), then a run onto a ledge. The first two runs
  // go on past the near edge of the block they land on (the second's wall
  // stands on it), so that every class lands 2 m or more in
  course("walls", "9 Wall runs", courseLane(K.mid, K.mid + 1.5, 1, 0), 52, 5, K.kill, (c) => {
    wayIn(c, -1);
    const R = { run: "v0" },
      L = { run: "v1" },
      up = c.add(4, 10, -W, 4, 0),
      w0 = c.add(6, 18.5, 4, 5, 6, -4, null, R),
      b = c.add(15.5, 23, -W, 4, 0),
      w1 = c.add(22, 30, 4, 5, 6, -4, null, R),
      w2 = c.add(27, 33, -W, -1, 6, -4, null, L),
      cc = c.add(31.5, 40, -W, 4, 0),
      w3 = c.add(39, 46, 4, 5, 6, -4, null, R),
      d = c.add(46, 52, -W, 4, 2.5);
    c.go(7.5, -1.45, up, "walk");
    c.go(20, 1, b, "wallrun", [{ wall: w0 }]);
    c.go(20.5, -1.45, b, "walk");
    c.go(36, 1, cc, "wallrun", [{ wall: w1 }, { wall: w2 }]);
    c.go(37.5, -1.45, cc, "walk");
    c.go(49, 1, d, "wallrun", [{ wall: w3 }]);
    c.mark("wallrun", 5.5, up, b, 12.75, "Wall run gap 5.5 m");
    c.mark("wallrun", 5, w2, w1, 28.5, "Wall run, kick 5 m, wall run", { v: 1.5 });
    c.mark("wallrun", 8.5, b, cc, 27.25, "Wall runs, gap 8.5 m");
    c.mark("wallrun", 6, cc, d, 43, "Wall run to a ledge 2.5 m up, gap 6 m");
    return { box: c.L.area(0, 52, -W, 5) };
  });
  // 10. Ropes: one over a gap, a row of three, then one onto a runnable wall,
  // the last turned toward -v, where the corner is empty
  course("ropes", "10 Ropes", courseLane(K.mid, -K.mid - 1.5, 1, 0), 53, 34, K.kill, (c) => {
    wayIn(c, 1);
    const up = c.add(4, 9, -W, W, 0),
      r1 = c.rope(13.25, 0, 8, 6),
      b = c.add(17.5, 24, -W, W, 0),
      r2 = c.rope(28, 0, 8, 6),
      r3 = c.rope(34, 0, 8, 6),
      r4 = c.rope(40, 0, 8, 6),
      cc = c.add(44, 53, -W, W, 0),
      r5 = c.rope(48.5, -6, 10, 8),
      wall = c.add(50, 52.5, -30, -8, 14, -4, null, { run: "u0" }),
      d = c.add(45, 50, -34, -23, 5);
    // a slab across the last swing's line, with a slot along the wall: the run
    // passes it, a flight straight off the rope, which would land about as far,
    // meets it
    c.add(41.5, 48.8, -22, -21, 14, -4);
    c.go(6, 0, up, "walk");
    c.go(20, 0, b, "rope", [{ rope: r1 }]);
    c.go(21.5, 0, b, "walk");
    c.go(47, 0, cc, "rope", [{ rope: r2 }, { rope: r3 }, { rope: r4 }]);
    c.go(48.5, 0, cc, "walk");
    c.go(47.5, -29, d, "rope", [{ rope: r5 }, { wall }]);
    c.mark("rope", 8.5, up, b, 13.25, "Rope gap 8.5 m");
    c.mark("rope", 20, b, cc, 34, "Three ropes, gap 20 m");
    c.mark("rope", 21, cc, d, 47.5, "Rope and wall run, gap 21 m", { v: -12.5 });
    return { box: c.L.area(0, 53, -34, W) };
  });
  // 11. Jump pads: one up onto a block 0.5 m under its throw, a sprint onto one
  // across a gap to a block 3 m up, out of every jump's reach, then one up to a
  // rope
  course("pads", "11 Jump pads", courseLane(-K.mid, -K.mid - 1.5, -1, 0), 44, W, K.kill, (c) => {
    wayIn(c, -1);
    const P = { pad: true },
      hi = JUMPPAD.h - 0.5,
      p1 = c.add(4, 5.5, -W, W, 0, -1, null, P),
      h = c.add(6, 14, -W, W, hi),
      p2 = c.add(14, 15.2, -W, W, hi, hi - 1, null, P),
      i = c.add(20.2, 27, -W, W, hi + 3),
      p3 = c.add(27, 28.2, -W, W, hi + 3, hi + 2, null, P),
      r = c.rope(30.5, 0, hi + 12, 4.5),
      l = c.add(36.5, 44, -W, W, hi + 3);
    c.go(10, 0, h, "pad", [{ pad: p1 }]);
    c.go(8, 0, h, "walk");
    c.go(23, 0, i, "pad", [{ pad: p2 }]);
    c.go(24, 0, i, "walk");
    c.go(40, 0, l, "pad", [{ pad: p3 }, { rope: r }]);
    c.mark("pad", hi, p1, h, 6, "Pad up " + hi + " m", { of: "up" });
    c.mark("pad", 5, p2, i, 17.7, "Pad gap 5 m, 3 m up");
    c.mark("pad", 8.3, p3, l, 32.35, "Pad to a rope, gap 8.3 m");
  });
  const L = COURSE_LECTERN;
  add([L.x, L.high, L.z, L.wide, L.high, L.wide]);
  return courseWorld(kit, K, {
    spawn: { x: 0, z: 0, y: 0 },
    lectern: { x: L.x, z: L.z, y: L.y, yaw: L.yaw, book: L.book },
    // the one to the tower is last, as its sign is, so that the Yard's keep their places
    ways: [
      { x: 0, y: 0, z: -8, yaw: 0, to: "yard", text: "To the Obstacle Yard" },
      { x: 0, y: 0, z: 8, yaw: Math.PI, to: "tower", text: "To the Lava Tower" },
    ],
  });
}
// The course of the test world w with the id, or null
function courseOf(w, id) {
  return (id && w.courses && w.courses.find((c) => c.id === id)) || null;
}
// The course whose box holds (x, z), or null
function courseAt(w, x, z) {
  return (
    (w.courses || []).find((c) => x >= c.box.x0 && x <= c.box.x1 && z >= c.box.z0 && z <= c.box.z1) || null
  );
}
