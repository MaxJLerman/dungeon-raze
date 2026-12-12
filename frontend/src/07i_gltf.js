// ---------- glTF binary reader, and the asset library ----------
// gltfParse reads only what the asset step writes (docs/notes/characters.md,
// "The model reader"): no DOM, no WebGL, no fetch, so a Node test can run it.
// ASSETS, below it, fetches the files and holds them on the page.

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

// The asset library (docs/notes/characters.md, "The asset library"). want(kind, name)
// asks for a body or a clip set once and says how it stands: "loading",
// "ready" or "failed". The manifest is fetched first, once. A file that does
// not arrive or does not parse is "failed" for the page's life, with one
// console.warn naming it, and is never asked for again; a page on file: can
// fetch nothing and fails everything at once. Bodies and their textures and
// meshes are uploaded once and shared by every figure that draws them.
const ASSETS = (() => {
  // the key a clip set's hip is held under, which no clip's name can be
  const HIP = Symbol("hip");
  const KEY = { body: "bodies", clips: "clips" },
    st = { body: Object.create(null), clips: Object.create(null) },
    got = { body: Object.create(null), clips: Object.create(null) },
    BM = { colorSpaceConversion: "none", premultiplyAlpha: "none" };
  let man = null,
    manSt = null, // null (not asked), "loading", "ready" or "failed"
    pending = 0;
  const warn = (what, e) => console.warn("assets: could not load " + what + (e ? " (" + (e.message || e) + ")" : ""));
  function want(kind, name) {
    if ((kind !== "body" && kind !== "clips") || location.protocol === "file:") return "failed";
    const s = st[kind][name];
    if (s) return s;
    if (manSt === "failed") return (st[kind][name] = "failed");
    st[kind][name] = "loading";
    if (manSt === "ready") start(kind, name);
    else if (!manSt) loadManifest();
    return st[kind][name];
  }
  function loadManifest() {
    manSt = "loading";
    pending++;
    fetch("assets/manifest.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then((m) => {
        // version 1 only (frontend/tools/assets/build.mjs writes it), with both tables
        if (!m || m.v !== 1 || !m.bodies || typeof m.bodies !== "object" || !m.clips || typeof m.clips !== "object")
          throw new Error("not a manifest of version 1");
        man = m;
      })
      .then(
        () => {
          manSt = "ready";
          // what was wanted while the manifest came
          for (const kind in st) for (const name in st[kind]) if (st[kind][name] === "loading") start(kind, name);
        },
        (e) => {
          manSt = "failed";
          warn("assets/manifest.json", e);
          for (const kind in st) for (const name in st[kind]) st[kind][name] = "failed";
        },
      )
      .finally(() => pending--);
  }
  function start(kind, name) {
    const e = Object.prototype.hasOwnProperty.call(man[KEY[kind]], name) ? man[KEY[kind]][name] : null;
    if (!e || typeof e.file !== "string" || !e.file) {
      st[kind][name] = "failed";
      warn(KEY[kind] + "." + name + ": the manifest names no file");
      return;
    }
    // the pelvis height a body or a set's clips were made at: a ratio of two
    // of them scales pelvis travel, so it must be a positive number
    if (!(typeof e.hip === "number" && Number.isFinite(e.hip) && e.hip > 0)) {
      st[kind][name] = "failed";
      warn(KEY[kind] + "." + name + ": the manifest gives no hip");
      return;
    }
    const file = "assets/" + e.file;
    pending++;
    fetch(file)
      .then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.arrayBuffer();
      })
      .then((buf) => (kind === "body" ? makeBody(gltfParse(buf), e) : makeClips(gltfParse(buf), e)))
      .then(
        (v) => {
          got[kind][name] = v;
          st[kind][name] = "ready";
        },
        (err) => {
          st[kind][name] = "failed";
          // quiet: the skinned draw has already warned, once, for every body
          if (!(err && err.quiet)) warn(file, err);
        },
      )
      .finally(() => pending--);
  }
  // A body: its joints, their rest locals and inverse bind matrices, and its
  // meshes uploaded by level of detail (a mesh named "main:cloth" is of
  // "main"). Each image is decoded once, so meshes that share one (the
  // stand-in's two levels) share its texture. Every decode is waited for
  // (allSettled, so no rejection goes unhandled); if any fails, or an upload
  // throws, every bitmap is closed and every texture and mesh this body made
  // is deleted before the throw marks it failed.
  async function makeBody(p, e) {
    // the skinned program first, before anything is uploaded: if it will not
    // build, every body fails, and SKIN has warned once for all of them
    if (!SKIN.ready()) throw Object.assign(new Error("no skinned program"), { quiet: true });
    if (!p.ibm) throw new Error("no inverse bind matrices");
    // each joint's place in the manifest's joint list, which clips are written on
    // (a body may hold only some of them); a joint the list lacks fails the body
    const house = man.joints;
    if (!Array.isArray(house)) throw new Error("the manifest has no joints list");
    const map = new Int16Array(p.joints.length);
    p.joints.forEach((j, i) => {
      map[i] = house.indexOf(j.name);
      if (map[i] < 0) throw new Error("joint " + j.name + " is not in the manifest's joint list");
    });
    const at = (m) => m.image.bytes.byteOffset,
      dec = new Map();
    for (const m of p.meshes)
      if (m.image && !dec.has(at(m)))
        dec.set(at(m), createImageBitmap(new Blob([m.image.bytes], { type: m.image.mime }), BM));
    const keys = [...dec.keys()],
      res = await Promise.allSettled(dec.values()),
      texs = [],
      meshes = [],
      lods = {};
    try {
      const bad = res.find((r) => r.status === "rejected");
      if (bad) throw bad.reason;
      const tex = new Map();
      res.forEach((r, i) => {
        const t = SKIN.tex(r.value);
        texs.push(t);
        tex.set(keys[i], t);
      });
      for (const m of p.meshes) {
        const lod = m.name.split(":")[0],
          sm = SKIN.mesh(m, m.image ? tex.get(at(m)) : null);
        meshes.push(sm);
        (lods[lod] || (lods[lod] = [])).push(sm);
      }
    } catch (err) {
      SKIN.free(meshes, texs);
      throw err;
    } finally {
      for (const r of res) if (r.status === "fulfilled") r.value.close();
    }
    return {
      joints: p.joints.map((j) => j.name),
      parent: Int16Array.from(p.joints, (j) => j.parent),
      rest: p.joints.map((j) => ({ t: j.t, r: j.r, s: j.s })),
      // a copy, so the file's buffer can go
      ibm: new Float32Array(p.ibm),
      hip: e.hip,
      nJ: p.joints.length,
      map,
      hipJ: p.joints.findIndex((j) => j.name === "pelvis"),
      lods,
    };
  }
  // A clip set: each clip as gltfParse gives it with the manifest's loop, and
  // the set's hip (the pelvis rest height its clips were written for) under
  // HIP, a symbol, so it is not one of the names and cannot meet one.
  function makeClips(p, e) {
    const out = {};
    for (const name in p.clips) {
      const m = e.clips && e.clips[name];
      out[name] = Object.assign(p.clips[name], { loop: !!(m && m.loop) });
    }
    out[HIP] = e.hip;
    return out;
  }
  return {
    want,
    HIP,
    body: (name) => (st.body[name] === "ready" ? got.body[name] : null),
    clips: (set) => (st.clips[set] === "ready" ? got.clips[set] : null),
    pending: () => pending,
    get manifest() {
      return man;
    },
  };
})();
