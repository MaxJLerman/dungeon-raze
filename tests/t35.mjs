// The library off the hall: the door, the corridor and the room, their field
// and ceilings, the furniture, the lights, the labels and the camera in the
// doors. Run with:
//   node build.mjs && SCRIPT=$PWD/tests/t35.mjs node test.mjs hub
// Every step returns an object with a boolean `pass`. Look at the hall's
// shots from tests/t9.mjs for how it looks.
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
export default [
  step("the library is in the hall's world", `
  DF.resetCleared();
  const w = DF.genHub(), f = (x, z) => w.fieldAt(x, z), S = DF.hubShelves(), L = DF.LIB;
  const mid = (s) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
  const len = (s) => Math.max(s.x1 - s.x0, s.z1 - s.z0), deep = (s) => Math.min(s.x1 - s.x0, s.z1 - s.z0);
  // a set faces the room's middle
  const faces = (s) => { const [x, z] = mid(s); return s.fx * (0 - x) + s.fz * (-33 - z) > 0 && Math.hypot(s.fx, s.fz) === 1; };
  const lab = w.labels || [], P = w.portals;
  const letter = (s, i) => { const l = lab[i + 1], [x, z] = mid(s);
    return !!l && l.text === s.grade && l.grade === s.grade && l.range === 14 && l.y === 3.85 &&
      Math.abs(l.x - (x + s.fx * (0.5 + 0.3))) < 1e-9 && Math.abs(l.z - (z + s.fz * (0.5 + 0.3))) < 1e-9; };
  const c = {
    grid: w.minZ === -42 && w.H === 62 && w.minX === -18 && w.W === 36,
    lib: L.door === 2 && L.hall === -17 && L.room === -27 && L.back === -39 && L.side === 8 && L.doorTop === 4 && L.ceil === 4.6,
    // (0, -22) is beside the corridor's brazier, 1.4 m off the middle with a
    // body of radius 0.8: the field there is 0.6
    open: f(0, -20) > 1.5 && f(0, -24) > 1.5 && f(0, -22) > 0.5 && f(-1, -22) > 0.9 && f(0, -30) > 1.5 && f(0, -17) > 0.9 && f(0, -27) > 0.9,
    walls: f(3, -22) < 0 && f(9, -33) < 0 && f(0, -40) < 0 && f(-3, -22) < 0 && f(5, -18) < 0 && f(5, -26) < 0,
    hallWalls: f(16, 0) < 0 && f(0, 18) < 0 && f(5, -17.5) < 0 && f(0, 0) > 5,
    shelves: S.every((s) => f(...mid(s)) < 0),
    lectern: f(0, -33) < 0 && f(0, -32) >= 0.5 && f(0, -31) > 1,
    table: f(5, -30) < 0,
    ceil: w.ceilAt(0, 0) === 7 && w.ceilAt(0, -16.9) === 7 && w.ceilAt(0, -17) === 4 && w.ceilAt(0, -22) === 4 &&
      w.ceilAt(0, -26.9) === 4 && w.ceilAt(0, -27) === 4.6 && w.ceilAt(0, -33) === 4.6,
    lights: w.lights.length === 10 && w.lights.every((l) => [l.x, l.y, l.z, l.i, l.r, l.ph].every(Number.isFinite)),
    libLights: [[1.4, -22, 8], [3, -36, 10], [-3, -36, 10]].every(([x, z, r]) => w.lights.some((l) => l.x === x && l.z === z && l.r === r)) &&
      w.lights.some((l) => l.x === 0 && l.y === 2.2 && l.z === -33 && l.i === 1.8 && l.r === 9),
    // a halo for each brazier and nothing else: the hall's four and three more
    halos: w.halos.length === 7,
    // sight at a label's height: over the table and a brazier, not through a wall
    high: w.losHigh(0, -31, 6.7, -30.5) && !w.los(0, -31, 6.7, -30.5) && w.losHigh(0, -31, -3.5, -37.7) && !w.losHigh(0, -20, -6.7, -30.5) && !w.losHigh(0, -10, 6, -22),
    lecternAt: !!w.lectern && w.lectern.x === 0 && w.lectern.z === -33 && w.lectern.yaw === 0,
    door: lab.length === 7 && lab[0].text === "Library" && lab[0].x === 0 && lab[0].y === 4.5 && lab[0].z === -16.8 && lab[0].range === 16 && lab[0].grade === null,
    letters: S.length === 6 && S.every(letter),
    order: S.map((s) => s.grade).join("") === "EDCBAS",
    sizes: S.every((s) => deep(s) === 1 && len(s) === (s.fz ? 7 : 5) && faces(s)),
    where: S[0].x0 === -8 && S[0].z1 === -28 && S[1].z0 === -38 && S[2].x0 === -7 && S[2].x1 === 0 && S[3].x1 === 7 && S[4].x1 === 8 && S[4].z0 === -38 && S[5].z1 === -28 && S[2].z0 === -39,
    spawn: w.spawn.x === 0 && w.spawn.z === -10 && w.spawnYaw === 0,
    dummy: w.dummySpot.x === -5 && w.dummySpot.z === -1 && w.dummySpot.yaw === Math.PI,
    plaques: JSON.stringify(w.plaques) === JSON.stringify([["enforcer", -11], ["sapper", -7], ["riftwalker", -3]].map(([id, z]) => ({ id, cls: id, x: 14.85, z, yaw: -Math.PI / 2 }))),
    portals: P.length === 6 && P.every((q, i) => q.x === 11.5 - i * 4.6 && q.z === 16 && q.yaw === Math.PI && q.grade === "EDCBAS"[i] && q.open === (i === 0)),
  };
  return { pass: Object.values(c).every(Boolean), c };`),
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
    out[s.grade] = into(x + s.fx * 3, z + s.fz * 3, Math.atan2(-s.fx, -s.fz), () => gap([s.x0, s.z0, s.x1, s.z1]));
  }
  out.lectern = into(0, -30, Math.PI, () => Math.hypot(p.x, p.z + 33) - 0.5);
  out.table = into(1.8, -30, Math.PI / 2, () => gap(DF.LIB.table));
  // each walk reached its piece (the body's radius is 0.45) and none went into it
  return { pass: Object.values(out).every((g) => g > 0.3 && g < 0.6), out };`),
  step("both halls are the same shape", `
  DF.resetCleared();
  const tris = (w) => { const m = new Map(), v = w.pos; for (let i = 0; i < v.length; i += 9) { const k = Array.from(v.subarray(i, i + 9), (n) => n.toFixed(3)).join(","); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const solo = DF.genHub(), co = DF.genHub(true), co2 = DF.genHub(true);
  // with E cleared the solo hall's D is open: only D's frame may differ
  DF.clearGrade("E", "fighter"); const open = DF.genHub(); DF.resetCleared();
  const A = tris(open), B = tris(co), odd = [];
  for (const [k, n] of A) if ((B.get(k) || 0) !== n) odd.push(k);
  for (const [k, n] of B) if ((A.get(k) || 0) !== n) odd.push(k);
  const D = co.portals[1], inD = (k) => { const v = k.split(",").map(Number); for (let i = 0; i < 9; i += 3) if (Math.abs(v[i] - D.x) > 2.3 || v[i + 2] < 14.5) return false; return true; };
  const c = { fresh: same(solo.pos, co.pos), twice: same(co.pos, co2.pos), dOnly: odd.length > 0 && odd.every(inD), lib: co.labels.length === 7 && !!co.lectern };
  return { pass: Object.values(c).every(Boolean), c, odd: odd.length };`),
  step("the labels show where they should", `
  ${look} DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const letters = ${JSON.stringify(LETTERS)}, c = {};
  look(0, -10, Math.PI); const start = shown();
  c.door = start.includes("Library") && !letters.some((t) => start.includes(t));
  // nowhere in the hall shows a letter, whichever way the player faces
  let hall = [];
  for (const [x, z] of [[0, -16], [-1.5, -16.4], [1.5, -16.4], [0, -12], [0, 0]]) for (const yaw of [Math.PI, Math.PI * 0.85, -Math.PI * 0.85]) { look(x, z, yaw, 0.1); hall = hall.concat(shown()); }
  c.hall = !letters.some((t) => hall.includes(t));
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
  // only E open: E lit, the rest sealed
  const seen = {};
  for (const yaw of [Math.PI / 2, -Math.PI / 2, Math.PI]) { look(0, -31, yaw); for (const t of letters) { const d = label(t); if (d) seen[t] = d.classList.contains("sealed"); } }
  c.sealed = letters.every((t) => seen[t] === (t !== "E"));
  // a cleared E opens D, and D's letter with it
  DF.clearGrade("E", "fighter"); DF.enterHub(); G.manual = true; look(0, -31, -Math.PI / 2); const dl = label("D");
  c.dOpen = !!dl && !dl.classList.contains("sealed");
  DF.resetCleared();
  // a cave has none
  DF.enterCave("E", 99); G.manual = true; const p = G.player; let cave = [];
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { look(p.x, p.z, yaw); cave = cave.concat(shown()); }
  c.cave = G.world.labels === undefined && !cave.some((t) => t === "Library" || letters.includes(t));
  DF.enterHub(); G.manual = true; look(0, -10, 0);
  return { pass: Object.values(c).every(Boolean), c, start, room: [...room] };`),
  step("the camera stays under the lintels", `
  DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true; const w = G.world, p = G.player;
  const place = (x, z, yaw, pitch) => { p.x = x; p.z = z; p.yaw = yaw; cam.yaw = yaw; cam.pitch = pitch; cam.px = x; cam.pz = z; cam.cd = cam.dist; DF.sim(0.5); for (let i = 0; i < 30; i++) DF.camUpdate(1 / 60); };
  // the camera itself, clear of the ceiling and the walls
  const clear = () => w.ceilAt(cam.x, cam.z) - cam.y >= 0.3 && w.fieldAt(cam.x, cam.z) >= 0.3;
  // the line from the player's head to the camera passes under every ceiling
  // on the way, so the view is never from the far side of a lintel
  const under = () => { const n = 400; for (let i = 0; i <= n; i++) { const t = i / n, x = p.x + (cam.x - p.x) * t, y = 1.62 + (cam.y - 1.62) * t, z = p.z + (cam.z - p.z) * t; if (y >= w.ceilAt(x, z)) return false; } return true; };
  const named = [[0, -18.5, 0], [0, -16, Math.PI], [0, -28.5, 0]], bad = [];
  for (const [x, z, yaw] of named) for (const pitch of [0.15, 0.6, 1.15]) { place(x, z, yaw, pitch); if (!clear() || !under()) bad.push([x, z, yaw, pitch]); }
  // Walking through either door, facing either way, at every pitch: never a
  // view from beyond a lintel, and in the door's middle the camera clear as
  // above. Off the middle, with the player pressed to a jamb and turned, the
  // camera keeps its least distance (0.6 m) as at any wall in the hall or a
  // cave and can stand on the jamb's corner: those are counted, not failed.
  let jamb = 0;
  for (const z0 of [-17, -27]) for (let dz = -2; dz <= 2; dz += 0.25) for (const x of [0, -1.2, 1.2]) for (const yaw of [0, Math.PI, 0.5, Math.PI - 0.5]) for (const pitch of [-0.3, 0.2, 0.7, 1.15]) {
    place(x, z0 + dz, yaw, pitch);
    const ok = clear();
    if (!under() || (x === 0 && !ok)) bad.push([x, z0 + dz, +yaw.toFixed(2), pitch, +cam.x.toFixed(2), +cam.y.toFixed(2), +cam.z.toFixed(2)]);
    else if (!ok) jamb++; }
  DF.enterHub();
  return { pass: bad.length === 0, bad: bad.slice(0, 12), n: bad.length, jamb };`),
  step("the library's lights leave the gates theirs", `
  ${look} DF.resetCleared(); DF.clearGrade("E", "fighter"); DF.setClass("fighter"); DF.enterHub(); G.manual = true;
  const w = G.world, got = [], was = DF.R.setLights;
  DF.R.setLights = (L) => { got.push(L.slice()); return was(L); };
  try {
    look(0, -10, 0); DF.buildLights();
    look(0, -31, Math.PI); DF.buildLights();
    look(0, -21, Math.PI); DF.buildLights();
  } finally { DF.R.setLights = was; }
  const has = (L, l) => L.some((o) => o.x === l.x && o.z === l.z), hall = w.lights.filter((l) => l.z > -17), room = w.lights.filter((l) => l.z < -27);
  const c = {
    open: w.portals.filter((q) => q.open).length === 2 && hall.length === 7,
    // at the arrival point, facing the gates: every light of the hall's, as before the library
    start: got[0].length === 8 && hall.every((l) => has(got[0], l)),
    room: room.every((l) => has(got[1], l)),
    corridor: has(got[2], w.lights.find((l) => l.x === 1.4 && l.z === -22)),
  };
  DF.resetCleared(); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
];
