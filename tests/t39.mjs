// Ink blots: the cap, the placement, the life, the clears, the layer and the
// pause (docs/notes/grove.md, "Blots").
// Run with: SCRIPT=$PWD/tests/t39.mjs node test.mjs smoke
// Also: DEVICE=iphone-se and DEVICE=iphone-16-pro-max (the rotate step runs there only).
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G } = DF; G.manual = true; ${body} })()` });
const astep = (name, body) => ({ name, eval: `(async () => { const { G } = DF; ${body} })()` });
// a run in the Grove, playing, with no blots
const grove = (name, body) => step(name, `DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; G.blots = [];
  ${body}`);
export default [
  grove("the cap holds and the oldest is refreshed", `
    DF.blotPlayer(50);
    const n = G.blots.length, cover = DF.blotCover();
    DF.sim(1);
    const old = G.blots.reduce((a, b) => (b.t > a.t ? b : a));
    const was = old.t, x = old.x, y = old.y;
    const added = DF.blotPlayer(1);
    return { pass: cover <= DF.BLOT.cap + 1e-9 && n > 0 && was > 0.9 && G.blots.length === n && old.t === 0 && old.x === x && added === 1,
      n, cover, was, added };`),
  grove("the middle is spared", `
    const W = innerWidth, H = innerHeight, S = Math.min(W, H);
    let n = 0, least = 9, inside = true;
    for (let i = 0; i < 20; i++) {
      G.blots = [];
      DF.blotPlayer(10);
      for (const b of G.blots) { n++; least = Math.min(least, Math.hypot((b.x - 0.5) * W / S, (b.y - 0.5) * H / S)); inside = inside && b.x >= 0 && b.x <= 1 && b.y >= 0 && b.y <= 1; }
    }
    return { pass: n >= 100 && least >= DF.BLOT.clear && inside, n, least, inside };`),
  grove("they fade out and are gone", `
    DF.blotPlayer(3);
    const n = G.blots.length;
    DF.sim(3.9);
    const mid = G.blots.length;
    DF.sim(0.3);
    return { pass: n === 3 && mid === 3 && G.blots.length === 0, n, mid, left: G.blots.length };`),
  grove("a death, a new run and the hall clear them", `
    const c = {};
    DF.blotPlayer(3); c.pre = G.blots.length === 3;
    DF.respawn(); c.respawn = G.blots.length === 0;
    DF.blotPlayer(3);
    DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; c.newRun = G.blots.length === 0;
    DF.blotPlayer(3); c.pre2 = G.blots.length === 3;
    DF.enterHub(); G.state = "play"; c.hub = G.blots.length === 0;
    return { pass: Object.values(c).every((v) => v === true), ...c };`),
  grove("god mode and other states add none", `
    const c = {};
    G.state = "pause"; c.pause = DF.blotPlayer(3) === 0 && G.blots.length === 0;
    G.state = "dead"; c.dead = DF.blotPlayer(3) === 0;
    G.state = "play"; c.play = DF.blotPlayer(1) === 1;
    G.blots = [];
    // god mode (a dev build only; a release build has no DEV)
    if (DF.DEV) { try { DF.DEV.god = true; c.god = DF.blotPlayer(3) === 0 && G.blots.length === 0; } finally { DF.DEV.god = false; } }
    G.blots = [];
    return { pass: Object.values(c).every((v) => v === true), ...c };`),
  grove("reduced motion holds them still", `
    try {
      DF.setRM(true);
      DF.blotPlayer(1);
      const b = G.blots[0], y0 = b.y;
      DF.sim(1);
      const held = b.y === y0;
      DF.setRM(false);
      DF.sim(1);
      return { pass: held && b.y > y0, held, y0, y: b.y };
    } finally { DF.setRM(false); }`),
  astep("a pause holds them", `
    // Review Focus 3: through the real path, a key of the game, on real frames
    DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; G.blots = []; G.manual = false;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const touch0 = DF.TOUCH.on;
    DF.blotPlayer(2);
    const t0 = G.blots[0].t, y0 = G.blots[0].y;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", bubbles: true }));
    const paused = G.state === "pause";
    const t1 = G.blots[0].t, y1 = G.blots[0].y;
    await sleep(1000);
    const held = G.blots[0].t === t1 && G.blots[0].y === y1 && G.blots.length === 2;
    document.getElementById("btnResume").click();
    await sleep(500);
    const t2 = G.blots[0].t;
    G.manual = true;
    // a key of the keyboard turns a phone's touch mode off: put it back
    if (touch0) DF.TOUCH.setOn(true);
    return { pass: paused && held && G.state === "play" && t2 > t1 + 0.2 && t1 < 0.2, paused, held, t0, t1, t2, y0 };`),
  step("the layer sits under the HUD and the controls", `
    const b = document.getElementById("blots");
    if (!b) return { pass: false, why: "no #blots" };
    const cs = getComputedStyle(b), tz = getComputedStyle(document.getElementById("touch")).zIndex;
    const c = { prev: b.previousElementSibling && b.previousElementSibling.id === "vigW", next: b.nextElementSibling && b.nextElementSibling.id === "hud",
      pos: cs.position === "absolute", z: cs.zIndex === "auto", pe: cs.pointerEvents === "none", touch: tz === "3", canvas: b.tagName === "CANVAS" };
    return { pass: Object.values(c).every((v) => v === true), ...c, tz };`),
  // the draw: blots are on the canvas, and none where the HUD sits is above it by DOM order
  astep("the canvas draws them and clears them", `
    DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; G.blots = []; G.manual = true;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cv = document.getElementById("blots"), cx = cv.getContext("2d");
    const dark = () => { const d = cx.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n / (d.length / 4); };
    await frame();
    const empty = dark();
    DF.blotPlayer(50); await frame();
    const share = dark(), cover = DF.blotCover();
    G.blots = []; await frame();
    return { pass: empty === 0 && share > 0.05 && share <= DF.BLOT.cap + 1e-9, empty, share, cover };`),
  astep("a resize keeps them in place", `
    // Review Focus 1: phones only
    if (typeof __viewport !== "function") return { pass: true, skipped: "desktop" };
    DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; G.blots = []; G.manual = true;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // the tap that started play went fullscreen, which a resize may not cross
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (e) {} await sleep(300); await frame(); }
    G.state = "play"; G.manual = true;
    const cv = document.getElementById("blots"), W0 = innerWidth, H0 = innerHeight;
    DF.blotPlayer(3);
    const keep = G.blots.map((b) => [b.x, b.y, b.r]);
    const fits = () => cv.width === Math.round(innerWidth * devicePixelRatio) && cv.height === Math.round(innerHeight * devicePixelRatio);
    const same = () => G.blots.every((b, i) => b.x === keep[i][0] && b.y === keep[i][1] && b.r === keep[i][2]);
    const c = { start: fits() };
    await __viewport(H0, W0); await sleep(300); await frame();
    c.turned = innerWidth === H0 && fits() && same();
    // the same blot's centre, in pixels, follows the screen
    await __viewport(W0, H0); await sleep(300); await frame();
    c.back = innerWidth === W0 && fits() && same();
    return { pass: Object.values(c).every((v) => v === true), ...c, W0, H0 };`),
  // shots: the blots over the game, the HUD and the controls above them
  { name: "blots in view", eval: `(() => { const { G } = DF; DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; G.manual = true; G.blots = []; G.player.hp = 60; DF.blotPlayer(50); return { pass: G.blots.length > 0, touch: DF.TOUCH.on, state: G.state }; })()`, wait: 600, shot: "t39-blots" },
];
