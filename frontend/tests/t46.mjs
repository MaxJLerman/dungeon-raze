// The figures setting (docs/notes/characters.md): figsDefault, figsOn and figsFromUrl, and the page
// opened over http, as frontend/test.mjs does it, with nothing asked of frontend/assets/ under blocks.
// Run with: node frontend/build.mjs && SCRIPT=$PWD/frontend/tests/t46.mjs node frontend/test.mjs hub
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(async () => { const { G, OPT } = DF; G.manual = true; ${body} })()` });

export default [
  step("figsDefault is rigged for a dev menu and blocks for none", `
    const a = DF.figsDefault(null), b = DF.figsDefault({});
    return { pass: a === "blocks" && b === "rigged", a, b };`),
  step("under the harness's default the figures are blocks and assets/ is not asked for", `
    DF.sim(1);
    const hits = await window.__assetHits();
    return { pass: OPT.figs === "blocks" && DF.figsOn() === false && hits === 0, figs: OPT.figs, hits };`),
  step("an address with no or another value leaves the setting alone", `
    DF.figsFromUrl("?figs=xyz");
    const a = OPT.figs;
    DF.figsFromUrl("");
    const b = OPT.figs;
    DF.figsFromUrl("?figs=");
    DF.figsFromUrl("?figs=Rigged");
    return { pass: a === "blocks" && b === "blocks" && OPT.figs === "blocks", a, b, now: OPT.figs };`),
  step("figs=rigged in an address sets the setting and saves it", `
    DF.figsFromUrl("?a=1&figs=rigged");
    const saved = JSON.parse(localStorage.getItem("dungeon-raze.v2")).o.figs;
    const on = DF.figsOn();
    DF.figsFromUrl("?figs=blocks");
    const back = OPT.figs, off = DF.figsOn(), saved2 = JSON.parse(localStorage.getItem("dungeon-raze.v2")).o.figs;
    return { pass: saved === "rigged" && on === true && back === "blocks" && off === false && saved2 === "blocks",
      saved, on, back, off, saved2 };`),
  step("a saved choice is restored by loadOpt, a bad one is not", `
    DF.figsFromUrl("?figs=rigged");
    OPT.figs = null;
    DF.loadOpt();
    const a = OPT.figs;
    const d = JSON.parse(localStorage.getItem("dungeon-raze.v2"));
    d.o.figs = "xyz";
    localStorage.setItem("dungeon-raze.v2", JSON.stringify(d));
    OPT.figs = null;
    DF.loadOpt();
    const b = OPT.figs;
    OPT.figs = "blocks";
    DF.loadOpt();
    const c = OPT.figs;
    OPT.figs = "blocks";
    DF.saveOpt();
    const saved = JSON.parse(localStorage.getItem("dungeon-raze.v2")).o.figs;
    return { pass: a === "rigged" && b === null && c === "blocks" && saved === "blocks", a, b, c, saved };`),
    step("figsOn follows the default when nothing is chosen", `
    const was = OPT.figs;
    OPT.figs = null;
    const a = DF.figsOn();
    OPT.figs = was;
    // a dev build has DEV set, so rigged there; a release build has not
    return { pass: a === !!DF.DEV, a, dev: !!DF.DEV };`),
  step("the page is served over http", `
    return { pass: location.protocol === "http:", p: location.protocol };`),
];
