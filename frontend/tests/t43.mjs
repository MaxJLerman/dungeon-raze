// D opens with the Grove live (docs/notes/zones.md "D opens", dev-menu.md, d-enemies.md "The Pale
// Mother"): the Grove is a live gate, D's corridor opens once an E gate is cleared (not in co-op),
// her death records a cleared run on D's board, the library shelves its book, the ledger names the
// gate, and the dev menu jumps to her and sets her stage with nothing saved. Run with:
// SCRIPT=$PWD/frontend/tests/t43.mjs node frontend/test.mjs smoke. Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
const astep = (name, body) => ({ name, eval: `(async () => { const { G, cam } = DF; G.manual = true; ${body} })()` });

export default [
  step("the Grove is live", `
    const g = DF.gateDef("grove");
    return { pass: g.live === true && g.rank === "D" && !g.two && DF.GATES.filter((q) => q.live).map((q) => q.id).join() === "cave,sewer,grove", live: g.live };`),
  step("D opens once an E gate is cleared", `
    DF.resetCleared(); const g = DF.gateDef("grove"), c = {};
    try {
      c.shut = DF.rankOpen("D") === false && DF.archOpen(g) === false;
      DF.clearGate("cave", "fighter");
      c.open = DF.rankOpen("D") === true && DF.archOpen(g) === true;
      // the other three of D are unbuilt, so their arches stay shut; co-op opens E alone
      c.others = DF.rankGates("D").filter((q) => q.id !== "grove").every((q) => DF.archOpen(q) === false);
      c.coop = DF.rankOpen("D", true) === false && DF.archOpen(g, true) === false;
    } finally { DF.resetCleared(); }
    return { pass: Object.values(c).every(Boolean), c };`),
  step("clearing the Grove records it", `
    DF.setClass("fighter"); DF.resetCleared(); DF.runsDrop(); DF.newRun(3, "grove"); DF.show("play"); G.state = "play";
    const p = G.player, B = G.world.boss, e = DF.motherOf();
    if (!e) return { pass: false, why: "no mother" };
    const c = { shut: !DF.gateCleared("grove") && !DF.rankCleared("D") };
    DF.kill(e);
    p.x = B.x; p.z = B.z; p.state = "free"; p.hp = p.maxHp;
    DF.sim(2, () => { if (G.state === "win") return false; });
    const all = DF.runsAll();
    c.cleared = DF.gateCleared("grove") === true && DF.rankCleared("D") === true;
    c.record = all.length === 1 && all[0].gate === "grove" && all[0].rank === "D";
    G.state = "play";
    return { pass: Object.values(c).every(Boolean), c, n: all.length };`),
  step("the library shelves the Grove's book", `
    const all = DF.runsAll(); if (all.length !== 1) return { pass: false, why: "no record from the step before", n: all.length };
    const s = DF.hubShelves().find((q) => q.rank === "D"), none = DF.hubBooks([]), one = DF.hubBooks(all), P = one.pos, e = 0.02;
    const board = DF.rankGates("D").findIndex((g) => g.id === "grove"), y0 = DF.LIB.shelf.boards[DF.LIB.book.order[board]];
    // every vertex of the one book is inside D's set and stands on the Grove's board (the third, 0.95 m up)
    let inside = P.length > 0, lo = 1e9, hi = -1e9;
    for (let i = 0; i < P.length; i += 3) { inside = inside && P[i] >= s.x0 - e && P[i] <= s.x1 + e && P[i + 2] >= s.z0 - e && P[i + 2] <= s.z1 + e; lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); }
    return { pass: board === 2 && none.n === 0 && one.n > 0 && inside && lo >= y0 - e && hi <= y0 + 0.8, board, y0, lo, hi, books: [none.n, one.n] };`),
  astep("the ledger names the Grove", `
    const all = DF.runsAll(); if (all.length !== 1) return { pass: false, why: "no record", n: all.length };
    DF.enterHub(); G.state = "play"; G.manual = true; DF.show("ledger");
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const chips = [...document.querySelectorAll("#lgChips .lg-chip")].map((b) => b.textContent);
    DF.show("play");
    DF.runsDrop(); DF.resetCleared();
    return { pass: DF.gateName("grove") === "Glowcap Grove" && chips.includes("Glowcap Grove"), chips };`),
  step("the dev menu jumps to her and sets her stage", `
    DF.setClass("fighter"); DF.resetCleared(); DF.runsDrop();
    const c = {};
    c.list = DF.DEV_BOSSES.some(([g, n]) => g === "grove" && n === "The Pale Mother");
    c.btns = [1, 2, 3, 4].every((n) => !!document.querySelector('#scr-dev [data-dev-stage="' + n + '"]')) && !!document.querySelector('#scr-dev [data-dev-boss="grove"]');
    DF.devBoss("grove", 5); G.manual = true;
    const p = G.player, w = G.world, e = DF.motherOf(), sh = w.shrines[w.shrines.length - 1];
    if (!e) return { pass: false, why: "no mother", c };
    const want = Math.atan2(w.boss.x - p.x, w.boss.z - p.z), d = Math.atan2(Math.sin(p.yaw - want), Math.cos(p.yaw - want));
    c.start = G.gid === "grove" && G.checkpoint === sh && sh.lit === true && Math.abs(d) < 1e-6 && DF.DEV.noSave() === true;
    // the stage control puts the player in her chamber, facing her, then sets her stage
    c.out = !G.inBoss;
    const ph = DF.devMotherStage(3);
    DF.sim(1 / 60);
    const toHer = Math.atan2(e.x - p.x, e.z - p.z), dy = Math.atan2(Math.sin(p.yaw - toHer), Math.cos(p.yaw - toHer));
    c.stage = ph === 3 && e.phase === 3 && e.def.atks.swallow.from <= e.phase && e.hp < e.def.hp * e.def.marks[1] && e.hp > e.def.hp * e.def.marks[2];
    c.near = G.inBoss === true && Math.hypot(e.x - p.x, e.z - p.z) < 14 && Math.abs(dy) < 0.2 && w.fieldAt(p.x, p.z) > 0.5;
    c.keeps = e.phase === 3 && e.aware === true;
    // by its button
    document.querySelector('#scr-dev [data-dev-stage="4"]').click(); DF.sim(1 / 60);
    c.button = e.phase === 4 && G.inBoss === true;
    // nothing is saved: her death clears nothing and a run left records nothing
    DF.kill(e); DF.sim(1 / 60);
    c.dead = G.bossDead === true; DF.runEnd();
    c.saved = DF.gateCleared("grove") === false && DF.runsAll().length === 0;
    return { pass: Object.values(c).every(Boolean), c };`),
  step("a stage button outside her run starts it", `
    DF.setClass("fighter"); DF.resetCleared(); DF.runsDrop(); DF.newRun(5, "cave"); DF.show("play"); G.state = "play"; G.manual = true;
    const ph = DF.devMotherStage(2), e = DF.motherOf(); DF.sim(1 / 60);
    const c = { ph: ph === 2, grove: G.gid === "grove", e: !!e && e.phase === 2, inBoss: G.inBoss === true, nosave: DF.DEV.noSave() === true };
    DF.runsDrop(); DF.resetCleared();
    return { pass: Object.values(c).every(Boolean), c };`),
  { ...step("the hall with D open", `
    DF.setClass("fighter"); DF.resetCleared(); DF.runsDrop(); DF.clearGate("cave", "fighter"); DF.enterHub(); DF.show("play"); G.manual = true;
    const p = G.player; p.x = 0; p.z = 6; p.yaw = 0; cam.yaw = 0; cam.pitch = 0.12; cam.px = p.x; cam.pz = p.z; cam.cd = 5.6;
    return { pass: G.zone === "hub" && G.world.mouths[1].rank === "D" && G.world.mouths[1].open === true && G.world.portals.filter((q) => q.open).map((q) => q.gate).join() === "cave,sewer,grove" };`),
    wait: 700, shot: "t43-hall-d-open" },
  step("cleaned up", `DF.resetCleared(); DF.runsDrop(); DF.enterHub(); return { pass: DF.rankOpen("D") === false };`),
];
