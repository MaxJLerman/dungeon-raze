// The library off the hall: the door, the corridor and the room, their field
// and ceilings, the furniture, the lights, the labels and the camera in the
// doors. Run with:
//   node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t35.mjs node frontend/test.mjs hub
// Every step returns an object with a boolean `pass`. Look at the hall's
// shots from frontend/tests/t9.mjs for how it looks.
const step = (name, body) => ({
  name,
  eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()`,
});
// look(x, z, yaw, pitch) stands the player there facing yaw, puts the camera
// behind them as a frame would and draws the HUD's labels for that view;
// shown() is the text of every label on show.
const look = `const look = (x, z, yaw, pitch = 0.15) => { const p = G.player; p.x = x; p.z = z; p.yaw = yaw; cam.yaw = yaw; cam.pitch = pitch;
    cam.px = x; cam.pz = z; cam.cd = cam.dist; DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); };
  const shown = () => [...document.querySelectorAll("#plabels .pl")].filter((d) => d.style.display === "block").map((d) => d.textContent);
  const label = (t) => [...document.querySelectorAll("#plabels .pl")].find((d) => d.textContent === t && d.style.display === "block");`;
const LETTERS = ["E", "D", "C", "B", "A", "S"];
// The hall's floor plan, from DF.hubRooms(): legs(P, cut) is a corridor's
// floor as boxes [x0, z0, x1, z1], one a leg, each running on past its bends
// by half the width (h); with cut, the first leg starts that far from the
// hall's wall, for the gap to the hall, which every corridor meets at its
// mouth. gap(a, b) is how far apart two boxes are (negative when they
// overlap). areas lists each rank's boxes (cut too), then the hall's and the
// library's.
const AREAS = `const h = 1.5;
  const legs = (P, cut = 0) => P.slice(1).map((q, i) => { const a = P[i], dx = Math.sign(q[0] - a[0]), dz = Math.sign(q[1] - a[1]);
    const ea = i > 0 ? h : -cut, eq = i < P.length - 2 ? h : 0, ax = a[0] - dx * ea, az = a[1] - dz * ea, qx = q[0] + dx * eq, qz = q[1] + dz * eq;
    return [Math.min(ax, qx) - (dx ? 0 : h), Math.min(az, qz) - (dz ? 0 : h), Math.max(ax, qx) + (dx ? 0 : h), Math.max(az, qz) + (dz ? 0 : h)]; });
  const gap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);
  const areas = DF.hubRooms().map((r) => ({ rank: r.rank, boxes: legs(r.path).concat([r.room]), cut: legs(r.path, 2).concat([r.room]) }));
  areas.push({ rank: "hall", boxes: [[-15, -17, 15, 17]] }, { rank: "library", boxes: [[-2, -27, 2, -19], [-8, -39, 8, -27]] });`;
// The books' helpers. rec(gate, cls, at) is a record as the store keeps one
// (its rank is its gate's, none for a gate the game does not know),
// T0 a believable time and CL the base classes. books(b) splits hubBooks'
// result into one list of [x, y, z] per book (each book is as many vertices
// as the next). spot(v) is where a book's vertices lie: the set that holds
// them all (s, rank), the board under them (y, or -1), the bay as the reader
// facing the set reads (0 left, 1 right), the edges lo and hi as the reader's
// distance from the set's left end, u0 to u1 along the set from its x0 or z0
// end, w0 to w1 out from the wall, y0 to y1, and clear: above a board and
// below the next, between the uprights, off the back and inside the face.
// The reader facing a set looks along (-fx, -fz), so their right is (fz, -fx).
const BK = `const L = DF.LIB, SH = L.shelf, S = DF.hubShelves(), eps = 1e-4, T0 = 1795000000000, CL = ["assassin", "fighter", "tanker", "mage", "ranger"];
  const rec = (gate, cls, at, o = {}) => ({ v: 1, mode: "gate", at, gate, rank: (DF.gateDef(gate) || {}).rank, twist: null, cls, coop: false, mate: null, secs: 300, score: 1200, tier: 2, long: 6, broke: 1,
    kills: {}, landed: 20, dealt: 400, taken: 60, parry: 0, dodge: 0, deaths: 0, boss: null, ...o });
  const books = (b) => { const out = [], per = b.n ? b.pos.length / b.n : 0;
    for (let k = 0; k < b.n; k++) { const v = []; for (let i = k * per; i < (k + 1) * per; i += 3) v.push([b.pos[i], b.pos[i + 1], b.pos[i + 2]]); out.push(v); } return out; };
  const spot = (v) => {
    const s = S.find((s) => v.every(([x, , z]) => x >= s.x0 - eps && x <= s.x1 + eps && z >= s.z0 - eps && z <= s.z1 + eps));
    if (!s) return null;
    const side = !!s.fx, len = side ? s.z1 - s.z0 : s.x1 - s.x0, wall = side ? (s.fx > 0 ? s.x0 : s.x1) : s.fz > 0 ? s.z0 : s.z1;
    const us = v.map(([x, , z]) => (side ? z - s.z0 : x - s.x0)), ws = v.map(([x, , z]) => (side ? (x - wall) * s.fx : (z - wall) * s.fz)), ys = v.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), w0 = Math.min(...ws), w1 = Math.max(...ws), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const bi = SH.boards.findIndex((y, i) => i < SH.boards.length - 1 && y0 >= y - eps && y1 <= SH.boards[i + 1] - SH.board + eps);
    const mid = (len - SH.post) / 2, bay = u1 <= mid + eps ? 0 : u0 >= mid + SH.post - eps ? 1 : -1;
    const clear = bi >= 0 && bay >= 0 && u0 >= SH.post - eps && u1 <= len - SH.post + eps && w0 >= SH.back - eps && w1 <= SH.deep + eps;
    const r = side ? -s.fx : s.fz;
    return { s, rank: s.rank, y: bi >= 0 ? SH.boards[bi] : -1, bay: bay < 0 ? -1 : r > 0 ? bay : 1 - bay,
      lo: r > 0 ? u0 : len - u1, hi: r > 0 ? u1 : len - u0, u0, u1, w0, w1, y0, y1, clear };
  };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`;
// a step with the books' helpers; an async one may await frame()
const bstep = (name, body, async = false) => ({
  name,
  eval: `(${async ? "async " : ""}() => { const { G, cam } = DF; G.manual = true; ${BK} ${body} })()`,
});
// a shot of the shelves with the records given ([gate, count] pairs), the
// player at (x, z) facing yaw with the camera behind them
const shelfShot = (shot, sets, x, z, yaw, pitch) => ({
  ...bstep(shot, `
  DF.runsDrop(); let k = 0;
  for (const [g, n] of ${JSON.stringify(sets)}) for (let i = 0; i < n; i++, k++) DF.runsAdd(rec(g, CL[(k * 7 + (k >> 2)) % CL.length], T0 + k * 5400000));
  DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const p = G.player; p.x = ${x}; p.z = ${z}; p.yaw = ${yaw}; cam.yaw = ${yaw}; cam.pitch = ${pitch}; cam.px = p.x; cam.pz = p.z; cam.cd = 5.6;
  return { pass: G.zone === "hub", records: DF.runsAll().length, books: DF.hubBooks(DF.runsAll()).n };`),
  wait: 700,
  shot,
});
// The lectern's helpers. stand(x, z, yaw) puts the player there in play, free,
// the camera behind them, and draws the HUD; pr() is the prompt's text on
// show ("" with none) and kbd() its key; key() is the name the prompt gives
// Interact by keyboard or touch; up() is the ledger on show; quiet() is the
// ledger as it opens (the newest record on show, nothing pinned, every gate,
// the list); press() is Interact pressed and one step taken (r.step in co-op).
// The mouse lock is stood in for, as in t8, so a refusal cannot set G.noLock.
const LT = `const $ = (id) => document.getElementById(id), scr = $("scr-ledger"), up = () => scr.classList.contains("show");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ready = () => sleep(420);
  const stand = (x, z, yaw) => { DF.show("play"); DF.TOUCH.release(); G.manual = true; const p = G.player; p.x = x; p.z = z; p.yaw = yaw; p.state = "free";
    cam.yaw = yaw; cam.pitch = 0.15; cam.px = x; cam.pz = z; cam.cd = cam.dist; DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); return p; };
  const pr = () => { const e = $("prompt"); return e.style.display === "none" ? "" : e.textContent.trim(); };
  const kbd = () => { const k = $("prompt").querySelector("kbd"); return k ? k.textContent : null; };
  const key = () => (DF.TOUCH.on ? "TAP" : DF.keyName(DF.BIND.interact));
  const quiet = () => { const all = DF.runsAll(), L = DF.LG; return L.sel === (all[all.length - 1] || null) && L.pin === null && L.filter === "ALL" && L.one === false; };
  const rows = () => [...document.querySelectorAll("#lgList .lg-row")];
  const press = (step = DF.sim) => { DF.taps[DF.BIND.interact] = true; step(1 / 60); };
  const cv = $("c"), was = cv.requestPointerLock;
  cv.requestPointerLock = () => Promise.reject(new Error("test"));`;
// an async step with the books' helpers and the lectern's
const lstep = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, cam } = DF; G.manual = true; ${BK} ${LT}
  try { ${body} } finally { cv.requestPointerLock = was; G.noLock = false; } })()`,
  ...extra,
});
// a fake standard pad: pad(b) holds button b down (-1 for none) and polls
const PADS = `const mkPad = (b) => ({ id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", index: 0, connected: true, mapping: "standard", timestamp: performance.now(),
    buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: i === b, value: i === b ? 1 : 0 })), axes: [0, 0, 0, 0] });
  const was2 = Object.getOwnPropertyDescriptor(navigator, "getGamepads"); let pads = [];
  Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => pads });
  const pad = (b) => { pads = [mkPad(b)]; DF.PAD.poll(1 / 60); };
  const unpad = () => { pads = []; DF.PAD.poll(1 / 60); DF.PAD.setActive(false); if (was2) Object.defineProperty(navigator, "getGamepads", was2); else delete navigator.getGamepads; };`;
export default [
  step("the library is in the hall's world", `
  DF.resetCleared();
  const w = DF.genHub(), f = (x, z) => w.fieldAt(x, z), S = DF.hubShelves(), L = DF.LIB;
  const mid = (s) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
  const len = (s) => Math.max(s.x1 - s.x0, s.z1 - s.z0), deep = (s) => Math.min(s.x1 - s.x0, s.z1 - s.z0);
  // a set faces the room's middle
  const faces = (s) => { const [x, z] = mid(s); return s.fx * (0 - x) + s.fz * (-33 - z) > 0 && Math.hypot(s.fx, s.fz) === 1; };
  const lab = w.labels || [];
  // a letter's point is out from the set's middle by half its depth and
  // LIB.letterOut, which puts it on the face of the dark board it is drawn
  // over (0.02 behind the set's face), never in the air in front of it
  const out = L.shelf.deep / 2 + L.letterOut;
  const letter = (s, i) => { const l = lab[i + 1], [x, z] = mid(s);
    return !!l && l.text === s.rank && l.rank === s.rank && l.range === 14 && l.y === L.letterY &&
      Math.abs(l.x - (x + s.fx * out)) < 1e-9 && Math.abs(l.z - (z + s.fz * out)) < 1e-9; };
  const c = {
    // the hall, the library south of it and the six corridors and rooms north
    grid: w.minZ === -42 && w.H === 92 && w.minX === -34 && w.W === 68,
    lib: L.door === 2 && L.hall === -17 && L.room === -27 && L.back === -39 && L.side === 8 && L.doorTop === 4 && L.ceil === 4.6,
    // (0, -22) is beside the corridor's brazier, 1.4 m off the middle with a
    // body of radius 0.8: the field there is 0.6
    open: f(0, -20) > 1.5 && f(0, -24) > 1.5 && f(0, -22) > 0.5 && f(-1, -22) > 0.9 && f(0, -30) > 1.5 && f(0, -17) > 0.9 && f(0, -27) > 0.9 &&
      // behind the room's braziers, a metre from the back shelves: open
      f(3, -37) > 0.9 && f(-3, -37) > 0.9,
    walls: f(3, -22) < 0 && f(9, -33) < 0 && f(0, -40) < 0 && f(-3, -22) < 0 && f(5, -18) < 0 && f(5, -26) < 0,
    hallWalls: f(16, 0) < 0 && f(0, 18) < 0 && f(5, -17.5) < 0 && f(0, 0) > 5,
    shelves: S.every((s) => f(...mid(s)) < 0),
    lectern: f(0, -33) < 0 && f(0, -32) >= 0.5 && f(0, -31) > 1,
    table: f(4, -30) < 0 && L.table.join() === "3,-31,5,-29",
    ceil: w.ceilAt(0, 0) === 7 && w.ceilAt(0, -16.9) === 7 && w.ceilAt(0, -17) === 4 && w.ceilAt(0, -22) === 4 &&
      w.ceilAt(0, -26.9) === 4 && w.ceilAt(0, -27) === 4.6 && w.ceilAt(0, -33) === 4.6,
    // the hall's and the library's seven braziers', the wash, the lectern's
    // and one for each of E's two open arches; then the rank rooms' six
    // braziers, six crystals and six sconces and the corridors' sixteen
    lights: w.lights.length === 11 + 18 + 16 && w.lights.every((l) => [l.x, l.y, l.z, l.i, l.r, l.ph].every(Number.isFinite) && typeof l.area === "string"),
    libLights: [[1.4, -22, 8], [3, -35, 10], [-3, -35, 10]].every(([x, z, r]) => w.lights.some((l) => l.x === x && l.z === z && l.r === r)) &&
      w.lights.some((l) => l.x === 0 && l.y === 2.2 && l.z === -33 && l.i === 1.8 && l.r === 9),
    // a halo for each brazier and sconce and nothing else: the hall's four,
    // the library's three, the rank rooms' six braziers and six sconces and
    // the corridors' sixteen
    halos: w.halos.length === 7 + 12 + 16,
    // sight at a label's height: over the table and a brazier, not through a wall
    high: w.losHigh(0, -31, 6.7, -30.5) && !w.los(0, -31, 6.7, -30.5) && w.losHigh(0, -31, -3.5, -37.7) && !w.losHigh(0, -20, -6.7, -30.5) && !w.losHigh(0, -10, 6, -22),
    lecternAt: !!w.lectern && w.lectern.x === 0 && w.lectern.z === -33 && w.lectern.yaw === 0,
    door: lab.length === 19 && lab[0].text === "Library" && lab[0].x === 0 && lab[0].y === 4.5 && lab[0].z === -16.8 && lab[0].range === 16 && lab[0].rank === null,
    letters: S.length === 6 && S.every(letter),
    face: L.shelf.deep / 2 + out >= L.shelf.deep - 0.02 && L.shelf.deep / 2 + out <= L.shelf.deep - 0.005,
    order: S.map((s) => s.rank).join("") === "EDCBAS",
    sizes: S.every((s) => deep(s) === 1 && len(s) === (s.fz ? 7 : 5) && faces(s)),
    where: S[0].x0 === -8 && S[0].z1 === -28 && S[1].z0 === -38 && S[2].x0 === -7 && S[2].x1 === 0 && S[3].x1 === 7 && S[4].x1 === 8 && S[4].z0 === -38 && S[5].z1 === -28 && S[2].z0 === -39,
    spawn: w.spawn.x === 0 && w.spawn.z === -10 && w.spawnYaw === 0,
    dummy: w.dummySpot.x === -5 && w.dummySpot.z === -1 && w.dummySpot.yaw === Math.PI,
    plaques: JSON.stringify(w.plaques) === JSON.stringify([["enforcer", -11], ["sapper", -7], ["riftwalker", -3]].map(([id, z]) => ({ id, cls: id, x: 14.85, z, yaw: -Math.PI / 2 }))),
  };
  {
    const w = DF.genHub(), m = w.mouths, a = w.portals;
    const ok = m.length === 6 && m.map(q => q.rank).join("") === "EDCBAS" && m.every(q => q.z >= 16 && q.z <= 18)
      && m[0].x > m[5].x && a.length === 24 && a.map(q => q.gate).join() === DF.GATES.map(g => g.id).join()
      && a.filter(q => q.open).map(q => q.gate).join() === "cave,sewer";
    c.portals = ok;
  }
  // the six mouths' letters follow the shelves' in the labels, over each mouth
  c.mouthLetters = w.mouths.every((q, i) => { const l = lab[7 + i]; return !!l && l.text === q.rank && l.rank === q.rank && l.x === q.x && l.y > 4.6 && l.y < 7; });
  // then each room's door has its rank's letter, inside the room under its ceiling
  c.doorLetters = lab.length === 19 && DF.hubRooms().every((r, i) => { const l = lab[13 + i], d = r.path[r.path.length - 1], [x0, z0, x1, z1] = r.room;
    return !!l && l.text === r.rank && l.rank === r.rank && l.y > 4 && l.y < 5 && Math.hypot(l.x - d[0], l.z - d[1]) < 0.5 && l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1 && w.fieldAt(l.x, l.z) > 0.5; });
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the corridors and rooms keep their rules", `
  // DF.hubRooms(): per rank a corridor's centreline from its mouth to its
  // room's door, and the room. Each corridor 10 to 25 m, 3 m wide, its walls
  // and the room's on whole metres; no floor within 2 m of another rank's,
  // the hall's or the library's; the middle of every corridor open to its
  // room, and the hall's spawn, plaques and library where they were.
  ${AREAS} DF.resetCleared(); const w = DF.genHub(), R = DF.hubRooms(), f = (x, z) => w.fieldAt(x, z), bad = [];
  const len = (P) => P.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - P[i][0], q[1] - P[i][1]), 0);
  const whole = (b) => b.every((v) => v === Math.round(v));
  const L = {};
  for (const r of R) {
    L[r.rank] = len(r.path);
    const m = w.mouths.find((q) => q.rank === r.rank), d = r.path[r.path.length - 1], b = r.room;
    if (L[r.rank] < 10 || L[r.rank] > 25) bad.push([r.rank, "length", L[r.rank]]);
    if (!legs(r.path).every(whole) || !whole(b) || r.path[0][1] !== 17 || r.path[0][0] !== m.x) bad.push([r.rank, "metres"]);
    // the door is on the room's wall
    if (!((d[0] === b[0] || d[0] === b[2]) && d[1] - h >= b[1] && d[1] + h <= b[3]) && !((d[1] === b[1] || d[1] === b[3]) && d[0] - h >= b[0] && d[0] + h <= b[2])) bad.push([r.rank, "door"]);
    // open along the middle from the mouth to the room (past the 2 m a sealed mouth fills), which an open mouth lets in and a sealed one closes
    for (let i = 1; i < r.path.length; i++) { const a = r.path[i - 1], q = r.path[i], n = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) * 2);
      for (let k = 0; k <= n; k++) { const x = a[0] + (q[0] - a[0]) * k / n, z = a[1] + (q[1] - a[1]) * k / n; if ((i > 1 || z >= 20) && f(x, z) < 0.99) bad.push([r.rank, "narrow", x, z]); } }
    if (m.open ? f(m.x, 17) < 0.99 : f(m.x, 16.5) > 0.1) bad.push([r.rank, "mouth"]);
    if (f((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) < 3 || f(b[0] - 1, (b[1] + b[3]) / 2) > -0.9) bad.push([r.rank, "room"]);
  }
  for (let i = 0; i < areas.length; i++) for (let j = i + 1; j < areas.length; j++) {
    const hall = areas[j].rank === "hall";
    for (const a of hall ? areas[i].cut : areas[i].boxes) for (const b of areas[j].boxes) if (gap(a, b) < 2) bad.push([areas[i].rank, areas[j].rank, "touch", a, b]); }
  const c = { six: R.map((r) => r.rank).join("") === "EDCBAS", rules: bad.length === 0,
    spawn: w.spawn.x === 0 && w.spawn.z === -10, plaques: w.plaques.every((q) => q.x === 14.85) };
  return { pass: Object.values(c).every(Boolean), c, bad: bad.slice(0, 8), L };`),
  step("the corridor is two seconds' walk", `
  const L = DF.LIB, slow = Math.min(...Object.values(DF.CLASSES).map((c) => c.walk));
  DF.setClass("tanker"); DF.enterHub(); const p = G.player;
  p.x = 0; p.z = L.hall; p.yaw = Math.PI; cam.yaw = Math.PI; DF.keys[DF.BIND.fwd] = true;
  const n = DF.sim(4, () => p.z > L.room); DF.keys[DF.BIND.fwd] = false;
  const t = n / 60;
  DF.setClass("fighter"); DF.enterHub();
  return { pass: L.hall - L.room === 10 && slow === 4.8 && DF.CLASSES.tanker.walk === slow && t >= 1.9 && t <= 2.4 && !p.sprint, t };`),
  step("the way in is open", `
  DF.setClass("fighter"); DF.enterHub(); const w = G.world, p = G.player, goal = { x: 0, z: -32 };
  const R = w.route(w.spawn.x, w.spawn.z, goal.x, goal.z, p.r);
  if (!R) return { pass: false, route: null };
  let k = 0;
  DF.keys[DF.BIND.fwd] = true;
  DF.sim(20, () => { while (k < R.length && Math.hypot(R[k].x - p.x, R[k].z - p.z) < (k === R.length - 1 ? 0.15 : 0.5)) k++;
    if (k >= R.length) return false; cam.yaw = Math.atan2(R[k].x - p.x, R[k].z - p.z); });
  DF.keys[DF.BIND.fwd] = false;
  const end = R[R.length - 1];
  return { pass: k >= R.length && Math.hypot(end.x - goal.x, end.z - goal.z) <= 1 && Math.hypot(p.x - goal.x, p.z - goal.z) < 1.2 && p.z < -27, at: [+p.x.toFixed(2), +p.z.toFixed(2)], end };`),
  step("the furniture is solid", `
  DF.setClass("fighter"); DF.enterHub(); const p = G.player, S = DF.hubShelves();
  // how far the body's middle is from a box [x0, z0, x1, z1]
  const gap = (b) => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[2]), Math.max(b[1] - p.z, 0, p.z - b[3]));
  // from (x, z), hold forward toward yaw for 2.5 s; the least gap on the way
  const into = (x, z, yaw, g) => { p.x = x; p.z = z; p.yaw = yaw; cam.yaw = yaw; let m = 1e9; DF.keys[DF.BIND.fwd] = true;
    DF.sim(2.5, () => { cam.yaw = yaw; m = Math.min(m, g()); }); DF.keys[DF.BIND.fwd] = false; return +Math.min(m, g()).toFixed(2); };
  const out = {};
  for (const s of S) {
    // 3 m in front of the set, a quarter of the way along it from its end
    // nearer the door (from its outer end for a back set), so the walk in is
    // clear of the braziers
    const along = s.fz ? (s.x0 < 0 ? 0.25 : 0.75) : 0.25, x = s.fz ? s.x0 + (s.x1 - s.x0) * along : (s.x0 + s.x1) / 2, z = s.fz ? (s.z0 + s.z1) / 2 : s.z1 - (s.z1 - s.z0) * along;
    out[s.rank] = into(x + s.fx * 3, z + s.fz * 3, Math.atan2(-s.fx, -s.fz), () => gap([s.x0, s.z0, s.x1, s.z1]));
  }
  out.lectern = into(0, -30, Math.PI, () => Math.hypot(p.x, p.z + 33) - 0.5);
  out.table = into(1.8, -30, Math.PI / 2, () => gap(DF.LIB.table));
  // each walk reached its piece (the body's radius is 0.45) and none went into it
  return { pass: Object.values(out).every((g) => g > 0.3 && g < 0.6), out };`),
  step("the way along the shelves is open", `
  // A player walks along each wall of shelves, 0.7 m off their faces, from
  // one end of the room to the other, past whatever stands near them (the
  // room's braziers by the back shelves, the table by S's): no stop that
  // nothing drawn explains, and no push off the line.
  DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true; const p = G.player, out = {};
  const walk = (name, x0, z0, x1, z1) => { const yaw = Math.atan2(x1 - x0, z1 - z0), ux = Math.sin(yaw), uz = Math.cos(yaw);
    p.x = x0; p.z = z0; p.vx = p.vz = 0; p.yaw = yaw; p.state = "free"; cam.yaw = yaw; let off = 0; DF.keys[DF.BIND.fwd] = true;
    DF.sim(6, () => { cam.yaw = yaw; off = Math.max(off, Math.abs((p.x - x0) * uz - (p.z - z0) * ux)); if ((p.x - x1) * ux + (p.z - z1) * uz >= 0) return false; });
    DF.keys[DF.BIND.fwd] = false;
    out[name] = { at: [+p.x.toFixed(2), +p.z.toFixed(2)], off: +off.toFixed(2), done: (p.x - x1) * ux + (p.z - z1) * uz >= -0.05 && off < 0.1 }; };
  walk("back", -6, -37.3, 6, -37.3);
  walk("backReturn", 6, -37.3, -6, -37.3);
  walk("left", -6.3, -28, -6.3, -37);
  walk("right", 6.3, -37, 6.3, -28);
  DF.enterHub();
  return { pass: Object.values(out).every((o) => o.done), out };`),
  step("both halls are the same shape but for open and sealed", `
  DF.resetCleared();
  const tris = (w) => { const m = new Map(), v = w.pos; for (let i = 0; i < v.length; i += 9) { const k = Array.from(v.subarray(i, i + 9), (n) => n.toFixed(3)).join(","); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  // the triangles one hall has and the other has not, and the mouths and
  // arches open in one and sealed in the other
  const odd = (a, b) => { const A = tris(a), B = tris(b), out = [];
    for (const [k, n] of A) if ((B.get(k) || 0) !== n) out.push(k);
    for (const [k, n] of B) if ((A.get(k) || 0) !== n) out.push(k); return out; };
  const flips = (a, b) => a.portals.filter((q, i) => q.open !== b.portals[i].open).map((q) => ({ ...q, r: 2.3 }))
    .concat(a.mouths.filter((q, i) => q.open !== b.mouths[i].open).map((q) => ({ ...q, r: 2.6 })));
  // a triangle lies at an entry when every corner is within r of it along its
  // wall, and from r in front of it to its wall (the floor ring to the bricks)
  const at = (k, qs) => { const v = k.split(",").map(Number);
    return qs.some((q) => { for (let i = 0; i < 9; i += 3) { const dx = v[i] - q.x, dz = v[i + 2] - q.z, u = dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw), w = -(dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw));
      if (Math.abs(u) > q.r || w < -q.r || w > 1.05) return false; } return true; }); };
  const solo = DF.genHub(), co = DF.genHub(true), co2 = DF.genHub(true);
  // with a D gate built and the cave cleared, the solo hall opens D's mouth and that gate's arch
  const grove = DF.gateDef("grove"), was = grove.live; grove.live = true;
  let open;
  try { DF.clearGate("cave", "fighter"); open = DF.genHub(); } finally { DF.resetCleared(); grove.live = was; }
  const a = odd(solo, co), fa = flips(solo, co), b = odd(open, co), fb = flips(open, co);
  const c = { twice: same(co.pos, co2.pos), sewer: fa.map((q) => q.gate).join() === "sewer" && a.length > 0 && a.every((k) => at(k, fa)),
    grove: fb.map((q) => q.gate || q.rank).join() === "sewer,grove,D" && b.length > 0 && b.every((k) => at(k, fb)),
    lib: co.labels.length === 19 && !!co.lectern };
  return { pass: Object.values(c).every(Boolean), c, odd: [a.length, b.length], far: a.filter((k) => !at(k, fa)).slice(0, 2).concat(b.filter((k) => !at(k, fb)).slice(0, 2)) };`),
  step("the labels show where they should", `
  ${look} DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const letters = ${JSON.stringify(LETTERS)}, c = {};
  look(0, -10, Math.PI); const start = shown();
  c.door = start.includes("Library") && !letters.some((t) => start.includes(t));
  // nowhere in the hall shows a letter, whichever way the player faces
  let hall = [];
  for (const [x, z] of [[0, -16], [-1.5, -16.4], [1.5, -16.4], [0, -12], [0, 0]]) for (const yaw of [Math.PI, Math.PI * 0.85, -Math.PI * 0.85]) { look(x, z, yaw, 0.1); hall = hall.concat(shown()); }
  c.hall = !letters.some((t) => hall.includes(t));
  // facing the mouths from the middle of the hall: each mouth's letter, E's
  // lit and the rest sealed, and no shelf's
  look(0, 4, 0, 0.1); const mo = {};
  for (const d of [...document.querySelectorAll("#plabels .pl")]) if (d.style.display === "block" && letters.includes(d.textContent)) mo[d.textContent] = (mo[d.textContent] || []).concat(d.classList.contains("sealed"));
  c.mouths = letters.every((t) => mo[t] && mo[t].length === 1 && mo[t][0] === (t !== "E"));
  // in the room, turning round shows every letter and never the door's label
  const room = new Set();
  let door = false;
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI * 0.75, -Math.PI * 0.75]) { look(0, -31, yaw); for (const t of shown()) room.add(t); }
  for (const [x, z] of [[0, -28], [0, -29.5], [1, -30], [-1.5, -28.5]]) for (const pitch of [-0.2, 0.15, 0.6]) { look(x, z, 0, pitch); if (shown().includes("Library")) door = true; }
  c.room = letters.every((t) => room.has(t)) && !room.has("Library") && !door;
  // just inside the room facing in, the camera is back in the corridor: the
  // letters it sees through the door show, those behind the corridor's
  // walls do not
  look(0, -28.5, Math.PI); const inDoor = shown();
  c.fromDoor = ["C", "B"].every((t) => inDoor.includes(t)) && !["E", "S", "A"].some((t) => inDoor.includes(t));
  // in the corridor, looking back at the door from under its ceiling, the
  // label over it on the hall's side is behind the wall
  let corr = false;
  for (const z of [-18, -19, -20, -22, -24]) for (const pitch of [-0.2, 0.15, 0.6]) { look(0, z, 0, pitch); if (shown().includes("Library")) corr = true; }
  c.corridor = !corr;
  // each room has its letter on its door: facing the door from the room's
  // middle shows it once, in the sealed style but for E's
  const dl = {};
  DF.hubRooms().forEach((r) => { const d = r.path[r.path.length - 1], cx = (r.room[0] + r.room[2]) / 2, cz = (r.room[1] + r.room[3]) / 2;
    look(cx, cz, Math.atan2(d[0] - cx, d[1] - cz), 0.15); const l = label(r.rank); dl[r.rank] = !!l && l.classList.contains("sealed") === (r.rank !== "E") && shown().filter((t) => t === r.rank).length === 1;
  });
  c.doorLetters = Object.values(dl).every(Boolean);
  // only E open: E lit, the rest sealed
  const seen = {};
  for (const yaw of [Math.PI / 2, -Math.PI / 2, Math.PI]) { look(0, -31, yaw); for (const t of letters) { const d = label(t); if (d) seen[t] = d.classList.contains("sealed"); } }
  c.sealed = letters.every((t) => seen[t] === (t !== "E"));
  // in E's room facing its arches, turned either way: each arch's gate's
  // name, a sealed one's with " · Sealed" or, with HUB_OPT.sealedNames
  // false, "Sealed" alone, styled sealed
  const er = DF.hubRooms()[0].room, ex = (er[0] + er[2]) / 2 - 2, ez = (er[1] + er[3]) / 2;
  const arches = () => { const out = [];
    for (const yaw of [Math.PI / 2, Math.PI / 4, Math.PI * 0.75]) { look(ex, ez, yaw); for (const d of document.querySelectorAll("#plabels .pl")) if (d.style.display === "block") out.push([d.textContent, d.classList.contains("sealed")]); }
    return out; };
  const has = (L, t, s) => L.some(([x, y]) => x === t && y === s);
  const named = arches();
  c.named = DF.HUB_OPT.sealedNames === true && has(named, "The Cave", false) && has(named, "The Sewer", false) &&
    has(named, "Hollow Wood · Sealed", true) && has(named, "Drowned Station · Sealed", true) && !named.some(([t]) => /rank gate/.test(t));
  let nameless = [];
  DF.HUB_OPT.sealedNames = false;
  try { nameless = arches(); } finally { DF.HUB_OPT.sealedNames = true; }
  c.nameless = has(nameless, "The Cave", false) && has(nameless, "The Sewer", false) && has(nameless, "Sealed", true) &&
    !nameless.some(([t]) => /Hollow Wood|Drowned Station|· Sealed/.test(t));
  // a pool of 16 slots, and never more on show standing anywhere in the
  // hall, facing any of four ways
  let most = 0, where = null;
  for (let x = G.world.minX; x <= G.world.minX + G.world.W; x += 2) for (let z = G.world.minZ; z <= G.world.minZ + G.world.H; z += 2) {
    if (G.world.fieldAt(x, z) < 0.5) continue;
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { look(x, z, yaw); const n = shown().length; if (n > most) { most = n; where = [x, z, yaw]; } } }
  c.pool = document.querySelectorAll("#plabels .pl").length === 16 && most > 4 && most <= 16;
  // a cleared E opens D once D has a gate built, and D's letter with it
  const grove = DF.gateDef("grove"), was = grove.live; grove.live = true;
  try {
    DF.clearGate("cave", "fighter"); DF.enterHub(); G.manual = true; look(0, -31, -Math.PI / 2); const dl = label("D");
    c.dOpen = !!dl && !dl.classList.contains("sealed");
  } finally { grove.live = was; DF.resetCleared(); }
  // only the hall has losHigh: a world with labels and without it is read
  // with its own los, and nothing throws
  const lh = G.world.losHigh; let noHigh = null;
  try { delete G.world.losHigh; look(0, -31, -Math.PI / 2); noHigh = shown(); } catch (e) { noHigh = "threw " + e.message; } finally { G.world.losHigh = lh; }
  c.noHigh = Array.isArray(noHigh) && noHigh.length > 0;
  // a cave has none
  DF.enterCave("cave", 99); G.manual = true; const p = G.player; let cave = [];
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { look(p.x, p.z, yaw); cave = cave.concat(shown()); }
  c.cave = G.world.labels === undefined && !cave.some((t) => t === "Library" || letters.includes(t));
  DF.enterHub(); G.manual = true; look(0, -10, 0);
  return { pass: Object.values(c).every(Boolean), c, start, room: [...room], most, where };`),
  step("the camera stays under the lintels", `
  DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true; const w = G.world, p = G.player;
  const place = (x, z, yaw, pitch) => { p.x = x; p.z = z; p.yaw = yaw; cam.yaw = yaw; cam.pitch = pitch; cam.px = x; cam.pz = z; cam.cd = cam.dist; DF.sim(0.5); for (let i = 0; i < 30; i++) DF.camUpdate(1 / 60); };
  // the camera itself, clear of the ceiling and the walls
  const roof = () => w.ceilAt(cam.x, cam.z) - cam.y >= 0.3, side = () => w.fieldAt(cam.x, cam.z) >= 0.3, clear = () => roof() && side();
  // the line from the player's head to the camera passes under every ceiling
  // on the way, so the view is never from the far side of a lintel
  const under = () => { const n = 400; for (let i = 0; i <= n; i++) { const t = i / n, x = p.x + (cam.x - p.x) * t, y = 1.62 + (cam.y - 1.62) * t, z = p.z + (cam.z - p.z) * t; if (y >= w.ceilAt(x, z)) return false; } return true; };
  const named = [[0, -18.5, 0], [0, -16, Math.PI], [0, -28.5, 0]], bad = [];
  for (const [x, z, yaw] of named) for (const pitch of [0.15, 0.6, 1.15]) { place(x, z, yaw, pitch); if (!clear() || !under()) bad.push([x, z, yaw, pitch]); }
  // Walking through either door, facing either way, at every pitch: never a
  // view from beyond a lintel, the camera always clear of the ceiling, and in
  // the door's middle clear of the walls too. Off the middle, with the player
  // pressed to a jamb and turned, the camera keeps its least distance (0.6 m)
  // as at any wall in the hall or a cave and can stand on the jamb's corner:
  // only that, the walls' part, is counted and not failed, and the count is
  // held to what it is (11).
  let jamb = 0;
  const JAMB_MAX = 11;
  for (const z0 of [-17, -27]) for (let dz = -2; dz <= 2; dz += 0.25) for (const x of [0, -1.2, 1.2]) for (const yaw of [0, Math.PI, 0.5, Math.PI - 0.5]) for (const pitch of [-0.3, 0.2, 0.7, 1.15]) {
    place(x, z0 + dz, yaw, pitch);
    if (!under() || !roof() || (x === 0 && !side())) bad.push([x, z0 + dz, +yaw.toFixed(2), pitch, +cam.x.toFixed(2), +cam.y.toFixed(2), +cam.z.toFixed(2)]);
    else if (!side()) jamb++; }
  DF.enterHub();
  return { pass: bad.length === 0 && jamb <= JAMB_MAX, bad: bad.slice(0, 12), n: bad.length, jamb };`),
  step("the camera stays under every ceiling", `
  // walking down each corridor into its room and on to each of its arches,
  // at a low and a high pitch: from the start through an open mouth, from
  // just behind a sealed one. At every step the camera is under the
  // ceiling where it is, and the line to it from the player's head under
  // every ceiling on the way.
  DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const w = G.world, p = G.player, bad = [], done = {};
  const under = () => { const n = 100; for (let i = 0; i <= n; i++) { const t = i / n, x = p.x + (cam.x - p.x) * t, y = 1.62 + (cam.y - 1.62) * t, z = p.z + (cam.z - p.z) * t; if (y >= w.ceilAt(x, z)) return false; } return true; };
  for (const m of w.mouths) for (const pitch of [0.15, 1.1]) for (const q of w.portals.filter((o) => o.rank === m.rank)) {
    const s = m.open ? w.spawn : DF.portalFront(m, -3.5), f = DF.portalFront(q, 2.5), R = w.route(s.x, s.z, f.x, f.z, p.r), key = m.rank + pitch;
    if (!R) { bad.push([q.gate, "no route"]); continue; }
    p.x = s.x; p.z = s.z; p.state = "free"; p.vx = p.vz = 0; cam.px = p.x; cam.pz = p.z; cam.pitch = pitch; cam.yaw = Math.atan2(R[0].x - p.x, R[0].z - p.z); cam.cd = cam.dist; DF.camUpdate(1 / 60);
    let k = 0; DF.keys[DF.BIND.fwd] = true;
    DF.sim(25, () => { while (k < R.length && Math.hypot(R[k].x - p.x, R[k].z - p.z) < 0.5) k++; if (k >= R.length) return false;
      cam.yaw = Math.atan2(R[k].x - p.x, R[k].z - p.z); cam.pitch = pitch;
      if (!(cam.y < w.ceilAt(cam.x, cam.z)) || !under()) { bad.push([q.gate, pitch, +p.x.toFixed(2), +p.z.toFixed(2), +cam.x.toFixed(2), +cam.y.toFixed(2), +cam.z.toFixed(2)]); return false; } });
    DF.keys[DF.BIND.fwd] = false; G.ask = null; G.askOff = false; G.state = "play";
    done[key] = (done[key] || 0) + (k >= R.length ? 1 : 0);
  }
  DF.enterHub();
  return { pass: bad.length === 0 && Object.keys(done).length === 12 && Object.values(done).every((n) => n === 4), bad: bad.slice(0, 6), done };`),
  step("the co-op hall's arches ignore the save, in the rooms too", `
  DF.resetCleared(); DF.clearGate("cave", "fighter"); DF.clearGate("sewer", "fighter");
  const g = DF.gateDef("grove"), was = g.live; g.live = true; let w;
  try { w = DF.genHub(true); } finally { g.live = was; DF.resetCleared(); }
  const c = { arches: w.portals.filter((q) => q.open).map((q) => q.gate).join() === "cave", mouths: w.mouths.filter((q) => q.open).map((q) => q.rank).join() === "E" };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("the library's lights leave the hall its own", `
  ${look} DF.resetCleared(); const grove = DF.gateDef("grove"), gwas = grove.live; grove.live = true;
  try { DF.clearGate("cave", "fighter"); DF.setClass("fighter"); DF.enterHub(); G.manual = true; } finally { grove.live = gwas; }
  const w = G.world, got = [], was = DF.R.setLights;
  DF.R.setLights = (L) => { got.push(L.slice()); return was(L); };
  try {
    look(0, -10, 0); DF.buildLights();
    look(0, -31, Math.PI); DF.buildLights();
    look(0, -21, Math.PI); DF.buildLights();
  } finally { DF.R.setLights = was; }
  const has = (L, l) => L.some((o) => o.x === l.x && o.z === l.z), hall = w.lights.filter((l) => Math.abs(l.x) < 15 && l.z > -17 && l.z < 17), room = w.lights.filter((l) => l.z < -27);
  const c = {
    // the four braziers and the wash; the arches' lights are in their rooms
    open: w.portals.filter((q) => q.open).map((q) => q.gate).join() === "cave,sewer,grove" && hall.length === 5,
    // at the arrival point, facing the mouths: every light of the hall's
    start: got[0].length === 8 && hall.every((l) => has(got[0], l)),
    room: room.every((l) => has(got[1], l)),
    corridor: has(got[2], w.lights.find((l) => l.x === 1.4 && l.z === -22)),
  };
  DF.resetCleared(); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a room's own lights are picked in it", `
  ${look} ${AREAS} DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); G.manual = true;
  const w = G.world, got = [], was = DF.R.setLights, open = w.portals.filter((q) => q.open), mine = open.map((q) => DF.portalFront(q, 0.4));
  // the open arches' lights: one each, in the rank's colour
  const lit = mine.map((f) => w.lights.filter((l) => Math.abs(l.x - f.x) < 1e-9 && Math.abs(l.z - f.z) < 1e-9));
  // every arch's light, the 24 as each would be when its gate is open,
  // reaches no floor but its own room's and corridor's, and an open one's
  // is that light
  const A = DF.ARCH_LIGHT, would = w.portals.map((q) => ({ q, x: DF.portalFront(q, A.out).x, z: DF.portalFront(q, A.out).z, r: q.lr }));
  const reach = would.filter((l) => !(l.r > 2 && l.r <= A.r && areas.every((a) => a.rank === l.q.rank || a.boxes.every((b) => Math.hypot(Math.max(b[0] - l.x, 0, l.x - b[2]), Math.max(b[1] - l.z, 0, l.z - b[3])) > l.r)))).map((l) => l.q.gate);
  const same = open.every((q, i) => lit[i][0] && lit[i][0].r === q.lr && lit[i][0].y === A.y);
  DF.R.setLights = (L) => { got.push(L.slice()); return was(L); };
  // in the E room, from its door and from its middle, facing its far wall
  // and turned to either side
  const r = DF.hubRooms()[0], b = r.room, d = r.path[r.path.length - 1], views = [];
  try {
    for (const [x, z] of [[d[0] + 1, d[1]], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]) for (const yaw of [Math.PI / 2, 0, Math.PI, Math.PI / 4, Math.PI * 0.75]) { look(x, z, yaw); DF.buildLights(); views.push([x, z, +yaw.toFixed(2)]); }
  } finally { DF.R.setLights = was; }
  const miss = got.map((L, i) => (lit.every((ls) => has(L, ls[0])) ? null : views[i])).filter(Boolean);
  function has(L, l) { return L.some((o) => o.x === l.x && o.z === l.z); }
  const c = { two: open.length === 2 && open.every((q) => q.rank === "E"), one: lit.every((ls) => ls.length === 1 && ls[0].c === DF.GRADES.E.col), n: would.length === 24, reach: reach.length === 0, same, picked: got.length === 10 && miss.length === 0 };
  return { pass: Object.values(c).every(Boolean), c, miss, reach, lr: would.map((l) => l.q.gate + " " + l.r).join(", ") };`),
  step("every rank's room and corridor is lit by its own", `
  // Each room has a brazier and a sconce (amber) and a crystal's light in
  // its rank's colour, as well as its arches'; each corridor leg of 5 m or
  // more a sconce. Every one of them reaches no floor but its own rank's
  // (read from AREAS). With all four of a room's arches open, standing in
  // it at its door and its middle facing five ways, all seven of its lights
  // are picked; in a corridor, at each leg's middle facing either way, all
  // of its own. Every halo is a flame with a light, and the dressing's
  // lights are the same whatever the save.
  ${look} ${AREAS} DF.resetCleared(); DF.setClass("fighter");
  const amber = DF.CRY.amber, same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  const dist = (l, b) => Math.hypot(Math.max(b[0] - l.x, 0, l.x - b[2]), Math.max(b[1] - l.z, 0, l.z - b[3]));
  const has = (L, l) => L.some((o) => o.x === l.x && o.y === l.y && o.z === l.z);
  const was = DF.R.setLights, bad = [], n = {};
  let got = null;
  DF.R.setLights = (L) => { got = L.slice(); return was(L); };
  try {
    for (const r of DF.hubRooms()) {
      DF.enterHub(null, DF.hubArches().map((q) => ({ ...q, open: q.rank === r.rank }))); G.manual = true;
      const w = G.world, room = w.lights.filter((l) => l.area === "room " + r.rank), way = w.lights.filter((l) => l.area === "corridor " + r.rank);
      n[r.rank] = [room.length, way.length];
      const col = DF.GRADES[r.rank].col;
      if (room.length !== 7 || room.filter((l) => same(l.c, amber)).length !== 2 || room.filter((l) => same(l.c, col)).length !== 5) bad.push([r.rank, "room lights"]);
      // a lamp on every leg of 5 m or more
      const P = r.path;
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], q = P[i], L = Math.hypot(q[0] - a[0], q[1] - a[1]);
        if (L >= 5 && !way.some((l) => Math.abs((l.x - a[0]) * (q[1] - a[1]) - (l.z - a[1]) * (q[0] - a[0])) / L < 1.5 && (l.x - a[0]) * (q[0] - a[0]) + (l.z - a[1]) * (q[1] - a[1]) > 0 && (l.x - q[0]) * (a[0] - q[0]) + (l.z - q[1]) * (a[1] - q[1]) > 0)) bad.push([r.rank, "leg", i]); }
      for (const l of room.concat(way)) {
        if (!(l.r >= 1.5) || areas.some((a) => a.rank !== r.rank && a.boxes.some((b) => dist(l, b) <= l.r))) bad.push([r.rank, "reach", l.x, l.z, l.r]);
      }
      // the views: the room's way in (fx, fz), at its door and its middle
      const d = P[P.length - 1], a = P[P.length - 2], fx = Math.sign(d[0] - a[0]), fz = Math.sign(d[1] - a[1]), b = r.room, yaw0 = Math.atan2(fx, fz);
      for (const [x, z] of [[d[0] + fx, d[1] + fz], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]) for (const t of [0, 0.25, -0.25, 0.5, -0.5]) {
        look(x, z, yaw0 + t * Math.PI); DF.buildLights();
        const miss = room.filter((l) => !has(got, l)); if (miss.length) bad.push([r.rank, "room picked", x, z, t, miss.length]); }
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], q = P[i], x = (a[0] + q[0]) / 2, z = (a[1] + q[1]) / 2, yaw = Math.atan2(q[0] - a[0], q[1] - a[1]);
        for (const t of [0, Math.PI]) { look(x, z, yaw + t); DF.buildLights(); const miss = way.filter((l) => !has(got, l)); if (miss.length) bad.push([r.rank, "corridor picked", i, t, miss.length]); } }
    }
  } finally { DF.R.setLights = was; }
  DF.enterHub(); G.manual = true;
  const w = G.world, solo = DF.genHub(), co = DF.genHub(true), key = (L) => L.filter((l) => !/^room/.test(l.area) || same(l.c, amber) || l.y !== DF.ARCH_LIGHT.y).map((l) => [l.x, l.y, l.z, l.r, l.area].join()).join(";");
  const c = { rooms: bad.length === 0, flames: w.halos.length > 7 && w.halos.every((h) => w.lights.some((l) => Math.hypot(l.x - h.x, l.z - h.z) < 0.5 && same(l.c, amber))),
    solid: w.halos.filter((h) => h.y < 2).every((h) => w.fieldAt(h.x, h.z) < 0), save: key(solo.lights) === key(co.lights) };
  return { pass: Object.values(c).every(Boolean), c, bad: bad.slice(0, 10), n };`),
  // ---- the books: one on its gate's shelves for every recorded run ----
  bstep("a record is a book on its gate's shelf", `
  DF.runsDrop();
  [["cave", "mage"], ["cave", "fighter"], ["sewer", "ranger"], ["cave", "assassin"]].forEach(([g, cls], i) => DF.runsAdd(rec(g, cls, T0 + i * 60000)));
  const b = DF.hubBooks(DF.runsAll()), sp = books(b).map(spot);
  DF.runsDrop();
  const c = {
    n: b.n === 4,
    shape: b.pos instanceof Float32Array && b.col instanceof Uint8Array && b.col.length === (b.pos.length / 3) * 4 && b.pos.length % (b.n * 9) === 0,
    gates: sp.map((o) => o && o.rank).join("") === "EEEE",
    // above a board, below the next, between the uprights, off the back
    clear: sp.every((o) => o && o.clear),
    // 0.17 to 0.27 wide, 0.44 to 0.64 tall, 0.48 deep and 0.22 back from the face
    sizes: sp.every((o) => o.u1 - o.u0 >= 0.17 - eps && o.u1 - o.u0 <= 0.27 + eps && o.y1 - o.y0 >= 0.44 - eps && o.y1 - o.y0 <= 0.64 + eps &&
      Math.abs(o.w1 - o.w0 - 0.48) < eps && Math.abs(SH.deep - o.w1 - 0.22) < eps),
    store: DF.runsAll().length === 0,
  };
  return { pass: Object.values(c).every(Boolean), c, sp: sp.map((o) => o && [o.rank, o.y, +o.lo.toFixed(2)]) };`),
  bstep("the cave and the sewer share E's set on boards of their own", `
  DF.runsDrop();
  const E = S.find((s) => s.rank === "E"), inE = (o) => o.s === E;
  const mk = (gate, n) => Array.from({ length: n }, (_, i) => rec(gate, CL[i % CL.length], T0 + i * 60000 + (gate === "sewer" ? 7 : 0)));
  const cave = books(DF.hubBooks(mk("cave", 3))).map(spot), sewer = books(DF.hubBooks(mk("sewer", 3))).map(spot);
  const both = books(DF.hubBooks([...mk("cave", 3), ...mk("sewer", 3)])).map(spot);
  // the other two of the rank, and a gate of another rank, each on a board of its own set
  const boards = ["cave", "sewer", "wood", "station"].map((g) => books(DF.hubBooks(mk(g, 1))).map(spot)[0].y);
  const D = books(DF.hubBooks(mk("flats", 1))).map(spot)[0];
  // a gate under another rank (a damaged record) has no book
  const odd = DF.hubBooks([rec("cave", "mage", T0, { rank: "D" }), rec("flats", "mage", T0 + 1, { rank: "E" })]).n;
  const c = {
    cave: cave.length === 3 && cave.every((o) => inE(o) && o.y === 1.75 && o.clear),
    sewer: sewer.length === 3 && sewer.every((o) => inE(o) && o.y === 2.55 && o.clear),
    both: both.length === 6 && both.filter((o) => o.y === 1.75).length === 3 && both.filter((o) => o.y === 2.55).length === 3 && both.every(inE),
    four: JSON.stringify(boards) === JSON.stringify([1.75, 2.55, 0.95, 0.12]),
    rank: D.rank === "D" && D.y === 1.75, odd: odd === 0,
  };
  return { pass: Object.values(c).every(Boolean), c, boards };`),
  bstep("books fill eye level first, and a book keeps its place", `
  DF.runsDrop(); DF.runsAdd(rec("cave", "tanker", T0));
  const one = DF.hubBooks(DF.runsAll()), again = DF.hubBooks(DF.runsAll()), o = spot(books(one)[0]);
  DF.runsAdd(rec("cave", "mage", T0 + 60000));
  const two = DF.hubBooks(DF.runsAll());
  DF.runsDrop();
  const c = {
    eye: one.n === 1 && o.y === 1.75 && o.bay === 0 && o.lo < 0.2,
    twice: same(one.pos, again.pos) && same(one.col, again.col),
    kept: two.n === 2 && same(one.pos, two.pos.subarray(0, one.pos.length)) && same(one.col, two.col.subarray(0, one.col.length)),
  };
  // left to right as the reader facing the set reads it, from its left end:
  // E's is the door's end (z -28), S's the far end (z -33), C's at x -7
  const first = {};
  for (const [g, gate] of [["E", "cave"], ["S", "spire"], ["C", "rime"]]) {
    const bs = books(DF.hubBooks([0, 1, 2].map((i) => rec(gate, "fighter", T0 + i * 60000)))), sp = bs.map(spot), zs = bs[0].map((v) => v[2]);
    // the first book's outer edge: E's toward +z, S's toward -z, C's toward -x
    first[g] = g === "E" ? Math.max(...zs) : g === "S" ? Math.min(...zs) : Math.min(...bs[0].map((v) => v[0]));
    c["ltr" + g] = sp.length === 3 && sp.every((o) => o.rank === g && o.y === 1.75 && o.bay === 0) && sp[0].hi <= sp[1].lo && sp[1].hi <= sp[2].lo && sp[0].lo < 0.2;
  }
  c.ends = first.E > -28.2 && first.E < -28 && first.S < -32.8 && first.S > -33 && first.C < -6.8 && first.C > -7;
  c.store = DF.runsAll().length === 0;
  return { pass: Object.values(c).every(Boolean), c, first };`),
  bstep("a book takes its class's binding colour", `
  // A book's spine as drawn (the bytes squared) is its class's binding
  // (DF.bookBinding of the class's colour) darkened by 0.8 to 1, the same in
  // each channel; tone gives that darkening m, the spine's colour and ok.
  const C = DF.CLASSES, ids = Object.keys(C), bind = Object.fromEntries(ids.map((id) => [id, DF.bookBinding(C[id].col)]));
  const tone = (b, k, ref) => {
    const per = b.col.length / b.n; let best = null, lum = -1, glow = 0;
    for (let i = k * per; i < (k + 1) * per; i += 4) { const d = [0, 1, 2].map((j) => (b.col[i + j] / 255) ** 2), l = d[0] + d[1] + d[2]; glow = Math.max(glow, b.col[i + 3]); if (l > lum) { lum = l; best = d; } }
    const m = Math.max(...best) / Math.max(...ref);
    return { m, d: best, ok: glow === 0 && m >= 0.8 - 0.01 && m <= 1 + 1e-6 && best.every((v, j) => Math.abs(Math.sqrt(v) - Math.sqrt(ref[j] * m)) <= 2 / 255) };
  };
  // how far apart two colours look: in the bytes' own (square-root) space
  const far = (a, b) => Math.hypot(...[0, 1, 2].map((j) => Math.sqrt(a[j]) - Math.sqrt(b[j])));
  // the spread between a colour's strongest and weakest channel, as a share of the strongest
  const spread = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
  const c = {}, out = {};
  const two = DF.hubBooks([rec("cave", "mage", T0), rec("sewer", "fighter", T0 + 60000)]);
  c.mage = tone(two, 0, bind.mage).ok; c.fighter = tone(two, 1, bind.fighter).ok;
  // 40 books of each class: every one within the darkening of its binding,
  // and the least and the most darkened each nearer its own class's binding
  // than any other class's
  c.all = true; c.nearest = true; c.extremes = true;
  for (const id of ids) {
    const b = DF.hubBooks(Array.from({ length: 40 }, (_, i) => rec(["cave", "sewer", "wood", "station"][i % 4], id, T0 + i * 977))), ts = Array.from({ length: b.n }, (_, k) => tone(b, k, bind[id]));
    if (b.n !== 40 || !ts.every((t) => t.ok)) c.all = false;
    const lo = ts.reduce((a, t) => (t.m < a.m ? t : a)), hi = ts.reduce((a, t) => (t.m > a.m ? t : a));
    if (!(lo.m < 0.84 && hi.m > 0.96)) c.extremes = false;
    for (const t of [lo, hi]) { const near = ids.reduce((a, o) => (far(t.d, bind[o]) < far(t.d, bind[a]) ? o : a)); if (near !== id) { c.nearest = false; out[id] = near; } }
  }
  // deeper than the class's own colour: more saturated, its strongest channel 0.45 to 0.6
  c.saturated = ids.every((id) => spread(bind[id]) > spread(C[id].col));
  c.deep = ids.every((id) => Math.max(...bind[id]) >= 0.45 && Math.max(...bind[id]) <= 0.6);
  // the nearest two bindings of any two classes, for the record
  let near2 = null;
  for (const a of ids) for (const b of ids) if (a < b) { const d = far(bind[a], bind[b]); if (!near2 || d < near2[2]) near2 = [a, b, +d.toFixed(3)]; }
  return { pass: Object.values(c).every(Boolean), c, out, near2, bind: Object.fromEntries(ids.map((id) => [id, bind[id].map((v) => +v.toFixed(3))])) };`),
  bstep("a full board shows its newest records", `
  // an hour apart; more than the store keeps, so given to hubBooks directly
  const many = (g, n, d = 0) => Array.from({ length: n }, (_, i) => rec(g, CL[i % CL.length], T0 + i * 3600000 + d));
  const ORDER = [1.75, 2.55, 0.95, 0.12];
  // eye level first, the left bay before the right, left to right in a bay, none over another
  const inOrder = (sp) => sp.every((q, k) => { if (!k) return true; const p = sp[k - 1], a = ORDER.indexOf(p.y) * 2 + p.bay, b = ORDER.indexOf(q.y) * 2 + q.bay; return b > a || (b === a && q.lo >= p.hi); });
  // a book told from the others by its size and colour, which come from its record's at
  const ident = (b) => books(b).map((v, k) => { const o = spot(v), per = b.col.length / b.n;
    return [(o.u1 - o.u0).toFixed(3), (o.y1 - o.y0).toFixed(3), ...b.col.subarray(k * per, k * per + 4)].join(":"); });
  const keyOf = (r) => ident(DF.hubBooks([r]))[0];
  // what the code places of 64 records an hour apart: 18 on the cave's board (a side set, 5 m) and
  // 26 on the rime hollow's (a back set, 7 m). A board's count depends on the widths of the records
  // it shows, so it is exact for these records only: 200 of them show 17 and 24
  const CAVE = 18, RIME = 26;
  const out = {}, c = {};
  for (const [g, cap] of [["cave", CAVE], ["rime", RIME]]) {
    const list = many(g, 64), a = DF.hubBooks(list), sp = books(a).map(spot);
    out[g] = a.n;
    // a board holds exactly its capacity, and no more for another record on top
    c["cap" + g] = a.n === cap && DF.hubBooks([...list, rec(g, "mage", T0 + 64 * 3600000)]).n === cap && DF.hubBooks(many(g, 200)).n < 200;
    c["twice" + g] = same(a.pos, DF.hubBooks(list).pos) && same(a.col, DF.hubBooks(list).col);
    c["in" + g] = sp.every((o) => o && o.rank === DF.gateDef(g).rank && o.y === 1.75 && o.clear);
    c["order" + g] = inOrder(sp);
    c["every" + g] = [0, 1].every((bay) => sp.some((o) => o.bay === bay));
    // the books shown are the newest cap records, oldest first: the same arrays as a store of just those
    const last = DF.hubBooks(list.slice(64 - cap));
    c["newest" + g] = same(a.pos, last.pos) && same(a.col, last.col) && JSON.stringify(ident(a)) === JSON.stringify(list.slice(64 - cap).map(keyOf));
    // one more old record does not fit and is the one left out
    c["older" + g] = same(DF.hubBooks(list.slice(64 - cap - 1)).pos, last.pos);
  }
  // a full cave board: 64 records, then one more
  const L64 = many("cave", 64), L65 = [...L64, rec("cave", "mage", T0 + 64 * 3600000)];
  const k64 = ident(DF.hubBooks(L64)), k65 = ident(DF.hubBooks(L65)), ks = L65.map(keyOf);
  c.distinct = new Set(ks).size === 65;
  c.newest64 = JSON.stringify(k64) === JSON.stringify(ks.slice(64 - CAVE, 64));
  // the newest has its book and the oldest shown one has none; the board still holds CAVE
  c.shift = k65.length === CAVE && JSON.stringify(k65) === JSON.stringify(ks.slice(65 - CAVE, 65)) && k65[CAVE - 1] === ks[64] && !k65.includes(ks[64 - CAVE]) && k64[0] === ks[64 - CAVE];
  // the sewer's board is not touched by the cave's records, full or not
  const sew = many("sewer", 5, 7), spots = (l) => books(DF.hubBooks(l)).map(spot).filter((o) => o.y === 2.55).map((o) => [o.u0, o.u1].join());
  c.sewer = spots(sew).length === 5 && JSON.stringify(spots([...many("cave", 200), ...sew])) === JSON.stringify(spots(sew)) &&
    JSON.stringify(spots([...L65, ...sew])) === JSON.stringify(spots(sew));
  // a full cave board puts nothing on the sewer's, and the sewer one more
  const mix = DF.hubBooks([...L64, rec("sewer", "mage", T0 - 1)]);
  c.mix = mix.n === CAVE + 1 && books(mix).map(spot).filter((o) => o.rank === "E" && o.y === 2.55).length === 1;
  // C's back set is longer than E's side set
  c.longer = RIME > CAVE;
  return { pass: Object.values(c).every(Boolean), c, out };`),
  bstep("a record the game does not know has no book", `
  let threw = null, n = -1, one = -1;
  try {
    n = DF.hubBooks([rec("Z", "mage", T0), rec("cave", "nobody", T0 + 1), rec("Z", "nobody", T0 + 2), rec("cave", "constructor", T0 + 3), rec("toString", "mage", T0 + 4), rec("cave", "__proto__", T0 + 5)]).n;
    one = DF.hubBooks([rec("Z", "nobody", T0), rec("cave", "mage", T0 + 1)]).n;
    // and through the store, entering the hall
    DF.runsDrop(); DF.runsAdd(rec("Z", "nobody", T0)); DF.enterHub();
  } catch (e) { threw = e.message; }
  DF.runsDrop(); DF.enterHub();
  const empty = DF.hubBooks([]);
  const c = { none: n === 0, one: one === 1, threw: threw === null, empty: empty.n === 0 && empty.pos.length === 0 && empty.col.length === 0, store: DF.runsAll().length === 0 };
  return { pass: Object.values(c).every(Boolean), c, threw };`),
  bstep("the hall's own mesh does not know the books", `
  DF.runsDrop(); DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const n0 = G.world.pos.length, s0 = DF.coopWorldSum(G.world);
  // 33 of the 50 are the cave's and 17 the sewer's: the cave's board shows its newest 18 of 33 and the sewer's 16 of 17
  for (let i = 0; i < 50; i++) DF.runsAdd(rec(i % 3 ? "cave" : "sewer", CL[i % CL.length], T0 + i * 60000));
  DF.enterHub(); G.manual = true;
  const w = G.world, b = DF.hubBooks(DF.runsAll()), h = DF.genHub();
  await frame();
  const tris = DF.R.stats.tris;
  DF.runsDrop(); DF.enterHub(); G.manual = true;
  await frame();
  const bare = DF.R.stats.tris;
  const c = {
    len: w.pos.length === n0, sum: DF.coopWorldSum(w) === s0,
    genHub: same(w.pos, h.pos) && same(w.col, h.col),
    drawn: b.n === 34 && tris === w.pos.length / 9 + b.pos.length / 9,
    bare: bare === G.world.pos.length / 9,
  };
  return { pass: Object.values(c).every(Boolean), c, tris, bare, books: b.n };`, true),
  bstep("the shelves are redrawn on every visit", `
  DF.runsDrop(); for (let i = 0; i < 5; i++) DF.runsAdd(rec("cave", CL[i], T0 + i * 60000));
  DF.enterHub(); DF.show("play"); G.manual = true;
  await frame(); const t0 = DF.R.stats.tris;
  DF.runsAdd(rec("sewer", "ranger", T0 + 10 * 60000));
  DF.enterHub(); G.manual = true;
  await frame(); const t1 = DF.R.stats.tris, per = DF.hubBooks([rec("cave", "mage", T0)]).pos.length / 9;
  DF.runsDrop(); DF.enterHub(); G.manual = true;
  return { pass: per > 0 && t1 - t0 === per, t0, t1, per };`, true),
  bstep("a run just cleared is in the store and the upload on arrival", `
  // what the hall uploads: the last call of R.setWorld
  const was = DF.R.setWorld, up = [];
  DF.R.setWorld = (...a) => { up.push(a); return was(...a); };
  const cleared = JSON.parse(JSON.stringify(DF.CLEARED)), out = {};
  // the upload holds the hall's mesh as genHub made it, then the books of
  // every record in the store, and the frame draws them all
  const arrived = async (cls) => { const last = up[up.length - 1], w = G.world, all = DF.runsAll(), b = DF.hubBooks(all), sp = books(b).map(spot);
    await frame();
    return { hub: G.zone === "hub", n: all.length, cls: all[0] && all[0].cls === cls, coop: all[0] && all[0].coop, books: b.n, gate: all[0] && all[0].gate === "cave" && sp.length === 1 && sp[0].rank === "E" && sp[0].y === 1.75,
      up: !!last && last[0].length === w.pos.length + b.pos.length && same(last[0].subarray(0, w.pos.length), w.pos) && same(last[0].subarray(w.pos.length), b.pos) &&
        last[1].length === w.col.length + b.col.length && same(last[1].subarray(w.col.length), b.col),
      drawn: DF.R.stats.tris === (w.pos.length + b.pos.length) / 9 };
  };
  try {
    // alone: cave E, the Warden killed, back by the pause screen's Return to base, which asks nothing over a dead boss
    DF.runsDrop(); DF.setClass("mage"); DF.enterCave("cave", 99); G.manual = true; G.state = "play";
    DF.kill(G.enemies.find((e) => e.def.boss));
    DF.show("pause"); document.getElementById("btnBase").click();
    out.solo = await arrived("mage");
    out.solo.asked = G.state === "abandon";
    // for two: the co-op hall into cave E, the other player kills the Warden,
    // and both come back through the gate over it
    if (DF.coopSolo) {
      DF.runsDrop(); DF.setClass("fighter");
      const r = DF.coopSolo({ hub: true, seed: 99, ping: 50, mate: "idle", save: true }), h = r.host;
      DF.show("play"); G.manual = true;
      const q = G.world.portals.find((o) => o.gate === "cave"), p = G.player, f = DF.portalFront(q, 2.5), o = DF.portalFront(q, -0.75), fwd = DF.BIND.fwd;
      p.x = f.x; p.z = f.z; p.state = "free"; p.yaw = cam.yaw = q.yaw + Math.PI; cam.px = f.x; cam.pz = f.z;
      DF.keys[fwd] = true;
      r.step(4, () => { if (G.ask) DF.gateAnswer(true); if (G.trans || G.zone !== "hub" || Math.hypot(G.player.x - o.x, G.player.z - o.z) < 0.8) DF.keys[fwd] = false; if (G.zone === "cave" && !G.trans) return false; });
      DF.keys[fwd] = false;
      out.went = G.zone === "cave";
      r.step(0.5);
      const boss = [...h.S.byId.values()].find((e) => e.def.boss);
      let seq = 5000;
      for (let i = 0; i < 10 && !boss.dead; i++) h.recv(2, h.wire.eventEncode(["hit", ++seq, boss.id, 500, 0, 1, "melee", boss.x, boss.z, boss.state, boss.an]));
      r.step(2);
      out.dead = G.bossDead;
      G.player.x = G.gate.x; G.player.z = G.gate.z;
      r.step(3, () => (G.zone === "hub" && !G.trans ? false : undefined));
      out.two = await arrived("fighter");
      DF.coopEnd("left");
    } else out.two = { skipped: "a release build has no fake link" };
  } finally { DF.R.setWorld = was; }
  DF.runsDrop(); DF.resetCleared();
  for (const id in cleared) for (const g of cleared[id]) DF.clearGate(g, id);
  DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  // a run's record holds its gate id and rank, and has its book on the gate's board
  const ok = (o) => o.hub && o.n === 1 && o.cls && o.books === 1 && o.gate && o.up && o.drawn;
  const c = { solo: ok(out.solo) && !out.solo.asked && out.solo.coop === false, two: !!out.two.skipped || (out.went && out.dead && ok(out.two) && out.two.coop === true), store: DF.runsAll().length === 0 };
  return { pass: Object.values(c).every(Boolean), c, out };`, true),
  // shots: E with 23 and D with 6 from the room's middle facing the left
  // wall; S with a dozen from in front of the table; then the same as the
  // first with no records. The last empties the store.
  shelfShot("t35-books", [["cave", 23], ["sewer", 6]], 0, -31, -Math.PI / 2, 0.15),
  shelfShot("t35-books-s", [["spire", 12]], 2, -30.5, Math.PI / 2, 0.15),
  {
    ...bstep("t35-books-classes", `
  // two books of each of the nine classes, side by side on the cave's board
  // (eye level; a full board shows its newest, so the oldest has no book), in
  // CLASSES' order; seen over the player's head
  const ids = Object.keys(DF.CLASSES); DF.runsDrop();
  ids.forEach((id, i) => [0, 1].forEach((j) => DF.runsAdd(rec("cave", id, T0 + (i * 2 + j) * 5400000))));
  DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const p = G.player, yaw = -Math.PI / 2; p.x = -4; p.z = -30.5; p.yaw = yaw; cam.yaw = yaw; cam.pitch = 0.35; cam.px = p.x; cam.pz = p.z; cam.cd = 5.6;
  const sp = books(DF.hubBooks(DF.runsAll())).map(spot);
  // the board holds seventeen of the eighteen, and a full board takes no more
  const eye = sp.filter((o) => o.y === 1.75).length;
  return { pass: ids.length === 9 && sp.length === eye && sp.every((o) => o.rank === "E" && o.y === 1.75) && eye >= 16 && eye < 2 * ids.length, books: sp.length, eye };`),
    wait: 700,
    shot: "t35-books-classes",
  },
  shelfShot("t35-books-none", [], 0, -31, -Math.PI / 2, 0.15),
  // ---- the lectern: standing at it and pressing Interact opens the ledger ----
  lstep("the lectern is read like a plaque", `
  DF.runsDrop(); DF.resetCleared(); DF.setClass("fighter"); DF.enterHub();
  for (let i = 0; i < 2; i++) DF.runsAdd(rec("cave", CL[i], T0 + i * 60000));
  const w = G.world, c = {}, text = () => key() + " Read the ledger";
  // 2 m in front of it facing it (south), then 2.5 m and turned 1.1 rad: it reads
  let p = stand(0, -31, Math.PI);
  c.at = DF.lecternAt() === w.lectern && pr() === text() && kbd() === key();
  stand(0, -30.5, Math.PI + 1.1); c.edge = DF.lecternAt() === w.lectern && pr() === text();
  // 3 m away, or facing north, or turned 1.3 rad off it: it does not
  stand(0, -30, Math.PI); c.far = DF.lecternAt() === null && !/ledger/.test(pr());
  stand(0, -31, 0); c.north = DF.lecternAt() === null && !/ledger/.test(pr());
  stand(0, -31, Math.PI - 1.3); c.turned = DF.lecternAt() === null && !/ledger/.test(pr());
  // not while the player is not free
  p = stand(0, -31, Math.PI); p.state = "attack"; DF.HUD.update(1 / 60); c.busy = !/ledger/.test(pr()); p.state = "free";
  // it is not a plaque: the plaques are the three as before
  c.plaques = w.plaques.length === 3 && !w.plaques.includes(w.lectern) && DF.plaqueAt() === null && w.plaques.every((q) => q.cls);
  // nothing elsewhere in the hall or in a cave
  stand(0, -10, Math.PI); c.hall = DF.lecternAt() === null;
  // Interact opens it, the screen shows after a frame and the player stays put
  p = stand(0, -31, Math.PI); press(); const x0 = p.x, z0 = p.z;
  c.open = G.state === "ledger"; await frame(); c.up = up() && quiet() && p.state === "free" && !$("hud").classList.contains("show") && rows().length === 2;
  // its Back, once the guard is past, is play in the same spot
  await ready(); $("btnLedgerBack").click(); await frame();
  c.back = G.state === "play" && !up() && G.zone === "hub" && Math.hypot(p.x - x0, p.z - z0) < 1e-6 && Math.hypot(p.x, p.z + 31) < 0.05 && $("hud").classList.contains("show");
  DF.ledgerOpen(); c.direct = G.state === "ledger"; await frame(); c.direct = c.direct && up(); await ready(); $("btnLedgerBack").click(); await frame();
  DF.enterCave("cave", 99); G.manual = true; const cp = G.player; cam.yaw = cp.yaw; c.cave = DF.lecternAt() === null;
  DF.runsDrop(); DF.enterHub(); G.manual = true;
  return { pass: Object.values(c).every(Boolean), c, pr: pr() };`),
  lstep("the plaques still read as plaques", `
  DF.runsDrop(); DF.enterHub(); const c = {}, q = G.world.plaques[0], f = DF.plaqueFront(q, 1.6);
  const p = stand(f.x, f.z, q.yaw + Math.PI);
  c.prompt = pr() === key() + " Inspect" && DF.lecternAt() === null && DF.plaqueAt() === q;
  press(); DF.sim(0.6);
  c.open = p.state === "inspect" && !!G.insp && G.insp.q === q && G.state === "play" && !up();
  DF.closePlaque(true); DF.sim(0.1);
  c.shut = p.state === "free" && G.insp === null && G.state === "play";
  return { pass: Object.values(c).every(Boolean), c, pr: pr() };`),
  lstep("it works on a controller and a phone", `
  DF.runsDrop(); for (let i = 0; i < 12; i++) DF.runsAdd(rec(i % 3 ? "cave" : "sewer", CL[i % CL.length], T0 + i * 60000));
  DF.enterHub(); const c = {}, out = {};
  ${PADS}
  try {
    // with a pad in use the prompt names its button, and that button (RB: Interact shares the attack button) opens the ledger
    // (a pad turns active on a press; this one is connected and set in use)
    stand(0, -31, Math.PI); pad(-1); DF.PAD.setActive(true); DF.HUD.update(1 / 60);
    const A = DF.actKey("interact");
    c.pad = DF.PAD.active === true && A !== DF.keyName(DF.BIND.interact) && kbd() === A && pr() === A + " Read the ledger";
    pad(0); DF.sim(1 / 60); c.notA = G.state === "play"; pad(-1); DF.sim(2 / 60);
    pad(5); DF.sim(1 / 60); c.a = G.state === "ledger"; await frame(); pad(5); pad(-1); await frame();
    c.a = c.a && up() && quiet();
    await ready(); pad(1); pad(-1); await frame(); c.b = G.state === "play" && !up();
  } finally { unpad(); }
  if (DF.TOUCH.on) {
    // under touch it reads TAP and the text, all inside its box
    stand(0, -31, Math.PI); await frame(); DF.HUD.update(1 / 60);
    const e = $("prompt"), b = e.getBoundingClientRect(), L = DF.TOUCH.layout.prompt, rg = document.createRange(); rg.selectNodeContents(e);
    // one line: every piece (the key's box and the words) beside the first, not under it
    const t = rg.getBoundingClientRect(), rs = [...rg.getClientRects()], lines = rs.every((r) => r.top < rs[0].bottom && r.bottom > rs[0].top) ? 1 : 2;
    out.box = [L.x, L.y, L.w, L.h].map(Math.round); out.text = [t.left, t.top, t.right, t.bottom].map(Math.round);
    out.font = e.style.fontSize || "20px";
    c.tap = kbd() === "TAP" && pr() === "TAP Read the ledger";
    c.fits = Math.abs(b.left - L.x) < 1 && Math.abs(b.top - L.y) < 1 && Math.abs(b.width - L.w) < 1 && Math.abs(b.height - L.h) < 1 &&
      t.left >= b.left && t.right <= b.right && t.top >= b.top && t.bottom <= b.bottom && lines === 1 && e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight;
    // A real tap on it opens the ledger, which is up under the finger before
    // it lifts: whatever lies there (a row, or the empty ledger's Back) takes
    // nothing from that tap, however long the finger stays down (hold, in
    // ms, past the ledger's 350 ms guard). With then, a second, separate tap
    // on a row picks it and one on Back closes the ledger.
    let id = 50;
    const tapAt = async (e) => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, k = id++, hit = document.elementFromPoint(x, y);
      await __touch("touchStart", [{ id: k, x, y }]); await __touch("touchEnd", [{ id: k, x, y }]); await sleep(150); await frame();
      return !!hit && e.contains(hit); };
    const tapOpen = async (n, at = 0.5, hold = 0, then = false) => {
      DF.runsDrop(); for (let i = 0; i < n; i++) DF.runsAdd(rec(i % 3 ? "cave" : "sewer", CL[i % CL.length], T0 + i * 60000));
      DF.enterHub(); stand(0, -31, Math.PI); await frame();
      const L = DF.TOUCH.layout.prompt, x = L.x + L.w / 2, y = L.y + L.h * at, k = id++;
      await __touch("touchStart", [{ id: k, x, y }]); await frame(); DF.sim(1 / 60); await frame();
      const shown = up(), u = document.elementFromPoint(x, y);
      if (hold) await sleep(hold);
      await __touch("touchEnd", [{ id: k, x, y }]); await sleep(150); await frame();
      const o = { shown, open: G.state === "ledger" && up(), quiet: quiet(), under: u && (u.closest("button") ? u.closest("button").id || u.closest("button").className : u.id || u.className) };
      if (then) {
        await ready();
        if (n) { const r = rows()[1], i = +r.dataset.i; o.rowHit = await tapAt(r); o.pick = G.state === "ledger" && DF.LG.sel === DF.runsAll()[i] && DF.LG.one === true; }
        o.backHit = await tapAt($("btnLedgerBack")); o.closed = G.state === "play" && !up();
        if (G.state === "ledger") { await ready(); DF.ledgerClose(); await frame(); }
      } else { await ready(); DF.ledgerClose(); await frame(); }
      return o;
    };
    // in its middle with a list, in its middle and high in it (where, on the
    // smallest phone, the empty ledger's Back lies) with none; then held
    // 420 ms high in it, with none and with a list, and the taps after
    out.rows = await tapOpen(12); out.none = await tapOpen(0); out.high = await tapOpen(0, 0.2);
    out.slowNone = await tapOpen(0, 0.2, 420, true); out.slowRows = await tapOpen(12, 0.2, 420, true);
    c.tapRows = out.rows.shown && out.rows.open && out.rows.quiet;
    c.tapNone = out.none.shown && out.none.open && out.none.quiet && out.high.shown && out.high.open && out.high.quiet;
    c.slowNone = out.slowNone.shown && out.slowNone.open && out.slowNone.quiet && out.slowNone.backHit && out.slowNone.closed;
    c.slowRows = out.slowRows.shown && out.slowRows.open && out.slowRows.quiet && out.slowRows.rowHit && out.slowRows.pick && out.slowRows.backHit && out.slowRows.closed;
  } else {
    c.touch = "a desktop page";
    // A mouse opens it only with Interact bound to a button. Bound to the
    // left one, a press held across the opening (on the canvas, where a row
    // will lie) and let go 420 ms later, past the guard, over that row takes
    // nothing; a normal click there after picks it, and one on Back closes.
    const bound = DF.BIND.interact;
    try {
      DF.runsDrop(); for (let i = 0; i < 12; i++) DF.runsAdd(rec(i % 3 ? "cave" : "sewer", CL[i % CL.length], T0 + i * 60000));
      DF.enterHub(); stand(0, -31, Math.PI); DF.ledgerOpen(); await frame();
      await ready(); const rb = rows()[3].getBoundingClientRect(), x = rb.left + rb.width / 2, y = rb.top + rb.height / 2, i3 = +rows()[3].dataset.i;
      out.rowAt = [Math.round(x), Math.round(y), G.state, up()];
      DF.ledgerClose(); await frame();
      DF.BIND.interact = "Mouse0"; stand(0, -31, Math.PI); await frame();
      const m = { onCanvas: document.elementFromPoint(x, y) === cv };
      await __mouseDown(x, y); DF.sim(1 / 60); await frame();
      m.shown = G.state === "ledger" && up(); m.over = !!document.elementFromPoint(x, y).closest(".lg-row");
      await sleep(420); await __mouseUp(x, y); await sleep(50); await frame();
      m.quiet = G.state === "ledger" && up() && quiet();
      await __click(x, y); await frame(); m.pick = G.state === "ledger" && DF.LG.sel === DF.runsAll()[i3];
      const bb = $("btnLedgerBack").getBoundingClientRect(); await __click(bb.left + bb.width / 2, bb.top + bb.height / 2); await frame();
      m.closed = G.state === "play" && !up();
      out.mouse = m;
      c.mouse = Object.values(m).every(Boolean);
    } finally { DF.BIND.interact = bound; DF.keys.Mouse0 = false; if (G.state === "ledger") { await ready(); DF.ledgerClose(); } }
  }
  DF.runsDrop(); DF.enterHub(); G.manual = true;
  return { pass: Object.values(c).every((v) => v === true || v === "a desktop page"), c, out };`),
  lstep("both players can read their own", `
  if (!DF.coopSolo) return { pass: true, skipped: "a release build has no fake link" };
  DF.runsDrop(); for (let i = 0; i < 3; i++) DF.runsAdd(rec("cave", CL[i], T0 + i * 60000));
  DF.setClass("fighter"); const c = {};
  try {
    const r = DF.coopSolo({ hub: true, ping: 50, mate: "idle" }), h = r.host;
    const p = stand(0, -31, Math.PI); r.step(0.2);
    c.hall = G.zone === "hub" && !!DF.net() && DF.net().mates.length === 1;
    press(r.step); c.open = G.state === "ledger"; await frame(); c.up = up() && quiet() && rows().length === 3;
    // the other player is in the hall, and the world runs on under the ledger
    const m = h.S.px.get(2); c.mate = !!m && m.here === true && DF.net().mates.length === 1;
    const t0 = G.t; G.manual = false; await frame(); await frame(); await frame(); G.manual = true;
    c.runs = G.t > t0 && G.state === "ledger" && up();
    const t1 = G.t; r.step(1); c.step = G.t > t1 + 0.9 && G.state === "ledger" && p.state === "free";
    await ready(); $("btnLedgerBack").click(); await frame(); c.back = G.state === "play" && !up() && G.zone === "hub";
  } finally { DF.coopEnd("left"); }
  DF.runsDrop(); DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("the pair's trip closes an open ledger", `
  if (!DF.coopSolo) return { pass: true, skipped: "a release build has no fake link" };
  DF.runsDrop(); DF.runsAdd(rec("cave", "mage", T0)); DF.setClass("fighter"); const c = {};
  try {
    // this page is the friend; the host's page asks for the trip
    const r = DF.coopSolo({ hub: true, pid: 2, ping: 50 });
    stand(0, -31, Math.PI); r.step(0.2);
    press(r.step); await frame(); c.open = G.state === "ledger" && up();
    r.mateAsk("travel", "cave", 99);
    r.step(4, () => (G.zone === "cave" && !G.trans ? false : undefined));
    // the world swap itself has closed it, before any frame
    c.swap = G.zone === "cave" && !G.trans && G.state === "play" && !up() && document.querySelectorAll(".scr.show").length === 0 && $("hud").classList.contains("show") && !!DF.net();
    await frame(); c.play = G.state === "play" && !up() && G.zone === "cave";
  } finally { DF.coopEnd("left"); }
  DF.runsDrop(); DF.enterHub(); G.manual = true; DF.show("play");
  return { pass: Object.values(c).every(Boolean), c };`),
  lstep("the ledger shows the books' runs", `
  DF.runsDrop(); [["cave", "mage"], ["sewer", "ranger"], ["cave", "tanker"]].forEach(([g, cls], i) => DF.runsAdd(rec(g, cls, T0 + i * 60000)));
  DF.enterHub(); const all = DF.runsAll(), books = DF.hubBooks(all).n;
  stand(0, -31, Math.PI); press(); await frame();
  const rs = rows(), c = { books: books === 3, open: G.state === "ledger" && up(),
    rows: rs.length === 3 && JSON.stringify(rs.map((r) => all[+r.dataset.i].cls)) === JSON.stringify(["tanker", "ranger", "mage"]) };
  await ready(); DF.ledgerClose(); await frame(); c.back = G.state === "play";
  DF.runsDrop(); DF.enterHub(); G.manual = true;
  return { pass: Object.values(c).every(Boolean), c };`),
  // the prompt at the lectern, with a few books on the shelves; turned 0.4 rad
  // off it, so the player's body does not hide it
  lstep("t35-lectern", `
  DF.runsDrop(); for (let i = 0; i < 9; i++) DF.runsAdd(rec(i % 3 ? "cave" : "sewer", CL[i % CL.length], T0 + i * 5400000));
  DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); stand(0, -30.9, Math.PI + 0.4);
  return { pass: DF.lecternAt() === G.world.lectern && /Read the ledger/.test(pr()), pr: pr() };`, { wait: 700, shot: "t35-lectern" }),
  bstep("the store is left empty", `DF.runsDrop(); DF.enterHub(); return { pass: DF.runsAll().length === 0 };`),
];
