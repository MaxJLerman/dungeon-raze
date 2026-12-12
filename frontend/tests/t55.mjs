// The Jump bar on a phone (docs/notes/touch.md), with real touches.
// Run on every device: JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t55.mjs
// or on one: DEVICE=pixel-5 JUMP=1 SCRIPT=$PWD/frontend/tests/t55.mjs node frontend/test.mjs smoke
// Look at frontend/shots/<device>-jump-bar.png.
// Every step returns an object with a boolean `pass`.
const step = (name, body, shot) => ({
  name,
  shot,
  eval: `(async () => { const { G, TOUCH, keys, taps } = DF; G.manual = true;
  const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const down = (id, x, y) => __touch("touchStart", [{ id, x, y }]);
  const up = (id, x, y) => __touch("touchEnd", [{ id, x, y }]);
  const L = () => TOUCH.layout, J = () => TOUCH.layout.jump;
  const btn = (act) => L().btns.find((b) => b.act === act);
  const bar = () => document.querySelector('#touch polygon.hex[data-act="jump"]');
  const drawn = () => !!bar() && bar().getClientRects().length > 0;
  const kinds = () => [...TOUCH.owners.values()].map((o) => o.act || o.kind).sort().join();
  const play = () => { DF.newRun(99); DF.show("play"); TOUCH.release(); for (const k in taps) taps[k] = false; };
  // a touch at a point of the bar's box: who has the finger, and what it set
  const at = async (dx, dy) => { const x = J().x + dx, y = J().y + dy; taps["T:jump"] = false;
    await down(1, x, y); await draw(); const r = { who: kinds(), key: keys["T:jump"] === true, tap: taps["T:jump"] === true };
    await up(1, x, y); await draw(); r.lifted = !keys["T:jump"] && TOUCH.owners.size === 0; taps["T:jump"] = false; return r; };
  const took = (r) => r.who === "jump" && r.key && r.tap && r.lifted, left = (r) => r.who !== "jump" && !r.key && !r.tap && r.lifted;
  const all = (c, more) => ({ pass: Object.values(c).every((v) => v === true), ...c, ...more });
  ${body} })()`,
});

export default [
  step("the bar is drawn in its place", `
    play(); await draw();
    const r = bar() ? bar().getBoundingClientRect() : {}, j = J() || {}, lbl = document.querySelector('#touch .btn[data-act="jump"] .lbl');
    const near = (a, b) => Math.abs(a - b) <= 1, op = (a) => getComputedStyle(document.querySelector('#touch .btn[data-act="' + a + '"]')).opacity;
    const c = { drawn: drawn(), box: near(r.x, j.x) && near(r.y, j.y) && near(r.width, j.w) && near(r.height, j.h),
      label: !!lbl && lbl.textContent === "JUMP", clean: DF.layoutProblems(L()).length === 0, opacity: op("jump") === op("guard") };
    const was = DF.OPT.topac; DF.OPT.topac = 0.3; await draw(); c.faint = op("jump") === "0.3"; DF.OPT.topac = was; await draw();
    return all(c, { j, opacity: op("jump") });`),
  step("a touch on the bar is Jump, one off its corner is not", `
    play(); await draw();
    const j = J(), mid = await at(j.w / 2, j.h / 2), tip = await at(3, j.h / 2), far = await at(j.w - 3, j.h / 2);
    const corners = []; for (const [x, y] of [[8, 4], [8, j.h - 4], [j.w - 8, 4], [j.w - 8, j.h - 4]]) corners.push(await at(x, y));
    return all({ mid: took(mid), tip: took(tip), far: took(far), corners: corners.every(left) }, { r: [mid, tip, far, ...corners] });`),
  step("one thumb on the stick, one on the bar", `
    play(); await draw();
    const s = L().rest, j = J(), jx = j.x + j.w / 2, jy = j.y + j.h / 2;
    await down(1, s.x, s.y); await __touch("touchMove", [{ id: 1, x: s.x, y: s.y - L().R * 0.8 }]); await draw();
    const c = { stick: kinds() === "move" && TOUCH.move.mag > 0.5 };
    await __touch("touchStart", [{ id: 1, x: s.x, y: s.y - L().R * 0.8 }, { id: 2, x: jx, y: jy }]); await draw();
    c.both = kinds() === "jump,move" && keys["T:jump"] === true && TOUCH.move.mag > 0.5;
    c.lit = bar().classList.contains("down");
    await up(2, jx, jy); await draw();
    c.jumpUp = !keys["T:jump"] && !bar().classList.contains("down") && kinds() === "move";
    await up(1, s.x, s.y); await draw(); c.none = TOUCH.owners.size === 0;
    return all(c);`),
  step("no bar in co-op, and the buttons stay where they were", `
    play(); await draw();
    const y0 = btn("light").y, before = drawn();
    // a real co-op run on this page, the host and its link faked
    DF.coopSolo({ seed: 99 }); DF.show("play"); TOUCH.release(); await draw();
    const c = { before, net: DF.net() !== null, playing: G.state === "play", gone: !drawn(), still: btn("light").y === y0 };
    const r = await at(J().w / 2, J().h / 2); c.noFinger = left(r);
    const a = btn("light"); await down(1, a.x, a.y); await draw(); c.attack = keys["T:light"] === true; await up(1, a.x, a.y); await draw();
    DF.coopEnd("test"); play(); await draw();
    c.back = DF.net() === null && drawn(); c.again = took(await at(J().w / 2, J().h / 2));
    return all(c, { r });`),
  step("a plaque's card and the bar never lie over each other", `
    DF.UNLOCKED.clear(); DF.enterHub(); DF.show("play"); TOUCH.release(); await draw();
    const c = { before: drawn() }, p = G.player, q = G.world.plaques[0], f = DF.plaqueFront(q, 1.6), j = J(), k = L().close;
    p.x = f.x; p.z = f.z; p.yaw = DF.cam.yaw = q.yaw + Math.PI; p.state = "free"; DF.openPlaque(q); DF.sim(0.6); await draw();
    // where there is no room beside the bar the card covers it, and the bar goes
    const covered = k.x < j.x + j.w && j.x < k.x + k.w && k.y < j.y + j.h && j.y < k.y + k.h;
    c.open = !!G.insp; c.one = drawn() === !covered;
    if (covered) { const x = (Math.max(k.x, j.x) + Math.min(k.x + k.w, j.x + j.w)) / 2, y = (Math.max(k.y, j.y) + Math.min(k.y + k.h, j.y + j.h)) / 2;
      await down(1, x, y); await draw(); c.cardTakes = kinds() === "interact" && !keys["T:jump"]; DF.sim(0.1); await up(1, x, y); await draw(); DF.sim(0.6); c.closed = G.insp === null; }
    DF.closePlaque(true); await draw(); c.back = drawn();
    return all(c, { covered });`),
  step("a finger on the bar is let go when a plaque's card hides it", `
    DF.UNLOCKED.clear(); DF.enterHub(); DF.show("play"); TOUCH.release(); await draw();
    const p = G.player, q = G.world.plaques[0], f = DF.plaqueFront(q, 1.6), j = J(), k = L().close, x = j.x + j.w / 2, y = j.y + j.h / 2;
    const covered = k.x < j.x + j.w && j.x < k.x + k.w && k.y < j.y + j.h && j.y < k.y + k.h;
    p.x = f.x; p.z = f.z; p.yaw = DF.cam.yaw = q.yaw + Math.PI; p.state = "free";
    await down(1, x, y); await draw();
    const c = { held: keys["T:jump"] === true && kinds() === "jump" };
    DF.openPlaque(q); DF.sim(0.6); await draw();
    const lit = bar().classList.contains("down") || bar().parentNode.classList.contains("down");
    // where the card leaves the bar in sight the finger keeps it
    c.open = !!G.insp && drawn() === !covered;
    c.key = !!keys["T:jump"] === !covered; c.unlit = lit === !covered; c.owner = TOUCH.owners.size === (covered ? 0 : 1);
    // the same finger moving and lifting later does nothing
    for (const a in taps) taps[a] = false;
    await __touch("touchMove", [{ id: 1, x: x + 6, y }]); await up(1, x + 6, y); await draw(); DF.sim(0.1); await draw();
    c.after = !!G.insp && TOUCH.owners.size === 0 && !Object.keys(keys).some((a) => a.startsWith("T:") && keys[a]) && !Object.values(taps).some(Boolean);
    DF.closePlaque(true); await draw();
    c.back = drawn() && !keys["T:jump"] && !bar().classList.contains("down") && took(await at(j.w / 2, j.h / 2));
    return all(c, { covered });`),
  step("a finger on the bar is let go by a blur, a pause and a cancel", `
    const c = {}, clear = () => !keys["T:jump"] && TOUCH.owners.size === 0 && !bar().classList.contains("down");
    for (const [name, go] of Object.entries({
      blur: () => window.dispatchEvent(new Event("blur")), pause: () => DF.show("pause"), cancel: () => __touch("touchCancel", []) })) {
      play(); await draw(); const x = J().x + J().w / 2, y = J().y + J().h / 2;
      await down(1, x, y); await draw(); const was = keys["T:jump"] === true && kinds() === "jump";
      await go(); await draw(); c[name] = was && clear() && G.state === (name === "cancel" ? "play" : "pause");
      if (name !== "cancel") await up(1, x, y);
      await draw(); c[name + "After"] = clear();
    }
    play(); await draw();
    return all(c);`),
  step("with the jump off the layout is today's", `
    play(); await draw();
    const j = { ...J() }, up0 = btn("light").y;
    DF.setJump(false); await draw();
    const T = DF.touchLayout(innerWidth, innerHeight, L().ins, { size: 1, notch: true });
    const c = { none: J() === null && !bar(), today: JSON.stringify(L()) === JSON.stringify(T), lower: btn("light").y >= up0 };
    const x = j.x + j.w / 2, y = j.y + j.h / 2; await down(1, x, y); await draw(); c.look = kinds() !== "jump" && !keys["T:jump"]; await up(1, x, y); await draw();
    DF.setJump(true); await draw(); c.back = drawn() && J().x === j.x && J().y === j.y;
    return all(c);`),
  // for the eye, with the finger off it
  step("the picture", `play(); DF.sim(0.2); await draw(); return { pass: drawn() };`, "jump-bar"),
];
