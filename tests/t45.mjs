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
];
