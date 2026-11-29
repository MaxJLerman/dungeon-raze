// Touch layout: honeycomb geometry, sizes, hit shapes, problem checks and the size sweep.
// Run with: SCRIPT=$PWD/tests/t13.mjs node test.mjs title
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({
  name,
  eval: `(() => { const { touchLayout, layoutProblems, hexContains } = DF;
  const Z = { l: 0, r: 0, t: 0, b: 0 };
  const near = (a, b, e = 0.5) => Math.abs(a - b) <= e;
  const by = (L, act) => L.btns.find((b) => b.act === act);
  const all = (c) => Object.values(c).every((v) => v === true);
  ${body} })()`,
});

export default [
  step("the owner's layout", `
    // drawn by the owner on a OnePlus 13; every button within 3 px of it
    const want = { light: [839.2, 351.1, 100], dodge: [756.9, 373.3, 68.3], guard: [838.5, 269.1, 68.3],
      heavy: [770, 302.5, 68.3], special: [702.3, 325, 68.3], lock: [709.9, 250.3, 56], heal: [837.8, 206.7, 54], tool: [778.5, 232.7, 54] };
    const L = touchLayout(905, 412, Z, { size: 1, notch: true });
    const at = {};
    for (const [act, [x, y, d]] of Object.entries(want)) { const b = by(L, act); at[act] = near(b.x, x, 3) && near(b.y, y, 3) && near(b.d, d, 0.5); }
    // the chain each button hangs off, g clear
    const gap = (a, b) => DF.hexGap(by(L, a), by(L, b));
    const chain = { guard: near(gap("light", "guard"), L.g, 0.01), heal: near(gap("guard", "heal"), L.g, 0.01),
      heavy: near(gap("light", "heavy"), L.g, 0.01), dodge: near(gap("light", "dodge"), L.g, 0.01),
      special: near(gap("heavy", "special"), L.g, 0.01), lock: near(gap("special", "lock"), L.g * 2.3, 0.01),
      tool: near(gap("heavy", "tool"), L.g * 1.85, 0.01) };
    const column = near(by(L, "guard").x, by(L, "light").x, 0.01) && near(by(L, "heal").x, by(L, "light").x, 0.01);
    const A = by(L, "light");
    const c = { ...at, ...Object.fromEntries(Object.entries(chain).map(([k, v]) => ["g_" + k, v])), column,
      corner: near(A.x + A.d / 2, 905 - L.m) && near(A.y + A.d * 0.433, 412 - L.m), scale: L.scale === 1, count: L.btns.length === 8 };
    return { pass: all(c), ...c };`),
  step("small screens keep the shape", `
    // there, tool and lock slide round to stay clear, and the rest keep
    // their places in the chain
    const L = touchLayout(448, 280, Z, { size: 1, notch: true });
    const gap = (a, b) => DF.hexGap(by(L, a), by(L, b));
    const above = (a, b) => by(L, a).y < by(L, b).y, left = (a, b) => by(L, a).x < by(L, b).x;
    const c = { scale: L.scale === 1, clean: layoutProblems(L).length === 0,
      guard: near(gap("light", "guard"), L.g, 0.01) && above("guard", "light"),
      heal: above("heal", "guard"), heavy: left("heavy", "light") && above("heavy", "light"),
      dodge: left("dodge", "light"), special: left("special", "heavy"), lock: above("lock", "special"),
      tool: above("tool", "heavy") && left("tool", "heal") };
    return { pass: all(c), ...c };`),
  step("sizes from the short side", `
    const a = touchLayout(1376, 1032, Z, { size: 1, notch: true });
    const b = touchLayout(568, 320, Z, { size: 1, notch: true });
    const p = touchLayout(905, 412, Z, { size: 1, notch: true });
    const flat = (L) => L.btns.every((x) => x.d * 0.866 >= 46);
    const d = (L, act) => by(L, act).d;
    const c = { bigP: near(a.P, 74 * 1.22 * 1.4, 0.01), bigU: near(a.u, 74 * 1.22, 0.01), bigK: a.k === 74, bigS: a.S === 56,
      smallU: near(b.u, 320 * 0.18, 0.01), smallK: b.k === 56, smallS: b.S === 54,
      ratio: [a, b, p].every((L) => L.P >= L.u * 1.4 - 1e-9),
      flatBig: flat(a), flatSmall: flat(b),
      order: [a, b, p].every((L) => d(L, "light") > d(L, "dodge") && d(L, "dodge") >= d(L, "lock") && d(L, "lock") >= d(L, "heal")),
      midSame: [a, b, p].every((L) => ["guard", "heavy", "special"].every((x) => d(L, x) === d(L, "dodge"))) };
    return { pass: all(c), ...c, got: [a.P, a.u, a.k, a.S, b.P, b.u, b.k, b.S, p.P, p.u, p.k] };`),
  step("hexContains", `
    const h = { x: 100, y: 200, d: 80 }, r = 40, ap = r * 0.866, rad = (d) => d * Math.PI / 180;
    const c = {
      centre: hexContains(h, 100, 200),
      flatIn: hexContains(h, 100, 200 - 0.95 * ap),
      flatOut: !hexContains(h, 100, 200 - 1.05 * ap),
      cornerIn: hexContains(h, 100 + 0.95 * r, 200),
      thirtyOut: !hexContains(h, 100 + 0.95 * r * Math.cos(rad(30)), 200 + 0.95 * r * Math.sin(rad(30))),
    };
    return { pass: all(c), ...c };`),
  step("problems catches overlap, bounds, hud, move area and size", `
    const base = touchLayout(852, 393, Z, { size: 1, notch: true });
    const copy = () => JSON.parse(JSON.stringify(base));
    const o = layoutProblems(base);
    const a = copy(); { const d = by(a, "dodge"), g = by(a, "guard"); d.x = g.x; d.y = g.y; }
    const b = copy(); { const k = by(b, "light"); k.x += b.W - b.ins.r - (k.x + k.d / 2) + 10; }
    const c = copy(); { const k = by(c, "lock"); c.map = { x: k.x - 20, y: k.y - 20, w: 80, h: 80 }; }
    const d = copy(); by(d, "tool").d = 45 / 0.866;
    const e = copy(); { const k = by(e, "light"); k.x = 50; k.y = 200; }
    const r = { base: o.length === 0, overlap: layoutProblems(a).length > 0, bounds: layoutProblems(b).length > 0,
      hud: layoutProblems(c).length > 0, size: layoutProblems(d).length > 0,
      move: layoutProblems(e).some((x) => /over move/.test(x)) };
    return { pass: all(r), ...r, baseProblems: o };`),
  step("notch off ignores insets", `
    const ins = { l: 47, r: 47, t: 0, b: 21 };
    const on = touchLayout(852, 393, ins, { size: 1, notch: true });
    const off = touchLayout(852, 393, ins, { size: 1, notch: false });
    const a = by(on, "light"), b = by(off, "light");
    const c = { x: near(b.x - a.x, ins.r, 0.001), y: near(b.y - a.y, ins.b, 0.001), same: on.scale === 1 && off.scale === 1 };
    return { pass: all(c), ...c, dx: b.x - a.x, dy: b.y - a.y, scales: [on.scale, off.scale] };`),
  step("plaque controls", `
    // the Inspect prompt, the plaque's close area and the D-pad come from the
    // layout: the prompt clear of the buttons and HUD, the D-pad inside the
    // stick area, the close area clear of the D-pad
    const out = {};
    const over = (a, b) => a.x < b.x + b.d / 2 && b.x - b.d / 2 < a.x + a.w && a.y < b.y + b.d * 0.433 && b.y - b.d * 0.433 < a.y + a.h;
    for (const [W, H, ins] of [[905, 412, Z], [448, 280, Z], [667, 375, Z], [640, 360, Z], [667, 375, { l: 47, r: 47, t: 0, b: 21 }], [1180, 820, Z]]) {
      const L = touchLayout(W, H, ins, { size: 1, notch: true });
      const has = !!(L.prompt && L.close && L.dpad), m = L.move, d = L.dpad || {};
      // the card never covers a code button, and on the real devices (640
      // wide and up) it covers none at all, so a tap on it always closes it
      const under = has ? L.btns.filter((b) => over(L.close, b)).map((b) => b.act) : [];
      if (under.some((a) => ["dodge", "heal", "tool"].includes(a)) || (W >= 640 && under.length)) { out[W + "x" + H] = "card over " + under; continue; }
      const inside = has && d.x - d.d / 2 >= m.x0 && d.x + d.d / 2 <= m.x1 && d.y - d.d / 2 >= m.y0 && d.y + d.d / 2 <= m.y1;
      const arm = has && d.d / 3 >= 40;
      out[W + "x" + H + (ins.l ? "n" : "")] = has && inside && arm && layoutProblems(L).length === 0;
    }
    return { pass: all(out), ...out };`),
  step("the score box", `
    // a row 22 px high under the vitals, the stick area starting below it;
    // where the boss box is under the vitals, the row beside them instead
    const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const mv = (L) => ({ x: L.move.x0, y: L.move.y0, w: L.move.x1 - L.move.x0, h: L.move.y1 - L.move.y0 });
    const clearOf = (L) => ["vitals", "map", "pause", "boss", "prompt"].every((k) => !over(L.score, L[k])) && !over(L.score, mv(L));
    const L = touchLayout(905, 412, Z, { size: 1, notch: true }), s = L.score || {}, v = L.vitals;
    const under = { has: !!L.score, x: near(s.x, v.x, 0.01), y: near(s.y, v.y + v.h + L.g, 0.01), w: near(s.w, v.w, 0.01), h: s.h === 22,
      moveBelow: near(L.move.y0, s.y + s.h + L.g, 0.01), clear: !!L.score && clearOf(L), boss: L.boss.y === v.y };
    const S = touchLayout(498, 280, { l: 24, r: 24, t: 0, b: 0 }, { size: 1, notch: true }), t = S.score || {}, u = S.vitals;
    const side = { has: !!S.score, bossUnder: S.boss.y > u.y, x: near(t.x, u.x + u.w + S.g, 0.01), y: near(t.y, u.y, 0.01),
      w: near(t.w, S.pause.x - S.g - t.x, 0.01), h: t.h === 22, move: near(S.move.y0, S.boss.y + S.boss.h + S.g, 0.01),
      clear: !!S.score && clearOf(S), clean: layoutProblems(S).length === 0 && S.scale === 1 };
    const c = { ...Object.fromEntries(Object.entries(under).map(([k, x]) => ["u_" + k, x])), ...Object.fromEntries(Object.entries(side).map(([k, x]) => ["s_" + k, x])) };
    return { pass: all(c), ...c, score: L.score, side: S.score };`),
  step("problems catches the score box", `
    const base = touchLayout(852, 393, Z, { size: 1, notch: true });
    const copy = () => JSON.parse(JSON.stringify(base));
    const a = copy(); a.score.y = a.move.y0 + 10;
    const b = copy(); { const k = by(b, "light"); b.score = { x: k.x - 20, y: k.y - 20, w: 80, h: 22 }; }
    const c = copy(); c.score = { ...c.pause };
    const r = { move: layoutProblems(a).some((x) => /score over move/.test(x)), btn: layoutProblems(b).some((x) => /over score/.test(x)),
      pause: layoutProblems(c).some((x) => /score/.test(x)) };
    return { pass: all(r), ...r };`),
  step("sweep", `
    const cases = [];
    const phoneIns = (s) => [Z, { l: 24, r: 24, t: 0, b: 0 }, ...(s >= 320 ? [{ l: 47, r: 47, t: 0, b: 21 }] : [])];
    for (let s = 280; s <= 499; s += 10)
      for (const q of [16 / 9, 2, 19.5 / 9, 20 / 9, 22 / 9, 2.65])
        for (const ins of phoneIns(s)) cases.push([Math.round(s * q), s, ins]);
    for (let s = 500; s <= 1100; s += 10)
      for (const q of [1.2, 4 / 3, 1.43, 1.5, 1.6])
        for (const ins of [Z, { l: 0, r: 0, t: 0, b: 20 }]) cases.push([Math.round(s * q), s, ins]);
    let n = 0, fails = [], minFlat = 1e9, minGap = 1e9, minMap = 1e9, minScale12 = 9, side = 0, minSide = 1e9;
    // the score box under the vitals, or beside them where the boss box is under them
    const scoreAt = (L) => { const s = L.score, v = L.vitals;
      if (!s || s.h !== 22) return false;
      if (L.boss.y > v.y) { side++; minSide = Math.min(minSide, s.w); return near(s.x, v.x + v.w + L.g, 0.01) && near(s.y, v.y, 0.01); }
      return near(s.x, v.x, 0.01) && near(s.y, v.y + v.h + L.g, 0.01) && near(s.w, v.w, 0.01) && L.move.y0 >= s.y + s.h + L.g - 0.01; };
    const reach = (b, th) => { let m = 0; for (let k = 0; k < 6; k++) m = Math.max(m, Math.cos(th - k * Math.PI / 3)); return b.d / 2 * m; };
    for (const [W, H, ins] of cases) for (const size of [0.8, 1, 1.2]) for (const notch of [true, false]) {
      n++;
      const L = touchLayout(W, H, ins, { size, notch });
      const p = layoutProblems(L);
      const placed = scoreAt(L);
      const bad = p.length > 0 || (size === 1 && L.scale !== 1) || !placed;
      if (bad && fails.length < 10) fails.push({ W, H, ins, size, notch, scale: L.scale, placed, p: p.slice(0, 3) });
      for (const b of L.btns) minFlat = Math.min(minFlat, b.d * 0.866);
      for (let i = 0; i < L.btns.length; i++) for (let j = i + 1; j < L.btns.length; j++) {
        const a = L.btns[i], b = L.btns[j], th = Math.atan2(b.y - a.y, b.x - a.x);
        minGap = Math.min(minGap, Math.hypot(b.x - a.x, b.y - a.y) - reach(a, th) - reach(b, th + Math.PI));
      }
      minMap = Math.min(minMap, L.map.w);
      if (size === 1.2) minScale12 = Math.min(minScale12, L.scale);
    }
    return { pass: fails.length === 0, cases: n, fails, minFlat, minGap, minMap, minScale12, side, minSide };`),
];
