// The skinned draw (docs/notes/rendering.md, docs/notes/characters.md): ASSETS fetches and holds
// the Tanker's body, SKIN draws it from the joint texture, a file that does not arrive or does not
// parse is "failed" and asked for once, and a frame with more figures than rows still draws.
// Run with: node build.mjs && FIGS=rigged SCRIPT=$PWD/tests/t50.mjs node test.mjs hub
// Every step returns an object with a boolean `pass`.
import fs from "node:fs";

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
// later task lives in src/. The positions are quantised and the inverse bind matrices undo it, so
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

export default [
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
    ASSETS.manifest.bodies.ghost = { file: "ghost.00000000.glb" };
    const a = ASSETS.want("body", "ghost"), b = await settle("body", "ghost"), h1 = await window.__assetHits();
    const c = ASSETS.want("body", "ghost");
    await sleep(300);
    const h2 = await window.__assetHits();
    return { pass: a === "loading" && b === "failed" && c === "failed" && h1 === 3 && h2 === 3 &&
        ASSETS.body("ghost") === null && ASSETS.pending() === 0, a, b, c, h1, h2 };`),
  step("a file that does not parse fails, and an entry with no file fails asking nothing", `
    ASSETS.manifest.bodies.notglb = { file: "CREDITS.md" };
    ASSETS.manifest.bodies.nofile = {};
    const a = await settle("body", "notglb"), h1 = await window.__assetHits();
    const b = ASSETS.want("body", "nofile"), c = ASSETS.want("clips", "nosuchset"), d = ASSETS.want("body", "notglb");
    await sleep(300);
    const h2 = await window.__assetHits();
    return { pass: a === "failed" && b === "failed" && c === "failed" && d === "failed" && h1 === 4 && h2 === 4 &&
        ASSETS.clips("nosuchset") === null, a, b, c, d, h1, h2 };`),
  step("a clip set arrives with each clip's loop and the set's hip under ASSETS.HIP", `
    const s = await settle("clips", "core"), c = ASSETS.clips("core"), names = Object.keys(c);
    return { pass: s === "ready" && names.length === 13 && c.idle.loop === true && c.roll.loop === false &&
        c.idle.frames === 76 && c.idle.rot.length === 76 * 53 * 4 && c[ASSETS.HIP] === 0.9491 && !names.includes("hip"),
      s, names: names.length, hip: c[ASSETS.HIP] };`),
  step("each item is drawn under the trip it was queued under, and the frame's trip is put back", `
    const b = ASSETS.body("tanker"), mats = window.__restMats, t0 = R.trip, f0 = SKIN.flush, log = [];
    let before = null, after = null;
    R.trip(0, 0, 0);
    SKIN.queue(b.lods.main, mats, b.nJ, null, null);
    R.trip(0.5, 1, 0.25);
    SKIN.queue(b.lods.main, mats, b.nJ, null, null);
    R.trip(0, 0, 0);
    R.trip = (k, h, d) => { log.push([k, h, d]); return t0(k, h, d); };
    SKIN.flush = () => { before = { ...R.tripV }; log.length = 0; f0(); after = { ...R.tripV }; };
    DF.render();
    R.trip = t0;
    SKIN.flush = f0;
    const warped = log.some(([k, h, d]) => k === 0.5 && h === 1 && d === 0.25);
    return { pass: warped && R.stats.skinDraws === 2 * b.lods.main.length &&
        JSON.stringify(before) === JSON.stringify(after), log, before, after };`),
  step("with every row taken the next queue is refused and the frame still draws", `
    const b = ASSETS.body("tanker"), mats = window.__restMats;
    let ok = 0;
    for (let i = 0; i < SKIN_MAX; i++) if (SKIN.queue(b.lods.main, mats, b.nJ, null, null) === true) ok++;
    const extra = SKIN.queue(b.lods.main, mats, b.nJ, null, null);
    DF.render();
    const full = R.stats.skinDraws, draws = R.stats.draws;
    DF.render();
    const next = R.stats.skinDraws;
    return { pass: SKIN_MAX === 256 && ok === 256 && extra === false && full === 256 * b.lods.main.length &&
        draws > full && next === 0, ok, extra, full, next };`),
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
