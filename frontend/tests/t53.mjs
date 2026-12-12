// A rigged Tanker in Glowcap Grove (docs/notes/characters.md, docs/notes/grove.md): the Grove's
// world draws with the see-through program (litSee), and the Pale Mother's bad trip warps the world
// and the enemies while the player is drawn true. Neither had drawn a skinned figure before. Here
// the Tanker, once its files are in, is drawn rigged in the Grove with no logged error, and again
// under a trip: its body drawn one draw a mesh, every joint matrix finite, the frame's trip non-zero
// around the flush and put back after it, and the body itself drawn with no trip, as the block
// player is. Takes frontend/shots/rig-grove.png and frontend/shots/rig-grove-trip.png: look at them.
// Run with: node frontend/build.mjs && FIGS=rigged SCRIPT=$PWD/frontend/tests/t53.mjs node frontend/test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, R, ASSETS, SKIN } = DF; G.manual = true;
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const main = () => ASSETS.body("tanker").lods.main;
    // one render with what the skinned flush saw: the frame's trip before it and after it, and
    // every trip set inside it (the items' own)
    const drawn = () => {
      const f0 = SKIN.flush, t0 = R.trip, got = { before: null, after: null, set: [] };
      SKIN.flush = () => { got.before = { ...R.tripV }; R.trip = (k, h, d) => (got.set.push([k, h, d]), t0(k, h, d)); f0(); R.trip = t0; got.after = { ...R.tripV }; };
      try { DF.render(); } finally { SKIN.flush = f0; R.trip = t0; }
      return { ...got, skinDraws: R.stats.skinDraws, draws: R.stats.draws };
    };
    const finite = () => { const r = G.player.fig.rig; return !!r && r.skin.every(Number.isFinite); };
    ${body} })()`,
  ...extra,
});

export default [
  step("the Tanker in Grove 5, its files in, drawn rigged with the see-through program", `
    DF.setClass("tanker"); DF.setRM(false); DF.newRun(5, "grove"); DF.show("play"); G.state = "play";
    G.trip.base = G.trip.spike = G.trip.k = 0;
    const ready = () => ASSETS.want("body", "tanker") === "ready" && ["core", "tankerclips"].every((s) => ASSETS.want("clips", s) === "ready");
    for (let i = 0; i < 300 && !(ready() && ASSETS.pending() === 0); i++) { DF.render(); await sleep(50); }
    const p = G.player, n0 = G.world.nodes[0];
    p.x = n0.x; p.z = n0.z; p.state = "free"; p.t = 0; p.speed = 0; p.vx = p.vz = 0; G.world.resolve(p, 0.6);
    // three quarters toward the camera, as t50's shots stand, once the camera has settled behind
    await frame();
    p.yaw = DF.cam.yaw + Math.PI * 0.8;
    const r = drawn();
    return { pass: ready() && R.seeing === true && G.gid === "grove" && r.skinDraws === main().length && finite() &&
        DF.tripAmount() === 0, seeing: R.seeing, gid: G.gid, skinDraws: r.skinDraws, draws: r.draws };`,
    { wait: 900, shot: "rig-grove" }),
  step("under a trip: the frame's trip non-zero round the flush and put back, the body drawn true, finite", `
    G.trip.base = 0.75; G.trip.spike = 0; G.trip.k = 0.75;
    await frame();
    const r = drawn(), k = DF.tripAmount();
    // the player's item was queued with no trip (render draws the player true), so the flush sets
    // the trip to 0 for it and then puts the frame's back
    return { pass: k === 0.75 && r.before && r.before.k === k && r.after && r.after.k === k && r.after.hue === r.before.hue &&
        r.set.some(([kk]) => kk === 0) && r.skinDraws === main().length && finite(),
      k, before: r.before, after: r.after, set: r.set, skinDraws: r.skinDraws };`,
    { wait: 900, shot: "rig-grove-trip" }),
  step("put back", `
    G.trip.base = G.trip.spike = G.trip.k = 0;
    DF.render();
    return { pass: DF.tripAmount() === 0 };`),
];
