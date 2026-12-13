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
const dummy = `const d = G.enemies.find((e) => e.def.dummy); p.x = d.x; p.z = d.z - 2.4; p.yaw = 0; cam.yaw = 0.6; cam.pitch = 0.28; cam.px = p.x; cam.pz = p.z;`;
export default [
  view("hub_start", 0, -10, 0, 0.15),
  // the six portals from the middle of the hall, and D's sealed one near
  view("hub_portals", 0, 6, 0, 0.12),
  // the same with E cleared: D's portal lit too
  {
    name: "hub_portals_open",
    eval: `(() => { DF.setClass("fighter"); DF.resetCleared(); DF.clearGate("cave", "fighter"); DF.enterHub(); ${at(0, 6, 0, 0.12)} return { pass: G.zone === "hub" && G.world.portals[1].open }; })()`,
    wait: 700,
    shot: "hub_portals_open",
  },
  { eval: `(() => { DF.resetCleared(); DF.enterHub(); return { pass: true }; })()` },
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
  // E's open portal, close
  view("hub_portal", 9.5, 10.5, 0.3, 0.12),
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
  // the gate's menu at E's portal: as it is, with six test gates added and
  // the list scrolled half way, and with the menu switched off
  ...[["enter_menu", 0, true], ["enter_menu_long", 6, true], ["enter_question", 0, false]].map(([shot, n, pick]) => ({
    name: shot,
    eval: `(() => { const { G } = DF; G.manual = true; DF.HUB_OPT.pick = ${pick};
      const at = DF.GATES.indexOf(DF.rankGates("E").at(-1)) + 1, add = [...Array(${n})].map((_, i) => ({ id: "t" + i, rank: "E", name: "Test Gate " + i, live: true, two: false, big: false }));
      DF.GATES.splice(at, 0, ...add); for (const g of add) DF.GATE_BY_ID[g.id] = g; window.__added = [at, add];
      DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); const q = G.world.portals[0], o = DF.portalFront(q, -0.25), p = G.player;
      p.x = o.x; p.z = o.z; DF.sim(0.1); return { pass: G.state === "enter" }; })()`,
    wait: 600,
    shot: null,
  })).flatMap((s) => [s, {
    eval: `(() => { const l = document.getElementById("enterList"); l.scrollTop = (l.scrollHeight - l.clientHeight) / 2; return { pass: true }; })()`,
    wait: 300,
    shot: s.name,
  }, {
    eval: `(() => { const [at, add] = window.__added; DF.GATES.splice(at, add.length); for (const g of add) delete DF.GATE_BY_ID[g.id];
      DF.HUB_OPT.pick = true; DF.gateAnswer(false); DF.sim(1); DF.enterHub(); return { pass: true }; })()`,
  }]),
  { eval: `(() => { DF.enterHub(); return { pass: true }; })()` },
];
