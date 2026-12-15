// ---------- the Obstacle Yard: the courses of the obstacle pieces ----------
// docs/notes/height.md ("The Obstacle Yard"). In the co-op host copy (no DOM,
// nothing of 05 or 07 on). Not seeded: it draws nothing at random. A second world of
// courses, made as the test world is (courseKit, 03i_course.js).

// Its layout, first guesses: mid is half the width of the middle platform, which runs
// along z from -40 to 40, and the rest as COURSE_LOOK's. The courses run out from its +x
// side; the -x side is kept for five more.
const YARD_LOOK = { half: 76, floor: -12, ceil: 40, kill: -3, mid: 6 };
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

// The Yard. Places are kept for "corridor" at z -30, "bridge" at 0 and "maze" at 16.
function genYard() {
  const K = YARD_LOOK,
    W = COURSE_LOOK.lane,
    kit = courseKit(),
    lane = (z) => courseLane(K.mid, z, 1, 0);
  kit.add([0, 0, 0, K.mid * 2, 1, 80]);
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
