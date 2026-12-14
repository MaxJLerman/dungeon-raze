// ---------- dev menu: local builds only ----------
// `node frontend/build.mjs --release` (the published page) leaves this folder out.
// Even when it is built in, it turns on only for a page opened from this
// machine, or from a phone on the home network: http: on a private IPv4
// address (10.x.x.x, 172.16.x.x to 172.31.x.x, 192.168.x.x), four numbers and
// nothing else. A published page is a release build with no dev file, so only
// a plain build served on a home network gains the menu this way.
function devHost(loc) {
  if (loc.protocol === "file:") return true;
  if (["localhost", "127.0.0.1", "[::1]"].includes(loc.hostname)) return true;
  if (loc.protocol !== "http:") return false;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(loc.hostname);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if (a > 255 || b > 255 || c > 255 || d > 255) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
// Opens every hidden class for this session. They go in DEV.unlocked, never
// in UNLOCKED, so the save does not learn of them. Returns the ids added.
function devUnlockAll() {
  const added = CLASS_IDS.filter((id) => !classOpen(id));
  for (const id of added) DEV.unlocked.add(id);
  renderPicker();
  devRender();
  return added;
}
// Through any gate, open or not, into a fresh world of the gate gid. Gates
// not built yet get the cave, as GATE_GEN says.
function devGate(gid) {
  enterCave(gid);
  DEV.run = G.world;
  play();
}
// The cave a co-op pair enters, walked alone: E's 36-room cave, with no net.
// Without a seed the cave is a random one, as through the gate.
function devBigCave(seed) {
  enterCave("cave", seed, true);
  DEV.run = G.world;
  play();
}
// ---------- the frame test ----------
// Times frames in four fixed scenes, to take a baseline on a phone. Its own
// requestAnimationFrame chain and the timestamps it is given; the core frame
// loop is not touched, and G.manual (which stops the simulation, not the
// drawing) does not stop it.
const DEV_FRAME_SCENES = ["hall", "cave", "big", "course"];
// The shortest, median, 95th percentile and longest of a list of frame gaps
// (ms), from a sorted copy, each to 0.1. An empty list reads null throughout.
function frameStats(ms) {
  const s = [...ms].sort((a, b) => a - b),
    n = s.length,
    r = (v) => Math.round(v * 10) / 10;
  if (!n) return { n: 0, med: null, p95: null, min: null, max: null };
  return { n, med: r(s[Math.floor(n * 0.5)]), p95: r(s[Math.min(n - 1, Math.floor(n * 0.95))]), min: r(s[0]), max: r(s[n - 1]) };
}
const devLiving = () => G.enemies.filter((e) => !e.dead && !e.gone);
// Enters a scene of the frame test and plays: hall is the hall, cave is
// cave seed 99, big the same seed as a co-op pair's 36-room cave, course the
// test world at the tower's pad, its foot, facing along its lane (the jump's, height.md;
// no enemies, and nothing else is set). In a cave it
// makes the dev run, turns god mode on and stands the player on the node of
// the route with the most living enemies within 25 m (the first on a tie),
// facing their mean position. Returns { scene, enemies, near }.
function devFrameScene(name) {
  if (name === "hall") enterHub();
  else if (name === "course") enterCourse("tower");
  else {
    enterCave("cave", 99, name === "big");
    DEV.run = G.world;
    devGod(true);
  }
  const live = devLiving();
  let near = 0;
  if (name !== "hall" && name !== "course") {
    const w = G.world,
      p = G.player;
    let best = null,
      pack = [];
    for (const id of w.path) {
      const n = w.nodes[id],
        c = live.filter((e) => Math.hypot(e.x - n.x, e.z - n.z) <= 25);
      if (!best || c.length > pack.length) {
        best = n;
        pack = c;
      }
    }
    near = pack.length;
    Object.assign(p, { x: best.x, z: best.z, vx: 0, vz: 0, state: "free", iframe: 0 });
    w.resolve(p, 0.6);
    if (near) {
      const mx = pack.reduce((a, e) => a + e.x, 0) / near,
        mz = pack.reduce((a, e) => a + e.z, 0) / near;
      p.yaw = Math.atan2(mx - p.x, mz - p.z);
    }
    snapCam();
  }
  play();
  return { scene: name, enemies: live.length, near };
}
let frameBusy = false;
// What the frame just drawn drew, read after the core loop's frame: the
// stand-ins queued (RIG_STAT), the upright enemies in view (as render picks
// them), and whether the player was skinned. The frame test is solo, so its
// skinned draws are the player's and the stand-ins' (one draw a mesh of their
// level): any beyond the stand-ins' are the player's.
function devFrameDrew() {
  let up = 0;
  for (const e of G.enemies) if (rigStandIn(e)) up++;
  const b = ASSETS.body("standin"),
    nN = b && b.lods.near ? b.lods.near.length : 0,
    nF = b && b.lods.far ? b.lods.far.length : 0;
  return { near: RIG_STAT.near, far: RIG_STAT.far, up, skinned: R.stats.skinDraws - RIG_STAT.near * nN - RIG_STAT.far * nF > 0 };
}
// Runs secs of real frames: resolves with the gaps between the timestamps of
// consecutive frames, whether the tab was ever hidden, and whether the game
// was ever not in play on a measured frame (a pause skips the update, so such
// a row would read faster than the truth). A hidden tab gets no frames, so a
// timer ends the run once nothing has come for a second and the tab is hidden.
// Over the timed frames it also keeps what was drawn (devFrameDrew): the
// fewest and most stand-ins, the last frame's near and far, the frames with
// upright enemies in view and none drawn as a stand-in, and whether the player
// was skinned in every one.
function devFrameRun(secs) {
  return new Promise((done) => {
    // the gaps, and R.stats.js (the last whole frame() call's time) at each
    const gaps = [],
      js = [],
      drew = { standMin: null, standMax: null, sNear: null, sFar: null, upMax: 0, bare: 0, skinned: null };
    let t0 = null,
      prev = null,
      hid = document.hidden,
      paused = false,
      wall = performance.now(),
      over = false;
    const onVis = () => {
      if (document.hidden) hid = true;
    };
    const end = () => {
      if (over) return;
      over = true;
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(timer);
      const S = R.stats;
      done({ gaps, js, drew, hidden: hid, paused, tris: S.tris, draws: S.draws, figTris: S.figTris, skinDraws: S.skinDraws });
    };
    document.addEventListener("visibilitychange", onVis);
    const timer = setInterval(() => {
      if (document.hidden) hid = true;
      if (document.hidden && performance.now() - wall > 1000) end();
    }, 250);
    const tick = (t) => {
      if (over) return;
      wall = performance.now();
      if (document.hidden) hid = true;
      if (t0 === null) t0 = t;
      else {
        gaps.push(t - prev);
        js.push(R.stats.js);
        const w = devFrameDrew(),
          n = w.near + w.far;
        drew.standMin = drew.standMin === null ? n : Math.min(drew.standMin, n);
        drew.standMax = drew.standMax === null ? n : Math.max(drew.standMax, n);
        drew.sNear = w.near;
        drew.sFar = w.far;
        drew.upMax = Math.max(drew.upMax, w.up);
        if (w.up > 0 && n === 0) drew.bare++;
        drew.skinned = drew.skinned !== false && w.skinned;
        if (G.state !== "play") paused = true;
        if (t - t0 >= secs * 1000) return end();
      }
      prev = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
// Waits while the files a scene of rigged figures asks for come: the core loop
// draws on, and drawing asks for them, until ASSETS.pending() is 0, for at
// most secs. True when nothing is still coming.
async function devFrameFiles(secs) {
  const t0 = performance.now(),
    nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // the scene drawn at least once first, so its figures have asked for their
  // files before pending() is read: two animation frames after the scene was
  // set (the core loop's own frame runs before the second), or the time
  // limit, since a hidden tab gets no frames
  await new Promise((ok) => {
    requestAnimationFrame(() => requestAnimationFrame(ok));
    setTimeout(ok, secs * 1000);
  });
  while (ASSETS.pending() > 0) {
    if (performance.now() - t0 >= secs * 1000) return false;
    await nap(50);
  }
  return true;
}
// Whether a file a rigged scene drew from is "failed": the player's look's
// body and clip sets, and with crowd true the stand-in and its clips.
function devFrameFailed(crowd) {
  const looks = RIG_LOOKS[G.player.clsId],
    look = looks ? looks[0] : null,
    want = [];
  if (look) want.push(["body", look.body], ...look.clips.map((c) => ["clips", c]));
  if (crowd) want.push(["body", "standin"], ["clips", "zombie"]);
  return want.some(([k, n]) => ASSETS.want(k, n) === "failed");
}
// The last line's figures and crowd, from what the rows drew, not from the
// settings: figures rigged only if the player was skinned in every timed frame
// of every row that saw frames; the crowd on only if every row with upright
// enemies in view drew a stand-in in each of those frames. A row with none in
// view (the hall) says nothing about the crowd. Null when no row can say; a
// note when the drawing was not what was asked for. A row whose files had not
// come (late, not timed) is named at the end, so a crowd that could not be
// measured never reads as "no upright enemy in view".
function devFrameSum(rows, asked) {
  const seen = rows.filter((r) => r.n > 0),
    crowdRows = seen.filter((r) => r.upMax > 0),
    late = rows.filter((r) => r.late).map((r) => r.scene),
    figs = seen.length ? (seen.every((r) => r.skinned === true) ? "rigged" : "blocks") : null,
    crowd = crowdRows.length ? crowdRows.every((r) => r.bare === 0 && r.standMax > 0) : null;
  let text = "figures " + (figs || "\u2013");
  if (asked && asked.figs === "rigged" && figs === "blocks")
    text += " (rigged was asked for: files failed, late, or no look for this class, or the skinned draw failed)";
  text += ", crowd " + (crowd === null ? "\u2013" : crowd ? "on" : "off");
  if (asked && asked.crowd && crowd === false)
    text += " (on was asked for: no stand-in was drawn: files failed, late, or figures blocks)";
  else if (asked && asked.crowd && crowd === null && !late.length) text += " (on was asked for: no upright enemy in view)";
  if (late.length) text += "; files not ready in " + late.join(", ") + ", not timed";
  return { figs, crowd, text };
}
// Each scene in turn: enter, wait for its files when figures are rigged (at
// most `files` seconds, 10; a scene whose files did not come is not timed, its
// row and the last line say so; one whose files failed is timed and marked),
// settle seconds, then secs of timed frames. Ends in the hall with god mode as
// it was found and shows the table on the dev screen.
async function devFrameTest({ secs = 30, settle = 3, scenes = DEV_FRAME_SCENES, files = 10 } = {}) {
  if (frameBusy) return null;
  frameBusy = true;
  // the figures setting and the crowd asked for; the last line says what was drawn
  const rows = [],
    god = DEV.god,
    asked = { figs: figsOn() ? "rigged" : "blocks", crowd: !!DEV.crowd };
  try {
    for (const name of scenes) {
      devFrameSay("Running " + name + " ...");
      const sc = devFrameScene(name);
      if (asked.figs === "rigged" && !(await devFrameFiles(files))) {
        const none = frameStats([]);
        rows.push({ ...sc, tris: null, draws: null, figTris: null, skinDraws: null, hidden: false, paused: false, late: true,
          failed: false, ...none, jsMed: null, jsP95: null, standMin: null, standMax: null, sNear: null, sFar: null,
          upMax: 0, bare: 0, skinned: null });
        continue;
      }
      if (settle > 0) await devFrameRun(settle);
      // a file the row needed failed: the look's, and the crowd's only where
      // an upright enemy was in view (the hall draws no stand-in)
      const r = await devFrameRun(secs),
        js = frameStats(r.js),
        failed = asked.figs === "rigged" && devFrameFailed(asked.crowd && r.drew.upMax > 0);
      rows.push({ ...sc, tris: r.tris, draws: r.draws, figTris: r.figTris, skinDraws: r.skinDraws, hidden: r.hidden,
        paused: r.paused, failed, ...frameStats(r.gaps), jsMed: js.med, jsP95: js.p95, ...r.drew });
    }
  } finally {
    frameBusy = false;
    devGod(god);
    enterHub();
    devFrameSay("");
  }
  DEV.frames = {
    rows,
    dpr: window.devicePixelRatio || 1,
    w: canvas.width,
    h: canvas.height,
    ua: navigator.userAgent,
    build: COOP_BUILD,
    asked,
  };
  const sum = devFrameSum(rows, asked);
  DEV.frames.figs = sum.figs;
  DEV.frames.crowd = sum.crowd;
  devFrameShow();
  show("pause");
  openMenu("dev");
  return DEV.frames;
}
function devFrameSay(text) {
  const m = $("devFrameMsg");
  if (m) {
    m.textContent = text;
    m.hidden = !text;
  }
  const b = $("devFrame");
  if (b) b.disabled = frameBusy;
}
// Fills #devFrames from DEV.frames; a null reads as a dash, and so do the
// last frame's counts (triangles, figure triangles, draws) of a row that saw
// no frames. Script ms is the median and 95th percentile of R.stats.js.
// Stand-ins is near+far when every timed frame drew as many, the fewest and
// most (min-max) when they varied, a dash when none. The last line is
// devFrameSum's, from the rows.
function devFrameShow() {
  const t = $("devFrames"),
    f = DEV.frames;
  if (!t || !f) return;
  const c = (v) => (v === null || v === undefined ? "\u2013" : v);
  t.innerHTML =
    "<tr><th>Scene</th><th>Median ms</th><th>95th ms</th><th>Shortest ms</th><th>Frames</th><th>Script ms</th><th>Triangles</th>" +
    "<th>Figure tris</th><th>Stand-ins</th><th>Draws</th><th>Enemies</th><th>Near</th></tr>" +
    f.rows
      .map((r) => {
        const seen = r.n > 0,
          d = (v) => (seen ? c(v) : "\u2013"),
          js = seen && r.jsMed !== null && r.jsMed !== undefined ? r.jsMed + " / " + c(r.jsP95) : "\u2013",
          st = !seen || !(r.standMax > 0) ? "\u2013" : r.standMin === r.standMax ? r.sNear + "+" + r.sFar : r.standMin + "-" + r.standMax;
        return (
          "<tr><td>" + r.scene + (r.hidden ? " (tab hidden)" : "") + (r.paused ? " (paused)" : "") + (r.late ? " (files not ready)" : "") +
          (r.failed ? " (files failed)" : "") +
          "</td><td>" + c(r.med) + "</td><td>" + c(r.p95) + "</td><td>" + c(r.min) + "</td><td>" + c(r.n) + "</td><td>" + js +
          "</td><td>" + d(r.tris) + "</td><td>" + d(r.figTris) + "</td><td>" + st + "</td><td>" + d(r.draws) + "</td><td>" + c(r.enemies) +
          "</td><td>" + c(r.near) + "</td></tr>"
        );
      })
      .join("") +
    '<tr><td colspan="12">pixel ratio ' + f.dpr + ", canvas " + f.w + "x" + f.h + ", build " + f.build +
    ", " + devFrameSum(f.rows, f.asked).text + "</td></tr>";
  t.hidden = false;
}
// The bosses there are to jump to, by gate.
const DEV_BOSSES = [
  ["cave", "The Warden"],
  ["sewer", "Old Sluicejaw"],
  ["grove", "The Pale Mother"],
];
// A fresh run of the gate gid that starts at its last rest point, the one
// nearest the boss, lit and made the checkpoint so a death wakes there too.
// A cave too short for one starts at its arrival rest point.
function devBoss(gid, seed) {
  enterCave(gid, seed);
  DEV.run = G.world;
  const w = G.world,
    p = G.player,
    sh = w.shrines[w.shrines.length - 1];
  sh.lit = true;
  G.checkpoint = sh;
  p.x = sh.x;
  p.z = sh.z - 1.6;
  w.resolve(p, 0.6);
  if (w.boss) p.yaw = Math.atan2(w.boss.x - p.x, w.boss.z - p.z);
  snapCam();
  play();
}
// The Pale Mother put at the start of stage n (1 to 4), to look at a stage and
// its trip without fighting down to it. Her step resets her while the player
// is outside her chamber, so the player is put in it first: 8 m from her (else
// 6, else 4) on open floor with a line to her, facing her. With no living mother here (in
// the hall, or another gate's run) it starts her run first, as devBoss does.
// The run is made the dev run, so nothing it does is saved. Returns her
// phase after, or 0 when no heart glade has her or no spot near her is clear.
function devMotherStage(n) {
  if (!motherOf()) devBoss("grove");
  const e = motherOf();
  if (!e) return 0;
  DEV.run = G.world;
  const w = G.world,
    p = G.player;
  let placed = false;
  for (const d of [8, 6, 4]) {
    for (let k = 0; k < 64 && !placed; k++) {
      const a = e.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1,
        x = e.x + Math.sin(a) * d,
        z = e.z + Math.cos(a) * d;
      if (w.fieldAt(x, z) >= 1.2 && w.los(e.x, e.z, x, z)) {
        Object.assign(p, { x, z, vx: 0, vz: 0, state: "free", iframe: 0 });
        placed = true;
      }
    }
  }
  if (!placed) return 0;
  p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
  snapCam();
  play();
  return motherStage(n);
}
// The Warden for two, fought alone: a co-op run over the fake link (coopSolo)
// in a cave for two, with the scripted second player fighting. This player
// and that one stand at the door spot, the way into the chamber the seal
// leaves, and the last rest point is lit and the checkpoint, as devBoss does.
// Nothing is saved (coopSolo makes the run the dev run). A room with a real
// friend, or one being joined, is not torn down: nothing starts and the dev
// screen says why. Returns the run (see coopSolo), or null.
let wardenRun = null;
function devWardenSay(text) {
  const m = $("devW2Msg");
  if (!m) return;
  m.textContent = text;
  m.hidden = !text;
}
function devWardenTwo(seed = 1 + Math.floor(Math.random() * 99999)) {
  if ((NET || CC.link) && !(CC.link && CC.link.solo)) {
    devWardenSay("A co-op room is open. Leave it first.");
    return null;
  }
  devWardenSay("");
  wardenRun = null;
  const out = coopSolo({ two: true, seed, mate: "fight" });
  if (!NET) {
    devWardenSay("The run did not start" + (out.refused ? ": " + out.refused : "."));
    return null;
  }
  wardenRun = out;
  const w = G.world,
    p = G.player,
    sh = w.shrines[w.shrines.length - 1],
    d = sealDoor(w),
    m = out.mate.p;
  sh.lit = true;
  G.checkpoint = sh;
  Object.assign(p, { x: d.x, z: d.z, yaw: d.yaw });
  // beside this player, to its right
  Object.assign(m, { x: d.x - Math.cos(d.yaw) * 1.6, z: d.z + Math.sin(d.yaw) * 1.6, yaw: d.yaw });
  out.host.G.world.resolve(m, m.r);
  snapCam();
  play();
  return out;
}
// The run the Fight button started, while it is the page's run, else null.
function devWardenLive() {
  return wardenRun && NET && CC.link === wardenRun.link ? wardenRun : null;
}
// The Warden of that run put at the start of phase n (2 to 4), as host.phase
// does; null with no such run, or once it is in phase n or later.
function devWardenPhase(n) {
  const r = devWardenLive();
  return r ? r.host.phase(n) : null;
}
// God mode: hurtPlayer takes nothing and grabPlayer refuses while it is on,
// and tick keeps everything full. It stays on through world swaps and is
// off on every page load. A run in which it was ever on saves nothing: the
// run is kept in DEV.runR (noSave) as it is switched on and on every tick.
// Returns the new setting.
function devGod(on = !DEV.god) {
  DEV.god = !!on;
  if (DEV.god) DEV.runR = G.run;
  devRender();
  return DEV.god;
}
// The stand-in crowd (characters.md): every upright enemy drawn as the
// stand-in body, for the frame test to measure. render reads DEV.crowd, and
// only while figures are rigged. Off on each load. Returns the new setting.
function devCrowd(on = !DEV.crowd) {
  DEV.crowd = !!on;
  devRender();
  return DEV.crowd;
}
// The gate's menu (zones.md): off, a portal asks the old question, Enter
// (a random open gate of its rank) or Stay out, as the scattered portals of
// a bigger world will. Sets the core HUB_OPT.pick; on at each load, never
// saved. Returns the new setting.
function devPick(on = !HUB_OPT.pick) {
  HUB_OPT.pick = !!on;
  devRender();
  return HUB_OPT.pick;
}
function devTick() {
  const p = G.player;
  if (DEV.god) DEV.runR = G.run;
  if (!DEV.god || !p || p.state === "dead") return;
  p.hp = p.maxHp;
  p.posture = 0;
  p.heals = 3;
  p.tool = p.cls.tool.max;
  p.focus = 100;
}
// Refreshes the labels that show the menu's state.
function devRender() {
  const u = $("devUnlock");
  if (u) {
    const all = CLASS_IDS.every(classOpen);
    u.textContent = all ? "Hidden classes unlocked" : "Unlock hidden classes";
    u.disabled = all;
  }
  const g = $("devGod");
  if (g) g.textContent = "God mode: " + (DEV.god ? "on" : "off");
  const cr = $("devCrowd");
  if (cr) cr.textContent = "Stand-in crowd: " + (DEV.crowd ? "on" : "off");
  const pk = $("devPick");
  if (pk) pk.textContent = "Gate menu: " + (HUB_OPT.pick ? "on" : "off (random)");
  const j = $("devJump");
  if (j) j.textContent = "Jump: " + (jumpBuild() ? "on" : "off");
  const b = $("devBadge");
  if (b) b.hidden = !DEV.god;
}
// The backquote key: from play it opens the menu over pause, so Back lands
// on the pause screen; on the menu it goes back. A player who has bound the
// key to an action keeps that action.
function devToggle() {
  if (G.state === "play") {
    show("pause");
    openMenu("dev");
  } else if (G.state === "title" || G.state === "pause") openMenu("dev");
  else if (G.state === "dev") show(menuBack);
}
function devBuild() {
  // a tab of Settings (zones.md): its pane after the others, its trigger last
  const scr = document.createElement("div");
  scr.id = "scr-dev";
  scr.className = "tabpane";
  scr.setAttribute("role", "tabpanel");
  scr.innerHTML =
    '<p class="sub">Local builds only. Nothing here is saved but the jump tuning.</p>' +
    '<div class="row"><button type="button" id="devUnlock"></button>' +
    '<button type="button" id="devGod"></button></div>' +
    '<div class="row">' +
    '<button type="button" id="devFrame">Frame test (about 130 s)</button>' +
    '<button type="button" id="devCrowd"></button>' +
    '<button type="button" id="devPick"></button></div>' +
    '<p class="sub" id="devFrameMsg" hidden></p>' +
    '<table id="devFrames" hidden style="border-collapse:collapse;font:16px/1.5 monospace;color:var(--bone)"></table>' +
    // every gate, a row to a rank, with the big cave last in E's
    '<p class="sub">Enter a gate</p>' +
    GRADE_IDS.map(
      (r, i) =>
        '<div class="row">' +
        rankGates(r)
          .map((g) => '<button type="button" data-dev-gate="' + g.id + '">' + g.name + "</button>")
          .join("") +
        (i === 0 ? '<button type="button" data-dev-big="1">Big cave (co-op size)</button>' : "") +
        "</div>",
    ).join("") +
    '<p class="sub">Jump to a boss</p><div class="row">' +
    DEV_BOSSES.map(
      ([g, name]) =>
        '<button type="button" data-dev-boss="' + g + '">' + name + "</button>",
    ).join("") +
    "</div>" +
    '<p class="sub">Pale Mother stage</p><div class="row">' +
    [1, 2, 3, 4]
      .map((n) => '<button type="button" data-dev-stage="' + n + '">Stage ' + n + "</button>")
      .join("") +
    '</div><p class="sub">Warden for two</p><div class="row">' +
    '<button type="button" data-dev-w2="1">Fight</button>' +
    [2, 3, 4]
      .map((n) => '<button type="button" data-dev-w2p="' + n + '">Phase ' + n + "</button>")
      .join("") +
    '</div><p class="sub" id="devW2Msg" hidden></p>' +
    '<div class="row"><button type="button" data-back="1">Back</button></div>';
  $("scr-settings").append(scr);
  const tab = document.createElement("button");
  tab.type = "button";
  tab.setAttribute("role", "tab");
  tab.dataset.tab = "dev";
  tab.textContent = "Dev";
  $("setTabs").append(tab);
  scr
    .querySelector("[data-back]")
    .addEventListener("click", () => show(menuBack));
  const open = (id, text) => {
    const b = document.createElement("button");
    b.type = "button";
    b.id = id;
    b.textContent = text;
    b.addEventListener("click", () => openMenu("dev"));
    return b;
  };
  $("scr-title").querySelector(".row").append(open("btnDev", "Dev menu"));
  $("devUnlock").addEventListener("click", devUnlockAll);
  $("devGod").addEventListener("click", () => devGod());
  // shown over the game while god mode is on, so it is never forgotten
  const badge = document.createElement("div");
  badge.id = "devBadge";
  badge.textContent = "GOD";
  badge.hidden = true;
  badge.style.cssText =
    "position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:50;" +
    "padding:2px 8px;font:700 12px/1.4 monospace;letter-spacing:2px;" +
    "color:#ffd166;background:rgba(0,0,0,.55);border:1px solid #ffd166;" +
    "border-radius:3px;pointer-events:none";
  document.body.append(badge);
  for (const b of scr.querySelectorAll("[data-dev-gate]"))
    b.addEventListener("click", () => devGate(b.dataset.devGate));
  scr.querySelector("[data-dev-big]").addEventListener("click", () => devBigCave());
  for (const b of scr.querySelectorAll("[data-dev-boss]"))
    b.addEventListener("click", () => devBoss(b.dataset.devBoss));
  for (const b of scr.querySelectorAll("[data-dev-stage]"))
    b.addEventListener("click", () => devMotherStage(+b.dataset.devStage));
  scr.querySelector("[data-dev-w2]").addEventListener("click", () => devWardenTwo());
  for (const b of scr.querySelectorAll("[data-dev-w2p]"))
    b.addEventListener("click", () => {
      if (devWardenPhase(+b.dataset.devW2p)) play();
    });
  $("devFrame").addEventListener("click", () => devFrameTest());
  $("devCrowd").addEventListener("click", () => devCrowd());
  $("devPick").addEventListener("click", () => devPick());
  const st = document.createElement("style");
  st.textContent = "#devFrames td,#devFrames th{padding:2px 10px 2px 0;text-align:left}";
  document.head.append(st);
  SCREENS.push("dev");
  MENUS.push("dev");
  addEventListener("keydown", (e) => {
    if (e.code !== "Backquote" || e.repeat) return;
    if (Object.values(BIND).includes("Backquote")) return;
    devToggle();
  });
  // the labels are drawn again each time the menu shows, as the jump's switch
  // (setJump, 09_main.js) can change while it is closed
  new MutationObserver(() => scr.classList.contains("show") && devRender()).observe(scr, {
    attributes: true,
    attributeFilter: ["class"],
  });
  devRender();
}
if (devHost(location)) {
  // run: the world a dev action started, kept through respawn (same world).
  // Setting it also keeps that world's G.run (runR): the next world is built
  // before resetRun records the run being left, and only G.run still names
  // that run then.
  DEV = {
    god: false,
    // the stand-in crowd, read by render (devCrowd)
    crowd: false,
    unlocked: new Set(),
    runW: null,
    runR: null,
    get run() {
      return DEV.runW;
    },
    set run(w) {
      DEV.runW = w;
      DEV.runR = w ? G.run : null;
    },
    tick: devTick,
    // a boss kill now is not saved as a cleared gate, and a run left now
    // is not recorded
    noSave: () => DEV.god || (!!G.world && DEV.run === G.world) || (!!DEV.runR && DEV.runR === G.run),
  };
  Object.assign(DF, { DEV, devUnlockAll, devGate, devBigCave, devBoss, DEV_BOSSES, devMotherStage, devGod, devFrameScene, devFrameTest, devFrameShow, devFrameSum, frameStats, devCrowd, devPick, DEV_FRAME_SCENES, devWardenTwo, devWardenPhase, devWardenRun: devWardenLive });
  devBuild();
}
DF.devHost = devHost;
