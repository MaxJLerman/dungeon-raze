// The Pale Mother's fight (docs/notes/grove.md, enemies.md "The boss", player.md holds).
// Task 1: the shared boss pieces (a boss's own roar line, stage timing and light) and a hold's
// press and limit. Run with: SCRIPT=$PWD/tests/t41.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
// cave 99, the Fighter, one boss-type enemy of the given kind 3 m from the player
const boss = (name, body) => step(name, `DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
  const p = G.player; for (const k in DF.keys) DF.keys[k] = false;
  const mk = (extra) => { const e = DF.makeEnemy({ type: "warden", x: p.x + 3, z: p.z, yaw: Math.PI / 2, node: -1 }); G.enemies = [e]; e.aware = true;
    if (extra) e.def = Object.assign(Object.create(DF.EDEF.warden), extra); return e; };
  ${body}`);
// a husk standing in for a holder (it has no hook for "hold", so only the player's side runs)
const held = (name, body) => step(name, `DF.setClass("fighter"); DF.newRun(99); DF.show("play"); G.state = "play";
  const p = G.player; for (const k in DF.keys) DF.keys[k] = false; G.enemies = [];
  const e = DF.makeEnemy({ type: "husk", x: p.x + 3, z: p.z, yaw: 0, node: -1 }); G.enemies = [e];
  // takes the hold with these options, runs until it ends (a press of dodge every \`every\` s if given);
  // the time it lasted in steps, or -1 if it never began
  const run = (o, every = 0, cap = 8) => { p.state = "free"; p.hold = null; p.iframe = 0; G.grabGrace = 0; e.state = "hold"; e.t = 0;
    if (!DF.grabPlayer(e, { dps: 0, tx: p.x, tz: p.z, speed: 0, ...o })) return -1;
    let n = 0; DF.sim(cap, () => { p.hp = p.maxHp; e.state = "hold"; n++; if (every && n % Math.round(every * 60) === 0) DF.taps[DF.BIND.dodge] = true; if (p.state !== "held") return false; });
    DF.taps[DF.BIND.dodge] = false; return n / 60; };
  ${body}`);

export default [
  boss("a boss's own roar line", `
    const roar = (e) => { G.msgs.length = 0; e.hp = e.def.hp * 0.52; DF.hitEnemy(e, e.def.hp * 0.07, 0, { src: "melee" });
      return { phase: e.phase, state: e.state, said: G.msgs.map((m) => m.text) }; };
    const own = roar(mk({ lines: { 2: "Test stirs" } }));
    const plain = roar(mk());
    const noLine = roar(mk({ lines: { 3: "Only the third" } }));
    return { pass: own.phase === 2 && own.state === "roar" && own.said.at(-1) === "Test stirs"
      && plain.said.at(-1) === "The Warden burns hotter" && noLine.said.at(-1) === "The Warden burns hotter", own, plain, noLine };`),
  boss("per-stage timing", `
    // the steps a wind-up of the boss's first attack lasts, in a given phase
    const wind = (e, ph) => { e.phase = ph; e.hp = e.def.hp * 0.2; e.atk = Object.values(e.def.atks)[0]; e.state = "wind"; e.t = 0; e.cd = 99;
      let n = 0; DF.sim(4, () => { p.hp = p.maxHp; n++; if (e.state !== "wind") return false; }); return { n: n / 60, w: e.atk.wind }; };
    const a = wind(mk({ stageTm: [1, 0.85, 0.72, 0.61] }), 3);
    const b = wind(mk({ stageTm: [1, 0.85, 0.72, 0.61] }), 4);
    const c = wind(mk(), 2);
    const d = wind(mk(), 1);
    const ok = (r, k) => Math.abs(r.n - r.w * k) <= 2 / 60;
    return { pass: ok(a, 0.72) && ok(b, 0.61) && ok(c, 0.85) && ok(d, 1), a, b, c, d };`),
  held("a hold's press and limit", `
    const none = run({ press: 0.175, limit: 5 });
    const some = run({ press: 0.175, limit: 5 }, 0.25);
    const plain = run({});
    const ok = (v, x) => Math.abs(v - x) <= 2 / 60;
    return { pass: ok(none, 5) && some >= 2.2 && some <= 3.2 && ok(plain, 2), none, some, plain };`),
  held("the Warden's co-op seize keeps its meaning", `
    const c = run({ max: 3, mash: () => false }, 0.25);
    const m = run({ max: 3, mash: () => false, press: 0.175, limit: 5 }, 0.25);
    const ok = (v, x) => Math.abs(v - x) <= 2 / 60;
    return { pass: ok(c, 3) && ok(m, 3), c, m };`),
];
