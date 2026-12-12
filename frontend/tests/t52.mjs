// The stand-in crowd (docs/notes/characters.md, "The stand-in crowd"): behind the dev switch
// (devCrowd), every upright enemy drawn as the stand-in body walking z_walk, the RIG_NEAR nearest the
// camera at the near level and the rest at the far one, a far figure posed every other frame and
// following its enemy between. RIG_STAT counts what was drawn; the extra figures past the joint
// texture's rows are drawn as block figures (Review Focus 3); with the switch off only the player is
// skinned. Takes frontend/shots/crowd-cave.png and frontend/shots/crowd-big.png.
// Run with: node frontend/build.mjs && FIGS=rigged SCRIPT=$PWD/frontend/tests/t52.mjs node frontend/test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, R, ASSETS, SKIN, SKIN_MAX, RIG_STAT, RIG_UPRIGHT, RIG_NEAR } = DF; G.manual = true;
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    // the upright enemies drawn this frame, by the one test render, rigCrowdPick and the frame test use
    const upright = () => G.enemies.filter((e) => DF.rigStandIn(e));
    // one render, with what it drew: RIG_STAT, R.stats, the upright enemies drawn as block figures,
    // and the times SKIN.queue said no
    const frame = () => {
      const d0 = R.drawNode, q0 = SKIN.queue, roots = new Set();
      let refused = 0;
      R.drawNode = (n, ...a) => (roots.add(n), d0(n, ...a));
      SKIN.queue = (...a) => { const ok = q0(...a); if (!ok) refused++; return ok; };
      try { DF.render(); } finally { R.drawNode = d0; SKIN.queue = q0; }
      const up = upright();
      return { ...RIG_STAT, figTris: R.stats.figTris, draws: R.stats.draws, skinDraws: R.stats.skinDraws, up: up.length,
        blocks: up.filter((e) => roots.has(e.fig.root)).length, refused };
    };
    // the files the scene needs, for at most 15 s
    const files = async () => {
      const ready = () => ASSETS.want("body", "tanker") === "ready" && ASSETS.want("body", "standin") === "ready" &&
        ["core", "tankerclips", "zombie"].every((s) => ASSETS.want("clips", s) === "ready");
      for (let i = 0; i < 300 && !(ready() && ASSETS.pending() === 0); i++) { DF.render(); await sleep(50); }
      return ready() && ASSETS.pending() === 0;
    };
    // a scene's checks: near at most RIG_NEAR, near and far the upright enemies drawn, two frames
    // posing every near figure twice and every far one once, the figure triangles in budget, fewer
    // draws than the block figures', and with the switch off only the player skinned
    const scene = () => {
      DF.render();
      const a = frame(), b = frame();
      DF.devCrowd(false);
      const off = frame();
      DF.devCrowd(true);
      const on = frame(), tanker = ASSETS.body("tanker").lods.main.length;
      const posed = a.posed + b.posed, want = 2 * b.near + b.far;
      const ok = b.near <= RIG_NEAR && b.near > 0 && b.near + b.far === b.up &&
        Math.abs(posed - want) <= 1 && b.figTris <= 16000 + RIG_NEAR * 3000 + b.far * 800 &&
        on.draws < off.draws && b.blocks === 0 && b.refused === 0 && a.refused === 0 &&
        off.skinDraws === tanker && off.near + off.far + off.posed === 0 && off.blocks === off.up;
      return { ok, near: b.near, far: b.far, up: b.up, posed: [a.posed, b.posed], want, figTris: b.figTris,
        draws: { on: on.draws, off: off.draws }, skinDraws: { on: on.skinDraws, off: off.skinDraws }, blocks: b.blocks,
        refused: a.refused + b.refused };
    };
    ${body} })()`,
  ...extra,
});

export default [
  step("cave 99 as the Tanker, the crowd on, its files in", `
    DF.setClass("tanker");
    DF.devCrowd(true);
    const sc = DF.devFrameScene("cave");
    G.manual = true;
    const ready = await files(), label = document.querySelector("#devCrowd").textContent;
    return { pass: ready && DF.DEV.crowd === true && label === "Stand-in crowd: on", ready, label, scene: sc };`),
  step("the cave's crowd: near, far, posed, triangles and draws", `
    const r = scene();
    return { pass: r.ok, ...r };`),
  step("a far figure follows its enemy on a frame it is not posed", `
    DF.render();
    const e = upright().find((o) => o.fig.crowd && !o.dead), st = e.fig.crowd, nJ = st.body.nJ;
    const q0 = SKIN.queue, got = [];
    SKIN.queue = (m, mats, ...a) => (got.push(Float32Array.from(mats.subarray(0, nJ * 16))), q0(m, mats, ...a));
    // a frame number on which this figure is posed, (F + i) % 2 === 0, and the next, on which it is not
    const F = 1e6 + (st.i % 2);
    try {
      DF.poseEnemy(e);
      R.placeNode(e.fig.root);
      const r0 = Float32Array.from(e.fig.root.m), a = DF.rigCrowd(e, false, F, st.i), pa = st.poseF;
      e.x += 1;
      DF.poseEnemy(e);
      R.placeNode(e.fig.root);
      const r1 = Float32Array.from(e.fig.root.m), b = DF.rigCrowd(e, false, F + 1, st.i), pb = st.poseF;
      e.x -= 1;
      // every joint moved exactly as the root did, its turn unchanged
      let worst = 0;
      for (let j = 0; j < nJ; j++)
        for (let c = 0; c < 16; c++) {
          const d = got[1][j * 16 + c] - got[0][j * 16 + c], want = c >= 12 && c < 15 ? r1[c] - r0[c] : 0;
          worst = Math.max(worst, Math.abs(d - want));
        }
      return { pass: a === true && b === true && pa === F && pb === F && got.length === 2 && worst < 1e-4 &&
          got[1].every(Number.isFinite) && Math.abs(r1[12] - r0[12] - 1) < 1e-6,
        a, b, posedAt: pa, after: pb, worst, type: e.type };
    } finally { SKIN.queue = q0; st.poseF = -Infinity; DF.render(); }`),
  step("a full joint texture: the figures past it drawn as block figures (Review Focus 3)", `
    const far = ASSETS.body("standin").lods.far, zero = new Float32Array(23 * 16), q1 = SKIN.queue;
    // every row but the player's and five taken inside the frame (render empties the queue as a
    // frame begins), just before its first figure is queued: zero matrices draw nothing
    let filled = false, r;
    SKIN.queue = (...a) => {
      if (!filled) { filled = true; for (let i = 0; i < SKIN_MAX - 1 - 5; i++) q1(far, zero, 23, null, null); }
      return q1(...a); };
    try { r = frame(); } finally { SKIN.queue = q1; }
    return { pass: r.near + r.far === 5 && r.blocks === r.up - 5 && r.up > 5 && r.refused === r.up - 5, ...r };`),
  step("the cave's crowd, for the screenshot", `
    DF.render();
    return { pass: true };`, { wait: 1500, shot: "crowd-cave" }),
  step("the big cave's crowd: the same, and the queue never full", `
    DF.devFrameScene("big");
    G.manual = true;
    const ready = await files(), r = scene();
    return { pass: ready && r.ok && r.far > 0 && r.refused === 0 && r.blocks === 0, ready, ...r };`, { wait: 1500, shot: "crowd-big" }),
  step("the frame test times a rigged scene with the crowd, after its files, and its row says what it drew", `
    // what RIG_STAT shows for the scene, and the bodies' triangles
    // (two real frames: the frame loop moves the camera to the scene, a bare render would not)
    DF.devFrameScene("cave");
    G.manual = true;
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const want = RIG_STAT.near + RIG_STAT.far, tris = (l) => l.reduce((t, m) => t + m.tris, 0);
    const tk = tris(ASSETS.body("tanker").lods.main), sb = ASSETS.body("standin"), nt = tris(sb.lods.near), ft = tris(sb.lods.far);
    const r = await DF.devFrameTest({ secs: 0.3, settle: 0, scenes: ["cave"] }), row = r.rows[0];
    const rows = document.querySelectorAll("#devFrames tr"), last = rows[rows.length - 1].textContent;
    const head = [...rows[0].children].map((c) => c.textContent), body = [...rows[1].children].map((c) => c.textContent);
    const cell = body[head.indexOf("Stand-ins")];
    return { pass: row.n >= 1 && !row.late && !row.failed && row.skinned === true && row.bare === 0 &&
        row.figTris >= tk + row.sNear * nt && row.figTris === tk + row.sNear * nt + row.sFar * ft &&
        row.standMin === want && row.standMax === want && row.sNear + row.sFar === want && cell === row.sNear + "+" + row.sFar &&
        row.skinDraws > 5 && Number.isFinite(row.jsMed) && Number.isFinite(row.jsP95) && r.figs === "rigged" && r.crowd === true &&
        last.includes("figures rigged, crowd on") && !/asked/.test(last),
      n: row.n, want, standIns: cell, figTris: row.figTris, skinDraws: row.skinDraws, jsMed: row.jsMed, jsP95: row.jsP95, last };`),
  step("a stand-in whose file failed: the row is timed, marked, shows no stand-ins, and the line does not say crowd on", `
    const w0 = ASSETS.want;
    ASSETS.want = (k, n) => (k === "body" && n === "standin" ? "failed" : w0(k, n));
    let r;
    try { r = await DF.devFrameTest({ secs: 0.3, settle: 0, scenes: ["cave"] }); } finally { ASSETS.want = w0; }
    const row = r.rows[0], rows = document.querySelectorAll("#devFrames tr"), last = rows[rows.length - 1].textContent;
    const head = [...rows[0].children].map((c) => c.textContent), body = [...rows[1].children].map((c) => c.textContent);
    return { pass: row.n >= 1 && row.failed === true && body[0] === "cave (files failed)" && row.standMax === 0 && row.upMax > 0 &&
        body[head.indexOf("Stand-ins")] === "\u2013" && r.crowd === false && r.figs === "rigged" && !last.includes("crowd on") &&
        last.includes("figures rigged, crowd off (on was asked for"),
      scene: body[0], standIns: body[head.indexOf("Stand-ins")], last };`),
  step("figures at blocks with the crowd switched on: the line says blocks and crowd off, with the note", `
    const f0 = DF.OPT.figs;
    DF.OPT.figs = "blocks";
    let r;
    try { r = await DF.devFrameTest({ secs: 0.3, settle: 0, scenes: ["cave"] }); } finally { DF.OPT.figs = f0; }
    const row = r.rows[0], rows = document.querySelectorAll("#devFrames tr"), last = rows[rows.length - 1].textContent;
    return { pass: row.n >= 1 && !row.failed && row.skinned === false && row.standMax === 0 && r.figs === "blocks" && r.crowd === false &&
        r.asked.figs === "blocks" && r.asked.crowd === true && last.includes("figures blocks, crowd off (on was asked for") &&
        !/rigged was asked/.test(last),
      last };`),
  step("a Tanker whose files failed: the row is timed and marked, and the line says figures blocks with its note", `
    const w0 = ASSETS.want;
    ASSETS.want = (k, n) => (k === "body" && n === "tanker" ? "failed" : w0(k, n));
    let r;
    try { r = await DF.devFrameTest({ secs: 0.3, settle: 0, scenes: ["cave"] }); } finally { ASSETS.want = w0; }
    const row = r.rows[0], rows = document.querySelectorAll("#devFrames tr"), last = rows[rows.length - 1].textContent;
    const body = [...rows[1].children].map((c) => c.textContent);
    return { pass: row.n >= 1 && row.failed === true && body[0] === "cave (files failed)" && row.skinned === false &&
        r.figs === "blocks" && r.asked.figs === "rigged" && last.includes("figures blocks (rigged was asked for: files failed"),
      scene: body[0], skinned: row.skinned, last };`),
  step("scenes whose files are still coming after the wait are not timed, their rows and the last line say so", `
    const p0 = ASSETS.pending;
    // pending held above 0 past a wait of half a second, put back however the test ends
    ASSETS.pending = () => 1;
    let r;
    try { r = await DF.devFrameTest({ secs: 0.3, settle: 0, scenes: ["cave", "big"], files: 0.5 }); } finally { ASSETS.pending = p0; }
    const cells = document.querySelector("#devFrames").textContent, rows = document.querySelectorAll("#devFrames tr"),
      last = rows[rows.length - 1].textContent;
    return { pass: r.rows.length === 2 && r.rows.every((row) => row.late === true && row.n === 0 && row.med === null && row.jsMed === null) &&
        /cave \\(files not ready\\)/.test(cells) && /big \\(files not ready\\)/.test(cells) && !/null|NaN|undefined/.test(cells) &&
        last.includes("files not ready in cave, big") && !/no upright enemy in view/.test(last),
      late: r.rows.map((row) => row.late), last };`),
  step("put back", `
    DF.devCrowd(false); DF.devGod(false); DF.enterHub(); DF.render();
    return { pass: DF.DEV.crowd === false && RIG_STAT.near + RIG_STAT.far + RIG_STAT.posed === 0 };`),
];
