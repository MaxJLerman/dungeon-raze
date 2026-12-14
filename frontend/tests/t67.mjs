// The jump pad: the height it gives, the speed it keeps, a dodge's cap, the
// states it leaves alone, a pad that moves, a low ceiling, the jump off, and its
// look (docs/notes/height.md, "The jump pad").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t67.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep: one step, the keys let go, a pad (0.5 m high, 4 m square) with
// a lower step to walk up from (a 0.5 m lip is a wall to a walker), and a watch of
// a flight from the step it was launched in
const K = `
  const J = DF.JUMP, PH = DF.JUMPPAD.h, HZ = [30, 60, 120], GRAV = (8 * J.h) / J.air ** 2, V0 = Math.sqrt(2 * GRAV * PH);
  const step = (hz = 60) => run(1 / hz, null, hz), still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump", "dodge"]) up(a); };
  const PAD = [0, 0.5, 0, 4, 0.5, 4, null, { pad: true }], STEP = [0, 0.3, -3.5, 4, 0.3, 3];
  const flat = () => Math.hypot(p.vx, p.vz);
  // one flight from its launch, which the pad's sound marks: where, how fast up
  // and along, when (the world's clock) and the speed the step before had. Each
  // step after is seen to o.top, the highest, until the feet are 0.2 m under the
  // launch with the fall begun, or it is thrown up again; n steps at most
  const watch = (hz, each, n = 4 * hz) => { const pad = DF.SFX.pad; let o = null, was = flat(), last = 0;
    DF.SFX.pad = () => { if (!o) o = { y: p.y, vy: p.vy, v: flat(), was, top: p.y, t: w.blockT }; };
    try { for (let i = 0; i < n; i++) { step(hz);
      if (o && !o.seen) { o.seen = true; last = p.vy; } else if (o) { if (p.vy > last + 1) break; last = p.vy; }
      if (o) { o.top = Math.max(o.top, p.y); if (each) each(o); if (p.vy < 0 && p.y < o.y - 0.2) break; }
      was = flat(); } } finally { DF.SFX.pad = pad; }
    return o; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("height", `
    const c = {}, out = {};
    for (const hz of HZ) { still(); world([PAD, STEP]); DF.setClass("tanker"); p = G.player; at(0, 0.3, -4.7); p.state = "free"; down("fwd");
      const o = watch(hz); still(); out[hz] = o && o.top; c["rise at " + hz] = !!o && near(o.top, 0.5 + PH, 0.02) && near(o.y, 0.5, 0.05); }
    // the same from the ground of a ranger, the fastest, and a healer, who walks
    for (const id of ["ranger", "healer"]) { still(); world([PAD, STEP]); DF.setClass(id); p = G.player; at(0, 0.3, -4.7); p.state = "free"; down("fwd"); const o = watch(60); still(); c[id] = !!o && near(o.top, 0.5 + PH, 0.02); }
    return all(c, { out });`),
  step("momentum", `
    const c = {}, out = {};
    // a sprint jump from a block onto the pad leaves as fast as it arrived
    for (const hz of HZ) { still(); world([PAD, [0, 1.2, -6, 4, 1.2, 4]]); DF.setClass("tanker"); p = G.player; at(0, 1.2, -7.5); p.state = "free"; down("fwd"); down("sprint"); run(0.4, null, hz);
      let land = 0; tap("jump"); const o = watch(hz, null, 3 * hz); still(); out["sprint " + hz] = o && [o.was, o.v];
      c["sprint " + hz] = !!o && o.was > p.cls.run - 0.5 && near(o.v, o.was, 0.05); }
    // arriving faster than any class runs: the launch keeps all of it
    for (const hz of HZ) { still(); world([PAD]); DF.setClass("tanker"); p = G.player; const fast = p.cls.run * 1.5;
      at(0, 1, -1.8); p.air = true; p.state = "air"; p.vz = fast; p.vx = 0; p.topV = fast; const o = watch(hz, null, 3 * hz); out["fast " + hz] = o && [fast, o.v];
      c["fast " + hz] = !!o && near(o.v, fast, 0.05) && fast > p.cls.run + 1; }
    return all(c, { out });`),
  step("dodge", `
    const c = {}, out = {};
    for (const hz of HZ) for (const id of ["tanker", "ranger"]) { still(); world([PAD, STEP]); DF.setClass(id); p = G.player; at(0, 0.3, -2.9); p.state = "free"; down("fwd"); tap("dodge"); step(hz); still();
      let burst = 0, top = 0, on = false, z = p.z;
      // burst is the fastest the dodge goes along the ground before the pad throws the player
      for (let i = 0; i < 2 * hz; i++) { step(hz); if (!on) burst = Math.max(burst, Math.abs(p.z - z) * hz); z = p.z; if (p.vy > 5) { on = true; top = Math.max(top, flat()); } if (on && p.vy < 0) break; }
      out[id + hz] = [burst, top, p.cls.run]; c[id + " " + hz] = on && top <= p.cls.run + 0.01 && top > 0 && burst > p.cls.run + 1; }
    return all(c, { out });`),
  step("not launched", `
    const c = {};
    // dead and held, standing on it and landing on it. A hold is a real one, from a husk that stays where it is
    const put = (st) => { if (st === "held") { const e = { state: "hold", dead: false, x: 0, z: -9, def: { atks: {} } }; p.iframe = 0; G.grabGrace = 0; DF.grabPlayer(e, { dps: 0, tx: p.x, tz: p.z, speed: 0, max: 5, mash: false }); } else p.state = st; };
    for (const st of ["dead", "held"]) for (const hz of HZ) {
      still(); world([PAD]); DF.setClass("tanker"); p = G.player; at(0, 0.5, 0); put(st); let up_ = false; run(0.5, () => { up_ = up_ || p.vy > 1; }, hz);
      c["on it, " + st + " " + hz] = !up_ && p.y === 0.5 && !p.air && p.state === st;
      still(); world([PAD]); DF.setClass("tanker"); p = G.player; at(0, 1.5, 0); p.air = true; p.state = "air"; p.vz = 0; put(st); let ups = false; run(0.6, () => { ups = ups || p.vy > 1; }, hz);
      c["onto it, " + st + " " + hz] = !ups && p.y === 0.5 && !p.air && p.state === st; }
    // the pad itself says no to the close-ups, and then yes for a player who is free
    still(); world([PAD]); DF.setClass("tanker"); p = G.player; at(0, 0.5, 0);
    for (const st of ["dead", "held", "execute", "inspect"]) { p.state = st; c["asked " + st] = DF.padLaunch(p, w.blocks[0]) === false && p.vy === 0 && !p.air && p.state === st && p.padFx === null; }
    p.state = "free"; c.free = DF.padLaunch(p, w.blocks[0]) === true && p.air && p.vy > 5 && p.leapt && p.on === null && p.state === "air" && p.padFx.t === DF.JUMPPAD.fxT && p.padFx.y === 0.5;
    run(0.3); c.fx = p.padFx === null;
    return all(c);`),
  step("moving pad", `
    const c = {}, out = {}, B = (mv) => [0, 0.5, 0, 4, 0.5, 4, mv, { pad: true }];
    const drop = (hz, t0) => { still(); world([B({ ax: "y", amp: 1, per: 4 })]); w.blockT = t0; DF.blocksStep(w, 0); DF.setClass("tanker"); p = G.player; at(0, w.blocks[0].y1 + 0.6, 0); p.air = true; p.state = "air"; p.vz = 0; return watch(hz, null, 4 * hz); };
    for (const hz of HZ) {
      const still_ = (() => { still(); world([PAD]); DF.setClass("tanker"); p = G.player; at(0, 1.1, 0); p.air = true; p.state = "air"; p.vz = 0; return watch(hz, null, 4 * hz); })();
      const rise = drop(hz, 0.05), fall = drop(hz, 1.9);
      const up_ = rise && DF.blockSpeed(w, w.blocks[0], "y", rise.t), dn = fall && DF.blockSpeed(w, w.blocks[0], "y", fall.t);
      out[hz] = [still_ && still_.top - still_.y, rise && rise.top - rise.y, up_, fall && fall.top - fall.y, dn];
      c["still " + hz] = !!still_ && near(still_.top - still_.y, PH, 0.02);
      // up it goes with the pad's own speed, from the place it left
      c["rising " + hz] = !!rise && up_ > 1 && near(rise.vy, V0 + up_, 0.05) && near(rise.top - rise.y, (V0 + up_) ** 2 / (2 * GRAV), 0.05) && rise.top - rise.y > PH + 0.3;
      c["sinking " + hz] = !!fall && dn < -1 && near(fall.vy, V0, 0.05) && near(fall.top - fall.y, PH, 0.03); }
    return all(c, { out });`),
  step("low ceiling", `
    const c = {}, out = {};
    for (const hz of HZ) { still(); world([PAD, [0, 4, 0, 6, 1, 6]]); DF.setClass("tanker"); p = G.player; at(0, 0.5, 0); p.state = "free";
      let launches = 0, top = 0, room = true, was = 0, inside = false;
      run(2, () => { launches += p.vy > 5 && was <= 5 ? 1 : 0; was = p.vy; top = Math.max(top, p.y); room = room && DF.roomAt(w, p.x, p.z, p.y, p.r - 0.002, J.body - 0.002); inside = inside || p.y + J.body > 3.0 + 0.002; }, hz);
      out[hz] = { launches, top };
      c["stops " + hz] = launches >= 3 && room && !inside && top <= 0.5 + 0.7 + 0.002 && top > 0.5 + 0.5; }
    return all(c, { out });`),
  step("off", `
    const c = {};
    DF.setJump(false);
    try { still(); world([PAD]); DF.setClass("tanker"); p = G.player; at(0, 0.5, 0); p.state = "free"; let went = false; run(0.5, () => { went = went || p.vy > 0 || p.y > 0.5; }); c.stays = !went && p.y === 0.5 && !p.air; }
    finally { DF.setJump(true); }
    still(); world([PAD, STEP]); DF.setClass("tanker"); p = G.player; at(0, 0.5, 0); p.state = "free"; let on = false; run(0.3, () => { on = on || p.vy > 5; }); c.back = on;
    return all(c);`),
  // two pads of the same size side by side, one a pad, seen from 4 m or so
  step("look", `
    const c = {}, a = DF.blockWorld({ list: [[0, 0.5, 0, 4, 0.5, 4]] }), b = DF.blockWorld({ list: [[0, 0.5, 0, 4, 0.5, 4, null, { pad: true }]] });
    let diff = 0, glow = 0; for (let i = 0; i < a.col.length; i++) if (a.col[i] !== b.col[i]) { diff++; if (i % 4 === 3 && b.col[i] > a.col[i]) glow++; }
    c.differs = a.col.length === b.col.length && diff > 0 && glow > 0;
    still(); world([[-1.6, 0.5, 0, 3, 0.5, 3, null, { pad: true }], [1.6, 0.5, 0, 3, 0.5, 3]]); DF.setClass("tanker"); p = G.player; at(0, 0, -5.5);
    cam.pitch = 0.5; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); DF.render();
    return all(c, { diff, glow });`, "t67-pad"),
];
