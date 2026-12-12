// The house skeleton and the rebind (docs/notes/characters.md, "The asset step").
// Bind poses are read from a skin's inverse bind matrices, never from its nodes.
import { invert, mul, trs, rotOf, posOf, qmul, qconj, qrot, qaxis, qangle, sub, cross, xform } from "./mat.mjs";

const TIP = /leaf/; // the 12 tip joints: index_04_leaf_l, ball_leaf_r, ...
export const FINGER = /^(thumb|index|middle|ring|pinky)_/;

// A skin's joints as the file binds them: name, node, parent (skin index or
// -1) and the bind matrix (the inverse of the inverse bind matrix).
export function skinJoints(doc) {
  const { json } = doc;
  if ((json.skins || []).length !== 1) throw new Error(doc.name + ": not one skin");
  const skin = json.skins[0];
  const parentNode = new Map();
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => parentNode.set(c, i)));
  const of = new Map(skin.joints.map((n, j) => [n, j]));
  const ibm = doc.acc(skin.inverseBindMatrices).data;
  return skin.joints.map((n, j) => {
    const p = parentNode.get(n);
    const bind = invert(ibm.subarray(j * 16, j * 16 + 16));
    return { name: json.nodes[n].name, node: n, parent: of.has(p) ? of.get(p) : -1, bind };
  });
}

// Male_Ranger's joint list without the tips, in file order, with each joint's
// bind rotation and position.
export function houseSkeleton(doc) {
  const sj = skinJoints(doc);
  const keep = sj.filter((j) => !TIP.test(j.name));
  const names = keep.map((j) => j.name);
  const parent = keep.map((j) => (j.parent < 0 ? -1 : names.indexOf(sj[j.parent].name)));
  parent.forEach((p, i) => {
    if (p >= i) throw new Error("house: " + names[i] + " comes before its parent");
  });
  const bindWorld = keep.map((j) => ({ r: rotOf(j.bind), t: posOf(j.bind) }));
  return { names, parent, bindWorld };
}

// Rewrites a body's skeleton onto the house orientations. Each house joint
// keeps the body's own bind position and takes the house bind rotation; the
// inverse bind matrices and the joints' local offsets are recomputed. Vertices
// and weights are not touched: `remap` sends each of the file's skin joints to
// the house joint its weights now belong to (a tip to its parent's).
export function rebind(doc, house) {
  const sj = skinJoints(doc);
  const byName = new Map(sj.map((j, i) => [j.name, i]));
  const remap = new Int32Array(sj.length);
  sj.forEach((j, i) => {
    let k = i;
    while (TIP.test(sj[k].name)) k = sj[k].parent;
    remap[i] = house.names.indexOf(sj[k].name);
    if (remap[i] < 0) throw new Error(doc.name + ": joint " + sj[k].name + " is not a house joint");
  });
  const bind = house.names.map((n, h) => {
    const i = byName.get(n);
    if (i === undefined) throw new Error(doc.name + ": has no joint " + n);
    return { r: house.bindWorld[h].r.slice(), t: posOf(sj[i].bind) };
  });
  return withBind(doc.name, house, bind, remap, sj);
}

// From world bind rotations and positions: the matrices, their inverses and
// the local offsets a joint's node carries (the root's local is its world).
function withBind(name, house, bind, remap, sj) {
  const mat = bind.map((b) => trs(b.t, b.r));
  const ibm = mat.map(invert);
  const local = bind.map((b, h) => {
    const p = house.parent[h];
    if (p < 0) return { t: b.t.slice(), r: b.r.slice() };
    const pr = bind[p].r;
    return { t: qrot(qconj(pr), sub(b.t, bind[p].t)), r: qmul(qconj(pr), b.r) };
  });
  return { name, names: house.names, parent: house.parent, bind, mat, ibm, local, remap, source: sj };
}

// The loose fist: each finger joint's local rotation turned toward the palm.
// The palm faces (finger direction) x (thumb direction) on the left hand and
// the reverse on the right; each joint bends about (its bone) x (palm normal),
// so the bone swings toward the palm. Degrees, guesses: [01, 02, 03].
export const FIST = { finger: [40, 55, 35], thumb: [15, 25, 20] };

export function fistPose(sk) {
  const at = (n) => sk.bind[sk.names.indexOf(n)].t;
  const local = sk.local.map((l) => ({ t: l.t.slice(), r: l.r.slice() }));
  for (const s of ["l", "r"]) {
    const hand = at("hand_" + s);
    const f = sub(at("middle_01_" + s), hand), t = sub(at("thumb_01_" + s), hand);
    const n = s === "l" ? cross(f, t) : cross(t, f);
    for (const finger of ["thumb", "index", "middle", "ring", "pinky"]) {
      const deg = FIST[finger === "thumb" ? "thumb" : "finger"];
      for (let k = 1; k <= 3; k++) {
        const h = sk.names.indexOf(finger + "_0" + k + "_" + s);
        // the bone runs to the next joint; the last one keeps the one before's direction
        const from = k < 3 ? h : sk.names.indexOf(finger + "_02_" + s);
        const to = k < 3 ? sk.names.indexOf(finger + "_0" + (k + 1) + "_" + s) : h;
        const bone = sub(sk.bind[to].t, sk.bind[from].t);
        const axis = qrot(qconj(sk.bind[h].r), cross(bone, n)); // into the joint's own frame
        local[h].r = qmul(local[h].r, qaxis(axis, (deg[k - 1] * Math.PI) / 180));
      }
    }
  }
  return local;
}

// World matrices of a skeleton posed by its locals, parents first.
export function restWorld(sk, local = sk.local) {
  const w = [];
  local.forEach((l, h) => {
    const m = trs(l.t, l.r);
    w[h] = sk.parent[h] < 0 ? m : mul(w[sk.parent[h]], m);
  });
  return w;
}

// Step 4's check: the largest distance (m) between a vertex as stored and the
// same vertex skinned at rest through the rebound skeleton (rest from the new
// locals, the new inverse bind matrices, tips folded by `remap`), and the
// largest angle (degrees) between a joint's bind rotation, read back from the
// new inverse bind matrix, and the house's. `before` is that angle in the file
// as it came, joint by joint, worst first.
export function rebindError(prims, rb, house) {
  const w = restWorld(rb);
  const skin = w.map((m, h) => mul(m, rb.ibm[h]));
  const o = [0, 0, 0];
  let move = 0;
  for (const pr of prims)
    for (let i = 0; i < pr.count; i++) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 4; k++) {
        const wt = pr.weights[i * 4 + k];
        if (!wt) continue;
        xform(skin[rb.remap[pr.joints[i * 4 + k]]], pr.pos[i * 3], pr.pos[i * 3 + 1], pr.pos[i * 3 + 2], o, 0);
        x += wt * o[0], y += wt * o[1], z += wt * o[2];
      }
      move = Math.max(move, Math.hypot(x - pr.pos[i * 3], y - pr.pos[i * 3 + 1], z - pr.pos[i * 3 + 2]));
    }
  let turn = 0;
  rb.ibm.forEach((m, h) => (turn = Math.max(turn, qangle(rotOf(invert(m)), house.bindWorld[h].r))));
  const before = house.names
    .map((n, h) => [n, qangle(rotOf(rb.source.find((j) => j.name === n).bind), house.bindWorld[h].r)])
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { move, turn, before };
}
