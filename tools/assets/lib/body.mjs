// Bodies: the parts of a recipe merged onto one rebound skeleton, a head and
// hands cut from a full body by joint weight, the fingers folded into a fist
// for a body without finger joints, welded and simplified to a budget.
import { MeshoptSimplifier } from "meshoptimizer";
import { mul, xform, sub } from "./mat.mjs";
import { FINGER, rebind, restWorld } from "./skeleton.mjs";

// Every triangle primitive of a source file, with its material's name and the
// file name of its base-colour image. Joints are the file's skin indices.
export function readParts(doc) {
  const { json } = doc;
  const out = [];
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    const mesh = json.meshes[node.mesh];
    for (const p of mesh.primitives) {
      if (p.mode !== undefined && p.mode !== 4) throw new Error(doc.name + ": " + mesh.name + " is not triangles");
      const A = p.attributes;
      for (const k of ["POSITION", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"])
        if (A[k] === undefined) throw new Error(doc.name + ": " + mesh.name + " has no " + k);
      const mat = json.materials[p.material];
      const bc = mat.pbrMetallicRoughness.baseColorTexture;
      const image = json.images[json.textures[bc.index].source].uri;
      const pos = doc.acc(A.POSITION), weights = doc.acc(A.WEIGHTS_0).data;
      // weights are made to sum to exactly 1 here; the files' own sums are within float rounding
      for (let i = 0; i < pos.count; i++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += weights[i * 4 + k];
        for (let k = 0; k < 4; k++) weights[i * 4 + k] /= s;
      }
      out.push({
        part: mesh.name, material: mat.name, image: decodeURIComponent(image), count: pos.count,
        pos: pos.data, uv: doc.acc(A.TEXCOORD_0).data, joints: doc.acc(A.JOINTS_0).data, weights,
        index: Uint32Array.from(doc.acc(p.indices).data),
      });
    }
  }
  return out;
}

const HEAD = /^(neck_01|Head)$/;
const HAND = /^(hand_[lr]|(thumb|index|middle|ring|pinky)_0\d_[lr])$/;

// The weight a vertex of a source part gives to joints whose house names match `re`.
const share = (pr, rb, i, re) => {
  let s = 0;
  for (let k = 0; k < 4; k++) if (re.test(rb.names[rb.remap[pr.joints[i * 4 + k]]])) s += pr.weights[i * 4 + k];
  return s;
};

// The parts merged onto one skeleton: the first part's, rebound to the house
// orientations. A head (and hands, unless the parts already have them) is cut
// from a full body: a triangle goes when all three of its vertices are weighted
// mostly to neck_01 and Head (to the hand and fingers). A piece from another
// file is carried onto the body's joints (vertex = sum of weight x body bind x
// its own inverse bind), so it moves with them; where the joints sit in the
// same place it does not move at all.
export function mergeBody(recipe, docs, house) {
  const parts = recipe.parts.map((n) => docs[n]);
  const sk = rebind(parts[0], house);
  const groups = new Map();
  const add = (doc, rb, pr, keepTri) => {
    const carry = rb !== sk ? rb.ibm.map((m, h) => mul(sk.mat[h], m)) : null;
    const used = new Map(), index = [];
    for (let t = 0; t < pr.index.length; t += 3) {
      if (!keepTri(pr.index[t], pr.index[t + 1], pr.index[t + 2])) continue;
      for (let k = 0; k < 3; k++) {
        const v = pr.index[t + k];
        if (!used.has(v)) used.set(v, used.size);
        index.push(used.get(v));
      }
    }
    if (!index.length) return;
    const key = pr.material;
    if (!groups.has(key)) groups.set(key, { material: pr.material, doc: doc.name, image: pr.image, verts: [], index: [] });
    const g = groups.get(key);
    if (g.doc !== doc.name || g.image !== pr.image) throw new Error("body: two images for material " + key);
    const base = g.verts.length, o = [0, 0, 0];
    for (const v of used.keys()) {
      const j = [], w = [];
      for (let k = 0; k < 4; k++) (j[k] = rb.remap[pr.joints[v * 4 + k]]), (w[k] = pr.weights[v * 4 + k]);
      let p = [pr.pos[v * 3], pr.pos[v * 3 + 1], pr.pos[v * 3 + 2]];
      if (carry) {
        const q = [0, 0, 0];
        for (let k = 0; k < 4; k++) {
          if (!w[k]) continue;
          xform(carry[j[k]], p[0], p[1], p[2], o, 0);
          for (let c = 0; c < 3; c++) q[c] += w[k] * o[c];
        }
        p = q;
      }
      g.verts.push({ p, uv: [pr.uv[v * 2], pr.uv[v * 2 + 1]], ...influences(j, w) });
    }
    for (const i of index) g.index.push(base + i);
  };
  for (const doc of parts) {
    const rb = doc === parts[0] ? sk : rebind(doc, house);
    rb.bind.forEach((b, h) => {
      const d = Math.hypot(...sub(b.t, sk.bind[h].t));
      if (d > 1e-3) throw new Error("body: " + doc.name + " puts " + sk.names[h] + " " + (d * 1000).toFixed(1) + " mm from " + parts[0].name + "'s");
    });
    for (const pr of readParts(doc)) add(doc, rb, pr, () => true);
  }
  const mostly = (doc, re) => {
    const rb = rebind(doc, house);
    for (const pr of readParts(doc)) {
      const ok = (v) => share(pr, rb, v, re) > 0.5;
      add(doc, rb, pr, (a, b, c) => ok(a) && ok(b) && ok(c));
    }
  };
  // do the parts already have hands?
  let handVerts = 0;
  for (const doc of parts) {
    const rb = doc === parts[0] ? sk : rebind(doc, house);
    for (const pr of readParts(doc)) for (let i = 0; i < pr.count; i++) if (share(pr, rb, i, HAND) > 0.5) handVerts++;
  }
  if (recipe.head) mostly(docs[recipe.head], HEAD);
  if (recipe.hands && !handVerts) mostly(docs[recipe.hands], HAND);
  return { sk, groups: [...groups.values()], handsFromParts: handVerts > 0 };
}

// Four influences, heaviest first (a tie by joint), the same joint added
// together, summing to 1; an empty slot is joint 0 with weight 0.
function influences(j, w) {
  const m = new Map();
  for (let k = 0; k < j.length; k++) if (w[k] > 0) m.set(j[k], (m.get(j[k]) || 0) + w[k]);
  const e = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4);
  const s = e.reduce((a, x) => a + x[1], 0);
  const joints = [0, 0, 0, 0], weights = [0, 0, 0, 0];
  e.forEach(([jj, ww], k) => ((joints[k] = jj), (weights[k] = ww / s)));
  return { joints, weights };
}

// A body without finger joints: the fingers are posed into the fist (each
// vertex skinned through the posed skeleton), their weights given to the hand
// of their side, and the finger joints dropped from the skeleton.
export function foldFingers(body, fistLocal) {
  const { sk } = body;
  const posed = restWorld(sk, fistLocal).map((m, h) => mul(m, sk.ibm[h]));
  const keep = sk.names.map((n, h) => h).filter((h) => !FINGER.test(sk.names[h]));
  const to = sk.names.map((n, h) => (FINGER.test(n) ? keep.indexOf(sk.names.indexOf("hand_" + n.slice(-1))) : keep.indexOf(h)));
  const o = [0, 0, 0];
  for (const g of body.groups)
    for (const v of g.verts) {
      if (!v.joints.some((j, k) => v.weights[k] && FINGER.test(sk.names[j]))) {
        Object.assign(v, influences(v.joints.map((j) => to[j]), v.weights));
        continue;
      }
      const q = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        if (!v.weights[k]) continue;
        xform(posed[v.joints[k]], v.p[0], v.p[1], v.p[2], o, 0);
        for (let c = 0; c < 3; c++) q[c] += v.weights[k] * o[c];
      }
      v.p = q;
      Object.assign(v, influences(v.joints.map((j) => to[j]), v.weights));
    }
  const pick = (a) => keep.map((h) => a[h]);
  const names = pick(sk.names);
  body.sk = { ...sk, names, parent: keep.map((h) => (sk.parent[h] < 0 ? -1 : keep.indexOf(sk.parent[h]))),
    bind: pick(sk.bind), mat: pick(sk.mat), ibm: pick(sk.ibm), local: pick(sk.local) };
}

// Identical vertices (position, UV, joints and weights) made one, per group.
export function weld(body) {
  for (const g of body.groups) {
    const seen = new Map(), verts = [], remap = [];
    for (const v of g.verts) {
      const key = [...v.p, ...v.uv, ...v.joints, ...v.weights].join(",");
      if (!seen.has(key)) seen.set(key, verts.push(v) - 1);
      remap.push(seen.get(key));
    }
    const index = [];
    for (let t = 0; t < g.index.length; t += 3) {
      const a = remap[g.index[t]], b = remap[g.index[t + 1]], c = remap[g.index[t + 2]];
      if (a !== b && b !== c && a !== c) index.push(a, b, c); // a triangle welded to nothing is dropped
    }
    g.verts = verts, g.index = index;
  }
}

// Boundary edges of the whole body, its vertices made one by exact position
// across groups (so a UV seam or a material border is not a boundary): edges
// used by one triangle. `was` (a Set of position keys) counts too the boundary
// edges with an end that was not on the boundary before, which a crack would make.
export function boundary(groups, was) {
  const id = new Map(), edges = new Map(), pk = (v) => v.p.join(",");
  for (const g of groups)
    for (let t = 0; t < g.index.length; t += 3) {
      const k = [0, 1, 2].map((i) => {
        const key = pk(g.verts[g.index[t + i]]);
        if (!id.has(key)) id.set(key, id.size);
        return id.get(key);
      });
      for (let e = 0; e < 3; e++) {
        const a = k[e], b = k[(e + 1) % 3], ek = a < b ? a * 1e7 + b : b * 1e7 + a;
        edges.set(ek, (edges.get(ek) || 0) + 1);
      }
    }
  const keys = [...id.keys()], onB = new Set();
  let n = 0, fresh = 0;
  for (const [ek, c] of edges) {
    if (c !== 1) continue;
    n++;
    const a = keys[Math.floor(ek / 1e7)], b = keys[ek % 1e7];
    onB.add(a), onB.add(b);
    if (was && (!was.has(a) || !was.has(b))) fresh++;
  }
  return { edges: n, fresh, verts: onB };
}

// One level of detail: the whole body simplified together to `budget`
// triangles, then split back into its groups, each with only its own vertices.
// Collapses only move a vertex onto another one, so every vertex kept is one
// of the input's, UVs and weights unchanged. First pass: seams and borders
// kept, small loose pieces (buckles, rivets) pruned, up to `opts.error`
// (relative to the body's size). If that cannot reach the budget, a second
// pass may collapse across UV seams within a material, never across a border
// between materials. `smeared` counts triangles left spanning two UV islands.
export async function simplify(groups, budget, opts) {
  await MeshoptSimplifier.ready;
  const verts = [], index = [], groupOf = [];
  groups.forEach((g, gi) => {
    const base = verts.length;
    for (const v of g.verts) verts.push(v), groupOf.push(gi);
    for (const i of g.index) index.push(base + i);
  });
  const pos = new Float32Array(verts.length * 3), uv = new Float32Array(verts.length * 2);
  verts.forEach((v, i) => (pos.set(v.p, i * 3), uv.set(v.uv, i * 2)));
  const w = [opts.uvWeight, opts.uvWeight];
  let ix = Uint32Array.from(index), err = 0, passes = 0;
  if (ix.length / 3 > budget) {
    [ix, err] = MeshoptSimplifier.simplifyWithAttributes(ix, pos, 3, uv, 2, w, null, budget * 3, opts.error, ["Prune"]);
    passes = 1;
  }
  if (ix.length / 3 > budget) {
    const at = new Map(); // which groups have a vertex at each position
    verts.forEach((v, i) => {
      const k = v.p.join(",");
      at.set(k, (at.get(k) || 0) | (1 << groupOf[i]));
    });
    const protect = Uint8Array.from(verts, (v) => (at.get(v.p.join(",")) & (at.get(v.p.join(",")) - 1) ? 2 : 0));
    let e2;
    [ix, e2] = MeshoptSimplifier.simplifyWithAttributes(ix, pos, 3, uv, 2, w, protect, budget * 3, 1, ["Permissive"]);
    err = Math.max(err, e2);
    passes = 2;
  }
  // UV islands of the input: vertices joined by its triangles
  const up = verts.map((_, i) => i), find = (x) => (up[x] === x ? x : (up[x] = find(up[x])));
  for (let t = 0; t < index.length; t += 3) (up[find(index[t])] = find(index[t + 1])), (up[find(index[t + 1])] = find(index[t + 2]));
  const out = groups.map((g) => ({ ...g, verts: [], index: [], _m: new Map() }));
  let mixed = 0, smeared = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const gs = [groupOf[ix[t]], groupOf[ix[t + 1]], groupOf[ix[t + 2]]];
    if (gs[0] !== gs[1] || gs[1] !== gs[2]) {
      mixed++;
      continue;
    }
    if (find(ix[t]) !== find(ix[t + 1]) || find(ix[t + 1]) !== find(ix[t + 2])) smeared++;
    const g = out[gs[0]];
    for (let k = 0; k < 3; k++) {
      const v = ix[t + k];
      if (!g._m.has(v)) g._m.set(v, g.verts.push(verts[v]) - 1);
      g.index.push(g._m.get(v));
    }
  }
  out.forEach((g) => delete g._m);
  const tris = out.reduce((s, g) => s + g.index.length / 3, 0);
  return { groups: out.filter((g) => g.index.length), err, passes, mixed, smeared, tris };
}
