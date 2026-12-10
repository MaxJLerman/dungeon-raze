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
// Every gate, in rank order and in arch order within a rank, four a rank.
// id is the key in saves and records; name is what the arch, the gate's
// question and the dev menu show. live: built and enterable. two: built for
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
// What the hall's labels show: with sealedNames a sealed arch's label is its
// gate's name and " · Sealed", without it "Sealed" alone. The owner compares
// the two (t9's room_E_named and room_E_nameless).
const HUB_OPT = { sealedNames: true };
// the rank's four, in arch order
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
// a gate's arch is open when its rank is, it is built, and in co-op it is
// built for two
function archOpen(def, coop = false) {
  return rankOpen(def.rank, coop) && def.live && (!coop || def.two);
}
// The rank rooms, in GRADE_IDS order: for each rank its corridor's
// centreline, path, from its mouth on the hall's north wall (z = 17) to its
// room's door, and its room [x0, z0, x1, z1]. A corridor is HUB_CW wide and
// runs straight with right-angled bends; every wall stands on a whole metre
// (the field is sampled once a metre). The mouths are 5 m apart, E at +X,
// so each corridor's walls sit 2 m from the next one's. E's and S's rooms
// stand off the hall's sides, D's and A's beyond them to the north, C's and
// B's north of the hall; no floor comes within 2 m of another rank's, the
// hall's or the library's. The corridors run 10 m (E, S), 24 m (D, A) and
// 17 m (C, B) from the mouth to the door (zones.md).
const HUB_CW = 3,
  HUB_CTOP = 4, // the corridors' ceiling, the tops of the mouths and the doors
  HUB_RTOP = 5; // the rooms' ceiling
function hubRooms() {
  const east = [
    { path: [[12.5, 17], [12.5, 20.5], [19, 20.5]], room: [19, 9, 31, 22] },
    { path: [[7.5, 17], [7.5, 30.5], [18, 30.5]], room: [18, 29, 30, 42] },
    { path: [[2.5, 17], [2.5, 34]], room: [1, 34, 13, 46] },
  ];
  // the west three are the east three mirrored across x = 0, C's twin first
  const mirror = (o) => ({
    path: o.path.map(([x, z]) => [-x, z]),
    room: [-o.room[2], o.room[1], -o.room[0], o.room[3]],
  });
  return east
    .concat(east.slice().reverse().map(mirror))
    .map((o, i) => ({ rank: GRADE_IDS[i], ...o }));
}
// The six mouths, in rank order: a frame on the hall's north wall where each
// corridor starts, built as a portal frame is from its entry { x, z, yaw,
// rank, open } (x, z the point on the floor in front of it, yaw into the
// hall). An open rank's mouth lets the player through; a sealed one is
// bricked up and solid.
function hubMouths(coop = false) {
  return hubRooms().map((r) => ({
    x: r.path[0][0],
    z: r.path[0][1] - PORTAL_WALL,
    yaw: PI,
    rank: r.rank,
    open: rankOpen(r.rank, coop),
  }));
}
// Every floor of the hall's plan, as { rank, boxes } with boxes [x0, z0,
// x1, z1]: each rank's corridor, from its mouth to its door (its legs
// meeting at the bends), and its room, then the hall's ("hall") and the
// library's corridor and room ("library").
function hubFloors() {
  const h = HUB_CW / 2,
    legs = (P) =>
      P.slice(1).map((q, i) => {
        const a = P[i],
          dx = Math.sign(q[0] - a[0]),
          dz = Math.sign(q[1] - a[1]),
          ea = i > 0 ? h : 0,
          eq = i < P.length - 2 ? h : 0,
          ax = a[0] - dx * ea,
          az = a[1] - dz * ea,
          bx = q[0] + dx * eq,
          bz = q[1] + dz * eq;
        return [
          Math.min(ax, bx) - (dx ? 0 : h),
          Math.min(az, bz) - (dz ? 0 : h),
          Math.max(ax, bx) + (dx ? 0 : h),
          Math.max(az, bz) + (dz ? 0 : h),
        ];
      });
  return hubRooms()
    .map((r) => ({ rank: r.rank, boxes: legs(r.path).concat([r.room]) }))
    .concat([
      { rank: "hall", boxes: [[-15, -17, 15, 17]] },
      {
        rank: "library",
        boxes: [
          [-LIB.door, LIB.room, LIB.door, LIB.hall],
          [-LIB.side, LIB.back, LIB.side, LIB.room],
        ],
      },
    ]);
}
// An open arch's light stands ARCH_LIGHT.out in front of it at y ARCH_LIGHT.y.
// The renderer has no shadows, so a light lights every floor within its
// reach, walls or not: an arch's reach is the most, ARCH_LIGHT.r, or less
// where its room stands near another floor (hubReach). So a room's lights
// reach only that room and its corridor, whichever gates are live.
const ARCH_LIGHT = { out: 0.4, y: 2, r: 10, gap: 0.5 };
// The reach a light of a rank's at (x, z) may have: at most cap, and
// ARCH_LIGHT.gap short of the nearest floor not that rank's (hubFloors), to
// a tenth of a metre down. Every light of a rank's room or corridor, its
// arches' and its dressing's, keeps to it.
function hubReach(rank, x, z, cap) {
  let d = Infinity;
  for (const a of hubFloors())
    if (a.rank !== rank)
      for (const b of a.boxes) d = Math.min(d, Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])));
  return Math.min(cap, Math.floor((d - ARCH_LIGHT.gap) * 10) / 10);
}
function archLightR(q) {
  const f = portalFront(q, ARCH_LIGHT.out);
  return hubReach(q.rank, f.x, f.z, ARCH_LIGHT.r);
}
// Which part of the hall a point is in: "room E" to "room S", "corridor E"
// to "corridor S", "hall", "library", or null in none. A room's box is read
// first, so its door's line is the room's, as in ceilAt. The hall's lights
// carry the area they stand in, and the renderer picks the player's own
// area's first (rendering.md).
function hubAreas() {
  const out = [];
  for (const a of hubFloors()) {
    if (a.rank === "hall" || a.rank === "library") for (const b of a.boxes) out.push({ area: a.rank, b });
    else {
      out.unshift({ area: "room " + a.rank, b: a.boxes[a.boxes.length - 1] });
      for (const b of a.boxes.slice(0, -1)) out.push({ area: "corridor " + a.rank, b });
    }
  }
  return (x, z) => {
    for (const o of out) if (x >= o.b[0] && x <= o.b[2] && z >= o.b[1] && z <= o.b[3]) return o.area;
    return null;
  };
}
// A rank room's own axes: (fx, fz) the way in from its corridor's last leg
// and (rx, rz) its right, (-cos yaw, sin yaw) for (sin yaw, cos yaw); its
// middle (cx, cz); hf half the room along the way in and hr across it; at(f,
// s) the point f along the way in and s to the right of the middle.
function roomFrame(r) {
  const [x0, z0, x1, z1] = r.room,
    a = r.path[r.path.length - 2],
    d = r.path[r.path.length - 1],
    fx = Math.sign(d[0] - a[0]),
    fz = Math.sign(d[1] - a[1]),
    rx = -fz,
    rz = fx,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  return {
    fx,
    fz,
    rx,
    rz,
    cx,
    cz,
    hf: fx ? (x1 - x0) / 2 : (z1 - z0) / 2,
    hr: fx ? (z1 - z0) / 2 : (x1 - x0) / 2,
    at: (f, s) => ({ x: cx + fx * f + rx * s, z: cz + fz * f + rz * s }),
  };
}
// The 24 arches, in GATES order: each gate's against a wall of its rank's
// room, an entry { x, z, yaw, rank, gate, open } as a portal's, the point
// PORTAL_WALL out from the wall and yaw into the room. A room's four places,
// in arch order: the far wall's two, 3 m either side of its middle, left
// then right as the player coming in at the door sees them, then the left
// wall's and the right wall's, each at its middle. Each keeps 4 m of clear
// floor in front. lr is the reach its light has when it is open
// (archLightR).
function hubArches(coop = false) {
  const slots = {};
  for (const r of hubRooms()) {
    const { fx, fz, rx, rz, hf, hr, at } = roomFrame(r),
      // + 0 turns a -0 into 0, so a yaw is PI and never -PI
      slot = (f, s, x, z) => ({ ...at(f, s), yaw: Math.atan2(x + 0, z + 0) });
    const far = hf - PORTAL_WALL,
      side = hr - PORTAL_WALL;
    slots[r.rank] = [
      slot(far, -3, -fx, -fz),
      slot(far, 3, -fx, -fz),
      slot(0, -side, rx, rz),
      slot(0, side, -rx, -rz),
    ];
  }
  return GATES.map((g) => {
    const q = { ...slots[g.rank][rankGates(g.rank).indexOf(g)], rank: g.rank, gate: g.id, open: archOpen(g, coop) };
    q.lr = archLightR(q);
    return q;
  });
}
// How each rank's room and corridor is dressed, the same in both halls
// whatever the save. The numbers: brazier, a standing brazier in each room,
// on its middle line `in` from the far wall (between its two arches), solid
// to r as the hall's are, its light reaching at most lr; lamp, a crystal in
// the rank's colour under the ceiling's middle, its light at y reaching at
// most lr; sconce, a bowl of fire `out` from a wall, one in the middle of
// each room's wall with the door and one for every `every` metres of each
// corridor leg of `min` or more, at even steps along it, its top at y and
// its light `lit` out from the wall (further, so the wall behind it is not
// burnt white) at ly, low so a short reach still finds the floor, reaching
// at most lr. A room's floor has no other place clear of its
// arches' floor and return views, its door and the camera's way behind a
// player facing the far wall (zones.md). Every reach is cut to hubReach,
// so no light of a rank's reaches another's floor.
const DRESS = {
  brazier: { in: 1.3, r: 0.8, lr: 8 },
  lamp: { y: HUB_RTOP - 0.8, i: 1.8, lr: 9 },
  sconce: { every: 6, min: 5, out: 0.35, y: 2.6, lit: 0.8, ly: 2.2, i: 1.9, lr: 5 },
};
// Where the dressing stands, per rank in GRADE_IDS order: { rank, braziers:
// [{ x, z, r, lr }], lamp: { x, y, z, lr }, sconces: [{ x, z, yaw, lr }] },
// the room's sconce first. A sconce's x, z is the middle of the wall's face
// behind it and yaw looks out of the wall; a corridor's hangs on whichever
// wall its light reaches further from, the right one as the player walks
// in on a tie.
function hubDressing() {
  const B = DRESS.brazier,
    S = DRESS.sconce,
    h = HUB_CW / 2;
  return hubRooms().map((r) => {
    const o = roomFrame(r),
      b = o.at(o.hf - B.in, 0),
      braziers = [{ ...b, r: B.r, lr: hubReach(r.rank, b.x, b.z, B.lr) }],
      lamp = { x: o.cx, y: DRESS.lamp.y, z: o.cz, lr: hubReach(r.rank, o.cx, o.cz, DRESS.lamp.lr) },
      w = o.at(-o.hf, 0),
      wl = o.at(-(o.hf - S.lit), 0),
      sconces = [{ ...w, yaw: Math.atan2(o.fx + 0, o.fz + 0), lr: hubReach(r.rank, wl.x, wl.z, S.lr) }];
    for (let i = 1; i < r.path.length; i++) {
      const a = r.path[i - 1],
        q = r.path[i],
        L = Math.hypot(q[0] - a[0], q[1] - a[1]);
      if (L < S.min) continue;
      const dx = (q[0] - a[0]) / L,
        dz = (q[1] - a[1]) / L,
        n = Math.max(1, Math.round(L / S.every));
      for (let k = 0; k < n; k++) {
        const t = ((k + 0.5) / n) * L,
          x = a[0] + dx * t,
          z = a[1] + dz * t;
        // the right wall (-dz, dx), then the left
        const sides = [1, -1].map((m) => {
          const nx = -dz * m,
            nz = dx * m;
          return {
            x: x + nx * h,
            z: z + nz * h,
            yaw: Math.atan2(-nx + 0, -nz + 0),
            lr: hubReach(r.rank, x + nx * (h - S.lit), z + nz * (h - S.lit), S.lr),
          };
        });
        sconces.push(sides[1].lr > sides[0].lr ? sides[1] : sides[0]);
      }
    }
    return { rank: r.rank, braziers, lamp, sconces };
  });
}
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

// A corridor's legs as boxes [x0, z0, x1, z1], from its centreline path.
// For the field (field true) each runs on half the width past a bend and a
// metre into the hall and the room, so the boxes overlap and join (a box's
// inside distance is 0 on its edge); for what is drawn each runs on past a
// bend only on the way in, so the legs meet and nothing is drawn twice.
function hubLegs(path, field) {
  const cw = HUB_CW / 2;
  return path.slice(1).map((q, i) => {
    const a = path[i],
      dx = Math.sign(q[0] - a[0]),
      dz = Math.sign(q[1] - a[1]),
      last = i === path.length - 2,
      ea = i === 0 ? +field : field ? cw : -cw,
      eq = last ? +field : cw,
      ax = a[0] - dx * ea,
      az = a[1] - dz * ea,
      bx = q[0] + dx * eq,
      bz = q[1] + dz * eq;
    return [
      Math.min(ax, bx) - (dx ? 0 : cw),
      Math.min(az, bz) - (dz ? 0 : cw),
      Math.max(ax, bx) + (dx ? 0 : cw),
      Math.max(az, bz) + (dz ? 0 : cw),
    ];
  });
}
// The rank rooms' floor plan: hubRooms' entries with field, the boxes the
// walkable field is the union of (the legs for the field and the room), and
// draw, the legs as drawn.
function hubPlan() {
  return hubRooms().map((r) => ({ ...r, field: hubLegs(r.path, true).concat([r.room]), draw: hubLegs(r.path, false) }));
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
// The rank rooms' trim: a band at y0 to y1 on every wall of a rank's
// corridor and room, the rank's colour at col and lit by glow so the way
// reads with no light near; the emblem's rings on the floor in the room's
// middle ([r0, r1] each), the rank's colour at ring and lit by ringGlow.
const RANK_TRIM = { y0: 3.6, y1: 3.9, col: 0.45, glow: 0.22, rings: [[0.7, 0.82], [2.2, 2.4]], ring: 0.55, ringGlow: 0.18 };
// Draws the rank rooms with the kit K (hubKit's builders) from the plan
// (hubPlan) and the dressing (hubDressing; its braziers are drawn with the
// hall's), on the grid g { minX, minZ, W, H } beside the hall (g.HX, g.HZ its
// half sizes). Returns the lights and halos of the lamps and sconces.
function hubRankRooms(K, plan, dress, g) {
  const { tri, sh, quad, box, prism, floorRing, slabs, wallRun } = K,
    { minX, minZ, W, H, HX, HZ } = g,
    T = RANK_TRIM,
    rowsOf = plan.map((r) => [
      [0, 0.6, 0.5],
      [0.6, T.y0, 0.8],
      [T.y0, T.y1, 1, sh(GRADES[r.rank].col, T.col), T.glow],
      [T.y1, HUB_RTOP, 0.68],
    ]),
    lights = [],
    halos = [];
  // A corridor's floor starts where the hall's slabs end (z = HZ + 1) and
  // its ceiling at the hall's wall, as the library's corridor's do.
  for (const r of plan) {
    for (const b of r.draw) {
      slabs(b[0], Math.max(b[1], HZ + 1), b[2], b[3], 0);
      slabs(b[0], b[1], b[2], b[3], HUB_CTOP);
    }
    slabs(r.room[0], r.room[1], r.room[2], r.room[3], 0);
    slabs(r.room[0], r.room[1], r.room[2], r.room[3], HUB_RTOP);
  }
  // Their walls: wherever a corridor's or a room's floor meets nothing, a
  // wall up to its own ceiling, and where a corridor meets its room, the
  // wall over the door from the corridor's ceiling up to the room's, each in
  // its rank's rows. Worked out on the grid's one-metre cells, each the
  // hall's (1), a rank's corridor's (2 + 2k) or room's (3 + 2k), or
  // nothing's (0), and laid as runs along each line, in the same order
  // every time.
  {
    const cell = new Int8Array(W * H),
      cid = (x, z) => (x < minX || z < minZ || x >= minX + W || z >= minZ + H ? 0 : cell[(z - minZ) * W + x - minX]),
      fill = (b, v) => {
        for (let z = b[1]; z < b[3]; z++) for (let x = b[0]; x < b[2]; x++) cell[(z - minZ) * W + x - minX] = v;
      },
      topOf = (v) => (v & 1 ? HUB_RTOP : HUB_CTOP);
    fill([-HX, -HZ, HX, HZ], 1);
    plan.forEach((r, k) => {
      for (const b of r.draw) fill(b, 2 + 2 * k);
      fill(r.room, 3 + 2 * k);
    });
    // the one-metre pieces of wall on each line: the key is the line's
    // axis ("x" for a line of constant x), its place, top, bottom and rank
    // (its index in plan); the list is where each piece starts along it
    const runs = new Map(),
      piece = (key, t) => {
        if (!runs.has(key)) runs.set(key, []);
        runs.get(key).push(t);
      };
    for (let z = minZ; z < minZ + H; z++)
      for (let x = minX; x < minX + W; x++) {
        const v = cid(x, z);
        if (v < 2) continue;
        const t = topOf(v),
          k = (v - 2) >> 1;
        for (const [nx, nz, key, along] of [
          [x - 1, z, "x," + x, z],
          [x + 1, z, "x," + (x + 1), z],
          [x, z - 1, "z," + z, x],
          [x, z + 1, "z," + (z + 1), x],
        ]) {
          const n = cid(nx, nz);
          if (n === 0) piece(key + "," + t + ",0," + k, along);
          else if (n >= 2 && topOf(n) > t) piece(key + "," + topOf(n) + "," + t + "," + k, along);
        }
      }
    for (const [key, ts] of runs) {
      const [axis, at, top, bot, k] = key.split(","),
        a = +at,
        rows = rowsOf[+k];
      ts.sort((p, q) => p - q);
      for (let i = 0, j = 0; i < ts.length; i = ++j) {
        while (j + 1 < ts.length && ts[j + 1] === ts[j] + 1) j++;
        if (axis === "x") wallRun(a, ts[i], a, ts[j] + 1, +top, +bot, rows);
        else wallRun(ts[i], a, ts[j] + 1, a, +top, +bot, rows);
      }
    }
  }
  // The dressing, rank by rank: the emblem's rings on the floor, the
  // crystal under the ceiling with its light, and the corridors' sconces.
  dress.forEach((d, k) => {
    const col = GRADES[d.rank].col,
      L = d.lamp;
    for (const [r0, r1] of T.rings) floorRing(L.x, L.z, r0, r1, 24, sh(col, T.ring), T.ringGlow);
    // the crystal: a stone rose on the ceiling, a ring of light round it,
    // and a six-sided point hanging from it, widest near its top
    floorRing(L.x, L.z, 0, 0.55, 6, STONE_TRIM, 0, HUB_RTOP - 0.01);
    floorRing(L.x, L.z, 0.9, 1.05, 24, sh(col, 0.9), 0.7, HUB_RTOP - 0.01);
    const yT = HUB_RTOP - 0.02,
      yW = HUB_RTOP - 0.16,
      yB = HUB_RTOP - 0.52;
    for (let i = 0; i < 6; i++) {
      const p = (TAU * i) / 6,
        q = (TAU * (i + 1)) / 6,
        a = [L.x + Math.cos(p) * 0.26, yW, L.z + Math.sin(p) * 0.26],
        b = [L.x + Math.cos(q) * 0.26, yW, L.z + Math.sin(q) * 0.26],
        m = 0.8 + 0.2 * (i % 2);
      tri([L.x, yT, L.z], a, b, sh(col, m), 1);
      tri(a, b, [L.x, yB, L.z], sh(col, m), 1);
    }
    lights.push({ x: L.x, y: L.y, z: L.z, c: col, i: DRESS.lamp.i, r: L.lr, ph: k * 1.3 });
    // a sconce: a plate on the wall in the rank's trim, an arm out and a
    // bowl of fire on it, in the sconce's axes (u along the wall, w out of it)
    const S = DRESS.sconce;
    d.sconces.forEach((o, j) => {
      const fx = Math.sin(o.yaw),
        fz = Math.cos(o.yaw),
        at = (u, w) => [o.x + fz * u + fx * w, o.z - fx * u + fz * w],
        sbox = (u0, u1, w0, w1, y0, y1, c) => {
          const [ax, az] = at(u0, w0),
            [bx, bz] = at(u1, w1);
          box(Math.min(ax, bx), y0, Math.min(az, bz), Math.max(ax, bx), y1, Math.max(az, bz), c, true);
        },
        [bx, bz] = at(0, S.out),
        [lx, lz] = at(0, S.lit);
      sbox(-0.14, 0.14, 0, 0.05, S.y - 0.6, S.y - 0.05, sh(col, T.col));
      sbox(-0.035, 0.035, 0.05, S.out, S.y - 0.44, S.y - 0.37, STONE_DARK);
      prism(bx, bz, 0.08, 0.17, S.y - 0.4, S.y - 0.22, 6, STONE_TRIM, CRY.amber, 1);
      lights.push({ x: lx, y: S.ly, z: lz, c: CRY.amber, i: S.i, r: o.lr, ph: k * 1.7 + j * 2.1 });
      // a flame's base is a tenth under its halo (07_render.js)
      halos.push({ x: bx, y: S.y - 0.12, z: bz, c: CRY.amber, s: 0.8 });
    });
  });
  return { lights, halos };
}

// Builds the hall. Returns the same shape genWorld does, so everything that
// reads G.world works here unchanged; cave-only fields are empty. coop true
// builds the co-op hall (rankOpen and archOpen with coop); a test may pass a
// list of arches in its place, the mouths then the solo hall's.
function genHub(coop = false) {
  const layout = Array.isArray(coop) ? coop : hubArches(coop),
    mouths = hubMouths(Array.isArray(coop) ? false : coop),
    rooms = hubRooms();
  const HX = 15,
    HZ = 17,
    TOP = 7;
  // the grid holds the hall, the library south of it and the corridors and
  // rooms north and to either side, 3 m spare all round
  const minX = -34,
    minZ = -42,
    W = 68,
    H = 92,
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
  // then each rank room's one (hubDressing), drawn and lit as these are
  const dress = hubDressing();
  for (const d of dress) braziers.push(...d.braziers);
  const shelves = hubShelves(),
    lectern = { x: LIB.lectern.x, z: LIB.lectern.z, yaw: 0 };
  const portals = layout.map((q) => ({ ...q }));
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
  // wide either side of the middle. An arch's opening is a portal's; a
  // mouth's is its corridor, as wide and as high.
  const ARCH = { hw: 1.2, ht: 3.4, post: 0.5, lintel: 0.6, wide: 1.95 },
    MOUTH = { hw: HUB_CW / 2, ht: HUB_CTOP, post: 0.5, lintel: 0.6, wide: HUB_CW / 2 + 0.75 };

  // the rank rooms' floor plan (hubPlan)
  const cw = HUB_CW / 2,
    plan = hubPlan();
  // how far inside a box [x0, z0, x1, z1] a point is, by the nearer axis, as
  // the hall's own box is read: negative outside
  const inBox = (b, x, z) =>
    Math.min((b[2] - b[0]) / 2 - Math.abs(x - (b[0] + b[2]) / 2), (b[3] - b[1]) / 2 - Math.abs(z - (b[1] + b[3]) / 2));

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
    solids = portals.map((q) => blockAt(q, -ARCH.wide, ARCH.wide, wf0, wf0 + 2));
  for (const q of mouths) {
    const { hw, post, wide } = MOUTH;
    if (!q.open) solids.push(blockAt(q, -wide, wide, wf0, wf0 + 2));
    else solids.push(blockAt(q, -hw - post, -hw, wf0, PORTAL_WALL), blockAt(q, hw, hw + post, wf0, PORTAL_WALL));
  }
  const F = new Float32Array(W1 * (H + 1)),
    Fs = new Float32Array(W1 * (H + 1));
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const x = i + minX,
        z = j + minZ;
      // inside the hall, the library's corridor or room, or a rank's
      // corridor or room. The library's corridor's box runs a metre into
      // each, so it joins them through both doors; so do the ranks'.
      let f = Math.max(
        Math.min(HX - Math.abs(x), HZ - Math.abs(z)),
        Math.min(DW - Math.abs(x), (ZH - ZR) / 2 + 1 - Math.abs(z - (ZH + ZR) / 2)),
        Math.min(XR - Math.abs(x), (ZR - ZB) / 2 - Math.abs(z - (ZR + ZB) / 2)),
      );
      for (const r of plan) for (const b of r.field) f = Math.max(f, inBox(b, x, z));
      // each arch's frame is a solid block from its front face back into
      // the wall, so nothing can walk into the posts or the sealed
      // brickwork; so is a sealed mouth's, and an open one's posts alone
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
  // a rank's room's, a corridor's north of the hall's wall (the mouths'
  // and the rooms' doors' tops), the hall's, and the library's corridor's
  // from the hall's wall and its room's from its own
  const ceilAt = (x, z) => {
    for (const { room: b } of rooms) if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return HUB_RTOP;
    return z > HZ ? HUB_CTOP : z > ZH ? TOP : z > ZR ? LIB.doorTop : LIB.ceil;
  };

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
  // the north wall, either side of each mouth and over it
  {
    let x0 = -HX;
    for (const mx of mouths.map((q) => q.x).sort((a, b) => a - b)) {
      wallRun(x0, HZ, mx - cw, HZ);
      wallRun(mx - cw, HZ, mx + cw, HZ, TOP, HUB_CTOP);
      x0 = mx + cw;
    }
    wallRun(x0, HZ, HX, HZ);
  }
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
  // ---- the rank rooms: floors, walls and dressing (hubRankRooms) ----
  const rankLit = hubRankRooms({ tri, sh, quad, box, prism, floorRing, slabs, wallRun }, plan, dress, { minX, minZ, W, H, HX, HZ });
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

  // Frames: two posts and a lintel against the wall behind an arch or a
  // mouth, made to K (ARCH or MOUTH). An open arch is left empty for the
  // glowing surface and an open mouth for its corridor; a sealed one is
  // bricked up. Everything is placed in the entry's own axes. qi tells one
  // frame's bricks from another's.
  function frame(q, qi, K) {
    const g = GRADES[q.rank].col,
      L = frameOf(q).local,
      wf = PORTAL_WALL - FRAME_DEPTH,
      { hw, ht, post, lintel, wide } = K,
      mouth = K === MOUTH;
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
    // a mouth's lintel is seen from under it, in the way through
    block(-wide, ht, wf - 0.1, wide, ht + lintel, sh(STONE_TRIM, 1.15), mouth);
    // keystone gem in the rank's colour: lit when open, dull when sealed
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
    // dark recess behind the opening: always behind an arch, and behind a
    // mouth only while it is sealed, where it hides the corridor
    if (!mouth || !q.open) panel(-hw, 0, hw, ht, PORTAL_WALL - 0.02, STONE_DARK);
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
  portals.forEach((q, qi) => frame(q, qi, ARCH));
  mouths.forEach((q, qi) => frame(q, portals.length + qi, MOUTH));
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
  // an open arch's light reaches no floor but its own room's and its
  // corridor's (archLightR, t35), so in a room its own lights rank first
  // (rendering.md)
  for (const q of portals)
    if (q.open)
      lights.push({
        x: portalFront(q, ARCH_LIGHT.out).x,
        y: ARCH_LIGHT.y,
        z: portalFront(q, ARCH_LIGHT.out).z,
        c: GRADES[q.rank].col,
        i: 2.1,
        r: archLightR(q),
        ph: 0,
      });
  // one cool wash so the row of sealed mouths can be read from the start
  lights.push({ x: -2, y: 4.6, z: 12.5, c: [0.62, 0.72, 0.95], i: 1.7, r: 22, ph: 2 });
  // a warm light over the lectern, so the open ledger draws the eye; it has
  // no halo, which in the hall is a brazier's flame
  lights.push({ x: lectern.x, y: 2.2, z: lectern.z, c: CRY.amber, i: 1.8, r: 9, ph: 0 });
  // the rank rooms' crystals and the corridors' sconces, a flame for each
  // sconce; then every light is told the area it stands in, so the renderer
  // can pick the player's own first (rendering.md)
  lights.push(...rankLit.lights);
  halos.push(...rankLit.halos);
  const areaAt = hubAreas();
  for (const l of lights) l.area = areaAt(l.x, l.z);

  // ---- labels: the door's name over it on the hall's side, each set's
  // letter over it, out from its face, each mouth's letter over its
  // lintel, over the point in front of it (a sealed mouth's floor behind
  // that is solid, and a label is seen over the floor beneath it), then each
  // room's door's. The HUD draws them after the arches' names.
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
  for (const q of mouths) labels.push({ x: q.x, y: 5.1, z: q.z, text: q.rank, range: 24, rank: q.rank });
  // and each rank's letter on its room's door, inside the room: 0.3 m in from
  // the wall over the door, at y 4.5 on the strip between the corridor's
  // ceiling (4) and the room's (5). The ceiling check in labelSeen keeps it
  // from showing down the corridor, and the walls from showing elsewhere.
  for (const r of hubRooms()) {
    const d = r.path[r.path.length - 1],
      { fx, fz } = roomFrame(r);
    labels.push({ x: d[0] + fx * 0.3, y: 4.5, z: d[1] + fz * 0.3, text: r.rank, range: 16, rank: r.rank });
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
    floorAt: () => 0,
    portals,
    mouths,
    plaques,
    dummySpot,
    lectern,
    labels,
    losHigh,
    areaAt,
  };
}
