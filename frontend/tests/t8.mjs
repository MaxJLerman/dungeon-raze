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
  const list = document.getElementById("enterList"), rows = () => [...document.querySelectorAll("#enterList .gaterow")];
  const row = (id) => document.querySelector('#enterList .gaterow[data-gate="' + id + '"]');
  const mid = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const inView = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; };
  const inList = (e) => { const r = e.getBoundingClientRect(), b = list.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
  ${GATES}
  try { ${body} } finally { cv.requestPointerLock = was; G.noLock = false; DF.HUB_OPT.pick = true; } })()`,
  ...extra,
});
// withGates(rank, n, fn): n live test gates added after the rank's last for
// the length of fn (awaited), then taken out of GATES and GATE_BY_ID
const GATES = `const withGates = async (rank, n, fn) => { const G0 = DF.GATES, at = G0.indexOf(DF.rankGates(rank).at(-1)) + 1;
    const add = [...Array(n)].map((_, i) => ({ id: "t" + i, rank, name: "Test Gate " + i, live: true, two: false, big: false }));
    G0.splice(at, 0, ...add); for (const g of add) DF.GATE_BY_ID[g.id] = g;
    try { return await fn(); } finally { G0.splice(at, n); for (const g of add) delete DF.GATE_BY_ID[g.id]; } };`;
export default [
  step("hub world", `
  const w = DF.genHub(), P = w.portals, f = (o) => w.fieldAt(o.x, o.z);
  const front = P.map((q) => DF.portalFront(q, 3.5));
  const pillars = [-12, 12].flatMap((x) => [-9, -1, 7].map((z) => ({ x, z })));
  const c = {
    arrays: ["nodes","edges","path","shrines","halos","lights","spawns","portals","plaques"].every((k) => Array.isArray(w[k])),
    fns: ["fieldAt","ceilAt","resolve","los"].every((k) => typeof w[k] === "function"),
    hub: w.hub === true && w.nodes.length === 0 && w.shrines.length === 0,
    mesh: w.pos.length > 0 && w.pos.length % 9 === 0 && w.col.length === (w.pos.length / 3) * 4,
    // a portal for every rank on the north wall, E at +X, facing into the
    // hall; a portal stands for its rank and names no gate
    portals: P.length === 6 && P.map((q) => q.rank).join("") === "EDCBAS" && P.every((q, i) => Math.abs(q.x - (11.5 - i * 4.6)) < 1e-9 && q.z === 16 && q.yaw === Math.PI && !("gate" in q)),
    open: P.map((q) => +q.open).join("") === "100000",
    noRooms: !("mouths" in w) && typeof DF.hubArches === "undefined" && typeof DF.hubRooms === "undefined",
    start: w.spawn.x === 0 && w.spawn.z === -10 && w.spawnYaw === 0 && f(w.spawn) >= 1,
    dummy: w.dummySpot.x === -5 && w.dummySpot.z === -1 && f(w.dummySpot) >= 2,
    walls: f({ x: 0, z: 0 }) > 5 && f({ x: 16, z: 0 }) < 0 && f({ x: 0, z: 18 }) < 0,
    pillars: pillars.every((q) => f(q) < 0),
    reach: P.every((q) => f(q) >= 0.4) && front.every((q) => f(q) >= 2),
    // every portal in sight from the start and from its return point
    sight: front.every((q) => w.los(w.spawn.x, w.spawn.z, q.x, q.z)) && P.every((q, i) => w.los(front[i].x, front[i].z, q.x, q.z)),
    ceil: w.ceilAt(0, 0) === 7,
    // the hall's braziers (4), the library's (3), E's open portal, the
    // cool wash and the lectern's
    lights: w.lights.length === 10,
    names: DF.GRADES.E.name === "E-rank gate" && DF.GRADES.S.name === "S-rank gate",
  };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("boots into the hall", `return { pass: G.zone === "hub" && G.world.hub === true && G.state === "play", zone: G.zone };`),
  step("E portal leads to a cave", `
  DF.enterHub(); const q = G.world.portals[0], p = stand(q, 3); DF.keys[DF.BIND.fwd] = true;
  let peak = 0, hurt = null;
  DF.sim(4, () => { if (G.ask) DF.gateAnswer("cave"); if (G.trans) { peak = Math.max(peak, G.fade); if (hurt === null) hurt = DF.hurtPlayer(50, null, { px: p.x, pz: p.z - 1 }); } return G.zone === "hub" || !!G.trans; });
  DF.keys[DF.BIND.fwd] = false; const P = G.player;
  const c = { zone: G.zone === "cave", grade: G.gid === "cave" && G.grade === "E", done: !G.trans && G.fade === 0, peak: peak > 0.95, hurt: hurt === "none",
    cave: G.world.shrines.length > 0 && G.enemies.some((e) => e.type === "warden"), fresh: P.state === "free" && P.hp === P.maxHp,
    msg: G.msgs.some((m) => m.text === "THE CAVE · E-RANK") };
  return { pass: Object.values(c).every(Boolean), c };`),
  step("sealed portals do nothing", `
  DF.resetCleared(); DF.enterHub(); const w = G.world, shut = w.portals.filter((q) => !q.open);
  let ok = shut.length === 5;
  for (const q of shut) { stand(q, 3); DF.keys[DF.BIND.fwd] = true; DF.sim(2.5, () => { cam.yaw = q.yaw + Math.PI; }); DF.keys[DF.BIND.fwd] = false; ok = ok && G.zone === "hub" && !G.trans && !G.ask; }
  return { pass: ok };`),
  step("D opens with E cleared, and only the Grove in it", `
  const opens = () => G.world.portals.map((q) => +q.open).join("");
  DF.resetCleared(); DF.enterHub(); const before = opens();
  DF.clearGate("cave", "fighter"); DF.enterHub(); const after = opens();
  const c = { before: before === "100000", after: after === "110000", d: G.world.portals[1].rank === "D" && G.world.portals[1].open,
    pick: [...Array(40)].every(() => DF.gatePick("D") === "grove") };
  // every portal but E's and D's stays sealed with the cave cleared
  c.sealed = true;
  for (const r of G.world.portals.slice(2)) { stand(r, 3); DF.keys[DF.BIND.fwd] = true; DF.sim(2.5, () => { cam.yaw = r.yaw + Math.PI; }); DF.keys[DF.BIND.fwd] = false;
    c.sealed = c.sealed && !r.open && G.zone === "hub" && !G.trans && ahead(r) > -0.1; }
  DF.resetCleared(); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c, before, after };`),
  step("return to base", `
  DF.enterCave("cave", 99); DF.enterHub(G.gid); const p = G.player, q = G.world.portals[0], f = DF.portalFront(q, 3.5);
  // in front of its rank's portal, looking toward the middle of the hall
  const at = Math.hypot(p.x - f.x, p.z - f.z) < 0.01 && Math.cos(p.yaw) < -0.5;
  DF.sim(2); return { pass: at && G.zone === "hub" && !G.trans && G.checkpoint === null };`),
  step("return from a gate behind a sealed portal lands at the spawn", `
  // a gate whose rank is not open (the dev menu's Enter a gate, with E not
  // yet cleared) has its rank's portal sealed: the player is not put in
  // front of bricks
  DF.resetCleared(); DF.enterHub(); const sp = [G.player.x, G.player.z, G.player.yaw];
  DF.newRun(5, "grove"); const g = G.gid; DF.enterHub(G.gid); const p = G.player, q = G.world.portals.find((o) => o.rank === "D");
  const f = DF.portalFront(q, 3.5);
  const c = { grove: g === "grove" && !q.open, spawn: p.x === sp[0] && p.z === sp[1] && p.yaw === sp[2], notArch: Math.hypot(p.x - f.x, p.z - f.z) > 5, floor: G.world.fieldAt(p.x, p.z) > 0.5 };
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
  // in the hall before E's and D's portals, facing the north wall
  const p = G.player; p.x = 9; p.z = 8; p.yaw = cam.yaw = 0; cam.pitch = 0.1; cam.px = p.x; cam.pz = p.z;
  return { pass: Object.values(c).every(Boolean), c }; })()`,
  },
  { wait: 500 },
  step("hall HUD", `${shown}
  const L = [...document.querySelectorAll("#plabels > *")].filter((e) => getComputedStyle(e).display !== "none");
  const open = L.find((e) => e.textContent.trim() === "E-rank gate"), sealed = L.find((e) => e.textContent.trim() === "D-rank gate · Sealed");
  // a portal's label is its rank's, never a gate's name
  const names = DF.GATES.map((g) => g.name);
  const c = { open: !!open && !open.classList.contains("sealed"), sealed: !!sealed && sealed.classList.contains("sealed"),
    noNames: !L.some((e) => names.some((t) => e.textContent.trim().startsWith(t))), map: !shown("map"), fade: getComputedStyle(document.getElementById("fade")).opacity === "0" };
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
  let at = null; DF.sim(4, () => { if (G.ask) DF.gateAnswer("cave"); if (G.trans && at === null) at = ahead(q); return G.zone === "hub" || !!G.trans; });
  DF.keys[DF.BIND.fwd] = false;
  // the frame's front face is 0.5 m behind the arch's point; the fade must not start out on the floor ring
  return { pass: G.zone === "cave" && at !== null && at <= 0.3, at };`),
  step("a gate asks first", `${toGate}
  DF.enterHub(); const q = G.world.portals[0], p = G.player, o = DF.portalFront(q, -0.75); toGate(q);
  const a = G.ask, c = { ask: !!a && a.rank === "E" && !("gate" in a), state: G.state === "enter", inside: Math.hypot(o.x - p.x, o.z - p.z) < 1, hub: G.zone === "hub", still: !G.trans };
  // it asks once and nothing travels while it waits
  DF.keys[DF.BIND.fwd] = true; DF.sim(1); DF.keys[DF.BIND.fwd] = false;
  c.waits = G.ask === a && G.state === "enter" && G.zone === "hub" && !G.trans;
  DF.gateAnswer(false); DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c };`),
  step("gatePick picks only open gates", `
  DF.resetCleared(); const seen = new Set(); let ok = true;
  for (let i = 0; i < 400; i++) { const g = DF.gatePick("E"); seen.add(g); ok = ok && (g === "cave" || g === "sewer"); }
  const c = { solo: ok && seen.size === 2, coop: [...Array(50)].every(() => DF.gatePick("E", true) === "cave"), none: DF.gatePick("C") === null, sealedD: DF.gatePick("D") === null };
  return { pass: Object.values(c).every(Boolean), c, seen: [...seen] };`),
  step("a picked gate goes there", `${toGate}
  DF.resetCleared(); DF.enterHub(); toGate(G.world.portals[0]); const asked = !!G.ask; DF.gateAnswer("sewer");
  const c = { asked, trip: !!G.trans && G.trans.gate === "sewer" && G.ask === null && G.state === "play" };
  DF.sim(4, () => G.zone === "hub" || !!G.trans); c.sewer = G.zone === "cave" && G.gid === "sewer" && G.grade === "E";
  DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("a gate of another rank or a sealed one is refused", `${toGate}
  DF.resetCleared(); DF.enterHub(); toGate(G.world.portals[0]); const a = G.ask, c = {};
  for (const g of ["grove", "wood", "nope", "__proto__"]) { DF.gateAnswer(g); c[g] = G.ask === a && G.state === "enter" && !G.trans && G.player.state !== "dodge"; }
  DF.gateAnswer(true); c.random = !!G.trans && ["cave", "sewer"].includes(G.trans.gate);
  DF.sim(4, () => G.zone === "hub" || !!G.trans); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
  step("Enter goes in", `${toGate}
  DF.enterHub(); toGate(G.world.portals[0]); const asked = !!G.ask; DF.gateAnswer(true);
  const c = { asked, closed: G.ask === null && G.state === "play", fades: !!G.trans && G.zone === "hub" };
  DF.sim(4, () => (G.ask && DF.gateAnswer(true), G.zone === "hub" || !!G.trans));
  c.cave = G.zone === "cave" && ["cave", "sewer"].includes(G.gid) && G.grade === "E" && !G.trans && G.ask === null;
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
  astep("the menu lists the rank's gates", `
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked();
  const btn = [...scr.querySelectorAll("button")].filter((b) => b.getClientRects().length > 0);
  const fits = btn.filter((b) => !b.classList.contains("gaterow")).every(inView) && rows().every((r) => inView(r) || !inList(r));
  const c = { shown, state: G.state === "enter", text: document.getElementById("enterQ").textContent === "E-rank gate",
    ids: rows().map((r) => r.dataset.gate).join() === "cave,sewer,wood,station",
    names: rows().map((r) => r.querySelector(".gname").textContent).join() === "The Cave,The Sewer,Hollow Wood,Drowned Station",
    sealed: rows().map((r) => +r.disabled).join("") === "0011" && rows().every((r) => r.disabled === /Sealed/.test(r.textContent)),
    random: !!document.getElementById("btnRandom").getClientRects().length && document.getElementById("btnRandom").textContent === "Random",
    stay: !!document.getElementById("btnStay").getClientRects().length, noEnter: !document.getElementById("btnEnter").getClientRects().length,
    focus: document.activeElement === row("cave") && row("cave").hasAttribute("data-padfirst"), fits, top: list.scrollTop === 0,
    only: document.querySelectorAll(".scr.show").length === 1, hud: document.getElementById("hud").classList.contains("show") };
  return { pass: Object.values(c).every(Boolean), c };`, { wait: 600, shot: "t8-enter" }),
  astep("a row goes to its gate", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  await __click(...mid(row("sewer"))); const c = { shown, trip: G.ask === null && G.state === "play" && !!G.trans && G.trans.gate === "sewer" && !up() };
  DF.sim(4, () => G.zone === "hub" || !!G.trans); c.sewer = G.gid === "sewer"; DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("a sealed row does nothing", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(), a = G.ask; await ready();
  await __click(...mid(row("wood"))); row("wood").click();
  const c = { shown, still: G.ask === a && G.state === "enter" && !G.trans && up() };
  DF.gateAnswer(false); DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("Random goes to an open gate", `
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  document.getElementById("btnRandom").click();
  const c = { shown, trip: G.ask === null && !!G.trans && ["cave", "sewer"].includes(G.trans.gate) };
  DF.sim(4, () => G.zone === "hub" || !!G.trans); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("keys: arrows move, Enter picks, Escape stays out", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready(); const c = { shown };
  // Space, the dodge, answers nothing even with a row focused
  await __key("Space"); c.space = G.state === "enter" && !G.trans && document.activeElement === row("cave");
  await __key("ArrowDown"); c.sewer = document.activeElement === row("sewer");
  await __key("ArrowDown"); c.skips = document.activeElement === document.getElementById("btnRandom");
  await __key("ArrowUp"); c.back = document.activeElement === row("sewer") && G.state === "enter";
  await __key("Enter"); c.enter = G.ask === null && !!G.trans && G.trans.gate === "sewer";
  DF.sim(4, () => G.zone === "hub" || !!G.trans); DF.enterHub(); DF.show("play");
  c.shown2 = await asked(); await ready(); await __key("Escape"); c.esc = G.ask === null && G.player.state === "dodge" && G.askOff === true;
  DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("a focused row looks pressed, with no outline", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  const BONE = "rgb(232, 226, 212)", ABYSS = "rgb(5, 7, 12)";
  const look = (e) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, fg: s.color, ol: s.outlineStyle }; };
  const pressed = (e) => { const l = look(e); return l.bg === BONE && l.fg === ABYSS && l.ol === "none"; };
  // the mouse away from the list, so no row is under it
  await __mouse(5, 5);
  await __key("ArrowDown"); await draw();
  const c = { shown, sewer: document.activeElement === row("sewer") && pressed(row("sewer")), cave: !pressed(row("cave")), random: !pressed(document.getElementById("btnRandom")) };
  await __key("ArrowUp"); await draw(); c.back = pressed(row("cave")) && !pressed(row("sewer"));
  const seen = { sewer: look(row("sewer")), cave: look(row("cave")) };
  DF.gateAnswer(false); DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c, seen };`),
  astep("the list scrolls with the wheel", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  return await withGates("E", 6, async () => {
    DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
    const R = document.getElementById("btnRandom"), S = document.getElementById("btnStay");
    const c = { shown, ten: rows().length === 10, long: list.scrollHeight > list.clientHeight + 20, hid: !inList(rows().at(-1)), btns: inView(R) && inView(S) };
    // a part of the next row shows below the last whole one
    const part = rows().find((r) => { const a = r.getBoundingClientRect(), b = list.getBoundingClientRect(); return a.top < b.bottom - 4 && a.bottom > b.bottom + 4; });
    c.part = !!part;
    await __wheel(...mid(list), 300); await draw();
    c.wheel = list.scrollTop > 0 && G.state === "enter" && !G.trans; c.btns2 = inView(R) && inView(S);
    DF.gateAnswer(false); DF.sim(1);
    return { pass: Object.values(c).every(Boolean), c, st: list.scrollTop };
  });`),
  astep("a mouse drag scrolls and picks nothing", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  return await withGates("E", 6, async () => {
    DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
    const [x, y] = mid(row("sewer"));
    // let go over an open row, inside the list: the row moved with the
    // pointer, so it is the one the drag began on
    await __mouseDown(x, y); for (let i = 1; i <= 4; i++) await __mouse(x, y - i * 10);
    const under = document.elementFromPoint(x, y - 40), onRow = !!(under && under.closest(".gaterow:not([disabled])"));
    await __mouseUp(x, y - 40);
    const c = { shown, onRow, scrolled: list.scrollTop > 20, still: G.state === "enter" && !G.trans && !!G.ask };
    // let go over another row, dragging down at the list's top
    list.scrollTop = 0; await draw();
    const [cx, cy] = mid(row("cave"));
    await __mouseDown(cx, cy); for (let i = 1; i <= 5; i++) await __mouse(cx, cy + i * 10);
    const under2 = document.elementFromPoint(cx, cy + 50); c.onRow2 = !!(under2 && under2.closest(".gaterow") && under2.closest(".gaterow") !== row("cave"));
    await __mouseUp(cx, cy + 50); c.still2 = G.state === "enter" && !G.trans && !!G.ask;
    // a plain click still picks: the cave's row, scrolled back into view
    list.scrollTop = 0; await draw(); await __click(...mid(row("cave"))); c.click = !!G.trans && G.trans.gate === "cave";
    DF.sim(4, () => G.zone === "hub" || !!G.trans); DF.enterHub();
    return { pass: Object.values(c).every(Boolean), c, st: list.scrollTop };
  });`),
  astep("a drag let go off the list leaves the next Enter its own", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  return await withGates("E", 6, async () => {
    DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
    const [x, y] = mid(row("sewer"));
    await __mouseDown(x, y); for (let i = 1; i <= 6; i++) await __mouse(x, y - i * 20); await __mouseUp(x, y - 120);
    const c = { shown, scrolled: list.scrollTop > 60, still: G.state === "enter" && !G.trans, focus: document.activeElement === row("sewer") };
    // the next Enter presses the focused row, not a drag's leftover
    await __key("Enter"); c.enter = !!G.trans && G.trans.gate === "sewer";
    DF.sim(4, () => G.zone === "hub" || !!G.trans); DF.enterHub();
    return { pass: Object.values(c).every(Boolean), c, st: list.scrollTop };
  });`),
  astep("a drag whose button was let go off the window stops", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  return await withGates("E", 6, async () => {
    DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
    const [x, y] = mid(row("sewer"));
    await __mouseDown(x, y); for (let i = 1; i <= 3; i++) await __mouse(x, y - i * 10);
    const st0 = list.scrollTop;
    // the button came up outside the window, so no pointerup came: the
    // next move has no button held
    dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", pointerId: 1, clientX: x, clientY: y - 140, buttons: 0, bubbles: true }));
    const c = { shown, began: st0 > 0, stopped: list.scrollTop === st0 };
    await __mouseUp(x, y - 30);
    DF.gateAnswer(false); DF.sim(1);
    return { pass: Object.values(c).every(Boolean), c, st0, st: list.scrollTop };
  });`),
  astep("Space's release at the question presses nothing", `
  if (DF.TOUCH.on) return { pass: true, skipped: "touch" };
  DF.resetCleared(); DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  // a browser may press a focused button when Space comes up, even with its
  // press held back: the release must be held back too
  const f = document.activeElement, up = new KeyboardEvent("keyup", { code: "Space", key: " ", bubbles: true, cancelable: true });
  f.dispatchEvent(up);
  const c = { shown, focused: f === row("cave"), held: up.defaultPrevented, still: G.state === "enter" && !G.trans };
  DF.gateAnswer(false); DF.sim(1);
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("with the switch off the question is two buttons", `
  DF.resetCleared(); DF.HUB_OPT.pick = false; DF.enterHub(); DF.show("play"); const shown = await asked(); await ready();
  const vis = (id) => document.getElementById(id).getClientRects().length > 0;
  const c = { shown, text: document.getElementById("enterQ").textContent === "Enter E-rank gate?", noList: !vis("enterList") && !vis("btnRandom"),
    enter: vis("btnEnter") && document.getElementById("btnEnter").textContent === "Enter" && vis("btnStay") };
  if (!DF.TOUCH.on) { c.focus = document.activeElement === document.getElementById("btnEnter"); key("Enter"); }
  else document.getElementById("btnEnter").click();
  c.trip = G.ask === null && !!G.trans && ["cave", "sewer"].includes(G.trans.gate);
  DF.sim(4, () => G.zone === "hub" || !!G.trans); DF.HUB_OPT.pick = true; DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`, { wait: 0 }),
  astep("an answer in the screen's first moment is ignored", `
  DF.gateAnswer(false); DF.enterHub(); DF.show("play"); const shown = await asked(), a = G.ask;
  DF.enterAnswer(true); row("cave").click(); document.getElementById("btnRandom").click(); document.getElementById("btnStay").click(); if (!DF.TOUCH.on) { key("Enter"); key("Escape"); }
  const c = { shown, early: G.ask === a && G.state === "enter" && !G.trans && G.player.state !== "dodge" && up() };
  await ready(); row("cave").click();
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
  key("Enter"); c.enter = G.ask === null && G.state === "play" && !!G.trans && G.trans.gate === "cave" && !up() && lock.n === 1;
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
    c.focus = DF.PAD.focus === row("cave");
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
  astep("a D portal asks by its rank, and an answer from a test closes the screen", `
  const g = DF.gateDef("grove"), was = g.live; g.live = true; const c = {};
  try {
    DF.clearGate("cave", "fighter"); DF.enterHub(); DF.show("play"); const q = G.world.portals.find((o) => o.rank === "D"); c.shown = await asked(q);
    c.d = q.open && G.ask.rank === "D" && document.getElementById("enterQ").textContent === "D-rank gate" && rows().map((r) => +r.disabled).join("") === "1101";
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
  c.shown2 = await asked(); await ready(); row("sewer").focus(); key("Enter");
  c.enter = G.ask === null && !!G.trans && G.trans.gate === "sewer"; DF.sim(4, () => G.zone === "hub" || !!G.trans); c.cave = G.zone === "cave";
  document.activeElement.blur(); DF.enterHub();
  return { pass: Object.values(c).every(Boolean), c };`),
  astep("a press inside the guard starts the guard again", `
  // real time: a try whose waits ran long says nothing and is made again
  let c = null;
  for (let i = 0; i < 6 && !c; i++) {
    DF.gateAnswer(false); DF.enterHub(); DF.show("play"); const shown = await asked(), a = G.ask, t0 = performance.now();
    await sleep(200); const t1 = performance.now(); row("cave").click();
    await sleep(250); const t2 = performance.now(); row("cave").click();
    if (t1 - t0 > 330 || t2 - t1 > 330 || t2 - t0 < 370) continue;
    c = { shown, held: G.ask === a && G.state === "enter" && !G.trans };
    await ready(); row("cave").click(); c.then = G.ask === null && !!G.trans;
  }
  DF.sim(4, () => G.zone === "hub" || !!G.trans);
  return { pass: !!c && Object.values(c).every(Boolean), c };`),
  astep("the answers are clear of where the mouse is freed", `
  // the mouse comes back where play took it: over Resume, Rise again or Enter the hall
  // no part of an answer may lie over any part of one of those
  const at = {}, box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  for (const [scrn, id] of [["pause", "btnResume"], ["dead", "btnRise"]]) { DF.enterHub(); DF.show(scrn); at[id] = box(id); }
  DF.show("title"); document.getElementById("btnSolo").click(); at.btnPlay = box("btnPlay");
  DF.enterHub(); DF.show("play"); const shown = await asked(), ans = [...scr.querySelectorAll("button")].filter((b) => b.getClientRects().length > 0).map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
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
  step("sealed portals are solid", `
  DF.resetCleared(); DF.enterHub(); const w = G.world, at = [];
  const shut = w.portals.filter((q) => !q.open);
  for (const q of shut) { stand(q, 3); DF.keys[DF.BIND.fwd] = true; DF.sim(2.5, () => { cam.yaw = q.yaw + Math.PI; }); DF.keys[DF.BIND.fwd] = false; at.push(+ahead(q).toFixed(2)); }
  // player radius is 0.45 and the frame's front face 0.5 behind the point, so
  // the body must stop at the face, having reached it
  return { pass: G.zone === "hub" && shut.length === 5 && at.every((d) => d >= -0.07 && d <= 0.1), at };`),
  step("respawn in the hall is safe", `
  DF.enterHub(); let threw = false; try { DF.respawn(); } catch (e) { threw = true; }
  const p = G.player; return { pass: !threw && G.zone === "hub" && p.state === "free" && p.hp === p.maxHp && G.enemies.length === 1 };`),
  step("return view is clear", `
  // every rank open (every gate built, a gate of each rank below S cleared):
  // a sealed rank's portal is not returned to (the step after the round trips)
  const blocked = [], was = DF.GATES.map((g) => g.live);
  try {
    DF.GATES.forEach((g) => { g.live = true; }); DF.resetCleared();
    for (const r of ["E", "D", "C", "B", "A"]) DF.clearGate(DF.rankGates(r)[0].id, "fighter");
    for (const g of DF.GATES.map((o) => o.id)) { DF.enterHub(g); const p = G.player, q = G.world.portals.find((o) => o.rank === DF.gateDef(g).rank);
      // in front of its portal, nothing solid within 10 m straight ahead, and the view is into the hall
      const f = DF.portalFront(q, 3.5);
      if (Math.hypot(p.x - f.x, p.z - f.z) > 0.01 || !G.world.los(p.x, p.z, p.x + Math.sin(p.yaw) * 10, p.z + Math.cos(p.yaw) * 10) || Math.cos(p.yaw) > -0.5 || Math.abs(cam.yaw - p.yaw) > 1e-9) blocked.push(g); }
  } finally { DF.GATES.forEach((g, i) => { g.live = was[i]; }); DF.resetCleared(); DF.enterHub(); }
  return { pass: blocked.length === 0, blocked };`),
  step("every portal's No lands on floor outside it", `const w = DF.genHub(), out = [];
  for (const q of w.portals) { const f = DF.portalFront(q, 4);
    if (!(w.fieldAt(f.x, f.z) > 0.5)) out.push(q.rank); }
  return { pass: out.length === 0, out };`),
  step("every open portal's No, played, lands outside its trigger", `
  // with a D gate built and the cave cleared, so a D arch is played too
  const g = DF.gateDef("grove"), was = g.live; g.live = true; const bad = [], seen = [];
  try {
    DF.clearGate("cave", "fighter"); DF.setClass("fighter"); DF.enterHub();
    for (const q of G.world.portals.filter((o) => o.open)) {
      const o = DF.portalFront(q, -0.75), p = G.player; p.x = o.x; p.z = o.z; p.state = "free"; p.posture = 0; G.askOff = false; DF.sim(0.1);
      const asked = !!G.ask && G.ask.rank === q.rank; DF.gateAnswer(false);
      DF.sim(2, () => p.state === "dodge" || p.state === "recover" ? undefined : false); DF.sim(0.2);
      seen.push(q.rank);
      if (!asked || !(Math.hypot(p.x - o.x, p.z - o.z) > 1) || !(G.world.fieldAt(p.x, p.z) > 0) || G.zone !== "hub") bad.push([q.rank, asked, +p.x.toFixed(2), +p.z.toFixed(2)]);
    }
  } finally { g.live = was; DF.resetCleared(); DF.enterHub(); }
  return { pass: bad.length === 0 && seen.join() === "E,D", bad, seen };`),
  step("coming back from a gate lands at its rank's portal", `const res = [];
  DF.resetCleared(); DF.clearGate("cave", "fighter");
  for (const g of ["cave", "sewer", "grove"]) { DF.newRun(5, g); DF.enterHub(DF.G.gid);
    const q = DF.G.world.portals.find(o => o.rank === DF.gateDef(g).rank), f = DF.portalFront(q, 3.5), p = DF.G.player;
    res.push(Math.hypot(p.x - f.x, p.z - f.z) < 0.01 && Math.cos(p.yaw) < -0.5); }
  DF.resetCleared(); DF.enterHub();
  return { pass: res.every(Boolean), res };`),
  step("round trips through the portal and the menu", `
  let ok = true; DF.enterHub();
  for (let i = 0; i < 3; i++) { const q = G.world.portals[0]; stand(q, 2);
    DF.keys[DF.BIND.fwd] = true; DF.sim(4, () => (G.ask && DF.gateAnswer("cave"), G.zone === "hub" || !!G.trans)); DF.keys[DF.BIND.fwd] = false;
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
  // one open portal on the hall's east wall, facing west into the hall, and
  // none on the north wall: E's own place there is bare
  const home = DF.hubPortals()[0], w = DF.genHub([{ x: 14, z: 0, yaw: -Math.PI / 2, rank: "E", open: true }]), v = w.pos, hf = DF.portalFront(home, -0.5);
  let frame = false, room = false;
  for (let i = 0; i < v.length; i += 3) {
    if (Math.abs(v[i] - 14.5) < 0.01 && Math.abs(v[i + 2]) < 2 && v[i + 1] > 3) frame = true;
    if (Math.abs(v[i] - hf.x) < 0.01 && Math.abs(v[i + 2] - hf.z) < 2 && v[i + 1] > 3 && v[i + 1] < 4.1) room = true;
  }
  const f = DF.portalFront(w.portals[0], 3.5), at = DF.portalFront(home, -0.3);
  return { pass: frame && !room && w.fieldAt(14.45, 0) < 0.1 && w.fieldAt(at.x, at.z) > 0.5 && Math.abs(f.x - 10.5) < 0.01 && w.lights.length === 10 && w.portals.length === 1, frame, room };`),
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
