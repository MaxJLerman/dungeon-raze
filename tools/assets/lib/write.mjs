// A body, or a clip set, as a glTF binary in the subset gltfParse reads (docs/notes/characters.md,
// "The model reader"): one skin, one primitive per mesh, positions strided to 8 bytes,
// quantised attributes (KHR_mesh_quantization), WebP images in the file
// (EXT_texture_webp). The same input gives the same bytes.
import { mul, trs } from "./mat.mjs";

const F32 = 5126, U8 = 5121, I16 = 5122, U16 = 5123, U32 = 5125;

// body: { sk: { names, parent, local, ibm }, meshes: [{ name, material, verts, index }],
//   materials: [{ name, image }], images: [Uint8Array] }. A vertex is { p, uv, joints, weights }.
// Positions are stored as normalised UNSIGNED_SHORT (with a byteStride of 8) over the box of every
// vertex in the file; the box's offset and scale (`dq`) are put into the
// inverse bind matrices, as a skinned mesh's node transform is not applied.
export function writeGlb(body) {
  const { sk, meshes, materials, images } = body;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of meshes) for (const v of m.verts) for (let c = 0; c < 3; c++) (lo[c] = Math.min(lo[c], v.p[c])), (hi[c] = Math.max(hi[c], v.p[c]));
  const ext = hi.map((h, c) => h - lo[c] || 1);
  // dq takes a stored position (0 to 1 on each axis) to the body's space
  const dq = Float64Array.from([ext[0], 0, 0, 0, 0, ext[1], 0, 0, 0, 0, ext[2], 0, lo[0], lo[1], lo[2], 1]);

  const chunks = [], views = [], accessors = [];
  let at = 0;
  // every view starts on a multiple of 4, so every accessor (at its view's
  // start) is aligned to its component and every vertex attribute to 4 bytes
  const view = (bytes, target, stride) => {
    const pad = (4 - (at % 4)) % 4;
    if (pad) chunks.push(new Uint8Array(pad)), (at += pad);
    const v = { buffer: 0, byteOffset: at, byteLength: bytes.byteLength };
    if (stride) v.byteStride = stride;
    if (target) v.target = target;
    views.push(v);
    chunks.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    at += bytes.byteLength;
    return views.length - 1;
  };
  const accessor = (arr, componentType, type, count, extra = {}) => {
    accessors.push({ bufferView: view(arr, extra.target, extra.stride), componentType, ...(extra.normalized ? { normalized: true } : {}), count, type,
      ...(extra.min ? { min: extra.min, max: extra.max } : {}) });
    return accessors.length - 1;
  };

  // inverse bind matrices, with the dequantisation folded in
  const ibm = new Float32Array(sk.names.length * 16);
  sk.ibm.forEach((m, h) => ibm.set(mul(m, dq), h * 16));
  const ibmAcc = accessor(ibm, F32, "MAT4", sk.names.length);

  const meshDefs = [];
  for (const m of meshes) {
    const n = m.verts.length;
    // a position is three shorts padded to 8 bytes: glTF wants each vertex attribute element on a 4-byte boundary
    const P = new Uint16Array(n * 4), T = new Uint16Array(n * 2), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
    const qlo = [65535, 65535, 65535], qhi = [0, 0, 0];
    m.verts.forEach((v, i) => {
      for (let c = 0; c < 3; c++) {
        const q = Math.round(((v.p[c] - lo[c]) / ext[c]) * 65535);
        P[i * 4 + c] = q, (qlo[c] = Math.min(qlo[c], q)), (qhi[c] = Math.max(qhi[c], q));
      }
      for (let c = 0; c < 2; c++) {
        if (!(v.uv[c] >= 0 && v.uv[c] <= 1)) throw new Error("write: a UV outside 0 to 1 in " + m.name);
        T[i * 2 + c] = Math.round(v.uv[c] * 65535);
      }
      for (let k = 0; k < 4; k++) {
        if (v.joints[k] > 255) throw new Error("write: joint " + v.joints[k]);
        J[i * 4 + k] = v.joints[k];
      }
      // weights in 255ths summing to 255: the rounding's remainder goes to the heaviest
      const w = v.weights.map((x) => Math.round(x * 255));
      w[0] += 255 - w.reduce((a, b) => a + b, 0);
      for (let k = 0; k < 4; k++) W[i * 4 + k] = w[k];
    });
    const ix = n > 65535 ? Uint32Array.from(m.index) : Uint16Array.from(m.index);
    const attributes = {
      POSITION: accessor(P, U16, "VEC3", n, { normalized: true, min: qlo, max: qhi, target: 34962, stride: 8 }),
      TEXCOORD_0: accessor(T, U16, "VEC2", n, { normalized: true, target: 34962 }),
      JOINTS_0: accessor(J, U8, "VEC4", n, { target: 34962 }),
      WEIGHTS_0: accessor(W, U8, "VEC4", n, { normalized: true, target: 34962 }),
    };
    const indices = accessor(ix, n > 65535 ? U32 : U16, "SCALAR", m.index.length, { target: 34963 });
    meshDefs.push({ name: m.name, primitives: [{ attributes, indices, material: m.material }] });
  }
  const imageDefs = images.map((b) => ({ bufferView: view(b), mimeType: "image/webp" }));

  const nJ = sk.names.length;
  const nodes = sk.names.map((name, h) => {
    const n = { name, rotation: sk.local[h].r.map(f32), translation: sk.local[h].t.map(f32) };
    const kids = sk.parent.map((p, c) => (p === h ? c : -1)).filter((c) => c >= 0);
    if (kids.length) n.children = kids;
    return n;
  });
  meshDefs.forEach((m, i) => nodes.push({ name: m.name, mesh: i, skin: 0 }));
  const json = {
    asset: { version: "2.0", generator: "DungeonRaze asset step" },
    extensionsUsed: ["EXT_texture_webp", "KHR_mesh_quantization"],
    extensionsRequired: ["EXT_texture_webp", "KHR_mesh_quantization"],
    scene: 0,
    scenes: [{ nodes: [0, ...meshDefs.map((_, i) => nJ + i)] }],
    nodes,
    skins: [{ inverseBindMatrices: ibmAcc, joints: sk.names.map((_, h) => h), skeleton: 0 }],
    meshes: meshDefs,
    materials: materials.map((m) => ({ name: m.name, pbrMetallicRoughness: { baseColorTexture: { index: m.image }, metallicFactor: 0 }, doubleSided: true })),
    textures: images.map((_, i) => ({ sampler: 0, extensions: { EXT_texture_webp: { source: i } } })),
    samplers: [{ magFilter: 9729, minFilter: 9987 }],
    images: imageDefs,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: 0 }],
  };
  return { bytes: container(json, chunks, at), step: ext.map((e) => e / 65535) };
}

// The binary container: the JSON (padded with spaces) and the chunks, which
// run `at` bytes, as one binary chunk padded to 4.
function container(json, chunks, at) {
  const padTo4 = (n) => (n + 3) & ~3;
  const binLen = padTo4(at);
  json.buffers[0].byteLength = binLen;
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = padTo4(jsonBytes.length);
  const total = 12 + 8 + jsonLen + 8 + binLen;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true), dv.setUint32(4, 2, true), dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true), dv.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  out.fill(0x20, 20 + jsonBytes.length, 20 + jsonLen); // JSON is padded with spaces
  let p = 20 + jsonLen;
  dv.setUint32(p, binLen, true), dv.setUint32(p + 4, 0x004e4942, true);
  p += 8;
  for (const c of chunks) out.set(c, p), (p += c.byteLength);
  return out;
}

// A clip set: the house joints as nodes at their bind (the body's locals), one
// skin of them in house order with their inverse bind matrices and no mesh,
// and one animation per clip. Every channel of a clip shares one input (frames
// at 1/30 s). The pelvis's translation is FLOAT; every joint but the root has
// a rotation channel, normalised SHORT, all of a clip's in one buffer view.
// sk: { names, parent, local, ibm }; clips: [{ name, frames, rot, hip }].
export function writeClips(sk, clips) {
  const chunks = [], views = [], accessors = [];
  let at = 0;
  const view = (bytes) => {
    const pad = (4 - (at % 4)) % 4;
    if (pad) chunks.push(new Uint8Array(pad)), (at += pad);
    views.push({ buffer: 0, byteOffset: at, byteLength: bytes.byteLength });
    chunks.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    at += bytes.byteLength;
    return views.length - 1;
  };
  const nJ = sk.names.length, pelvis = sk.names.indexOf("pelvis");
  const ibm = new Float32Array(nJ * 16);
  sk.ibm.forEach((m, h) => ibm.set(m, h * 16));
  accessors.push({ bufferView: view(ibm), componentType: F32, count: nJ, type: "MAT4" });
  const animations = clips.map((c) => {
    const times = Float32Array.from({ length: c.frames }, (_, f) => f / 30);
    const input = accessors.push({ bufferView: view(times), componentType: F32, count: c.frames, type: "SCALAR", min: [0], max: [times[c.frames - 1]] }) - 1;
    const hip = accessors.push({ bufferView: view(Float32Array.from(c.hip)), componentType: F32, count: c.frames, type: "VEC3" }) - 1;
    // rotations, joint after joint, each joint's frames together
    const q = new Int16Array((nJ - 1) * c.frames * 4);
    for (let h = 1; h < nJ; h++)
      for (let f = 0; f < c.frames; f++)
        for (let k = 0; k < 4; k++) q[((h - 1) * c.frames + f) * 4 + k] = Math.round(c.rot[(f * nJ + h) * 4 + k] * 32767);
    const rv = view(q);
    const samplers = [{ input, output: hip }], channels = [{ sampler: 0, target: { node: pelvis, path: "translation" } }];
    for (let h = 1; h < nJ; h++) {
      const output = accessors.push({ bufferView: rv, byteOffset: (h - 1) * c.frames * 8, componentType: I16, normalized: true, count: c.frames, type: "VEC4" }) - 1;
      channels.push({ sampler: samplers.push({ input, output }) - 1, target: { node: h, path: "rotation" } });
    }
    return { name: c.name, channels, samplers };
  });
  const nodes = sk.names.map((name, h) => {
    const n = { name, rotation: sk.local[h].r.map(f32), translation: sk.local[h].t.map(f32) };
    const kids = sk.parent.map((p, c) => (p === h ? c : -1)).filter((c) => c >= 0);
    if (kids.length) n.children = kids;
    return n;
  });
  const json = {
    asset: { version: "2.0", generator: "DungeonRaze asset step" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    skins: [{ inverseBindMatrices: 0, joints: sk.names.map((_, h) => h), skeleton: 0 }],
    animations,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: 0 }],
  };
  return container(json, chunks, at);
}

const f32 = (x) => Math.fround(x);
