// The clip player (frontend/src/07h_clip.js, docs/notes/characters.md "The clip player"): quaternions, a clip
// sampled at a time, the time of a move, pose blends and masks, and a pose turned into the matrices
// the skinned draw wants. Pure functions: the file is evaluated in Node after frontend/src/01_math.js.
// Run with: node frontend/tests/t49-clip.mjs
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = (f) => fs.readFileSync(ROOT + "src/" + f, "utf8");
const { M4, Quat, clipSample, clipTime, poseBlend, poseMask, poseMats } = new Function(
  src("01_math.js") + "\n" + src("07h_clip.js") + "\nreturn { M4, Quat, clipSample, clipTime, poseBlend, poseMask, poseMats };",
)();

let failed = 0;
const check = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) failed++;
};
const nears = (a, b, tol = 1e-4) => a.length === b.length && Array.from(a).every((v, i) => Math.abs(v - b[i]) <= tol);
const finite = (a) => Array.from(a).every(Number.isFinite);

// ---- Quat ----
{
  const q = Quat.fromEuler([0, 0, 0, 0], 0.3, -0.7, 1.1);
  const a = Quat.toMat(new Float32Array(16), q, [0, 0, 0], [1, 1, 1]);
  const b = M4.trs(new Float32Array(16), 0, 0, 0, 0.3, -0.7, 1.1, 1, 1, 1);
  const rot = (m) => [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => m[i]);
  check("fromEuler gives the rotation M4.trs builds from the same angles", nears(rot(a), rot(b), 1e-6));
  const t = Quat.toMat(new Float32Array(16), [0, 0, 0, 1], [1, 2, 3], [2, 3, 4]);
  check("toMat: translation in 12 to 14, scale on the columns", nears(t, [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 1, 2, 3, 1]));
  const s = Math.SQRT1_2,
    y90 = [0, s, 0, s],
    z90 = [0, 0, s, s];
  // Hamilton product, b applied first: Rz(90) after Ry(90) sends +X to +Y to... check on a point
  const m = Quat.toMat(new Float32Array(16), Quat.mul([0, 0, 0, 0], z90, y90), [0, 0, 0], [1, 1, 1]);
  // Ry90 takes (1,0,0) to (0,0,-1); Rz90 leaves Z alone
  check("mul applies b first", nears([m[0], m[1], m[2]], [0, 0, -1]));
  const i = Quat.inv([0, 0, 0, 0], y90);
  check("inv of 90 degrees about Y is -90 about Y", nears(i, [0, -s, 0, s]));
  const n = Quat.nlerp([0, 0, 0, 0], [0, 0, 0, 1], [0, -s, 0, -s], 0.5);
  check("nlerp takes the short way round", nears(n, [0, 0.38268, 0, 0.92388]));
  const al = [0, 0, 0, 1];
  Quat.nlerp(al, al, y90, 0.5);
  check("nlerp may write over its first input", nears(al, [0, 0.38268, 0, 0.92388]));
}

// ---- clipSample ----
const s2 = Math.SQRT1_2;
// 2 joints, 3 frames, 30 fps: joint 0 turns about Y by 0, 90, 180 degrees, joint 1 stays
const clip = {
  fps: 30,
  frames: 3,
  dur: 2 / 30,
  rot: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, s2, 0, s2, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1]),
  hip: Float32Array.from([0, 0, 0, 0, 1, 0, 0, 2, 0]),
};
{
  const rot = new Float32Array(8),
    hip = new Float32Array(3);
  const at = (t, loop) => (clipSample(clip, t, loop, rot, hip), [Array.from(rot), Array.from(hip)]);
  let [r, h] = at(1 / 60, false);
  check("t = 1/60: joint 0 is 45 degrees about Y", nears(r.slice(0, 4), [0, 0.38268, 0, 0.92388]));
  check("t = 1/60: joint 1 stays at rest and the hip is halfway", nears(r.slice(4), [0, 0, 0, 1]) && nears(h, [0, 0.5, 0]));
  [r] = at(-1, false);
  check("t = -1 is frame 0", nears(r.slice(0, 4), [0, 0, 0, 1]));
  [r, h] = at(99, false);
  check("t = 99 without loop is frame 2", nears(r.slice(0, 4), [0, 1, 0, 0]) && nears(h, [0, 2, 0]));
  const a = at(clip.dur + 1 / 60, true)[0],
    b = at(1 / 60, true)[0];
  check("with loop, dur + 1/60 equals 1/60", nears(a, b));
  [r] = at(NaN, false);
  check("t = NaN is frame 0", nears(r.slice(0, 4), [0, 0, 0, 1]));
  [r] = at(NaN, true);
  check("t = NaN with loop is frame 0", nears(r.slice(0, 4), [0, 0, 0, 1]));
  [r, h] = at(Infinity, true);
  check("an infinity on a loop reads as 0", nears(r.slice(0, 4), [0, 0, 0, 1]) && nears(h, [0, 0, 0]));
  [r, h] = at(-Infinity, true);
  check("-Infinity on a loop reads as 0", nears(r.slice(0, 4), [0, 0, 0, 1]) && nears(h, [0, 0, 0]));
  [r, h] = at(Infinity, false);
  check("+Infinity without loop is the last frame", nears(r.slice(0, 4), [0, 1, 0, 0]) && nears(h, [0, 2, 0]));
  [r, h] = at(-Infinity, false);
  check("-Infinity without loop is the first frame", nears(r.slice(0, 4), [0, 0, 0, 1]) && nears(h, [0, 0, 0]));
  [r, h] = at(-1e9, true);
  check("a very negative t with loop is a finite pose", finite(r) && finite(h));
  [r, h] = at(clip.dur, true);
  check("a looped t exactly at dur is frame 0", nears(r.slice(0, 4), [0, 0, 0, 1]) && nears(h, [0, 0, 0]));
  [r, h] = at(2 * clip.dur, true);
  check("a looped t exactly at 2 x dur is frame 0", nears(r.slice(0, 4), [0, 0, 0, 1]) && nears(h, [0, 0, 0]));
  // the wrap of these comes out a rounding error below 0: it must not read before the first frame
  for (const t of [0.19999999999999998, -127.4]) {
    [r, h] = at(t, true);
    const ok = finite(r) && finite(h) && h[1] >= 0 && h[1] <= 2 && Math.abs(Math.hypot(r[0], r[1], r[2], r[3]) - 1) < 1e-5;
    check("a looped t of " + t + " (its wrap is a rounding error below 0) is a finite pose in range", ok);
  }
}
{
  // a clip with no hip fills the hip with zeros
  const rot = new Float32Array(8),
    hip = Float32Array.from([9, 9, 9]);
  clipSample({ ...clip, hip: null }, 1 / 60, false, rot, hip);
  check("a clip with no hip gives a zero hip", nears(hip, [0, 0, 0]));
  hip.fill(9);
  clipSample({ ...clip, hip: new Float32Array(0) }, 1 / 60, false, rot, hip);
  check("a clip with an empty hip gives a zero hip", nears(hip, [0, 0, 0]));
  // a clip of one frame: fps 30 and dur 0
  const one = { fps: 30, frames: 1, dur: 0, rot: Float32Array.from([0, 0, 0, 1, 0, s2, 0, s2]), hip: Float32Array.from([0, 0.25, 0]) };
  const rot1 = new Float32Array(8);
  const hip1 = new Float32Array(3);
  let ok = true;
  for (const [t, loop] of [[0, false], [3, false], [0, true], [3, true], [-2, true], [NaN, true]]) {
    clipSample(one, t, loop, rot1, hip1);
    ok = ok && nears(rot1, one.rot) && nears(hip1, [0, 0.25, 0]) && finite(rot1) && finite(hip1);
  }
  check("a one-frame clip at t = 0, 3 and with loop gives frame 0, every number finite", ok);
}

// ---- a looped t accumulated in 1/60 steps, and the multiples of dur nudged by an ulp ----
{
  const mk = (dur) => {
    const frames = 3,
      fps = 2 / dur;
    return { fps, frames, dur, rot: clip.rot, hip: clip.hip };
  };
  const nudge = (x, up) => {
    const f = new Float64Array([x]),
      u = new BigInt64Array(f.buffer);
    u[0] += (x > 0) === up ? 1n : -1n;
    return f[0];
  };
  for (const dur of [2 / 30, 1.3333]) {
    const c = mk(dur),
      rot = new Float32Array(8),
      hip = new Float32Array(3);
    let bad = 0,
      n = 0;
    const one = (t) => {
      n++;
      clipSample(c, t, true, rot, hip);
      const unit = [0, 4].every((o) => Math.abs(Math.hypot(rot[o], rot[o + 1], rot[o + 2], rot[o + 3]) - 1) < 1e-5);
      if (!(finite(rot) && finite(hip) && unit && hip[1] >= 0 && hip[1] <= 2 && hip[0] === 0 && hip[2] === 0)) bad++;
    };
    for (let i = 0, t = 0; i < 100000; i++, t += 1 / 60) one(t);
    for (let m = 0; m <= 1000; m++) {
      const x = m * dur;
      one(x);
      one(nudge(x, false));
      one(nudge(x, true));
      if (m) one(-x), one(nudge(-x, false)), one(nudge(-x, true));
    }
    check("dur " + dur.toFixed(4) + ": " + n + " looped times all give a unit rot and a hip inside the clip's range", bad === 0);
  }
}

// ---- clipTime ----
{
  const marks = [0.2, 0.5, 1.4];
  const want = [[0, 0.2], [0.08, 0.35], [0.16, 0.5], [0.37, 0.95], [0.58, 1.4], [5, 1.4]];
  const got = want.map(([t]) => clipTime(marks, 0.16, 0.1, 0.32, t));
  check("clipTime on the hand-worked points", nears(got, want.map((w) => w[1])));
  check("clipTime with wind 0: 0 gives the hit", Math.abs(clipTime(marks, 0, 0.1, 0.32, 0) - 0.5) < 1e-4);
  const odd = [NaN, -1, 0, 1e9, Infinity, -Infinity].flatMap((t) => [clipTime(marks, 0.16, 0.1, 0.32, t), clipTime(marks, 0, 0.1, 0.32, t), clipTime(marks, 0.16, 0, 0, t)]);
  check("clipTime is finite and inside [start, end] for any t", finite(odd) && odd.every((v) => v >= 0.2 - 1e-9 && v <= 1.4 + 1e-9));
}

// ---- poseBlend, poseMask ----
{
  const id = [0, 0, 0, 1, 0, 0, 0, 1],
    y90 = [0, s2, 0, s2, 0, s2, 0, s2],
    neg = y90.map((v) => -v);
  const o = new Float32Array(8);
  poseBlend(o, id, y90, 0.5);
  check("poseBlend of the identity and 90 degrees at 0.5 is 45 degrees", nears(o, [0, 0.38268, 0, 0.92388, 0, 0.38268, 0, 0.92388]));
  poseBlend(o, id, neg, 0.5);
  check("the same when the second quaternion is negated", nears(o, [0, 0.38268, 0, 0.92388, 0, 0.38268, 0, 0.92388]));
  const a = Float32Array.from(id);
  poseBlend(a, a, y90, 1);
  check("poseBlend may write over its first input", nears(a, y90));
  poseMask(o, id, y90, [0, 1]);
  check("poseMask takes joint 0 from a and joint 1 from b", nears(o, [0, 0, 0, 1, 0, s2, 0, s2]));
}

// ---- poseMats ----
const I4 = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const place = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
// two joints, the second 1 m above the first; ibm of joint 1 undoes its rest place
const two = () => ({
  nJ: 2,
  parent: Int16Array.from([-1, 0]),
  rest: [{ t: [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1] }, { t: [0, 1, 0], r: [0, 0, 0, 1], s: [1, 1, 1] }],
  ibm: Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1]),
});
{
  const body = two(),
    world = new Float32Array(32),
    skin = new Float32Array(32);
  const rot = Float32Array.from([0, 0, s2, s2, 0, 0, 0, 1]);
  poseMats(body, rot, [0, 0, 0], I4, world, skin);
  check("joint 1's world position, joint 0 turned 90 degrees about Z, is (-1, 0, 0)", nears([world[28], world[29], world[30]], [-1, 0, 0]));
  check("a rest vertex (0, 2, 0) bound to joint 1 lands at (-2, 0, 0) through skin", nears(place(skin.subarray(16), [0, 2, 0]), [-2, 0, 0]));
  check("joint 0's skin matrix is its world matrix (its ibm is the identity)", nears(skin.subarray(0, 16), world.subarray(0, 16)));

  // the root matrix goes in front of everything
  const R = M4.trs(new Float32Array(16), 5, 0, 0, 0, 0, 0, 1, 1, 1);
  poseMats(body, rot, [0, 0, 0], R, world, skin);
  check("rootM goes in front: the same pose moved 5 m along X", nears(place(skin.subarray(16), [0, 2, 0]), [3, 0, 0]));

  // the joints listed child first give the same world matrices
  const rev = {
    nJ: 2,
    parent: Int16Array.from([1, -1]),
    rest: [body.rest[1], body.rest[0]],
    ibm: Float32Array.from([...body.ibm.subarray(16), ...body.ibm.subarray(0, 16)]),
  };
  const w2 = new Float32Array(32),
    s2m = new Float32Array(32);
  poseMats(rev, Float32Array.from([0, 0, 0, 1, 0, 0, s2, s2]), [0, 0, 0], I4, w2, s2m);
  poseMats(body, rot, [0, 0, 0], I4, world, skin);
  check("a joint listed before its parent poses the same", nears(w2.subarray(0, 16), world.subarray(16)) && nears(w2.subarray(16), world.subarray(0, 16)));

  // a rest scale is used
  const sc = two();
  sc.rest[1].s = [2, 2, 2];
  poseMats(sc, Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1]), [0, 0, 0], I4, world, skin);
  check("the rest scale of a joint is in its matrix", nears(place(world.subarray(16), [1, 0, 0]), [2, 1, 0]));

  // (a) a body of two joints with map = [0, 2] takes its second joint's rotation from index 2
  const mapped = two();
  mapped.map = Int16Array.from([0, 2]);
  // index 1 is a half turn about Z and index 2 a quarter turn: the second joint's x axis is (0, 1, 0)
  // from index 2 (and would be (-1, 0, 0) from index 1)
  const three = Float32Array.from([0, 0, 0, 1, 0, 0, 1, 0, 0, 0, s2, s2]);
  poseMats(mapped, three, [0, 0, 0], I4, world, skin);
  const direct = new Float32Array(32);
  check("(a) map = [0, 2]: the second joint takes its rotation from index 2", nears(world.subarray(16, 19), [0, 1, 0]) && nears(world.subarray(28, 31), [0, 1, 0]));

  // (b) hipJ = 0 and hip (0, 0.5, 0): every joint is 0.5 higher
  const hb = two();
  hb.hipJ = 0;
  const flat = Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1]);
  poseMats(two(), flat, [0, 0, 0], I4, direct, new Float32Array(32));
  poseMats(hb, flat, [0, 0.5, 0], I4, world, skin);
  check("(b) hipJ = 0 and hip (0, 0.5, 0): every joint is 0.5 higher", nears([world[13], world[29]], [direct[13] + 0.5, direct[29] + 0.5]) && nears([world[12], world[14], world[28], world[30]], [0, 0, 0, 0]));
  // hipJ -1 ignores the hip
  hb.hipJ = -1;
  poseMats(hb, flat, [0, 0.5, 0], I4, world, skin);
  check("hipJ = -1 ignores the hip", nears(world, direct));
}

console.log(failed ? failed + " failed" : "all passed");
process.exit(failed ? 1 : 0);
