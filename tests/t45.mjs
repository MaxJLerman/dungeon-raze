// Figures as the simulation sees them (docs/notes/characters.md): the enemy table holds each
// type's scale and eye colour, equal to its figure's, in the plain table and in both derived
// ones. Run with: node build.mjs && SCRIPT=$PWD/tests/t45.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });

export default [
  step("the enemy table holds each type's scale and eye colour", `
    const bad = [];
    const same = (a, b) => Array.isArray(a) && a.length === 3 && a.every((v, i) => v === b[i]);
    const tables = [DF.EDEF, DF.rankDefs("D"), DF.coopTwoDefs()];
    for (const t of Object.keys(DF.EDEF)) {
      const f = DF.makeEnemyFig(t);
      for (const d of tables) if (!d[t] || d[t].sc !== f.o.sc || !same(d[t].eye, f.eye)) bad.push(t);
    }
    return { pass: Object.keys(DF.EDEF).length === 21 && bad.length === 0, bad };`),
  step("an enemy is made with its figure, built once", `
    const made = [], f0 = DF.FIGS.enemy;
    DF.FIGS.enemy = (t) => (made.push(t), f0(t));
    const e = DF.makeEnemy({ type: "husk", node: 0, x: 0, z: 0, yaw: 0 });
    const a = e.fig, b = e.fig, copy = { ...e };
    DF.FIGS.enemy = f0;
    const d = Object.getOwnPropertyDescriptor(e, "fig");
    return { pass: made.length === 1 && made[0] === "husk" && a === b && !!a.root && copy.fig === a &&
      "value" in d && d.writable && d.enumerable, made };`),
  step("a changed class gets a new figure of that class", `
    const p = G.player, was = p.clsId, f1 = p.fig;
    const other = was === "mage" ? "fighter" : "mage";
    DF.setClass(other);
    const f2 = p.fig, again = p.fig;
    DF.setClass(was);
    const f3 = p.fig;
    return { pass: f2 !== f1 && f2 === again && f3 !== f2 && !!f2.root && !!f3.root };`),
  step("with no builders a figure reads null", `
    const keep = DF.FIGS.enemy; DF.FIGS.enemy = () => null;
    const e = DF.makeEnemy({ type: "husk", node: 0, x: 0, z: 0, yaw: 0 });
    const none = e.fig; DF.FIGS.enemy = keep;
    return { pass: none === null };`),
];
