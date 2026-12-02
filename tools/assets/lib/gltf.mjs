// Reads a source glTF (a .gltf with its .bin beside it) as data. The step never
// runs anything from a pack: it parses JSON and copies numbers out of buffers.

const COMP = { 5120: [Int8Array, 1, 127], 5121: [Uint8Array, 1, 255], 5122: [Int16Array, 2, 32767],
  5123: [Uint16Array, 2, 65535], 5125: [Uint32Array, 4, 0], 5126: [Float32Array, 4, 0] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// json: the parsed .gltf; read(uri) returns the bytes of a file beside it.
export function gltfDoc(name, json, read) {
  const buffers = (json.buffers || []).map((b) => {
    if (!b.uri || /^data:/.test(b.uri)) throw new Error(name + ": a buffer not in a file beside it");
    return read(decodeURIComponent(b.uri));
  });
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

// A glTF binary held in memory (the step reads back what it wrote).
export function glbDoc(name, bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const binAt = 20 + jsonLen + 8, bin = bytes.subarray(binAt, binAt + dv.getUint32(20 + jsonLen, true));
  return gltfDoc(name, { ...json, buffers: [{ uri: "bin" }] }, () => bin);
}
