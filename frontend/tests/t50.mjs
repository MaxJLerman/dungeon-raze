// The skinned draw (docs/notes/rendering.md, docs/notes/characters.md): ASSETS fetches and holds
// the Tanker's body, SKIN draws it from the joint texture, a file that does not arrive or does not
// parse is "failed" and asked for once, and a frame with more figures than rows still draws. Then
// the player's Tanker drawn rigged (07k_rig.js): posed from the block figure, its gear on sockets,
// its clips (RIG_CLIPS: the table, the marks, the tip at the hit, the death, the step, the layers
// and the blend), the read-backs following it, a class change, and screenshots.
// Run with: node frontend/build.mjs && FIGS=rigged JUMP=1 SCRIPT=$PWD/frontend/tests/t50.mjs node frontend/test.mjs hub
// (without JUMP=1 the jump's steps pass as skipped; JUMP=1 is the full run)
// and again in a fresh page with the Tanker's file missing (Review Focus 1), the jump off or on:
//   MISSING=1 FIGS=rigged SCRIPT=$PWD/frontend/tests/t50.mjs node frontend/test.mjs hub
// and in a fresh page whose skinned program will not build (blocks, one warning, no error), the
// jump off or on:
//   BADSHADER=1 FIGS=rigged SCRIPT=$PWD/frontend/tests/t50.mjs node frontend/test.mjs hub
// Every step returns an object with a boolean `pass`.
import fs from "node:fs";
import { jstep } from "./lib/jump.mjs";

// How many meshes the Tanker's file holds for `main`, counted from the committed file: one per
// primitive of each mesh whose name starts "main" (gltfParse gives one entry per primitive).
const ASSETS_DIR = new URL("../assets/", import.meta.url),
  TANKER = JSON.parse(fs.readFileSync(new URL("manifest.json", ASSETS_DIR), "utf8")).bodies.tanker.file,
  GLB = fs.readFileSync(new URL(TANKER, ASSETS_DIR)),
  GLB_JSON = JSON.parse(GLB.subarray(20, 20 + GLB.readUInt32LE(12)).toString("utf8")),
  MAIN_MESHES = GLB_JSON.meshes
    .filter((m) => m.name.startsWith("main"))
    .reduce((n, m) => n + m.primitives.length, 0);
const step = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, R, ASSETS, SKIN, SKIN_MAX } = DF; G.manual = true;
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    // polls want until it is not "loading", for at most 15 s
    const settle = async (kind, name) => { for (let i = 0; i < 300 && ASSETS.want(kind, name) === "loading"; i++) await sleep(50); return ASSETS.want(kind, name); };
    ${body} })()`,
  ...extra,
});

// The rest pose as joint matrices: each joint's rest world matrix (its rest locals down the parent
// chain) times its inverse bind matrix, premultiplied by W. A test helper only: the pose code of a
// later task lives in frontend/src/. The positions are quantised and the inverse bind matrices undo it, so
// identity joint matrices would draw the body as a 1 m box of noise.
const REST = `
  const mul = (a, b) => { const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o; };
  const trs = ({ t, r, s }) => { const [x, y, z, w] = r, m = new Float32Array(16);
    m[0] = (1 - 2 * (y * y + z * z)) * s[0]; m[1] = 2 * (x * y + z * w) * s[0]; m[2] = 2 * (x * z - y * w) * s[0];
    m[4] = 2 * (x * y - z * w) * s[1]; m[5] = (1 - 2 * (x * x + z * z)) * s[1]; m[6] = 2 * (y * z + x * w) * s[1];
    m[8] = 2 * (x * z + y * w) * s[2]; m[9] = 2 * (y * z - x * w) * s[2]; m[10] = (1 - 2 * (x * x + y * y)) * s[2];
    m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1; return m; };
  const restMats = (b, W) => { const world = [], out = new Float32Array(b.nJ * 16);
    const at = (j) => world[j] || (world[j] = b.parent[j] < 0 ? mul(W, trs(b.rest[j])) : mul(at(b.parent[j]), trs(b.rest[j])));
    for (let j = 0; j < b.nJ; j++) out.set(mul(at(j), b.ibm.subarray(j * 16, j * 16 + 16)), j * 16);
    return out; };
  // a spot in view: 1 m past the player along the camera's heading and 1.6 m to its right,
  // turned to face the camera
  const spot = () => { const p = G.player, c = R.cam, h = Math.atan2(p.x - c.x, p.z - c.z),
      x = p.x + Math.sin(h) * 1 - Math.cos(h) * 1.6, z = p.z + Math.cos(h) * 1 + Math.sin(h) * 1.6,
      yaw = Math.atan2(c.x - x, c.z - z), W = new Float32Array(16);
    W[0] = Math.cos(yaw); W[2] = -Math.sin(yaw); W[5] = 1; W[8] = Math.sin(yaw); W[10] = Math.cos(yaw);
    W[12] = x; W[13] = 0; W[14] = z; W[15] = 1; return W; };`;

const SKINNED = [
  step("nothing is asked of assets/ before a body is wanted", `
    const hits = await window.__assetHits();
    return { pass: hits === 0 && ASSETS.manifest === null && ASSETS.pending() === 0, hits };`),
  step("wanting the Tanker starts its fetch", `
    const a = ASSETS.want("body", "tanker");
    return { pass: a === "loading" && ASSETS.pending() > 0, a, pending: ASSETS.pending() };`, { wait: 1500 }),
  step("the Tanker's body arrives", `
    const s = await settle("body", "tanker"), b = ASSETS.body("tanker");
    return { pass: s === "ready" && !!b && ASSETS.pending() === 0, s };`),
  step("the body has the house's 53 joints and the five materials of main", `
    const b = ASSETS.body("tanker"), m = b.lods.main, want = ${MAIN_MESHES};
    // one mesh per material of main (cloth, arm skin, head, brows, eyes), each with a texture
    return { pass: b.nJ === 53 && b.joints.length === 53 && b.parent.length === 53 && b.rest.length === 53 &&
        b.ibm.length === 53 * 16 && b.hip === 0.9491 && want <= 5 && m.length === want &&
        m.every((x) => x.vao && x.tex && x.n === x.tris * 3) && m.reduce((t, x) => t + x.tris, 0) === 15999,
      nJ: b.nJ, main: m.length, want, tris: m.map((x) => x.tris), hip: b.hip };`),
  step("the Tanker's map is the identity over the house's 53 joints and its hipJ is the pelvis", `
    const b = ASSETS.body("tanker");
    return { pass: b.map instanceof Int16Array && b.map.length === 53 && b.map.every((v, i) => v === i) && b.hipJ === 1 &&
        b.joints[b.hipJ] === "pelvis", hipJ: b.hipJ };`),
  step("the body queued in its rest pose is drawn, one draw per material", `${REST}
    const b = ASSETS.body("tanker"), mats = restMats(b, spot()), f0 = SKIN.flush;
    window.__restMats = mats;
    window.__flush0 = f0;
    // queued inside every render, so the frames the screenshot takes hold it too
    SKIN.flush = () => { SKIN.queue(b.lods.main, mats, b.nJ, G.player.fig.rim, null); f0(); };
    DF.render();
    const s = { ...R.stats };
    return { pass: s.skinDraws === b.lods.main.length && s.figTris > 0 && s.figTris <= 16000 &&
        s.draws > s.skinDraws && s.tris > s.figTris, ...s };`, { wait: 600, shot: "rig-rest" }),
  step("the page asked for two files: the manifest and the body", `
    const hits = await window.__assetHits();
    return { pass: hits === 2, hits };`),
  step("a manifest entry whose file is not there fails once and is never asked for again", `
    SKIN.flush = window.__flush0;
    ASSETS.manifest.bodies.ghost = { file: "ghost.00000000.glb", hip: 0.9491 };
    const a = ASSETS.want("body", "ghost"), b = await settle("body", "ghost"), h1 = await window.__assetHits();
    const c = ASSETS.want("body", "ghost");
    await sleep(300);
    const h2 = await window.__assetHits();
    return { pass: a === "loading" && b === "failed" && c === "failed" && h1 === 3 && h2 === 3 &&
        ASSETS.body("ghost") === null && ASSETS.pending() === 0, a, b, c, h1, h2 };`),
  step("a file that does not parse fails, and an entry with no file fails asking nothing", `
    ASSETS.manifest.bodies.notglb = { file: "CREDITS.md", hip: 0.9491 };
    ASSETS.manifest.bodies.nofile = {};
    // an entry whose hip is not a positive number fails asking nothing, as one with no file does
    ASSETS.manifest.bodies.nohip = { file: "nohip.00000000.glb" };
    ASSETS.manifest.clips.badhip = { file: "badhip.00000000.glb", hip: "0.9" };
    const a = await settle("body", "notglb"), h1 = await window.__assetHits();
    const b = ASSETS.want("body", "nofile"), c = ASSETS.want("clips", "nosuchset"), d = ASSETS.want("body", "notglb"),
      e = ASSETS.want("body", "nohip"), g = ASSETS.want("clips", "badhip");
    await sleep(300);
    const h2 = await window.__assetHits();
    return { pass: a === "failed" && b === "failed" && c === "failed" && d === "failed" && e === "failed" && g === "failed" &&
        h1 === 4 && h2 === 4 && ASSETS.clips("nosuchset") === null, a, b, c, d, e, g, h1, h2 };`),
  step("a clip set arrives with each clip's loop and the set's hip under ASSETS.HIP", `
    const s = await settle("clips", "core"), c = ASSETS.clips("core"), names = Object.keys(c);
    return { pass: s === "ready" && names.length === 16 && c.idle.loop === true && c.roll.loop === false &&
        c.idle.frames === 76 && c.idle.rot.length === 76 * 53 * 4 && c[ASSETS.HIP] === 0.9491 && !names.includes("hip"),
      s, names: names.length, hip: c[ASSETS.HIP] };`),
  step("each item is drawn under the trip it was queued under, and the frame's trip is put back", `
    const b = ASSETS.body("tanker"), mats = window.__restMats, t0 = R.trip, f0 = SKIN.flush, log = [];
    let before = null, after = null;
    R.trip = (k, h, d) => { log.push([k, h, d]); return t0(k, h, d); };
    // queued inside the frame (render empties the queue as a frame begins), under two trips
    SKIN.flush = () => {
      R.trip(0, 0, 0);
      SKIN.queue(b.lods.main, mats, b.nJ, null, null);
      R.trip(0.5, 1, 0.25);
      SKIN.queue(b.lods.main, mats, b.nJ, null, null);
      R.trip(0, 0, 0);
      before = { ...R.tripV }; log.length = 0; f0(); after = { ...R.tripV }; };
    DF.render();
    R.trip = t0;
    SKIN.flush = f0;
    const warped = log.some(([k, h, d]) => k === 0.5 && h === 1 && d === 0.25);
    return { pass: warped && R.stats.skinDraws === 2 * b.lods.main.length &&
        JSON.stringify(before) === JSON.stringify(after), log, before, after };`),
  step("with every row taken the next queue is refused and the frame still draws", `
    const b = ASSETS.body("tanker"), mats = window.__restMats, f0 = SKIN.flush;
    let ok = 0, extra = null;
    // queued inside the frame, before its flush
    SKIN.flush = () => {
      for (let i = 0; i < SKIN_MAX; i++) if (SKIN.queue(b.lods.main, mats, b.nJ, null, null) === true) ok++;
      extra = SKIN.queue(b.lods.main, mats, b.nJ, null, null);
      f0(); };
    try { DF.render(); } finally { SKIN.flush = f0; }
    const full = R.stats.skinDraws, draws = R.stats.draws;
    DF.render();
    const next = R.stats.skinDraws;
    return { pass: SKIN_MAX === 256 && ok === 256 && extra === false && full === 256 * b.lods.main.length &&
        draws > full && next === 0, ok, extra, full, next };`),
  step("rows queued in a frame that ended before its flush are not drawn in the next", `
    const b = ASSETS.body("tanker"), mats = window.__restMats;
    // as if a render had thrown after queueing: three rows left in the queue
    for (let i = 0; i < 3; i++) SKIN.queue(b.lods.main, mats, b.nJ, null, null);
    DF.render();
    return { pass: R.stats.skinDraws === 0 && R.stats.draws > 0, skin: R.stats.skinDraws };`),
  // The real loading path with the network stood in for: fetch answers the two test-only names with
  // the Tanker's own bytes, as they are (meshfail) or with every image but the first overwritten
  // with zeros past its first 16 bytes (badimg), so the file parses and its images do not decode.
  step("a body that fails while loading warns once, logs no error and deletes what it made", `
    const gl = R.gl, file = "assets/" + ASSETS.manifest.bodies.tanker.file;
    const good = await (await fetch(file)).arrayBuffer(), bad = good.slice(0), dv = new DataView(bad);
    const jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(bad, 20, jl))), bin = 28 + jl;
    json.images.slice(1).forEach((im) => { const v = json.bufferViews[im.bufferView]; new Uint8Array(bad, bin + (v.byteOffset || 0) + 16, v.byteLength - 16).fill(0); });
    const f0 = window.fetch;
    window.fetch = (u, o) => /badimg[.]glb$/.test(u) ? Promise.resolve(new Response(bad)) :
      /meshfail[.]glb$/.test(u) ? Promise.resolve(new Response(good)) : f0(u, o);
    // what is made and deleted while loading, the warnings, the errors and unhandled rejections
    const n = {}, saved = {};
    for (const k of ["createTexture", "deleteTexture", "createVertexArray", "deleteVertexArray", "createBuffer", "deleteBuffer"]) {
      saved[k] = gl[k]; n[k] = 0; gl[k] = (...a) => (n[k]++, saved[k].apply(gl, a));
    }
    const warns = [], errs = [], cw = console.warn, ce = console.error, rej = (ev) => errs.push("unhandled " + ev.reason);
    console.warn = (...a) => (warns.push(a.join(" ")), cw(...a));
    console.error = (...a) => (errs.push(a.join(" ")), ce(...a));
    window.addEventListener("unhandledrejection", rej);
    const m0 = SKIN.mesh;
    let made = 0;
    try {
      ASSETS.manifest.bodies.badimg = { file: "badimg.glb", hip: 0.9491 };
      const a = await settle("body", "badimg");
      await sleep(300);
      const imgs = { ...n }, warnsA = warns.length;
      for (const k in n) n[k] = 0;
      // a mesh upload that throws on the third mesh, after five textures and two meshes are made
      SKIN.mesh = (...x) => { if (++made === 3) throw new Error("test: the third mesh fails"); return m0(...x); };
      ASSETS.manifest.bodies.meshfail = { file: "meshfail.glb", hip: 0.9491 };
      const b = await settle("body", "meshfail");
      await sleep(300);
      const ups = { ...n };
      return { pass: a === "failed" && warnsA === 1 && /badimg/.test(warns[0]) && imgs.createTexture === 0 &&
          imgs.createVertexArray === 0 && imgs.createBuffer === 0 &&
          b === "failed" && warns.length === 2 && /meshfail/.test(warns[1]) &&
          ups.createTexture === 5 && ups.deleteTexture === 5 && ups.createVertexArray === 2 && ups.deleteVertexArray === 2 &&
          ups.createBuffer === 10 && ups.deleteBuffer === 10 &&
          errs.length === 0 && ASSETS.pending() === 0 && ASSETS.body("badimg") === null && ASSETS.body("meshfail") === null,
        a, b, warns, errs, imgs, ups, pending: ASSETS.pending() };
    } finally {
      SKIN.mesh = m0;
      window.fetch = f0;
      for (const k in saved) gl[k] = saved[k];
      console.warn = cw;
      console.error = ce;
      window.removeEventListener("unhandledrejection", rej);
    }`),
  // the stand-in holds 23 of the house's joints, not the first 23: its map says where each one is
  step("the stand-in's map points each of its 23 joints at the house's, and its hipJ is the pelvis", `
    const a = ASSETS.want("body", "standin"), s = await settle("body", "standin"), b = ASSETS.body("standin"), h = ASSETS.manifest.joints;
    return { pass: s === "ready" && b.nJ === 23 && b.map.length === 23 && b.map[11] === 26 && b.hipJ === 1 &&
        b.joints[11] === "clavicle_r" && b.map.every((v, i) => h[v] === b.joints[i]), s, m11: b.map && b.map[11], hipJ: b.hipJ };`),
];

// Helpers for the rigged figure's steps: a joint's place in a rig's world matrices, a distance,
// the block nodes the fallback reads put at rest, and R.drawNode wrapped to list the roots drawn.
const RIG = `
  const jw = (rig, name) => { const j = rig.body.joints.indexOf(name), w = rig.world; return [w[j * 16 + 12], w[j * 16 + 13], w[j * 16 + 14]]; };
  const dist = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
  const BLOCK = ["hips", "chest", "headN", "armR", "armL", "legR", "legL"];
  const atRest = (f) => { for (const n of BLOCK) f[n].r.fill(0); f.hips.p[0] = 0; f.hips.p[1] = f.o.leg; f.hips.p[2] = 0; };
  const drawn = (fn) => { const d0 = R.drawNode, roots = []; R.drawNode = (n, ...a) => (roots.push(n), d0(n, ...a));
    try { fn(); } finally { R.drawNode = d0; } return roots; };
  const tris = (b) => b.lods.main.reduce((t, m) => t + m.tris, 0);
  const prims = (n) => (n.prim ? 1 : 0) + n.ch.reduce((t, c) => t + prims(c), 0);`;
// Helpers for the clips' steps: the Tanker's table and fallback list, a clip by name from the look's
// sets, the moves the Tanker can start (its chain from cls.chain along next, its heavy, its dash and
// its tool's trush), and the two moves whose hit is the shield's
const CLIPS = `
  const T = DF.RIG_CLIPS && DF.RIG_CLIPS.tanker, F = DF.RIG_FALLBACK && DF.RIG_FALLBACK.tanker;
  const clip = (n) => DF.RIG_LOOKS.tanker[0].clips.map((s) => ASSETS.clips(s)).map((s) => s && s[n]).find(Boolean);
  const tankerMoves = () => { const c = DF.CLASSES.tanker, out = [];
    for (let m = c.chain; m && !out.includes(m); m = DF.MOVES[m].next) out.push(m);
    for (const m of [c.heavy, c.dash, "trush"]) if (!out.includes(m)) out.push(m);
    return out; };
  const SHIELD = ["tbash", "trush"];`;
// the player turned three quarters toward the camera, still, in the state given
const pose = (state, t, move) => `const p = G.player;
    p.state = ${JSON.stringify(state)}; p.t = ${t}; ${move ? `p.move = ${JSON.stringify(move)};` : ""}
    p.speed = 0; p.flash = 0; p.guardT = 1; p.yaw = DF.cam.yaw + Math.PI * 0.8; DF.render();
    return { pass: !!p.fig.rig && R.stats.skinDraws === ASSETS.body("tanker").lods.main.length, state: p.state };`;

// The jump's steps (run with JUMP=1; with the jump off, as the harness opens the page without it,
// they pass as skipped, so the old run is as it was): jstep's set-up (world, at, tap, down, up, run) with the rig's
// helpers. The rig's root is rootM's translation; rig.onClip says whether the last pose was a clip's
// (false: rigFallback), rig.landS the seconds into the landing clip (-1: none).
const JPRE = `const { R, ASSETS } = DF; if (!DF.jumpOn()) return { pass: true, skipped: "jump off: run with JUMP=1" }; ${RIG} ${CLIPS}
  const g = (8 * DF.JUMP.h) / DF.JUMP.air ** 2, v = (4 * DF.JUMP.h) / DF.JUMP.air;
  const sample = (c, t) => DF.clipSample(c, t, c.loop, new Float32Array(c.rot.length / c.frames), [0, 0, 0]);
  // the most any joint's quaternion differs, up to its sign (q and -q are the same turn)
  const off = (a, b) => { let w = 0; for (let j = 0; j < a.length; j += 4) { let d = 0, e = 0;
    for (let k = 0; k < 4; k++) { d = Math.max(d, Math.abs(a[j + k] - b[j + k])); e = Math.max(e, Math.abs(a[j + k] + b[j + k])); }
    w = Math.max(w, Math.min(d, e)); } return w; };`;
const JUMPED = [
  jstep("the jump's clips: air is jump_start then jump_loop, the landing jump_land; hang and climb are on the fallback on purpose", `${JPRE}
    const a = T.states.air, L = T.land, st = clip("jump_start"), lp = clip("jump_loop"), ld = clip("jump_land");
    // the start ends where the loop begins, so the change from one to the other is no change
    const seam = st && lp ? off(sample(st, st.dur), sample(lp, 0)) : 1;
    return all({ air: !!a && a.clip === "jump_loop" && a.start === "jump_start" && !a.upper,
      land: !!L && L.clip === "jump_land" && L.len === 0.2 && !!ld && L.to > 0 && L.to <= ld.dur,
      loops: !!lp && lp.loop === true && !!st && !st.loop, seam: seam <= 1e-3,
      // on the fallback by name, with the reason, and on no clip
      hang: typeof F.hang === "string" && /ClimbUp_1m/.test(F.hang) && !T.states.hang,
      climb: typeof F.climb === "string" && /ClimbUp_1m/.test(F.climb) && !T.states.climb,
      noClimbClip: !clip("climb_up") }, { seam, hang: F.hang, climb: F.climb });`),
  jstep("in the air: the start from the take-off, told by the speed, then the loop; a fall the loop alone; the root at p.y", `${JPRE}
    p = G.player; const f = p.fig, out = {}, c = {}, st = clip("jump_start"), lp = clip("jump_loop");
    const fly = (leapt, tau, t) => { Object.assign(p, { state: "air", air: true, leapt, t, vy: v - g * tau, y: 3, stepY: 0, speed: 0, vx: 0, vz: 0 });
      G.t += 1; DF.render(); const rig = f.rig; return { rig, root: Math.abs(rig.rootM[13] - p.y) }; };
    for (const tau of [0.03, 0.25, 1.0, 1.6]) {
      const { rig, root } = fly(true, tau, 0.1), want = tau < st.dur ? sample(st, tau) : sample(lp, tau - st.dur), d = off(rig.rot, want);
      out[tau] = { onClip: rig.onClip, d: +d.toFixed(6), root };
      c["leap " + tau] = rig.onClip === true && d <= 1e-4 && root <= 0.01;
    }
    // walked off an edge: no take-off, the loop at the state's time
    const { rig, root } = fly(false, 0, 0.7), d = off(rig.rot, sample(lp, 0.7));
    out.fall = { onClip: rig.onClip, d, root };
    c.fall = rig.onClip === true && d <= 1e-4 && root <= 0.01;
    Object.assign(p, { state: "free", air: false, leapt: false, vy: 0, y: 0, t: 0 }); G.t += 1; DF.render();
    return all(c, out);`),
  jstep("a real jump: on its clips all the way, the root at p.y; the landing plays jump_land for 0.2 s, the feet on the ground", `${JPRE}
    world([]); DF.setClass("tanker"); p = G.player; at(0, 0, 0);
    run(0.3, () => { DF.render(); });
    tap("jump");
    const n = { air: 0, airFb: 0, land: 0, landFb: 0 }; let airOff = 0, landOff = 0, feet = 0, deepest = 9, last = null; const lows = [];
    run(1.3, () => { DF.render(); const rig = p.fig.rig;
      if (p.state === "air") { n.air++; if (!rig.onClip) n.airFb++; airOff = Math.max(airOff, Math.abs(rig.rootM[13] - p.y)); }
      else if (rig.landS >= 0) { n.land++; if (!rig.onClip) n.landFb++; landOff = Math.max(landOff, Math.abs(rig.rootM[13] - p.y));
        const lo = Math.min(jw(rig, "ball_l")[1], jw(rig, "ball_r")[1]) - p.y;
        lows.push(+lo.toFixed(3)); if (rig.landS >= DF.RIG_FADE) feet = Math.max(feet, Math.abs(lo)); deepest = Math.min(deepest, jw(rig, "pelvis")[1] - p.y); }
      last = { state: p.state, landS: rig.landS, onClip: rig.onClip }; });
    return all({ flew: n.air >= 36 && n.airFb === 0 && airOff <= 0.01,
      landed: n.land >= 11 && n.land <= 13 && n.landFb === 0 && landOff <= 0.01,
      // a regression guard on the measured values (0.053 m settled, 0.125 m at the touch-down,
      // 2026-12-11), not a margin of its own: the feet come down over RIG_FADE from the flight's tucked legs (0.14 m up at the landing) and
      // then stay down (the clip's own balls are 0.01 to 0.06 m up), never under the floor; the knees bend
      feet: feet <= 0.06 && lows.every((y) => y >= -0.02 && y <= 0.15), bends: deepest < 0.75,
      after: last.state === "free" && last.landS === -1 && last.onClip === true },
      { n, airOff, landOff, feet: +feet.toFixed(3), lows, deepest: +deepest.toFixed(3), last });`),
  jstep("on a ledge: hanging and climbing on the fallback, the root where the block figure is drawn, the hands at the edge; the climb's end and a let-go on clips at the block's height", `${JPRE}
    const c = {}, out = {};
    const hangOn = () => { world([[0, 2.8, 11, 8, 2.8, 20]]); DF.setClass("tanker"); p = G.player; at(0, 0, 0.4);
      run(0.3, () => { DF.render(); }); down("fwd"); run(1 / 60); tap("jump");
      run(1, () => { DF.render(); return p.state !== "hang"; }); up("fwd"); run(0.5, () => { DF.render(); }); DF.render(); };
    // the rig's root against the block root's matrix, which holds ledgeEase's let-down
    const vsBlock = () => Math.abs(p.fig.rig.rootM[13] - p.fig.root.m[13]);
    hangOn();
    const f = p.fig, rig = f.rig, hands = [f.handR, f.handL].map((q) => R.nodePos(q, 0, 0, 0));
    out.hang = { state: p.state, onClip: rig.onClip, vsBlock: vsBlock(), letDown: +(p.y - rig.rootM[13]).toFixed(3),
      hands: hands.map((q) => [+(q[1] - 2.8).toFixed(3), +(q[2] - 1).toFixed(3)]) };
    c.hang = p.state === "hang" && rig.onClip === false && vsBlock() <= 1e-5 && p.y - rig.rootM[13] > 0.2;
    c.hands = hands.every((q) => Math.abs(q[1] - 2.8) <= 0.15 && Math.abs(q[2] - 1) <= 0.25);
    // the climb, then free on the top while the block figure eases back to its place
    const cl = { climb: 0, climbOnClip: 0, after: 0, afterFb: 0 }; let worst = 0;
    down("fwd");
    run(DF.JUMP.climb + 0.4, () => { DF.render(); const r = p.fig.rig;
      if (p.state === "climb") { cl.climb++; if (r.onClip !== false) cl.climbOnClip++; }
      else if (p.state === "free") { cl.after++; if (!r.onClip) cl.afterFb++; }
      worst = Math.max(worst, vsBlock()); });
    up("fwd");
    out.climb = { ...cl, worst, y: p.y };
    c.climb = cl.climb >= 20 && cl.climbOnClip === 0 && cl.after > 0 && cl.afterFb === 0 && worst <= 1e-4 && Math.abs(p.y - 2.8) < 0.01;
    // let go: in the air on the clips, drawn as low as the block figure until the feet are down
    hangOn();
    const lg = { air: 0, airFb: 0 }; let lw = 0;
    down("back");
    run(1.2, () => { DF.render(); const r = p.fig.rig;
      if (p.state === "air") { lg.air++; if (!r.onClip) lg.airFb++; lw = Math.max(lw, vsBlock()); } });
    up("back");
    out.letGo = { ...lg, worst: lw, state: p.state };
    c.letGo = lg.air > 5 && lg.airFb === 0 && lw <= 1e-4 && p.state === "free";
    return all(c, out);`),
];

const RIGGED = [
  step("the player is made a Tanker and its body and clip sets arrive", `
    DF.setClass("tanker");
    const s = [await settle("body", "tanker"), await settle("clips", "core"), await settle("clips", "tankerclips")];
    return { pass: s.every((v) => v === "ready") && G.player.clsId === "tanker", s };`),
  step("the Tanker is drawn rigged: its body queued, its gear drawn, its block body not", `${RIG}
    const p = G.player, f = p.fig, b = ASSETS.body("tanker");
    p.state = "free";
    const roots = drawn(() => DF.render()), rg = { ...R.stats };
    DF.OPT.figs = "blocks";
    DF.render();
    const bl = { ...R.stats };
    DF.OPT.figs = "rigged";
    const gear = f.rig ? f.rig.sock.reduce((t, s) => t + (s.gear ? prims(s.gear) : 0), 0) : -1;
    // a block figure adds draws and no triangles (rendering.md): so the rigged frame has the body's
    // triangles more, and its draws are the blocks' less the block figure's parts, plus the gear's
    // parts and one draw per mesh of the body
    return { pass: !!f.rig && !roots.includes(f.root) && rg.skinDraws === b.lods.main.length && rg.figTris === tris(b) &&
        rg.tris - bl.tris === tris(b) && gear > 0 && rg.draws - bl.draws === rg.skinDraws - f.meshes.length + gear &&
        bl.skinDraws === 0 && bl.figTris === 0,
      rigged: rg, blocks: bl, gear, blockParts: f.meshes.length, blockDrawn: roots.includes(f.root) };`),
  step("the fallback: a raised block arm raises the rigged arm, a leg the leg, rest is stand", `${RIG}
    // a figure of its own at the origin facing +Z; drawing it unplaced makes its rig
    const f = DF.figFor("player", "tanker"), I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    DF.rigDraw(f, { clsId: "tanker" }, null, false);
    const rig = f.rig;
    if (!rig) return { pass: false, why: "no rig" };
    const at = () => DF.poseMats(rig.body, rig.rot, rig.hip, I, rig.world, rig.skin);
    atRest(f); f.armR.r[0] = -Math.PI / 2; DF.rigFallback(f, rig); at();
    const ua = jw(rig, "upperarm_r"), ha = jw(rig, "hand_r");
    atRest(f); f.legL.r[0] = -1; DF.rigFallback(f, rig); at();
    const th = jw(rig, "thigh_l"), ft = jw(rig, "foot_l");
    atRest(f); DF.rigFallback(f, rig);
    const st = DF.clipSample(ASSETS.clips("core").stand, 0, false, new Float32Array(rig.rot.length), [0, 0, 0]),
      names = ASSETS.manifest.joints, bend = {};
    let worst = 0;
    for (let j = 0; j < names.length; j++) {
      let dot = 0, dp = 0, dn = 0;
      for (let k = 0; k < 4; k++) { const a = rig.rot[j * 4 + k], c = st[j * 4 + k]; dot += a * c; dp = Math.max(dp, Math.abs(a - c)); dn = Math.max(dn, Math.abs(a + c)); }
      if (/^(lowerarm|calf)_/.test(names[j])) bend[names[j]] = +(2 * Math.acos(Math.min(1, Math.abs(dot)))).toFixed(4);
      else worst = Math.max(worst, Math.min(dp, dn));
    }
    const B = DF.RIG_BEND, bendOk = Math.abs(bend.lowerarm_l - B.elbow) < 1e-3 && Math.abs(bend.lowerarm_r - B.elbow) < 1e-3 &&
      Math.abs(bend.calf_l - B.knee) < 1e-3 && Math.abs(bend.calf_r - B.knee) < 1e-3;
    const hipOk = Array.from(rig.hip).every((v) => Math.abs(v) < 1e-6);
    // the bends' direction (RIG_BEND): at rest the forearm leans forward and the calf back, so the
    // hand is ahead of the elbow (+Z in the figure) and the foot behind the knee
    at();
    const elbowZ = jw(rig, "hand_r")[2] - jw(rig, "lowerarm_r")[2], kneeZ = jw(rig, "foot_l")[2] - jw(rig, "calf_l")[2];
    return { pass: ha[2] - ua[2] >= 0.4 && Math.abs(ha[1] - ua[1]) <= 0.15 && ft[2] > th[2] + 0.2 && worst <= 1e-4 && bendOk && hipOk &&
        elbowZ > 0.03 && kneeZ < -0.03,
      handAhead: +(ha[2] - ua[2]).toFixed(3), handUp: +(ha[1] - ua[1]).toFixed(3), footAhead: +(ft[2] - th[2]).toFixed(3), worst, bend,
      hip: Array.from(rig.hip), elbowZ: +elbowZ.toFixed(3), kneeZ: +kneeZ.toFixed(3) };`),
  step("the fallback: the block hips lowered lower the pelvis by the body's measure", `${RIG}
    const f = DF.figFor("player", "tanker"), I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    DF.rigDraw(f, { clsId: "tanker" }, null, false);
    const rig = f.rig, b = rig.body;
    atRest(f); DF.rigFallback(f, rig); DF.poseMats(b, rig.rot, rig.hip, I, rig.world, rig.skin);
    const y0 = jw(rig, "pelvis")[1];
    f.hips.p[1] = f.o.leg - 0.2; DF.rigFallback(f, rig); DF.poseMats(b, rig.rot, rig.hip, I, rig.world, rig.skin);
    const y1 = jw(rig, "pelvis")[1], want = (0.2 * b.hip) / f.o.leg;
    return { pass: Math.abs(y0 - y1 - want) < 1e-4, drop: y0 - y1, want };`),
  step("every joint matrix is finite in every state and move of the Tanker", `${RIG}
    const p = G.player, f = p.fig, n = ASSETS.body("tanker").lods.main.length, bad = [], list = [];
    for (const s of ["free", "dodge", "guard", "hit", "held", "gbreak", "heal", "execute", "dead", "air", "hang", "climb"]) list.push([s, null, 0.2]);
    for (const mv of ["t1", "t2", "t3", "tbash", "trush"]) {
      const m = DF.MOVES[mv];
      for (const t of [0, m.wind, m.wind + m.act, m.wind + m.act + m.rec]) list.push(["attack", mv, t]);
    }
    for (const [s, mv, t] of list) {
      p.state = s; p.t = t; if (mv) p.move = mv;
      DF.render();
      if (!f.rig || !f.rig.skin.every(Number.isFinite) || R.stats.skinDraws !== n) bad.push(s + (mv ? " " + mv + " " + t : ""));
    }
    p.state = "free"; p.t = 0;
    DF.render();
    return { pass: bad.length === 0 && list.length === 32, states: list.length, bad };`),
  // Task 8, the clips: the table, the marks, the tip at the hit, the death, the step, the layers
  step("the table: every move and state of the Tanker is on a clip or on the fallback, never both", `${CLIPS}
    if (!T || !F) return { pass: false, why: "no RIG_CLIPS.tanker or RIG_FALLBACK.tanker" };
    const list = tankerMoves().map((m) => "attack:" + m)
      .concat(["free", "dodge", "guard", "parry", "hit", "held", "gbreak", "heal", "execute", "dead", "air", "hang", "climb", "wall", "rope"]);
    const onClip = (k) => k.startsWith("attack:") ? !!T.moves[k.slice(7)] : k === "free" ? !!T.loco : !!T.states[k];
    const onFb = (k) => Object.prototype.hasOwnProperty.call(F, k);
    const bad = list.filter((k) => onClip(k) === onFb(k));
    // every clip the table names is in one of the look's sets: the states' (and the air's start), the
    // moves' and the landing's
    const missing = [...Object.values(T.loco), ...Object.values(T.states).flatMap((e) => (e.start ? [e.clip, e.start] : [e.clip])),
      ...Object.values(T.moves).map((e) => e.clip), ...(T.land ? [T.land.clip] : [])]
      .filter((n) => !clip(n));
    return { pass: bad.length === 0 && missing.length === 0 && Object.keys(F).every((k) => typeof F[k] === "string" && F[k].length > 0),
      list, bad, missing, fallback: F };`),
  step("the marks: each move's marks lie inside its clip and its hit frame plays as the active window opens", `${CLIPS}
    const out = {}, bad = [];
    for (const id in T.moves) {
      const e = T.moves[id], m = DF.MOVES[id], c = clip(e.clip), [a, h, b] = e.marks;
      const ok = !!c && !!m && a >= 0 && a < h && h < b && b <= c.dur + 1e-6 && DF.clipTime(e.marks, m.wind, m.act, m.rec, m.wind) === h;
      if (!ok) bad.push(id);
      // clip seconds played per second of the move: the wind-up's, then the act's and recovery's
      out[id] = { clip: e.clip, marks: e.marks, windup: +((h - a) / m.wind).toFixed(2), rest: +((b - h) / (m.act + m.rec)).toFixed(2) };
    }
    return { pass: bad.length === 0 && tankerMoves().every((id) => T.moves[id] || F["attack:" + id]), bad, speed: out };`),
  step("the tip is where the hit is: mid-swing the mace (or the shield) is in front, within reach", `${CLIPS}
    const p = G.player, f = p.fig, out = {}, bad = [];
    for (const id of tankerMoves()) {
      const m = DF.MOVES[id];
      p.state = "attack"; p.move = id; p.t = m.wind + m.act / 2; p.speed = 0; p.yaw = 0.4; p.lock = null;
      DF.render();
      const q = SHIELD.includes(id) ? R.nodePos(f.armL, 0.12, -0.12, 0.1) : R.nodePos(f.handR, 0, 0, 0.72),
        dx = q[0] - p.x, dz = q[2] - p.z, ahead = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), d = Math.hypot(dx, dz);
      out[id] = { ahead: +ahead.toFixed(2), reach: +d.toFixed(2), range: m.range, y: +q[1].toFixed(2) };
      if (!(ahead > 0 && d <= m.range + 0.5) || !f.rig) bad.push(id);
    }
    p.state = "free"; p.t = 0;
    DF.render();
    return { pass: bad.length === 0, bad, at: out };`),
  step("death lies down once: on its clip the body is on the floor and the rig's root is not tilted", `${RIG}
    const p = G.player, f = p.fig;
    p.state = "dead"; p.t = 30; p.speed = 0;
    DF.render();
    const rig = f.rig, w = rig.world, M = rig.rootM;
    let low = Infinity, lowJ = "";
    for (let j = 0; j < rig.body.nJ; j++) if (w[j * 16 + 13] < low) { low = w[j * 16 + 13]; lowJ = rig.body.joints[j]; }
    const head = jw(rig, "Head")[1], len = Math.hypot(M[4], M[5], M[6]), up = M[5] / len,
      // the block root was tilted and lifted by posePlayer; the rig's root has neither
      blockTilt = f.root.r[0], blockLift = f.root.p[1];
    p.state = "free"; p.t = 0;
    DF.render();
    return { pass: low > -0.1 && head < 0.6 && up > 1 - 1e-6 && Math.abs(M[13]) < 1e-6 && Math.abs(blockTilt) > 1,
      low: +low.toFixed(3), lowJ, head: +head.toFixed(3), up, rootY: M[13], blockTilt, blockLift };`),
  step("the feet keep the simulation's step: at run speed the pose repeats every 2 pi of walk", `
    const p = G.player, f = p.fig, run = p.cls.run;
    Object.assign(p, { state: "free", lock: null, speed: run, yaw: 0.4 });
    p.vx = Math.sin(p.yaw) * run; p.vz = Math.cos(p.yaw) * run;
    const at = (x) => { p.walk = x; DF.render(); return [Array.from(f.rig.rot), Array.from(f.rig.hip)]; };
    const diff = (a, b) => Math.max(...a[0].map((v, i) => Math.abs(v - b[0][i])), ...a[1].map((v, i) => Math.abs(v - b[1][i])));
    let worst = 0, moved = Infinity;
    for (const x of [0.3, 2.1, 4.4]) {
      const a = at(x), b = at(x + 2 * Math.PI), c = at(x + Math.PI);
      worst = Math.max(worst, diff(a, b));
      moved = Math.min(moved, diff(a, c));
    }
    Object.assign(p, { speed: 0, vx: 0, vz: 0, walk: 0 });
    DF.render();
    return { pass: worst <= 1e-4 && moved > 0.05, worst, halfCycle: moved };`),
  step("layers: guard while moving keeps locomotion's legs and puts the guard's clip on the arms", `${CLIPS}
    const p = G.player, f = p.fig, s = p.cls.walk * 0.75, e = T.states.guard;
    Object.assign(p, { state: "free", lock: null, speed: s, yaw: 0.4, walk: 1.3, guardT: 0.7 });
    p.vx = Math.sin(p.yaw) * s; p.vz = Math.cos(p.yaw) * s;
    DF.render();
    const loco = Array.from(f.rig.rot), locoHip = Array.from(f.rig.hip);
    p.state = "guard";
    DF.render();
    const rig = f.rig, g = Array.from(rig.rot), b = rig.body, c = clip(e.clip),
      want = DF.clipSample(c, p.guardT, c.loop, new Float32Array(g.length), [0, 0, 0]);
    // the upper joints: spine_01 and every joint below it in the tree
    const s1 = b.joints.indexOf("spine_01"), up = (j) => j === s1 || (b.parent[j] >= 0 && up(b.parent[j]));
    let legs = 0, arms = 0, armsVsLoco = 0;
    for (let j = 0; j < b.nJ; j++) for (let k = 0; k < 4; k++) {
      const o = b.map[j] * 4 + k;
      if (up(j)) { arms = Math.max(arms, Math.abs(g[o] - want[o])); armsVsLoco = Math.max(armsVsLoco, Math.abs(g[o] - loco[o])); }
      else legs = Math.max(legs, Math.abs(g[o] - loco[o]));
    }
    const hip = Math.max(...locoHip.map((v, i) => Math.abs(v - rig.hip[i])));
    Object.assign(p, { state: "free", speed: 0, vx: 0, vz: 0, walk: 0 });
    DF.render();
    return { pass: e.upper === true && legs <= 1e-6 && arms <= 1e-6 && hip <= 1e-6 && armsVsLoco > 0.05, legs, arms, hip, armsVsLoco };`),
  step("a change blends over RIG_FADE of the game's clock, and never from a pose not drawn just before", `${RIG}
    const p = G.player, f = p.fig, t0 = G.t, F = DF.RIG_FADE, snap = () => Array.from(f.rig.rot),
      diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))), run = p.cls.run;
    // running, so the free pose is the walk phase's alone and does not move with the clock
    Object.assign(p, { state: "free", t: 0, lock: null, speed: run, yaw: 0.4, walk: 1 });
    p.vx = Math.sin(p.yaw) * run; p.vz = Math.cos(p.yaw) * run;
    DF.render();
    const free = snap();
    // the death drawn from a pose a whole second old: no blend, the clip's own pose at once
    G.t += 1; p.state = "dead"; p.t = 30;
    DF.render();
    const dead = snap();
    // back to free a frame later: the dead pose blends out over RIG_FADE
    G.t += 1 / 60; p.state = "free"; p.t = 0;
    DF.render();
    const mid = snap();
    G.t += F;
    DF.render();
    const done = snap();
    // the same change with the clock standing still (a test's, or a paused game's) does not blend
    p.state = "dead"; p.t = 30;
    DF.render();
    const still = snap();
    G.t = t0; Object.assign(p, { state: "free", t: 0, speed: 0, vx: 0, vz: 0, walk: 0 });
    DF.render();
    return { pass: F === 0.08 && diff(dead, free) > 0.1 && diff(mid, dead) > 0.01 && diff(mid, free) > 0.01 && diff(done, free) <= 1e-6 &&
        diff(still, dead) <= 1e-6,
      deadVsFree: diff(dead, free), midVsDead: diff(mid, dead), midVsFree: diff(mid, free), doneVsFree: diff(done, free),
      stillVsDead: diff(still, dead) };`),
  step("the read-backs follow the rigged body: the mace's tip, the hands, the arms, the head", `${RIG}
    const p = G.player, f = p.fig;
    p.state = "free"; p.yaw = 0.7;
    DF.render();
    const rig = f.rig, S = f.root.s[0] * rig.look.sc, h = R.nodePos(f.handR), tip = R.nodePos(f.handR, 0, 0, 0.72),
      hr = jw(rig, "hand_r"), hl = jw(rig, "hand_l"), l = R.nodePos(f.handL),
      // the figure's right: (-cos yaw, 0, sin yaw), from the root
      side = (q) => (q[0] - p.x) * -Math.cos(p.yaw) + (q[2] - p.z) * Math.sin(p.yaw),
      arm = dist(R.nodePos(f.armL), jw(rig, "lowerarm_l")), armR = dist(R.nodePos(f.armR), jw(rig, "lowerarm_r")),
      head = dist(R.nodePos(f.headN), jw(rig, "Head")), tipD = dist(tip, h);
    return { pass: dist(h, hr) <= 0.2 && dist(l, hl) <= 0.2 && Math.abs(tipD - 0.72 * S) <= 1e-3 * S &&
        side(h) > 0.1 && side(l) < 0 && side(h) - side(l) > 0.2 && arm < 1e-4 && armR < 1e-4 && head < 1e-4,
      hand: dist(h, hr), handL: dist(l, hl), tip: tipD, right: side(h), left: side(l), arm, armR, head };`),
  step("a class with no look draws blocks; back to the Tanker is rigged at once, uploading nothing", `
    const gl = R.gl, n = {}, saved = {};
    for (const k of ["createTexture", "createVertexArray", "createBuffer", "texImage2D"]) { saved[k] = gl[k]; n[k] = 0; gl[k] = (...a) => (n[k]++, saved[k].apply(gl, a)); }
    try {
      const h0 = await window.__assetHits();
      DF.setClass("assassin");
      DF.render();
      const a = { cls: G.player.clsId, skin: R.stats.skinDraws, rig: !!G.player.fig.rig };
      DF.setClass("tanker");
      DF.render();
      const t = { cls: G.player.clsId, skin: R.stats.skinDraws, rig: !!G.player.fig.rig };
      const h1 = await window.__assetHits();
      return { pass: a.skin === 0 && !a.rig && t.skin === ASSETS.body("tanker").lods.main.length && t.rig && h1 === h0 &&
          Object.values(n).every((v) => v === 0), a, t, h0, h1, made: n };
    } finally { for (const k in saved) gl[k] = saved[k]; }`),
  // C1: a look whose files do not hold what it names draws blocks for the page's life, warned of once
  step("a look whose level of detail is not in its body draws blocks, with one warning and no error", `${RIG}
    const warns = [], errs = [], cw = console.warn, ce = console.error, rej = (ev) => errs.push("unhandled " + ev.reason);
    console.warn = (...a) => (warns.push(a.join(" ")), cw(...a));
    console.error = (...a) => (errs.push(a.join(" ")), ce(...a));
    window.addEventListener("unhandledrejection", rej);
    const unwatch = () => { console.warn = cw; console.error = ce; window.removeEventListener("unhandledrejection", rej); };
    const looks = DF.RIG_LOOKS.tanker, good = looks[0], bad = { ...good, lod: "nosuchlod" }, f = G.player.fig;
    try {
      looks[0] = bad;
      const r1 = drawn(() => DF.render()), s1 = R.stats.skinDraws, r2 = drawn(() => DF.render()), s2 = R.stats.skinDraws;
      const why = DF.rigCheck(bad, "tanker");
      looks[0] = good;
      DF.render();
      const back = R.stats.skinDraws;
      return { pass: s1 === 0 && s2 === 0 && r1.includes(f.root) && r2.includes(f.root) && /nosuchlod/.test(why) &&
          warns.length === 1 && /nosuchlod/.test(warns[0]) && errs.length === 0 && back === ASSETS.body("tanker").lods.main.length &&
          DF.rigCheck(good, "tanker") === "",
        s1, s2, why, warns, errs, back };
    } finally { looks[0] = good; unwatch(); }`),
  // screenshots at the game's distance in the hall, three quarters toward the camera
  step("idle", pose("free", 0), { wait: 600, shot: "rig-tanker-idle" }),
  step("guard", pose("guard", 0.5), { wait: 600, shot: "rig-tanker-guard" }),
  step("t1 at the hit", pose("attack", "DF.MOVES.t1.wind + DF.MOVES.t1.act / 2", "t1"), { wait: 600, shot: "rig-tanker-t1-hit" }),
  step("dead", pose("dead", 1), { wait: 600, shot: "rig-tanker-dead" }),
  // close on the face, the helm and the shield not drawn: the brows and eyes are shaped geometry
  step("the face close up", `DF.render();
    const p = G.player, g = p.fig.rig && p.fig.rig.gear;
    p.state = "free"; p.t = 0; p.yaw = DF.cam.yaw + Math.PI * 1.08; DF.cam.dist = 0.9; DF.cam.pitch = -0.05;
    if (g) g.headN.vis = g.armL.vis = false;
    return { pass: !!g };`, { wait: 900, shot: "rig-tanker-face" }),
  step("put back", `const p = G.player, g = p.fig.rig.gear;
    DF.cam.dist = 5.6; DF.cam.pitch = 0.3; g.headN.vis = g.armL.vis = true; p.state = "free";
    return { pass: true };`, { wait: 300 }),
  // The jump (docs/notes/height.md, characters.md "Clips and moves"): the air and the landing on
  // clips, the hang and the climb on the fallback on purpose. Needs JUMP=1; they enter worlds of
  // blocks, so they come after the hall's shots.
  ...JUMPED,
  // B1, last: it ends the skinned draw for this page. A draw that throws inside the flush never
  // throws out of the frame: the queue is emptied, the program and the trip put back, one warning,
  // and every later frame draws the Tanker as blocks
  step("a flush that throws ends the skinned draw quietly: blocks from then on, one warning, no error", `${RIG}
    const warns = [], errs = [], cw = console.warn, ce = console.error, rej = (ev) => errs.push("unhandled " + ev.reason);
    console.warn = (...a) => (warns.push(a.join(" ")), cw(...a));
    console.error = (...a) => (errs.push(a.join(" ")), ce(...a));
    window.addEventListener("unhandledrejection", rej);
    const unwatch = () => { console.warn = cw; console.error = ce; window.removeEventListener("unhandledrejection", rej); };
    const gl = R.gl, d0 = gl.drawElements, f = G.player.fig, frames = [];
    let threw = null, trip = null;
    try {
      gl.drawElements = () => { throw new Error("test: a draw that fails"); };
      try { DF.render(); } catch (e) { threw = e.message; }
      gl.drawElements = d0;
      trip = { ...R.tripV };
      for (let i = 0; i < 10; i++) {
        const roots = drawn(() => DF.render());
        frames.push({ draws: R.stats.draws, skin: R.stats.skinDraws, blocks: roots.includes(f.root) });
      }
      return { pass: threw === null && SKIN.dead() === true && warns.length === 1 && /skin/.test(warns[0]) && errs.length === 0 &&
          trip.k === 0 && trip.hue === 0 && trip.dark === 0 && frames.every((x) => x.draws > 0 && x.skin === 0 && x.blocks),
        threw, warns, errs, frames: frames.slice(0, 2) };
    } finally { gl.drawElements = d0; unwatch(); }`, { wait: 300, shot: "rig-tanker-flushfail" }),
];

// B1 in a fresh page: the skinned program will not build (as a phone's driver might refuse it), so
// every body fails, one warning, no logged error, and frames go on drawing the Tanker as blocks
const BADSHADER = [
  step("a skinned program that will not build: the Tanker is drawn as blocks, warned of once, with no error", `${RIG}
    const warns = [], errs = [], cw = console.warn, ce = console.error, rej = (ev) => errs.push("unhandled " + ev.reason);
    console.warn = (...a) => (warns.push(a.join(" ")), cw(...a));
    console.error = (...a) => (errs.push(a.join(" ")), ce(...a));
    window.addEventListener("unhandledrejection", rej);
    const unwatch = () => { console.warn = cw; console.error = ce; window.removeEventListener("unhandledrejection", rej); };
    const l0 = R.litProg;
    R.litProg = (vs, defs) => { if (/uJoints/.test(vs)) throw new Error("test: the skinned shader does not compile"); return l0(vs, defs); };
    try {
      DF.setClass("tanker");
      DF.render();
      const s = await settle("body", "tanker"), c = [await settle("clips", "core"), await settle("clips", "tankerclips")];
      await sleep(300);
      const f = G.player.fig, frames = [];
      for (let i = 0; i < 10; i++) {
        const roots = drawn(() => DF.render());
        frames.push({ draws: R.stats.draws, skin: R.stats.skinDraws, blocks: roots.includes(f.root) });
      }
      return { pass: s === "failed" && ASSETS.want("body", "tanker") === "failed" && c.every((v) => v === "ready") && SKIN.dead() === true &&
          SKIN.queue([], new Float32Array(16), 1, null, null) === false && !f.rig && warns.length === 1 && /skin/.test(warns[0]) &&
          errs.length === 0 && ASSETS.pending() === 0 && frames.length === 10 && frames.every((x) => x.draws > 0 && x.skin === 0 && x.blocks),
        s, c, warns, errs, frames: frames.slice(0, 2) };
    } finally { R.litProg = l0; unwatch(); }`, { wait: 300, shot: "rig-tanker-badshader" }),
];

// Review Focus 1 in a fresh page: the manifest names a Tanker file that is not there
const MISSING = [
  step("the manifest arrives with nothing of the Tanker asked for", `
    const s = await settle("clips", "core");
    return { pass: s === "ready" && !!ASSETS.manifest, s };`),
  step("a Tanker whose body file is missing is drawn as blocks, warned of once, with no error", `${RIG}
    const warns = [], errs = [], cw = console.warn, ce = console.error, rej = (ev) => errs.push("unhandled " + ev.reason);
    console.warn = (...a) => (warns.push(a.join(" ")), cw(...a));
    console.error = (...a) => (errs.push(a.join(" ")), ce(...a));
    window.addEventListener("unhandledrejection", rej);
    try {
      ASSETS.manifest.bodies.tanker.file = "tanker.00000000.glb";
      DF.setClass("tanker");
      DF.render();
      const s = await settle("body", "tanker"), h1 = await window.__assetHits();
      const roots = drawn(() => { DF.render(); DF.render(); });
      await sleep(300);
      const h2 = await window.__assetHits(), f = G.player.fig;
      return { pass: s === "failed" && !f.rig && R.stats.skinDraws === 0 && roots.includes(f.root) && h1 === h2 &&
          warns.filter((w) => /tanker/.test(w)).length === 1 && errs.length === 0, s, h1, h2, warns, errs, rig: !!f.rig };
    } finally {
      console.warn = cw;
      console.error = ce;
      window.removeEventListener("unhandledrejection", rej);
    }`, { wait: 300, shot: "rig-tanker-missing" }),
];

export default process.env.MISSING ? MISSING : process.env.BADSHADER ? BADSHADER : [...SKINNED, ...RIGGED];
