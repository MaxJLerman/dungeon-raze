// A rigged figure on a page opened from a file (docs/notes/characters.md, "A rigged figure"): the
// page cannot fetch assets/, so the Tanker asked for rigged is drawn as its block figure, with no
// rig made, nothing queued and no error logged.
// Run with: node frontend/build.mjs && FILE=1 SCRIPT=$PWD/frontend/tests/t51.mjs node frontend/test.mjs hub
// Every step returns an object with a boolean `pass`.
export default [
  {
    name: "on file: a Tanker asked for rigged is drawn as blocks, with no error",
    eval: `(() => { const { G, R, ASSETS, OPT } = DF; G.manual = true;
      const errs = [], ce = console.error, rej = (ev) => errs.push("unhandled " + ev.reason);
      console.error = (...a) => (errs.push(a.join(" ")), ce(...a));
      window.addEventListener("unhandledrejection", rej);
      const d0 = R.drawNode, roots = [];
      try {
        OPT.figs = "rigged";
        DF.setClass("tanker");
        R.drawNode = (n, ...a) => (roots.push(n), d0(n, ...a));
        DF.render();
        DF.render();
        const f = G.player.fig;
        return { pass: location.protocol === "file:" && DF.figsOn() && ASSETS.want("body", "tanker") === "failed" &&
            !f.rig && R.stats.skinDraws === 0 && R.stats.figTris === 0 && roots.filter((n) => n === f.root).length === 2 &&
            errs.length === 0, protocol: location.protocol, rig: !!f.rig, skin: R.stats.skinDraws, errs };
      } finally {
        R.drawNode = d0;
        console.error = ce;
        window.removeEventListener("unhandledrejection", rej);
      }
    })()`,
    wait: 300,
    shot: "rig-file-blocks",
  },
];
