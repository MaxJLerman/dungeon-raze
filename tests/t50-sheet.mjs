// The Tanker's contact sheet (docs/notes/characters.md, "Clips and moves"): the rigged Tanker in
// cave 99's light, at the game's distance, in every pose its clips give it. Each step asserts only that
// the pose was drawn rigged with finite joint matrices; the judgement is by eye, on the screenshots.
// Every pose is taken three quarters from the mace side (the tower shield hides the body from the
// front), and each move's hit frame again from the game's own camera, behind the player.
// Run with: node build.mjs && FIGS=rigged SCRIPT=$PWD/tests/t50-sheet.mjs node test.mjs smoke
const step = (name, body, extra = {}) => ({
  name,
  eval: `(async () => { const { G, R, ASSETS, cam } = DF; G.manual = true;
    const p = G.player, f = p.fig, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    ${body} })()`,
  ...extra,
});
// Poses the player (state, time, move, and any other fields as code), turned `turn` from facing the
// camera (0.3 pi: the right, mace side toward it; "cam": facing away, as the game's camera sees a swing),
// and draws it.
const pose = (state, t, more = "", turn = "Math.PI * 1.3") => `
    Object.assign(p, { state: ${JSON.stringify(state)}, t: ${t}, speed: 0, vx: 0, vz: 0, lock: null, flash: 0, guardT: 1 });
    ${more}
    p.yaw = ${turn === "cam" ? "cam.yaw" : `cam.yaw + ${turn}`};
    DF.render();
    const rig = f.rig, n = ASSETS.body("tanker").lods.main.length;
    return { pass: !!rig && R.stats.skinDraws === n && rig.skin.every(Number.isFinite), state: p.state, move: p.move, t: +p.t.toFixed(3) };`;
const shot = (name, body) => step(name, body, { wait: 700, shot: "sheet-tanker-" + name });

const MOVES = ["t1", "t2", "t3", "tbash", "trush"];
const moveShots = MOVES.flatMap((id) => {
  const m = `DF.MOVES.${id}`,
    mv = `p.move = "${id}";`;
  return [
    shot(`${id}-wind`, pose("attack", `${m}.wind * 0.6`, mv)),
    shot(`${id}-hit`, pose("attack", `${m}.wind`, mv)),
    shot(`${id}-rec`, pose("attack", `${m}.wind + ${m}.act + ${m}.rec * 0.5`, mv)),
    shot(`${id}-hit-cam`, pose("attack", `${m}.wind`, mv, "cam")),
  ];
});

export default [
  step("the Tanker in cave 99, alone, its files in", `
    DF.setClass("tanker"); DF.newRun(99); G.state = "play"; DF.show("play");
    G.enemies = []; G.projs = [];
    const ready = () => ASSETS.want("body", "tanker") === "ready" && ["core", "tankerclips"].every((s) => ASSETS.want("clips", s) === "ready");
    for (let i = 0; i < 300 && !ready(); i++) await sleep(50);
    DF.render();
    return { pass: ready() && !!G.player.fig.rig, rig: !!G.player.fig.rig };`),
  shot("idle", pose("free", 0)),
  shot("run", pose("free", 0, `p.speed = p.cls.run; p.walk = 1.2; p.vx = Math.sin(cam.yaw + Math.PI * 1.3) * p.speed;
    p.vz = Math.cos(cam.yaw + Math.PI * 1.3) * p.speed;`)),
  ...moveShots,
  shot("guard", pose("guard", 0, "p.guardT = 0.6;")),
  shot("dodge", pose("dodge", "p.cls.dodge.dur * 0.4")),
  shot("hit", pose("hit", 0.12)),
  shot("gbreak", pose("gbreak", 0.3)),
  shot("flask", pose("heal", 0.5)),
  shot("death", pose("dead", 30)),
  step("put back", `Object.assign(p, { state: "free", t: 0, speed: 0 }); DF.render(); return { pass: true };`),
];
