// The asset step's committed output (frontend/assets/, written by frontend/tools/assets/build.mjs):
// the manifest and the files agree, each file is what its name's hash says, and
// each body reads with gltfParse on the house skeleton, inside its budgets, with
// whole weights and WebP images, standing as the game expects; each clip set
// reads on the house joints with every clip whole, unit rotations, closed loops,
// and `stand` with its arms hanging. Reads only committed files, so it needs no
// raw packs. Run with: node frontend/tests/t47-assets.mjs
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { BODIES, CLIPS } from "../tools/assets/recipes.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = ROOT + "assets/";
const src = (f) => fs.readFileSync(ROOT + "src/" + f, "utf8");
const { gltfParse } = new Function(src("01_math.js") + "\n" + src("07i_gltf.js") + "\nreturn { gltfParse };")();

let failed = 0;
const check = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) failed++;
};
const finish = () => {
  console.log(failed ? failed + " failed" : "all passed");
  process.exit(failed ? 1 : 0);
};

if (!fs.existsSync(ASSETS + "manifest.json")) {
  check("assets/manifest.json exists", false);
  finish();
}
const man = JSON.parse(fs.readFileSync(ASSETS + "manifest.json", "utf8"));
const FINGER = /^(thumb|index|middle|ring|pinky)_/;

// ---- the manifest and the folder ----
check("manifest v is 1", man.v === 1);
const named = new Map(); // file -> what names it
for (const [k, b] of Object.entries(man.bodies || {})) named.set(b.file, b);
for (const [k, c] of Object.entries(man.clips || {})) named.set(c.file, c);
// dotfiles (a Finder .DS_Store, git-ignored) are not the step's, and are left out everywhere
const onDisk = fs.readdirSync(ASSETS).filter((f) => !f.startsWith(".") && f !== "manifest.json" && f !== "CREDITS.md");
check(
  "every file in assets/ is named by the manifest (" + onDisk.length + " files)",
  onDisk.every((f) => named.has(f)),
);
check("every file the manifest names is in assets/", [...named.keys()].every((f) => onDisk.includes(f)));
for (const [f, e] of named) {
  if (!onDisk.includes(f)) continue;
  const bytes = fs.readFileSync(ASSETS + f);
  const m = /^([a-z0-9]+)\.([0-9a-f]{8})\.glb$/.exec(f);
  const hash = crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8);
  check(f + ": its name's hash is its bytes' (" + hash + ")", !!m && m[2] === hash);
  check(f + ": bytes in the manifest are its size (" + bytes.length + ")", e.bytes === bytes.length);
}
check(
  "manifest.joints has 53 names starting root, pelvis, spine_01",
  Array.isArray(man.joints) &&
    man.joints.length === 53 &&
    man.joints[0] === "root" &&
    man.joints[1] === "pelvis" &&
    man.joints[2] === "spine_01",
);
check(
  "manifest.joints: 30 finger joints, 23 others",
  man.joints.filter((n) => FINGER.test(n)).length === 30 && man.joints.filter((n) => !FINGER.test(n)).length === 23,
);
check(
  "the manifest's bodies are the recipes' (" + Object.keys(man.bodies || {}).join(", ") + ")",
  JSON.stringify(Object.keys(man.bodies || {}).sort()) === JSON.stringify(Object.keys(BODIES).sort()),
);

// ---- column-major 4x4 helpers, glTF's convention ----
const mul = (a, b) => {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
};
const trs = (t, q, s) => {
  const [x, y, z, w] = q;
  return Float64Array.from([
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ]);
};
// component k of element i of a parsed attribute, through its stride
const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const attrVal = (a, i, k) => {
  const v = a.data[(a.stride ? a.stride / BYTES[a.type] : a.size) * i + k];
  if (!a.norm) return v;
  const m = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.type];
  return Math.max(v / m, -1);
};

// elements in a parsed attribute
const count = (a) => (a.stride ? (a.data.length * BYTES[a.type] - a.size * BYTES[a.type]) / a.stride + 1 : a.data.length / a.size);

// glTF's alignment rules, read from a file's own JSON: every accessor starts on a
// multiple of its component's size; a vertex attribute's elements start on 4-byte
// boundaries (offset and effective stride multiples of 4); a byte stride is a
// multiple of 4 from 4 to 252, at least the element's size, and only on views
// that hold vertex attributes; the binary chunk starts on a multiple of 4.
function alignment(bytes) {
  const bad = [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = dv.getUint32(12, true);
  if (jsonLen % 4) bad.push("the JSON chunk is " + jsonLen + " bytes");
  const j = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const attrAcc = new Set();
  for (const m of j.meshes || []) for (const p of m.primitives) for (const a of Object.values(p.attributes)) attrAcc.add(a);
  const attrViews = new Set([...attrAcc].map((a) => j.accessors[a].bufferView));
  j.accessors.forEach((a, i) => {
    const v = j.bufferViews[a.bufferView], cs = BYTES[a.componentType], elem = cs * SIZE[a.type];
    const off = (v.byteOffset || 0) + (a.byteOffset || 0);
    if (off % cs) bad.push("accessor " + i + " starts at " + off + ", not a multiple of " + cs);
    if (attrAcc.has(i)) {
      const stride = v.byteStride || elem;
      if (off % 4 || stride % 4) bad.push("attribute accessor " + i + ": offset " + off + ", stride " + stride);
      if ((a.byteOffset || 0) + (a.count - 1) * stride + elem > v.byteLength) bad.push("accessor " + i + " runs past its view");
    }
  });
  j.bufferViews.forEach((v, i) => {
    if (v.byteStride === undefined) return;
    if (!attrViews.has(i)) bad.push("view " + i + " has a stride but holds no vertex attribute");
    if (v.byteStride % 4 || v.byteStride < 4 || v.byteStride > 252) bad.push("view " + i + " has stride " + v.byteStride);
    for (const a of attrAcc)
      if (j.accessors[a].bufferView === i && v.byteStride < BYTES[j.accessors[a].componentType] * SIZE[j.accessors[a].type])
        bad.push("view " + i + "'s stride is smaller than accessor " + a + "'s element");
  });
  return bad;
}

// ---- each body ----
for (const [name, body] of Object.entries(man.bodies || {})) {
  const recipe = BODIES[name] || {};
  const base = recipe.like ? { ...BODIES[recipe.like], ...recipe } : recipe;
  const what = "body " + name;
  if (!fs.existsSync(ASSETS + body.file)) continue;
  const bytes = fs.readFileSync(ASSETS + body.file);
  let g = null;
  try {
    g = gltfParse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  } catch (e) {
    check(what + ": gltfParse reads it (" + e.message + ")", false);
    continue;
  }
  check(what + ": gltfParse reads it", true);
  const bad = alignment(bytes);
  check(what + ": obeys glTF's alignment rules" + (bad.length ? " (" + bad.slice(0, 3).join("; ") + ")" : ""), !bad.length);
  const want = base.joints === "nofingers" ? man.joints.filter((n) => !FINGER.test(n)) : man.joints;
  const names = g.joints.map((j) => j.name);
  check(
    what + ": its " + names.length + " joints are the manifest's in order (" + want.length + ")",
    JSON.stringify(names) === JSON.stringify(want),
  );
  check(what + ": manifest joints is " + want.length, body.joints === want.length);

  // levels of detail
  const lodTris = {};
  for (const m of g.meshes) {
    const lod = m.name.split(":")[0];
    lodTris[lod] = (lodTris[lod] || 0) + m.tris;
  }
  check(
    what + ": levels are the recipe's (" + Object.keys(lodTris).join(", ") + ")",
    JSON.stringify(Object.keys(lodTris).sort()) === JSON.stringify(Object.keys(base.lods).sort()),
  );
  for (const [lod, budget] of Object.entries(base.lods)) {
    const t = lodTris[lod] || 0;
    check(what + " " + lod + ": " + t + " triangles, within " + budget / 2 + " to " + budget, t <= budget && t >= budget / 2);
    check(what + " " + lod + ": the manifest says " + (body.lods || {})[lod], (body.lods || {})[lod] === t);
  }

  // joints and weights
  let badJoint = 0,
    badWeight = 0,
    worstSum = 0;
  for (const m of g.meshes) {
    const J = m.attrs.JOINTS_0,
      W = m.attrs.WEIGHTS_0,
      n = count(J);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = attrVal(W, i, k);
        sum += w;
        if (attrVal(J, i, k) >= g.joints.length) badJoint++;
      }
      worstSum = Math.max(worstSum, Math.abs(sum - 1));
      if (Math.abs(sum - 1) > 2 / 255) badWeight++;
    }
  }
  check(what + ": every joint index is below " + g.joints.length, badJoint === 0);
  check(what + ": every vertex's weights sum to 1 within 2/255 (worst " + worstSum.toFixed(5) + ")", badWeight === 0);

  // images
  const imgs = new Map();
  for (const m of g.meshes) if (m.image) imgs.set(m.image.bytes.byteOffset, m.image);
  const webp = (b) =>
    b.length > 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP";
  check(
    what + ": every mesh has an image and each of the " + imgs.size + " is WebP",
    g.meshes.every((m) => m.image) && [...imgs.values()].every((im) => im.mime === "image/webp" && webp(im.bytes)),
  );
  if (base.atlas) check(what + ": exactly one image across its levels (" + imgs.size + ")", imgs.size === 1);

  // how it stands: the rest pose from the nodes, skinned with the file's own
  // inverse bind matrices (quantisation is folded into them)
  const world = [];
  g.joints.forEach((j, i) => {
    const l = trs(j.t, j.r, j.s);
    world[i] = j.parent < 0 ? l : mul(world[j.parent], l);
  });
  const skinM = g.joints.map((_, i) => mul(world[i], g.ibm.subarray(i * 16, i * 16 + 16)));
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const m of g.meshes) {
    const P = m.attrs.POSITION,
      J = m.attrs.JOINTS_0,
      W = m.attrs.WEIGHTS_0,
      n = count(P);
    for (let i = 0; i < n; i++) {
      const p = [attrVal(P, i, 0), attrVal(P, i, 1), attrVal(P, i, 2)],
        o = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const w = attrVal(W, i, k);
        if (!w) continue;
        const M = skinM[attrVal(J, i, k)];
        for (let r = 0; r < 3; r++) o[r] += w * (M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
      }
      for (let r = 0; r < 3; r++) (lo[r] = Math.min(lo[r], o[r])), (hi[r] = Math.max(hi[r], o[r]));
    }
  }
  const at = (n) => {
    const w = world[names.indexOf(n)];
    return [w[12], w[13], w[14]];
  };
  check(what + ": its feet are at Y 0 (lowest " + lo[1].toFixed(4) + " m)", Math.abs(lo[1]) < 0.005);
  check(what + ": it is 1.6 to 2 m tall (" + hi[1].toFixed(3) + ")", hi[1] > 1.6 && hi[1] < 2);
  check(what + ": manifest hip is the pelvis's rest height (" + at("pelvis")[1].toFixed(4) + ")", Math.abs(body.hip - at("pelvis")[1]) < 1e-3);
  check(what + ": it faces +Z (toes ahead of ankles)", at("ball_l")[2] > at("foot_l")[2] + 0.05 && at("ball_r")[2] > at("foot_r")[2] + 0.05);
  check(what + ": its right hand is at negative X", at("hand_r")[0] < -0.3 && at("hand_l")[0] > 0.3);
  check(what + ": its root joint is at the top (no node above it)", g.joints[0].parent === -1 && g.joints.slice(1).every((j) => j.parent >= 0));
}

// ---- each clip set ----
const sets = {};
for (const c of CLIPS || []) (sets[c.set] ||= []).push(c.name);
check(
  "the manifest's clip sets are the recipes' (" + Object.keys(man.clips || {}).join(", ") + ")",
  Object.keys(sets).length > 0 && JSON.stringify(Object.keys(man.clips || {}).sort()) === JSON.stringify(Object.keys(sets).sort()),
);
// joint positions on the Tanker's body: its rest offsets, a clip's rotations, the pelvis moved by `hip`
let tanker = null;
if (man.bodies && man.bodies.tanker && fs.existsSync(ASSETS + man.bodies.tanker.file)) {
  const b = fs.readFileSync(ASSETS + man.bodies.tanker.file);
  tanker = gltfParse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
const pose = (clip, f) => {
  const nj = tanker.joints.length, w = [];
  tanker.joints.forEach((j, i) => {
    const t = j.name === "pelvis" && clip.hip ? j.t.map((x, k) => x + clip.hip[f * 3 + k]) : j.t;
    const l = trs(t, Array.from(clip.rot.subarray((f * nj + i) * 4, (f * nj + i) * 4 + 4)), [1, 1, 1]);
    w[i] = j.parent < 0 ? l : mul(w[j.parent], l);
  });
  const at = (n) => {
    const m = w[tanker.joints.findIndex((j) => j.name === n)];
    return [m[12], m[13], m[14]];
  };
  return at;
};
for (const [setName, set] of Object.entries(man.clips || {})) {
  const what = "clip set " + setName;
  if (!fs.existsSync(ASSETS + set.file)) continue;
  const bytes = fs.readFileSync(ASSETS + set.file);
  let g = null;
  try {
    g = gltfParse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  } catch (e) {
    check(what + ": gltfParse reads it (" + e.message + ")", false);
    continue;
  }
  check(what + ": gltfParse reads it", true);
  const bad = alignment(bytes);
  check(what + ": obeys glTF's alignment rules" + (bad.length ? " (" + bad.slice(0, 3).join("; ") + ")" : ""), !bad.length);
  check(what + ": its 53 joints are the manifest's in order", JSON.stringify(g.joints.map((j) => j.name)) === JSON.stringify(man.joints));
  check(what + ": holds no mesh", g.meshes.length === 0);
  check(what + ": hip is the Tanker's (" + set.hip + ")", !!man.bodies.tanker && set.hip === man.bodies.tanker.hip);
  const names = Object.keys(set.clips || {});
  check(
    what + ": its clips are the recipes' and the file's (" + names.length + ")",
    JSON.stringify(names.slice().sort()) === JSON.stringify((sets[setName] || []).slice().sort()) &&
      JSON.stringify(Object.keys(g.clips).sort()) === JSON.stringify(names.slice().sort()),
  );
  for (const [name, c] of Object.entries(set.clips || {})) {
    const clip = g.clips[name], w = what + " " + name;
    if (!clip) continue;
    check(
      w + ": " + c.frames + " frames is round(dur x 30) + 1 (dur " + c.dur + "), as read at " + clip.fps + " fps",
      c.frames === Math.round(c.dur * 30) + 1 && clip.frames === c.frames && clip.fps === 30 && Math.abs(clip.dur - c.dur) < 1e-4,
    );
    let worst = 0;
    for (let i = 0; i < clip.rot.length; i += 4) worst = Math.max(worst, Math.abs(Math.hypot(clip.rot[i], clip.rot[i + 1], clip.rot[i + 2], clip.rot[i + 3]) - 1));
    check(w + ": every rotation has length 1 within 1e-3 (worst " + worst.toExponential(1) + ")", worst <= 1e-3);
    check(w + ": a translation on the pelvis", !!clip.hip);
    if (c.loop) {
      // q and -q are the same turn
      const nj = g.joints.length, last = (clip.frames - 1) * nj * 4;
      let gap = 0;
      for (let j = 0; j < nj; j++) {
        let same = 0, flip = 0;
        for (let k = 0; k < 4; k++) {
          same = Math.max(same, Math.abs(clip.rot[j * 4 + k] - clip.rot[last + j * 4 + k]));
          flip = Math.max(flip, Math.abs(clip.rot[j * 4 + k] + clip.rot[last + j * 4 + k]));
        }
        gap = Math.max(gap, Math.min(same, flip));
      }
      check(w + ": a loop, its last frame is its first within 1e-3 (" + gap.toExponential(1) + ")", gap <= 1e-3);
    }
  }
  if (setName === "core") check("core holds stand, and the Tanker's body to pose it on", !!g.clips.stand && !!tanker);
  if (setName === "core" && g.clips.stand && tanker) {
    const at = pose(g.clips.stand, 0);
    for (const s of ["r", "l"]) {
      const sh = at("upperarm_" + s), hand = at("hand_" + s);
      check(
        "stand: hand_" + s + " hangs below upperarm_" + s + " (off by " + (hand[0] - sh[0]).toFixed(3) + " in X, " + (hand[2] - sh[2]).toFixed(3) + " in Z)",
        Math.abs(hand[0] - sh[0]) <= 0.03 && Math.abs(hand[2] - sh[2]) <= 0.03 && hand[1] < sh[1] - 0.3,
      );
    }
  }
}
{
  const first = ["tanker"].map((n) => (man.bodies || {})[n]).concat(["core", "tankerclips"].map((n) => (man.clips || {})[n]));
  const bytes = first.reduce((s, e) => s + (e ? e.bytes : Infinity), 0);
  check("the Tanker's first download (tanker, core, tankerclips) is " + (bytes / 1048576).toFixed(2) + " MB, at most 3 MB", bytes <= 3 * 1048576);
}

// ---- sources and credits ----
const sources = JSON.parse(fs.readFileSync(ROOT + "tools/assets/sources.json", "utf8"));
check("sources.json lists " + sources.length + " files", Array.isArray(sources) && sources.length > 0);
check("every licence in sources.json is CC0-1.0", sources.every((s) => s.licence === "CC0-1.0"));
const credits = fs.existsSync(ASSETS + "CREDITS.md") ? fs.readFileSync(ASSETS + "CREDITS.md", "utf8") : "";
const packs = [...new Set(sources.map((s) => s.pack))];
check("CREDITS.md names every pack (" + packs.length + ")", packs.every((p) => credits.includes(p)));

// ---- size ----
const total = fs.readdirSync(ASSETS).filter((f) => !f.startsWith(".")).reduce((s, f) => s + fs.statSync(ASSETS + f).size, 0);
check("all of assets/ is " + (total / 1048576).toFixed(2) + " MB, at most 12 MB", total <= 12 * 1048576);

finish();
