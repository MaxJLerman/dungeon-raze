// The ledge grab: walls and gaps caught by the hands, hanging, climbing and
// letting go, when a ledge is not caught, what ends a hang, ledges that move
// and what moves over them, and dying off the ground (docs/notes/height.md).
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t58.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep: the keys let go, one step, a wall before the player (its face
// at z 1) and the player brought to hang from it, the stick let go as it catches
const K = `
  const J = DF.JUMP, HZ = [30, 60, 120], IDS = Object.keys(DF.CLASSES);
  const step = (hz = 60) => run(1 / hz, null, hz), still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const until = (ok, hz = 60, n = 600) => { let i = 0; while (!ok() && i < n) { step(hz); i++; } return i; };
  const wall = (h, more = [], opts) => { still(); world([[0, h, 11, 8, h, 20], ...more], opts); };
  const hangAt = (hz = 60) => { at(0, 0, 0.4); p.state = "free"; down("fwd"); step(hz); tap("jump"); until(() => p.state === "hang", hz, 2 * hz); still(); return p.state === "hang"; };
  // whether a body that hangs or climbs has room where it is, as it always must
  // beside a face in the air at the height y, the stick pushed in until it catches and then let go
  const grab = (x, y, hz = 60, z = 0.55) => { at(x, y, z); p.state = "free"; down("fwd"); until(() => p.state === "hang", hz, hz / 6); still(); return p.state === "hang"; };
  // going in over the top it may touch a lip it could walk over, as a walking body does, but never with its middle
  const off = (b) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1));
  const clear = () => (p.state !== "hang" && p.state !== "climb") || DF.roomAt(w, p.x, p.z, p.y, p.r - 0.002, J.body - 0.002) ||
    (p.hang.k > 0 && w.blocks.every((b) => b.y0 >= p.y + J.body - 0.002 || b.y1 <= p.y + 0.002 || off(b) >= (b.y1 <= p.hang.b.y1 + J.step + 0.002 ? J.foot : p.r) - 0.002));
`;
const step = (name, body) => jstep(name, K + body);

export default [
  step("walls", `
    const c = {}, go = (id, h, hz) => { wall(h); DF.setClass(id); p = G.player; at(0, 0, 0); down("fwd"); run(0.5, null, hz); tap("jump"); let hung = false, room = true; run(2, () => { hung = hung || p.state === "hang"; room = room && clear(); }, hz); still(); return [p.y === h && p.state === "free" && !p.air && p.on === w.blocks[0], hung, room]; };
    for (const hz of HZ) { for (const h of [1.6, 2, 2.4, 2.8]) c[h + " at " + hz] = go("tanker", h, hz).every(Boolean); const no = go("tanker", 3.1, hz); c["3.1 at " + hz] = !no[0] && !no[1] && p.y === 0;
      // the very top of the flight counts, wherever the steps fall
      c["2.9 at " + hz] = go("tanker", 2.9, hz).every(Boolean); const most = go("tanker", 2.95, hz); c["2.95 at " + hz] = !most[0] && !most[1]; }
    for (const id of IDS) c[id] = go(id, 2.8, 60).every(Boolean) && !go(id, 3.1, 60)[0];
    return all(c);`),
  step("gaps", `
    const c = {}, top = 10, out = {};
    // the feet cover 5.04 m and 0.2 at each end, and up to a step more: so 5.5 m off the very edge may need no hands.
    // The press comes with the feet still on the near side, off past its edge before the late jump's time
    const go = (id, gap, hz, off, let_) => { still(); world([[0, top, -15, 8, 1, 30], [0, top, gap + 15, 8, 1, 30]], { half: 60 }); DF.setClass(id); p = G.player; at(0, top, -12); down("fwd"); down("sprint"); until(() => p.z + p.vz / hz > off, hz); const from = p.z, on = !p.air; tap("jump"); step(hz); let hung = false, room = true, feet = false;
      run(2, () => { if (p.z > gap - let_) still(); hung = hung || p.state === "hang"; room = room && clear(); feet = feet || p.on === w.blocks[1]; }, hz); still(); return { from, on, hung, room, feet, y: p.y, st: p.state }; };
    for (const hz of HZ) for (const gap of [5.5, 6]) for (const off of [0, 0.2]) { const r = go("tanker", gap, hz, off, -99); out[[gap, hz, off]] = r; c[gap + " at " + hz + " from " + off] = r.on && (r.hung || (gap === 5.5 && off > 0)) && r.room && r.feet && r.y === top && r.st === "free"; }
    for (const hz of HZ) for (const let_ of [99, 3, 1]) { const r = go("ranger", 7, hz, 0.2, let_); c["no hands " + hz + " " + let_] = r.on && !r.hung && !r.feet && r.y === 0; }
    // the widest gap the hands catch, off the same place at the same speed, is the same at any rate
    const catches = (gap, hz) => { still(); world([[0, top, -15, 8, 1, 30], [0, top, gap + 15, 8, 1, 30]], { half: 60 }); DF.setClass("tanker"); p = G.player; at(0, top, 0.15); down("fwd"); down("sprint"); p.vz = 7.2; tap("jump"); let hung = false; run(1.5, () => { hung = hung || p.state === "hang"; }, hz); still(); return hung && p.y === top; };
    const widest = HZ.map((hz) => { let lo = 6, hi = 8; if (!catches(lo, hz) || catches(hi, hz)) return -hz; while (hi - lo > 0.002) { const m = (lo + hi) / 2; if (catches(m, hz)) lo = m; else hi = m; } return lo; }); c.widest = widest.every((g) => g > 6) && Math.max(...widest) - Math.min(...widest) < 0.05;
    return all(c, { widest, out });`),
  step("hang, then choose", `
    const c = {}, hang = (h = 2.8) => { wall(h); DF.setClass("tanker"); p = G.player; return hangAt(); }, stays = (s) => { let ok = true; run(s, () => { ok = ok && p.state === "hang"; }); return ok && p.state === "hang"; };
    c.hangs = hang() && stays(2) && near(p.y, 1.2, 0.001) && near(p.z, 1 - p.r, 0.001) && p.air && p.vy === 0 && near(Math.cos(p.yaw), 1);
    const climb = () => { let room = true; const n = until(() => { room = room && clear(); return p.state !== "climb" && p.state !== "hang"; }); still(); return room && near(n / 60, 0.45, 0.05) && p.state === "free" && p.y === 2.8 && !p.air && p.on === w.blocks[0] && p.z > 1 && p.hang === null; };
    down("fwd"); c.forward = climb(); hang(); stays(0.5); tap("jump"); c.jump = climb(); run(0.5); c.noHop = p.y === 2.8 && !p.air;
    const falls = () => { let a = p.state === "air" && p.hang === null; const n = until(() => !p.air); still(); run(0.3); return a && n > 3 && p.y === 0 && p.state === "free"; };
    hang(); stays(0.5); down("back"); step(); c.back = falls(); hang(); stays(0.5); tap("dodge"); step(); c.dodge = falls();
    // a push along the face does neither, nor one just wide of 60 degrees
    hang(); down("left"); c.side = stays(0.5); still(); cam.yaw = 1.08; down("fwd"); c.wide = stays(0.5); cam.yaw = 1.02; c.narrow = climb();
    // toward the ledge is as the camera looks, with a locked target too
    hang(); cam.yaw = Math.PI / 2; down("right"); c.camera = climb(); hang(); const e = DF.makeEnemy({ type: "husk", x: 6, z: -6, yaw: 0, node: -1 }); G.enemies = [e]; p.lock = e; down("back"); step(); c.locked = p.state === "air"; still(); G.enemies = [];
    // the other presses do nothing there, and one made late in the climb fires on top
    const idle = (a) => { p.focus = 100; p.tool = 2; p.heals = 3; p.hp = 50; tap(a); if (a === "guard") down(a); }, same = () => p.focus === 100 && p.tool === 2 && p.heals === 3 && p.hp === 50;
    for (const a of ["light", "heavy", "guard", "tool", "special", "heal"]) { hang(); idle(a); c["hanging " + a] = stays(0.4) && same(); still(); down("fwd"); step(); still(); idle(a); let held = p.state === "climb"; run(0.1, () => { held = held && p.state === "climb"; }); c["climbing " + a] = held && same(); still(); run(1); }
    hang(); down("fwd"); step(); still(); run(0.3); tap("light"); let swung = false; run(0.4, () => { swung = swung || (p.state === "attack" && p.y === 2.8); }); c.onTop = swung;
    // Jump pressed as the hands catch climbs: the stick may be let go at once
    wall(2.8); at(0, 0, 0.4); down("fwd"); step(); tap("jump"); run(0.24); tap("jump"); until(() => p.state === "hang", 60, 30); still(); c.early = p.state === "hang"; run(1); c.early = c.early && p.y === 2.8;
    // a dodge pressed in the air is not one that lets go
    wall(2.8); at(0, 2.35, 0.55); down("fwd"); tap("dodge"); until(() => p.state === "hang", 60, 20); still(); c.oldDodge = stays(0.5);
    // of two blocks side by side the one in front is held, and an enemy under the player does not shove them
    for (const x of [-0.1, 0.1]) { still(); world([[-2, 2.8, 11, 4, 1, 20], [2, 2.8, 11, 4, 1, 20]]); c["front " + x] = grab(x, 2) && p.hang.b === w.blocks[x < 0 ? 0 : 1]; }
    const foe = DF.makeEnemy({ type: "husk", x: 0.2, z: 0.4, yaw: 0, node: -1 }), px = p.x, pz = p.z; G.enemies = [foe]; run(0.3); c.shove = p.state === "hang" && p.x === px && p.z === pz; G.enemies = [];
    // a ledge let go of over a floor too near to hang over is stood under
    wall(1.4); c.low = grab(0, 0.9) && p.y > 0.7; run(0.6); c.low = c.low && p.state === "free" && p.y === 0 && !p.air;
    // hanging over a narrow lip of the same wall the feet rest above it
    wall(2.8, [[0, 1.5, 0.95, 8, 1.5, 0.1]]); c.lip = grab(0, 2) && stays(1) && p.y >= 1.499 && clear();
    for (const id of IDS) { hang(); const y = p.y; DF.setClass(id); c["class " + id] = p.state === "air" && p.hang === null && p.y === y && p.air; run(0.6); c["falls " + id] = p.state === "free" && p.y === 0 && !p.air; hangAt(); DF.render(); down("fwd"); run(0.2); c["drawn " + id] = p.state === "climb"; DF.render(); still(); }
    return all(c);`),
  step("not again at once", `
    const c = {};
    // caught half a metre under the top and let go with the stick still in: the same ledge is still in reach when the time is out
    for (const hz of HZ) { wall(2.8); DF.setClass("tanker"); p = G.player; const first = grab(0, 2.35, hz); down("fwd"); tap("dodge"); step(hz); const off = p.state === "air"; let n = 1; while (p.state === "air" && n++ < hz) step(hz); c["at " + hz] = first && off && p.state === "hang" && (n - 1) / hz >= 0.3 - 1e-6 && (n - 1) / hz <= 0.3 + 2 / hz + 1e-6; still(); }
    // a wall of tiles is one ledge, so sliding onto the next does not catch either
    for (const hz of HZ) { still(); world([-1, 0, 1, 2].map((x) => [x, 2.8, 2, 1, 2.8, 2])); let ok = grab(-0.42, 2.35, hz) && p.hang.b === w.blocks[1]; down("fwd"); down("right"); tap("dodge"); step(hz); ok = ok && p.state === "air"; let n = 1; while (p.state === "air" && n++ < hz) step(hz); c["tiles " + hz] = ok && p.state === "hang" && p.hang.b !== w.blocks[1] && (n - 1) / hz >= 0.3 - 1e-6; still(); }
    // any other ledge is caught at once: the lower top of a wall facing it, 1 m away, pulling back off the first
    for (const hz of HZ) { still(); world([[0, 4, 11, 8, 4, 20], [0, 3.5, -10, 8, 3.5, 20]]); let ok = grab(0, 3.2, hz); run(0.5, null, hz); ok = ok && near(p.y, 2.4, 0.001); down("back"); step(hz); ok = ok && p.state === "air"; const n = until(() => p.state === "hang" || !p.air, hz, hz); c["across " + hz] = ok && p.state === "hang" && p.hang.b === w.blocks[1] && n / hz < 0.3; still(); }
    return all(c);`),
  step("lips on the top", `
    // a lip the player could walk over is no bar, wherever it lies; they end standing where the feet rest and stay there
    const c = {}, out = {}; const go = (more, hz = 60) => { wall(2.8, more); DF.setClass("tanker"); p = G.player; at(0, 0, 0.4); down("fwd"); step(hz); tap("jump"); let hung = false, room = true; until(() => { hung = hung || p.state === "hang"; room = room && clear(); return hung && p.state !== "hang" && p.state !== "climb"; }, hz, 2 * hz); still(); const y = p.y, st = p.state; run(0.3, null, hz); return { hung, room, y, st, after: p.y, z: p.z }; };
    for (const hz of HZ) for (const h of [0.1, 0.2, 0.35]) for (const back of [0.1, 0.5, 0.8]) { const r = go([[0, 2.8 + h, 11 + back, 8, h, 20]], hz), y = back < 0.7 ? 2.8 + h : 2.8; out[[h, back, hz]] = r; c[h + " at " + back + " " + hz] = r.hung && r.room && r.st === "free" && near(r.y, y, 1e-6) && r.after === r.y && near(r.z, 1.5, 0.01); }
    const rim = go([[0, 3, 1.2, 8, 0.2, 0.1]]); c.rim = rim.hung && rim.room && rim.st === "free" && rim.y === 2.8;
    const no = (more) => { const r = go(more); return !r.hung && r.y === 0; };
    c.high = no([[0, 3.3, 11.3, 8, 0.5, 20]]); c.stairs = no([[0, 3.1, 11.2, 8, 0.3, 20], [0, 3.4, 11.5, 8, 0.6, 20]]); c.slab = no([[0, 3, 11.3, 8, 0.2, 20], [0, 4.9, 11, 8, 0.2, 20]]); c.slabHigh = !no([[0, 3, 11.3, 8, 0.2, 20], [0, 5.1, 11, 8, 0.2, 20]]);
    // one flush with the face is the wall's own top: no hands between the two
    c.flush = no([[0, 3.1, 11, 8, 0.3, 20]]); wall(2.5, [[0, 2.8, 11, 8, 0.3, 20]]); c.upper = hangAt() && p.hang.b === w.blocks[1];
    return all(c, { rim, out });`),
  step("no room", `
    // put beside the edge with the stick in, for half a second
    const c = {}, caught = (list, x = 0, z = 0.55) => { still(); world(list); DF.setClass("tanker"); p = G.player; at(x, 1.6, z); down("fwd"); let hung = false; run(0.5, () => { hung = hung || p.state === "hang"; }); still(); return hung; }, B = [0, 2, 11, 8, 2, 20];
    c.open = caught([B]); c.low = !caught([B, [0, 3.7, 11, 8, 0.2, 20]]); c.high = caught([B, [0, 4.1, 11, 8, 0.2, 20]]);
    c.overHead = !caught([B, [0, 3.8, -1, 8, 0.2, 3.9]]); c.behind = !caught([B, [0, 3, 11.6, 8, 1, 20]]); c.back = caught([B, [0, 3, 12.1, 8, 1, 20]]);
    c.post = !caught([B, [0.3, 5, 1.45, 0.1, 3, 0.1]]); c.thin = !caught([[0, 2, 1.1, 8, 2, 0.2]]); c.wall = caught([[0, 2, 1.2, 8, 2, 0.4]]);
    c.corner = caught([B], 4.15) && !caught([B], 4.3); c.stair = caught([B, [0, 2.03, 12.2, 8, 1, 20]]);
    return all(c);`),
  step("only when meant", `
    const c = {}, by = (yaw, a = "fwd", z = 0.55) => { wall(2); DF.setClass("tanker"); p = G.player; at(0, 1.6, z); cam.yaw = yaw; if (a) down(a); let hung = false; run(0.5, () => { hung = hung || p.state === "hang"; }); still(); return hung; };
    c.straight = by(0); c.in60 = by(1.03) && by(-1.03); c.past60 = !by(1.07) && !by(-1.07); c.along = !by(Math.PI / 2) && !by(0, "left"); c.away = !by(Math.PI); c.none = !by(0, null);
    // sprinting along the wall off a platform
    wall(2, [[-8, 2, 0, 8, 0.5, 1.2]]); at(-7, 2, 0.3, Math.PI / 2); down("fwd"); down("sprint"); let hung = false; run(1.2, () => { hung = hung || p.state === "hang"; }); c.past = !hung && p.y === 0 && p.x > -2; still();
    // on the way up it waits until the rise is slower than 2 m/s
    wall(1.9); for (const hz of HZ) { at(0, 0, 0.4); down("fwd"); step(hz); tap("jump"); let vy = 99; until(() => { if (p.state === "hang") return true; vy = p.vy; return false; }, hz, hz); const g = (8 * J.h) / J.air ** 2; c["rising " + hz] = p.state === "hang" && vy <= 2 + g / hz && vy > 2 - 2 * g / hz; still(); run(1); p.state = "free"; }
    // passed at the fastest fall, wherever the steps fall
    for (const hz of HZ) { let missed = 0; for (let k = 0; k < 20; k++) { wall(2.8, [], { floor: -60, ceil: 90 }); at(0, 3.2 + k * 0.05, 0.55); p.air = true; p.state = "air"; p.vy = -25; down("fwd"); until(() => p.state === "hang" || p.y < -2, hz); still(); if (p.state !== "hang") missed++; } c["falling " + hz] = missed === 0; }
    // the jump switched off, no ledge is caught
    DF.setJump(false); c.off = !by(0); DF.setJump(true); return all(c);`),
  step("a hit knocks off", `
    const c = {}, husk = DF.makeEnemy({ type: "husk", x: 0, z: -2, yaw: 0, node: -1 }), atk = Object.values(husk.def.atks)[0];
    const on = (climb) => { wall(2.8); DF.setClass("tanker"); p = G.player; hangAt(); run(0.5); if (climb) { down("fwd"); run(0.2); still(); } G.hitstop = 0; return p.state === (climb ? "climb" : "hang"); };
    const fell = () => { const a = p.hang === null && p.air; run(1.5); return a && p.y === 0 && !p.air && p.state === "free"; };
    // each attacker stands level with the player's feet as it strikes, so its reach in height is no question here
    const lv = (o) => { o.lv = p.y; return o; };
    for (const climb of [false, true]) { const k = climb ? "climb " : "hang ";
      c[k + "hit"] = on(climb) && DF.hurtPlayer(5, lv(husk), atk) === "hit" && p.state === "hit" && fell();
      c[k + "armour"] = on(climb); p.buff = "berserk"; p.buffT = 9; DF.hurtPlayer(5, lv(husk), atk); c[k + "armour"] = c[k + "armour"] && p.state === "air" && fell();
      // damage over time throws nobody
      c[k + "dot"] = on(climb) && DF.hurtPlayer(1, lv(husk), { dmg: 1, dot: true }) === "hit" && p.state === (climb ? "climb" : "hang");
      const e = { state: "hold", dead: false, x: 0, z: -3, def: { atks: {} } }; c[k + "grab"] = on(climb) && (p.iframe = 0, G.grabGrace = 0, DF.grabPlayer(lv(e), { dps: 0, tx: 0, tz: -2, speed: 6 })) && p.state === "held" && p.hang === null; run(1); c[k + "grab"] = c[k + "grab"] && p.y === 0 && p.z < -1; run(2); c[k + "freed"] = p.state === "free" && !p.air;
      c[k + "root"] = on(climb) && DF.rootPlayer(lv({ dead: false, def: {} }), 0.5) && p.state === "air" && fell();
      // and whatever else takes the state: a guard broken, a close-up, a blink
      for (const s of ["gbreak", "inspect"]) { c[k + s] = on(climb); p.state = s; p.t = 0; step(); c[k + s] = c[k + s] && p.hang === null && fell(); } }
    return all(c);`),
  step("a lift from below", `
    // one that rises under a hanging player takes them on its top, its edge to the side or behind them at any distance, and never throws them
    const c = {}, bad = []; let n = 0, rode = 0, aside = 0;
    for (const hz of HZ) for (const v of [0.5, 1, 2]) for (const ph of [-0.25, -0.2]) for (const in_ of [-0.4, -0.3, -0.15, -0.05, 0.05, 0.2, 0.4, 1]) for (const side of ["x", "z"]) { still(); const per = 8, amp = (v * per) / (2 * Math.PI), top = 5 - 1.6, W = 3;
      world([[0, 5, 4, 8, 14, 6], side === "x" ? [W / 2 - in_, top, 0.5 - 1, W, 0.4, 2.999, { ax: "y", amp, per, ph }] : [0, top, 0.999 - (0.45 + in_) / 2, 4, 0.4, 0.45 + in_, { ax: "y", amp, per, ph }]], { floor: -9 }); DF.setClass("tanker"); p = G.player; const lift = w.blocks[1]; if (side === "x") { lift.z1 = 0.999; lift.z0 = -2; }
      if (!grab(0, 4.5, hz)) { bad.push(["no grab", hz, v, ph, in_, side]); continue; } n++; let most = 0, on = false, x = p.x, z = p.z; run(per / 2, () => { most = Math.max(most, Math.hypot(p.x - x, p.z - z)); x = p.x; z = p.z; on = on || p.on === lift; }, hz); if (on) rode++;
      // past where feet can stand, it may only ease them aside
      if (in_ < -0.2) { aside = Math.max(aside, most); if (most > 0.1) bad.push([hz, v, ph, in_, side, most]); } else if (!on || most > 0.02 || p.on !== lift || p.state !== "free") bad.push([hz, v, ph, in_, side, most, on, p.state, p.y]); }
    return { pass: !bad.length && rode > 100, n, rode, aside, fails: bad.length, bad: bad.slice(0, 6) };`),
  step("a moving ledge", `
    const c = {}, out = {}; let worst = 0, far = 0;
    for (const ax of ["x", "y", "z"]) for (const hz of HZ) { still(); world([[0, 3, 4, 4, 1, 6, { ax, amp: 2, per: 4, ph: 0.5 }]], { floor: -9 }); DF.setClass("tanker"); p = G.player; const b = w.blocks[0]; const key = ax + hz; c[key] = grab(0.3, 2.2, hz); run(0.5, null, hz);
      const ox = p.x - b.x0, oz = p.z - b.z0, lo = [9, 9, 9], hi = [-9, -9, -9]; let hung = true; run(4, () => { hung = hung && p.state === "hang"; worst = Math.max(worst, Math.abs(p.x - b.x0 - ox), Math.abs(p.z - b.z0 - oz), Math.abs(p.y - b.y1 + 1.6)); [p.x, p.y, p.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); }, hz);
      c[key] = c[key] && hung && p.state === "hang" && hi["xyz".indexOf(ax)] - lo["xyz".indexOf(ax)] > 3.9;
      down("fwd"); const n = until(() => p.state === "free", hz, hz); still(); c["climb " + key] = near(n / hz, 0.45, 0.05) && p.on === b && near(p.y, b.y1, 1e-6); const rx = p.x - b.x0; run(0.5, null, hz); c["stands " + key] = p.on === b && near(p.x - b.x0, rx, 0.05); }
    c.place = worst < 0.02;
    // let go, the player leaves with its speed and no more
    world([[0, 3, 4, 8, 1, 6, { ax: "x", amp: 2, per: 4, ph: 0 }]], { floor: -9 }); grab(0.3, 2.2); run(0.1); const vb = w.blocks[0].dx * 60, x0 = p.x; tap("dodge"); step(); out.v = p.vx; c.lets = p.state === "air" && vb > 2.5 && near(p.vx, vb, 0.05) && near(p.x - x0, vb / 60, 0.002);
    // a ledge whose block carries the player against another lets them drop beside it, and one sunk to the floor stands them on it
    world([[0, 3, 4, 4, 1, 6, { ax: "x", amp: 2, per: 4, ph: 0 }], [3.2, 6, 0, 1, 6, 2]]); let room = grab(1.2, 2.2); run(2, () => { room = room && (clear() || p.state !== "hang"); }); c.swept = room && p.y === 0 && p.state === "free";
    world([[0, 3, 4, 4, 1, 6, { ax: "y", amp: 2, per: 4, ph: 0.25 }]]); c.sinks = grab(0, 4.2); run(2); c.sinks = c.sinks && p.state === "free" && p.y === 0; return all(c, { worst, ...out });`),
  step("the room goes", `
    // a block that comes down over the ledge, or slides along its top, at every phase, hanging and climbing
    const c = {}, out = {}; let drops = 0, tops = 0; const bad = [];
    // in the ledge's own block: a step at most, as a body that fell from the edge sinks past a lip's height (t57)
    const in_ = (b) => b.y1 > p.y + J.step + 0.002 && b.y0 < p.y + J.body - 0.002 && Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1)) < p.r - 0.002;
    for (const hz of HZ) for (const mv of [{ ax: "y", amp: 1.2, per: 1.6 }, { ax: "x", amp: 3, per: 1.6 }, { ax: "z", amp: 2, per: 1.6 }]) for (let k = 0; k < 24; k++) for (const wait of [0, 0.4]) { still(); world([[0, 2.8, 11, 8, 2.8, 20], [0, mv.ax === "y" ? 6.2 : 4.8, 2.5, 2.4, 1.9, 2.4, { ...mv, ph: k / 24 }]]); DF.setClass("tanker"); p = G.player; at(0, 1.3, 0.55); down("fwd"); let was = "air", deep = 0;
      run(1.2, (i) => { if (wait) { if (i < wait * hz && p.state === "hang") still(); else if (i >= wait * hz) down("fwd"); } if (p.state === "hang" || p.state === "climb") { if (!clear()) bad.push([hz, mv.ax, k, wait, i, p.state, p.y, p.z]); } else if (was === "climb" || was === "hang") { if (p.state === "free") tops++; else drops++; } deep = in_(w.blocks[0]) ? deep + 1 : 0; if (deep > 1) bad.push([hz, mv.ax, k, wait, i, "in the wall", p.state, p.y, p.z]); was = p.state; }, hz); }
    still(); return { pass: !bad.length && drops > 20 && tops > 50, drops, tops, n: bad.length, bad: bad.slice(0, 6) };`),
  step("dying off the ground", `
    const c = {}, rest = (y) => { G.state = "play"; run(3); return p.state === "dead" && p.y === y && !p.air && p.hang === null; }, up_ = () => { DF.respawn(); DF.show("play"); p = G.player; w = G.world; const ok = p.state === "free" && p.hang === null && !p.air && p.y === w.spawnY && p.hp === p.maxHp; run(0.5); return ok && p.state === "free" && !p.air && p.y === w.spawnY; };
    wall(2.8); DF.setClass("tanker"); p = G.player; hangAt(); run(0.5); DF.hurtPlayer(999, null, { px: 0, pz: -3 }); c.hanging = p.state === "dead" && p.hang === null && rest(0); c.up1 = up_();
    wall(2.8); hangAt(); down("fwd"); run(0.15); still(); DF.playerDie(); c.climbing = rest(0); c.up2 = up_();
    wall(2.8, [[0, 0.8, 0, 8, 0.8, 2]]); c.over = grab(0, 1.5); DF.playerDie(); c.over = c.over && rest(0.8); c.up3 = up_();
    wall(2.8); at(0, 0, -5); tap("jump"); run(0.35); c.top = p.y > 1.2; DF.playerDie(); c.top = c.top && rest(0); c.up4 = up_();
    // a moving ledge lets go of the dead, and the hall and a new run forget a hang
    world([[0, 3, 4, 4, 1, 6, { ax: "y", amp: 1, per: 4, ph: 0 }]]); c.held = grab(0, 2.2); DF.playerDie(); c.moving = rest(0); up_();
    wall(2.8); hangAt(); DF.enterHub(); p = G.player; c.hub = p.state === "free" && p.hang === null && p.y === 0 && !p.air; return all(c);`),
  step("never in a block", `
    // random play among ledges, still and moving: a hanging or climbing player always has room, and never ends under the floor
    let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), bad = []; let hangs = 0, climbs = 0, lost = 0;
    for (let k = 0; k < 90; k++) { const list = [...Array(16)].map(() => { const s = () => 1 + rnd() * 3, mv = rnd() < 0.3 ? { ax: "xyz"[Math.floor(rnd() * 3)], amp: rnd() * 2, per: 2 + rnd() * 4, ph: rnd() } : null; return [rnd() * 14 - 7, 1.4 + rnd() * 4, rnd() * 14 - 7, s(), 0.2 + rnd() * 2, s(), ...(mv ? [mv] : [])]; });
      world(list, { half: 12, ceil: 9 }); DF.setClass(IDS[k % IDS.length]); p = G.player; const hz = HZ[k % 3]; at(-9, 0, -9); let was = "free";
      run(10, (i) => { if (i % 20 === 0) { still(); if (rnd() < 0.9) down("fwd"); if (rnd() < 0.5) down("sprint"); cam.yaw = Math.atan2(-p.x, -p.z) + rnd() * 3 - 1.5; } if (rnd() < 0.08) tap("jump"); if (rnd() < 0.01) tap("dodge"); p.hp = p.maxHp;
        const on = p.state === "hang" || p.state === "climb"; if (p.state === "hang" && was !== "hang") hangs++; if (was === "climb" && p.state === "free") climbs++; if (was === "climb" && p.state === "air") lost++; was = p.state;
        if (on !== !!p.hang || (on && !clear()) || p.y < -1e-6 || ![p.x, p.y, p.z, p.vx, p.vz].every(Number.isFinite)) { bad.push([k, i, p.state, p.x, p.y, p.z]); return false; } }, hz); }
    still(); return { pass: !bad.length && hangs > 100 && climbs > 80, hangs, climbs, lost, bad: bad.slice(0, 5) };`),
];
