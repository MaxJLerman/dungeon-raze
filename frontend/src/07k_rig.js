// Rigged figures (docs/notes/characters.md). In order: the `figures` setting
// (figsOn); a player's or a mate's figure drawn as a rigged body (RIG_LOOKS,
// the check of a look against its files, rigMake, rigFallback); what it plays
// (RIG_CLIPS, RIG_FALLBACK, rigPose); rigDraw, the one call render makes for
// it; and the dev menu's stand-in crowd of rigged enemies (rigStandIn,
// rigCrowdPick, rigCrowd). Page code only, not part of the host copy (it
// sorts after 06).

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
// figure" and "Clips and moves"). The rig plays the class's clips (RIG_CLIPS);
// the block figure stays: posePlayer poses it every frame, its pose drives the
// rig through rigFallback for whatever has no clip, and it is what is drawn
// whenever the rig cannot be. Gear is code-built and hangs on sockets.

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

// A clip by name from the first of the look's sets that holds it (its own
// key: a set is a plain object), or null.
function rigClipOf(look, name) {
  for (let i = 0; i < look.clips.length; i++) {
    const cs = ASSETS.clips(look.clips[i]);
    if (cs && Object.prototype.hasOwnProperty.call(cs, name)) return cs[name];
  }
  return null;
}
// How far a set's pelvis travel is scaled for a body: body hip over the hip
// the set's clips were made at.
function rigHipK(body, cs) {
  const sh = cs[ASSETS.HIP];
  return sh > 0 ? body.hip / sh : 1;
}
// Each look checked against its files once they are ready: "" when it can be
// drawn, else why not. A look that fails is drawn as blocks for the page's
// life, with one warning.
const RIG_CHECKED = new Map();
// Why the look cannot be drawn with the files it has, or "": its level of
// detail missing or empty, no `stand` in its sets, or a clip the class's
// table (RIG_CLIPS) names in none of them. Run once a look, by rigDraw, when
// the look's body and sets are "ready", so rigMake can trust them.
function rigCheck(look, clsId) {
  if (RIG_CHECKED.has(look)) return RIG_CHECKED.get(look);
  const body = ASSETS.body(look.body),
    lod = body && body.lods[look.lod],
    tab = RIG_CLIPS[clsId] || null;
  let why = "";
  if (!Array.isArray(lod) || !lod.length) why = "its body " + look.body + " has no level " + look.lod;
  else if (!rigClipOf(look, "stand")) why = "no set of " + look.clips.join(", ") + " holds stand";
  else if (tab) {
    const names = [
      ...Object.values(tab.loco || {}),
      ...Object.values(tab.states || {}).flatMap((e) => (e.start ? [e.clip, e.start] : [e.clip])),
      ...Object.values(tab.moves || {}).map((e) => e.clip),
      ...(tab.land ? [tab.land.clip] : []),
    ];
    const miss = names.filter((n) => !rigClipOf(look, n));
    if (miss.length) why = "no set of " + look.clips.join(", ") + " holds " + miss.join(", ");
  }
  RIG_CHECKED.set(look, why);
  if (why) console.warn("rig: the " + clsId + " look cannot be drawn (" + why + "), so it is drawn as blocks");
  return why;
}

// A figure's rig, made the first time it is drawn rigged: its own arrays and
// gear. The body, its meshes and textures and the clips belong to ASSETS.
// rigDraw calls it only for a look rigCheck passed.
function rigMake(f, look) {
  const body = ASSETS.body(look.body),
    stand = rigClipOf(look, "stand"),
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
    // the clips (rigPose): by name across the look's sets, each with its
    // set's pelvis-travel scale (body hip / set hip); the upper joints'
    // mask on the house joints; scratch poses; the pose blended from at a
    // change and the change's key
    cl: {},
    upper: new Uint8Array(nH),
    pA: new Float32Array(nH * 4),
    hA: [0, 0, 0],
    pB: new Float32Array(nH * 4),
    hB: [0, 0, 0],
    from: new Float32Array(nH * 4),
    fromHip: [0, 0, 0],
    kState: null,
    kMove: null,
    kPar: false,
    kLand: false,
    kT: 0,
    drawnT: -Infinity,
    fadeT: -Infinity,
    // whether the last pose was a clip's (false: rigFallback's); the landing:
    // landT as last drawn, when the last one began (G.t) and the seconds into
    // its clip this frame (-1: none)
    onClip: false,
    landT: 0,
    landAt: -Infinity,
    landS: -1,
  };
  rig.scM[0] = rig.scM[5] = rig.scM[10] = look.sc;
  rig.scM[15] = 1;
  clipSample(stand, 0, false, rig.rot, rig.standHip);
  for (const set of look.clips) {
    const cs = ASSETS.clips(set);
    for (const name in cs) if (!rig.cl[name]) rig.cl[name] = { c: cs[name], k: rigHipK(body, cs) };
  }
  // spine_01 and every joint below it, found by name and parents
  const s1 = body.joints.indexOf("spine_01");
  for (let j = 0; j < nJ; j++)
    for (let v = j; v >= 0; v = body.parent[v])
      if (v === s1) {
        rig.upper[body.map[j]] = 1;
        break;
      }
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

// ---------- clips ----------
// What a class's figure plays (docs/notes/characters.md, "Clips and moves"),
// by class id. `loco`: the clips locomotion blends. `states`: a state's clip,
// `upper` to put it on the joints from spine_01 up and leave the legs and the
// pelvis to locomotion, and `len`, the state's own length in the simulation
// (a number, or a function of the class), onto which the clip is stretched;
// a state with no `len` plays its clip at the clip's speed and holds its last
// frame, or loops. A state with a `start` plays that clip first, then its own
// (`air`: the take-off, then the flight's loop). `parry` is the guard inside its
// parry window. `land`: the clip a landing plays over locomotion (the whole
// body in free, the legs under the guard's arms) for `len` seconds of G.t, its
// first `to` seconds stretched onto them. `moves`: a
// move's clip and its marks, [start, hit, end] in the clip's seconds, `hit`
// the frame the hand that hits is fastest (node frontend/tools/assets/marks.mjs), so
// clipTime puts the hit on screen as the active window opens.
const RIG_CLIPS = {
  tanker: {
    loco: { idle: "idle", walk: "walk", jog: "jog", sprint: "sprint", strafeL: "strafe_l", strafeR: "strafe_r", back: "back" },
    states: {
      // the dodge's own length, as the simulation and posePlayer read it,
      // else the class's
      dodge: { clip: "roll", len: (c, ent) => (ent && typeof ent.ddur === "number" && ent.ddur > 0 ? ent.ddur : c.dodge.dur) },
      // a dodge's recovery stands still for a moment
      dtail: { clip: "idle" },
      guard: { clip: "shield_idle", upper: true },
      parry: { clip: "shield_idle", upper: true },
      // the lengths playerUpdate gives hit, gbreak and heal (literals there)
      hit: { clip: "hit", upper: true, len: 0.34 },
      gbreak: { clip: "shield_break", len: 1.0 },
      heal: { clip: "consume", upper: true, len: 0.9 },
      dead: { clip: "death" },
      // a jump's take-off (timed by the speed left, as airPose tells it), then
      // the loop; a walk off an edge has the loop alone
      air: { clip: "jump_loop", start: "jump_start" },
    },
    // the crouch and the rise back up (to frame 24 of 38, the pelvis back at
    // its height), 4 times its speed so that the landing ends standing rather
    // than at the bottom of the crouch
    land: { clip: "jump_land", len: 0.2, to: 24 / 30 },
    moves: {
      t1: { clip: "sword_a", marks: [0, 7 / 30, 42 / 30] },
      t2: { clip: "sword_b", marks: [0, 7 / 30, 16 / 30] },
      t3: { clip: "sword_c", marks: [0, 19 / 30, 60 / 30] },
      tbash: { clip: "shield_bash", marks: [0, 2 / 30, 25 / 30] },
      trush: { clip: "shield_dash", marks: [0, 1 / 30, 33 / 30] },
    },
  },
};
// What stays on the fallback pose (rigFallback), each with its reason. A
// state or move of a class in neither table is on the fallback too.
const RIG_FALLBACK = {
  tanker: {
    held: "no free clip: being seized, the arms thrown up against the grip (the Warden's seize also lifts the block root to its chest)",
    execute: "no free clip: the finishing blow's lunge and strike",
    // a ruling (2026-12-11): UAL2's ClimbUp_1m, which the design named, is a
    // running hop up a 1 m step that repeats, its hands at 1.1 m on frame 0,
    // and no pack has a hang or a mantle; a clip for them waits for Stage 2
    hang: "no hang clip in the packs (UAL2's ClimbUp_1m is a running hop up a 1 m step that repeats, its hands at 1.1 m on frame 0): the block's ledge pose, the hands at the edge and the body let down to them",
    climb: "no mantle clip in the packs (UAL2's ClimbUp_1m is a running hop up a 1 m step that repeats): the block's climb, the hands pressing on the edge as the body rises past",
    // a ruling (2026-12-14), as the ledge's: no pack has a wall run or a rope swing
    wall: "no wall-run clip in the packs: the block's wallPose (07m_moves.js), rolled out from the wall with the near hand on it and the legs running",
    rope: "no rope clip in the packs: the block's ropePose (07m_moves.js), both hands on the rope and the body hanging from them along the swing",
  },
};
// How long a change of state or move blends from the pose drawn before it,
// in seconds of G.t (a guess). A change blends only from a pose drawn on an
// earlier clock and no more than RIG_STALE before: a figure that was hidden,
// off screen or just made, or a clock that stood still, takes its new pose
// at once. RIG_STALE is 0.25 s, not 0.05: frame() caps a frame at 0.05 s of
// clock, run as two steps, so below about 20 fps the pose drawn a frame
// before was 0.05 s old, and the two steps' sum rounded past it on about two
// frames in five, so many blends went off on a slow phone. A quarter of a second
// is still far shorter than a figure spends hidden or off screen.
const RIG_FADE = 0.08;
const RIG_STALE = 0.25;

// The rig's pose for this frame: the move's clip, the state's clip (over
// locomotion's legs if `upper`), locomotion, or the fallback; blended from the
// pose held at a change. On a clip the rig's root is the block root's place,
// yaw, scale and water sink, without the tilt and lift posePlayer gives it.
// Allocates nothing: the scratch is the rig's.
const rigPose = (() => {
  const sinkNd = { root: { p: [0, 0, 0] } };
  const rigNum = (v) => (typeof v === "number" && v === v ? v : 0);
  // clip `r` (an entry of rig.cl) at time `ct` into o and oh, the pelvis's
  // travel scaled to the body
  function rigSample(r, ct, o, oh) {
    clipSample(r.c, ct, r.c.loop, o, oh);
    oh[0] *= r.k;
    oh[1] *= r.k;
    oh[2] *= r.k;
  }
  // the time in a moving clip at walk phase ph (cycles)
  function rigPh(rig, name, ph) {
    const r = rig.cl[name];
    return r ? ph * r.c.dur : 0;
  }
  // Seconds since a jump's take-off, told by the speed left as airPose tells it
  // (a hit in mid-jump begins "air" again, so its time cannot be used), or -1
  // for a flight no jump began (a walk off an edge, a ledge let go of)
  function rigFlight(ent) {
    return ent.leapt ? Math.max(0, (leapV() - rigNum(ent.vy)) / gravity()) : -1;
  }
  // o and oh blended toward the named clip at time ct by k
  function rigMix(rig, name, ct, k, o, oh) {
    const r = rig.cl[name];
    if (!r || !(k > 0)) return;
    if (k >= 1) return rigSample(r, ct, o, oh);
    rigSample(r, ct, rig.pB, rig.hB);
    poseBlend(o, o, rig.pB, k);
    for (let c = 0; c < 3; c++) oh[c] += (rig.hB[c] - oh[c]) * k;
  }
  // Locomotion into o and oh. Walk, jog and sprint share one phase, ent.walk
  // over 2 pi, and blend on speed against the class's walk and run; idle runs
  // on G.t below half the walk. Facing one way and moving another (a lock,
  // or the guard, which faces the lock or the camera) the legs take strafe_l,
  // strafe_r or back by the travel against the facing, a diagonal blending
  // the two neighbours. With no velocity to read (a mate) it is forward.
  function rigLoco(rig, lo, ent, cls, side, o, oh) {
    const s = Math.max(0, rigNum(ent.speed)),
      wk = cls && cls.walk > 0 ? cls.walk : 1,
      rn = cls && cls.run > wk ? cls.run : wk * 1.5,
      half = wk / 2,
      ph = rigNum(ent.walk) / TAU;
    if (s < wk) {
      rigMix(rig, lo.walk, rigPh(rig, lo.walk, ph), 1, o, oh);
      rigMix(rig, lo.jog, rigPh(rig, lo.jog, ph), (s - half) / (wk - half), o, oh);
    } else {
      rigMix(rig, lo.jog, rigPh(rig, lo.jog, ph), 1, o, oh);
      rigMix(rig, lo.sprint, rigPh(rig, lo.sprint, ph), (s - wk) / (rn - wk), o, oh);
    }
    const vx = rigNum(ent.vx),
      vz = rigNum(ent.vz),
      yaw = rigNum(ent.yaw);
    if (side && vx * vx + vz * vz > 1e-4) {
      const fw = vx * Math.sin(yaw) + vz * Math.cos(yaw),
        rt = -vx * Math.cos(yaw) + vz * Math.sin(yaw),
        th = Math.atan2(rt, fw),
        a = Math.abs(th) / (PI / 2),
        nb = th > 0 ? lo.strafeR : lo.strafeL;
      if (a <= 1) rigMix(rig, nb, rigPh(rig, nb, ph), a, o, oh);
      else {
        rigMix(rig, nb, rigPh(rig, nb, ph), 1, o, oh);
        rigMix(rig, lo.back, rigPh(rig, lo.back, ph), a - 1, o, oh);
      }
    }
    if (s < half) rigMix(rig, lo.idle, G.t, 1 - s / half, o, oh);
  }
  return function (f, ent, rig) {
    const tab = RIG_CLIPS[ent.clsId] || null,
      cls = ent.cls || CLASSES[ent.clsId] || null,
      st = ent.state || "free";
    let e = null,
      mv = null,
      par = false,
      t = rigNum(ent.t);
    if (tab && st === "attack") {
      mv = ent.move || null;
      e = mv && MOVES[mv] ? tab.moves[mv] || null : null;
    } else if (tab && st === "guard") {
      t = rigNum(ent.guardT);
      par = t <= rigNum(ent.parryWin);
      e = tab.states[par ? "parry" : "guard"] || null;
    } else if (tab && st !== "free") e = tab.states[st] || null;
    const onClip = !!tab && (st === "free" || !!e && !!rig.cl[e.clip]);
    // a landing: landT rose since the last draw (a new one sets it to LAND.t,
    // which lasts too short for the clip). It plays in free and guard, as the
    // block figure's crouch does, for the clip's len of G.t
    const now = G.t,
      lt = rigNum(ent.landT),
      ld = tab && tab.land && rig.cl[tab.land.clip] ? tab.land : null;
    if (lt > rig.landT + 1e-9) rig.landAt = now - Math.max(0, LAND.t - lt);
    rig.landT = lt;
    const ls = now - rig.landAt,
      land = !!ld && (st === "free" || st === "guard") && !ent.air && ls >= 0 && ls < ld.len;
    rig.landS = land ? ls : -1;
    rig.onClip = onClip;
    // a change of state or move, or the state begun again (its time went
    // back), blends from the pose last drawn if that was drawn just before
    const age = now - rig.drawnT;
    if (st !== rig.kState || mv !== rig.kMove || par !== rig.kPar || land !== rig.kLand || (e && t < rig.kT)) {
      if (age > 0 && age <= RIG_STALE) {
        rig.from.set(rig.rot);
        for (let c = 0; c < 3; c++) rig.fromHip[c] = rig.hip[c];
        rig.fadeT = rig.drawnT;
      } else rig.fadeT = -Infinity;
      rig.kState = st;
      rig.kMove = mv;
      rig.kPar = par;
      rig.kLand = land;
    }
    rig.kT = t;
    rig.drawnT = now;
    if (!onClip) rigFallback(f, rig);
    else {
      const o = rig.rot,
        oh = rig.hip;
      if (land) rigSample(rig.cl[ld.clip], (ls / ld.len) * ld.to, o, oh);
      else if (!e || e.upper) rigLoco(rig, tab.loco, ent, cls, !!ent.lock || st === "guard", o, oh);
      if (e) {
        let r = rig.cl[e.clip],
          ct;
        const m = mv ? MOVES[mv] : null,
          ln = typeof e.len === "function" ? (cls ? e.len(cls, ent) : 0) : rigNum(e.len);
        if (e.start) {
          // the start clip from the take-off, then this one from the start's end
          const r0 = rig.cl[e.start],
            fl = rigFlight(ent);
          if (r0 && fl >= 0 && fl < r0.c.dur) {
            r = r0;
            ct = fl;
          } else ct = fl >= 0 ? fl - (r0 ? r0.c.dur : 0) : t;
        } else ct = m ? clipTime(e.marks, m.wind, m.act, m.rec, t) : ln > 0 ? (t / ln) * r.c.dur : t;
        if (e.upper) {
          rigSample(r, ct, rig.pA, rig.hA);
          poseMask(o, o, rig.pA, rig.upper);
        } else rigSample(r, ct, o, oh);
      }
      // the root: the block root's place, yaw and scale, at the height of the
      // body (let down as the block figure is while it eases off a ledge) and
      // sunk as it is in water, never tilted or lifted (the clip lies the body
      // down itself)
      const rp = f.root,
        sc = rig.look.sc;
      sinkNd.root.p[1] = bodyY(ent) + (f.ledge ? f.ledge.dy : 0);
      sinkInWater(sinkNd, rp.p[0], rp.p[2], feetY(ent));
      M4.trs(rig.rootM, rp.p[0], sinkNd.root.p[1], rp.p[2], 0, rp.r[1], 0, rp.s[0] * sc, rp.s[1] * sc, rp.s[2] * sc);
    }
    // held in [0, 1]: a clock that went back never blends past the old pose,
    // and one that went back before the fade began ends the fade (else the
    // old pose would be held until the clock caught up)
    if (now < rig.fadeT) rig.fadeT = -Infinity;
    const k = clamp((now - rig.fadeT) / RIG_FADE, 0, 1);
    if (k < 1) {
      poseBlend(rig.rot, rig.from, rig.rot, k);
      for (let c = 0; c < 3; c++) rig.hip[c] = rig.fromHip[c] + (rig.hip[c] - rig.fromHip[c]) * k;
    }
    return rig;
  };
})();

// The one call that draws (draw true) or only places (draw false) a player's
// or a mate's figure, after posePlayer. It does what R.drawNode(f.root, rim)
// or R.placeNode(f.root) did, and returns false, with rigged figures off, no
// look for the class, its files not ready, a look that fails rigCheck, or the
// figure hidden. Else the
// rig's root is the block root's matrix scaled by the look's sc (rigPose
// leaves out its tilt and lift on a clip), the pose is rigPose's, each socket's
// world matrix is written into the block node of its name (so R.nodePos and
// f.tips follow the body), and, drawing, the body is queued with the block
// torso's emissive and the gear drawn on the sockets. If the queue is full the
// block figure is drawn (false).
function rigDraw(f, ent, rim, draw) {
  const looks = figsOn() && f.root.vis ? RIG_LOOKS[ent.clsId] : null,
    look = looks ? looks[0] : null;
  let ok = !!look && ASSETS.want("body", look.body) === "ready";
  if (look) for (let i = 0; i < look.clips.length; i++) if (ASSETS.want("clips", look.clips[i]) !== "ready") ok = false;
  if (ok && rigCheck(look, ent.clsId)) ok = false;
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

// ---------- the stand-in crowd ----------
// A measuring instrument for Stage 1 (docs/notes/characters.md, "The stand-in
// crowd"): behind the dev menu's switch (render reads DEV.crowd), every upright
// enemy is drawn as the stand-in body walking z_walk, at its own place and
// scale. Only the draw changes: poseEnemy still poses the block figure, whose
// placed nodes the eyes, tags and effects read back.

// The enemy types drawn as the stand-in: the ones that stand on two legs.
const RIG_UPRIGHT = new Set(["husk", "brute", "spit", "drowned", "ohusk", "obrute", "ospit", "warden"]);
// How many of them, nearest the camera, take the near level (a budget guess,
// design section 9); the rest take the far one.
const RIG_NEAR = 12;
// Whether enemy e is one the crowd draws as a stand-in: drawn this frame
// (e.vis), not hidden, not the training dummy, upright, with a figure. The one
// test for it: render's loop, rigCrowdPick, the frame test and t52 all ask it.
function rigStandIn(e) {
  return !!e.vis && !e.hidden && !e.def.dummy && RIG_UPRIGHT.has(e.type) && !!e.fig;
}
// This frame's counts, for tests and the frame test: figures queued at each
// level, and those whose joints were worked out this frame. rigCrowdPick
// sets them to 0, once a frame.
const RIG_STAT = { near: 0, far: 0, posed: 0 };

// Once a frame, before the enemies are drawn: the counts to 0, the frame
// counted, and (list given) the RIG_NEAR drawn upright enemies nearest the
// camera marked near (f.crowdN is this frame's number). A null list, the
// crowd off, only resets. Returns the frame's number. Allocates nothing.
const rigCrowdPick = (() => {
  const nd = new Float64Array(RIG_NEAR),
    ne = new Array(RIG_NEAR).fill(null);
  let fno = 0;
  return function (list, cam) {
    RIG_STAT.near = RIG_STAT.far = RIG_STAT.posed = 0;
    fno++;
    if (!list) return fno;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!rigStandIn(e)) continue;
      const d = (e.x - cam.x) * (e.x - cam.x) + (e.z - cam.z) * (e.z - cam.z);
      if (n === RIG_NEAR && d >= nd[n - 1]) continue;
      // insert, nearest first, dropping the furthest when full
      let k = n < RIG_NEAR ? n++ : n - 1;
      while (k > 0 && nd[k - 1] > d) {
        nd[k] = nd[k - 1];
        ne[k] = ne[k - 1];
        k--;
      }
      nd[k] = d;
      ne[k] = e;
    }
    for (let k = 0; k < n; k++) {
      ne[k].fig.crowdN = fno;
      ne[k] = null;
    }
    return fno;
  };
})();

// Draws enemy e as the stand-in: body standin at level near or far, clip
// z_walk of set zombie at G.t plus a phase fixed by i, on the root e.fig.root.m
// (placed by the caller, so the enemy's own scale, place and water sink
// apply), rim e.fig.rim and the torso's emissive (the hit flash). A near
// figure is posed every frame; a far one when (frameNo + i) % 2 === 0, or
// when its joints are older than the last frame, and otherwise queues the
// joints it has on the root as it is now. False, with nothing drawn or
// counted, until the files are "ready", for a hidden root, or when SKIN.queue
// is full: the caller then draws the block figure.
//
// What a figure owns, made the first time it is drawn as the stand-in and
// kept on the block figure (f.crowd), so it goes with the enemy and nothing
// clears it: its joints' skin matrices with the root left out (loc: root x
// loc is what is queued, so moving the root moves a far figure whose joints
// are a frame old), the phase and parity (i as it was then, so an enemy
// keeps both when the list shifts), and the frame it was last posed. The
// pose, the chain and the queued matrices are scratch shared by every figure.
const rigCrowd = (() => {
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    hip = [0, 0, 0];
  let rot = null,
    world = null,
    out = null;
  return function (e, near, frameNo, i) {
    const f = e.fig;
    if (!f || !f.root.vis) return false;
    if (ASSETS.want("body", "standin") !== "ready" || ASSETS.want("clips", "zombie") !== "ready") return false;
    const body = ASSETS.body("standin"),
      cs = ASSETS.clips("zombie"),
      clip = cs.z_walk,
      meshes = body.lods[near ? "near" : "far"],
      nJ = body.nJ;
    if (!clip || !Array.isArray(meshes) || !meshes.length) return false;
    if (!rot || rot.length < clip.rot.length / clip.frames) rot = new Float32Array(clip.rot.length / clip.frames);
    if (!world || world.length < nJ * 16) {
      world = new Float32Array(nJ * 16);
      out = new Float32Array(nJ * 16);
    }
    let st = f.crowd;
    if (!st || st.body !== body)
      st = f.crowd = { body, loc: new Float32Array(nJ * 16), i, ph: ((i * 0.618034) % 1) * clip.dur, poseF: -Infinity };
    const pose = near || (frameNo + st.i) % 2 === 0 || st.poseF < frameNo - 1;
    if (pose) {
      clipSample(clip, G.t + st.ph, true, rot, hip);
      const k = rigHipK(body, cs);
      hip[0] *= k;
      hip[1] *= k;
      hip[2] *= k;
      poseMats(body, rot, hip, ID, world, st.loc);
      st.poseF = frameNo;
    }
    // root x loc, joint by joint
    const m = f.root.m,
      L = st.loc;
    for (let j = 0; j < nJ; j++) {
      const o = j * 16;
      for (let c = 0; c < 4; c++) {
        const b0 = L[o + c * 4],
          b1 = L[o + c * 4 + 1],
          b2 = L[o + c * 4 + 2],
          b3 = L[o + c * 4 + 3];
        out[o + c * 4] = m[0] * b0 + m[4] * b1 + m[8] * b2 + m[12] * b3;
        out[o + c * 4 + 1] = m[1] * b0 + m[5] * b1 + m[9] * b2 + m[13] * b3;
        out[o + c * 4 + 2] = m[2] * b0 + m[6] * b1 + m[10] * b2 + m[14] * b3;
        out[o + c * 4 + 3] = m[3] * b0 + m[7] * b1 + m[11] * b2 + m[15] * b3;
      }
    }
    if (!SKIN.queue(meshes, out, nJ, f.rim, f.torso ? f.torso.em : null)) return false;
    if (near) RIG_STAT.near++;
    else RIG_STAT.far++;
    if (pose) RIG_STAT.posed++;
    return true;
  };
})();
