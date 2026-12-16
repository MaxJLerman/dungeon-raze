// ---------- base of operations: the hall ----------
// Ranks, lowest to highest, and each rank's colour. Difficulty and rewards
// are not attached yet; a rank is only an id, a display name and a colour.
const GRADE_IDS = ["E", "D", "C", "B", "A", "S"];
const GRADES = {};
[0x4de8ff, 0x6dff9a, 0xffe45c, 0xff9a3c, 0xff4a3a, 0xc070ff].forEach(
  (hex, i) => {
    const id = GRADE_IDS[i];
    GRADES[id] = { id, name: id + "-rank gate", col: hexc(hex) };
  },
);
const STONE = hexc(0x8791a6),
  STONE_DARK = hexc(0x1b1e26),
  STONE_TRIM = hexc(0x596275);

// A portal's position is a point on the floor in front of its frame. The wall
// the frame stands against is PORTAL_WALL behind that point, the frame stands
// FRAME_DEPTH out from the wall, the opening sits PORTAL_IN behind the point,
// and a circle of PORTAL_R in the opening takes the player through.
const PORTAL_WALL = 1,
  FRAME_DEPTH = 0.5,
  PORTAL_IN = 0.75,
  PORTAL_R = 1;
// Every gate, in rank order and in menu order within a rank, four a rank.
// id is the key in saves and records; name is what the gate's menu, the
// banner and the dev menu show. live: built and enterable. two: built for
// two, so open in the co-op hall. big: newRun hands big to its generator (the
// cave's version for two). How a gate builds its world and its air are
// GATE_GEN and GATE_ENV (06_game.js). The entries are plain objects a test may
// change and put back.
const GATES = [
  ["E", "cave", "The Cave", true, true, true],
  ["E", "sewer", "The Sewer", true],
  ["E", "wood", "Hollow Wood"],
  ["E", "station", "Drowned Station"],
  ["D", "flats", "Salt Flats"],
  ["D", "quarry", "The Quarry"],
  ["D", "grove", "Glowcap Grove", true],
  ["D", "monastery", "The Monastery"],
  ["C", "rime", "Rime Hollow"],
  ["C", "hive", "The Wax Hive"],
  ["C", "warren", "Crystal Warren"],
  ["C", "canopy", "Canopy Walk"],
  ["B", "marsh", "Stilt Marsh"],
  ["B", "tidal", "Tidal Temple"],
  ["B", "foundry", "The Foundry"],
  ["B", "storm", "Storm Valley"],
  ["A", "fortress", "The Fortress"],
  ["A", "lantern", "Lantern Street"],
  ["A", "giants", "Giants' Rest"],
  ["A", "mirror", "Mirror Palace"],
  ["S", "spire", "The Spire"],
  ["S", "nest", "The Great Nest"],
  ["S", "isles", "Sky Isles"],
  ["S", "deadgod", "Dead God's World"],
].map(([rank, id, name, live = false, two = false, big = false]) => ({ id, rank, name, live, two, big }));
const GATE_BY_ID = Object.create(null);
for (const g of GATES) GATE_BY_ID[g.id] = g;
// the gate of that id, or null; no prototype, so "__proto__" is only a key
function gateDef(id) {
  return (typeof id === "string" && GATE_BY_ID[id]) || null;
}
// pick: stepping into an open portal asks with the gate's menu, the rank's
// gates to choose from, Random and Stay out (09_main.js); false asks only
// Enter or Stay out, and Enter goes to a random gate (gatePick). The dev menu
// switches it (dev-menu.md); nothing saves it.
const HUB_OPT = { pick: true };
// the rank's four, in menu order
function rankGates(rank) {
  return GATES.filter((g) => g.rank === rank);
}
// E is always open. A higher rank is open when it has a live gate and any
// gate of the rank below is cleared, by any class. coop: the co-op hall,
// whatever the save holds: only gates built for two open there and the save
// is not read, so the host (which has no save) and both pages build one
// mesh; E alone opens in co-op.
function rankOpen(rank, coop = false) {
  const i = GRADE_IDS.indexOf(rank);
  if (i < 0) return false;
  if (coop) return i === 0 && rankGates(rank).some((g) => g.live && g.two);
  return i === 0 || (rankGates(rank).some((g) => g.live) && rankCleared(GRADE_IDS[i - 1]));
}
// a gate can be entered when its rank is open, it is built, and in co-op it is
// built for two
function archOpen(def, coop = false) {
  return rankOpen(def.rank, coop) && def.live && (!coop || def.two);
}
// A random gate of the rank that is open on this page (archOpen with coop),
// or null when none is: the gate a portal goes to when the player picks
// Random, when the gate's menu is off (HUB_OPT.pick), and from a co-op page
// that does not ask. Math.random, never a world's seeded draws.
function gatePick(rank, coop = false) {
  const gs = rankGates(rank).filter((g) => archOpen(g, coop));
  return gs.length ? gs[Math.floor(Math.random() * gs.length)].id : null;
}
// The six portals: a row along the hall's north wall in rank order, E at +X,
// each { x, z, yaw, rank, open }, x, z the point on the floor PORTAL_WALL in
// front of the wall and yaw into the hall. A portal stands for its rank and
// names no gate: the gate is chosen when the question is answered (gateAnswer).
// An entry is all the hall needs to build, collide, light and label a
// portal, so moving one is a change to this list.
function hubPortals(coop = false) {
  return GRADE_IDS.map((rank, i) => ({ x: 11.5 - i * 4.6, z: 16, yaw: PI, rank, open: rankOpen(rank, coop) }));
}
// The hall's doorways: the ways to the worlds of blocks, a row along the south
// wall to the left of the library's door as one faces it (-X), the nearest to
// the door first. Each is a portal as hubPortals' are, made, walked into and
// come back to alike, but of no rank: to is the world it leads to (wayGo,
// 06j_course.js), text its name and col its colour. They are open where there is
// a jump, so never in the co-op hall, which the host and both pages must build
// alike: there they are bricked up.
function hubDoorways(coop = false) {
  const open = !coop && jumpOn();
  return [
    ["course", "Test world", 0xa8c8ff],
    ["tower", "The Lava Tower", 0xff5a1e],
  ].map(([to, text, hex], i) => ({ x: -6.4 - i * 4.6, z: -16, yaw: 0, to, text, col: hexc(hex), open }));
}
// The colour and the name of a portal: its rank's, or a doorway's own
const portalCol = (q) => q.col || GRADES[q.rank].col,
  portalName = (q) => q.text || GRADES[q.rank].name;
// Plaques on the hall's +X wall, the player's left at the start, one per
// hidden class, between the pillars. A plaque is { id, cls, x, z, yaw }: x, z
// is the middle of its face and yaw faces into the hall. cls null is sealed.
// They sit in the gaps between the pillars (z -9, -1) and braziers (z -5).
const PLAQUE_Y = 1.7;
function hubPlaques() {
  return [
    ["enforcer", "enforcer", -11],
    ["sapper", "sapper", -7],
    ["riftwalker", "riftwalker", -3],
  ].map(([id, cls, z]) => ({ id, cls, x: 14.85, z, yaw: -PI / 2 }));
}
// The library behind the arrival point: a door in the middle of the hall's
// south wall, a corridor as wide as the door and a room at its end. Walls
// stand on whole metres, since the field is sampled once a metre.
const LIB = {
  door: 2, // half the width of both doors and the corridor
  hall: -17, // the hall's south wall, where the corridor starts
  room: -27, // where the corridor meets the room
  back: -39, // the room's back wall
  side: 8, // half the room's width
  doorTop: 4, // the top of both doors, and the corridor's ceiling
  ceil: 4.6, // the room's ceiling
  // A set of shelves: deep from the wall to its face and high to the top of
  // its uprights. An upright `post` thick stands at each end and one in the
  // middle, so a set has two bays. `boards` are the heights of the boards'
  // top faces, lowest first, each `board` thick; the back is `back` thick.
  // Books stand between the uprights on these boards.
  shelf: { deep: 1, high: 3.4, post: 0.1, back: 0.05, board: 0.05, boards: [0.12, 0.95, 1.75, 2.55, 3.32] },
  // A book (hubBooks): w wide and h tall, each the least plus up to wVar and
  // hVar more, deep and set back from the set's face, its binding colour
  // (bookBinding: the class's colour with each channel's share of the
  // strongest raised to sat, and the strongest at bind) darkened by up to
  // dark. order lists the boards books fill, as indices
  // into shelf.boards: eye level (1.75) first, then 2.55, 0.95 and 0.12.
  // end is the room left at each end of a bay, gap the least between two
  // books, gapVar up to that more, and one in wideP gets wide more.
  book: { w: 0.17, wVar: 0.1, h: 0.44, hVar: 0.2, deep: 0.48, back: 0.22, bind: 0.55, sat: 2, dark: 0.2, order: [2, 3, 1, 0], end: 0.03, gap: 0.012, gapVar: 0.02, wideP: 0.1, wide: 0.08 },
  // each set's letter: its height, and how far out from the set's face. The
  // dark board it is drawn over stands 0.02 behind the face, so -0.01 puts
  // the letter's point on that board, where it reads centred on it from
  // anywhere in the room
  letterY: 3.85,
  letterOut: -0.01,
  lectern: { x: 0, z: -33, r: 0.5 },
  // the table and its bench together, [x0, z0, x1, z1] on whole metres: the
  // table on the side toward the wall, the bench toward the room. It stands
  // 2 m clear of S's shelves: a gap of 1 m would show open and, the field
  // being sampled once a metre, stop the player in it
  table: [3, -31, 5, -29],
};
// The six sets of shelves, one per rank, in GRADE_IDS order: { rank, x0, x1,
// z0, z1, fx, fz }, the footprint (x0 < x1, z0 < z1) and the unit direction
// the face looks. The rank's four gates each have a board of the set
// (hubBooks). Walking in (facing -Z, left at -X): E then D on the left
// wall from the door, C and B on the back wall, A then S on the right wall
// toward the door.
function hubShelves() {
  const { side: X, room: Z, back: B } = LIB,
    d = LIB.shelf.deep,
    a = Z - 1,
    m = a - 5,
    b = m - 5;
  return [
    ["E", -X, -X + d, m, a, 1, 0],
    ["D", -X, -X + d, b, m, 1, 0],
    ["C", -X + d, 0, B, B + d, 0, 1],
    ["B", 0, X - d, B, B + d, 0, 1],
    ["A", X - d, X, b, m, -1, 0],
    ["S", X - d, X, m, a, -1, 0],
  ].map(([rank, x0, x1, z0, z1, fx, fz]) => ({ rank, x0, x1, z0, z1, fx, fz }));
}
// A book's binding: its class's colour col deepened, its hue kept. The
// class colours are bright and pale (CYAN is 0.3, 0.9, 1), which on a book
// read as pastels; the owner's mockup has deep, saturated bindings. Each
// channel's share of the strongest is raised to LIB.book.sat, which pulls
// the weaker channels down and so saturates, and the strongest is set to
// LIB.book.bind. Pure; hubBooks darkens the result by the record's hash.
function bookBinding(col) {
  const K = LIB.book,
    mx = Math.max(col[0], col[1], col[2], 1e-6);
  return [0, 1, 2].map((i) => K.bind * Math.pow(Math.max(col[i], 0) / mx, K.sat));
}
// The books: one for every record in runs, oldest first as runsAll gives
// them, whose rank has a set of shelves, whose gate is one of that rank's
// four and whose class is in CLASSES (any other record has none), on its
// rank's set and on the board its gate has: the gate's place among the
// rank's gates picks the board, in LIB.book.order. A book is in its class's
// binding colour (bookBinding). A book's size, the darkening of its binding
// and the gap after it come from a hash of the record's at. A board shows
// the NEWEST records of its gate that fit, so a run just cleared is always on
// its board: the most records, counting back from the newest, that all fit
// when placed oldest first, left to right, each where the books before it
// left room (place). The books shown are the same on every visit; once a
// board is full a newer record shifts its books by one, as the store's
// pruning does. A board's records do not touch another board's. Pure: it writes nothing, on the records or anywhere else.
// Returns { pos, col, n }, packed by meshSink as the hall's mesh is. The
// books are not part of genHub's mesh, which must be the same on the co-op
// host and both pages: enterHub draws them with it (zones.md).
function hubBooks(runs) {
  const { post, boards, deep } = LIB.shelf,
    K = LIB.book,
    sets = new Map(hubShelves().map((s) => [s.rank, s])),
    { P, C, tri } = meshSink(),
    // a hash in [0, 1) of a record's at, a different one for each k
    hv = (at, k) => hash2((at % 1e6) * 7 + k * 7919, Math.floor(at / 1e6) + k * 104729);
  // Where the next book on a board goes, wd wide: bi is the board, as an
  // index into K.order, fill.k counts the bays of it used up (the reader's
  // left bay first) and fill.t is how far from the bay's left end, as the
  // reader facing the set sees it, the next book may start. len is the
  // set's length and r is +1 where the reader's right runs toward the set's
  // far end (+u) and -1 where it runs back. Returns the board's height and
  // the book's span along the set from its x0 or z0 end, or null once the
  // board is full. A book that does not fit moves on to the next place.
  const place = (fill, bi, len, r, wd) => {
    for (; fill.k < 2; fill.k++, fill.t = K.end) {
      const y = boards[K.order[bi]],
        // the bay at the set's far end (+u), or the one at its x0 or z0 end
        far = r > 0 ? fill.k & 1 : 1 - (fill.k & 1),
        a = far ? (len + post) / 2 : post,
        b = far ? len - post : (len - post) / 2;
      if (fill.t + wd > b - a - K.end) continue;
      const t = fill.t;
      return { y, u0: r > 0 ? a + t : b - t - wd, u1: r > 0 ? a + t + wd : b - t };
    }
    return null;
  };
  // The records that can have a book, each with its set's make and its board.
  const cands = [];
  for (const rec of runs) {
    const s = rec && sets.get(rec.rank),
      bi = s ? rankGates(rec.rank).findIndex((g) => g.id === rec.gate) : -1;
    if (bi < 0 || !Object.prototype.hasOwnProperty.call(CLASSES, rec.cls)) continue;
    const side = !!s.fx;
    cands.push({
      rec,
      s,
      bi,
      side,
      len: side ? s.z1 - s.z0 : s.x1 - s.x0,
      wall: side ? (s.fx > 0 ? s.x0 : s.x1) : s.fz > 0 ? s.z0 : s.z1,
      // the reader faces (-fx, -fz), so their right is (fz, -fx); u runs +z
      // along a side set and +x along a back one
      r: side ? -s.fx : s.fz,
      wd: K.w + K.wVar * hv(rec.at, 0),
    });
  }
  // The places of a board's records, in the order given, or null when one
  // does not fit.
  const layout = (list) => {
    const fill = { k: 0, t: K.end },
      out = [];
    for (const o of list) {
      const q = place(fill, o.bi, o.len, o.r, o.wd);
      if (!q) return null;
      fill.t += o.wd + K.gap + K.gapVar * hv(o.rec.at, 3) + (hv(o.rec.at, 4) < K.wideP ? K.wide : 0);
      out.push(q);
    }
    return out;
  };
  // Each board's newest records that all fit: the board's list is cut from
  // the oldest end until what is left fits.
  const boardsOf = new Map();
  for (const o of cands) {
    const k = o.rec.rank + "|" + o.bi;
    if (!boardsOf.has(k)) boardsOf.set(k, []);
    boardsOf.get(k).push(o);
  }
  for (const list of boardsOf.values()) {
    let from = 0,
      qs = layout(list);
    while (!qs) qs = layout(list.slice(++from));
    list.slice(from).forEach((o, i) => (o.q = qs[i]));
  }
  // The books go out in the order of the records, the shown ones only.
  let n = 0;
  for (const { rec, s, side, wall, q } of cands) {
    if (!q) continue;
    const h = K.h + K.hVar * hv(rec.at, 1),
      m = 1 - K.dark * hv(rec.at, 2),
      col = bookBinding(CLASSES[rec.cls].col),
      c = (k) => [col[0] * m * k, col[1] * m * k, col[2] * m * k],
      // a point u along the set, w out from the wall, at height y
      pt = (u, w, y) => (side ? [wall + s.fx * w, y, s.z0 + u] : [s.x0 + u, y, wall + s.fz * w]),
      quad = (a, b, cc, d, k) => {
        tri(a, b, cc, c(k));
        tri(a, cc, d, c(k));
      },
      { u0, u1, y } = q,
      y1 = y + h,
      wf = deep - K.back,
      wb = wf - K.deep;
    // the spine, the two sides and the top; nothing sees the back or the
    // underside
    quad(pt(u0, wf, y), pt(u1, wf, y), pt(u1, wf, y1), pt(u0, wf, y1), 1);
    quad(pt(u0, wb, y), pt(u0, wf, y), pt(u0, wf, y1), pt(u0, wb, y1), 0.7);
    quad(pt(u1, wb, y), pt(u1, wf, y), pt(u1, wf, y1), pt(u1, wb, y1), 0.7);
    quad(pt(u0, wb, y1), pt(u1, wb, y1), pt(u1, wf, y1), pt(u0, wf, y1), 0.82);
    n++;
  }
  return { pos: new Float32Array(P), col: new Uint8Array(C), n };
}
// The point d metres in front of a plaque.
function plaqueFront(q, d) {
  return portalFront(q, d);
}
// The point d metres in front of a portal, along the way it faces.
function portalFront(q, d) {
  return { x: q.x + Math.sin(q.yaw) * d, z: q.z + Math.cos(q.yaw) * d };
}

// The hall's mesh builders, all writing to one meshSink (P, C, tri). TOP is
// the hall's ceiling, where a wall run stops unless told otherwise.
function hubKit(TOP) {
  const { P, C, tri } = meshSink();
  const sh = (c, m) => [c[0] * m, c[1] * m, c[2] * m];
  const quad = (a, b, c, d, col, glow = 0) => {
    tri(a, b, c, col, glow);
    tri(a, c, d, col, glow);
  };
  // axis-aligned block; the underside is left out unless under is set, for a
  // block that can be seen from below
  function box(x0, y0, z0, x1, y1, z1, col, under = false) {
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col);
    if (under)
      quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], sh(col, 0.55));
    quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], sh(col, 0.82));
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sh(col, 0.82));
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sh(col, 0.7));
    quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], sh(col, 0.7));
  }
  // n-sided column or bowl between two radii, optionally capped on top
  function prism(x, z, r0, r1, y0, y1, n, col, cap = null, capGlow = 0) {
    for (let i = 0; i < n; i++) {
      const a0 = ((i + 0.5) / n) * TAU,
        a1 = ((i + 1.5) / n) * TAU,
        c0 = Math.cos(a0),
        s0 = Math.sin(a0),
        c1 = Math.cos(a1),
        s1 = Math.sin(a1);
      quad(
        [x + c0 * r0, y0, z + s0 * r0],
        [x + c1 * r0, y0, z + s1 * r0],
        [x + c1 * r1, y1, z + s1 * r1],
        [x + c0 * r1, y1, z + s0 * r1],
        sh(col, 0.78 + 0.22 * (i % 2)),
      );
      if (cap)
        tri(
          [x, y1, z],
          [x + c0 * r1, y1, z + s0 * r1],
          [x + c1 * r1, y1, z + s1 * r1],
          cap,
          capGlow,
        );
    }
  }
  // flat ring at height y, on the floor unless told otherwise
  function floorRing(x, z, r0, r1, n, col, glow = 0, y = 0.03) {
    for (let i = 0; i < n; i++) {
      const p = (TAU * i) / n,
        q = (TAU * (i + 1)) / n;
      quad(
        [x + Math.cos(p) * r0, y, z + Math.sin(p) * r0],
        [x + Math.cos(q) * r0, y, z + Math.sin(q) * r0],
        [x + Math.cos(q) * r1, y, z + Math.sin(q) * r1],
        [x + Math.cos(p) * r1, y, z + Math.sin(p) * r1],
        sh(col, 0.85 + 0.15 * (i % 2)),
        glow,
      );
    }
  }
  // floor slabs (y 0) or ceiling panels over [x0, z0, x1, z1], shaded as
  // the hall's, in two-metre squares (narrower at an uneven edge)
  function slabs(x0, z0, x1, z1, y) {
    for (let z = z0; z < z1; z += 2)
      for (let x = x0; x < x1; x += 2) {
        const xe = Math.min(x + 2, x1),
          ze = Math.min(z + 2, z1),
          c = y
            ? sh(STONE, 0.3 + 0.12 * hash2(x + 41, z + 17))
            : sh(STONE, 0.5 + 0.22 * hash2(x * 3 + 5, z * 3 + 11));
        quad([x, y, z], [xe, y, z], [xe, y, ze], [x, y, ze], c);
      }
  }
  // Walls: rows of [bottom, top, shade, colour, glow], the colour STONE and
  // the glow 0 unless given. The hall's (ROWS) are a dark plinth, a tall
  // course, a trim band and an upper course. A run is cut to the rows from
  // bot to top: the library's walls stop at their own ceilings, and the wall
  // over a door starts at its top.
  const ROWS = [
    [0, 0.6, 0.5],
    [0.6, 4.3, 0.8],
    [4.3, 4.7, 0.55],
    [4.7, TOP, 0.68],
  ];
  function wallRun(ax, az, bx, bz, top = TOP, bot = 0, rows = ROWS) {
    const len = Math.hypot(bx - ax, bz - az),
      n = Math.round(len / 2);
    for (let i = 0; i < n; i++) {
      const x0 = lerp(ax, bx, i / n),
        z0 = lerp(az, bz, i / n),
        x1 = lerp(ax, bx, (i + 1) / n),
        z1 = lerp(az, bz, (i + 1) / n);
      rows.forEach(([b0, b1, m, col = STONE, glow = 0], r) => {
        const y0 = Math.max(b0, bot),
          y1 = Math.min(b1, top);
        if (y1 <= y0) return;
        const h = hash2(Math.round(x0 * 7 + z0 * 13) + r * 31, r * 17 + i);
        quad(
          [x0, y0, z0],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z0],
          sh(col, m * (0.9 + 0.2 * h)),
          glow,
        );
      });
    }
  }
  return { P, C, tri, sh, quad, box, prism, floorRing, slabs, wallRun };
}
// Builds the hall. Returns the same shape genWorld does, so everything that
// reads G.world works here unchanged; cave-only fields are empty. coop true
// builds the co-op hall (rankOpen with coop); a test may pass a list of
// portals in its place.
function genHub(coop = false) {
  const given = Array.isArray(coop),
    layout = given ? coop : hubPortals(coop);
  const HX = 15,
    HZ = 17,
    TOP = 7;
  // the grid holds the hall and, south of it, the library
  const minX = -18,
    minZ = -42,
    W = 36,
    H = 62,
    W1 = W + 1;
  const { door: DW, hall: ZH, room: ZR, back: ZB, side: XR } = LIB;
  // a brazier's lr is the reach of its light: the hall's fill it, the
  // library's stay in their own space
  const pillars = [],
    braziers = [];
  for (const x of [-12, 12]) {
    for (const z of [-9, -1, 7]) pillars.push({ x, z, r: 1 });
    for (const z of [-5, 3]) braziers.push({ x, z, r: 0.8, lr: 17 });
  }
  braziers.push({ x: 1.4, z: -22, r: 0.8, lr: 8 });
  // the room's two stand 3 m in front of the back shelves: the field is
  // sampled once a metre, and a brazier 2 m from them would close the way
  // along them though the drawn gap is open
  for (const x of [3, -3]) braziers.push({ x, z: -35, r: 0.8, lr: 10 });
  const shelves = hubShelves(),
    lectern = { x: LIB.lectern.x, z: LIB.lectern.z, yaw: 0 };
  const portals = layout.map((q) => ({ ...q })),
    doorways = hubDoorways(!given && coop),
    // everything with a frame, the ranks' portals first
    framed = portals.concat(doorways);
  // a portal's own axes: (fx, fz) points out of it into the hall, (ax, az)
  // runs along the wall. local() gives a world point from u along the wall,
  // height y and w behind the portal's position.
  const frameOf = (q) => {
    const fx = Math.sin(q.yaw),
      fz = Math.cos(q.yaw),
      ax = fz,
      az = -fx;
    return {
      fx,
      fz,
      ax,
      az,
      local: (u, y, w) => [q.x + ax * u - fx * w, y, q.z + az * u - fz * w],
    };
  };
  const spawn = { x: 0, z: -10 },
    dummySpot = { x: -5, z: -1, yaw: PI };
  // A frame's make: the opening's half-width hw and height ht, its posts
  // post thick either side of it, and its lintel lintel deep over it, out to
  // wide either side of the middle.
  const ARCH = { hw: 1.2, ht: 3.4, post: 0.5, lintel: 0.6, wide: 1.95 };

  // ---- walkable field: distance to the nearest wall, pillar or brazier ----
  // a box's signed distance from how far a point is outside it on each axis
  const sdBox = (du, dw) =>
    Math.hypot(Math.max(du, 0), Math.max(dw, 0)) + Math.min(Math.max(du, dw), 0);
  // a box [x0, z0, x1, z1]'s signed distance at (x, z), negative inside
  const outOf = (b, x, z) =>
    sdBox(
      Math.abs(x - (b[0] + b[2]) / 2) - (b[2] - b[0]) / 2,
      Math.abs(z - (b[1] + b[3]) / 2) - (b[3] - b[1]) / 2,
    );
  // the posts of the door's surround on the hall's side, [x0, z0, x1, z1]
  const doorPosts = [
    [-DW - 0.35, -HZ, -DW, -HZ + 0.2],
    [DW, -HZ, DW + 0.35, -HZ + 0.2],
  ];
  // what stands on the floor: the door's posts, the six sets of shelves, and
  // the table with its bench. A set is solid from its face back a metre into
  // the wall, as a frame is, so the field is below 0 through its depth and
  // not only on its face.
  const furniture = doorPosts
    .concat(
      shelves.map((s) => [
        s.x0 - (s.fx > 0 ? 1 : 0),
        s.z0 - (s.fz > 0 ? 1 : 0),
        s.x1 + (s.fx < 0 ? 1 : 0),
        s.z1,
      ]),
    )
    .concat([LIB.table]);
  // F is the walkable field. Fs holds only the walls, the frames and the
  // pillars, for sight at a label's height (3.85 m and up): nothing else
  // stands that high away from a wall (braziers, the lectern, the table),
  // and the shelves and the door's posts stand against one.
  // a block in an entry q's axes, u0 to u1 along its wall and w0 to w1
  // behind its point, as its signed distance at (x, z)
  const blockAt = (q, u0, u1, w0, w1) => {
    const o = frameOf(q);
    return (x, z) => {
      const u = (x - q.x) * o.ax + (z - q.z) * o.az,
        w = -((x - q.x) * o.fx + (z - q.z) * o.fz);
      return sdBox(Math.abs(u - (u0 + u1) / 2) - (u1 - u0) / 2, Math.abs(w - (w0 + w1) / 2) - (w1 - w0) / 2);
    };
  };
  const wf0 = PORTAL_WALL - FRAME_DEPTH,
    solids = framed.map((q) => blockAt(q, -ARCH.wide, ARCH.wide, wf0, wf0 + 2));
  const F = new Float32Array(W1 * (H + 1)),
    Fs = new Float32Array(W1 * (H + 1));
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const x = i + minX,
        z = j + minZ;
      // inside the hall or the library's corridor or room. The corridor's
      // box runs a metre into each, so it joins them through both doors.
      let f = Math.max(
        Math.min(HX - Math.abs(x), HZ - Math.abs(z)),
        Math.min(DW - Math.abs(x), (ZH - ZR) / 2 + 1 - Math.abs(z - (ZH + ZR) / 2)),
        Math.min(XR - Math.abs(x), (ZR - ZB) / 2 - Math.abs(z - (ZR + ZB) / 2)),
      );
      // each frame is a solid block from its front face back into the
      // wall, so nothing can walk into the posts or the sealed brickwork
      for (const b of solids) f = Math.min(f, b(x, z));
      for (const o of pillars)
        f = Math.min(f, Math.hypot(x - o.x, z - o.z) - o.r);
      Fs[j * W1 + i] = Math.max(-3, f);
      for (const o of braziers)
        f = Math.min(f, Math.hypot(x - o.x, z - o.z) - o.r);
      for (const b of furniture) f = Math.min(f, outOf(b, x, z));
      f = Math.min(f, Math.hypot(x - lectern.x, z - lectern.z) - LIB.lectern.r);
      F[j * W1 + i] = Math.max(-3, f);
    }
  // line of sight at a label's height, over the low things (Fs above)
  const losHigh = fieldFns(Fs, minX, minZ, W, H).los;
  const {
    fieldAt,
    resolve,
    los,
    route,
    addRock,
    removeRock,
    clearRocks,
    waterAt,
    bodyAt,
  } = fieldFns(F, minX, minZ, W, H);
  // the hall's, and the library's corridor's from the hall's wall and its
  // room's from its own
  const ceilAt = (x, z) => (z > ZH ? TOP : z > ZR ? LIB.doorTop : LIB.ceil);

  // ---- mesh ----
  const { P, C, tri, sh, quad, box, prism, floorRing, slabs, wallRun } = hubKit(TOP);
  // floor slabs and ceiling panels, two metres square
  for (let z = -HZ - 1; z < HZ + 1; z += 2)
    for (let x = -HX - 1; x < HX + 1; x += 2) {
      const h = hash2(x * 3 + 5, z * 3 + 11),
        fc = sh(STONE, 0.5 + 0.22 * h);
      quad([x, 0, z], [x + 2, 0, z], [x + 2, 0, z + 2], [x, 0, z + 2], fc);
      const cc = sh(STONE, 0.3 + 0.12 * hash2(x + 41, z + 17));
      quad(
        [x, TOP, z],
        [x + 2, TOP, z],
        [x + 2, TOP, z + 2],
        [x, TOP, z + 2],
        cc,
      );
    }
  // The corridor's floor starts where the hall's slabs end (z = -18). Its
  // ceiling starts at the hall's wall, so the doorway has its ceiling right
  // over it and no slot up to the hall's.
  slabs(-DW, ZR, DW, -HZ - 1, 0);
  slabs(-DW, ZR, DW, ZH, LIB.doorTop);
  slabs(-XR, ZB, XR, ZR, 0);
  slabs(-XR, ZB, XR, ZR, LIB.ceil);
  wallRun(-HX, HZ, HX, HZ);
  // the south wall, either side of the library's door and over it
  wallRun(-HX, -HZ, -DW, -HZ);
  wallRun(DW, -HZ, HX, -HZ);
  wallRun(-DW, -HZ, DW, -HZ, TOP, LIB.doorTop);
  wallRun(-HX, -HZ, -HX, HZ);
  wallRun(HX, -HZ, HX, HZ);
  // the corridor, then the room: its front wall either side of the door and
  // over it, its sides and its back
  wallRun(-DW, ZH, -DW, ZR, LIB.doorTop);
  wallRun(DW, ZH, DW, ZR, LIB.doorTop);
  wallRun(-XR, ZR, -DW, ZR, LIB.ceil);
  wallRun(DW, ZR, XR, ZR, LIB.ceil);
  wallRun(-DW, ZR, DW, ZR, LIB.ceil, LIB.doorTop);
  wallRun(-XR, ZR, -XR, ZB, LIB.ceil);
  wallRun(XR, ZR, XR, ZB, LIB.ceil);
  wallRun(-XR, ZB, XR, ZB, LIB.ceil);
  // the door's surround on the hall's side: two posts and a lintel, standing
  // a little out from the wall, with the lintel's underside drawn
  {
    const t = LIB.doorTop + 0.35;
    for (const b of doorPosts) box(b[0], 0, b[1], b[2], t, b[3], STONE_TRIM);
    box(-DW, LIB.doorTop, -HZ, DW, t, -HZ + 0.2, sh(STONE_TRIM, 1.15), true);
  }

  for (const o of pillars) {
    box(o.x - 0.95, 0, o.z - 0.95, o.x + 0.95, 0.5, o.z + 0.95, STONE_TRIM);
    prism(o.x, o.z, 0.8, 0.8, 0.5, TOP - 0.5, 8, sh(STONE, 0.9));
    box(o.x - 0.95, TOP - 0.5, o.z - 0.95, o.x + 0.95, TOP, o.z + 0.95, STONE_TRIM);
  }
  for (const o of braziers) {
    prism(o.x, o.z, 0.42, 0.3, 0, 0.75, 6, STONE_TRIM);
    prism(o.x, o.z, 0.3, 0.68, 0.75, 1.1, 8, sh(STONE_TRIM, 0.8), CRY.amber, 1);
  }

  // Frames: two posts and a lintel against the wall behind a portal, made to
  // ARCH. An open one is left empty for the glowing surface; a sealed one is
  // bricked up. Everything is placed in the entry's own axes. qi tells one
  // frame's bricks from another's.
  function frame(q, qi) {
    const g = portalCol(q),
      L = frameOf(q).local,
      wf = PORTAL_WALL - FRAME_DEPTH,
      { hw, ht, post, lintel, wide } = ARCH;
    // a block in the entry's axes; the face against the wall is left out,
    // and the underside unless under is set
    const block = (u0, y0, w0, u1, y1, col, under = false) => {
      const w1 = PORTAL_WALL;
      quad(L(u0, y1, w0), L(u1, y1, w0), L(u1, y1, w1), L(u0, y1, w1), col);
      if (under) quad(L(u0, y0, w0), L(u1, y0, w0), L(u1, y0, w1), L(u0, y0, w1), sh(col, 0.55));
      quad(L(u0, y0, w0), L(u1, y0, w0), L(u1, y1, w0), L(u0, y1, w0), sh(col, 0.82));
      quad(L(u0, y0, w0), L(u0, y0, w1), L(u0, y1, w1), L(u0, y1, w0), sh(col, 0.7));
      quad(L(u1, y0, w0), L(u1, y0, w1), L(u1, y1, w1), L(u1, y1, w0), sh(col, 0.7));
    };
    const panel = (u0, y0, u1, y1, w, col, glow = 0) =>
      quad(L(u0, y0, w), L(u1, y0, w), L(u1, y1, w), L(u0, y1, w), col, glow);
    block(-hw - post, 0, wf, -hw, ht, STONE_TRIM);
    block(hw, 0, wf, hw + post, ht, STONE_TRIM);
    block(-wide, ht, wf - 0.1, wide, ht + lintel, sh(STONE_TRIM, 1.15));
    // keystone gem in the portal's colour: lit when open, dull when sealed
    const gw = wf - 0.12,
      gy = ht + lintel / 2;
    quad(
      L(0, gy + 0.25, gw),
      L(0.22, gy, gw),
      L(0, gy - 0.25, gw),
      L(-0.22, gy, gw),
      q.open ? g : sh(g, 0.12),
      q.open ? 1 : 0,
    );
    // dark recess behind the opening
    panel(-hw, 0, hw, ht, PORTAL_WALL - 0.02, STONE_DARK);
    if (!q.open) {
      // sealed: offset courses of dark blocks filling the opening, about
      // 0.68 high and 0.8 wide
      const ws = PORTAL_WALL - 0.3,
        rows = Math.round(ht / 0.68),
        rh = ht / rows,
        cols = Math.ceil((2 * hw) / 0.8) + 1;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const off = r % 2 ? 0.4 : 0,
            u0 = clamp(-hw + c * 0.8 - off, -hw, hw),
            u1 = clamp(-hw + 0.8 + c * 0.8 - off, -hw, hw),
            m = 0.7 + 0.6 * hash2(c * 7 + r * 13 + qi * 29, r * 5 + c);
          if (u1 - u0 < 0.05) continue;
          panel(
            u0 + 0.02,
            r * rh + 0.02,
            u1 - 0.02,
            r * rh + rh - 0.02,
            ws,
            sh(STONE_TRIM, 0.34 * m),
          );
        }
    }
    // half ring on the floor in front of the frame, opening away from it
    const n = 10,
      r0 = hw + post + 0.2,
      r1 = r0 + 0.35,
      rc = q.open ? sh(g, 0.8) : STONE_TRIM;
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * PI,
        t1 = ((i + 1) / n) * PI,
        pt = (t, r) => L(Math.cos(t) * r, 0.03, PORTAL_WALL - Math.sin(t) * r);
      quad(
        pt(t0, r0),
        pt(t1, r0),
        pt(t1, r1),
        pt(t0, r1),
        sh(rc, 0.85 + 0.15 * (i % 2)),
        q.open ? 0.5 : 0,
      );
    }
  }
  framed.forEach((q, qi) => frame(q, qi));
  // plaques: a stone slab with a trim and a dark face for the emblem. The
  // glow of an unlocked class is drawn each frame, not baked in here.
  const plaques = hubPlaques();
  for (const q of plaques) {
    const L = frameOf(q).local,
      slab = (u0, y0, u1, y1, w0, col) => {
        const w1 = 0.2;
        quad(L(u0, y1, w0), L(u1, y1, w0), L(u1, y1, w1), L(u0, y1, w1), col);
        quad(L(u0, y0, w0), L(u1, y0, w0), L(u1, y1, w0), L(u0, y1, w0), sh(col, 0.82));
        quad(L(u0, y0, w0), L(u0, y0, w1), L(u0, y1, w1), L(u0, y1, w0), sh(col, 0.7));
        quad(L(u1, y0, w0), L(u1, y0, w1), L(u1, y1, w1), L(u1, y1, w0), sh(col, 0.7));
      };
    slab(-0.62, PLAQUE_Y - 0.78, 0.62, PLAQUE_Y + 0.78, -0.06, STONE_TRIM);
    slab(-0.5, PLAQUE_Y - 0.66, 0.5, PLAQUE_Y + 0.66, -0.1, sh(STONE, 0.75));
    quad(
      L(-0.32, PLAQUE_Y - 0.4, -0.11),
      L(0.32, PLAQUE_Y - 0.4, -0.11),
      L(0.32, PLAQUE_Y + 0.4, -0.11),
      L(-0.32, PLAQUE_Y + 0.4, -0.11),
      STONE_DARK,
    );
  }
  // the training dummy's floor mark
  floorRing(dummySpot.x, dummySpot.z, 1.35, 1.6, 16, STONE_TRIM);

  // ---- the library's furniture ----
  const wood = hexc(0x6e4a2c),
    woodDark = hexc(0x3a2617);
  // Shelves of timber. A set's own axes: u along it from its x0 or z0 end,
  // w out from the wall to its face, y up. sbox draws a block between two u,
  // two w and two y.
  for (const s of shelves) {
    const { deep, high, post, back, board, boards } = LIB.shelf,
      side = !!s.fx,
      len = side ? s.z1 - s.z0 : s.x1 - s.x0,
      wall = side ? (s.fx > 0 ? s.x0 : s.x1) : s.fz > 0 ? s.z0 : s.z1,
      sbox = (u0, u1, w0, w1, y0, y1, col, under) => {
        const a = wall + (side ? s.fx : s.fz) * w0,
          b = wall + (side ? s.fx : s.fz) * w1,
          o = side ? s.z0 : s.x0;
        if (side)
          box(Math.min(a, b), y0, o + u0, Math.max(a, b), y1, o + u1, col, under);
        else box(o + u0, y0, Math.min(a, b), o + u1, y1, Math.max(a, b), col, under);
      };
    // the back, under the top board so the two never share a face
    sbox(0, len, 0, back, 0, boards[boards.length - 1] - board, woodDark);
    // an upright at each end and one in the middle: two bays
    const ups = [0, (len - post) / 2, len - post];
    for (const u of ups) sbox(u, u + post, 0, deep, 0, high, wood);
    // the boards, one run per bay, reaching a little into the uprights so no
    // end shows a seam
    for (let k = 0; k < 2; k++) {
      const u0 = ups[k] + post - 0.01,
        u1 = ups[k + 1] + 0.01;
      boards.forEach((y, i) =>
        sbox(u0, u1, back, deep - 0.02, y - board, y, sh(wood, 0.85 + 0.1 * (i % 2)), true),
      );
    }
    // the dark board the letter is drawn over, in a timber frame standing
    // on the top at the front
    const c = len / 2,
      ly = LIB.letterY;
    sbox(c - 0.62, c + 0.62, deep - 0.12, deep - 0.04, high, ly + 0.43, wood);
    sbox(c - 0.52, c + 0.52, deep - 0.04, deep - 0.02, ly - 0.33, ly + 0.33, STONE_DARK);
  }
  // the lectern: a stone foot, a timber post and a top sloped toward the
  // door, with the ledger's two pages open on it and glowing
  {
    const { x, z } = lectern,
      yB = 1.3, // the top's back edge (toward -Z)
      yF = 1.06, // its front edge
      zB = z - 0.3,
      zF = z + 0.3,
      hw = 0.42,
      at = (zz) => lerp(yB, yF, (zz - zB) / (zF - zB));
    box(x - 0.34, 0, z - 0.34, x + 0.34, 0.12, z + 0.34, STONE_TRIM);
    prism(x, z, 0.2, 0.15, 0.12, 1.0, 6, wood);
    // the top: a slab 6 cm thick along the slope, its sides and edges
    const t = 0.06,
      top = [[x - hw, yB, zB], [x + hw, yB, zB], [x + hw, yF, zF], [x - hw, yF, zF]],
      bot = top.map(([a, b, c]) => [a, b - t, c]);
    quad(top[0], top[1], top[2], top[3], wood);
    quad(bot[0], bot[1], bot[2], bot[3], sh(wood, 0.55));
    quad(bot[0], bot[1], top[1], top[0], sh(wood, 0.8));
    quad(bot[3], bot[2], top[2], top[3], sh(wood, 0.8));
    quad(bot[0], bot[3], top[3], top[0], sh(wood, 0.7));
    quad(bot[1], bot[2], top[2], top[1], sh(wood, 0.7));
    // a block from the post up to the top's underside joins the two
    box(x - 0.2, 1.0, zB + 0.05, x + 0.2, at(z) - t, z, sh(wood, 0.9));
    // the open ledger: two pages a hair above the top
    const page = hexc(0xe6d6ae),
      lift = 0.012,
      pz0 = zB + 0.06,
      pz1 = zF - 0.06;
    for (const [u0, u1] of [[-0.36, -0.02], [0.02, 0.36]])
      quad(
        [x + u0, at(pz0) + lift, pz0],
        [x + u1, at(pz0) + lift, pz0],
        [x + u1, at(pz1) + lift, pz1],
        [x + u0, at(pz1) + lift, pz1],
        page,
        1,
      );
  }
  // the rug under the lectern: a border and its field, side by side on the
  // floor so no two share a place
  {
    const y = 0.02,
      [x0, z0, x1, z1] = [-2, -35, 2, -31],
      e = 0.28,
      rim = hexc(0x7a5a24),
      field = hexc(0x5c1c1c),
      flat = (a, b, c, d, col) => quad([a, y, b], [c, y, b], [c, y, d], [a, y, d], col);
    flat(x0, z0, x1, z0 + e, rim);
    flat(x0, z1 - e, x1, z1, rim);
    flat(x0, z0 + e, x0 + e, z1 - e, rim);
    flat(x1 - e, z0 + e, x1, z1 - e, rim);
    flat(x0 + e, z0 + e, x1 - e, z1 - e, field);
  }
  // a table and its bench by the right-hand wall, within LIB.table
  {
    const [bx0, bz0, bx1, bz1] = LIB.table,
      tx0 = bx1 - 1,
      ty = 0.78;
    box(tx0, ty - 0.06, bz0, bx1, ty, bz1, wood, true);
    for (const [lx, lz] of [[tx0 + 0.06, bz0 + 0.06], [bx1 - 0.06, bz0 + 0.06], [tx0 + 0.06, bz1 - 0.06], [bx1 - 0.06, bz1 - 0.06]])
      box(lx - 0.04, 0, lz - 0.04, lx + 0.04, ty - 0.06, lz + 0.04, woodDark);
    const sx0 = bx0 + 0.05,
      sx1 = bx0 + 0.4,
      sy = 0.46;
    box(sx0, sy - 0.05, bz0 + 0.2, sx1, sy, bz1 - 0.2, wood, true);
    for (const lz of [bz0 + 0.3, bz1 - 0.3])
      box(sx0 + 0.03, 0, lz - 0.04, sx1 - 0.03, sy - 0.05, lz + 0.04, woodDark);
  }

  // ---- lights ----
  const lights = [],
    halos = [];
  braziers.forEach((o, i) => {
    lights.push({ x: o.x, y: 1.8, z: o.z, c: CRY.amber, i: 2.2, r: o.lr, ph: i * 1.7 });
    halos.push({ x: o.x, y: 1.3, z: o.z, c: CRY.amber, s: 1.5 });
  });
  // an open portal's light, 0.4 m in front of it. A doorway's reaches 6 m: at a
  // portal's 15 the two would put out E's as seen from the start (buildLights
  // draws the hall's by how far they reach)
  for (const q of framed)
    if (q.open)
      lights.push({
        x: portalFront(q, 0.4).x,
        y: 2,
        z: portalFront(q, 0.4).z,
        c: portalCol(q),
        i: 2.1,
        r: q.to ? 6 : 15,
        ph: 0,
      });
  // one cool wash so the row of sealed frames can be read from the start
  lights.push({ x: -2, y: 4.6, z: 12.5, c: [0.62, 0.72, 0.95], i: 1.7, r: 22, ph: 2 });
  // a warm light over the lectern, so the open ledger draws the eye; it has
  // no halo, which in the hall is a brazier's flame
  lights.push({ x: lectern.x, y: 2.2, z: lectern.z, c: CRY.amber, i: 1.8, r: 9, ph: 0 });

  // ---- labels: the door's name over it on the hall's side, and each set's
  // letter over it, out from its face. The HUD draws them after the
  // portals' names.
  const labels = [{ x: 0, y: 4.5, z: -HZ + 0.2, text: "Library", range: 16, rank: null }];
  for (const s of shelves) {
    const out = LIB.shelf.deep / 2 + LIB.letterOut;
    labels.push({
      x: (s.x0 + s.x1) / 2 + s.fx * out,
      y: LIB.letterY,
      z: (s.z0 + s.z1) / 2 + s.fz * out,
      text: s.rank,
      range: 14,
      rank: s.rank,
    });
  }

  return {
    seed: 0,
    hub: true,
    nodes: [],
    edges: [],
    start: null,
    boss: null,
    path: [],
    minX,
    minZ,
    W,
    H,
    fieldAt,
    ceilAt,
    resolve,
    los,
    route,
    addRock,
    removeRock,
    clearRocks,
    waterAt,
    bodyAt,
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
    mat: null,
    lights,
    halos,
    shrines: [],
    spawns: [
      {
        type: "dummy",
        x: dummySpot.x,
        z: dummySpot.z,
        yaw: dummySpot.yaw,
        node: -1,
      },
    ],
    spawn,
    spawnYaw: 0,
    heart: null,
    stalks: [],
    props: [],
    sounds: null,
    blocks: [],
    ropes: [],
    hazards: [],
    floorAt: () => 0,
    portals,
    doorways,
    plaques,
    dummySpot,
    lectern,
    labels,
    losHigh,
  };
}
