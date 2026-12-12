// The Tanker's contact sheet (docs/notes/characters.md, "Clips and moves"): the rigged Tanker in
// cave 99's light, at the game's distance, in every pose its clips give it. Each step asserts only that
// the pose was drawn rigged with finite joint matrices; the judgement is by eye, on the screenshots.
// Every pose is taken three quarters from the mace side (the tower shield hides the body from the
// front), and each move's hit frame again from the game's own camera, behind the player.
// Run with: node frontend/build.mjs && FIGS=rigged JUMP=1 SCRIPT=$PWD/frontend/tests/t50-sheet.mjs node frontend/test.mjs smoke
// (without JUMP=1 the real hang and climb pass as skipped; the flight and landing shots are set by hand)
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
  // the jump (JUMP=1): the flight 1 m up, told by the speed left (tau seconds after the take-off),
  // then a walk-off's loop
  ...[0.03, 0.15, 0.35, 0.6].map((tau) => shot(`jump-${tau}`, pose("air", 0.1, `Object.assign(p, { air: true, leapt: true, y: 1,
    vy: (4 * DF.JUMP.h) / DF.JUMP.air - ((8 * DF.JUMP.h) / DF.JUMP.air ** 2) * ${tau} });`))),
  shot("fall", pose("air", 0.7, "Object.assign(p, { air: true, leapt: false, y: 1, vy: -5 });")),
  // the landing, lam seconds in: a landing begun (landT rising to LAND.t, 0.12 s) and drawn, then the
  // clock moved on, so the pose is the clip's with no blend
  ...[0.02, 0.06, 0.12, 0.18].map((lam) => shot(`land-${lam}`, pose("free", 0, `Object.assign(p, { air: false, leapt: false, y: 0, vy: 0, landT: 0 });
    DF.render(); p.landT = 0.12; DF.render(); G.t += ${lam}; p.landT = 0.12 - ${lam};`))),
  // on a ledge, on the fallback: a real catch of a 2.8 m wall, hanging, then halfway up the climb,
  // from the side and from the game's camera behind
  step("a wall caught", `
    if (!DF.jumpOn()) return { pass: true, skipped: "jump off: run with JUMP=1" };
    DF.enterBlocks(DF.blockWorld({ half: 40, floor: 0, ceil: 30, list: [[0, 2.8, 11, 8, 2.8, 20]] })); DF.show("play");
    DF.setClass("tanker"); const q = G.player; q.x = 0; q.z = 0.4; DF.heightClear(q, 0); q.yaw = cam.yaw = 0;
    const run = (s, until) => { for (let i = 0; i < Math.round(s * 60); i++) { if (until && until()) return; DF.update(1 / 60); DF.camUpdate(1 / 60);
      for (const k in DF.taps) DF.taps[k] = false; } };
    run(0.5); DF.keys[DF.BIND.fwd] = true; run(1 / 60); DF.taps[DF.BIND.jump] = true;
    run(1, () => q.state === "hang"); DF.keys[DF.BIND.fwd] = false; run(0.5); DF.render();
    return { pass: q.state === "hang" && !!q.fig.rig && q.fig.rig.onClip === false, state: q.state };`),
  ...[["hang", 0], ["climb", 0.22]].flatMap(([name, s]) => [
    step(`sheet ${name}`, `const q = G.player; if (!DF.jumpOn()) return { pass: true, skipped: "jump off: run with JUMP=1" };
      if (${s}) { cam.yaw = q.yaw; DF.keys[DF.BIND.fwd] = true; for (let i = 0; i < Math.round(${s} * 60); i++) DF.update(1 / 60); DF.keys[DF.BIND.fwd] = false; }
      cam.yaw = q.yaw + Math.PI * 0.55; for (let i = 0; i < 60; i++) DF.camUpdate(1 / 60); DF.render();
      return { pass: q.state === ${JSON.stringify(name)} && q.fig.rig.onClip === false, state: q.state };`, { wait: 700, shot: `sheet-tanker-${name}` }),
    step(`sheet ${name} from behind`, `const q = G.player; if (!DF.jumpOn()) return { pass: true, skipped: "jump off: run with JUMP=1" }; cam.yaw = q.yaw; for (let i = 0; i < 60; i++) DF.camUpdate(1 / 60); DF.render();
      return { pass: q.state === ${JSON.stringify(name)}, state: q.state };`, { wait: 700, shot: `sheet-tanker-${name}-cam` }),
  ]),
];
