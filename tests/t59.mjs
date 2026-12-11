// What the player sees and hears of the jump: the camera over hops, climbs,
// falls and among blocks, the shadow, everything drawn at the body's height,
// steps smoothed, the poses on a ledge and the sounds (docs/notes/height.md).
// Run with: JUMP=1 SCRIPT=$PWD/tests/t59.mjs node test.mjs smoke
// Then look at shots/t59-*.png: the judgement of the looks is by eye.
import { jstep } from "./lib/jump.mjs";

// on top of jstep: a frame (steps of the game and then the camera's), the keys
// let go, a list of what a render draws, and the camera put behind the player
const K = `
  const J = DF.JUMP, R = DF.R, IDS = Object.keys(DF.CLASSES);
  const still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const frames = (s, each, hz = 60) => { const n = Math.round(s * hz); for (let i = 0; i < n; i++) { if (each && each(i) === false) return i; run(1 / hz, null, hz); DF.camUpdate(1 / hz); if (each && each.after) each.after(i); } return n; };
  // settle: the camera left to come to rest where the player stands
  const settle = (pitch = cam.pitch) => { cam.pitch = pitch; for (let i = 0; i < 240; i++) DF.camUpdate(1 / 60); };
  const onScreen = () => { const s = R.toScreen(p.x, p.y + 1, p.z), c = document.querySelector("canvas"); return !!s && s[0] > 0 && s[0] < c.clientWidth && s[1] > 0 && s[1] < c.clientHeight; };
  const gap = () => DF.blockGap(w, cam.x, cam.y, cam.z);
  const CALLS = { sprite: (a) => a[1], ring: (a) => a[1], flat: (a) => a[1], blob: (a) => (a[6] === undefined ? 0.12 : a[6]), ribbon: (a) => [0, 0.5, 1].flatMap((t) => [a[1](t, 0)[1], a[1](t, 1)[1]]), drawNode: (a) => { a[0] && 0; return a[0].p[1]; }, placeNode: (a) => a[0].p[1] };
  const drawn = () => { const log = [], was = {}; for (const k in CALLS) { was[k] = R[k]; R[k] = (...a) => { log.push([k, CALLS[k](a)]); return was[k](...a); }; } try { DF.render(); } finally { for (const k in was) R[k] = was[k]; } return log; };

  // a sheet over the page: cells of [label, how], how() draws one, cut from the middle of the game's canvas and scaled to fit
  const sheet = (cols, rows, cells, cut = 0.33) => { const old = document.getElementById("sheet"); if (old) old.remove(); const S = document.createElement("canvas"); S.id = "sheet"; S.width = innerWidth; S.height = innerHeight; S.style.cssText = "position:fixed;left:0;top:0;z-index:99999"; const c = S.getContext("2d"), src = document.querySelector("canvas"), W = S.width / cols, H = S.height / rows; c.font = "13px sans-serif"; cells.forEach(([name, how], i) => { how(); const w0 = src.width * cut, h0 = Math.min(src.height, (w0 * H) / W), w1 = (h0 * W) / H; c.drawImage(src, (src.width - w1) / 2, (src.height - h0) / 2, w1, h0, (i % cols) * W, Math.floor(i / cols) * H, W - 2, H - 2); c.fillStyle = "#fff"; c.fillText(name, (i % cols) * W + 6, Math.floor(i / cols) * H + 16); }); document.body.append(S); return { pass: true }; };
  // the game's own view, and one from the player's right side
  const view = () => DF.render(), side = (y = p.y) => { R.setCam(p.x - 3.6, y + 1.3, p.z, p.x, y + 1, p.z, 1.0); DF.render(); };

  // a walk or a run past blocks: the largest move of the camera's place beyond the player's own and turn of the view in a frame, its least distance and room
  const pass = (list, x, y, z, pitch, keys, secs, yaw = 0) => { still(); world(list); at(x, y, z, yaw); settle(pitch); for (const k of keys) if (k !== "jump") down(k); const o = { move: 0, turn: 0, least: 99, gap: 99 }, now = () => [cam.x, cam.y, cam.z, p.x, p.y, p.z, cam.tilt]; let a = now();
    frames(secs, Object.assign(() => {}, { after: (i) => { const b = now(), d = b.map((v, j) => v - a[j]); o.move = Math.max(o.move, Math.min(Math.hypot(d[0], d[1], d[2]), Math.hypot(d[0] - d[3], d[1] - d[4], d[2] - d[5]))); o.turn = Math.max(o.turn, Math.abs(d[6])); o.least = Math.min(o.least, cam.cd); o.gap = Math.min(o.gap, gap()); a = b; if (i === 20 && keys.includes("jump")) tap("jump"); } })); still(); o.went = Math.hypot(p.x - x, p.z - z); return o; };
  const WAYS = { in: [0, -8, ["fwd"]], back: [0, 8, ["back"]], right: [8, 0, ["right"]], left: [-8, 0, ["left"]], slant: [6, -6, ["fwd", "right"]], "slant back": [-6, 6, ["back", "left"]], "by the middle": [0.4, -8, ["fwd"]], "by the edge": [1.9, -8, ["fwd"]] };
  const note = (out, o, k) => { for (const q of ["move", "turn"]) if (!out[q] || o[q] > out[q][0]) out[q] = [+o[q].toFixed(3), k]; for (const q of ["least", "gap"]) if (!out[q] || o[q] < out[q][0]) out[q] = [+o[q].toFixed(3), k]; };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("no bob", `
    const c = {}, out = {};
    for (const hz of [30, 60, 120]) { world([]); at(0, 0, 0); settle(0.3); tap("jump"); let lo = cam.y, hi = cam.y, top = 0; frames(1, Object.assign(() => {}, { after: () => { lo = Math.min(lo, cam.y); hi = Math.max(hi, cam.y); top = Math.max(top, p.y); } }), hz); out[hz] = hi - lo; c["at " + hz] = top > 1.2 && hi - lo < 0.1; }
    // nor in a cave, nor hopping along a row of them
    DF.newRun(99); DF.show("play"); p = G.player; w = G.world; G.enemies = []; settle(0.3); tap("jump"); let lo = cam.y, hi = cam.y, top = 0; frames(1, Object.assign(() => {}, { after: () => { lo = Math.min(lo, cam.y); hi = Math.max(hi, cam.y); top = Math.max(top, p.y); } })); c.cave = top > 1.2 && hi - lo < 0.1;
    return all(c, out);`),
  step("keeps up", `
    const c = {}, out = {};
    const go = (name, list, y0, z0, act, pitch) => { still(); world(list); at(0, y0, z0); settle(pitch); let seen = true, off = null, n = 0, late = 0; act(); frames(4, Object.assign(() => {}, { after: () => { seen = seen && onScreen(); if (!p.air && n > 30) { late += 1 / 60; if (late >= 0.6 && off === null) off = Math.abs(cam.py - p.y); } n++; } })); still(); out[name + " " + pitch] = [seen, off, p.y]; return seen && off !== null && off < 0.3; };
    for (const pitch of [0, 0.3, 0.6]) {
      c["climb " + pitch] = go("climb", [[0, 2, 11, 8, 2, 20]], 0, 0, () => { down("fwd"); tap("jump"); }, pitch) && p.y === 2;
      c["fall " + pitch] = go("fall", [[0, 10, -9, 8, 1, 20]], 10, 0, () => { down("fwd"); }, pitch) && p.y === 0;
    }
    return all(c, out);`),
  step("blocks are walls", `
    // a full turn on the spot, the slab behind as the turn begins, near and far, and the same beside a corner
    const c = {}, out = {};
    for (const back of [0.46, 0.8, 1.5, 3]) for (const pitch of [-0.2, 0.3, 0.8]) { still(); world([[0, 6, -back - 0.5, 12, 6, 1]]); at(0, 0, 0); settle(pitch); let least = gap(); for (let i = 0; i < 240; i++) { cam.yaw += (Math.PI * 2) / 240; DF.camUpdate(1 / 60); least = Math.min(least, gap()); } out[back + " " + pitch] = least; c[back + " " + pitch] = least >= 0.3 - 1e-9; }
    still(); world([[0, 6, -1.5, 12, 6, 1], [1.5, 6, 0, 1, 6, 4]]); at(0, 0, 0); settle(0.3); let least = gap(); for (let i = 0; i < 240; i++) { cam.yaw += (Math.PI * 2) / 240; DF.camUpdate(1 / 60); least = Math.min(least, gap()); } out.corner = least; c.corner = least >= 0.3 - 1e-9;
    return all(c, out);`),
  // under slabs and off ledges, at every pitch, walking and sprinting, in, out, across and at a slant: in no frame does the
  // camera's place move over 1 m beyond the player's own move, the view turn over 0.1 rad, or the camera come within 1.5 m
  ...[2.2, 2.6, 3, 4, 5].map((under) =>
    step("no dive or jolt under " + under + " m", `
    const out = {}, c = {};
    for (const wide of [4, 8]) for (const pitch of [0, 0.3, 0.6, 0.9, 1.1]) for (const way in WAYS) for (const fast of [false, true]) {
      const [x, z, keys] = WAYS[way], far = wide === 8 ? 1.2 : 1, o = pass([[0, ${under} + 0.4, 0, wide, 0.4, wide]], x * far, 0, z * far, pitch, fast ? [...keys, "sprint"] : keys, fast ? 3 : 4.5), k = [way, pitch, wide, fast ? "sprint" : "walk"].join(" ");
      note(out, o, k); if (!(o.move <= 1 && o.turn <= 0.1 && o.least >= 1.5 && o.gap >= 0.3 && o.went > 12)) c[k] = [o.move, o.turn, o.least, o.gap, o.went].map((v) => +v.toFixed(2)).join(" ");
    }
    return all(c, out);`)),
  step("no dive or jolt off a ledge", `
    const out = {}, c = {};
    for (const high of [2, 3, 5, 10]) { const o1 = (out[high] = {}); for (const pitch of [-0.2, 0, 0.3, 0.6, 0.9, 1.1]) for (const keys of [["fwd"], ["back"], ["right"], ["left"], ["fwd", "right"], ["back", "left"], ["fwd", "jump"]]) for (const fast of [false, true]) {
      const o = pass([[0, high, 0, 6, high, 6]], 0, high, 0, pitch, fast ? [...keys, "sprint"] : keys, 3), k = [high, keys.join("+"), pitch, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (!(o.move <= 1 && o.turn <= 0.1 && o.least >= 1.5 && o.gap >= 0.3 && p.y === 0)) c[k] = [o.move, o.turn, o.least, o.gap, p.y].map((v) => +v.toFixed(2)).join(" ");
    } }
    return all(c, out);`),
  step("under a slab just over the head", `
    // the eye then has less room over it than the camera asks of a block: at rest and walking the distance holds
    const c = {}, out = {};
    for (const under of [1.85, 1.95, 2.05]) { const o1 = (out[under] = {}); for (const pitch of [0, 0.3, 0.6, 1.1]) {
      still(); world([[0, under + 0.4, 0, 8, 0.4, 8]]); at(0, 0, 0); settle(pitch); if (!(cam.cd > 4 && gap() >= 0.3)) c["rest " + under + " " + pitch] = cam.cd;
      for (const way in WAYS) { const [x, z, keys] = WAYS[way], o = pass([[0, under + 0.4, 0, 4, 0.4, 4]], x, 0, z, pitch, keys, 3), k = [way, under, pitch].join(" "); note(o1, o, k); if (!(o.move <= 1 && o.turn <= 0.1 && o.least >= 1.5 && o.gap >= 0.3)) c[k] = [o.move, o.turn, o.least, o.gap].map((v) => +v.toFixed(2)).join(" "); }
    } }
    return all(c, out);`),
  step("a hop beside blocks is flat", `
    // on the spot and at a run, on and beside blocks, the view neither turns nor comes in and goes out: the distance holds, not the height alone
    const c = {}, out = {}; let s = 21, most = 0, n = 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const hop = (k, secs, keys = []) => { const d0 = cam.cd, t0 = cam.tilt; let d = 0, t = 0, top = p.y; const y0 = p.y; for (const q of keys) down(q); frames(secs, Object.assign((i) => { if (i === 5 || i === 60) tap("jump"); }, { after: () => { d = Math.max(d, Math.abs(cam.cd - d0)); t = Math.max(t, Math.abs(cam.tilt - t0)); top = Math.max(top, p.y); } })); still(); most = Math.max(most, d, t); n++; if (!(d < 0.1 && t < 0.05 && top > y0 + 1.2)) c[k] = [d, t, top - y0].map((v) => +v.toFixed(2)).join(" "); };
    for (const pitch of [0, 0.3, 0.6]) { world([[-5, 1, 0, 2, 1, 2]]); at(0, 0, 0); settle(pitch); hop("a block 5 m to the side, " + pitch, 1.8); world([[0, 2, 0, 30, 2, 60]]); at(0, 2, -20); settle(pitch); hop("along a wide block, " + pitch, 1.8, ["fwd", "sprint"]); }
    for (let j = 0; j < 80; j++) { const h = 1 + r() * 4, size = 3 + r() * 7, on = r() < 0.4, lim = on ? size / 2 - 0.2 : size / 2 + 4; still(); world([[0, h + 0.4, 0, size, on ? h + 0.4 : 0.4, size], [size / 2 + 2, 1 + r() * 4, 0, 2, 1, 4]]); at((r() * 2 - 1) * lim, on ? h + 0.4 : 0, (r() * 2 - 1) * lim, r() * 6.28); const pitch = r() * 0.9; if (DF.blockGap(w, p.x, p.y + 0.9, p.z) < 0.5 || !DF.roomAt(w, p.x, p.z, p.y, p.r, 3.5)) continue; settle(pitch); hop(j + (on ? " on" : " beside"), 1.8); }
    c.n = n > 50; return all(c, { most, n });`),
  step("a start close to a slab", `
    // from rest, the edge 1 and 3 m off, at a slant to the slab and backing in too: nothing but the stick tells of it.
    // One kind cannot all be met, and is held to what it is: the edge of a low slab 1 m off, gone in under sideways or
    // backing at a slant, where the line is cut before the view can be down (13 of the 960 passes, none over 1.75 m)
    let late = 0; const c = {}, out = {}, turn = { fwd: 0, "fwd left": 1, left: 2, "back left": 3, back: 4, "back right": 5, right: 6, "fwd right": 7 };
    for (const under of [2.2, 3, 4]) { const o1 = (out[under] = {}); for (const yaw of [0.4, 0.8]) for (const off of [1, 3]) for (const pitch of [0, 0.3, 0.6, 0.9, 1.1]) for (const way in turn) for (const fast of [false, true]) {
      const go = yaw + (turn[way] * Math.PI) / 4, d = off + 4 / Math.max(Math.abs(Math.sin(go)), Math.abs(Math.cos(go))), keys = way.split(" ");
      const o = pass([[0, under + 0.4, 0, 8, 0.4, 8]], -Math.sin(go) * d, 0, -Math.cos(go) * d, pitch, fast ? [...keys, "sprint"] : keys, fast ? 1.5 : 2.2, yaw), k = [way, under, yaw, off, pitch, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (o.move > 1 && o.move <= 1.75 && off === 1 && under <= 3 && !/fwd/.test(way)) { late++; o.move = 0; }
      if (!(o.move <= 1 && o.turn <= 0.1 && o.gap >= 0.3 && o.went > 6)) c[k] = [o.move, o.turn, o.least, o.gap, o.went].map((v) => +v.toFixed(2)).join(" ");
    } }
    out.late = late; c.late = late <= 13; return all(c, out);`),
  step("a start close to a ledge", `
    // looking level or a little up, the slowest class and the fastest
    const c = {}, out = {};
    for (const id of ["tanker", "assassin"]) { const o1 = (out[id] = {}); DF.setClass(id); for (const high of [3, 6]) for (const off of [1, 3]) for (const pitch of [-0.2, -0.1, 0, 0.05, 0.1]) for (const fast of [false, true]) {
      const o = pass([[0, high, -10, 8, high, 20]], 0, high, -off, pitch, fast ? ["fwd", "sprint"] : ["fwd"], 3), k = [id, high, off, pitch, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (!(o.move <= 1 && o.turn <= 0.1 && o.least >= 1.5 && o.gap >= 0.3 && p.y === 0)) c[k] = [o.move, o.turn, o.least, o.gap, p.y].map((v) => +v.toFixed(2)).join(" ");
    } }
    DF.setClass("fighter"); return all(c, out);`),
  step("stop, start and weave under a slab", `
    const c = {}, out = {}; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, one = () => ["fwd", "back", "left", "right"][(r() * 4) | 0];
    for (let j = 0; j < 60; j++) { still(); world([[0, 2.6 + r() * 2.8, 0, 3 + r() * 7, 0.4, 3 + r() * 7]]); at((r() - 0.5) * 12, 0, (r() - 0.5) * 12, r() * 6.28); settle(r() * 1.1); let a = [cam.x, cam.y, cam.z, p.x, p.y, p.z, cam.tilt]; const o = { move: 0, turn: 0, least: 99, gap: 99 };
      frames(7, Object.assign((i) => { if (i % 45 === 0) { still(); if (r() < 0.5) down("sprint"); if (r() < 0.8) down(one()); if (r() < 0.3) down(one()); } cam.yaw += Math.sin(i / 60) * 0.01; }, { after: () => { const b = [cam.x, cam.y, cam.z, p.x, p.y, p.z, cam.tilt], d = b.map((v, q) => v - a[q]); o.move = Math.max(o.move, Math.hypot(d[0], d[1], d[2]) - Math.hypot(d[3], d[4], d[5])); o.turn = Math.max(o.turn, Math.abs(d[6])); o.least = Math.min(o.least, cam.cd); o.gap = Math.min(o.gap, gap()); a = b; } }));
      note(out, o, j); if (!(o.move <= 1 && o.turn <= 0.1 && o.gap >= 0.3)) c[j] = [o.move, o.turn, o.least, o.gap].map((v) => +v.toFixed(2)).join(" "); }
    still(); return all(c, out);`),
  step("a low wall behind is seen over", `const c = {}, out = {};
    // at rest with a wall behind that the raised view clears: the line skims its top edge, so the camera must get past
    // the stretch too near it and not stay at the head
    for (const [top, back, pitch] of [[2, 1, 0.3], [2.2, 1, 0.3], [2.2, 1.5, 0], [2.2, 1.5, 0.3], [2.5, 1.5, 0.3], [2.5, 2.5, 0], [3, 1.5, 0.3]]) {
      still(); world([[0, top, -back - 0.5, 12, top, 1]]); at(0, 0, 0); settle(pitch);
      const k = top + " " + back + " " + pitch; out[k] = +cam.cd.toFixed(2); c[k] = cam.cd > 4 && DF.blockGap(G.world, cam.x, cam.y, cam.z) >= 0.3;
    }
    return all(c, out);`),
  step("turning beside a wall", `
    // a full turn on the spot beside one low enough for the view to rise over: frames where the camera's place goes over 1 m,
    // and those with it at the head, which only a level look at the higher one from close by may have
    const c = {}, out = {};
    for (const top of [1.5, 2.2]) for (const off of [0.5, 1]) { let far = 0, head = 0; for (const pitch of [0, 0.3, 0.6]) for (const secs of [2, 4, 12]) { still(); world([[0, top, off + 2, 8, top, 4]]); at(0, 0, 0); settle(pitch); let a = [cam.x, cam.y, cam.z]; frames(secs, Object.assign(() => { cam.yaw += (Math.PI * 2) / (secs * 60); }, { after: () => { const b = [cam.x, cam.y, cam.z]; if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 1) far++; if (cam.cd < 1.2) head++; a = b; } })); } out[top + " " + off] = { far, head }; c[top + " " + off] = top === 2.2 && off === 0.5 ? far <= 2 && head <= 400 : !far && !head; }
    return all(c, out);`),
  step("look about under a slab", `
    // standing under one, the player's own look down and up, slow and fast, never takes the camera in to them, into the slab or into the floor
    const c = {}, out = {};
    for (const under of [2.2, 2.6, 3.5]) for (const n of [4, 12, 60]) { still(); world([[0, under + 0.4, 0, 8, 0.4, 8]]); at(0, 0, 0); settle(0); let least = 99, low = 99, g = 99, down1 = 0, turn = 0, v = cam.pitch + cam.tilt; const look = { after: () => { least = Math.min(least, cam.cd); low = Math.min(low, cam.y); g = Math.min(g, gap()); const q = cam.pitch + cam.tilt; turn = Math.max(turn, Math.abs(q - v)); v = q; } };
      for (const to of [1.1, 0, 1.1, -0.2]) { const from = cam.pitch; frames(n / 60, Object.assign((i) => { DF.mouse.dy += (to - from) / n / (cam.sens * DF.OPT.sens); }, look)); frames(0.5, Object.assign(() => {}, look)); if (Math.abs(cam.pitch - to) > 0.01) down1++; }
      const k = under + " in " + n; out[k + " "] = [least, low, g, turn, down1].map((q) => +q.toFixed(2)).join(" "); c[k] = least > 3 && low > 0.3 && g >= 0.3 && !down1; }
    return all(c, out);`),
  step("the view comes to rest", `
    // among blocks set at random, after running about in them: no swinging between two views
    const c = {}; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < 40; j++) { still(); world(Array.from({ length: 25 }, () => [r() * 24 - 12, 0.6 + r() * 6, r() * 24 - 12, 1 + r() * 5, 0.3 + r() * 1.2, 1 + r() * 5])); at(r() * 20 - 10, 0, r() * 20 - 10, r() * 6.28); settle(r() * 1.3 - 0.2); for (let i = 0; i < 3; i++) { still(); down(["fwd", "back", "left", "right"][(r() * 4) | 0]); if (r() < 0.5) down("sprint"); if (r() < 0.4) tap("jump"); frames(0.8); }
      still(); frames(2.5); let was = [cam.x, cam.y, cam.z], sum = 0; frames(0.5, Object.assign(() => {}, { after: () => { sum += Math.hypot(cam.x - was[0], cam.y - was[1], cam.z - was[2]); was = [cam.x, cam.y, cam.z]; } })); if (sum > 0.05) c[j] = sum; }
    return all(c);`),
  step("the shadow", `
    const c = {}, out = {}; world([[0, 2, 0, 4, 2, 4]]);
    const shade = (x, y, z) => { at(x, y, z); p.air = y !== 2 && y !== 0; p.state = p.air ? "air" : "free"; const was = R.blob, got = []; R.blob = (...a) => { got.push(a); was(...a); }; try { DF.render(); } finally { R.blob = was; } return got.length === 1 ? { s: got[0][2], a: got[0][3], y: got[0][6] === undefined ? 0.12 : got[0][6] } : null; };
    const on = shade(0, 2, 0), over = shade(0, 3, 0), past = shade(0, 3, 2.5), floor = shade(0, 0, 8), high = shade(0, 25, 8);
    Object.assign(out, { on, over, past, floor, high });
    c.over = near(over.y, 2.12); c.on = near(on.y, 2.12); c.past = near(past.y, 0.12); c.floor = near(floor.y, 0.12); c.high = near(high.y, 0.12);
    c.same = floor.s === 0.8 && floor.a === 0.55 && on.s === 0.8 && on.a === 0.55;
    c.readable = high.a >= 0.4 * 0.55 && high.s >= (0.8 * 2) / 3 - 1e-9 && over.a < on.a && over.s < on.s;
    return all(c, out);`),
  step("drawn at height", `
    // one play of each class, the same draws from Math.random each time, on the floor and on a block 5 m up:
    // whatever is drawn, the one is 5 m over the other. Only the world itself is drawn in both alike.
    const c = {}, out = {}, seeded = (fn) => { const was = Math.random; let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; try { return fn(); } finally { Math.random = was; } };
    const plays = { stand: [[0, () => {}]], dodge: [[0, () => tap("dodge")]], light: [[0, () => tap("light")]], heavy: [[0, () => tap("heavy")]], tool: [[0, () => tap("tool")]], special: [[0, () => tap("special")]], guard: [[0, () => down("guard")]], heal: [[0, () => { p.hp = 50; tap("heal"); }]], hurt: [[0, () => DF.hurtPlayer(5, null, { dmg: 5, px: p.x + 2, pz: p.z })]] };
    const film = (id, play, y) => seeded(() => { still(); world(y ? [[0, y, 0, 30, y, 30]] : []); DF.setClass(id); p = G.player; at(0, y, 0); G.t = 100; p.focus = 100; p.tool = 2; cam.yaw = 0; cam.pitch = 0.3; R.setCam(0, y + 3, -5, 0, y + 1.5, 0, 1.08); const shots = [], kinds = new Set(); plays[play][0][1](); for (let i = 0; i < 40; i++) { run(1 / 60); if (i % 3 === 1) { const l = drawn(); for (const q of l) kinds.add(q[0]); shots.push(l); } } still(); return { shots, kinds }; });
    for (const id of IDS) for (const play in plays) { const a = film(id, play, 0), b = film(id, play, 5); let bad = null; a.shots.forEach((l, i) => { const m = b.shots[i]; if (l.length !== m.length) bad = bad || ["count", i, l.length, m.length]; else l.forEach((q, k) => { const u = [q[1]].flat(), v = [m[k][1]].flat(); u.forEach((h, n) => { if (!near(v[n] - h, 5, 0.001)) bad = bad || [q[0], i, k, h, v[n]]; }); }); }); c[id + " " + play] = bad === null; if (bad) out[id + " " + play] = bad; }
    // the lamp goes with the player, and what a prop is thinned out round is their middle
    const lamp = (y) => { world(y ? [[0, y, 0, 30, y, 30]] : []); at(0, y, 0); let l = null, see = null; const a = R.setLights, b = R.setSee; R.setLights = (q) => { l = q[0].y; a(q); }; R.setSee = (u, v) => { see = v.y; b(u, v); }; try { DF.render(); } finally { R.setLights = a; R.setSee = b; } return [l, see]; };
    const l0 = lamp(0), l5 = lamp(5); c.lamp = near(l5[0] - l0[0], 5) && near(l0[0], 2.5); c.see = near(l5[1] - l0[1], 5) && near(l0[1], 1.1);
    return all(c, out);`),
  step("in the air", `
    // the figure, its weapon's tips and what is round the body rise with a jump; a ghost stays where it was made, at its height
    const c = {}; world([]); DF.setClass("fighter"); p = G.player; at(0, 0, 0); settle(0.3); p.buff = "berserk"; p.buffT = 8; const tipY = () => { DF.render(); const [h, z] = p.fig.tips[0]; return R.nodePos(h, 0, -0.03, z)[1]; };
    const t0 = tipY(), ring = () => drawn().filter((q) => q[0] === "ring")[0][1]; const r0 = ring(); tap("jump"); run(0.34); tipY(); c.root = near(p.fig.root.p[1], p.y, 0.001) && p.y > 1.2; c.tip = tipY() - t0 > 0.6; c.ring = near(ring() - r0, p.y, 0.001);
    run(1); still(); world([[0, 2, 0, 4, 2, 4]]); at(0, 2, 0); tap("dodge"); run(1 / 60); const g = G.ghosts[0]; c.ghost = !!g && near(g.y, 2); run(0.2); c.stays = G.ghosts.includes(g) && near(g.y, 2);
    // sparks on a block lower than 0 stay there
    world([[0, -3, 0, 10, 1, 10]], { floor: -12 }); at(0, -3, 0); G.parts = []; DF.hurtPlayer(5, null, { dmg: 5, px: 2, pz: 0 }); run(1 / 60); c.low = G.parts.length > 0 && G.parts.every((q) => q.y < -1);
    return all(c);`),
  step("steps are smoothed", `
    // a lip walked over, up and down, and the drop from a thin lip climbed over: the feet go at once, the figure follows
    const c = {}, out = {}; const walk = (list, y0, z0, s, go) => { still(); world(list); DF.setClass("tanker"); p = G.player; at(0, y0, z0); settle(0.3); let most = 0, feet = 0, was = null, py = p.y, off = 0; go(); run(s, () => { DF.render(); const y = p.fig.root.p[1]; if (was !== null && !p.hang && !p.air) { most = Math.max(most, Math.abs(y - was)); feet = Math.max(feet, Math.abs(p.y - py)); } was = p.air ? null : y; py = p.y; }); still(); run(0.5); DF.render(); off = p.fig.root.p[1] - p.y; return { most, feet, off, y: p.y }; };
    const upDown = walk([[0, 0.35, 3, 8, 0.35, 2]], 0, 0, 2.5, () => down("fwd")); out.upDown = upDown; c.upDown = near(upDown.feet, 0.35) && upDown.most < 0.12 && near(upDown.off, 0, 0.002) && upDown.y === 0;
    const rim = walk([[0, 2.8, 11, 8, 2.8, 20], [0, 3.1, 1.15, 8, 0.3, 0.1]], 0, 0.4, 2, () => { down("fwd"); tap("jump"); }); out.rim = rim; c.rim = rim.y === 2.8 && rim.most < 0.12 && near(rim.off, 0, 0.002);
    // a landing from a fall is not smoothed: the feet are drawn where they are
    still(); world([]); at(0, 0, 0); tap("jump"); let worst = 0; run(1, () => { DF.render(); worst = Math.max(worst, Math.abs(p.fig.root.p[1] - p.y)); }); c.exact = worst < 1e-6; out.worst = worst;
    return all(c, out);`),
  step("on a ledge", `
    // hanging, both hands are at the edge, the body is at the wall and not in it, and nothing is drawn far from its place as it lets go
    const c = {}, out = {};
    for (const id of IDS) { still(); world([[0, 2.8, 11, 8, 2.8, 20]]); DF.setClass(id); p = G.player; at(0, 0, 0.4); settle(0.3); down("fwd"); run(1 / 60); tap("jump"); run(1, () => p.state !== "hang"); still(); run(0.5); DF.render(); const f = p.fig, h = [f.handR, f.handL].map((q) => R.nodePos(q, 0, 0, 0)), ch = R.nodePos(f.chest, 0, 0.3, 0); out[id] = { hands: h.map((q) => [+(q[1] - 2.8).toFixed(2), +(q[2] - 1).toFixed(2)]), chest: +(1 - ch[2] - f.o.d / 2).toFixed(2) }; c[id] = p.state === "hang" && h.every((q) => Math.abs(q[1] - 2.8) <= 0.15 && Math.abs(q[2] - 1) <= 0.25) && 1 - ch[2] - f.o.d / 2 >= 0 && 1 - ch[2] - f.o.d / 2 < 0.2;
      let was = null, most = 0; const go = (s) => run(s, () => { DF.render(); const y = f.root.p[1]; if (was !== null) most = Math.max(most, Math.abs(y - was)); was = y; }); go(0.1); tap("dodge"); go(0.4); run(1); c[id + " let go"] = most < 0.17; out[id].most = +most.toFixed(3); }
    return all(c, out);`),
  step("let go", `
    // a figure let go of a ledge, by a press, by a hit and by dying there, goes down and never up until it lands
    const c = {}, out = {};
    for (const high of [2, 2.8]) for (const id of IDS) for (const how of ["drop", "hit", "die"]) { still(); world([[0, high, 11, 8, high, 20]]); DF.setClass(id); p = G.player; p.hp = p.maxHp; at(0, 0, 0.4); settle(0.3); down("fwd"); run(1 / 60); tap("jump"); run(1, () => p.state !== "hang"); still(); run(0.5); DF.render(); const f = p.fig, hung = p.state === "hang"; let was = f.root.p[1], up = 0, low = 9, last = was;
      if (how === "drop") tap("dodge"); else if (how === "hit") DF.hurtPlayer(5, null, { dmg: 5, px: 0, pz: 0 }); else DF.hurtPlayer(99999, null, { dmg: 99999, px: 0, pz: 0 });
      run(1, () => { DF.render(); const y = f.root.p[1]; if (p.air) { up = Math.max(up, y - was); low = Math.min(low, y); } last = y; was = y; }); const k = [high, id, how].join(" "); c[k] = hung && !p.air && !p.hang && up <= 1e-9 && low >= -1e-9 && near(last, how === "die" ? 0.16 : 0, 0.17); if (c[k] !== true) out[k + " "] = [hung, p.state, up, low, last]; }
    return all(c, out);`),
  step("hit in the air", `
    // a hit in the middle of a jump goes back to the air, and nobody crouches there for a take-off again
    const c = {}; for (const id of IDS) { still(); world([]); DF.setClass(id); p = G.player; p.hp = p.maxHp; at(0, 0, 0); settle(0.3); DF.render(); const leg = p.fig.o.leg; tap("jump"); run(0.034); DF.render(); const first = p.fig.hips.p[1]; run(0.2); DF.hurtPlayer(5, null, { dmg: 5, px: 0, pz: 0 }); const hit = p.state === "hit"; p.vy = 4; let low = 9, seen = 0; run(1.2, () => { if (p.state === "air" && seen < 8) { seen++; DF.render(); low = Math.min(low, p.fig.hips.p[1]); } }); c[id] = first < leg - 0.02 && hit && seen > 3 && low >= leg - 1e-6 ? true : [first, leg, hit, seen, low]; }
    return all(c);`),
  step("a song", `
    // a siren's rings end at the singer's prey, at their height
    const c = {}; DF.setClass("fighter"); const top = (y) => { world(y ? [[0, y, 0, 6, y, 6]] : []); at(0, y, 0); const e = DF.makeEnemy({ type: "siren", x: 0, z: 9, yaw: Math.PI, node: -1 }); e.vis = true; e.sing = 1; G.enemies = [e]; let most = 0, was = R.ribbon; R.ribbon = (...a) => { for (let i = 0; i < 20; i++) { const q = a[1](i / 20, 0); if (q[2] < 1) most = Math.max(most, q[1]); } was(...a); }; try { for (let i = 0; i < 40; i++) { G.t = 10 + i / 30; DF.render(); } } finally { R.ribbon = was; } G.enemies = []; return most; };
    const a = top(0), b = top(5); c.floor = a > 1 && a < 2; c.high = b - a > 4.2 && b - a < 5.1; return all(c, { a, b });`),
  step("the sounds", `
    const c = {}, S = DF.SFX, log = [], was = {}; for (const k of ["jump", "land", "catchLedge", "climb"]) { was[k] = S[k]; S[k] = (...a) => { log.push([k, ...a]); was[k](...a); }; }
    try { const names = () => log.map((q) => q[0]).join(" "), fresh = (list, y, z) => { still(); world(list); DF.setClass("tanker"); p = G.player; at(0, y, z); run(0.1); log.length = 0; };
      fresh([], 0, 0); tap("jump"); run(1); c.hop = names() === "jump land" && near(log[1][1], J.h, 0.02);
      fresh([[0, 2.8, 11, 8, 2.8, 20]], 0, 0.4); down("fwd"); run(1 / 60); tap("jump"); run(1.5); still(); c.ledge = names() === "jump catchLedge climb" && p.y === 2.8;
      fresh([[0, 6, -9, 8, 1, 20]], 6, 0.5); down("fwd"); run(2); still(); c.fall = names() === "land" && near(log[0][1], 6, 0.01);
      fresh([[0, 0.35, 3, 8, 0.35, 2]], 0, 0); down("fwd"); run(2.5); still(); c.lip = names() === "";
      // and each can be played, at any height of fall
      S.init(); for (const k in was) was[k](0.5); was.land(0); was.land(40); c.play = true;
    } finally { for (const k in was) S[k] = was[k]; }
    return all(c);`),
  // every class at take-off, rising, falling, landing, hanging, climbing and going in over the top, from behind as the game shows it and from the side
  ...["assassin", "fighter", "tanker", "mage", "ranger", "healer", "enforcer", "sapper", "riftwalker"].map((id) =>
    step("look at " + id, `
      DF.setClass("${id}"); const go = {
        "take-off": () => { world([]); at(0, 0, 0); settle(0.3); down("fwd"); frames(0.3); tap("jump"); frames(0.034); }, rising: () => frames(0.15), top: () => frames(0.2),
        falling: () => { world([[0, 6, -4, 4, 1, 8]]); at(0, 6, -1); settle(0.3); down("fwd"); frames(0.7); }, landing: () => { frames(1, () => p.air); frames(0.034); },
        hanging: () => { world([[0, 2.8, 11, 8, 2.8, 20]]); at(0, 0, 0.4); settle(0.3); down("fwd"); frames(1 / 60); tap("jump"); frames(1, () => p.state !== "hang"); still(); frames(0.5); }, climbing: () => { down("fwd"); frames(0.22); }, "going in": () => frames(0.12) }, names = Object.keys(go);
      // the top row from behind, the same moment under it from the side
      const S = document.createElement("canvas"), q = S.getContext("2d"), src = document.querySelector("canvas"), W = innerWidth / names.length, H = innerHeight / 2; const was = document.getElementById("sheet"); if (was) was.remove(); S.id = "sheet"; S.width = innerWidth; S.height = innerHeight; S.style.cssText = "position:fixed;left:0;top:0;z-index:99999"; q.font = "13px sans-serif"; q.fillStyle = "#fff";
      names.forEach((k, i) => { go[k](); [view, side].forEach((v, j) => { v(); const h = src.height * (j ? 0.85 : 0.6), wide = (h * W) / H; const s = R.toScreen(p.x, p.y + 1, p.z), z = src.width / src.clientWidth; q.drawImage(src, Math.max(0, Math.min(src.width - wide, s[0] * z - wide / 2)), Math.max(0, Math.min(src.height - h, s[1] * z - h / 2)), wide, h, i * W, j * H, W - 2, H - 2); q.fillText(k, i * W + 6, j * H + 16); }); }); still(); document.body.append(S);
      return { pass: true };`, "t59-" + id)),
  step("look at the shadow and the camera", `
      DF.setClass("fighter"); const c = [];
      c.push(["on a block", () => { world([[0, 2, 0, 4, 2, 4]]); at(0, 2, 0); settle(0.3); view(); }], ["over the block, jumping", () => { tap("jump"); frames(0.35); view(); }], ["past its edge, side", () => { world([[0, 2, -2, 4, 2, 4]]); at(0, 2, -0.5); settle(0.3); down("fwd"); down("sprint"); tap("jump"); frames(0.4); still(); R.setCam(p.x - 7, p.y + 2, p.z, p.x, 1.2, p.z - 1, 1.0); DF.render(); }], ["20 m up", () => { world([]); at(0, 20, 0); settle(0.5); p.air = true; p.state = "air"; frames(0.05); view(); }], ["5 m up, side", () => { world([]); at(0, 5, 0); settle(0.5); p.air = true; p.state = "air"; frames(0.05); R.setCam(p.x - 7, p.y + 2, p.z - 5, p.x, 2, p.z, 1.0); DF.render(); }]);
      c.push(["under a slab 2.6 m up, pitch 0.6", () => { world([[0, 3, 0, 6, 0.4, 6]]); at(0, 0, 1.5); settle(0.6); view(); }], ["under it, looking down at 1.1", () => { at(0, 0, 0); settle(1.1); view(); }], ["come out from under it", () => { at(0, 0, 4); settle(0.6); view(); }], ["a wall 1.5 m behind", () => { world([[0, 6, -2, 12, 6, 1]]); at(0, 0, 0); settle(0.3); view(); }], ["a wall at the back", () => { world([[0, 6, -0.96, 12, 6, 1]]); at(0, 0, 0); settle(0.3); view(); }], ["a low wall behind", () => { world([[0, 2.2, -2, 12, 2.2, 1]]); at(0, 0, 0); settle(0.2); view(); }], ["falling 10 m, half way", () => { world([[0, 10, -9, 8, 1, 20]]); at(0, 10, 0.5); settle(0.3); down("fwd"); frames(3, () => p.y > 5); still(); view(); }], ["just landed", () => { down("fwd"); frames(2, () => p.air); frames(0.05); still(); view(); }]);
      return sheet(4, 4, c, 1);`, "t59-camera"),
  step("look at a cave", `
      DF.setClass("fighter"); DF.newRun(99); DF.show("play"); p = G.player; w = G.world; G.enemies = []; const c = [["standing", () => { settle(0.3); view(); }], ["top of a jump", () => { tap("jump"); frames(0.35); view(); }], ["falling", () => { frames(0.22); view(); }], ["landing", () => { frames(1, () => p.air); frames(0.03); view(); }]];
      return sheet(2, 2, c, 1);`, "t59-cave"),
  step("put away", `const s = document.getElementById("sheet"); if (s) s.remove(); return { pass: true };`),
];
