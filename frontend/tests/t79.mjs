// The hall's doorways to the test world and the Lava Tower (docs/notes/zones.md, "The hall's
// doorways"): where they stand, walking into each, the way back out in front of the one used,
// the tower's question asked in the hall, and both bricked up where there is no jump: with the
// jump off, and in the co-op hall.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t79.mjs node frontend/test.mjs hub
// Then look at frontend/shots/t79-wall.png (both on the wall to the left of the library's door,
// open, each in its own colour under its name) and t79-sealed.png (the same two in the co-op
// hall, bricked up). On a phone too: DEVICE=pixel-5.
import { jstep } from "./lib/jump.mjs";

const K = `
  DF.setClass("tanker"); const cur = () => { p = G.player; w = G.world; };
  const hall = (coop = false) => { for (const a of ["fwd", "back", "jump"]) up(a); DF.enterHub(null, coop); DF.show("play"); cur(); };
  const way = (to) => w.doorways.find((q) => q.to === to);
  // walks into the doorway from 3 m in front of it, until the world changes, a question is asked or s seconds pass
  const walk = (q, s = 3) => { const f = DF.portalFront(q, 3), was = w; at(f.x, 0, f.z, q.yaw + Math.PI); down("fwd"); run(s, () => G.world === was && G.state === "play"); up("fwd"); cur(); };
  // the player stands 3.5 m in front of the doorway, free, looking into the hall
  const before = (q) => { const f = DF.portalFront(q, 3.5); return G.zone === "hub" && near(p.x, f.x) && near(p.z, f.z) && p.state === "free" && Math.cos(p.yaw) > 0.5; };
  const inside = (q) => { const o = DF.portalFront(q, -0.75); return Math.hypot(o.x - p.x, o.z - p.z) < 1; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);
export default [
  step("where they stand", `
  hall(); const D = w.doorways, c = {};
  c.two = D.map((q) => q.to).join() === "course,tower" && D.every((q) => q.open);
  // facing the library's door from the start (toward -z) the left is -x: both frames clear of the door, its posts and the corner
  c.left = D.every((q) => q.z === -16 && q.yaw === 0 && q.x + 1.95 < -2.35 - 0.5 && q.x - 1.95 > -15);
  c.apart = Math.abs(D[0].x - D[1].x) > 4.5;
  c.solid = D.every((q) => w.fieldAt(q.x, -17) < 0);
  c.reach = D.every((q) => { const f = DF.portalFront(q, 3.5), o = DF.portalFront(q, 4); return w.fieldAt(f.x, f.z) >= 1 && w.fieldAt(o.x, o.z) > 0.5 && w.los(0, -10, f.x, f.z); });
  // they are no rank's portals, and the way to the library stays open
  c.portals = w.portals.length === 6; c.library = w.fieldAt(0, -17) >= 1;
  return all(c, { at: D.map((q) => [q.x, q.z]) });`),
  step("the gates keep their light at the start", `
  // with D open too, as many lights as a frame holds: each gate's is one of them, as before the doorways
  DF.clearGate("cave", "tanker"); let L = null; const was = DF.R.setLights;
  try { hall(); at(w.spawn.x, 0, w.spawn.z, 0); DF.R.setLights = (l) => { L = l.slice(); return was(l); }; DF.buildLights(); } finally { DF.R.setLights = was; DF.resetCleared(); }
  const open = w.portals.filter((q) => q.open), lit = open.map((q) => { const f = DF.portalFront(q, 0.4); return L.some((l) => near(l.x, f.x) && near(l.z, f.z)); });
  return { pass: open.length === 2 && lit.every(Boolean), lit, lights: L.map((l) => [l.x, l.z]) };`),
  step("into the test world and back", `
  const c = {}; hall(); walk(way("course")); c.there = G.zone === "course" && !!G.course && !G.climb && G.state === "play"; c.came = G.course && G.course.came === true;
  // forward still held from the hall goes through no doorway there until it is let go
  hall(); { const q = way("course"), f = DF.portalFront(q, 3); at(f.x, 0, f.z, Math.PI); down("fwd"); run(3, () => G.zone === "hub"); cur(); const there = w; run(4); c.held = G.world === there; up("fwd"); cur(); }
  DF.toBase(); cur(); c.back = before(way("course"));
  DF.enterCourse(null, "yard"); DF.toBase(); cur(); c.yard = before(way("course"));
  return all(c);`),
  step("into the tower and back", `
  const c = {}; DF.climbsDrop(); hall(); walk(way("tower")); c.there = !!G.climb && !!w.tower && G.climb.at === 0 && !G.climb.practice && G.state === "play";
  DF.show("pause"); c.words = document.getElementById("btnBase").textContent === "Return to base"; DF.show("play");
  DF.toBase(); cur(); c.back = before(way("tower")) && G.climb === null;
  // from the test world the way out is the test world's still
  DF.enterCourse(); DF.enterTower(); DF.show("pause"); c.wordsTest = document.getElementById("btnBase").textContent === "Leave the tower"; DF.show("play"); DF.toBase(); cur(); c.test = G.zone === "course" && !!G.course;
  // and so is the tower's own doorway, which says so, however the tower was come to
  hall(); walk(way("tower")); DF.towerLeave(); cur(); c.door = G.zone === "course" && !!G.course;
  DF.climbsDrop(); return all(c);`),
  step("the tower's question in the hall", `
  const c = {}, out = {}; DF.climbsDrop(); DF.enterTower(); G.climb.t = G.climb.secs[0].t = 30; G.climb.live = true; hall();
  c.kept = !!DF.climbOpen(); const q = way("tower"); walk(q); c.asked = G.state === "climb" && !!G.askClimb && G.zone === "hub";
  DF.towerAnswer("out"); c.thrown = p.state === "dodge" && G.zone === "hub" && G.askOff; run(1.2); out.at = [p.x, p.z];
  c.out = !inside(q) && G.state === "play" && !G.askClimb && G.askOff === false && w.fieldAt(p.x, p.z) > 0;
  walk(q); c.again = G.state === "climb"; DF.towerAnswer("on"); cur(); c.on = !!G.climb && Math.abs(G.climb.t - 30) < 0.01;
  DF.toBase(); cur(); c.back = before(way("tower"));
  walk(way("tower")); DF.towerAnswer("new"); cur(); c.fresh = !!G.climb && G.climb.t === 0; DF.toBase(); cur(); c.backNew = before(way("tower"));
  DF.climbsDrop(); return all(c, out);`),
  step("every class's Stay out lands outside", `
  const bad = [], seen = [];
  try { for (const id of Object.keys(DF.CLASSES)) { DF.climbsDrop(); DF.setClass(id); DF.enterTower(); G.climb.t = G.climb.secs[0].t = 30; G.climb.live = true; hall(); const q = way("tower"); walk(q);
    const asked = G.state === "climb"; DF.towerAnswer("out"); run(2); seen.push(id);
    if (!asked || inside(q) || G.state !== "play" || G.zone !== "hub" || !(w.fieldAt(p.x, p.z) > 0)) bad.push([id, asked, p.x, p.z]); }
  } finally { DF.setClass("tanker"); DF.climbsDrop(); }
  return { pass: bad.length === 0 && seen.length >= 9, bad, seen };`),
  step("not in the air", `
  hall(); const q = way("course"), o = DF.portalFront(q, -0.2); at(o.x, 1, o.z, Math.PI); p.air = true; p.state = "air"; p.vy = 3; run(0.05); const up_ = G.zone === "hub" && p.air;
  run(1.5, () => G.zone === "hub"); return { pass: up_ && G.zone === "course", up_, zone: G.zone };`),
  step("sealed with no jump", `
  const c = {}; try { DF.setJump(false); hall(); c.off = w.doorways.length === 2 && w.doorways.every((q) => !q.open);
    for (const q of w.doorways) { walk(q, 2); c["shut " + q.to] = G.zone === "hub" && G.state === "play" && p.z > -16.5 && p.z < -15.5; }
    DF.enterCourse(); DF.toBase(); cur(); c.start = p.x === 0 && p.z === -10;
  } finally { DF.setJump(true); }
  // a hall built with the jump on takes no one once it is off
  hall(); try { DF.setJump(false); walk(way("course"), 2); c.stale = G.zone === "hub"; } finally { DF.setJump(true); }
  hall(); c.coop = DF.genHub(true).doorways.every((q) => !q.open); c.solo = w.doorways.every((q) => q.open);
  return all(c);`),
  { ...step("the wall, to look at", `
  hall(); at(-5, 0, -8, Math.PI + 0.3); cam.pitch = 0.15; for (let i = 0; i < 60; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render();
  const t = DF.HUD.labelsOn().map((l) => l.text); return { pass: t.includes("Test world") && t.includes("The Lava Tower") && t.includes("Library"), t };`, "t79-wall"), wait: 700 },
  { ...step("sealed, to look at", `
  DF.enterHub(); const real = DF.genHub(true); G.world = real; DF.R.setWorld(real.pos, real.col, real.mat, real.pieces); DF.show("play"); cur();
  at(-5, 0, -8, Math.PI + 0.3); cam.pitch = 0.15; for (let i = 0; i < 60; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render();
  const t = DF.HUD.labelsOn().map((l) => l.text); return { pass: t.includes("Test world · Sealed") && t.includes("The Lava Tower · Sealed"), t };`, "t79-sealed"), wait: 700 },
  step("tidy", `DF.climbsDrop(); hall(); return { pass: G.zone === "hub" };`),
];
