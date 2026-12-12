// Base of operations: hall world, portals, transition, training dummy, screens.
// Run with: SCRIPT=$PWD/frontend/tests/t8.mjs node frontend/test.mjs hub
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({
  name,
  eval: `(() => { const { G, cam } = DF; G.manual = true; const K = (a) => { DF.taps[DF.BIND[a]] = true; }; ${STAND} ${body} })()`,
});
// place moves the player to stand `dist` metres in front of the dummy, facing
// it. near also declares d and p, so use it once per step.
const place = (dist) => `p.x = d.x; p.z = d.z - ${dist}; p.yaw = 0; cam.yaw = 0; cam.px = p.x; cam.pz = p.z;`;
const near = (dist) => `const d = G.enemies.find((e) => e.def.dummy), p = G.player; ${place(dist)}`;
const reach = (id) => (id === "mage" || id === "ranger" ? 9 : 2.4);
const shown = `const shown = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== "none"; };`;
// stand(q, d) puts the player d metres in front of the arch or mouth q,
// facing into it, the camera behind; ahead(q) is how far in front of q the
// player stands and aside(q) how far off its middle
const STAND = `const stand = (q, d) => { const p = G.player, f = DF.portalFront(q, d); p.x = f.x; p.z = f.z; p.yaw = cam.yaw = q.yaw + Math.PI; cam.px = p.x; cam.pz = p.z; return p; };
  const ahead = (q) => (G.player.x - q.x) * Math.sin(q.yaw) + (G.player.z - q.z) * Math.cos(q.yaw);
  const aside = (q) => Math.abs((G.player.x - q.x) * Math.cos(q.yaw) - (G.player.z - q.z) * Math.sin(q.yaw));`;
// toGate walks the player forward into the open gate q from 3 m in front,
// until the gate asks (G.ask), a trip begins or sec runs out
const toGate = `const toGate = (q, sec = 4) => { stand(q, 3); DF.keys[DF.BIND.fwd] = true;
  DF.sim(sec, () => !G.ask && G.zone === "hub" && !G.trans); DF.keys[DF.BIND.fwd] = false; };`;
// an async step for the gate's screen, which the frame loop shows. asked(q)
// walks into q and resolves in the frame that shows the screen; ready() waits
// out the screen's guard against a press made before it appeared; lock counts
// the times the mouse lock is asked for.
const astep = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, cam } = DF; G.manual = true; ${STAND} ${toGate}
  const scr = document.getElementById("scr-enter"), up = () => !!scr && scr.classList.contains("show");
  const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const asked = (q = G.world.portals[0]) => { toGate(q); return new Promise((r) => { let n = 0; const f = () => (up() || ++n > 120 ? r(up()) : requestAnimationFrame(f)); requestAnimationFrame(f); }); };
  const ready = () => sleep(420);
  const key = (code) => dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));
  const cv = document.getElementById("c"), lock = { n: 0 }, was = cv.requestPointerLock;
  cv.requestPointerLock = () => { lock.n++; return Promise.reject(new Error("test")); };
  const circle = (q = G.world.portals[0]) => { const o = DF.portalFront(q, -0.75); return Math.hypot(o.x - G.player.x, o.z - G.player.z); };
  try { ${body} } finally { cv.requestPointerLock = was; G.noLock = false; } })()`,
  ...extra,
});
export default [
  step("hub world", `
  const w = DF.genHub(), P = w.portals, M = w.mouths, f = (o) => w.fieldAt(o.x, o.z);
  const front = P.map((q) => DF.portalFront(q, 3.5)), mfront = M.map((q) => DF.portalFront(q, 3.5));
  const pillars = [-12, 12].flatMap((x) => [-9, -1, 7].map((z) => ({ x, z })));
  const c = {
    arrays: ["nodes","edges","path","shrines","halos","lights","spawns","portals","mouths","plaques"].every((k) => Array.isArray(w[k])),
    fns: ["fieldAt","ceilAt","resolve","los"].every((k) => typeof w[k] === "function"),
    hub: w.hub === true && w.nodes.length === 0 && w.shrines.length === 0,
    mesh: w.pos.length > 0 && w.pos.length % 9 === 0 && w.col.length === (w.pos.length / 3) * 4,
    // an arch for every gate, in GATES' order, four in each rank's room
    arches: P.length === 24 && P.map((q) => q.gate).join() === DF.GATES.map((g) => g.id).join() && P.every((q) => q.rank === DF.gateDef(q.gate).rank),
    // a mouth for every rank on the north wall, E at +X, facing into the hall
    ranks: M.map((q) => q.rank).join("") === "EDCBAS" && M.every((q, i) => q.x === 12.5 - i * 5 && q.z === 16 && q.yaw === Math.PI),
    open: M.map((q) => +q.open).join("") === "100000" && P.filter((q) => q.open).map((q) => q.gate).join() === "cave,sewer",
    start: w.spawn.x === 0 && w.spawn.z === -10 && w.spawnYaw === 0 && f(w.spawn) >= 1,
    dummy: w.dummySpot.x === -5 && w.dummySpot.z === -1 && f(w.dummySpot) >= 2,
    walls: f({ x: 0, z: 0 }) > 5 && f({ x: 16, z: 0 }) < 0 && f({ x: 0, z: 18 }) < 0,
    pillars: pillars.every((q) => f(q) < 0),
    reach: P.every((q) => f(q) >= 0.4) && front.every((q) => f(q) >= 2) && mfront.every((q) => f(q) >= 2),
    // the mouths in sight from the start, and every arch from its return point
    sight: mfront.every((q) => w.los(w.spawn.x, w.spawn.z, q.x, q.z)) && P.every((q, i) => w.los(front[i].x, front[i].z, q.x, q.z)),
    ceil: w.ceilAt(0, 0) === 7,
    // the hall's and the library's, E's two open arches' and the rank rooms' dressing (t35)
    lights: w.lights.length === 45,
    names: DF.GRADES.E.name === "E-rank gate" && DF.GRADES.S.name === "S-rank gate",
  };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("boots into the hall", `return { pass: G.zone === "hub" && G.world.hub === true && G.state === "play", zone: G.zone };`),
  step("E portal leads to a cave", `
  DF.enterHub(); const q = G.world.portals[0], p = stand(q, 3); DF.keys[DF.BIND.fwd] = true;
  let peak = 0, hurt = null;
  DF.sim(4, () => { if (G.ask) DF.gateAnswer(true); if (G.trans) { peak = Math.max(peak, G.fade); if (hurt === null) hurt = DF.hurtPlayer(50, null, { px: p.x, pz: p.z - 1 }); } return G.zone === "hub" || !!G.trans; });
  DF.keys[DF.BIND.fwd] = false; const P = G.player;
  const c = { zone: G.zone === "cave", grade: G.gid === "cave" && G.grade === "E", done: !G.trans && G.fade === 0, peak: peak > 0.95, hurt: hurt === "none",
    cave: G.world.shrines.length > 0 && G.enemies.some((e) => e.type === "warden"), fresh: P.state === "free" && P.hp === P.maxHp,
    msg: G.msgs.some((m) => m.text === "THE CAVE · E-RANK") };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("sealed arches and mouths do nothing", `
  DF.resetCleared(); DF.enterHub(); const w = G.world, shut = w.portals.filter((q) => !q.open).concat(w.mouths.filter((q) => !q.open));
  let ok = shut.length === 22 + 5;
  for (const q of shut) { stand(q, 3); DF.keys[DF.BIND.fwd] = true; DF.sim(2.5, () => { cam.yaw = q.yaw + Math.PI; }); DF.keys[DF.BIND.fwd] = false; ok = ok && G.zone === "hub" && !G.trans && !G.ask; }
  return { pass: ok };`),
  step("D opens with E cleared, and only the Grove's arch in it", `
  const opens = () => G.world.mouths.map((q) => +q.open).join("") + "|" + G.world.portals.filter((q) => q.open).map((q) => q.gate).join();
  DF.resetCleared(); DF.enterHub(); const before = opens();
  DF.clearGate("cave", "fighter"); DF.enterHub(); const after = opens();
  const c = { before: before === "100000|cave,sewer", after: after === "110000|cave,sewer,grove", d: G.world.mouths[1].rank === "D" && G.world.mouths[1].open,
    arches: G.world.portals.filter((q) => q.rank === "D").map((q) => +q.open).join("") === "0010" };
  // every mouth but E's and D's stays sealed with the cave cleared
  c.sealed = true;
  for (const r of G.world.mouths.slice(2)) { stand(r, 3); DF.keys[DF.BIND.fwd] = true; DF.sim(2.5, () => { cam.yaw = r.yaw + Math.PI; }); DF.keys[DF.BIND.fwd] = false;
    c.sealed = c.sealed && !r.open && G.zone === "hub" && !G.trans && ahead(r) > -0.1; }
  DF.resetCleared(); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c, before, after };`),
  step("return to base", `
  DF.enterCave("cave", 99); DF.enterHub(G.gid); const p = G.player, q = G.world.portals[0], f = DF.portalFront(q, 3.5);
  // in front of its arch, looking into its room
  const at = Math.hypot(p.x - f.x, p.z - f.z) < 0.01 && p.yaw === q.yaw;
  DF.sim(2); return { pass: at && G.zone === "hub" && !G.trans && G.checkpoint === null };`),
  step("return from a gate behind a sealed mouth lands at the spawn", `
  // a gate whose rank is not open (the dev menu's Enter a gate, with E not yet
  // cleared) has its arch behind a sealed mouth: its arch's front would trap
  // the player there
  DF.resetCleared(); DF.enterHub(); const sp = [G.player.x, G.player.z, G.player.yaw];
  DF.newRun(5, "grove"); const g = G.gid; DF.enterHub(G.gid); const p = G.player, q = G.world.portals.find((o) => o.gate === "grove");
  const m = G.world.mouths.find((o) => o.rank === q.rank), f = DF.portalFront(q, 3.5);
  const c = { grove: g === "grove" && !m.open, spawn: p.x === sp[0] && p.z === sp[1] && p.yaw === sp[2], notArch: Math.hypot(p.x - f.x, p.z - f.z) > 5, floor: G.world.fieldAt(p.x, p.z) > 0.5 };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("round trips stay fresh", `
  let ok = true; const seeds = new Set();
  for (let i = 0; i < 5; i++) { DF.enterCave("cave"); seeds.add(G.seed);
    DF.hitEnemy(G.enemies.find((e) => e.type === "warden"), 1e6, 0, {}); ok = ok && G.bossDead && !!G.gate;
    DF.enterHub("cave"); ok = ok && G.zone === "hub" && !G.gate && !G.bossDead && G.kills === 0 && !G.player.lock; }
  DF.enterCave("cave"); ok = ok && G.enemies.some((e) => e.type === "warden" && !e.dead);
  return { pass: ok && seeds.size === 5 };`),
  step("swap clears things in flight", `
  DF.enterHub(); const p = G.player, q = G.world.portals[0];
  G.projs.push({ x: 0, y: 1, z: 0, vx: 0, vz: 1, life: 9, own: "p", dmg: 1, post: 0, kind: "arrow", c: [1, 1, 1] });
  G.pending.push({ x: q.x, z: q.z, r: 3, dmg: 1, post: 0, c: [1, 1, 1], t: 0.6 });
  p.x = q.x; p.z = q.z; DF.sim(2, () => (G.ask && DF.gateAnswer(true), G.zone === "hub" || !!G.trans));
  return { pass: G.zone === "cave" && G.projs.length === 0 && G.pending.length === 0 && G.rings.length === 0 };`),
  step("entering mid-dodge arrives free", `
  DF.enterHub(); const q = G.world.portals[0], p = stand(q, 2.5);
  DF.keys[DF.BIND.fwd] = true; K("dodge"); DF.sim(3, () => (G.ask && DF.gateAnswer(true), G.zone === "hub" || !!G.trans)); DF.keys[DF.BIND.fwd] = false;
  const P = G.player; return { pass: G.zone === "cave" && P.state === "free" && P.buf === null && P.iframe <= 1 };`),
  step("reduced motion cuts", `
  DF.enterHub(); DF.startTrans("cave", true); return { pass: G.zone === "cave" && !G.trans && G.fade === 0 };`),
  step("run timer", `
  DF.enterHub(); DF.sim(1); const hub = G.runT; DF.enterCave("cave", 99); DF.sim(1);
  return { pass: hub === 0 && G.runT > 0.9 };`),
  step("the hall holds only the dummy", `
  DF.enterHub(); const d = G.enemies[0], s = G.world.dummySpot;
  return { pass: G.enemies.length === 1 && d.def.dummy === true && d.x === s.x && d.z === s.z && d.aware === true };`),
  ...["assassin", "fighter", "tanker", "mage", "ranger"].map((id) =>
    step("dummy survives " + id, `
    DF.setClass("${id}"); DF.enterHub(); ${near(reach(id))}
    K("lock"); DF.sim(0.1); const locked = p.lock === d;
    // hits are counted by the dummy's flash rising; settle lets stragglers land uncounted
    const count = (sec, each) => { let n = 0, f0 = d.flash; DF.sim(sec, (i) => { if (each) each(i); if (d.flash > f0) n++; f0 = d.flash; }); return n; };
    const ready = (dist) => { DF.sim(0.6); p.hp = p.maxHp; p.posture = 0; p.state = "free"; p.buf = null; p.x = d.x; p.z = d.z - dist; p.yaw = 0; cam.yaw = 0; cam.px = p.x; cam.pz = p.z; };
    const n = { light: 0, heavy: 0, tool: 0, special: 0 }; let buffed = false;
    for (let r = 0; r < 3; r++) {
      ready(${reach(id)}); n.light += count(1.5, (i) => { if (i % 12 === 0) K("light"); });
      ready(${reach(id)}); K("heavy"); n.heavy += count(1.5);
      ready(${id === "mage" ? 4 : reach(id)}); p.tool = p.cls.tool.max; K("tool"); n.tool += count(1.5);
      ready(${reach(id)}); p.focus = 100; K("special"); n.special += count(2.2, () => { buffed = buffed || !!p.buff; });
    }
    const selfBuff = ${id === "fighter" || id === "tanker"};
    const c = { locked, light: n.light >= 3, heavy: n.heavy >= 1, tool: n.tool >= 1, special: selfBuff ? buffed : n.special >= 1,
      alive: !d.dead && d.state !== "dead" && G.enemies.includes(d), hp: d.hp === d.def.hp,
      home: d.x === d.hx && d.z === d.hz && d.yaw === d.hyaw, nan: p.x === p.x, kills: G.kills === 0 };
    return { pass: Object.values(c).every(Boolean), c, n };`),
  ),
  step("dummy can be staggered and executed", `
  DF.setClass("fighter"); DF.enterHub(); ${near(2.4)}
  d.posture = d.def.posture - 1; K("light"); DF.sim(0.8, () => d.state !== "stagger"); const stag = d.state === "stagger";
  p.state = "free"; p.hp = 50; K("light"); DF.sim(0.2); const exec = p.state === "execute"; DF.sim(4);
  const c = { stag, exec, alive: !d.dead && G.enemies.includes(d), idle: d.state === "idle", post: d.posture === 0, hp: d.hp === d.def.hp, healed: p.hp > 50 };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("stagger ends on its own", `
  DF.setClass("fighter"); DF.enterHub(); ${near(6)} d.posture = d.def.posture; DF.hitEnemy(d, 1, 1, { src: "melee" });
  const stag = d.state === "stagger"; DF.sim(4); return { pass: stag && d.state === "idle" && d.posture === 0 };`),
  step("hall refills", `
  DF.setClass("fighter"); DF.enterHub(); let p = G.player; p.focus = 0; p.tool = 0; DF.sim(4);
  const hub = p.focus >= 99 && p.tool >= Math.min(2, p.cls.tool.max);
  DF.enterCave("cave", 99); p = G.player; p.focus = 0; p.tool = 0; p.restCD = 99; DF.sim(4);
  return { pass: hub && p.focus < 50 && p.tool === 0 };`),
  step("class change in the hall", `
  DF.setClass("fighter"); DF.enterHub(); ${near(4)} const x = p.x, z = p.z; DF.setClass("mage"); DF.sim(0.5);
  return { pass: G.player.clsId === "mage" && Math.hypot(G.player.x - x, G.player.z - z) < 0.5 && G.enemies.length === 1 && !d.dead && G.zone === "hub" };`),
  {
    name: "hall screens",
    eval: `(async () => { const { G, cam } = DF; G.manual = true; ${shown}
  const txt = (id) => document.getElementById(id).textContent.trim(), click = (id) => document.getElementById(id).click();
  // a cave left with its boss alive asks first (t34): Abandon, once the question's guard is past
  const abandon = async () => { const asked = G.state === "abandon"; await new Promise((r) => setTimeout(r, 420)); click("btnAbandon"); return asked; };
  const c = { play: txt("btnSolo") === "Play solo" };
  // the round trips above cleared E; with nothing cleared D's label reads Sealed in the next step
  DF.resetCleared(); DF.enterHub(); DF.show("pause"); c.hubPause = !shown("btnBase");
  DF.enterCave("cave", 99); DF.show("pause"); c.cavePause = shown("btnBase") && txt("btnBase") === "Return to base";
  click("btnBase"); c.askPause = await abandon(); c.fromPause = G.zone === "hub" && G.state === "play";
  DF.enterCave("cave", 99); G.player.state = "dead"; G.player.hp = 0; G.player.t = 2; DF.show("play"); DF.sim(0.1); DF.show("dead");
  c.deadBtns = shown("btnRise") && txt("btnDeadBase") === "Return to base"; click("btnDeadBase"); c.askDead = await abandon();
  c.fromDead = G.zone === "hub" && G.state === "play" && G.player.state === "free" && G.player.hp === G.player.maxHp;
  DF.enterCave("cave", 99); DF.show("win"); c.win = txt("btnAgain") === "Return to base"; click("btnAgain"); c.fromWin = G.zone === "hub" && G.state === "play";
  // in the middle of E's room, facing its far wall
  const b = DF.hubRooms()[0].room, p = G.player; p.x = (b[0] + b[2]) / 2; p.z = (b[1] + b[3]) / 2; p.yaw = cam.yaw = Math.PI / 2; cam.pitch = 0.1; cam.px = p.x; cam.pz = p.z;
  return { pass: Object.values(c).every(Boolean), c }; })()`,
  },
  { wait: 500 },
  step("hall HUD", `${shown}
  const L = [...document.querySelectorAll("#plabels > *")].filter((e) => getComputedStyle(e).display !== "none");
  const open = L.find((e) => e.textContent.trim() === "The Cave"), sealed = L.find((e) => /^(Hollow Wood|Drowned Station) · Sealed$/.test(e.textContent.trim()));
  // the room's own arches, and none of another room's through its walls (D's is 14.5 m off, behind the north wall)
  const others = DF.GATES.filter((g) => g.rank !== "E").map((g) => g.name);
  const c = { open: !!open && !open.classList.contains("sealed"), sealed: !!sealed && sealed.classList.contains("sealed"),
    far: !L.some((e) => others.some((t) => e.textContent.trim().startsWith(t))), map: !shown("map"), fade: getComputedStyle(document.getElementById("fade")).opacity === "0" };
  // the fade must cover the HUD too: probe which element is on top of the health bar
  const fd = document.getElementById("fade"), r = document.getElementById("hpF").getBoundingClientRect();
  const hud = document.getElementById("hud"); hud.style.pointerEvents = fd.style.pointerEvents = "auto";
  c.fadeOnTop = document.elementFromPoint(r.left + 2, r.top + 2) === fd; hud.style.pointerEvents = fd.style.pointerEvents = "";
  DF.enterCave("cave", 99); return { pass: Object.values(c).every(Boolean), c };`),
  { wait: 500 },
  step("cave HUD", `${shown}
  const L = [...document.querySelectorAll("#plabels > *")].filter((e) => getComputedStyle(e).display !== "none");
  DF.enterHub(); return { pass: L.length === 0 && shown("map") };`),
  step("portal fires inside the arch", `
  DF.enterHub(); const q = G.world.portals[0]; stand(q, 3); DF.keys[DF.BIND.fwd] = true;
  let at = null; DF.sim(4, () => { if (G.ask) DF.gateAnswer(true); if (G.trans && at === null) at = ahead(q); return G.zone === "hub" || !!G.trans; });
  DF.keys[DF.BIND.fwd] = false;
  // the frame's front face is 0.5 m behind the arch's point; the fade must not start out on the floor ring
  return { pass: G.zone === "cave" && at !== null && at <= 0.3, at };`),
  step("a gate asks first", `${toGate}
  DF.enterHub(); const q = G.world.portals[0], p = G.player, o = DF.portalFront(q, -0.75); toGate(q);
  const a = G.ask, c = { ask: !!a && a.gate === "cave", state: G.state === "enter", inside: Math.hypot(o.x - p.x, o.z - p.z) < 1, hub: G.zone === "hub", still: !G.trans };
  // it asks once and nothing travels while it waits
  DF.keys[DF.BIND.fwd] = true; DF.sim(1); DF.keys[DF.BIND.fwd] = false;
  c.waits = G.ask === a && G.state === "enter" && G.zone === "hub" && !G.trans;
  DF.gateAnswer(false); DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c };`),
  step("Enter goes in", `${toGate}
  DF.enterHub(); toGate(G.world.portals[0]); const asked = !!G.ask; DF.gateAnswer(true);
  const c = { asked, closed: G.ask === null && G.state === "play", fades: !!G.trans && G.zone === "hub" };
  DF.sim(4, () => (G.ask && DF.gateAnswer(true), G.zone === "hub" || !!G.trans));
  c.cave = G.zone === "cave" && G.gid === "cave" && G.grade === "E" && !G.trans && G.ask === null;
  // an answer with nothing asked does nothing
  DF.enterHub(); DF.gateAnswer(true); DF.gateAnswer(false); c.idle = G.zone === "hub" && !G.trans && G.player.state === "free";
  return { pass: Object.values(c).every(Boolean), c };`),
  step("Stay out throws the player out of the arch", `${toGate}
  const was = DF.OPT.cls, bad = [];
  for (const id of Object.keys(DF.CLASSES)) {
    DF.setClass(id); DF.enterHub(); const q = G.world.portals[0], p = G.player, o = DF.portalFront(q, -0.75);
    toGate(q); const yaw = p.yaw, cy = cam.yaw, s0 = aside(q);
    DF.gateAnswer(false);
    const c = { cls: p.clsId === id, closed: G.ask === null && G.state === "play", dodge: p.state === "dodge",
      out: Math.abs(p.ddx - Math.sin(q.yaw)) < 1e-9 && Math.abs(p.ddz - Math.cos(q.yaw)) < 1e-9, notail: true };
    // the gate's throw is not the player's own dodge: it ends without a tail
    DF.sim(1, () => { if (p.state === "dtail") c.notail = false; });
    // out past the circle (1 m) with room to spare, straight along the way the gate faces, the view as it was
    c.clear = Math.hypot(o.x - p.x, o.z - p.z) > 2 && Math.abs(aside(q) - s0) < 0.3 && ahead(q) > 1;
    c.view = cam.yaw === cy && p.yaw === yaw; c.stays = G.zone === "hub" && !G.trans && G.ask === null && p.state === "free";
    if (!Object.values(c).every(Boolean)) bad.push([id, c, +p.x.toFixed(2), +p.z.toFixed(2)]);
  }
  DF.setClass(was); DF.enterHub();
  return { pass: bad.length === 0, bad };`),
  step("walked in sideways, thrown straight out", `
  DF.enterHub(); const q = G.world.portals[0], p = G.player, o = DF.portalFront(q, -0.75), i = DF.portalFront(q, -0.25), side = q.yaw + Math.PI / 2;
  p.x = i.x; p.z = i.z; p.yaw = cam.yaw = side; DF.sim(0.1); const asked = !!G.ask && G.state === "enter";
  DF.gateAnswer(false); DF.sim(1);
  const c = { asked, clear: Math.hypot(o.x - p.x, o.z - p.z) > 2 && aside(q) < 0.3 && ahead(q) > 1, view: cam.yaw === side && p.yaw === side };
  return { pass: Object.values(c).every(Boolean), c, at: [p.x, p.z] };`),
  step("no second question until the player has left", `${toGate}
  DF.enterHub(); const q = G.world.portals[0], p = G.player, o = DF.portalFront(q, -0.75); toGate(q);
  DF.gateAnswer(false); const c = { off: G.askOff === true };
  // kept in the circle after the answer: not asked again
  const i = DF.portalFront(q, -0.25); p.x = i.x; p.z = i.z; p.state = "free"; DF.sim(0.5);
  c.held = Math.hypot(o.x - p.x, o.z - p.z) < 1 && G.ask === null && G.askOff === true && G.zone === "hub" && !G.trans;
  // once outside the circle it is ready again
  stand(q, 3); DF.sim(0.1); c.ready = G.askOff === false && G.ask === null;
  toGate(q); c.again = !!G.ask && G.state === "enter";
  DF.gateAnswer(false); DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a world swap under the question closes it", `${toGate}
  DF.enterHub(); toGate(G.world.portals[0]); const asked = !!G.ask && G.state === "enter"; DF.enterHub();
  const a = G.ask === null && G.askOff === false && G.state === "play";
  toGate(G.world.portals[0]); DF.gateAnswer(false); const off = G.askOff === true; DF.enterHub();
  return { pass: asked && a && off && G.askOff === false, asked, a, off };`),
  astep("the question is a screen", `
  DF.enterHub(); DF.show("play"); const shown = await asked();
  const kids = [...scr.children].map((e) => e.tagName + (e.className ? "." + e.className : "")), btn = [...scr.querySelectorAll("button")];
  const fits = btn.every((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  const c = { shown, state: G.state === "enter", text: document.getElementById("enterQ").textContent === "Enter The Cave (E-rank)?",
    kids: kids.join(" ") === "H1 DIV.row", btn: btn.map((b) => b.id + ":" + b.textContent).join("|") === "btnEnter:Enter|btnStay:Stay out", fits,
    only: document.querySelectorAll(".scr.show").length === 1, hud: document.getElementById("hud").classList.contains("show"),
    first: btn[0].hasAttribute("data-padfirst") };
  return { pass: Object.values(c).every(Boolean), c, kids };`, { wait: 600, shot: "t8-enter" }),
  astep("an answer in the screen's first moment is ignored", `
  DF.gateAnswer(false); DF.enterHub(); DF.show("play"); const shown = await asked(), a = G.ask;
  DF.enterAnswer(true); document.getElementById("btnEnter").click(); document.getElementById("btnStay").click(); if (!DF.TOUCH.on) { key("Enter"); key("Escape"); }
  const c = { shown, early: G.ask === a && G.state === "enter" && !G.trans && G.player.state !== "dodge" && up() };
  await ready(); document.getElementById("btnEnter").click();
  c.late = G.ask === null && G.state === "play" && !!G.trans && !up();
  DF.sim(4, () => G.zone === "hub" || !!G.trans); c.cave = G.zone === "cave";
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("the Stay out button throws the player out", `
  DF.enterHub(); DF.show("play"); const shown = await asked(); await ready(); const cy = cam.yaw;
  document.getElementById("btnStay").click(); const p = G.player;
  const c = { shown, closed: G.ask === null && G.state === "play" && !up(), dodge: p.state === "dodge", lock: lock.n === (DF.TOUCH.on ? 0 : 1) };
  DF.sim(1); c.out = circle() > 2 && G.zone === "hub" && !G.trans && cam.yaw === cy;
  return { pass: Object.values(c).every(Boolean), c, n: lock.n };`),
  astep("Space does not answer, Enter enters", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.enterHub(); DF.show("play"); const shown = await asked(), a = G.ask; await ready();
  key("Space"); const c = { shown, space: G.ask === a && G.state === "enter" && up() };
  key("Enter"); c.enter = G.ask === null && G.state === "play" && !!G.trans && !up() && lock.n === 1;
  DF.sim(4, () => G.zone === "hub" || !!G.trans); c.cave = G.zone === "cave";
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("Esc stays out and does not ask for the mouse", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.enterHub(); DF.show("play"); const shown = await asked(); await ready(); G.noLock = false;
  key("Escape"); const p = G.player;
  const c = { shown, closed: G.ask === null && G.state === "play" && !up(), dodge: p.state === "dodge", lock: lock.n === 0 && G.noLock === false };
  DF.sim(1); c.out = circle() > 2 && G.zone === "hub";
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("a controller: A enters from the first focus, B stays out", `
  const mk = (b) => ({ id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", index: 0, connected: true, mapping: "standard", timestamp: performance.now(),
    buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: i === b, value: i === b ? 1 : 0 })), axes: [0, 0, 0, 0] });
  const was2 = Object.getOwnPropertyDescriptor(navigator, "getGamepads"); let list = [];
  Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => list });
  const press = (b) => { list = [mk(b)]; DF.PAD.poll(1 / 60); list = [mk(-1)]; DF.PAD.poll(1 / 60); };
  const c = {};
  try {
    DF.enterHub(); DF.show("play"); list = [mk(-1)]; DF.PAD.poll(1 / 60);
    // B is the dodge: held as the player goes in, it answers nothing
    c.shown = await asked(); list = [mk(1)]; DF.PAD.poll(1 / 60); await ready(); DF.PAD.poll(1 / 60);
    c.heldB = !!G.ask && G.state === "enter"; list = [mk(-1)]; DF.PAD.poll(1 / 60);
    c.focus = DF.PAD.focus === document.getElementById("btnEnter");
    press(1); c.b = G.ask === null && G.state === "play" && G.player.state === "dodge" && !up();
    DF.sim(1, () => { DF.PAD.poll(1 / 60); }); c.out = circle() > 2 && G.zone === "hub" && !G.trans;
    c.shown2 = await asked(); await ready(); DF.PAD.poll(1 / 60);
    press(0); c.a = G.ask === null && G.state === "play" && !!G.trans;
    DF.sim(4, () => G.zone === "hub" || !!G.trans); c.cave = G.zone === "cave";
  } finally {
    list = []; DF.PAD.poll(1 / 60); DF.PAD.setActive(false);
    if (was2) Object.defineProperty(navigator, "getGamepads", was2); else delete navigator.getGamepads;
  }
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("the touch Back gesture stays out", `
  if (!DF.TOUCH.on) return { pass: true, skipped: "no touch" };
  DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  dispatchEvent(new PopStateEvent("popstate")); const p = G.player;
  const c = { shown, closed: G.ask === null && G.state === "play" && !up(), dodge: p.state === "dodge" };
  DF.sim(1); c.out = circle() > 2 && G.zone === "hub";
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("a D gate asks by its own name, and an answer from a test closes the screen", `
  const g = DF.gateDef("grove"), was = g.live; g.live = true; const c = {};
  try {
    DF.clearGate("cave", "fighter"); DF.enterHub(); DF.show("play"); const q = G.world.portals.find((o) => o.gate === "grove"); c.shown = await asked(q);
    c.d = q.open && q.rank === "D" && G.world.mouths[1].open && document.getElementById("enterQ").textContent === "Enter Glowcap Grove (D-rank)?";
    DF.gateAnswer(false); await draw(); c.closed = !up() && G.state === "play";
  } finally { g.live = was; DF.resetCleared(); }
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("leaving for the main menu under the question closes it", `
  DF.enterHub(); DF.show("play"); const shown = await asked(); DF.toTitle(); await draw();
  const c = { shown, title: G.state === "title" && !up() && G.ask === null && document.querySelectorAll(".scr.show").length === 1 };
  DF.enterHub(); DF.show("play"); await draw(); c.play = G.state === "play" && !up();
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("Enter answers by the button that has the focus", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  document.getElementById("btnStay").focus(); key("Enter"); const p = G.player;
  const c = { shown, stay: G.ask === null && G.state === "play" && !G.trans && p.state === "dodge" };
  DF.sim(1); c.out = circle() > 2 && G.zone === "hub" && !G.trans;
  c.shown2 = await asked(); await ready(); document.getElementById("btnEnter").focus(); key("Enter");
  c.enter = G.ask === null && !!G.trans; DF.sim(4, () => G.zone === "hub" || !!G.trans); c.cave = G.zone === "cave";
  document.activeElement.blur();
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("a press inside the guard starts the guard again", `
  // real time: a try whose waits ran long says nothing and is made again
  let c = null;
  for (let i = 0; i < 6 && !c; i++) {
    DF.gateAnswer(false); DF.enterHub(); DF.show("play"); const shown = await asked(), a = G.ask, t0 = performance.now();
    await sleep(200); const t1 = performance.now(); document.getElementById("btnEnter").click();
    await sleep(250); const t2 = performance.now(); document.getElementById("btnEnter").click();
    if (t1 - t0 > 330 || t2 - t1 > 330 || t2 - t0 < 370) continue;
    c = { shown, held: G.ask === a && G.state === "enter" && !G.trans };
    await ready(); document.getElementById("btnEnter").click(); c.then = G.ask === null && !!G.trans;
  }
  DF.sim(4, () => G.zone === "hub" || !!G.trans);
  return { pass: !!c && Object.values(c).every(Boolean), c };`),
  astep("the answers are clear of where the mouse is freed", `
  // the mouse comes back where play took it: over Resume, Rise again or Enter the hall
  // no part of an answer may lie over any part of one of those
  const at = {}, box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  for (const [scrn, id] of [["pause", "btnResume"], ["dead", "btnRise"]]) { DF.enterHub(); DF.show(scrn); at[id] = box(id); }
  DF.show("title"); document.getElementById("btnSolo").click(); at.btnPlay = box("btnPlay");
  DF.enterHub(); DF.show("play"); const shown = await asked(), ans = [box("btnEnter"), box("btnStay")];
  const over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const under = Object.entries(at).filter(([, r]) => ans.some((b) => over(r, b))).map(([id]) => id);
  const sized = [...Object.values(at), ...ans].every((r) => r[2] > r[0] && r[3] > r[1]);
  DF.gateAnswer(false); DF.sim(1);
  return { pass: shown && sized && under.length === 0, under, at, ans };`),
  step("a gate does not ask under another screen", `
  DF.enterHub(); const q = G.world.portals[0], p = G.player, o = DF.portalFront(q, -0.25);
  p.x = o.x; p.z = o.z; G.state = "pause"; DF.sim(0.5);
  const quiet = G.ask === null && G.state === "pause" && G.zone === "hub" && !G.trans;
  G.state = "play"; DF.sim(0.1); const asks = !!G.ask && G.state === "enter";
  DF.gateAnswer(false); DF.sim(1);
  return { pass: quiet && asks, quiet, asks };`),
  step("sealed arches and mouths are solid", `
  DF.resetCleared(); DF.enterHub(); const w = G.world, at = [];
  const shut = w.portals.filter((q) => !q.open).concat(w.mouths.filter((q) => !q.open));
  for (const q of shut) { stand(q, 3); DF.keys[DF.BIND.fwd] = true; DF.sim(2.5, () => { cam.yaw = q.yaw + Math.PI; }); DF.keys[DF.BIND.fwd] = false; at.push(+ahead(q).toFixed(2)); }
  // player radius is 0.45 and the frame's front face 0.5 behind the point, so
  // the body must stop at the face, having reached it
  return { pass: G.zone === "hub" && shut.length === 27 && at.every((d) => d >= -0.07 && d <= 0.1), at };`),
  step("respawn in the hall is safe", `
  DF.enterHub(); let threw = false; try { DF.respawn(); } catch (e) { threw = true; }
  const p = G.player; return { pass: !threw && G.zone === "hub" && p.state === "free" && p.hp === p.maxHp && G.enemies.length === 1 };`),
  step("return view is clear", `
  // every rank open (every gate built, a gate of each rank below S cleared):
  // a sealed rank's arch is not returned to (the step after the round trips)
  const blocked = [], was = DF.GATES.map((g) => g.live);
  try {
    DF.GATES.forEach((g) => { g.live = true; }); DF.resetCleared();
    for (const r of ["E", "D", "C", "B", "A"]) DF.clearGate(DF.rankGates(r)[0].id, "fighter");
    for (const g of DF.hubArches().map((q) => q.gate)) { DF.enterHub(g); const p = G.player, q = G.world.portals.find((o) => o.gate === g);
      // nothing solid within 6 m straight ahead, and the view is into the room, away from the arch
      if (!G.world.los(p.x, p.z, p.x + Math.sin(p.yaw) * 6, p.z + Math.cos(p.yaw) * 6) || p.yaw !== q.yaw || Math.abs(cam.yaw - p.yaw) > 1e-9) blocked.push(g); }
  } finally { DF.GATES.forEach((g, i) => { g.live = was[i]; }); DF.resetCleared(); DF.enterHub(); }
  return { pass: blocked.length === 0, blocked };`),
  step("every arch's No lands on floor outside it", `const w = DF.genHub(), out = [];
  for (const q of w.portals) { const f = DF.portalFront(q, 4);
    if (!(w.fieldAt(f.x, f.z) > 0.5)) out.push(q.gate); }
  return { pass: out.length === 0, out };`),
  step("every open arch's No, played, lands outside its trigger", `
  // with a D gate built and the cave cleared, so a D arch is played too
  const g = DF.gateDef("grove"), was = g.live; g.live = true; const bad = [], seen = [];
  try {
    DF.clearGate("cave", "fighter"); DF.setClass("fighter"); DF.enterHub();
    for (const q of G.world.portals.filter((o) => o.open)) {
      const o = DF.portalFront(q, -0.75), p = G.player; p.x = o.x; p.z = o.z; p.state = "free"; p.posture = 0; G.askOff = false; DF.sim(0.1);
      const asked = !!G.ask && G.ask.gate === q.gate; DF.gateAnswer(false);
      DF.sim(2, () => p.state === "dodge" || p.state === "recover" ? undefined : false); DF.sim(0.2);
      seen.push(q.gate);
      if (!asked || !(Math.hypot(p.x - o.x, p.z - o.z) > 1) || !(G.world.fieldAt(p.x, p.z) > 0) || G.zone !== "hub") bad.push([q.gate, asked, +p.x.toFixed(2), +p.z.toFixed(2)]);
    }
  } finally { g.live = was; DF.resetCleared(); DF.enterHub(); }
  return { pass: bad.length === 0 && seen.join() === "cave,sewer,grove", bad, seen };`),
  step("coming back from a gate lands at its arch", `const res = [];
  for (const g of ["cave", "sewer"]) { DF.newRun(5, g); DF.enterHub(DF.G.gid);
    const q = DF.G.world.portals.find(o => o.gate === g), f = DF.portalFront(q, 3.5), p = DF.G.player;
    res.push(Math.hypot(p.x - f.x, p.z - f.z) < 0.01); }
  return { pass: res.every(Boolean), res };`),
  step("the walk from the hall into the E room", `
  // from the start, through E's mouth, down its corridor and into the room,
  // to the cave's arch, steering by the camera along a route as a player would
  DF.resetCleared(); DF.setClass("fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
  const w = G.world, p = G.player, q = w.portals.find((o) => o.gate === "cave"), f = DF.portalFront(q, 2), R = w.route(p.x, p.z, f.x, f.z, p.r);
  if (!R) return { pass: false, route: null };
  const way = R.concat([DF.portalFront(q, -0.75)]), m = w.mouths[0], seen = { mouth: false, corridor: false, room: false };
  let k = 0; DF.keys[DF.BIND.fwd] = true;
  const n = DF.sim(20, () => { if (G.ask) return false;
    while (k < way.length - 1 && Math.hypot(way[k].x - p.x, way[k].z - p.z) < 0.5) k++;
    cam.yaw = Math.atan2(way[k].x - p.x, way[k].z - p.z);
    if (Math.abs(p.x - m.x) < 1.5 && p.z > 16.5 && p.z < 17.5) seen.mouth = true;
    if (p.z > 18 && p.x > 11 && p.x < 19) seen.corridor = true;
    if (p.x > 19) seen.room = true; });
  DF.keys[DF.BIND.fwd] = false;
  const c = { ...seen, asked: !!G.ask && G.ask.gate === "cave" && G.state === "enter", secs: n / 60 < 15 };
  // the frame loop shows the screen; its text is the question's own
  DF.show("enter"); c.text = document.getElementById("enterQ").textContent === "Enter The Cave (E-rank)?";
  DF.gateAnswer(false); DF.sim(1); DF.show("play");
  return { pass: Object.values(c).every(Boolean), c, at: [+p.x.toFixed(2), +p.z.toFixed(2)], secs: n / 60 };`),
  step("round trips through the portal and the menu", `
  let ok = true; DF.enterHub();
  for (let i = 0; i < 3; i++) { const q = G.world.portals[0]; stand(q, 2);
    DF.keys[DF.BIND.fwd] = true; DF.sim(4, () => (G.ask && DF.gateAnswer(true), G.zone === "hub" || !!G.trans)); DF.keys[DF.BIND.fwd] = false;
    const b = G.enemies.find((e) => e.type === "warden"); ok = ok && G.zone === "cave" && !!b && !b.dead && !G.gate;
    DF.hitEnemy(b, 1e6, 0, {}); ok = ok && G.bossDead; DF.toBase();
    ok = ok && G.zone === "hub" && G.state === "play" && !G.gate && !G.bossDead && G.enemies.length === 1 && G.player.hp === G.player.maxHp; }
  return { pass: ok };`),
  step("entering mid-attack arrives free", `
  DF.setClass("fighter"); DF.enterHub(); const q = G.world.portals[0], p = stand(q, 1.6);
  DF.keys[DF.BIND.fwd] = true; K("light"); let mid = false;
  DF.sim(4, () => { if (G.ask) DF.gateAnswer(true); if (G.zone === "hub" && G.trans && p.state === "attack") mid = true; return G.zone === "hub" || !!G.trans; }); DF.keys[DF.BIND.fwd] = false;
  const P = G.player; return { pass: G.zone === "cave" && P.state === "free" && P.buf === null, mid };`),
  step("a moved portal takes its frame with it", `
  // one open gate on the hall's east wall, facing west into the hall, and
  // none in the rooms: the cave's own place on E's far wall is bare
  const home = DF.hubArches()[0], w = DF.genHub([{ x: 14, z: 0, yaw: -Math.PI / 2, rank: "E", gate: "cave", open: true }]), v = w.pos, hf = DF.portalFront(home, -0.5);
  let frame = false, room = false;
  for (let i = 0; i < v.length; i += 3) {
    if (Math.abs(v[i] - 14.5) < 0.01 && Math.abs(v[i + 2]) < 2 && v[i + 1] > 3) frame = true;
    if (Math.abs(v[i] - hf.x) < 0.01 && Math.abs(v[i + 2] - hf.z) < 2 && v[i + 1] > 3 && v[i + 1] < 4.1) room = true;
  }
  const f = DF.portalFront(w.portals[0], 3.5), at = DF.portalFront(home, -0.3);
  return { pass: frame && !room && w.fieldAt(14.45, 0) < 0.1 && w.fieldAt(at.x, at.z) > 0.5 && Math.abs(f.x - 10.5) < 0.01 && w.lights.length === 44 && w.portals.length === 1 && w.mouths.length === 6, frame, room };`),
  step("zone air is not shared", `
  DF.enterHub(); const a = DF.R.env.amb[0]; DF.R.env.amb[0] = 9; DF.enterHub(); const hub = DF.R.env.amb[0];
  DF.enterCave("cave", 99); const c = DF.R.env.fogD; DF.R.env.fog[0] = 9; DF.enterCave("cave", 99); const cave = DF.R.env.fog[0]; DF.enterHub();
  return { pass: hub === a && cave !== 9 && c === 0.03, hub, cave };`),
  step("pause hides the fade", `
  DF.enterHub(); G.trans = { t: 0.2, gate: "cave", swapped: false }; G.fade = 0.5; DF.show("pause"); return { pass: true };`),
  { wait: 400 },
  step("pause hides the fade, checked", `
  const fd = document.getElementById("fade"), hud = document.getElementById("hud"), hp = document.getElementById("hpF"), r = hp.getBoundingClientRect();
  const hidden = getComputedStyle(fd).opacity === "0";
  // the pause menu covers the health fill, as it covers the rest of the HUD
  // (t10 "menus cover the health bar")
  hud.style.pointerEvents = "auto"; const top = document.elementFromPoint(r.left + 2, r.top + 2); hud.style.pointerEvents = "";
  const covered = !!top && document.getElementById("scr-pause").contains(top);
  G.trans = null; G.fade = 0; DF.show("title"); window.__t0 = G.t;
  return { pass: hidden && covered, hidden, top: top && top.id };`),
  { wait: 500 },
  step("the title backdrop animates", `
  const moved = G.t - window.__t0; DF.enterHub(); DF.show("play"); return { pass: moved > 0.2, moved };`),
];
