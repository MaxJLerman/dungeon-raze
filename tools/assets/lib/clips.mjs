// Clips carried onto the house skeleton (docs/notes/characters.md, "Clips").
// A source's bind pose is read from its skin's inverse bind matrices, never
// from its nodes. Rotations are quaternions [x, y, z, w]; a pose's world is the
// skeleton's own space, from its root joint down, with nothing above it.
import { qmul, qconj, qrot, qaxis, qangle, rotOf, posOf, sub, cross } from "./mat.mjs";
import { FINGER, skinJoints } from "./skeleton.mjs";

export const FPS = 30;

const qn = (q) => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
const qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
// glTF's LINEAR for rotations, the short way round
function slerp(a, b, u) {
  let d = qdot(a, b);
  if (d < 0) (b = b.map((x) => -x)), (d = -d);
  if (d > 0.9995) return qn(a.map((x, k) => x + (b[k] - x) * u));
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - u) * th) / s, wb = Math.sin(u * th) / s;
  return a.map((x, k) => wa * x + wb * b[k]);
}
const ID = [0, 0, 0, 1];
const lerp3 = (a, b, u) => a.map((x, k) => x + (b[k] - x) * u);

// One channel's value at time t: held before the first key and after the last;
// STEP holds the key before t, LINEAR blends to the next. Given a period P, the
// first key comes again at times[0] + P, so after the last key the channel
// runs on to it (a loop that wraps).
function sampler(times, out, n, interp, rot) {
  const key = (k) => Array.from(out.subarray(k * n, k * n + n));
  return (t, P) => {
    const last = times.length - 1;
    if (t <= times[0]) return key(0);
    if (P && t > times[last]) {
      const again = times[0] + P;
      if (t >= again) return key(0);
      if (interp === "STEP") return key(last);
      const u = (t - times[last]) / (again - times[last]);
      return rot ? slerp(key(last), key(0), u) : lerp3(key(last), key(0), u);
    }
    if (t >= times[last]) return key(last);
    let k = 0;
    while (times[k + 1] <= t) k++;
    if (interp === "STEP") return key(k);
    const u = (t - times[k]) / (times[k + 1] - times[k]);
    return rot ? slerp(key(k), key(k + 1), u) : lerp3(key(k), key(k + 1), u);
  };
}

// A source file's skeleton and clips. `bind` is each skin joint's bind rotation
// and position (from the inverse bind matrices); `rest` its node's; `clips` maps
// an animation's name to { dur, step, at(t, P), wrapGap(P) }: at(t, P) gives every
// joint's local { r, t } (its node's where no channel drives it), wrapping with
// period P when given; `step` is the source's frame (its closest keys). Scale
// channels are not read.
export function sourceRig(doc) {
  const { json } = doc, sj = skinJoints(doc);
  const parentNode = new Map();
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => parentNode.set(c, i)));
  const root = sj.findIndex((j) => j.parent < 0);
  if (sj.some((j, i) => j.parent < 0 && i !== root)) throw new Error(doc.name + ": more than one root joint");
  // the skin's bind space is the root joint's parent's: nothing above the root may move it
  for (let n = parentNode.get(sj[root].node); n !== undefined; n = parentNode.get(n)) {
    const nd = json.nodes[n], still = (v, one) => !v || v.every((x, k) => Math.abs(x - one[k]) < 1e-6);
    if (nd.matrix || !still(nd.translation, [0, 0, 0]) || !still(nd.rotation, ID) || !still(nd.scale, [1, 1, 1]))
      throw new Error(doc.name + ": node " + (nd.name || n) + " above the root joint carries a transform");
  }
  const names = sj.map((j) => j.name);
  const bind = sj.map((j) => ({ r: rotOf(j.bind), t: posOf(j.bind) }));
  const rest = sj.map((j) => ({ r: json.nodes[j.node].rotation || ID, t: json.nodes[j.node].translation || [0, 0, 0] }));
  const joint = new Map(sj.map((j, i) => [j.node, i]));
  const clips = new Map();
  for (const an of json.animations || []) {
    const ch = [];
    let start = Infinity, end = -Infinity;
    for (const c of an.channels) {
      const s = an.samplers[c.sampler], path = c.target.path, j = joint.get(c.target.node);
      if (j === undefined || (path !== "rotation" && path !== "translation")) continue;
      if (s.interpolation && s.interpolation !== "LINEAR" && s.interpolation !== "STEP")
        throw new Error(doc.name + " " + an.name + ": " + s.interpolation + " interpolation");
      const times = doc.acc(s.input).data, out = doc.acc(s.output);
      (start = Math.min(start, times[0])), (end = Math.max(end, times[times.length - 1]));
      ch.push({ j, path, times, out, at: sampler(times, out.data, out.size, s.interpolation || "LINEAR", path === "rotation") });
    }
    let step = Infinity;
    for (const c of ch) for (let k = 1; k < c.times.length; k++) if (c.times[k] - c.times[k - 1] > 1e-6) step = Math.min(step, c.times[k] - c.times[k - 1]);
    clips.set(an.name, {
      start, dur: end - start, step,
      at(t, P) {
        const l = rest.map((x) => ({ r: x.r, t: x.t }));
        for (const c of ch) l[c.j][c.path === "rotation" ? "r" : "t"] = c.at(start + t, P);
        return l;
      },
      // Is the way from the last key round to the first, a period P on, one
      // ordinary step? For each channel, the gap's rate (degrees, or mm, a
      // second) against the steps either side of it; the worst channel's
      // ratio to the nearer bound, where 0.25 to 1.25 of the slower and faster
      // neighbour is ordinary (within 0.01 degree or mm).
      wrapGap(P) {
        let worst = { ratio: 0, what: "-" };
        for (const c of ch) {
          const n = c.times.length, z = c.out.size;
          if (n < 2) continue;
          const v = (k) => Array.from(c.out.data.subarray(k * z, k * z + z));
          const d = c.path === "rotation" ? (a, b) => qangle(qn(a), qn(b)) : (a, b) => Math.hypot(...a.map((x, k) => (x - b[k]) * 1000));
          const dt = c.times[0] + P - c.times[n - 1], gap = d(v(n - 1), v(0));
          const rates = [d(v(n - 2), v(n - 1)) / (c.times[n - 1] - c.times[n - 2]), d(v(0), v(1)) / (c.times[1] - c.times[0])];
          const lo = 0.25 * Math.min(...rates) * dt - 0.01, hi = 1.25 * Math.max(...rates) * dt + 0.01;
          const ratio = gap > hi ? gap / hi : gap < lo ? lo / Math.max(gap, 1e-9) : 0;
          if (ratio > worst.ratio) worst = { ratio, what: names[c.j] + " " + c.path + ": " + gap.toFixed(3) + " outside " + Math.max(0, lo).toFixed(3) + " to " + hi.toFixed(3) };
        }
        return worst;
      },
    });
  }
  const pelvis = names.indexOf("pelvis");
  return { name: doc.name, names, parent: sj.map((j) => j.parent), root, bind, rest, clips, pelvis, hip: bind[pelvis].t[1] };
}

// The house as a clip target: the house skeleton (names, parents, bind world
// rotations) with a body's bind locals (`sk`, the Tanker's), the fist, and the
// pelvis's rest height the clips are written for.
export function houseRig(house, sk, fist) {
  const pelvis = house.names.indexOf("pelvis");
  if (house.parent[pelvis] !== 0 || house.parent[0] !== -1) throw new Error("house: pelvis is not the root's child");
  return { names: house.names, parent: house.parent, bindWorld: sk.bind, local: sk.local, fist, pelvis, hip: sk.bind[pelvis].t[1] };
}

// World rotations and positions of a source posed by locals, parents first.
function sourceWorld(src, local) {
  const w = [];
  const get = (i) => {
    if (w[i]) return w[i];
    const p = src.parent[i], l = local[i];
    if (p < 0) return (w[i] = { r: qn(l.r), p: l.t.slice() });
    const pw = get(p), pr = qrot(pw.r, l.t);
    return (w[i] = { r: qn(qmul(pw.r, l.r)), p: [pw.p[0] + pr[0], pw.p[1] + pr[1], pw.p[2] + pr[2]] });
  };
  src.names.forEach((_, i) => get(i));
  return w;
}

// The carry: a source clip as { fps, frames, rot, hip } on the house joints,
// sampled at 30 fps over [from, to] (default the whole clip; with `wrap`, the
// clip and one source step more, which ends on its first key again). rot is frames x
// joints x 4, local rotations; hip is frames x 3, the pelvis node's local
// translation (rest plus the source's travel, scaled to the house's hip).
// For each joint, parents first: world = source world x inverse(source bind) x
// house bind; local = inverse(parent's world) x world. The root keeps its bind
// and fingers hold the fist; a house joint the source lacks keeps its bind
// local. `bind: false` leaves the correction out (Step 4's proof that it fails).
export function carry(src, clipName, house, { from = 0, to, bind = true, wrap = false } = {}) {
  const clip = src.clips.get(clipName);
  if (!clip) throw new Error(src.name + ": no clip " + clipName);
  const period = wrap ? clip.dur + clip.step : 0, len = wrap ? period : clip.dur;
  if (to === undefined) to = len;
  if (!(from >= 0 && to <= len + 1e-6 && to >= from)) throw new Error(src.name + " " + clipName + ": a cut outside the clip");
  const frames = Math.round((to - from) * FPS) + 1, nh = house.names.length;
  const lower = new Map(src.names.map((n, i) => [n.toLowerCase(), i]));
  const match = house.names.map((n) => lower.get(n.toLowerCase()));
  const k = house.hip / src.hip;
  const rot = new Float64Array(frames * nh * 4), hip = new Float64Array(frames * 3);
  for (let f = 0; f < frames; f++) {
    const t = frames > 1 ? from + ((to - from) * f) / (frames - 1) : from;
    const sw = sourceWorld(src, clip.at(t, period));
    const W = [];
    house.names.forEach((n, h) => {
      const p = house.parent[h], s = match[h];
      let local;
      if (p < 0) (local = house.local[h].r), (W[h] = house.bindWorld[h].r);
      else if (FINGER.test(n) || s === undefined) (local = FINGER.test(n) ? house.fist[h].r : house.local[h].r), (W[h] = qmul(W[p], local));
      else {
        W[h] = bind ? qmul(qmul(sw[s].r, qconj(src.bind[s].r)), house.bindWorld[h].r) : sw[s].r;
        local = qmul(qconj(W[p]), W[h]);
      }
      rot.set(qn(local), (f * nh + h) * 4);
    });
    // the pelvis: the source's travel from its bind position, scaled, put in the root's frame
    const travel = sub(sw[src.pelvis].p, src.bind[src.pelvis].t).map((x) => x * k);
    const P = house.bindWorld[house.pelvis].t.map((x, c) => x + travel[c]);
    hip.set(qrot(qconj(W[0]), sub(P, house.bindWorld[0].t)), f * 3);
  }
  return steady({ fps: FPS, frames, rot, hip });
}

// Each joint's rotation kept on one side (q and -q are the same turn) so that
// LINEAR blends between neighbouring frames go the short way; frame 0 has w >= 0.
function steady(clip) {
  const nh = clip.rot.length / clip.frames / 4;
  for (let h = 0; h < nh; h++)
    for (let f = 0; f < clip.frames; f++) {
      const o = (f * nh + h) * 4, prev = f ? o - nh * 4 : -1;
      const flip = prev < 0 ? clip.rot[o + 3] < 0 : qdot(clip.rot.subarray(o, o + 4), clip.rot.subarray(prev, prev + 4)) < 0;
      if (flip) for (let c = 0; c < 4; c++) clip.rot[o + c] = -clip.rot[o + c];
    }
  return clip;
}

const frameQ = (clip, f, h, nh) => Array.from(clip.rot.subarray((f * nh + h) * 4, (f * nh + h) * 4 + 4));

// Parts played one after another. When a part starts where the one before
// ends (every joint within a degree and the pelvis within 1 cm) the shared
// frame is kept once; otherwise the next part follows a frame later.
export function join(parts) {
  const nh = parts[0].rot.length / parts[0].frames / 4;
  const keep = parts.map((c, i) => {
    if (!i) return 0;
    const a = parts[i - 1], fa = a.frames - 1;
    let turn = 0;
    for (let h = 0; h < nh; h++) turn = Math.max(turn, qangle(frameQ(a, fa, h, nh), frameQ(c, 0, h, nh)));
    const move = Math.hypot(...[0, 1, 2].map((k) => a.hip[fa * 3 + k] - c.hip[k]));
    return turn < 1 && move < 0.01 ? 1 : 0;
  });
  const frames = parts.reduce((s, c, i) => s + c.frames - keep[i], 0);
  const rot = new Float64Array(frames * nh * 4), hip = new Float64Array(frames * 3);
  let at = 0;
  parts.forEach((c, i) => {
    rot.set(c.rot.subarray(keep[i] * nh * 4), at * nh * 4);
    hip.set(c.hip.subarray(keep[i] * 3), at * 3);
    at += c.frames - keep[i];
  });
  return { ...steady({ fps: FPS, frames, rot, hip }), seams: keep };
}

// Left for right: each joint takes its twin's turn from bind, reflected in the
// body's middle plane (X = 0); the pelvis's travel is reflected too.
export function mirror(clip, house) {
  const nh = house.names.length, twin = house.names.map((n) => {
    const m = /_(l|r)$/.exec(n);
    return m ? house.names.indexOf(n.slice(0, -1) + (m[1] === "l" ? "r" : "l")) : house.names.indexOf(n);
  });
  const rot = new Float64Array(clip.rot.length), hip = new Float64Array(clip.hip.length);
  for (let f = 0; f < clip.frames; f++) {
    const W = [], M = [];
    house.names.forEach((_, h) => {
      const p = house.parent[h], l = frameQ(clip, f, h, nh);
      W[h] = p < 0 ? l : qmul(W[p], l);
    });
    house.names.forEach((n, h) => {
      const p = house.parent[h];
      let local;
      if (p < 0 || FINGER.test(n)) (local = frameQ(clip, f, h, nh)), (M[h] = p < 0 ? local : qmul(M[p], local));
      else {
        const d = qmul(W[twin[h]], qconj(house.bindWorld[twin[h]].r)); // the twin's turn from its bind, in world
        M[h] = qmul([d[0], -d[1], -d[2], d[3]], house.bindWorld[h].r);
        local = qmul(qconj(M[p]), M[h]);
      }
      rot.set(qn(local), (f * nh + h) * 4);
    });
    const r0 = house.bindWorld[0], hp = Array.from(clip.hip.subarray(f * 3, f * 3 + 3));
    const P = qrot(r0.r, hp).map((x, c) => x + r0.t[c]), rest = house.bindWorld[house.pelvis].t;
    const mP = [rest[0] - (P[0] - rest[0]), P[1], P[2]];
    hip.set(qrot(qconj(r0.r), sub(mP, r0.t)), f * 3);
  }
  return steady({ fps: FPS, frames: clip.frames, rot, hip });
}

// A loop's last frame made its first: the difference (per joint, and the
// pelvis's) is spread over the last few frames, growing to all of it at the
// last, which is then set to the first exactly. Returns the gap it closed: the
// worst joint's angle (`turn`, degrees), the largest quaternion component apart
// (`comp`) and the pelvis's distance (`move`, m).
export function closeLoop(clip, nh) {
  const F = clip.frames, n = Math.min(F - 1, 6);
  let turn = 0, worst = "", comp = 0;
  for (let h = 0; h < nh; h++) {
    const a = frameQ(clip, F - 1, h, nh), b = frameQ(clip, 0, h, nh), g = qangle(a, b);
    if (g > turn) (turn = g), (worst = h);
    // as the test measures it: the largest component apart, q and -q the same
    comp = Math.max(comp, Math.min(...[1, -1].map((sg) => Math.max(...a.map((x, k) => Math.abs(x - sg * b[k]))))));
    const delta = qmul(qconj(a), b);
    for (let i = 1; i <= n; i++) {
      const f = F - 1 - n + i;
      clip.rot.set(qn(qmul(frameQ(clip, f, h, nh), slerp(ID, delta, i / n))), (f * nh + h) * 4);
    }
  }
  const gap = [0, 1, 2].map((k) => clip.hip[k] - clip.hip[(F - 1) * 3 + k]);
  for (let i = 1; i <= n; i++) for (let k = 0; k < 3; k++) clip.hip[(F - 1 - n + i) * 3 + k] += (gap[k] * i) / n;
  clip.rot.set(clip.rot.subarray(0, nh * 4), (F - 1) * nh * 4);
  clip.hip.set(clip.hip.subarray(0, 3), (F - 1) * 3);
  steady(clip);
  return { turn, worst, comp, move: Math.hypot(...gap), over: n };
}

// `stand`: the house bind pose with each upper arm turned by the shortest
// rotation that lays upperarm -> lowerarm along -Y, each thigh likewise along
// thigh -> calf, and the fingers in the fist. One frame.
export function stand(house) {
  const nh = house.names.length, at = (n) => house.bindWorld[house.names.indexOf(n)];
  const rot = new Float64Array(nh * 4);
  house.names.forEach((n, h) => rot.set(FINGER.test(n) ? house.fist[h].r : house.local[h].r, h * 4));
  for (const [a, b] of [["upperarm", "lowerarm"], ["thigh", "calf"]])
    for (const s of ["l", "r"]) {
      const h = house.names.indexOf(a + "_" + s), p = house.parent[h];
      const d = sub(at(b + "_" + s).t, at(a + "_" + s).t), l = Math.hypot(...d), dn = d.map((x) => x / l);
      const axis = cross(dn, [0, -1, 0]), ang = Math.acos(Math.max(-1, Math.min(1, -dn[1])));
      const R = Math.hypot(...axis) > 1e-9 ? qaxis(axis, ang) : ID;
      rot.set(qn(qmul(qconj(house.bindWorld[p].r), qmul(R, house.bindWorld[h].r))), h * 4);
    }
  return steady({ fps: FPS, frames: 1, rot, hip: Float64Array.from(house.local[house.pelvis].t) });
}
