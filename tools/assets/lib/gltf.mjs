// Reads a source glTF (a .gltf with its .bin beside it, or a .glb) as data. The
// step never runs anything from a pack: it parses JSON and copies numbers out of
// buffers. A .glb may use EXT_meshopt_compression (Mesh2Motion's do): each
// compressed view is decoded into its fallback buffer before anything is read.
import { MeshoptDecoder } from "meshoptimizer";

await MeshoptDecoder.ready;

const COMP = { 5120: [Int8Array, 1, 127], 5121: [Uint8Array, 1, 255], 5122: [Int16Array, 2, 32767],
  5123: [Uint16Array, 2, 65535], 5125: [Uint32Array, 4, 0], 5126: [Float32Array, 4, 0] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// json: the parsed .gltf; read(uri) returns the bytes of a file beside it; bin
// is a .glb's binary chunk (its buffer 0).
export function gltfDoc(name, json, read, bin) {
  const MESHOPT = "EXT_meshopt_compression";
  for (const x of json.extensionsRequired || [])
    if (x !== MESHOPT && x !== "KHR_mesh_quantization" && x !== "EXT_texture_webp") throw new Error(name + ": requires " + x);
  const buffers = (json.buffers || []).map((b, i) => {
    if (b.uri === undefined && i === 0 && bin) return bin;
    // a fallback buffer holds nothing in the file: the compressed views are decoded into it below
    if (b.uri === undefined && b.extensions && b.extensions[MESHOPT] && b.extensions[MESHOPT].fallback) return new Uint8Array(b.byteLength);
    if (!b.uri || /^data:/.test(b.uri)) throw new Error(name + ": a buffer not in a file beside it");
    return read(decodeURIComponent(b.uri));
  });
  for (const v of json.bufferViews || []) {
    const c = v.extensions && v.extensions[MESHOPT];
    if (!c) continue;
    const src = buffers[c.buffer], at = src.byteOffset + (c.byteOffset || 0);
    const out = new Uint8Array(c.count * c.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, c.count, c.byteStride, new Uint8Array(src.buffer, at, c.byteLength), c.mode, c.filter || "NONE");
    buffers[v.buffer].set(out, v.byteOffset || 0);
  }
  // accessor i as plain numbers: normalised integers become floats in [-1, 1] or [0, 1]
  const acc = (i) => {
    const a = json.accessors[i];
    if (a.sparse) throw new Error(name + ": accessor " + i + " is sparse");
    const [T, bytes, norm] = COMP[a.componentType],
      n = SIZE[a.type],
      v = json.bufferViews[a.bufferView],
      buf = buffers[v.buffer],
      stride = v.byteStride || n * bytes,
      base = buf.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0);
    const out = a.normalized || T === Float32Array ? new Float64Array(a.count * n) : new Uint32Array(a.count * n);
    const dv = new DataView(buf.buffer);
    const get = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType];
    for (let e = 0; e < a.count; e++)
      for (let k = 0; k < n; k++) {
        let x = dv[get](base + e * stride + k * bytes, true);
        if (a.normalized) x = Math.max(x / norm, -1);
        out[e * n + k] = x;
      }
    return { data: out, count: a.count, size: n };
  };
  return { name, json, acc };
}

// A glTF binary held in memory: a source .glb, or what the step wrote, read back.
export function glbDoc(name, bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(16, true) !== 0x4e4f534a) throw new Error(name + ": not a glTF binary");
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const binAt = 20 + jsonLen + 8, bin = bytes.subarray(binAt, binAt + dv.getUint32(20 + jsonLen, true));
  return gltfDoc(name, json, () => {
    throw new Error(name + ": a buffer held by a uri");
  }, bin);
}
