// Screenshots of the hall, for looking at. Run with:
//   node frontend/test.mjs title && SCRIPT=$PWD/frontend/tests/t9.mjs node frontend/test.mjs hub
// Files land in frontend/shots/. Nothing here asserts on looks; open the images.
const at = (x, z, yaw, pitch = 0.2) =>
  `const { G, cam } = DF; G.manual = true; DF.show("play"); const p = G.player; p.x = ${x}; p.z = ${z}; p.yaw = ${yaw}; cam.yaw = ${yaw}; cam.pitch = ${pitch}; cam.px = p.x; cam.pz = p.z; cam.cd = 5.6;`;
const view = (shot, x, z, yaw, pitch) => ({
  name: shot,
  eval: `(() => { DF.setClass("fighter"); DF.enterHub(); ${at(x, z, yaw, pitch)} return { pass: G.zone === "hub" }; })()`,
  wait: 700,
  shot,
});
// a room's shot: from 2.5 m in from the wall with its door, on the room's
// middle line, facing its far wall
const room = (i) => `const r = DF.hubRooms()[${i}], b = r.room, P = r.path, a = P[P.length - 2], d = P[P.length - 1];
  const fx = Math.sign(d[0] - a[0]), fz = Math.sign(d[1] - a[1]), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, hf = fx ? (b[2] - b[0]) / 2 : (b[3] - b[1]) / 2;
  const x = cx - fx * (hf - 2.5), z = cz - fz * (hf - 2.5), yaw = Math.atan2(fx, fz);`;
const dummy = `const d = G.enemies.find((e) => e.def.dummy); p.x = d.x; p.z = d.z - 2.4; p.yaw = 0; cam.yaw = 0.6; cam.pitch = 0.28; cam.px = p.x; cam.pz = p.z;`;
export default [
  view("hub_start", 0, -10, 0, 0.15),
  // the six mouths from the middle of the hall, and D's sealed one near
  view("hub_mouths", 0, 6, 0, 0.12),
  view("hub_sealed", 5.5, 11, 0.25, 0.1),
  view("hub_side", 0, 5, Math.PI / 2, 0.2),
  // the library: its door from the hall, the corridor, the room from its
  // door and the lectern
  view("hub_library_door", 0, -12, Math.PI, 0.15),
  view("hub_corridor", 0, -20, Math.PI, 0.1),
  view("hub_library", 0, -28.5, Math.PI, 0.15),
  view("hub_lectern", 0, -31, Math.PI, 0.3),
  {
    name: "hub_dummy",
    eval: `(() => { DF.setClass("fighter"); DF.enterHub(); ${at(0, 0, 0)} ${dummy} DF.taps[DF.BIND.light] = true; DF.sim(1, () => !(p.state === "attack" && d.flash > 0.5)); return { pass: d.flash > 0, state: p.state }; })()`,
    wait: 700,
    shot: "hub_dummy",
  },
  {
    name: "hub_stagger",
    eval: `(() => { DF.setClass("fighter"); DF.enterHub(); ${at(0, 0, 0)} ${dummy} d.posture = d.def.posture; DF.hitEnemy(d, 1, 1, { src: "melee" }); G.hitstop = 0; DF.sim(0.4); return { pass: d.state === "stagger" }; })()`,
    wait: 700,
    shot: "hub_stagger",
  },
  // the cave's and the sewer's open arches, on E's far wall
  view("hub_portal", 23, 15.5, Math.PI / 2, 0.12),
  // each rank's room from its door
  ...["E", "D", "C", "B", "A", "S"].map((r, i) => ({
    name: "hub_room_" + r,
    eval: `(() => { DF.setClass("fighter"); DF.enterHub(); ${room(i)} ${at("x", "z", "yaw", 0.22)} return { pass: G.zone === "hub" }; })()`,
    wait: 700,
    shot: "hub_room_" + r,
  })),
  // each rank's room from 6 m in on the door's line, looking at the door and
  // the rank's letter over it
  ...["E", "D", "C", "B", "A", "S"].map((r, i) => ({
    name: "hub_door_" + r,
    eval: `(() => { DF.setClass("fighter"); DF.enterHub(); ${room(i)} ${at("d[0] + fx * 6", "d[1] + fz * 6", "yaw + Math.PI", 0.2)} return { pass: G.zone === "hub" }; })()`,
    wait: 700,
    shot: "hub_door_" + r,
  })),
  // each rank's room from its door again, all four of its arches opened (a
  // list of arches in place of the flag), to see every slot's light, the
  // short ones too
  ...["E", "D", "C", "B", "A", "S"].map((r, i) => ({
    name: "hub_lit_" + r,
    eval: `(() => { DF.setClass("fighter"); DF.enterHub(null, DF.hubArches().map((q) => ({ ...q, open: q.rank === "${r}" }))); ${room(i)} ${at("x", "z", "yaw", 0.22)} return { pass: G.zone === "hub" && G.world.portals.filter((q) => q.open).length === 4 }; })()`,
    wait: 700,
    shot: "hub_lit_" + r,
  })),
  // each rank's corridor: from the start of its longest leg, a third of the
  // way along, looking along it toward the room
  ...["E", "D", "C", "B", "A", "S"].map((r, i) => ({
    name: "hub_way_" + r,
    eval: `(() => { DF.setClass("fighter"); DF.enterHub(); const P = DF.hubRooms()[${i}].path;
      const k = P.slice(1).reduce((m, q, j) => (Math.hypot(q[0] - P[j][0], q[1] - P[j][1]) > Math.hypot(P[m + 1][0] - P[m][0], P[m + 1][1] - P[m][1]) ? j : m), 0), a = P[k], q = P[k + 1];
      ${at("a[0] + (q[0] - a[0]) / 3", "a[1] + (q[1] - a[1]) / 3", "Math.atan2(q[0] - a[0], q[1] - a[1])", 0.3)} return { pass: G.zone === "hub" }; })()`,
    wait: 700,
    shot: "hub_way_" + r,
  })),
  // E's room from just inside its door, turned to see all four arches, the
  // sealed ones named, then the same view with HUB_OPT.sealedNames false: the
  // two differ only in the sealed labels
  ...[["room_E_named", true], ["room_E_nameless", false]].map(([shot, on]) => ({
    name: shot,
    eval: `(() => { DF.setClass("fighter"); DF.resetCleared(); DF.enterHub(); DF.HUB_OPT.sealedNames = ${on}; const b = DF.hubRooms()[0].room; ${at("(b[0] + b[2]) / 2 - 4.5", "(b[1] + b[3]) / 2 + 3", 2.1, 0.18)} return { pass: G.zone === "hub" }; })()`,
    wait: 700,
    shot,
  })),
  { eval: `(() => { DF.HUB_OPT.sealedNames = true; return { pass: true }; })()` },
  // the whole hall from above, north at the top: the ceilings and the walls'
  // upper courses left out of what is drawn, the light raised and the fog
  // off, so the plan reads
  {
    name: "hub_top",
    eval: `(() => { const { G, R } = DF; DF.enterHub(); G.manual = true; DF.show("play");
      const w = G.world, v = w.pos, keep = [];
      for (let i = 0; i < v.length; i += 9) { const ys = [v[i + 1], v[i + 4], v[i + 7]]; if (Math.max(...ys) <= 4.35 && Math.min(...ys) < 3.95) keep.push(i / 9); }
      const pos = new Float32Array(keep.length * 9), col = new Uint8Array(keep.length * 12);
      keep.forEach((t, k) => { pos.set(v.subarray(t * 9, t * 9 + 9), k * 9); col.set(w.col.subarray(t * 12, t * 12 + 12), k * 12); });
      R.setWorld(pos, col, null, null);
      R.env.amb = [0.55, 0.57, 0.62]; R.env.fogD = 0;
      const cx = (w.minX + w.minX + w.W) / 2, cz = (w.minZ + w.minZ + w.H) / 2;
      window.__setCam = R.setCam; R.setCam = (a, b, c, d, e, f, fov) => window.__setCam(cx, 90, cz - 0.01, cx, 0, cz, fov);
      return { pass: G.zone === "hub", tris: keep.length }; })()`,
    wait: 900,
    shot: "hub_top",
  },
  { eval: `(() => { if (window.__setCam) DF.R.setCam = window.__setCam; DF.enterHub(); return { pass: true }; })()` },
  {
    name: "hub_fade",
    eval: `(() => { DF.enterHub(); const q = DF.G.world.portals[0], f = DF.portalFront(q, 3); ${at("f.x", "f.z", "q.yaw + Math.PI")} G.trans = { t: 0.4, gate: "cave", swapped: true }; G.fade = 1; return { pass: true }; })()`,
    wait: 500,
    shot: "hub_fade",
  },
  {
    name: "cave_arrival",
    eval: `(() => { DF.enterHub(); DF.startTrans("cave", true); const { G } = DF; G.manual = true; DF.show("play"); return { pass: G.zone === "cave" && !G.trans }; })()`,
    wait: 900,
    shot: "cave_arrival",
  },
  // what a returning player sees first, from each end of the row
  ...[["E", "cave"], ["S", "spire"]].map(([r, g]) => ({
    name: "hub_return_" + r,
    eval: `(() => { const { G } = DF; DF.enterHub("${g}"); G.manual = true; DF.show("play"); return { pass: G.zone === "hub" }; })()`,
    wait: 700,
    shot: "hub_return_" + r,
  })),
  { eval: `(() => { DF.enterHub(); return { pass: true }; })()` },
];
