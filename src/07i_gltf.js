// ---------- glTF binary reader ----------
// Reads only what the asset step writes (docs/notes/characters.md, "The model
// reader"): no DOM, no WebGL, no fetch. A later task adds those below.

// glTF component types: [typed array, bytes]
const gltfComp = {
  5120: [Int8Array, 1],
  5121: [Uint8Array, 1],
  5122: [Int16Array, 2],
  5123: [Uint16Array, 2],
  5125: [Uint32Array, 4],
  5126: [Float32Array, 4],
};
const gltfTypeSize = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function gltfParse(buf) {
  const fail = (what) => {
    throw new Error("gltf: " + what);
  };
  if (Object.prototype.toString.call(buf) !== "[object ArrayBuffer]") fail("not an ArrayBuffer");

  // ---- the container ----
  if (buf.byteLength < 12) fail("a file of " + buf.byteLength + " bytes runs past its 12-byte header");
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) fail("bad magic number 0x" + dv.getUint32(0, true).toString(16));
  if (dv.getUint32(4, true) !== 2) fail("version " + dv.getUint32(4, true) + ", not 2");
  const total = dv.getUint32(8, true);
  if (total > buf.byteLength) fail("length " + total + " runs past the buffer (" + buf.byteLength + " bytes)");
  let json = null,
    bin = null; // bin: { at, len } inside buf
  for (let p = 12; p < total;) {
    if (p + 8 > total) fail("a chunk header at " + p + " runs past the file length " + total);
    const len = dv.getUint32(p, true),
      type = dv.getUint32(p + 4, true);
    if (p + 8 + len > total) fail("a chunk of " + len + " bytes at " + p + " runs past the file length " + total);
    if (type === 0x4e4f534a && !json) {
      try {
        json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, p + 8, len)));
      } catch (e) {
        fail("the JSON chunk does not parse (" + e.message + ")");
      }
    } else if (type === 0x004e4942 && !bin) bin = { at: p + 8, len };
    p += 8 + len;
  }
  if (!json) fail("no JSON chunk");
  if (!json.asset || String(json.asset.version).split(".")[0] !== "2") fail("asset version is not 2");
  for (const x of json.extensionsRequired || [])
    if (x !== "KHR_mesh_quantization" && x !== "EXT_texture_webp") fail("requires the extension " + x);
  if ((json.skins || []).length > 1) fail("holds " + json.skins.length + " skins, not one");
  for (const b of json.buffers || []) if (b.uri !== undefined) fail("a buffer held by a uri, not in the file");

  // ---- accessors ----
  const views = json.bufferViews || [],
    accs = json.accessors || [],
    nodes = json.nodes || [];
  const accOf = (i, what) => {
    const a = accs[i];
    if (!a) fail(what + " names accessor " + i + ", which does not exist");
    if (a.sparse) fail(what + " is a sparse accessor");
    if (a.bufferView === undefined) fail(what + " has no buffer view");
    const ct = gltfComp[a.componentType],
      n = gltfTypeSize[a.type];
    if (!ct) fail(what + " has component type " + a.componentType);
    if (!n) fail(what + " has type " + a.type);
    return { a, ct, n };
  };
  // The bytes of accessor `i` as a typed array of its own component type: a
  // view onto buf where its offset suits the type, otherwise a copy. Only a
  // vertex attribute (`attr`) may sit in a buffer view with a byte stride; its
  // data then runs from the first element to the end of the last, `stride`
  // bytes apart. `stride` is 0 when the elements are tightly packed.
  const readAcc = (i, what, attr) => {
    const { a, ct, n } = accOf(i, what);
    const v = views[a.bufferView];
    if (!v) fail(what + " names buffer view " + a.bufferView + ", which does not exist");
    const elem = n * ct[1];
    let stride = v.byteStride || 0;
    if (stride && !attr) fail(what + " is in a buffer view with a byte stride");
    if (stride && (stride < elem || stride % ct[1]))
      fail(what + " has a byte stride of " + stride + " for elements of " + elem + " bytes");
    if (stride === elem) stride = 0;
    if (v.buffer !== 0 || !bin) fail(what + " is not in the file's binary chunk");
    const count = a.count,
      bytes = !(count > 0) ? 0 : stride ? (count - 1) * stride + elem : count * elem,
      rel = (v.byteOffset || 0) + (a.byteOffset || 0);
    if (!(count >= 0) || (v.byteOffset || 0) + v.byteLength > bin.len || (a.byteOffset || 0) + bytes > v.byteLength)
      fail(what + " (" + count + " x " + a.type + ") runs past its buffer view or the binary chunk");
    const at = bin.at + rel;
    if (at + bytes > total) fail(what + " runs past the end of the file");
    const len = bytes / ct[1];
    const data = at % ct[1] === 0 ? new ct[0](buf, at, len) : new ct[0](buf.slice(at, at + bytes));
    return { data, count, size: n, type: a.componentType, norm: !!a.normalized, stride };
  };

  // ---- joints ----
  const skin = (json.skins || [])[0];
  const nodeIds = skin ? skin.joints : nodes.map((_, i) => i); // no skin: every node, in file order
  const jointOf = new Map(nodeIds.map((n, j) => [n, j]));
  const parentNode = new Map();
  nodes.forEach((nd, i) => (nd.children || []).forEach((c) => parentNode.set(c, i)));
  const joints = nodeIds.map((n) => {
    const nd = nodes[n];
    if (!nd) fail("a joint names node " + n + ", which does not exist");
    if (nd.matrix) fail("joint " + (nd.name || n) + " is given as a matrix");
    return {
      name: nd.name || "node" + n,
      parent: parentNode.has(n) && jointOf.has(parentNode.get(n)) ? jointOf.get(parentNode.get(n)) : -1,
      t: nd.translation ? nd.translation.slice() : [0, 0, 0],
      r: nd.rotation ? nd.rotation.slice() : [0, 0, 0, 1],
      s: nd.scale ? nd.scale.slice() : [1, 1, 1],
    };
  });
  let ibm = null;
  if (skin && skin.inverseBindMatrices !== undefined) {
    const m = readAcc(skin.inverseBindMatrices, "the inverse bind matrices");
    if (m.type !== 5126 || m.size !== 16) fail("the inverse bind matrices are not Float32 MAT4");
    if (m.count !== joints.length)
      fail("the inverse bind matrices number " + m.count + " for " + joints.length + " joints");
    ibm = m.data;
  }

  // ---- meshes ----
  const meshes = [];
  for (const mesh of json.meshes || []) {
    const name = mesh.name || "mesh" + meshes.length;
    for (const prim of mesh.primitives || []) {
      if (prim.mode !== undefined && prim.mode !== 4)
        fail("mesh " + name + " has primitive mode " + prim.mode + ", not triangles");
      if (prim.targets) fail("mesh " + name + " has morph targets");
      const attrs = {};
      let verts = -1;
      for (const k of ["POSITION", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"]) {
        const ai = (prim.attributes || {})[k];
        if (ai === undefined) fail("mesh " + name + " has no " + k);
        const r = readAcc(ai, "mesh " + name + " " + k, true);
        if (verts >= 0 && r.count !== verts)
          fail("mesh " + name + " has " + r.count + " " + k + " for " + verts + " vertices");
        verts = r.count;
        attrs[k] = { data: r.data, size: r.size, type: r.type, norm: r.norm, stride: r.stride };
      }
      if (prim.indices === undefined) fail("mesh " + name + " has no indices");
      const ix = readAcc(prim.indices, "mesh " + name + " indices");
      if (ix.size !== 1 || (ix.type !== 5123 && ix.type !== 5125))
        fail("mesh " + name + " has indices of component type " + ix.type);
      if (ix.count % 3) fail("mesh " + name + " has " + ix.count + " indices, not a multiple of 3");
      let image = null;
      if (prim.material !== undefined) {
        const mat = (json.materials || [])[prim.material];
        if (!mat) fail("mesh " + name + " names material " + prim.material + ", which does not exist");
        const bc = mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture;
        if (bc) {
          const tex = (json.textures || [])[bc.index];
          if (!tex) fail("mesh " + name + " names texture " + bc.index + ", which does not exist");
          const si =
            tex.source !== undefined
              ? tex.source
              : tex.extensions && tex.extensions.EXT_texture_webp && tex.extensions.EXT_texture_webp.source;
          const im = (json.images || [])[si];
          if (!im) fail("mesh " + name + " names image " + si + ", which does not exist");
          if (im.bufferView === undefined) fail("mesh " + name + " has an image held by a uri, not in the file");
          const v = views[im.bufferView];
          if (!v || v.buffer !== 0 || !bin) fail("mesh " + name + " has an image outside the binary chunk");
          const o = v.byteOffset || 0;
          if (o + v.byteLength > bin.len) fail("the image of mesh " + name + " runs past the binary chunk");
          image = { bytes: new Uint8Array(buf, bin.at + o, v.byteLength), mime: im.mimeType };
        }
      }
      meshes.push({ name, tris: ix.count / 3, attrs, index: ix.data, image });
    }
  }

  // ---- clips ----
  const clips = {};
  (json.animations || []).forEach((an, ai) => {
    const name = an.name || "anim" + ai;
    if (clips[name]) fail("two animations are named " + name);
    const what = "clip " + name;
    let times = null,
      timesFrom = "";
    const rotOf = new Map(); // joint -> { data, norm }
    let hipJoint = -1,
      hipData = null;
    for (const ch of an.channels || []) {
      const sm = (an.samplers || [])[ch.sampler];
      if (!sm) fail(what + " names sampler " + ch.sampler + ", which does not exist");
      if (sm.interpolation && sm.interpolation !== "LINEAR" && sm.interpolation !== "STEP")
        fail(what + " has " + sm.interpolation + " interpolation");
      const j = jointOf.get(ch.target.node);
      if (j === undefined) fail(what + " animates node " + ch.target.node + ", which is not a joint");
      const path = ch.target.path;
      if (path !== "rotation" && path !== "translation")
        fail(what + " animates " + path + ", not rotation or translation");
      const inp = readAcc(sm.input, what + " input");
      if (inp.type !== 5126 || inp.size !== 1) fail(what + " has an input that is not Float32 SCALAR");
      if (!times) {
        times = inp.data;
        timesFrom = joints[j].name + " " + path;
      } else if (inp.count !== times.length || inp.data.some((x, i) => Math.abs(x - times[i]) > 1e-5))
        fail(what + " has " + joints[j].name + " " + path + " on a different input from " + timesFrom);
      const out = readAcc(sm.output, what + " output");
      if (out.count !== inp.count) fail(what + " has " + out.count + " outputs for " + inp.count + " inputs");
      if (path === "rotation") {
        if (out.size !== 4) fail(what + " has rotations that are not VEC4");
        if (out.type !== 5126 && !(out.norm && (out.type === 5122 || out.type === 5120)))
          fail(what + " has rotations of component type " + out.type + (out.norm ? "" : " not normalised"));
        if (rotOf.has(j)) fail(what + " drives the rotation of " + joints[j].name + " twice");
        rotOf.set(j, out);
      } else {
        if (out.size !== 3 || out.type !== 5126) fail(what + " has a translation that is not Float32 VEC3");
        if (hipData)
          fail(what + " has translation channels on two joints, " + joints[hipJoint].name + " and " + joints[j].name);
        hipJoint = j;
        hipData = out.data;
      }
    }
    if (!times) fail(what + " has no channels");
    const frames = times.length;
    if (frames < 1) fail(what + " has no keys");
    let fps = 30;
    if (frames > 1) {
      const dt = (times[frames - 1] - times[0]) / (frames - 1);
      if (!(dt > 0)) fail(what + " has an input that does not rise");
      for (let i = 1; i < frames; i++)
        if (Math.abs(times[i] - times[i - 1] - dt) > Math.max(1e-5, dt * 0.01))
          fail(what + " has an input that is not evenly spaced (key " + i + ")");
      fps = 1 / dt;
      if (Math.abs(fps - Math.round(fps)) < 1e-3) fps = Math.round(fps);
    }
    const nj = joints.length,
      rot = new Float32Array(frames * nj * 4);
    for (let f = 0; f < frames; f++)
      for (let j = 0; j < nj; j++) {
        const o = (f * nj + j) * 4,
          d = rotOf.get(j);
        if (!d) rot.set(joints[j].r, o);
        else if (d.type === 5126) for (let k = 0; k < 4; k++) rot[o + k] = d.data[f * 4 + k];
        else {
          const m = d.type === 5122 ? 32767 : 127;
          for (let k = 0; k < 4; k++) rot[o + k] = Math.max(d.data[f * 4 + k] / m, -1);
        }
      }
    let hip = null;
    if (hipData) {
      const rest = joints[hipJoint].t;
      hip = new Float32Array(frames * 3);
      for (let f = 0; f < frames; f++) for (let k = 0; k < 3; k++) hip[f * 3 + k] = hipData[f * 3 + k] - rest[k];
    }
    clips[name] = { fps, frames, dur: (frames - 1) / fps, rot, hip };
  });

  return { joints, ibm, meshes, clips };
}
