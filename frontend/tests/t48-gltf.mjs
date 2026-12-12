// The glTF reader (frontend/src/07i_gltf.js): a tiny file built in memory (two joints,
// one triangle with all four attributes, a four-byte image and two clips) is
// read back, and files that are cut short, wrong or outside the subset throw.
// Run with: node frontend/tests/t48-gltf.mjs
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = (f) => fs.readFileSync(ROOT + "src/" + f, "utf8");
const { gltfParse } = new Function(src("01_math.js") + "\n" + src("07i_gltf.js") + "\nreturn { gltfParse };")();

let failed = 0;
const check = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) failed++;
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const nears = (a, b, tol) => a.length === b.length && a.every((v, i) => near(v, b[i], tol));
const throws = (name, fn, re) => {
  let msg = null;
  try {
    fn();
  } catch (e) {
    msg = e instanceof Error ? e.message : "not an Error";
  }
  check(name + (msg ? " (" + msg + ")" : ""), msg !== null && (!re || re.test(msg)));
};

// ---- a file in memory ----
// opts.skew puts every view that many bytes past a multiple of 4 in the binary
// chunk, so a view of a Float32 lands off its alignment. opts.posStride writes
// POSITION as UNSIGNED_SHORT with a byte stride of 8. opts.edit(json) changes the JSON.
function makeGlb(opts = {}) {
  const parts = [],
    views = [],
    accs = [];
  let at = opts.skew || 0;
  if (at) parts.push(new Uint8Array(at));
  const add = (bytes, acc) => {
    while (at % 4 !== (opts.skew || 0) % 4) {
      parts.push(new Uint8Array(1));
      at++;
    }
    views.push({ buffer: 0, byteOffset: at, byteLength: bytes.byteLength });
    parts.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    at += bytes.byteLength;
    if (acc) accs.push({ bufferView: views.length - 1, byteOffset: 0, ...acc });
    return views.length - 1;
  };
  const f32 = (a) => new Float32Array(a);
  const s = Math.SQRT1_2;
  // joints a (root) and b (child of a, at +1 Y)
  const ibm = f32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1]);
  add(ibm, { componentType: 5126, count: 2, type: "MAT4" }); // 0
  if (opts.posStride) {
    // 1 POSITION as normalised UNSIGNED_SHORT, each vertex padded to 8 bytes (0xBEEF in the pad)
    const P = new Uint16Array([0, 0, 0, 0xbeef, 65535, 0, 0, 0xbeef, 0, 65535, 0, 0xbeef]);
    add(P, { componentType: 5123, normalized: true, count: 3, type: "VEC3" });
    views[views.length - 1].byteStride = 8;
  } else add(f32([0, 0, 0, 1, 0, 0, 0, 1, 0]), { componentType: 5126, count: 3, type: "VEC3" }); // 1 POSITION
  add(f32([0, 0, 1, 0, 0, 1]), { componentType: 5126, count: 3, type: "VEC2" }); // 2 TEXCOORD_0
  add(new Uint8Array([0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0]), { componentType: 5121, count: 3, type: "VEC4" }); // 3 JOINTS_0
  add(new Uint8Array([255, 0, 0, 0, 128, 127, 0, 0, 0, 255, 0, 0]), {
    componentType: 5121,
    normalized: true,
    count: 3,
    type: "VEC4",
  }); // 4 WEIGHTS_0
  add(new Uint16Array([0, 1, 2]), { componentType: 5123, count: 3, type: "SCALAR" }); // 5 index
  const imgView = add(new Uint8Array([0x52, 0x49, 0x46, 0x46]));
  // clip "turn": three frames at 30 fps, a about Y by 0, 90, 180 degrees; a travels
  add(f32([0, 1 / 30, 2 / 30]), { componentType: 5126, count: 3, type: "SCALAR" }); // 6 input
  add(f32([0, 0, 0, 1, 0, s, 0, s, 0, 1, 0, 0]), { componentType: 5126, count: 3, type: "VEC4" }); // 7 rot a
  add(f32([0, 0.5, 0, 0.25, 0.5, 0, 0.25, 0.5, -1]), { componentType: 5126, count: 3, type: "VEC3" }); // 8 pos a
  // clip "bend": two frames, b about X by 0 and 90 degrees, as normalised SHORT; no travel
  add(f32([0, 0.5]), { componentType: 5126, count: 2, type: "SCALAR" }); // 9 input
  add(new Int16Array([0, 0, 0, 32767, 23170, 0, 0, 23170]), {
    componentType: 5122,
    normalized: true,
    count: 2,
    type: "VEC4",
  }); // 10 rot b
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: "a", translation: [0, 0.5, 0], children: [1] },
      { name: "b", translation: [0, 1, 0], scale: [1, 2, 1] },
      { name: "body", mesh: 0, skin: 0 },
    ],
    skins: [{ joints: [0, 1], inverseBindMatrices: 0 }],
    meshes: [
      {
        name: "main",
        primitives: [
          { attributes: { POSITION: 1, TEXCOORD_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 }, indices: 5, material: 0 },
        ],
      },
    ],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    images: [{ bufferView: imgView, mimeType: "image/webp" }],
    animations: [
      {
        name: "turn",
        samplers: [
          { input: 6, output: 7, interpolation: "LINEAR" },
          { input: 6, output: 8, interpolation: "LINEAR" },
        ],
        channels: [
          { sampler: 0, target: { node: 0, path: "rotation" } },
          { sampler: 1, target: { node: 0, path: "translation" } },
        ],
      },
      {
        name: "bend",
        samplers: [{ input: 9, output: 10 }],
        channels: [{ sampler: 0, target: { node: 1, path: "rotation" } }],
      },
    ],
    accessors: accs,
    bufferViews: views,
    buffers: [{ byteLength: 0 }],
  };
  let bin = new Uint8Array(at + ((4 - (at % 4)) % 4));
  let o = 0;
  for (const p of parts) {
    bin.set(p, o);
    o += p.byteLength;
  }
  json.buffers[0].byteLength = bin.byteLength;
  if (opts.edit) opts.edit(json);
  let js = new TextEncoder().encode(JSON.stringify(json));
  const jpad = (4 - (js.byteLength % 4)) % 4;
  const jbytes = new Uint8Array(js.byteLength + jpad).fill(0x20);
  jbytes.set(js);
  const total = 12 + 8 + jbytes.byteLength + 8 + bin.byteLength;
  const out = new ArrayBuffer(total);
  const dv = new DataView(out),
    u8 = new Uint8Array(out);
  dv.setUint32(0, opts.magic ?? 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jbytes.byteLength, true);
  dv.setUint32(16, 0x4e4f534a, true);
  u8.set(jbytes, 20);
  dv.setUint32(20 + jbytes.byteLength, bin.byteLength, true);
  dv.setUint32(24 + jbytes.byteLength, 0x004e4942, true);
  u8.set(bin, 28 + jbytes.byteLength);
  return out;
}

check("gltfParse is a function", typeof gltfParse === "function");
if (typeof gltfParse !== "function") process.exit(1);

// ---- the tiny file ----
const g = gltfParse(makeGlb());
check("two joints, named a and b", g.joints.length === 2 && g.joints[0].name === "a" && g.joints[1].name === "b");
check("a is a root and b is its child", g.joints[0].parent === -1 && g.joints[1].parent === 0);
check(
  "joint t, r and s",
  nears(g.joints[1].t, [0, 1, 0], 0) &&
    nears(g.joints[1].r, [0, 0, 0, 1], 0) &&
    nears(g.joints[1].s, [1, 2, 1], 0) &&
    nears(g.joints[0].t, [0, 0.5, 0], 0),
);
check("ibm is a Float32Array of 32", g.ibm instanceof Float32Array && g.ibm.length === 32 && g.ibm[29] === -1);
check(
  "one mesh named main, one triangle",
  g.meshes.length === 1 && g.meshes[0].name === "main" && g.meshes[0].tris === 1,
);
const at = g.meshes[0].attrs;
check(
  "POSITION is Float32 VEC3, not normalised, tightly packed (stride 0)",
  at.POSITION.data instanceof Float32Array &&
    at.POSITION.size === 3 &&
    at.POSITION.type === 5126 &&
    at.POSITION.norm === false &&
    at.POSITION.stride === 0 &&
    at.POSITION.data.length === 9,
);
check(
  "every packed attribute has stride 0",
  ["TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"].every((k) => at[k].stride === 0),
);
check(
  "TEXCOORD_0 is Float32 VEC2",
  at.TEXCOORD_0.data instanceof Float32Array && at.TEXCOORD_0.size === 2 && at.TEXCOORD_0.data.length === 6,
);
check(
  "JOINTS_0 stays Uint8 VEC4, not normalised",
  at.JOINTS_0.data instanceof Uint8Array &&
    at.JOINTS_0.size === 4 &&
    at.JOINTS_0.type === 5121 &&
    at.JOINTS_0.norm === false &&
    at.JOINTS_0.data[1] === 1 &&
    at.JOINTS_0.data[8] === 1 &&
    at.JOINTS_0.data[0] === 0,
);
check(
  "WEIGHTS_0 stays Uint8 VEC4 and is normalised",
  at.WEIGHTS_0.data instanceof Uint8Array &&
    at.WEIGHTS_0.size === 4 &&
    at.WEIGHTS_0.type === 5121 &&
    at.WEIGHTS_0.norm === true &&
    at.WEIGHTS_0.data[4] === 128,
);
check(
  "the index is a Uint16Array of 3",
  g.meshes[0].index instanceof Uint16Array && nears(Array.from(g.meshes[0].index), [0, 1, 2], 0),
);
check(
  "the image is four bytes of image/webp",
  g.meshes[0].image &&
    g.meshes[0].image.mime === "image/webp" &&
    g.meshes[0].image.bytes instanceof Uint8Array &&
    g.meshes[0].image.bytes.length === 4 &&
    g.meshes[0].image.bytes[0] === 0x52,
);
check("two clips, turn and bend", Object.keys(g.clips).join() === "turn,bend");

const c = g.clips.turn;
check("turn: 3 frames at 30 fps, dur 2/30", c.frames === 3 && c.fps === 30 && near(c.dur, 2 / 30, 1e-6));
check("turn: rot is a dense Float32Array of 3 x 2 x 4", c.rot instanceof Float32Array && c.rot.length === 24);
check(
  "turn: frame 1 of joint 0 is 90 degrees about Y",
  nears(Array.from(c.rot.subarray(8, 12)), [0, 0.70711, 0, 0.70711], 1e-4),
);
check("turn: frame 2 of joint 0 is 180 degrees about Y", nears(Array.from(c.rot.subarray(16, 20)), [0, 1, 0, 0], 1e-6));
check(
  "turn: joint 1 has no channel and holds its rest rotation in every frame",
  [0, 1, 2].every((f) => nears(Array.from(c.rot.subarray(f * 8 + 4, f * 8 + 8)), [0, 0, 0, 1], 0)),
);
check(
  "turn: hip is the travel of a from its rest translation",
  c.hip instanceof Float32Array && nears(Array.from(c.hip), [0, 0, 0, 0.25, 0, 0, 0.25, 0, -1], 1e-7),
);

const b = g.clips.bend;
check("bend: 2 frames at 2 fps, dur 0.5", b.frames === 2 && b.fps === 2 && near(b.dur, 0.5, 1e-6));
check(
  "bend: normalised SHORT rotations come out as Float32Array",
  b.rot instanceof Float32Array && b.rot.length === 16,
);
check(
  "bend: frame 0 is the rest pose and frame 1 bends b 90 degrees about X",
  nears(Array.from(b.rot.subarray(4, 8)), [0, 0, 0, 1], 1e-4) &&
    nears(Array.from(b.rot.subarray(12, 16)), [0.70711, 0, 0, 0.70711], 1e-4),
);
check(
  "bend: a, undriven, holds its rest rotation",
  nears(Array.from(b.rot.subarray(0, 4)), [0, 0, 0, 1], 0) && nears(Array.from(b.rot.subarray(8, 12)), [0, 0, 0, 1], 0),
);
check("bend: no translation channel means hip is null", b.hip === null);

// ---- a clip of one frame, and attributes off their alignment ----
const one = gltfParse(
  makeGlb({
    edit(j) {
      j.accessors[6] = { ...j.accessors[6], count: 1 };
      j.accessors[7] = { ...j.accessors[7], count: 1 };
      j.accessors[8] = { ...j.accessors[8], count: 1 };
    },
  }),
).clips.turn;
check(
  "one frame: fps 30, frames 1, dur 0",
  one.fps === 30 && one.frames === 1 && one.dur === 0 && one.rot.length === 8 && one.hip.length === 3,
);

const skewBuf = makeGlb({ skew: 2 });
const sk = gltfParse(skewBuf);
check(
  "off alignment, a Float32 attribute and the ibm are copies and read the same",
  sk.meshes[0].attrs.POSITION.data instanceof Float32Array &&
    sk.meshes[0].attrs.POSITION.data.buffer !== skewBuf &&
    sk.ibm.buffer !== skewBuf &&
    nears(Array.from(sk.meshes[0].attrs.POSITION.data), [0, 0, 0, 1, 0, 0, 0, 1, 0], 0) &&
    sk.ibm.length === 32 &&
    sk.ibm[29] === -1,
);
check(
  "off alignment, bytes and a Uint16 index (aligned to 2) are still views, and a clip reads",
  sk.meshes[0].attrs.JOINTS_0.data.buffer === skewBuf &&
    nears(Array.from(sk.meshes[0].index), [0, 1, 2], 0) &&
    sk.clips.turn.frames === 3,
);
check(
  "on alignment, an attribute is a view of the file, not a copy",
  (() => {
    const buf = makeGlb();
    const g2 = gltfParse(buf),
      m = g2.meshes[0];
    return (
      m.attrs.POSITION.data.buffer === buf &&
      m.attrs.JOINTS_0.data.buffer === buf &&
      g2.ibm.buffer === buf &&
      nears(Array.from(m.attrs.POSITION.data), [0, 0, 0, 1, 0, 0, 0, 1, 0], 0)
    );
  })(),
);

// ---- a strided attribute ----
// element i, component k is at data[i * stride / bytesPerComponent + k]
const strided = (buf, view) => {
  const P = gltfParse(buf).meshes[0].attrs.POSITION;
  const want = [0, 0, 0, 65535, 0, 0, 0, 65535, 0];
  return (
    P.stride === 8 &&
    P.size === 3 &&
    P.type === 5123 &&
    P.norm === true &&
    P.data instanceof Uint16Array &&
    P.data.length === (2 * 8 + 6) / 2 &&
    (view ? P.data.buffer === buf : P.data.buffer !== buf) &&
    [0, 1, 2].every((i) => [0, 1, 2].every((k) => P.data[(i * P.stride) / 2 + k] === want[i * 3 + k])) &&
    P.data[3] === 0xbeef
  );
};
const strBuf = makeGlb({ posStride: true });
check("a strided UNSIGNED_SHORT POSITION reads: stride 8, size 3, each element at i * stride / 2, a view", strided(strBuf, true));
check("the same off its alignment reads the same as a copy", strided(makeGlb({ posStride: true, skew: 1 }), false));
check(
  "a byte stride equal to the element's size reads as tightly packed (stride 0)",
  gltfParse(makeGlb({ edit: (j) => (j.bufferViews[1].byteStride = 12) })).meshes[0].attrs.POSITION.stride === 0,
);

// ---- what must throw ----
const good = makeGlb();
throws("a file cut ten bytes short", () => gltfParse(good.slice(0, good.byteLength - 10)), /past|short|length/i);
throws("a wrong magic number", () => gltfParse(makeGlb({ magic: 0x12345678 })), /magic/i);
throws("a buffer too small for a header", () => gltfParse(new ArrayBuffer(8)), /past|short|length/i);
throws("a second skin", () => gltfParse(makeGlb({ edit: (j) => j.skins.push({ joints: [0, 1] }) })), /skin/i);
throws(
  "a required extension we do not read",
  () => gltfParse(makeGlb({ edit: (j) => (j.extensionsRequired = ["EXT_meshopt_compression"]) })),
  /EXT_meshopt_compression/,
);
check(
  "KHR_mesh_quantization and EXT_texture_webp may be required",
  (() => {
    try {
      gltfParse(makeGlb({ edit: (j) => (j.extensionsRequired = ["KHR_mesh_quantization", "EXT_texture_webp"]) }));
      return true;
    } catch (e) {
      return false;
    }
  })(),
);
throws(
  "an accessor that runs past its buffer view",
  () => gltfParse(makeGlb({ edit: (j) => (j.accessors[1].count = 99) })),
  /past|length/i,
);
throws(
  "a buffer view that runs past the buffer",
  () => gltfParse(makeGlb({ edit: (j) => (j.bufferViews[1].byteOffset = 1e6) })),
  /past|length/i,
);
throws(
  "an attribute with a byte stride smaller than its element",
  () => gltfParse(makeGlb({ posStride: true, edit: (j) => (j.bufferViews[1].byteStride = 4) })),
  /stride/i,
);
throws(
  "an attribute with a byte stride that is not a multiple of its component's size",
  () => gltfParse(makeGlb({ posStride: true, edit: (j) => (j.bufferViews[1].byteStride = 7) })),
  /stride/i,
);
throws(
  "a strided attribute whose last element runs past its view",
  () => gltfParse(makeGlb({ posStride: true, edit: (j) => (j.bufferViews[1].byteStride = 10) })),
  /past/i,
);
throws(
  "a byte stride on what is not a vertex attribute (the inverse bind matrices)",
  () => gltfParse(makeGlb({ edit: (j) => (j.bufferViews[0].byteStride = 64) })),
  /stride/i,
);
throws(
  "a mesh with no JOINTS_0",
  () => gltfParse(makeGlb({ edit: (j) => delete j.meshes[0].primitives[0].attributes.JOINTS_0 })),
  /JOINTS_0/,
);
throws(
  "a primitive that is not triangles",
  () => gltfParse(makeGlb({ edit: (j) => (j.meshes[0].primitives[0].mode = 1) })),
  /mode|triangle/i,
);
throws(
  "a scale channel",
  () => gltfParse(makeGlb({ edit: (j) => (j.animations[1].channels[0].target.path = "scale") })),
  /scale/,
);
throws(
  "two joints with a translation channel",
  () =>
    gltfParse(
      makeGlb({
        edit(j) {
          j.animations[0].channels.push({ sampler: 1, target: { node: 1, path: "translation" } });
        },
      }),
    ),
  /translation/i,
);
throws(
  "channels on different inputs",
  () =>
    gltfParse(
      makeGlb({
        edit(j) {
          j.animations[0].samplers[1].input = 9;
        },
      }),
    ),
  /input|count/i,
);
throws("an input that is not evenly spaced", () => gltfParse(uneven()), /spaced|even/i);

function uneven() {
  // the tiny file with the last key of clip "turn" moved to 0.5 s
  const buf = makeGlb();
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  const jl = dv.getUint32(12, true);
  const binAt = 28 + jl;
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  const v = json.bufferViews[json.accessors[6].bufferView];
  new Float32Array(buf, binAt + v.byteOffset, 3)[2] = 0.5;
  return buf;
}

console.log(failed ? failed + " failed" : "all passed");
process.exit(failed ? 1 : 0);
