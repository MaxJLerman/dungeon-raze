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

  // whether blocks leave the camera its least distance, 2.2 m, along its view now. If not it keeps that all the same, in one or past it.
  const roomy = () => DF.camReach(w, cam.px - Math.cos(cam.yaw) * cam.so, cam.pz + Math.sin(cam.yaw) * cam.so, cam.yaw, cam.pitch + cam.tilt, cam.dist, cam.py) >= 2.2;
  // watch: each(i) run for secs, and of all its frames: move, the furthest the camera's place went beyond the player's own move; turn, the most the
  // view turned (but for the player's own look); least, the least distance; near, the longest time on end with a block within 0.3 m of the
  // camera where blocks leave it its least distance (roomy);
  // late, frames with one that near once all has been still for 0.5 s; off, frames with the player off the screen
  const watch = (secs, each, hz = 60) => { const o = { move: 0, turn: 0, least: 99, near: 0, late: 0, off: 0 }, now = () => [cam.x, cam.y, cam.z, p.x, p.y, p.z, cam.tilt, cam.yaw, cam.pitch]; let a = now(), t = 0, quiet = 0;
    frames(secs, Object.assign((i) => each && each(i), { after: () => { const b = now(), d = b.map((v, k) => v - a[k]), own = Math.hypot(d[3], d[4], d[5]); o.move = Math.max(o.move, Math.hypot(d[0], d[1], d[2]) - own); o.turn = Math.max(o.turn, Math.abs(d[6] + d[8]) - Math.abs(d[8])); o.least = Math.min(o.least, cam.cd);
      const g = gap() < 0.299 && roomy(); t = g ? t + 1 / hz : 0; o.near = Math.max(o.near, t); quiet = own < 1e-4 && !d[7] && !d[8] && !w.blocks.some((b) => b.mv) ? quiet + 1 / hz : 0; if (g && quiet > 0.5) o.late++; if (!onScreen()) o.off++; a = b; } }), hz); still(); return o; };
  // the rule of every case (docs/notes/world.md, "The camera among blocks")
  const smooth = (o) => o.move <= 1 && o.turn <= 0.1 && o.near <= 0.3 + 1e-6 && !o.late;
  const pass = (list, x, y, z, pitch, keys, secs, yaw = 0) => { still(); world(list); at(x, y, z, yaw); settle(pitch); for (const k of keys) if (k !== "jump") down(k); const o = watch(secs, (i) => { if (i === 20 && keys.includes("jump")) tap("jump"); }); o.went = Math.hypot(p.x - x, p.z - z); return o; };
  const WAYS = { in: [0, -8, ["fwd"]], back: [0, 8, ["back"]], right: [8, 0, ["right"]], left: [-8, 0, ["left"]], slant: [6, -6, ["fwd", "right"]], "slant back": [-6, 6, ["back", "left"]], "by the middle": [0.4, -8, ["fwd"]], "by the edge": [1.9, -8, ["fwd"]] };
  const said = (o) => Object.entries(o).map(([k, v]) => k + " " + +v.toFixed(2)).join(" ");
  const note = (out, o, k) => { for (const q of ["move", "turn", "near", "off"]) if (!out[q] || o[q] > out[q][0]) out[q] = [+o[q].toFixed(3), k]; if (!out.least || o.least < out.least[0]) out.least = [+o.least.toFixed(3), k]; };
  const seeds = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  // the share of the player's own pixels that show: what they change in the frame, over what they change in it with the world not drawn
  const share = () => { const was = { l: R.setLights, s: R.setSee, d: R.drawWorld }, px = p.x; let L = null, S = null; R.setLights = (l) => was.l((L = L || l.map((q) => ({ ...q, c: q.c.slice() })))); R.setSee = (a, b, k) => was.s(...(S = S || [{ x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z }, k]));
    const grab = (x) => { p.x = x; DF.render(); const c = document.querySelector("canvas"), v = document.createElement("canvas"); v.width = c.width; v.height = c.height; const q = v.getContext("2d", { willReadFrequently: true }); q.drawImage(c, 0, 0); return q.getImageData(0, 0, c.width, c.height).data; };
    const mask = () => { const a = grab(px), b = grab(px + 300), m = []; for (let i = 0; i < a.length; i += 4) m.push(Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 12); return m; };
    try { const seen = mask(); R.drawWorld = () => {}; const all = mask(); let n = 0, k = 0; all.forEach((v, i) => { if (v) { n++; if (seen[i]) k++; } }); return k / n; } finally { p.x = px; R.setLights = was.l; R.setSee = was.s; R.drawWorld = was.d; } };
  // walls at the player's back too tall to look over
  const back = [0, 6, -0.96, 12, 6, 1], WALLS = { "thick wall": [[0, 6, -2.96, 12, 6, 5]], "thin wall": [[0, 6, -0.61, 12, 6, 0.3]], "two walls": [back, [0, 6, -2.9, 12, 6, 1.5]], "slab and wall": [back, [0, 2.6, 2, 6, 0.4, 5]], "two walls that meet": [back, [-0.96, 6, 0, 1, 6, 8]] };
  const onLine = () => DF.blockRay(w, p.x, p.y + 1.1, p.z, cam.x, cam.y, cam.z) < 1;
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
  step("a fall with a wall at the back stays on screen", `
    // backing off a ledge toward a wall too tall to look over: the camera is at its least distance, the player comes nearer to it yet and drops under its level
    const c = {}, out = {};
    for (const drop of [3, 6, 10]) for (const room of [2, 2.5, 3]) for (const pitch of [-0.3, -0.2, 0, 0.15, 0.3, 0.6]) for (const fast of [false, true]) { still(); world([[0, drop + 10, -room - 0.5, 12, drop + 10, 1], [0, drop, 2, 12, drop, 4]]); at(0, drop, 0.5); settle(pitch); down("back"); if (fast) down("sprint"); let fell = 0, from = 99;
      const o = watch(2, () => { if (p.air) { fell++; from = Math.min(from, cam.cd); } }), k = [drop, room, pitch, fast ? "sprint" : "walk"].join(" "); note(out, o, k); if (!(smooth(o) && !o.off && fell > 10 && near(from, 2.2) && p.y === 0)) c[k] = said(o) + " fell " + fell + " from " + from.toFixed(2); }
    return all(c, out);`),
  step("blocks are walls", `
    // at rest the camera is 0.3 m or more from every block, with a clear line to its pivot, with one behind near and far, thick and thin, two behind one another, in a
    // corner, under a slab, with a wall behind too, and among blocks set at random; and turning beside them it is nearer for no longer than 0.3 s. Where they do not
    // leave it 2.2 m it is there all the same. The player is on the screen in every frame of the turn.
    const c = {}, out = {}, r = seeds(11), clear = () => (roomy() ? gap() >= 0.3 && DF.blockRay(w, cam.px - Math.cos(cam.yaw) * cam.so, cam.py + 1.62, cam.pz + Math.sin(cam.yaw) * cam.so, cam.x, cam.y, cam.z) === 1 : near(cam.cd, 2.2));
    const go = (k, list, pitch) => { still(); world(list); at(0, 0, 0, r() * 6.28); settle(pitch); const rest = clear(), o = watch(5, (i) => { if (i < 240) cam.yaw += (Math.PI * 2) / 240; }); note(out, o, k); if (!(rest && clear() && smooth(o) && !o.off && o.least >= 2.19)) c[k] = [rest, clear(), said(o)]; };
    for (const back of [0.46, 0.8, 1.5, 3]) for (const pitch of [-0.2, 0.3, 0.8]) for (const top of [1.5, 2.2, 3, 6]) go([back, pitch, top].join(" "), [[0, top, -back - 0.5, 12, top, 1]], pitch);
    go("corner", [[0, 6, -1.5, 12, 6, 1], [1.5, 6, 0, 1, 6, 4]], 0.3); go("slab", [[0, 2.6, 0, 6, 0.4, 6]], 0.6);
    for (const k in WALLS) go(k, WALLS[k], 0.3);
    for (let j = 0; j < 40; j++) go("random " + j, Array.from({ length: 8 }, (q, i) => { const a = (i * Math.PI) / 4, d = 3 + r() * 2, t = 0.5 + r() * 5.5; return [Math.sin(a) * d, t, Math.cos(a) * d, 1 + r() * 2, r() < 0.5 ? t : 0.5, 1 + r() * 2]; }), r() * 1.2 - 0.2);
    return all(c, out);`),
  // under slabs and off ledges, at every pitch, walking and sprinting, in, out, across and at a slant: no dive at the player and no jolt
  ...[2.2, 2.6, 3, 4, 5].map((under) =>
    step("no dive or jolt under " + under + " m", `
    const out = {}, c = {};
    for (const wide of [4, 8]) for (const pitch of [0, 0.3, 0.6, 0.9, 1.1]) for (const way in WAYS) for (const fast of [false, true]) {
      const [x, z, keys] = WAYS[way], far = wide === 8 ? 1.2 : 1, o = pass([[0, ${under} + 0.4, 0, wide, 0.4, wide]], x * far, 0, z * far, pitch, fast ? [...keys, "sprint"] : keys, fast ? 3 : 4.5), k = [way, pitch, wide, fast ? "sprint" : "walk"].join(" ");
      note(out, o, k); if (!(smooth(o) && o.least >= 1.5 && !o.off && o.went > 12)) c[k] = said(o);
    }
    return all(c, out);`)),
  step("no dive or jolt off a ledge", `
    const out = {}, c = {};
    for (const high of [2, 3, 6, 10]) { const o1 = (out[high] = {}); for (const pitch of [-0.2, 0, 0.3, 0.6, 0.9, 1.1]) for (const keys of [["fwd"], ["back"], ["right"], ["left"], ["fwd", "right"], ["back", "left"], ["fwd", "jump"]]) for (const fast of [false, true]) {
      const o = pass([[0, high, 0, 6, high, 6]], 0, high, 0, pitch, fast ? [...keys, "sprint"] : keys, 3), k = [high, keys.join("+"), pitch, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (!(smooth(o) && o.least >= 1.5 && !o.off && p.y === 0)) c[k] = said(o) + " y " + p.y;
    } }
    return all(c, out);`),
  step("under a slab just over the head", `
    // the eye then has less room over it than the camera asks of a block: at rest and walking the distance holds
    const c = {}, out = {};
    for (const under of [1.85, 1.95, 2.05]) { const o1 = (out[under] = {}); for (const pitch of [0, 0.3, 0.6, 1.1]) {
      still(); world([[0, under + 0.4, 0, 8, 0.4, 8]]); at(0, 0, 0); settle(pitch); if (!(cam.cd > 4 && gap() >= 0.3)) c["rest " + under + " " + pitch] = cam.cd;
      for (const way in WAYS) { const [x, z, keys] = WAYS[way], o = pass([[0, under + 0.4, 0, 4, 0.4, 4]], x, 0, z, pitch, keys, 3), k = [way, under, pitch].join(" "); note(o1, o, k); if (!(smooth(o) && o.least >= 1.5 && !o.off)) c[k] = said(o); }
    } }
    return all(c, out);`),
  step("a hop beside blocks is flat", `
    // on the spot and at a run, on and beside blocks, the view neither turns nor comes in and goes out: the distance holds, not the height alone
    const c = {}, out = {}; let most = 0, n = 0; const r = seeds(21);
    const hop = (k, secs, keys = []) => { const d0 = cam.cd, t0 = cam.tilt; let d = 0, t = 0, top = p.y; const y0 = p.y; for (const q of keys) down(q); frames(secs, Object.assign((i) => { if (i === 5 || i === 60) tap("jump"); }, { after: () => { d = Math.max(d, Math.abs(cam.cd - d0)); t = Math.max(t, Math.abs(cam.tilt - t0)); top = Math.max(top, p.y); } })); still(); most = Math.max(most, d, t); n++; if (!(d < 0.1 && t < 0.05 && top > y0 + 1.2)) c[k] = [d, t, top - y0].map((v) => +v.toFixed(2)).join(" "); };
    for (const pitch of [0, 0.3, 0.6]) { world([[-5, 1, 0, 2, 1, 2]]); at(0, 0, 0); settle(pitch); hop("a block 5 m to the side, " + pitch, 1.8); world([[0, 2, 0, 30, 2, 60]]); at(0, 2, -20); settle(pitch); hop("along a wide block, " + pitch, 1.8, ["fwd", "sprint"]); world([[-3, 2, 0, 3, 2, 60]]); at(0, 0, -20); settle(pitch); hop("beside a long block, " + pitch, 1.8, ["fwd", "sprint"]); }
    for (let j = 0; j < 80; j++) { const h = 1 + r() * 4, size = 3 + r() * 7, on = r() < 0.4, lim = on ? size / 2 - 0.2 : size / 2 + 4; still(); world([[0, h + 0.4, 0, size, on ? h + 0.4 : 0.4, size], [size / 2 + 2, 1 + r() * 4, 0, 2, 1, 4]]); at((r() * 2 - 1) * lim, on ? h + 0.4 : 0, (r() * 2 - 1) * lim, r() * 6.28); const pitch = r() * 0.9; if (DF.blockGap(w, p.x, p.y + 0.9, p.z) < 0.5 || !DF.roomAt(w, p.x, p.z, p.y, p.r, 3.5)) continue; settle(pitch); hop(j + (on ? " on" : " beside"), 1.8); }
    c.n = n > 50; return all(c, { most, n });`),
  step("a start close to a slab", `
    // from rest, the edge 0.5 to 3 m off, at a slant to the slab and backing in too
    const c = {}, out = {}, turn = { fwd: 0, "fwd left": 1, left: 2, "back left": 3, back: 4, "back right": 5, right: 6, "fwd right": 7 };
    for (const under of [2.2, 3, 4]) { const o1 = (out[under] = {}); for (const yaw of [0.4, 0.8]) for (const off of [0.5, 1, 3]) for (const pitch of [0, 0.3, 0.6, 0.9, 1.1]) for (const way in turn) for (const fast of [false, true]) {
      const go = yaw + (turn[way] * Math.PI) / 4, d = off + 4 / Math.max(Math.abs(Math.sin(go)), Math.abs(Math.cos(go))), keys = way.split(" ");
      const o = pass([[0, under + 0.4, 0, 8, 0.4, 8]], -Math.sin(go) * d, 0, -Math.cos(go) * d, pitch, fast ? [...keys, "sprint"] : keys, fast ? 1.5 : 2.2, yaw), k = [way, under, yaw, off, pitch, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (!(smooth(o) && o.least >= 1.5 && !o.off && o.went > 6)) c[k] = said(o);
    } }
    return all(c, out);`),
  step("a start close to a ledge", `
    // looking level or a little up, the slowest class and the fastest
    const c = {}, out = {};
    for (const id of ["tanker", "assassin"]) { const o1 = (out[id] = {}); DF.setClass(id); for (const high of [3, 6]) for (const off of [1, 3]) for (const pitch of [-0.2, -0.1, 0, 0.05, 0.1]) for (const fast of [false, true]) {
      const o = pass([[0, high, -10, 8, high, 20]], 0, high, -off, pitch, fast ? ["fwd", "sprint"] : ["fwd"], 3), k = [id, high, off, pitch, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (!(smooth(o) && o.least >= 1.5 && !o.off && p.y === 0)) c[k] = said(o) + " y " + p.y;
    } }
    DF.setClass("fighter"); return all(c, out);`),
  step("stop, start and weave under a slab", `
    const c = {}, out = {}, r = seeds(5), one = () => ["fwd", "back", "left", "right"][(r() * 4) | 0];
    for (let j = 0; j < 60; j++) { still(); world([[0, 2.6 + r() * 2.8, 0, 3 + r() * 7, 0.4, 3 + r() * 7]]); at((r() - 0.5) * 12, 0, (r() - 0.5) * 12, r() * 6.28); settle(r() * 1.1);
      const o = watch(7, (i) => { if (i % 45 === 0) { still(); if (r() < 0.5) down("sprint"); if (r() < 0.8) down(one()); if (r() < 0.3) down(one()); } cam.yaw += Math.sin(i / 60) * 0.01; });
      note(out, o, j); if (!(smooth(o) && !o.off)) c[j] = said(o); }
    return all(c, out);`),
  step("backing up to a low block", `
    // at the pitches played at, a block 1.6 to 2.5 m high from 0.5 to 8 m behind, solid or thin enough to go in under, narrow and wide: the view goes up over one of
    // up to 2 m, and the distance never falls under 4 m there, nor under 2 m anywhere
    const c = {}, out = {};
    for (const top of [1.6, 1.8, 2, 2.2, 2.5]) { const o1 = (out[top] = {}); for (const pitch of [0.15, 0.3, 0.45]) for (const off of [0.5, 1, 2, 4, 8]) for (const fast of [false, true]) for (const wide of [2, 12]) for (const thick of [0.5, top]) {
      const o = pass([[0, top, -1.95 - off, wide, thick, 3]], 0, 0, 0, pitch, fast ? ["back", "sprint"] : ["back"], off / (fast ? 7 : 5) + 1.2), k = [top, pitch, off, wide, thick, fast ? "sprint" : "walk"].join(" ");
      note(o1, o, k); if (!(smooth(o) && o.least >= (top <= 2 ? 4 : 2) && !o.off && (thick < top || near(o.went, off, 0.05)))) c[k] = said(o);
    } }
    return all(c, out);`),
  step("the view does not swing beside a wall", `
    // a swing: the view's pitch turns back after going 0.2 rad or more one way. Counted with the player going 0.5 m to and fro for 5 s beside a wall, in the places
    // where that swings it over and over, and a minute through tidy random worlds. Some are left (height.md): the bounds are a little over what is reached.
    const c = {}, out = {}, pit = () => cam.pitch + cam.tilt;
    const swings = (v, amp = 0.2) => { let n = 0, lo = v[0], hi = v[0], way = 0; for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); if (way >= 0 && x < hi - amp) { n += way; way = -1; lo = x; } else if (way <= 0 && x > lo + amp) { n -= way; way = 1; hi = x; } } return n; };
    // the counter on series with a known answer: five waves have ten ends, the first not turned back from; one too small has none; up, down and up is two
    const wave = (a, n) => Array.from({ length: 601 }, (q, i) => a * Math.sin((i / 600) * 2 * Math.PI * n));
    out.known = [swings(wave(0.3, 5)), swings(wave(0.09, 5)), swings([0, 0.5, 0.5, 0, 0.1, 0.6, 0.9]), swings([0, 0.3, 0.6]), swings([1, 0.5, 0.9])]; c.known = out.known.join() === "10,0,2,0,1";
    for (const top of [2.2, 2.6, 3, 4]) { let bad = 0, n = 0, wide = 0; for (const pitch of [0.15, 0.3, 0.45]) for (let d = 0.5; d <= 3; d += 0.05) { still(); world([[0, top, -1.5 - d, 8, top, 3]]); at(0, 0, 0); settle(pitch); const v = []; let lo = 9, hi = -9; down("guard");
      frames(6, Object.assign((i) => { const k = ((i / 18) | 0) % 2; up(k ? "back" : "fwd"); down(k ? "fwd" : "back"); }, { after: (i) => { if (i > 60) { v.push(pit()); lo = Math.min(lo, p.z); hi = Math.max(hi, p.z); } } })); n++; wide = Math.max(wide, hi - lo); if (swings(v) > 2) bad++; } out["beside " + top] = [bad, n, +wide.toFixed(2)]; c["beside " + top] = bad <= { 2.2: 32, 2.6: 6, 3: 1, 4: 1 }[top] && near(wide, 0.5, 0.05); }
    const r = seeds(78); let total = 0, secs = 0; for (let j = 0; j < 100; j++) { const list = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a || b) { const t = 0.6 + r() * 4.5; list.push([a * 4.6 + r() - 0.5, t, b * 4.6 + r() - 0.5, 2 + r() * 2, r() < 0.5 ? t : 0.5, 2 + r() * 2]); }
      still(); world(list); at(0, 0, 0, r() * 6.28); settle(0.15 + r() * 0.3); const v = []; frames(8, Object.assign((i) => { if (i % 50 === 0) { still(); down(r() < 0.5 ? "fwd" : ["back", "left", "right"][(r() * 3) | 0]); if (r() < 0.5) down("sprint"); if (r() < 0.5) tap("jump"); } cam.yaw += 0.012 * Math.sin(i / 50); }, { after: () => v.push(pit()) })); total += swings(v); secs += 8; }
    still(); out.tidy = +((total / secs) * 60).toFixed(1); c["tidy worlds"] = out.tidy <= 7.8;
    return all(c, out);`),
  step("catching a ledge with a platform behind", `
    const c = {}, out = {}; let hung = 0, n = 0;
    for (const room of [1, 1.5, 2, 2.5]) { const o1 = (out[room] = {}); for (const high of [2.2, 2.5, 2.8]) for (const back of [1.6, 2, 2.5, 3]) for (const pitch of [0, 0.3, 0.6, 0.9]) for (const thick of [0.5, back]) {
      still(); world([[0, high, 3, 3, high, 3], [0, back, -room, 3, thick, 3]]); at(0, 0, 1.04); settle(pitch); down("fwd"); let h = 0; const o = watch(2.5, (i) => { if (i === 5) tap("jump"); if (p.hang && !h) { h = 1; still(); } if (i === 100) down("fwd"); }), k = [room, high, back, pitch, thick].join(" ");
      note(o1, o, k); n++; hung += h; if (!(smooth(o) && !o.off && p.y === high)) c[k] = said(o) + " y " + p.y;
    } }
    c.hung = hung === n; return all(c, out);`),
  step("a slab goes over a player who stands", `
    const c = {}, out = {};
    for (const under of [2, 2.4, 3, 4]) { const o1 = (out[under] = {}); for (const ax of ["x", "z"]) for (const per of [2, 4, 8]) for (const pitch of [0, 0.3, 0.6, 0.9]) {
      still(); world([[0, under + 0.4, 0, 5, 0.4, 5, { ax, amp: 6, per }]]); at(0, 0, 0, 0.3); settle(pitch); const o = watch(8), k = [under, ax, per, pitch].join(" "); note(o1, o, k); if (!(smooth(o) && o.least >= 1.5 && !o.off)) c[k] = said(o);
    } }
    return all(c, out);`),
  step("running through tidy worlds", `
    // blocks 2 to 4 m wide with gaps of 2 to 5 m, tops 0.5 to 6 m, run, jumped and caught through, at 60 and at 30 frames a second
    const c = {}, out = {}; let hung = 0;
    for (const hz of [60, 30]) { const o1 = (out[hz] = {}), r = seeds(78); for (let j = 0; j < 60; j++) { const size = () => 2 + r() * 2, hole = () => 2 + r() * 3, list = []; for (let a = -18; a < 18; ) { const wx = size(); for (let b = -18; b < 18; ) { const wz = size(), t = 0.5 + r() * 5.5; list.push([a + wx / 2, t, b + wz / 2, wx, r() < 0.5 ? t : 0.5, wz]); b += wz + hole(); } a += wx + hole(); }
      still(); world(list); let x = 0, z = 0; for (let i = 0; i < 99 && !DF.roomAt(w, x, z, 0, 0.5, 1.8); i++) { x = r() * 12 - 6; z = r() * 12 - 6; } const on = list[(r() * list.length) | 0]; if (r() < 0.4) at(on[0], on[1], on[2], r() * 6.28); else at(x, 0, z, r() * 6.28); settle(r() * 1.1); let h = 0;
      const o = watch(7, (i) => { if (i % Math.round(0.8 * hz) === 0) { still(); if (r() < 0.5) down("sprint"); down(r() < 0.5 ? "fwd" : ["back", "left", "right"][(r() * 3) | 0]); if (r() < 0.6) tap("jump"); } if (p.hang) h = 1; cam.yaw += (0.6 / hz) * Math.sin(i / hz); }, hz);
      hung += h; note(o1, o, j); if (!((hz === 60 ? smooth(o) : o.move <= 2 && !o.late) && !o.off && o.least >= 2.19)) c[hz + " " + j] = said(o); } }
    c.hung = hung > 10; return all(c, { ...out, hung });`),
  step("look about under a slab", `
    // standing under one, the player's own look down and up, slow and fast, never takes the camera in to them, into the slab or into the floor
    const c = {}, out = {};
    for (const under of [2.2, 2.6, 3.5]) for (const n of [4, 12, 60]) { still(); world([[0, under + 0.4, 0, 8, 0.4, 8]]); at(0, 0, 0); settle(0); let least = 99, low = 99, g = 99, down1 = 0; const look = { after: () => { least = Math.min(least, cam.cd); low = Math.min(low, cam.y); g = Math.min(g, gap()); } };
      for (const to of [1.1, 0, 1.1, -0.2]) { const from = cam.pitch; frames(n / 60, Object.assign((i) => { DF.mouse.dy += (to - from) / n / (cam.sens * DF.OPT.sens); }, look)); frames(0.5, Object.assign(() => {}, look)); if (Math.abs(cam.pitch - to) > 0.01) down1++; }
      const k = under + " in " + n; out[k + " "] = [least, low, g, down1].map((q) => +q.toFixed(2)).join(" "); c[k] = least > 3 && low > 0.3 && g >= 0.3 && !down1; }
    return all(c, out);`),
  step("the view comes to rest", `
    // within 1 s of the player's stopping, under and just outside a low slab and among blocks set at random: then it does not move, nor swing between two views
    const c = {}, r = seeds(7), rest = (k) => { still(); frames(2, () => Math.hypot(p.vx, p.vz) > 0.01 || p.air || p.hang); frames(1); let was = [cam.x, cam.y, cam.z], sum = 0; frames(1, Object.assign(() => {}, { after: () => { sum += Math.hypot(cam.x - was[0], cam.y - was[1], cam.z - was[2]); was = [cam.x, cam.y, cam.z]; } })); if (!(sum <= 0.05 && (p.hang || gap() >= 0.3))) c[k] = [sum, gap()]; };
    for (const under of [2.2, 2.6, 3]) for (const pitch of [0, 0.3, 0.6, 0.9]) for (const key of ["fwd", "back"]) for (let j = 0; j < 12; j++) { still(); world([[0, under + 0.4, 0, 8, 0.4, 8]]); at(0, 0, (key === "fwd" ? -1 : 1) * 5.5); settle(pitch); down(key); frames(0.1 + j * 0.06); rest([under, pitch, key, j].join(" ")); }
    for (let j = 0; j < 40; j++) { still(); world(Array.from({ length: 25 }, () => [r() * 24 - 12, 0.6 + r() * 6, r() * 24 - 12, 1 + r() * 5, 0.3 + r() * 1.2, 1 + r() * 5])); at(r() * 20 - 10, 0, r() * 20 - 10, r() * 6.28); settle(r() * 1.3 - 0.2); for (let i = 0; i < 3; i++) { still(); down(["fwd", "back", "left", "right"][(r() * 4) | 0]); if (r() < 0.5) down("sprint"); if (r() < 0.4) tap("jump"); frames(0.8); } rest(j); }
    return all(c);`),
  step("the player shows through a block", `
    // while the camera is on its way past one, in it or at rest behind the top of one, at least a quarter of the player's pixels show; with the rule off far
    // fewer do. The ground they stand on is never thinned, and only a world with blocks in it draws with the see-through program.
    const c = {}, out = {}, go = (k, list, z, pitch, keys, secs, jump) => { still(); world(list); at(0, 0, z); settle(pitch); for (const q of keys) down(q); let least = 1, n = 0, inside = 0; frames(secs, Object.assign((i) => { if (jump && i === 5) tap("jump"); }, { after: () => { if (gap() < 0) inside++; if (!onLine()) return; const v = share(); n++; least = Math.min(least, v); } })); still(); out[k] = { least: +least.toFixed(2), n, inside }; c[k] = n > 5 && least >= 0.25; };
    go("backing up to a 2 m block", [[0, 2, -4, 6, 2, 3]], 0, 0.2, ["back"], 1); go("backing under a slab", [[0, 2.6, -5, 8, 0.4, 6]], 0, 0.6, ["back"], 1.5); go("a ledge caught", [[0, 2.6, 3, 3, 2.6, 3], [0, 3, -1.5, 4, 3, 3]], 1.04, 0.3, ["fwd"], 0.8, true);
    c.inside = Object.values(out).some((q) => q.inside > 0);
    // and with a wall at the back, all the way round
    for (const k in WALLS) { still(); world(WALLS[k]); at(0, 0, 0); settle(0.3); const seen = () => (onScreen() ? share() : 0); let least = seen(); for (let i = 0; i < 24; i++) { frames(0.25, () => { cam.yaw += Math.PI / 180; }); least = Math.min(least, seen()); } out[k] = +least.toFixed(2); c[k] = least >= 0.25; }
    world([[0, 2, -2.2, 6, 2, 3]]); at(0, 0, 0); settle(0.2); const on = share(); R.seeOff = true; const off = share(); R.seeOff = false; out.rule = [on, off]; c.rule = on > 0.25 && off < on - 0.2; c.seeing = R.seeing;
    // the same frame with the rule on and off: nothing is thinned on a wide top under the player
    const shot = () => { DF.render(); const q = document.querySelector("canvas"), v = document.createElement("canvas"); v.width = q.width; v.height = q.height; const x = v.getContext("2d"); x.drawImage(q, 0, 0); return x.getImageData(0, 0, v.width, v.height).data; };
    world([[0, 2, 0, 20, 2, 20]]); at(0, 2, 0); for (const pitch of [0, 0.3, 0.9]) { settle(pitch); G.parts = []; const a = shot(); R.seeOff = true; const b = shot(); R.seeOff = false; c["ground " + pitch] = a.every((v, i) => v === b[i]); }
    world([]); c.plain = R.seeing === false; return all(c, out);`),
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
