// Rigged figures (docs/notes/characters.md): the `figures` setting, and a
// player's figure drawn rigged (below). Page code only, not part of the host
// copy (it sorts after 06).

// What the setting is when nothing is chosen: rigged figures for a dev build
// (the dev menu is there, `DEV` is set), block figures for everyone else.
function figsDefault(dev) {
  return dev ? "rigged" : "blocks";
}
// Whether figures are drawn rigged. The one place core reads `DEV` for this.
function figsOn() {
  return (OPT.figs || figsDefault(DEV)) === "rigged";
}
// An address holding figs=rigged or figs=blocks chooses the setting and saves
// it. Any other value, or none, leaves it as it is.
function figsFromUrl(search) {
  let v = null;
  try {
    v = new URLSearchParams(search || "").get("figs");
  } catch (e) {
    /* an address that will not parse chooses nothing */
  }
  if (v === "rigged" || v === "blocks") {
    OPT.figs = v;
    saveOpt();
  }
}

// ---------- a rigged figure ----------
// A player's figure drawn as a rigged body (docs/notes/characters.md, "A rigged
// figure"). The block figure stays: posePlayer poses it every frame, its pose
// drives the rig through rigFallback, and it is what is drawn whenever the rig
// cannot be. Gear is code-built and hangs on sockets.

// How far the fallback bends an elbow and a knee, which the block figure lacks
// (radians, guesses): the forearm forward, the calf back.
const RIG_BEND = { elbow: 0.25, knee: 0.15 };

// The fallback's seven pairs, parents first: the block node, the joint it
// drives, and the block node above it whose turn it inherits (-1: none; the
// block root is not part of the pose, its matrix places the whole rig).
const RIG_DRIVE = [
  ["hips", "pelvis", -1],
  ["chest", "spine_02", 0],
  ["headN", "Head", 1],
  ["armR", "upperarm_r", 1],
  ["armL", "upperarm_l", 1],
  ["legR", "thigh_r", 0],
  ["legL", "thigh_l", 0],
];

// By class id, a list of looks (only look 0 exists in this project). A look
// names its body, its level of detail, the clip sets it needs, a scale on the
// block root and its sockets. A socket is a joint and an origin (`at`, in the
// joint's own axes, else the joint itself); its axes are the figure's own
// while the body stands in `stand`, so gear built with makePlayerFig's numbers
// hangs as it did on the block node of the same name. gear() builds what hangs
// on them, by socket name, and the cape's pivot as `cape`.
const RIG_LOOKS = {
  tanker: [
    {
      body: "tanker",
      lod: "main",
      clips: ["core", "tankerclips"],
      sc: 1,
      sockets: {
        // the middle of the fist: 0.09 m out along the hand's +Y, 0.03 m to
        // the palm side (the palm is on the hand's -X on the right, +X on the
        // left; measured on the Tanker's fist in stand)
        handR: { joint: "hand_r", at: [-0.03, 0.09, 0] },
        handL: { joint: "hand_l", at: [0.03, 0.09, 0] },
        armL: { joint: "lowerarm_l" },
        armR: { joint: "lowerarm_r" },
        headN: { joint: "Head" },
        // spine_02, the joint the block chest drives, so the cape follows the
        // chest's lean and twist (spine_01 is below it and does not)
        chest: { joint: "spine_02" },
      },
      gear() {
        const steel = hexc(0x8d97a8),
          gold = hexc(0xd9c27a);
        // the mace in the right fist, as makePlayerFig hangs it from handR
        const handR = new Nd();
        handR.add(part("box", hexc(0x3a3d45), 0.06, 0.06, 0.7, 0, -0.03, 0.3));
        handR.add(part("box", hexc(0xb9c0cc), 0.24, 0.24, 0.24, 0, -0.03, 0.72)).em = [0.12, 0.1, 0.04];
        // the shield on the outside of the left forearm, its middle halfway
        // down it (the block's sat 0.42 m below the shoulder, the same height)
        const armL = new Nd();
        armL.add(part("box", steel, 0.1, 0.98, 0.8, 0.12, -0.12, 0.1));
        armL.add(part("box", gold, 0.05, 0.3, 0.26, 0.17, -0.12, 0.1));
        // the box helm over the hood (its box, measured in stand, from the
        // Head joint), with its visor slit at the eyes and its crest
        const headN = new Nd(),
          helm = headN.add(new Nd());
        helm.p = [0, 0.116, -0.026];
        helm.add(part("box", steel, 0.3, 0.33, 0.36));
        helm.add(part("box", hexc(0x1a1d22), 0.26, 0.05, 0.04, 0, -0.015, 0.18));
        helm.add(part("box", gold, 0.06, 0.16, 0.38, 0, 0.2, 0));
        // the cape from the top of the back, turned as the block's is
        const chest = new Nd(),
          cape = chest.add(new Nd());
        cape.p = [0, 0.31, -0.225];
        cape.add(part("box", hexc(0x2f3a4d), 0.5, 0.45, 0.04, 0, -0.225, 0));
        return { handR, armL, headN, chest, cape };
      },
    },
  ],
};

// A figure's rig, made the first time it is drawn rigged: its own arrays and
// gear. The body, its meshes and textures and the clips belong to ASSETS.
function rigMake(f, look) {
  const body = ASSETS.body(look.body),
    stand = ASSETS.clips("core").stand,
    nJ = body.nJ,
    nH = (stand.rot.length / (stand.frames * 4)) | 0,
    q = () => [0, 0, 0, 1];
  const rig = {
    look,
    body,
    meshes: body.lods[look.lod],
    rot: new Float32Array(nH * 4), // the pose, on the house joints
    hip: [0, 0, 0],
    world: new Float32Array(nJ * 16),
    skin: new Float32Array(nJ * 16),
    gear: look.gear(),
    sock: [],
    rootM: new Float32Array(16),
    scM: new Float32Array(16),
    // per body joint: its stand local (with the fallback's bend), its turn in
    // the figure in stand and as posed, and which pair drives it (-1: none)
    base: [],
    S: [],
    F: [],
    drv: new Int8Array(nJ).fill(-1),
    // the block nodes' turns in the figure, one per pair
    bq: RIG_DRIVE.map(q),
    order: new Int16Array(nJ),
    standHip: [0, 0, 0],
    em: [],
  };
  rig.scM[0] = rig.scM[5] = rig.scM[10] = look.sc;
  rig.scM[15] = 1;
  clipSample(stand, 0, false, rig.rot, rig.standHip);
  // parents first
  const seen = new Uint8Array(nJ);
  let k = 0;
  const visit = (j) => {
    if (seen[j]) return;
    if (body.parent[j] >= 0) visit(body.parent[j]);
    seen[j] = 1;
    rig.order[k++] = j;
  };
  for (let j = 0; j < nJ; j++) visit(j);
  const inv = q(),
    bend = q();
  for (let i = 0; i < nJ; i++) {
    const j = rig.order[i],
      p = body.parent[j],
      o = body.map[j] * 4,
      L = [rig.rot[o], rig.rot[o + 1], rig.rot[o + 2], rig.rot[o + 3]];
    rig.S[j] = p >= 0 ? Quat.mul(q(), rig.S[p], L) : L.slice();
    rig.F[j] = q();
    // a bend turns the limb about the figure's X as it stands: inv(S) Rx S
    const name = body.joints[j],
      a = /^lowerarm_/.test(name) ? -RIG_BEND.elbow : /^calf_/.test(name) ? RIG_BEND.knee : 0;
    if (a) {
      Quat.fromEuler(bend, a, 0, 0);
      Quat.mul(bend, Quat.inv(inv, rig.S[j]), Quat.mul(bend, bend, rig.S[j]));
      Quat.mul(L, L, bend);
    }
    rig.base[j] = L;
  }
  RIG_DRIVE.forEach((d, i) => {
    const j = body.joints.indexOf(d[1]);
    if (j >= 0) rig.drv[j] = i;
  });
  // the sockets: each its joint's world times the origin, then the joint's
  // turn in stand undone, so its axes are the figure's in stand
  const m = new Float32Array(16);
  for (const name in look.sockets) {
    const s = look.sockets[name],
      j = body.joints.indexOf(s.joint);
    if (j < 0 || !f[name]) continue;
    const off = new Float32Array(16);
    Quat.toMat(off, [0, 0, 0, 1], s.at);
    M4.mul(off, off, Quat.toMat(m, Quat.inv(q(), rig.S[j])));
    rig.sock.push({ name, j, off, wj: rig.world.subarray(j * 16, j * 16 + 16), node: f[name], gear: rig.gear[name] || null });
  }
  // the gear's parts, which flash with the block torso's emissive
  const walk = (n) => {
    if (n.prim) rig.em.push(n, n.em.slice());
    n.ch.forEach(walk);
  };
  for (const s of rig.sock) if (s.gear) walk(s.gear);
  return rig;
}

// rot and hip from the block figure's pose. A driven joint's turn in the
// figure is its block node's (the block's local turns from the hips down)
// times its own in stand; every other joint keeps its stand local, the elbows
// and knees bent by RIG_BEND. The pelvis moves as the block hips do, scaled
// from the block's leg to the body's hip height.
const rigFallback = (() => {
  const _i = [0, 0, 0, 1],
    _d = [0, 0, 0];
  return function (f, rig) {
    const b = rig.body,
      bq = rig.bq;
    for (let d = 0; d < RIG_DRIVE.length; d++) {
      const r = f[RIG_DRIVE[d][0]].r,
        up = RIG_DRIVE[d][2];
      Quat.fromEuler(bq[d], r[0], r[1], r[2]);
      if (up >= 0) Quat.mul(bq[d], bq[up], bq[d]);
    }
    for (let i = 0; i < b.nJ; i++) {
      const j = rig.order[i],
        p = b.parent[j],
        d = rig.drv[j],
        F = rig.F[j],
        o = b.map[j] * 4,
        rot = rig.rot;
      let L;
      if (d >= 0) {
        Quat.mul(F, bq[d], rig.S[j]);
        L = p >= 0 ? Quat.mul(_i, Quat.inv(_i, rig.F[p]), F) : F;
      } else {
        L = rig.base[j];
        if (p >= 0) Quat.mul(F, rig.F[p], L);
        else for (let c = 0; c < 4; c++) F[c] = L[c];
      }
      rot[o] = L[0];
      rot[o + 1] = L[1];
      rot[o + 2] = L[2];
      rot[o + 3] = L[3];
    }
    // the hips' travel in the figure, into the frame of the pelvis's parent
    const k = b.hip / f.o.leg,
      hp = f.hips.p,
      h = rig.hip;
    _d[0] = hp[0] * k;
    _d[1] = (hp[1] - f.o.leg) * k;
    _d[2] = hp[2] * k;
    const pj = b.hipJ >= 0 ? b.parent[b.hipJ] : -1;
    if (pj >= 0) {
      // v' = v + w t + q x t, t = 2 q x v, with q the inverse of the parent's turn
      const Fp = rig.F[pj],
        x = -Fp[0],
        y = -Fp[1],
        z = -Fp[2],
        w = Fp[3],
        tx = 2 * (y * _d[2] - z * _d[1]),
        ty = 2 * (z * _d[0] - x * _d[2]),
        tz = 2 * (x * _d[1] - y * _d[0]);
      h[0] = _d[0] + w * tx + (y * tz - z * ty);
      h[1] = _d[1] + w * ty + (z * tx - x * tz);
      h[2] = _d[2] + w * tz + (x * ty - y * tx);
    } else {
      h[0] = _d[0];
      h[1] = _d[1];
      h[2] = _d[2];
    }
    h[0] += rig.standHip[0];
    h[1] += rig.standHip[1];
    h[2] += rig.standHip[2];
    return rig;
  };
})();

// The rig's pose for this frame. In this task every state is the fallback;
// the next one puts states on clips.
function rigPose(f, ent, rig) {
  return rigFallback(f, rig);
}

// The one call that draws (draw true) or only places (draw false) a player's
// or a mate's figure, after posePlayer. It does what R.drawNode(f.root, rim)
// or R.placeNode(f.root) did, and returns false, with rigged figures off, no
// look for the class, its files not ready or the figure hidden. Else the
// rig's root is the block root's matrix scaled by the look's sc, each socket's
// world matrix is written into the block node of its name (so R.nodePos and
// f.tips follow the body), and, drawing, the body is queued with the block
// torso's emissive and the gear drawn on the sockets. If the queue is full the
// block figure is drawn (false).
function rigDraw(f, ent, rim, draw) {
  const looks = figsOn() && f.root.vis ? RIG_LOOKS[ent.clsId] : null,
    look = looks ? looks[0] : null;
  let ok = !!look && ASSETS.want("body", look.body) === "ready";
  if (look) for (let i = 0; i < look.clips.length; i++) if (ASSETS.want("clips", look.clips[i]) !== "ready") ok = false;
  if (!ok) {
    if (draw) R.drawNode(f.root, rim);
    else R.placeNode(f.root);
    return false;
  }
  const rig = f.rig && f.rig.look === look ? f.rig : (f.rig = rigMake(f, look));
  R.placeNode(f.root);
  M4.mul(rig.rootM, f.root.m, rig.scM);
  rigPose(f, ent, rig);
  poseMats(rig.body, rig.rot, rig.hip, rig.rootM, rig.world, rig.skin);
  const sk = rig.sock;
  for (let i = 0; i < sk.length; i++) M4.mul(sk[i].node.m, sk[i].wj, sk[i].off);
  if (!draw) return true;
  const em = f.torso.em;
  if (!SKIN.queue(rig.meshes, rig.skin, rig.body.nJ, rim, em)) {
    R.drawNode(f.root, rim);
    return false;
  }
  const cape = rig.gear.cape;
  if (cape && f.cape) {
    cape.r[0] = f.cape.r[0];
    cape.r[1] = f.cape.r[1];
    cape.r[2] = f.cape.r[2];
  }
  // the hit flash and a buff's glow, as setEm put them on the block figure
  const e0 = f.torso.em0 || [0, 0, 0];
  for (let i = 0; i < rig.em.length; i += 2)
    for (let c = 0; c < 3; c++) rig.em[i].em[c] = rig.em[i + 1][c] + em[c] - e0[c];
  for (let i = 0; i < sk.length; i++) if (sk[i].gear) R.drawNode(sk[i].gear, rim, sk[i].node.m);
  return true;
}
