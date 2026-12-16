// ---------- posing + scene rendering ----------
function setEm(f, r, g, b) {
  for (const n of f.meshes) {
    n.em[0] = n.em0[0] + r;
    n.em[1] = n.em0[1] + g;
    n.em[2] = n.em0[2] + b;
  }
}
// Drawing only: a body in water stands WATER.sink lower, in step with how
// wet the spot under it is, and less so as its feet, y over the floor, leave it.
// Nothing else reads it.
function sinkInWater(f, x, z, y = 0) {
  f.root.p[1] -= WATER.sink * sat(G.world.waterAt(x, z)) * (1 - sat(y / (2 * WATER.sink)));
}
// The height the player's figure and all that is round their body are drawn at:
// their feet's, and what is left of a step they took at once (feetStep). A co-op
// partner has neither and stays at 0.
function bodyY(p) {
  return feetY(p) + (p.stepY || 0);
}
// Ripples round the feet of whatever walks in water: one ring a stride, from
// the foot that has just come down.
function drawWading(x, z, yaw, walk, speed, y) {
  if (speed < 0.8 || y > 0.3 || G.world.waterAt(x, z) < 0.5) return;
  const s = walk / PI,
    k = s - Math.floor(s),
    side = Math.floor(s) % 2 ? 1 : -1,
    r = 0.12 + 0.5 * k;
  R.ring(
    x - Math.cos(yaw) * side * 0.12,
    -WATER.sink + 0.03,
    z + Math.sin(yaw) * side * 0.12,
    r - 0.05,
    r,
    0.55,
    0.85,
    0.8,
    0.55 * (1 - k),
  );
}
function posePlayer(p) {
  const f = p.fig,
    o = f.o,
    mv = Math.min(1, p.speed / 8),
    id = p.clsId;
  poseBase(f, p.walk, 0.8 * mv, 0.06 + mv * 0.24);
  f.root.p[0] = p.x;
  f.root.p[1] = bodyY(p);
  f.root.p[2] = p.z;
  f.root.r[1] = p.yaw;
  // hidden while the camera is up close to a plaque
  f.root.vis =
    !(G.insp && G.insp.k > 0.4) &&
    !(p.state === "blink" && p.t < 0.12) &&
    !(p.state === "dodge" && p.cls.dodge.warp);
  f.cape.r[0] = 0.12 + mv * 0.95 + Math.sin(G.t * 7) * 0.06 * mv;
  const bz = p.buff === "berserk" ? 0.35 : 0,
    ft = p.buff === "fortress" ? 0.09 : 0;
  setEm(
    f,
    p.flash * 0.9 + bz + ft,
    p.flash * 0.15 + bz * 0.25 + ft * 0.8,
    p.flash * 0.1 + ft * 0.3,
  );
  const A = f.armR.r,
    B = f.armL.r,
    ch = f.chest.r;
  // the Healer's book: how far it is tipped up from lying flat (aimBook)
  let bookT = BOOK_T;
  if (id === "tanker") {
    B[0] = -0.95;
    B[2] = -0.2;
  } else if (id === "mage") A[0] = -0.75 - mv * 0.1;
  else if (id === "ranger") B[0] = -0.5;
  else if (id === "fighter") A[0] = -0.4;
  else if (id === "healer") {
    // the mace low in the right hand, the book held up open in the left,
    // drawn in to the middle of the chest, rising from the hand with its
    // pages tipped up and back to the eyes (aimBook, after the switch)
    A[0] = -0.4;
    B[0] = -1.15;
    B[2] = -0.5;
  } else if (id === "sapper") {
    // the hammer carried low across the body in both hands
    A[0] = -0.5;
    B[0] = -0.75;
    B[2] = -0.35;
  } else if (id === "riftwalker") {
    // blade low and ready, the device arm half raised
    A[0] = -0.45;
    B[0] = -0.7;
    B[2] = -0.2;
  } else if (id === "enforcer") {
    // pistols held low and ready; the long guns only while used
    A[0] = B[0] = -0.35;
    const heavy = p.state === "attack" && p.move === "eshot",
      exec = p.state === "execute";
    f.shotgun.vis = heavy;
    f.rifle.vis = exec;
    f.pistols[0].vis = !heavy && !exec;
  }
  if (p.throwT > 0) {
    A[0] = -1.6;
    ch[1] = 0.4;
    if (id === "mage") B[0] = -1.6;
  }
  switch (p.state) {
    case "attack": {
      const m = MOVES[p.move],
        t = p.t;
      let s;
      if (t < m.wind) s = -smooth(t / m.wind);
      else if (t < m.wind + m.act) s = -1 + 2 * ((t - m.wind) / m.act);
      else s = 1 - 0.7 * smooth((t - m.wind - m.act) / m.rec);
      const u = (s + 1) / 2,
        an = m.anim;
      if (!m.proj) {
        f.legR.r[0] = -0.5;
        f.legL.r[0] = 0.45;
        f.hips.p[1] = o.leg - 0.1;
      }
      if (an === "r" || an === "rb") {
        const q = an === "r" ? s : -s;
        ch[1] = q * 0.8;
        ch[0] = 0.28;
        A[0] = -1.45;
        A[1] = q * 0.9;
        A[2] = 0.1;
        if (id !== "tanker" && id !== "healer") B[0] = 0.55;
      } else if (an === "l") {
        ch[1] = -s * 0.8;
        ch[0] = 0.28;
        B[0] = -1.45;
        B[1] = -s * 0.9;
        B[2] = -0.1;
        A[0] = 0.55;
      } else if (an === "x") {
        ch[0] = 0.12 + 0.3 * u;
        A[0] = B[0] = -1.5 + 0.25 * s;
        A[2] = lerp(-1.0, 0.75, u);
        B[2] = -A[2];
      } else if (an === "gr" || an === "gl") {
        const q = an === "gr" ? s : -s;
        ch[1] = q * 0.95;
        ch[0] = 0.3;
        A[0] = -1.4;
        A[1] = q * 0.9;
        B[0] = -1.3;
        B[1] = q * 0.9 - 0.5;
        B[2] = -0.45;
        f.hips.p[1] = o.leg - 0.16;
      } else if (an === "gover" || an === "over") {
        A[0] = lerp(-2.9, -0.5, u);
        ch[0] = lerp(-0.3, 0.6, u);
        if (an === "gover") {
          B[0] = A[0];
          B[2] = -0.4;
        }
        f.hips.p[1] = o.leg - 0.16 * u;
      } else if (an === "spin") {
        const ap = sat((t - m.wind) / m.act);
        f.root.r[1] =
          p.yaw +
          (t < m.wind ? -0.7 * smooth(t / m.wind) : ap * TAU - 0.7 * (1 - ap));
        A[0] = B[0] = -0.25;
        A[2] = -1.45;
        B[2] = id === "fighter" ? -0.3 : 1.45;
        if (id === "fighter") {
          A[0] = -1.3;
          B[0] = -1.2;
          A[1] = -1.2;
          B[1] = -1.5;
          A[2] = 0;
        }
        f.hips.p[1] = o.leg - 0.18;
        ch[0] = 0.2;
      } else if (an === "hslam") {
        // both hands raise the hammer high, then drive it into the floor
        if (id === "healer") {
          // the book raised high in the left hand and driven down on the floor
          B[0] = lerp(-3.0, -0.9, u);
          B[2] = -0.2;
          A[0] = -0.5;
          bookT = lerp(1.9, -0.1, u);
        } else {
          A[0] = B[0] = lerp(-3.0, -0.55, u);
          B[2] = -0.35;
        }
        ch[0] = lerp(-0.35, 0.75, u);
        f.hips.p[1] = o.leg - 0.22 * u;
        f.legR.r[0] = -0.7 * u;
        f.legL.r[0] = 0.5 * u;
      } else if (an === "bash") {
        B[0] = lerp(-0.7, -1.55, u);
        B[2] = lerp(-0.2, -0.55, u);
        ch[1] = lerp(0.5, -0.55, u);
        ch[0] = 0.35 * u;
        f.legL.r[0] = -0.8 * u;
        f.legR.r[0] = 0.6 * u;
      } else if (an === "cast") {
        A[0] = lerp(-0.3, -1.4, u);
        ch[1] = lerp(-0.5, 0.3, u);
        ch[0] = 0.15;
      } else if (an === "castup") {
        A[0] = B[0] = lerp(-2.8, -1.3, u);
        ch[0] = lerp(-0.3, 0.35, u);
      } else if (an === "pistol" || an === "pistolL" || an === "pistol2") {
        // one arm up and firing, the other at the ready; both for the last
        const kick = t > m.wind ? 0.25 * (1 - u) : 0;
        if (an !== "pistolL") A[0] = -1.5 - kick;
        if (an !== "pistol") B[0] = -1.5 - kick;
        ch[1] = an === "pistol" ? 0.25 : an === "pistolL" ? -0.25 : 0;
      } else if (an === "shotgun") {
        A[0] = -1.45 - 0.35 * (t > m.wind ? 1 - u : 0);
        B[0] = -1.3;
        B[1] = 0.55;
        ch[1] = -0.2;
      } else if (an === "slide") {
        f.hips.p[1] = o.leg - 0.45;
        f.legR.r[0] = -1.3;
        f.legL.r[0] = 0.2;
        ch[0] = -0.35;
        A[0] = -1.5;
      } else if (an === "bow") {
        ch[1] = -0.6;
        B[0] = -1.5;
        B[1] = 0.6;
        A[0] = lerp(-1.1, -0.7, u);
        A[1] = 0.5;
        A[2] = lerp(0.7, 0.2, u);
      } else {
        A[0] = B[0] = lerp(0.75, -1.55, u);
        ch[0] = lerp(-0.25, 0.6, u);
        f.legR.r[0] = -0.85 * u;
        f.legL.r[0] = 0.65 * u;
        f.hips.p[1] = o.leg - 0.16 * u;
      }
      break;
    }
    case "dodge": {
      const k = Math.sin(sat(p.t / p.ddur) * PI);
      ch[0] = 0.25 + 0.95 * k;
      f.hips.p[1] = o.leg - 0.42 * k;
      f.legR.r[0] = -1.15 * k;
      f.legL.r[0] = 0.8 * k;
      A[0] = B[0] = 0.95 * k;
      break;
    }
    case "guard": {
      const pk = p.guardT <= p.parryWin || p.buff === "fortress" ? 1 : 0;
      if (id === "tanker") {
        B[0] = -1.5;
        B[2] = -0.5;
        A[0] = -0.3;
        ch[1] = -0.35;
      } else if (id === "mage" || id === "fighter") {
        A[0] = -1.5;
        A[1] = 0.9;
        B[0] = -1.4;
        B[2] = -0.5;
      } else if (id === "healer") {
        // arms drawn in, the book closed against the chest
        A[0] = -0.9;
        A[2] = 0.5;
        B[0] = -1.5;
        B[2] = -0.6;
        bookT = PI / 2;
      } else if (id === "sapper") {
        // the hammer haft held across, as a bar
        A[0] = B[0] = -1.55;
        A[2] = 0.5;
        B[2] = -0.5;
        ch[1] = -0.2;
      } else if (id === "riftwalker") {
        // the device arm up across the face, the blade held back
        B[0] = -1.75;
        B[2] = -0.7;
        A[0] = -0.6;
        A[2] = 0.3;
      } else if (id === "enforcer") {
        // forearms crossed in front of the face, guns up
        A[0] = B[0] = -1.75;
        A[2] = 0.75;
        B[2] = -0.75;
      } else if (id === "ranger") {
        B[0] = -1.6;
        B[1] = 0.9;
        A[0] = -1.2;
        A[2] = 0.5;
      } else {
        A[0] = -1.8;
        A[2] = 0.6;
        B[0] = -1.5;
        B[2] = -0.6;
      }
      ch[0] = 0.16;
      f.hips.p[1] = o.leg - 0.1;
      f.legR.r[0] += -0.2;
      f.legL.r[0] += 0.2;
      if (pk) setEm(f, 0.25, 0.35, 0.4);
      break;
    }
    case "hit":
      ch[0] = -0.55 * (1 - sat(p.t / 0.34));
      A[2] = -0.6;
      B[2] = 0.6;
      break;
    case "held": {
      // seized: arms thrown up and fighting, the body twisting against the grip,
      // and a jolt on each press that breaks it
      const k = p.hold ? p.hold.jolt : 0,
        sw = Math.sin(G.t * 15);
      A[0] = -2.3 + sw * 0.3 - k * 0.5;
      B[0] = -2.1 - sw * 0.3 - k * 0.5;
      A[2] = -0.35 - k * 0.4;
      B[2] = 0.35 + k * 0.4;
      ch[0] = -0.2 - k * 0.3;
      ch[1] = Math.sin(G.t * 11) * 0.3 + k * 0.4;
      f.headN.r[0] = -0.25;
      f.headN.r[1] = Math.sin(G.t * 13) * 0.3;
      f.hips.p[1] = o.leg - 0.12;
      f.legR.r[0] = 0.4 + sw * 0.25;
      f.legL.r[0] = 0.4 - sw * 0.25;
      // seized by the Warden for two (a mate's holder comes from the host's
      // held event): drawn up against its chest, though the player stays
      // on the floor in front of it
      const by = p.hold ? p.hold.by : p.heldBy;
      if (by && by.state === "hold" && by.atk && by.atk.kind === "seize") {
        const bo = by.fig.o,
          ahead = (bo.d / 2) * bo.sc + o.d * o.sc + 0.15;
        f.root.p[0] = by.x + Math.sin(by.yaw) * ahead;
        f.root.p[2] = by.z + Math.cos(by.yaw) * ahead;
        f.root.p[1] = (bo.leg + bo.th * 0.55) * bo.sc - (o.leg + o.th * 0.5) * o.sc;
        f.root.r[1] = by.yaw + PI;
        f.legR.r[0] = 0.15 + sw * 0.3;
        f.legL.r[0] = 0.15 - sw * 0.3;
      }
      break;
    }
    case "gbreak":
      ch[0] = 0.7;
      A[2] = -0.9;
      B[2] = 0.9;
      f.hips.p[1] = o.leg - 0.2;
      f.headN.r[0] = 0.4;
      break;
    case "heal":
      B[0] = -2.3 * Math.sin(sat(p.t / 0.9) * PI);
      f.headN.r[0] = -0.3;
      break;
    case "mend": {
      // the read: the book held up open before the face, the mace hanging,
      // the head bowed over the page
      const k = sat(p.t / 0.18);
      B[0] = lerp(-1.15, -1.7, k);
      B[2] = lerp(-0.5, -0.4, k);
      A[0] = -0.3;
      bookT = lerp(BOOK_T, 1.25, k);
      f.headN.r[0] = 0.2 * k;
      ch[0] = -0.05 * k;
      break;
    }
    case "execute": {
      const u = sat((p.t - 0.14) / 0.12);
      A[0] = lerp(0.8, -1.6, u);
      if (id === "assassin" || id === "fighter") B[0] = A[0];
      if (id === "sapper") {
        // the charge pressed in with the left hand, then a front kick
        B[0] = lerp(-1.5, -0.4, u);
        f.legR.r[0] = lerp(0, -1.5, u);
        f.legL.r[0] = 0.25 * u;
        ch[0] = lerp(0.3, -0.25, u);
        A[0] = -0.6;
        break;
      }
      if (id === "enforcer") {
        // the rifle shouldered and aimed
        A[0] = B[0] = -1.55;
        B[1] = 0.6;
        ch[1] = -0.3;
        ch[0] = 0;
        f.headN.r[0] = 0.1;
        break;
      }
      ch[0] = lerp(-0.3, 0.65, u);
      f.legR.r[0] = -0.9 * u;
      f.legL.r[0] = 0.6 * u;
      break;
    }
    case "grapple":
      // reeled in on the line: hook arm out ahead, leaning in, legs trailing
      A[0] = -1.6;
      B[0] = -0.5;
      ch[0] = 0.4;
      f.legR.r[0] = 0.5;
      f.legL.r[0] = 0.35;
      break;
    case "blink": {
      const u = sat((p.t - 0.14) / 0.08);
      A[0] = B[0] = lerp(0.7, -1.55, u);
      ch[0] = 0.5 * u;
      break;
    }
    case "air":
      airPose(f, p);
      break;
    case "hang":
    case "climb":
      if (p.hang) ledgePose(f, p);
      break;
    case "wall":
      if (p.wall) wallPose(f, p);
      break;
    case "rope":
      if (p.rope) ropePose(f, p);
      break;
    case "dead": {
      const k = smooth(p.t / 0.6);
      f.root.r[0] = (-PI / 2) * k;
      f.root.p[1] += 0.16 * k;
      A[2] = -0.8 * k;
      B[2] = 0.8 * k;
      break;
    }
  }
  if (p.landT > 0 && (p.state === "free" || p.state === "guard")) landPose(f, p);
  ledgeEase(f, p);
  if (f.book) aimBook(f, bookT);
  sinkInWater(f, p.x, p.z, feetY(p));
}
// ---- the jump's poses (block figures) ----
// They go over the class's own arms, which posePlayer has set. A leg has no knee:
// a bend is the hips lowered by d with the legs apart, so that the feet stay on
// the ground; k is how far over what the legs do already.
function bendKnees(f, d, k = 1) {
  const a = Math.acos(clamp(1 - d / f.o.leg, -1, 1));
  f.hips.p[1] = lerp(f.hips.p[1], f.o.leg - d, k);
  f.legR.r[0] = lerp(f.legR.r[0], -a, k);
  f.legL.r[0] = lerp(f.legL.r[0], a, k);
}
// The arms spread and the cape up, k of the way: a fall
function armsOut(f, k) {
  const A = f.armR.r,
    B = f.armL.r;
  A[0] = lerp(A[0], A[0] * 0.5 + 0.1, k);
  B[0] = lerp(B[0], B[0] * 0.5 + 0.1, k);
  A[2] = lerp(A[2], -1.15, k);
  B[2] = lerp(B[2], 1.15, k);
}
// In the air: off the ground with the knees bent (0.1 s), then the right knee up
// on the way up, and past the top the legs trailing and the arms out
function airPose(f, p) {
  const v = leapV(),
    // told by the speed left, as a hit in mid-jump begins the state anew
    off = p.leapt ? sat(1 + (p.vy - v) / (gravity() * 0.1)) : 0,
    in_ = smooth(p.t / 0.12),
    // 0 on the way up, 1 falling
    k = smooth((0.35 * v - p.vy) / (0.8 * v)) * in_,
    up = (1 - k) * in_,
    fast = sat(-p.vy / JUMP.fall);
  f.legR.r[0] = lerp(f.legR.r[0], lerp(-1.05, 0.5, k), in_);
  f.legL.r[0] = lerp(f.legL.r[0], lerp(0.45, 0.2, k), in_);
  f.chest.r[0] = lerp(f.chest.r[0], lerp(0.12, 0.28, k), in_);
  f.headN.r[0] = 0.15 * k;
  // the arm across from the raised knee swings forward with it
  f.armL.r[0] = lerp(f.armL.r[0], f.armL.r[0] - 0.6, up);
  f.armR.r[0] = lerp(f.armR.r[0], f.armR.r[0] + 0.3, up);
  armsOut(f, k);
  if (f.cape) f.cape.r[0] = lerp(f.cape.r[0], 0.9 + 1.3 * fast, k);
  if (off > 0) bendKnees(f, 0.24, off);
}
// The landing's crouch: down and up again in LAND.t, deeper from higher up, the
// arms coming in from the fall
function landPose(f, p) {
  const u = 1 - sat(p.landT / LAND.t),
    k = Math.sin(PI * Math.sqrt(u));
  bendKnees(f, lerp(0.16, 0.34, p.landK), k);
  f.chest.r[0] += lerp(0.2, 0.6, p.landK) * k;
  armsOut(f, 1 - u);
}
// On a ledge the hands are at its edge, whatever the feet do: hanging, the arms
// straight up with the body let down to their length (but not into what is under
// it) and close to the wall; climbing, they press down as the body rises past.
// The body's place (p) stays where it is: f.ledge is how far off it is drawn.
const LEDGE_FLUSH = 0.08;
function ledgePose(f, p) {
  const h = p.hang,
    o = f.o,
    sh = o.leg + o.th * 0.93,
    climb = p.state === "climb",
    in_ = sat(h.k / (p.r + LEDGE.in_)),
    // how much of the body hangs from the hands
    low = smooth(h.y / JUMP.reach) * smooth(h.t / 0.1),
    clear = Math.max(0, p.y - supportAt(G.world, p.x, p.z, p.y, p.r - BLOCK_EPS).y),
    down = Math.min(sh + o.al - JUMP.reach, clear) * low,
    near = Math.max(0, p.r - o.d / 2 - LEDGE_FLUSH) * (1 - in_) * smooth(h.t / 0.1),
    L = f.ledge || (f.ledge = { x: 0, y: 0, z: 0, t: 0, from: 0, at: 0, dy: 0 });
  L.x = -h.nx * near;
  L.y = -down;
  L.z = -h.nz * near;
  L.t = G.t;
  // up over the edge: bent forward over the hands, a foot brought up onto it
  const over = climb ? Math.sin(PI * sat((1 - h.y / JUMP.reach) * 0.55 + in_ * 0.45)) : 0;
  bendKnees(f, 0.04 + 0.3 * over * in_, 1);
  f.legR.r[0] = lerp(0.06 + 0.05 * Math.sin(G.t * 2.1), -1.2, over);
  f.legL.r[0] = lerp(-0.04 - 0.05 * Math.sin(G.t * 2.1), 0.35, over);
  const c = (f.chest.r[0] = 0.55 * over);
  f.headN.r[0] = climb ? -0.3 * (1 - in_) : -0.35;
  // from the shoulder to the edge: up, and forward
  const dy = h.y + down - (f.hips.p[1] + o.th * 0.93 * Math.cos(c)),
    dz = p.r - h.k - near - o.th * 0.93 * Math.sin(c),
    a = Math.max(-0.35, Math.atan2(dz, -dy)) + c;
  for (const q of [f.armR.r, f.armL.r]) {
    q[0] = -a;
    q[1] = 0;
  }
  f.armR.r[2] = -0.04;
  f.armL.r[2] = 0.04;
  if (f.cape) f.cape.r[0] = 0.1;
}
// Adds how far the figure is drawn off its place on a ledge, and takes it back once
// the ledge is gone: to the side over 0.15 s, and up by half of what the body falls,
// so that the figure only ever goes down (L.at is where it was drawn last, L.dy how
// far that is off where posePlayer had put it, which the rig's root adds). One that
// is stood up, as by a lift, is eased up to its feet.
function ledgeEase(f, p) {
  const L = f.ledge,
    q = f.root.p;
  if (!L) return;
  const y0 = q[1];
  const k = p.hang ? 1 : 1 - sat((G.t - L.t) / 0.15);
  q[0] += L.x * k;
  q[2] += L.z * k;
  if (p.hang) {
    L.from = p.y;
    q[1] += L.y;
  } else if (p.air) {
    q[1] += Math.min(0, L.y + Math.max(0, L.from - p.y) / 2);
    if (k === 0 && q[1] <= L.at && p.y <= L.from + 2 * L.y) f.ledge = null;
    q[1] = Math.max(Math.min(q[1], L.at), supportAt(G.world, p.x, p.z, p.y).y);
  } else if (k > 0) q[1] += L.y * k;
  else f.ledge = null;
  L.at = q[1];
  L.dy = q[1] - y0;
}
// The Healer's book is held by its bottom edge at the end of the left hand
// (f.book's origin), its cover on the hand's side and its pages on its -Z.
// aimBook turns it so that, in the figure's own frame, its width runs level
// across the body and it rises from the hand forward and up at t radians
// from flat: 0 lies flat with the pages up, PI / 2 stands upright with the
// pages to the chest. Its own angles are worked out from the hips', the
// chest's and the arm's, so it keeps that tilt whatever the arm does.
// Rotations compose as Ry * Rx * Rz (M4.trs); these are 3 x 3, row-major.
const BOOK_T = 0.85;
function rotYXZ(r) {
  const cx = Math.cos(r[0]),
    sx = Math.sin(r[0]),
    cy = Math.cos(r[1]),
    sy = Math.sin(r[1]),
    cz = Math.cos(r[2]),
    sz = Math.sin(r[2]);
  return [
    [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
    [cx * sz, cx * cz, -sx],
    [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx],
  ];
}
function mul3(a, b) {
  return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
}
function aimBook(f, t) {
  const H = mul3(mul3(rotYXZ(f.hips.r), rotYXZ(f.chest.r)), rotYXZ(f.armL.r)),
    s = Math.sin(t),
    c = Math.cos(t),
    // the wanted axes, as columns: width X, rising Y, cover-side Z
    D = [
      [1, 0, 0],
      [0, s, -c],
      [0, c, s],
    ],
    // the book's own rotation is H's transpose times D
    L = [0, 1, 2].map((i) => [0, 1, 2].map((j) => H[0][i] * D[0][j] + H[1][i] * D[1][j] + H[2][i] * D[2][j]));
  f.book.r[0] = Math.asin(Math.max(-1, Math.min(1, -L[1][2])));
  f.book.r[1] = Math.atan2(L[0][2], L[2][2]);
  f.book.r[2] = Math.atan2(L[1][0], L[1][1]);
}
// The dummy is a post: arms out as a crossbar, rocks back when struck and
// slumps while staggered. It has no walk, attack or death pose.
function poseDummy(e) {
  const f = e.fig;
  poseBase(f, 0, 0, 0);
  f.root.p[0] = e.x;
  f.root.p[1] = e.y;
  f.root.p[2] = e.z;
  f.root.r[1] = e.yaw;
  f.armR.r[2] = -1.45;
  f.armL.r[2] = 1.45;
  const stag = e.state === "stagger",
    pu = stag ? 0.5 + 0.5 * Math.sin(G.t * 10) : 0;
  f.chest.r[0] = stag ? 0.5 + Math.sin(G.t * 6) * 0.04 : -0.35 * e.flash;
  f.headN.r[0] = stag ? 0.5 : 0;
  setEm(
    f,
    (stag ? 0.5 + 0.3 * pu : 0) + e.flash * 0.9,
    (stag ? 0.3 + 0.15 * pu : 0) + e.flash * 0.85,
    e.flash * 0.7,
  );
  sinkInWater(f, e.x, e.z);
}
function poseEnemy(e) {
  if (e.def.dummy) return poseDummy(e);
  if (EPOSE[e.type] && EPOSE[e.type].pose) return EPOSE[e.type].pose(e);
  const f = e.fig,
    d = e.def,
    o = f.o,
    mv = sat(e.speed / d.speed);
  poseBase(f, e.walk, 0.6 * mv, d.hunch + mv * 0.1);
  f.root.p[0] = e.x;
  f.root.p[1] = e.y;
  f.root.p[2] = e.z;
  f.root.r[1] = e.yaw;
  let tr = 0,
    tg = 0,
    tb = 0;
  const A = f.armR.r,
    B = f.armL.r,
    ch = f.chest.r;
  // the brute's shield arm, overgrown or not
  if (e.type === "brute" || e.type === "obrute") {
    B[0] = -0.9;
    B[2] = -0.25;
  }
  switch (e.state) {
    case "idle":
      ch[0] += Math.sin(G.t * 1.4 + e.ph) * 0.04;
      f.headN.r[0] = 0.2;
      break;
    case "alert":
      f.headN.r[0] = -0.3;
      A[2] = -0.5;
      B[2] = 0.5;
      break;
    case "wind": {
      const k = sat(e.t / e.atk.wind);
      atkPose(f, e.atk.style, "wind", k, d.hunch);
      if (e.atk.unb) {
        tr = 0.45 * k;
        tg = 0.02 * k;
      } else {
        tr = 0.13 * k;
        tg = 0.1 * k;
        tb = 0.04 * k;
      }
      break;
    }
    case "act":
      atkPose(f, e.atk.style, "act", sat(e.t / e.atk.act), d.hunch);
      break;
    case "rec": {
      const base = snapPose(f);
      atkPose(f, e.atk.style, "act", 1, d.hunch);
      blendPose(f, base, 1 - smooth(sat(e.t / e.atk.rec)));
      break;
    }
    case "hit":
      ch[0] = d.hunch - 0.5 * (1 - sat(e.t / 0.32));
      break;
    case "recoil":
      ch[0] = d.hunch - 0.6;
      A[0] = -2.5;
      A[2] = -0.9;
      f.headN.r[0] = -0.4;
      break;
    case "stagger": {
      f.hips.p[1] = o.leg * 0.6;
      f.legR.r[0] = -1.15;
      f.legL.r[0] = 0.95;
      ch[0] = 0.75 + Math.sin(G.t * 6) * 0.05;
      f.headN.r[0] = 0.45;
      A[2] = -0.25;
      B[2] = 0.25;
      const pu = 0.5 + 0.5 * Math.sin(G.t * 10);
      tr = 0.5 + 0.3 * pu;
      tg = 0.3 + 0.15 * pu;
      break;
    }
    case "hold": {
      // the Warden for two's seize: the player crushed to its chest in the
      // left arm, the right raised to strike (another hold has no pose here)
      if (!e.atk || e.atk.kind !== "seize") break;
      A[0] = -2.75;
      A[2] = -0.35;
      B[0] = -1.15;
      B[2] = -0.45;
      ch[0] = d.hunch - 0.2;
      f.headN.r[0] = 0.25;
      tr = 0.25 + 0.1 * Math.sin(G.t * 8);
      break;
    }
    case "roar": {
      // over the roar's own length (def.roarT), today's 1.2 s by default
      const k = Math.sin(sat(e.t / ((e.def.roarT && e.def.roarT[e.phase]) || 1.2)) * PI);
      A[0] = B[0] = -0.4;
      A[2] = -1.3 * k;
      B[2] = 1.3 * k;
      ch[0] = d.hunch - 0.4 * k;
      f.headN.r[0] = -0.5 * k;
      tr = 0.7 * k;
      break;
    }
    case "dead": {
      const k = smooth(e.t / 0.5);
      f.root.r[0] = (-PI / 2) * k;
      f.root.p[1] = 0.16 * o.sc * k - Math.max(0, e.t - 1.4) * 0.9;
      A[2] = -0.7 * k;
      B[2] = 0.7 * k;
      break;
    }
  }
  if (f.cape) f.cape.r[0] = 0.12 + mv * 0.6;
  if (EPOSE[e.type] && EPOSE[e.type].after) EPOSE[e.type].after(e);
  setEm(f, tr + e.flash * 0.9, tg + e.flash * 0.85, tb + e.flash * 0.7);
  if (f.sac) {
    const g = e.state === "wind" ? sat(e.t / e.atk.wind) : 0;
    f.sac.em[0] += g * 1.2;
    f.sac.em[1] += g * 0.5;
  }
  if (f.core && e.phase >= 2) {
    f.core.em[0] += 0.8;
    f.core.em[1] += 0.25;
    f.weapon.em[0] += 0.5;
  }
  sinkInWater(f, e.x, e.z);
}
// The glowing surface inside an open portal's or doorway's frame, in its colour
function drawPortal(q) {
  portalGlow(q.x - Math.sin(q.yaw) * 0.85, 0, q.z - Math.cos(q.yaw) * 0.85, q.yaw, portalCol(q));
}
// What says a frame can be gone through, here and over a world of courses' doorways
// (drawWay): a soft fill, three swirling bands and a few rising motes in the colour c,
// about 3.3 m high and 2.2 m wide over (cx, y, cz), facing yaw
function portalGlow(cx, y, cz, yaw, c) {
  const ax = Math.cos(yaw),
    az = -Math.sin(yaw),
    cy = y + 1.72,
    t = G.t;
  for (let row = 0; row < 5; row++)
    for (let col = -1; col <= 1; col++)
      R.sprite(
        cx + ax * col * 0.72,
        y + 0.42 + row * 0.66,
        cz + az * col * 0.72,
        0.8,
        c[0],
        c[1],
        c[2],
        0.2 + 0.06 * Math.sin(t * 2.1 + row * 1.3 + col),
      );
  for (let k = 0; k < 3; k++) {
    const sc = 1 - k * 0.3,
      spin = t * (1.3 + k * 0.8) * (k % 2 ? -1 : 1);
    R.ribbon(
      36,
      (u, side) => {
        const an = u * TAU,
          m = sc * (side ? 1 : 0.78);
        return [
          cx + ax * Math.cos(an) * 1.08 * m,
          cy + Math.sin(an) * 1.6 * m,
          cz + az * Math.cos(an) * 1.08 * m,
        ];
      },
      c[0],
      c[1],
      c[2],
      (u) => 0.12 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(u * TAU * 2 + spin), 2),
    );
  }
  R.sprite(cx, cy, cz, 1.1, 0.8, 0.95, 1, 0.45 + 0.1 * Math.sin(t * 3));
  for (let i = 0; i < 7; i++) {
    const u = (t * 0.22 + i / 7) % 1;
    R.sprite(
      cx + ax * Math.sin(i * 2.4 + t * 0.7) * 0.85,
      y + 0.25 + u * 3,
      cz + az * Math.sin(i * 2.4 + t * 0.7) * 0.85,
      0.09,
      c[0],
      c[1],
      c[2],
      1.3 * Math.sin(u * PI),
    );
  }
}
function buildLights() {
  const p = G.player,
    w = G.world,
    L = [];
  L.push({
    x: p.x + Math.sin(p.yaw) * 0.4,
    y: bodyY(p) + 2.5,
    z: p.z + Math.cos(p.yaw) * 0.4,
    c: [0.72, 0.86, 1],
    i: 1.55 * darkK(WARDEN2.dark.lamp),
    r: 20,
  });
  for (const sh of w.shrines)
    if (sh.lit && Math.hypot(sh.x - p.x, sh.z - p.z) < 42)
      L.push({
        x: sh.x,
        y: 2.1,
        z: sh.z,
        c: CRY.amber,
        i: 2.3 + Math.sin(G.t * 9 + sh.x) * 0.25,
        r: 18,
      });
  if (G.gate)
    L.push({ x: G.gate.x, y: 2.2, z: G.gate.z, c: [0.5, 0.9, 1], i: 3, r: 20 });
  if (G.flashWhite > 0.05)
    L.push({
      x: p.x,
      y: bodyY(p) + 1.6,
      z: p.z,
      c: [1, 0.95, 0.85],
      i: 4 * G.flashWhite,
      r: 9,
    });
  for (const e of G.enemies)
    // a hidden boss (the crocodile under the water) gives no light away
    if (e.def.boss && !e.dead && !e.hidden && Math.hypot(e.x - p.x, e.z - p.z) < 40)
      L.push({
        x: e.x,
        y: 2.4 + (e.lv || 0) + e.y,
        z: e.z,
        c: e.def.light || [1, 0.3, 0.15],
        i: e.phase >= 2 ? 2.2 : 1.2,
        r: 13,
      });
  const fx = p.x + Math.sin(cam.yaw) * 7,
    fz = p.z + Math.cos(cam.yaw) * 7,
    near = [],
    dk = darkMul();
  // the nearest to a point ahead of the player. The hall's lights differ in
  // reach (8 m in the library's corridor, 22 m over the gates), so there a
  // light is ranked by how far its reach falls short of that point: the
  // library's short lights never crowd out the gates' (rendering.md). The
  // lights of the part of the hall the player stands in come first.
  const here = w.hub && w.areaAt ? w.areaAt(p.x, p.z) : null;
  for (const c of w.lights) {
    const d = (c.x - fx) * (c.x - fx) + (c.z - fz) * (c.z - fz);
    if (d < 2200) near.push([w.hub ? Math.sqrt(d) - c.r - (here && c.area === here ? 1e4 : 0) : d, c]);
  }
  near.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < near.length && L.length < 8; i++) {
    const c = near[i][1];
    // a crystal breathes; a lamp (which says whether it flickers) holds
    // steady but for its stutters
    L.push({
      x: c.x,
      y: c.y,
      z: c.z,
      c: c.c,
      i:
        (c.flick === undefined
          ? c.i + Math.sin(G.t * 1.7 + c.ph) * 0.2
          : c.flick
            ? c.i * lampFlicker(c.ph, G.t)
            : c.i) * dk,
      r: c.r,
    });
  }
  R.setLights(L);
}
// A cave-in's rubble: faceted rocks heaped along its ridge, three or four
// high, taller than a person, laid out once from the entry's seed so they do not flicker. Each rock
// keeps where it lands in `hx`, `ty` and `hz`.
const RUBBLE = [hexc(0x7a6656), hexc(0x66564a), hexc(0x8a7766)];
// rows: the offsets of its rows of rocks across the ridge (along c.yaw); the
// middle rows, within 0.3 of the ridge, stand a layer higher
function makeRubble(c, rows = [-0.55, 0, 0.55]) {
  const root = new Nd(),
    r = rng(c.seed),
    L = Math.hypot(c.bx - c.ax, c.bz - c.az),
    n = Math.max(2, Math.ceil(L / 0.6));
  for (let i = 0; i <= n; i++) {
    const s = i / n,
      x = lerp(c.ax, c.bx, s),
      z = lerp(c.az, c.bz, s);
    for (const row of rows) {
      const layers = Math.abs(row) < 0.3 ? 4 : 3;
      for (let k = 0; k < layers; k++) {
        const sz = 0.6 + r() * 0.35 - k * 0.04,
          q = root.add(
            part("oct", RUBBLE[(r() * 3) | 0], sz * 1.2, sz, sz * 1.1),
          );
        q.p = [
          x + Math.sin(c.yaw) * (row + (r() - 0.5) * 0.3),
          0.3 + k * 0.62 + r() * 0.15,
          z + Math.cos(c.yaw) * (row + (r() - 0.5) * 0.3),
        ];
        q.r = [r() * 3, r() * 3, r() * 3];
        q.ty = q.p[1];
        q.hx = q.p[0];
        q.hz = q.p[2];
      }
    }
  }
  return root;
}
// A mine: a dark disc on the floor with a light that blinks while it arms
// and holds steady once armed. A wire: a thin line at shin height.
const MINE_FIG = (() => {
  const n = new Nd();
  n.add(part("cyl", hexc(0x2e2f33), 0.42, 0.08, 0.42, 0, 0.04, 0));
  n.add(part("cyl", hexc(0x55575c), 0.16, 0.06, 0.16, 0, 0.1, 0));
  return n;
})();
// The Healer's Mend: green motes drawn up off the page while it is read, then
// a soft pool of light at the feet and slow motes rising round the body while
// the heal runs, fading over its last half second. Additive sprites and rings.
function drawMendFx(p) {
  const reading = p.state === "mend",
    k = p.mend ? sat(p.mend.left / 0.5) : 0,
    by = bodyY(p);
  if (!reading && !p.mend) return;
  if (reading) {
    const u = sat(p.t / HEALER.mendRead),
      q = R.nodePos(p.fig.book, 0, 0, 0);
    R.sprite(q[0], q[1], q[2], 0.5 + 0.5 * u, 0.4, 1, 0.55, 0.35 + 0.5 * u);
    for (let i = 0; i < 6; i++) {
      const w = (G.t * 0.9 + i / 6) % 1;
      R.sprite(q[0] + Math.sin(i * 2.4) * 0.25, q[1] + w * 0.8, q[2] + Math.cos(i * 2.4) * 0.25, 0.12, 0.5, 1, 0.6, 0.8 * (1 - w) * u);
    }
    R.ring(p.x, by + 0.12, p.z, 0.9 - 0.3 * u, 1.0 - 0.3 * u, 0.4, 1, 0.55, 0.5 * u);
    return;
  }
  const pul = 0.75 + 0.25 * Math.sin(G.t * 5);
  R.ring(p.x, by + 0.12, p.z, 0.5, 1.0, 0.4, 1, 0.55, 0.7 * k * pul);
  R.sprite(p.x, by + 0.25, p.z, 1.9, 0.3, 1, 0.45, 0.28 * k * pul);
  for (let i = 0; i < 7; i++) {
    const w = (G.t * 0.45 + i / 7) % 1,
      an = i * 2.4 + G.t * 0.8;
    R.sprite(p.x + Math.cos(an) * 0.55, by + 0.1 + w * 1.9, p.z + Math.sin(an) * 0.55, 0.14, 0.5, 1, 0.6, 0.85 * Math.sin(w * PI) * k);
  }
}
// The Healer's Stillness (p.veilK, 0 to 1 over HEALER.fadeT): a faint shimmer
// in the class colour along the figure's outline (the head, the shoulders and
// arms, the robe's sides and hem, the mace), motes drifting along each line and
// twinkling. It comes up as the figure fades, and render() stops drawing the
// solid figure past half. Additive sprites only; its matrices come from
// drawNode or, hidden, R.placeNode.
const VEIL_LINES = (f) => [
  [f.headN, [-0.15, 0.04, 0], f.headN, [0.15, 0.04, 0]],
  [f.headN, [-0.1, 0.17, 0], f.headN, [0.1, 0.17, 0]],
  [f.armR, [0, 0.04, 0], f.armL, [0, 0.04, 0]],
  [f.armR, [0, 0, 0], f.handR, [0, 0, 0]],
  [f.armL, [0, 0, 0], f.handL, [0, 0, 0]],
  [f.handR, [0, 0, 0], f.handR, [0, -0.03, 0.66]],
  [f.chest, [-0.26, 0.5, 0], f.hips, [-0.29, -0.76, 0]],
  [f.chest, [0.26, 0.5, 0], f.hips, [0.29, -0.76, 0]],
  [f.hips, [-0.29, -0.76, 0], f.hips, [0.29, -0.76, 0]],
];
function drawVeil(p) {
  const k = p.veilK || 0;
  if (k <= 0 || p.state === "dead" || !p.fig.root.vis || !p.fig.headN) return;
  const c = p.cls.col,
    L = p.fig.veilL || (p.fig.veilL = VEIL_LINES(p.fig));
  for (let j = 0; j < L.length; j++) {
    const [na, la, nb, lb] = L[j],
      a = R.nodePos(na, la[0], la[1], la[2]),
      b = R.nodePos(nb, lb[0], lb[1], lb[2]);
    for (let i = 0; i < 3; i++) {
      const u = (G.t * 0.3 + i / 3 + j * 0.37) % 1,
        tw = 0.55 + 0.45 * Math.sin(G.t * 5.3 + j * 1.7 + i * 2.1);
      R.sprite(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), 0.11, c[0], c[1], c[2], 0.55 * k * tw);
    }
  }
  // a breath of the body's light, so the shape reads between the motes
  const ch = R.nodePos(p.fig.chest, 0, 0.2, 0);
  R.sprite(ch[0], ch[1] - 0.2, ch[2], 1.0, c[0], c[1], c[2], 0.07 * k);
}
// The Healer's guardian (G.ward): a tall featureless figure of pale light at
// the healer's right shoulder, made only of additive ribbons and sprites, so
// it never reads as a body: a soft silhouette that tapers to a wisp below, a
// brighter core, a glowing head, motes rising off it. W.x, z already
// carry a strike's dash; it leans into the dash and a streak of light runs
// from it to what it struck. It fades in and out over HEALER.fadeT: k, 0 to 1,
// is how far it has faded in. p is the healer it stands by and W its place
// ({ x, z, y, aim, dash }); a partner's has no strike, so no aim.
function drawWard(p, W, k) {
  const c = wardPale(p.cls.col),
    cm = R.cam,
    rl = Math.hypot(cm.rx, cm.rz) || 1,
    rx = cm.rx / rl,
    rz = cm.rz / rl,
    H = 2.3,
    by = bodyY(p),
    y0 = by + W.y + Math.sin(G.t * 1.7) * 0.06;
  if (k <= 0) return;
  // the lean into a strike, strongest at the far end of the dash
  let lx = 0,
    lz = 0;
  if (W.aim) {
    const dx = W.aim.x - W.x,
      dz = W.aim.z - W.z,
      d = Math.hypot(dx, dz) || 1,
      s = Math.sin(PI * sat(W.dash / 0.6)) * 0.45;
    lx = (dx / d) * s;
    lz = (dz / d) * s;
  }
  // u runs 0 at its foot to 1 at its crown; it sways most below
  const at = (u) => {
    const sw = Math.sin(G.t * 2.3 + u * 4) * 0.07 * (1 - u);
    return [W.x + lx * u * u + rx * sw, y0 + u * H, W.z + lz * u * u + rz * sw];
  };
  // half its width: a wisp at the foot, a robe, shoulders, a neck
  const half = (u) =>
    u < 0.6
      ? 0.04 + 0.26 * Math.pow(u / 0.6, 0.7)
      : u < 0.79
        ? 0.3 + 0.15 * smooth((u - 0.6) / 0.19)
        : 0.45 - 0.32 * smooth((u - 0.79) / 0.06);
  const strip = (w, a) =>
    R.ribbon(
      18,
      (t, side) => {
        const u = t * 0.85,
          q = at(u),
          h = half(u) * w * (side ? 1 : -1);
        return [q[0] + rx * h, q[1], q[2] + rz * h];
      },
      c[0],
      c[1],
      c[2],
      (t) => a * k * sat(t / 0.35),
    );
  strip(1.15, 0.55);
  strip(0.6, 0.5);
  strip(0.2, 0.6);
  // a soft fill down the body, as wide as it is
  for (let i = 0; i < 9; i++) {
    const u = 0.12 + i * 0.085,
      q = at(u);
    R.sprite(q[0], q[1], q[2], half(u) * 1.5, c[0], c[1], c[2], 0.16 * k * sat(u / 0.4));
  }
  const head = at(0.93),
    chest = at(0.7);
  R.sprite(head[0], head[1], head[2], 0.17, c[0], c[1], c[2], 1.1 * k);
  R.sprite(head[0], head[1], head[2], 0.4, c[0], c[1], c[2], 0.35 * k);
  R.sprite(chest[0], chest[1], chest[2], 0.75, c[0], c[1], c[2], 0.22 * k);
  for (let i = 0; i < 6; i++) {
    const w = (G.t * 0.5 + i / 6) % 1,
      an = i * 2.4 + G.t;
    R.sprite(W.x + Math.cos(an) * 0.3, y0 + 0.3 + w * 2.2, W.z + Math.sin(an) * 0.3, 0.08, c[0], c[1], c[2], 0.8 * Math.sin(w * PI) * k);
  }
  // its pool lies on what is below it
  R.flat(W.x, supportAt(G.world, W.x, W.z, feetY(p)).y + 0.05, W.z, 0.55, c[0], c[1], c[2], 0.12 * k);
  // the strike: a streak from its chest to what it struck, bright as it lands
  if (W.aim) {
    const a = W.aim,
      s = 1 - sat(W.dash / 0.55),
      ty = (a.def.top || 1.5) * 0.55;
    if (s > 0)
      R.ribbon(
        10,
        (t, side) => [
          lerp(chest[0], a.x, t) + rx * (side ? 0.05 : -0.05),
          lerp(chest[1], ty, t),
          lerp(chest[2], a.z, t) + rz * (side ? 0.05 : -0.05),
        ],
        c[0],
        c[1],
        c[2],
        (t) => 0.7 * s * k * (0.3 + 0.7 * t),
      );
  }
}
function drawMines() {
  for (const m of G.mines) {
    MINE_FIG.p[0] = m.x;
    MINE_FIG.p[1] = m.lv;
    MINE_FIG.p[2] = m.z;
    R.drawNode(MINE_FIG);
    const armed = m.t >= MINE.arm,
      on = armed || m.t % 0.25 < 0.12,
      c = HAZARD;
    if (on) R.sprite(m.x, m.lv + 0.17, m.z, armed ? 0.22 : 0.16, c[0], c[1], c[2], armed ? 1.2 : 1.8);
    for (const o of m.links) {
      if (o.x < m.x || (o.x === m.x && o.z < m.z)) continue; // once per wire
      const k = armed && o.t >= MINE.arm ? 0.9 : 0.35;
      R.ribbon(
        1,
        (t, s) => [lerp(m.x, o.x, t), lerp(m.lv, o.lv, t) + 0.32 + 0.035 * s, lerp(m.z, o.z, t)],
        c[0],
        c[1],
        c[2],
        () => k,
      );
    }
  }
}
// a rift end: a dark jagged slit standing on its line, with glowing edges
const RIFT_FIG = (() => {
  const n = new Nd(),
    W = [0.35, 0.7, 0.95, 1.0, 0.85, 0.6, 0.3];
  W.forEach((w, i) => {
    const q = n.add(
      part("box", hexc(0x0b0610), w * RIFT.half * 1.5, 0.34, 0.05, 0, 0.25 + i * 0.3, 0),
    );
    q.em = [0.06, 0.01, 0.05];
  });
  return n;
})();
function riftEdge(e, i, t) {
  // the outline at height fraction t on side i (-1 or 1), jagged and flickering
  const j = (((t * 9) | 0) % 2 ? 0.09 : -0.06) + Math.sin(G.t * 23 + t * 17 + e.id) * 0.03;
  return (Math.sin(t * PI) * RIFT.half * 0.78 + j) * i;
}
function drawRifts() {
  const paired = G.rifts.length === 2;
  G.rifts.forEach((e, n) => {
    const open = sat(e.t / 0.25) * sat((e.life - e.t) / 1),
      c = n ? [1, 0.62, 0.9] : MAGENTA,
      glow = (paired ? 1.6 : 0.8) * open,
      ux = Math.cos(e.yaw),
      uz = -Math.sin(e.yaw);
    RIFT_FIG.p[0] = e.x;
    RIFT_FIG.p[1] = e.y;
    RIFT_FIG.p[2] = e.z;
    RIFT_FIG.r[1] = e.yaw;
    RIFT_FIG.s = [open, 1, 1];
    R.drawNode(RIFT_FIG);
    for (const i of [-1, 1])
      R.ribbon(
        12,
        (t, s) => {
          const d = riftEdge(e, i, t) * open + (s ? 0.05 : -0.05) * i;
          return [e.x + ux * d, e.y + 0.1 + t * RIFT.tall, e.z + uz * d];
        },
        c[0],
        c[1],
        c[2],
        (t) => glow * (0.4 + 0.6 * Math.sin(t * PI)),
      );
    R.sprite(e.x, e.y + 1.2, e.z, 1.1 * open, c[0], c[1], c[2], 0.25 * glow);
    if (e.flash > 0)
      R.sprite(e.x, e.y + 1.2, e.z, 2.2, c[0], c[1], c[2], e.flash * 2);
  });
  if (paired) {
    // a faint thread on the floor between the two ends
    const [a, b] = G.rifts,
      k = 0.25 * sat(Math.min(a.t, b.t) / 0.25);
    R.ribbon(
      16,
      (t, s) => [lerp(a.x, b.x, t), lerp(a.y, b.y, t) + 0.06, lerp(a.z, b.z, t) + (s ? 0.03 : -0.03)],
      MAGENTA[0],
      MAGENTA[1],
      MAGENTA[2],
      (t) => k * (0.5 + 0.5 * Math.sin(G.t * 4 - t * 12)),
    );
  }
}
// Drop: a dark disc with a glowing rim over the fuse, and a tear in the roof
// over anything falling
function drawHoles() {
  for (const h of G.holes) {
    const k = sat(h.t / DROP.fuse),
      c = MAGENTA;
    R.blob(h.x, h.z, DROP.r * (0.4 + 0.6 * k), 0.85 * k, 0, 1, h.lv + 0.12);
    R.ring(h.x, h.lv + 0.08, h.z, DROP.r * k - 0.12, DROP.r * k, c[0], c[1], c[2], 1.4 * k);
    R.ring(h.x, h.lv + 0.08, h.z, DROP.r * k * 0.55 - 0.06, DROP.r * k * 0.55, c[0], c[1], c[2], 0.6 * k);
  }
  for (const e of G.enemies) {
    if (!(e.fallH > 0) || e.y <= 0.05) continue;
    const top = e.fallH + 0.5,
      k = sat(e.y / e.fallH),
      c = MAGENTA;
    R.ring(e.x, top - 0.02, e.z, 0.2, 0.2 + e.r * 1.3, c[0], c[1], c[2], 1.2 * k);
    R.sprite(e.x, top - 0.1, e.z, 0.9, c[0], c[1], c[2], 0.5 * k);
  }
}
function drawCaveIns() {
  for (const c of G.caveins) {
    if (c.phase === "fuse") {
      // the charge in the air for 0.4 s, then blinking on the floor
      const k = sat((CAVEIN.fuse - c.t) / 0.4),
        x = lerp(c.fx, c.x, k),
        z = lerp(c.fz, c.z, k),
        y = c.lv + 0.25 + 1.2 * Math.sin(k * PI) + (1 - k) * 1.1,
        on = k < 1 || c.t % 0.2 < 0.1;
      R.sprite(x, y, z, 0.16, 0.35, 0.3, 0.25, 1);
      if (on) R.sprite(x, y + 0.05, z, 0.34, HAZARD[0], HAZARD[1], HAZARD[2], 1.6);
    }
    // the rocks fall from the roof over the last 0.3 s of the fuse
    const fall = c.phase === "fuse" ? sat(1 - c.t / 0.3) : 1;
    if (fall <= 0) continue;
    if (!c.node) c.node = makeRubble(c);
    c.node.p[1] = c.lv;
    const crumble =
      c.phase === "stand" ? sat(1 - c.t / CAVEIN.crumble) : 0;
    for (const q of c.node.ch) {
      q.p[1] = lerp(c.ceil - c.lv, q.ty, fall * fall) - crumble * crumble * q.ty;
      // shaking as it gives way
      q.p[0] = q.hx + (Math.random() - 0.5) * 0.08 * crumble;
      q.p[2] = q.hz + (Math.random() - 0.5) * 0.08 * crumble;
    }
    R.drawNode(c.node);
  }
}
// A chunk of the crocodile's cavern ceiling: drawn as a cave-in's rubble, a
// round heap the size of its rock, falling from the roof over the last 0.3 s
// of its warning (the warning itself is drawDust's). A chunk that carries its
// own ends (a capsule of the Warden for two's seal) is heaped from one to the
// other instead.
const CHUNK_ROWS = [-0.95, 0, 0.95];
function drawChunks() {
  for (const k of G.chunks) {
    const fall = k.id ? 1 : sat(1 - k.t / 0.3);
    if (fall <= 0) continue;
    if (!k.node) {
      const ux = Math.cos(k.yaw) * 0.95,
        uz = -Math.sin(k.yaw) * 0.95,
        [ax, az, bx, bz] = k.ends || [k.x - ux, k.z - uz, k.x + ux, k.z + uz];
      k.node = makeRubble({ seed: k.seed, yaw: k.yaw, ax, az, bx, bz }, CHUNK_ROWS);
    }
    for (const q of k.node.ch) q.p[1] = lerp(k.ceil, q.ty, fall * fall);
    R.drawNode(k.node);
  }
}
// The sewer's moving set, drawn each frame: water pouring from the boss
// cavern's wall tunnels into the pools below, and shafts of light down from
// the cracks in its dome. Nothing is drawn for a world without them.
function drawSewerSet(w) {
  const cx = R.cam.x,
    cz = R.cam.z,
    sink = WATER.sink,
    fc = [0.5, 0.78, 0.66];
  for (const q of w.wallTunnels) {
    if (Math.hypot(q.x - cx, q.z - cz) > 80) continue;
    const fx = Math.sin(q.yaw),
      fz = Math.cos(q.yaw),
      rx = -fz,
      rz = fx,
      y0 = q.y - 0.8 + 0.03,
      E = SEWER.mouthOut,
      ph = q.x * 0.37;
    // running out along the outlet's floor, then falling: out at an even
    // pace, down faster and faster
    R.ribbon(
      4,
      (t, s) => {
        const e = t * E,
          l = (s ? 1 : -1) * SEWER.mouthHW * 0.85;
        return [q.x + fx * e + rx * l, y0 + 0.02, q.z + fz * e + rz * l];
      },
      fc[0],
      fc[1],
      fc[2],
      (t) => 0.16 + 0.08 * Math.sin(t * 9 - G.t * 7 + ph),
    );
    for (let j = 0; j < 3; j++) {
      const o2 = [0, -0.42, 0.45][j],
        hw = [0.85, 0.28, 0.3][j],
        a = [0.2, 0.32, 0.3][j];
      R.ribbon(
        12,
        (t, s) => {
          const e = E + 1.1 * t,
            y = y0 - (y0 + sink) * t * t,
            l = o2 + (s ? 1 : -1) * hw * (1 + 0.3 * t);
          return [q.x + fx * e + rx * l, y, q.z + fz * e + rz * l];
        },
        fc[0],
        fc[1],
        fc[2],
        (t) => a * (0.6 + 0.4 * Math.sin(t * 13 - G.t * (8 + j) + j * 2.1 + ph)),
      );
    }
    // where it lands: spray, mist and spreading rings
    const bx = q.x + fx * (E + 1.1),
      bz = q.z + fz * (E + 1.1);
    for (let j = 0; j < 3; j++) {
      const k = G.t * (6 + j) + j * 2 + ph;
      R.sprite(
        bx + rx * Math.sin(k) * 0.4,
        -sink + 0.2 + 0.18 * Math.abs(Math.sin(k * 1.3)),
        bz + rz * Math.sin(k) * 0.4,
        0.6,
        fc[0],
        fc[1],
        fc[2],
        0.3,
      );
    }
    R.sprite(bx, -sink + 0.7, bz, 2.2, fc[0], fc[1], fc[2], 0.12);
    for (let j = 0; j < 2; j++) {
      const k = (G.t * 0.8 + j * 0.5 + ph) % 1,
        r = 0.4 + 1.8 * k;
      R.ring(bx, -sink + 0.02, bz, r, r + 0.14, fc[0], fc[1], fc[2], 0.35 * (1 - k));
    }
  }
  const sky = SEWER_SKY;
  for (const h of w.shafts) {
    let dx = cx - h.x,
      dz = cz - h.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 80) continue;
    // a beam facing the camera, narrow at the crack and wide on the floor
    dx /= d;
    dz /= d;
    const sh = 0.92 + 0.08 * Math.sin(G.t * 0.7 + h.x);
    for (const [wm, a] of [
      [1.7, 0.05],
      [0.9, 0.09],
    ])
      R.ribbon(
        10,
        (t, s) => {
          const y = lerp(h.top - 0.1, 0.05, t),
            l = (s ? 1 : -1) * h.r * wm * lerp(0.35, 1, t);
          return [h.x + dz * l, y, h.z - dx * l];
        },
        sky[0],
        sky[1],
        sky[2],
        (t) => a * sh * (t < 0.06 ? t / 0.06 : 1) * (0.7 + 0.3 * Math.sin(PI * t)),
      );
    R.flat(h.x, 0.04, h.z, h.r * 1.9, sky[0], sky[1], sky[2], 0.3 * sh);
    R.flat(h.x, 0.05, h.z, h.r * 0.9, sky[0], sky[1], sky[2], 0.25 * sh);
    R.sprite(h.x, h.top - 0.25, h.z, h.r * 1.2, sky[0], sky[1], sky[2], 0.35);
    // dust drifting down through it
    for (let j = 0; j < 8; j++) {
      const k = (G.t * 0.035 + j * 0.131 + h.x * 0.01) % 1;
      R.sprite(
        h.x + Math.sin(G.t * 0.3 + j * 2.1) * h.r * 0.5,
        h.top * (1 - k),
        h.z + Math.cos(G.t * 0.27 + j * 1.7) * h.r * 0.5,
        0.05,
        sky[0],
        sky[1],
        sky[2],
        0.9,
      );
    }
  }
}
// The player's shadow, on whatever is straight below them (supportAt): how a
// landing is judged, so in the air it fades and shrinks only a little, at most
// to 0.4 of its strength and two thirds of its size, SHADE_FAR m up and over
const SHADE_FAR = 8;
function drawShadow(p) {
  const y = supportAt(G.world, p.x, p.z, feetY(p)).y,
    k = sat((feetY(p) - y) / SHADE_FAR);
  R.blob(p.x, p.z, 0.8 * (1 - k / 3), 0.55 * (1 - 0.7 * (p.veilK || 0)) * (1 - 0.6 * k), 0, 1, y + 0.12);
}
// the Healer's force field: a sphere of light round the body, held while
// the guard is up and flashed by a block (0.6) or a parry (1). Additive
// rings and glints only, so the figure reads through it.
function drawField(p) {
  if (!(p.cls.counter && (p.state === "guard" || p.shieldFx > 0))) return;
  const k = Math.max(
      p.state === "guard" ? 0.45 * Math.min(1, p.guardT * 8) : 0,
      p.shieldFx,
    ),
    cy = bodyY(p) + 1.0,
    SR = 1.2,
    cc = p.cls.col,
    cm = R.cam;
  // the rim, always round to the eye
  R.ribbon(
    28,
    (u, side) => {
      const an = u * TAU,
        rr = SR + (side ? 0.025 : -0.025),
        ca = Math.cos(an) * rr,
        sa = Math.sin(an) * rr;
      return [
        p.x + cm.rx * ca + cm.ux * sa,
        cy + cm.ry * ca + cm.uy * sa,
        p.z + cm.rz * ca + cm.uz * sa,
      ];
    },
    cc[0],
    cc[1],
    cc[2],
    () => 0.5 * k,
  );
  // rings of latitude, and a slow soft shimmer on the skin
  for (let i = -2; i <= 2; i++) {
    const dy = i * 0.42,
      rr = Math.sqrt(SR * SR - dy * dy);
    R.ring(p.x, cy + dy, p.z, rr - 0.025, rr + 0.025, cc[0], cc[1], cc[2], (0.3 - Math.abs(i) * 0.05) * k);
  }
  for (let i = 0; i < 7; i++) {
    const an = G.t * 0.9 + i * 0.9,
      dy = Math.sin(G.t * 0.6 + i * 2.3) * 0.8,
      rr = Math.sqrt(SR * SR - dy * dy);
    R.sprite(p.x + Math.cos(an) * rr, cy + dy, p.z + Math.sin(an) * rr, 0.22, cc[0], cc[1], cc[2], 0.6 * k);
  }
  R.sprite(p.x, cy, p.z, SR * 1.15, cc[0], cc[1], cc[2], 0.12 * k);
}
function render() {
  const p = G.player,
    w = G.world;
  R.env.t = G.t;
  R.env.glow = darkMul();
  R.env.ambK = darkK(WARDEN2.dark.amb);
  buildLights();
  // a prop or a block between the camera and the player is thinned out (rendering.md)
  R.setSee(R.cam, { x: p.x, y: bodyY(p) + 1.1, z: p.z }, cam.thin);
  // the bad trip (07f_trip.js): the world and the rest warped by it, the
  // player and a mate drawn true, the enemies darker and larger on screen
  const tk = tripAmount(),
    th = tk > 0 ? tripHue(G.t) : 0;
  R.begin();
  // the skinned queue starts the frame empty (07j_skin.js), even after a frame
  // that threw before its flush
  SKIN.begin();
  R.trip(tk, th, 0);
  R.drawWorld(visiblePieces(w, R.cam.x, R.cam.z, p.x, p.z));
  // what of the world moves (07l_blocks.js)
  drawBlocks();
  drawPieces();
  drawRise();
  drawTowerLava();
  drawRopes();
  drawPadFx();
  R.trip(0, 0, 0);
  posePlayer(p);
  // the Healer's Stillness: the solid figure until it is half faded, then only
  // its shimmer (drawVeil), for which its matrices are still worked out
  const solid = !(p.veilK >= 0.5);
  // drawn rigged when it can be (07k_rig.js), else as its block figure
  rigDraw(p.fig, p, solid ? p.fig.rim : null, solid);
  // a co-op run's other player, with a marker over its head in its class's
  // colour; while it is away the marker is grey and it has no rim light
  if (NET && NET.mates)
    for (const m of NET.mates) {
      posePlayer(m);
      // a Healer mate in Stillness is drawn as the player's is: solid, then
      // only its shimmer (never nothing)
      if (m.veilK >= 0.5 && m.state !== "dead") rigDraw(m.fig, m, null, false);
      else rigDraw(m.fig, m, m.away ? null : m.fig.rim, true);
      if (m.state !== "dead") {
        R.blob(m.x, m.z, 0.8, 0.55 * (1 - 0.7 * (m.veilK || 0)));
        drawField(m);
        drawMendFx(m);
        drawVeil(m);
        if (m.wardK > 0) {
          const h = wardHome(m);
          m.wardAt = m.wardAt || { y: HEALER.wardY, aim: null, dash: 0 };
          m.wardAt.x = h.x;
          m.wardAt.z = h.z;
          drawWard(m, m.wardAt, m.wardK);
        }
      }
      const mc = m.away ? COOP_AWAY : m.cls.col;
      R.sprite(m.x, 2.45, m.z, 0.3, mc[0], mc[1], mc[2], m.away ? 0.6 : 1.4);
    }
  const cx = R.cam.x,
    cz = R.cam.z;
  // a hidden enemy is not drawn, unless it hides in plain sight (def.disguise:
  // the lurkcap, drawn as a cap), and then with no eyes, glow or shadow below.
  // One so hidden is drawn as the world's caps are under the trip: its hue
  // turned, never darker or larger, so the trip does not give it away.
  R.trip(tk, th, 0.45 * tk);
  // the stand-in crowd, a dev measuring switch (07k_rig.js): an upright
  // enemy, posed as ever, drawn as the stand-in body on its placed block root
  // (under the trip at the trip's scale, as tripDraw draws it), else as its
  // block figure. rigCrowdPick zeroes RIG_STAT every frame, the crowd on or off.
  const crowd = !!(DEV && DEV.crowd) && figsOn(),
    ens = G.enemies;
  for (const e of ens) e.vis = (!e.hidden || !!e.def.disguise) && Math.hypot(e.x - cx, e.z - cz) < 66;
  const cf = rigCrowdPick(crowd ? ens : null, R.cam);
  for (let i = 0; i < ens.length; i++) {
    const e = ens[i];
    if (!e.vis) continue;
    poseEnemy(e);
    // an enemy stands on its level (e.lv): every pose puts its root at e.y
    // over 0, and everything drawn from its nodes (eyes, glows) follows
    if (e.lv) e.fig.root.p[1] += e.lv;
    if (crowd && rigStandIn(e)) {
      const s = e.fig.root.s,
        s0 = s[0],
        s1 = s[1],
        s2 = s[2];
      if (tk > 0) s[0] = s[1] = s[2] = tripScale(e, tk) * e.fig.o.sc;
      R.placeNode(e.fig.root);
      const drawn = rigCrowd(e, e.fig.crowdN === cf, cf, i);
      s[0] = s0;
      s[1] = s1;
      s[2] = s2;
      if (drawn) continue;
    }
    if (e.hidden && tk > 0) {
      R.trip(tk, th, 0);
      tripDraw(e, 0);
      R.trip(tk, th, 0.45 * tk);
    } else tripDraw(e, tk);
  }
  tripGhostsStep(tk);
  drawTripGhosts(tk, th);
  R.trip(tk, th, 0);
  drawCaveIns();
  drawChunks();
  drawMines();
  drawRifts();
  drawHoles();
  drawClouds();
  drawShocks();
  drawSongs();
  drawSirenTell();
  drawWakes();
  drawGroveFx();
  drawMotherFx();
  drawMouths();
  drawDust();
  // ---- fx ----
  if (p.state !== "dead") {
    drawShadow(p);
    drawWading(p.x, p.z, p.yaw, p.walk, p.speed, feetY(p));
  }
  for (const e of G.enemies) {
    if (!e.vis || e.hidden) continue;
    const f = e.fig,
      sc = f.o.sc,
      lv = e.lv || 0;
    if (!e.dead) {
      R.blob(e.x, e.z, e.r * 1.7, 0.55, 0, 1, lv + 0.12);
      if (!e.def.dummy && e.state !== "fall")
        drawWading(e.x, e.z, e.yaw, e.walk, e.speed, lv + e.y);
    }
    if (e.dead && e.t > 0.6) continue;
    const ey = f.eye,
      pu = e.aware ? 1 : 0.45;
    for (const s of e.def.dummy ? [] : [-1, 1]) {
      const q = R.nodePos(f.headN, s * 0.075, 0.03, 0.15);
      R.sprite(q[0], q[1], q[2], 0.11 * sc, ey[0], ey[1], ey[2], 1.2 * pu * (1 + tk));
    }
    if (e.state === "wind") {
      const k = sat(e.t / (e.atk.wind * stageTempo(e))),
        q = f.weapon
          ? R.nodePos(f.weapon)
          : f.sac
            ? R.nodePos(f.sac)
            : R.nodePos(f.handR, 0, -0.2, 0);
      if (e.atk.unb)
        R.sprite(q[0], q[1], q[2], (0.5 + k * 1.1) * sc, 1, 0.1, 0.05, 0.9 * k);
      else
        R.sprite(
          q[0],
          q[1],
          q[2],
          (0.35 + k * 0.7) * sc,
          1,
          0.85,
          0.45,
          0.8 * k,
        );
      if (!e.atk.unb && k > 0.8)
        R.sprite(q[0], q[1], q[2], 1.6 * sc, 1, 0.95, 0.7, (k - 0.8) * 4);
    }
    if (e.state === "stagger") {
      const pu2 = 0.6 + 0.4 * Math.sin(G.t * 10);
      R.sprite(e.x, lv + e.def.top * 0.62, e.z, 1.5 * sc, 1, 0.6, 0.15, 0.5 * pu2);
      R.ring(e.x, lv + 0.15, e.z, e.r + 0.5, e.r + 0.9, 1, 0.6, 0.15, 0.9 * pu2);
    }
    if (f.core) {
      // in the boss's own light's colour, if it has one
      const q = R.nodePos(f.core),
        lc = e.def.light || [1, 0.25, 0.1];
      R.sprite(q[0], q[1], q[2], e.phase >= 2 ? 1.5 : 0.9, lc[0], lc[1], lc[2], 0.7);
    }
  }
  if (p.lock && !p.lock.dead) {
    const e = p.lock;
    R.ring(e.x, (e.lv || 0) + 0.14, e.z, e.r + 0.25, e.r + 0.5, 0.9, 0.95, 1, 0.7);
  }
  // weapon glints + buff auras
  // the grapple's line, from the hand to its target
  if (p.gLine > 0 && p.gT && p.fig.handR) {
    const h = R.nodePos(p.fig.handR, 0, -0.3, 0),
      tg = p.gT,
      ty = 1.1 * tg.fig.o.sc,
      a = Math.min(1, p.gLine * 6);
    R.ribbon(
      8,
      (u, side) => [
        lerp(h[0], tg.x, u),
        lerp(h[1], ty, u) + (side ? 0.025 : -0.025),
        lerp(h[2], tg.z, u),
      ],
      0.75,
      0.75,
      0.8,
      () => a,
    );
  }
  if (p.fig.root.vis && p.state !== "dead") {
    const cc = p.cls.col,
      by = bodyY(p);
    // a hidden figure's weapon tips do not glow
    if (solid) for (const [h, z] of p.fig.tips) {
      const q = R.nodePos(h, 0, -0.03, z);
      R.sprite(
        q[0],
        q[1],
        q[2],
        p.cls.ranged ? 0.3 : 0.16,
        cc[0],
        cc[1],
        cc[2],
        p.state === "attack" ? 1.1 : 0.4,
      );
    }
    if (p.buff === "berserk") {
      R.sprite(
        p.x,
        by + 1.1,
        p.z,
        1.5,
        1,
        0.35,
        0.1,
        0.35 + 0.15 * Math.sin(G.t * 14),
      );
      R.ring(p.x, by + 0.15, p.z, 0.7, 1.1, 1, 0.4, 0.12, 0.7);
    }
    if (p.buff === "fortress") {
      R.sprite(p.x, by + 1.1, p.z, 1.6, 1, 0.85, 0.45, 0.3);
      R.ring(p.x, by + 0.15, p.z, 0.9, 1.3, 1, 0.85, 0.45, 0.9);
      R.ring(p.x, by + 1.2, p.z, 0.95, 1.1, 1, 0.85, 0.45, 0.5);
    }
    drawField(p);
  }
  if (p.state !== "dead") drawMendFx(p);
  drawVeil(p);
  if (G.ward) drawWard(p, G.ward, sat((HEALER.wardT - G.ward.t) / HEALER.fadeT) * sat(G.ward.t / HEALER.fadeT));
  for (const q of G.pending) {
    if (!q.beam) continue;
    const k = 1 - q.t / 0.9,
      y = lerp(9, 0.5, k * k);
    for (let i = 0; i < 5; i++)
      R.sprite(
        q.x,
        q.lv + y + i * 0.7,
        q.z,
        1.1 - i * 0.18,
        q.c[0],
        q.c[1],
        q.c[2],
        1.2 - i * 0.2,
      );
  }
  for (const h of w.halos) {
    const d = Math.hypot(h.x - cx, h.z - cz);
    if (d > 64) continue;
    if (h.lamp) {
      // a lamp's glass and glow, dimming with its light when it stutters
      const fl = h.flick ? lampFlicker(h.ph, G.t) : 1;
      R.sprite(h.x, h.y, h.z, 0.24, h.c[0], h.c[1], h.c[2], 1.3 * fl);
      R.sprite(h.x, h.y, h.z, h.s, h.c[0], h.c[1], h.c[2], 0.32 * fl);
      continue;
    }
    // the glow's size goes with the halo's s, 1.9 for the usual 1.5 (a
    // sconce's in the hall is smaller)
    const fl = 0.85 + 0.15 * Math.sin(G.t * 2.2 + h.x);
    R.sprite(h.x, h.y, h.z, 1.9 * (h.s / 1.5), h.c[0], h.c[1], h.c[2], 0.5 * fl * darkMul());
  }
  drawSewerSet(w);
  for (const sh of w.shrines) {
    const fl = Math.sin(G.t * 11 + sh.x) * 0.5 + Math.sin(G.t * 17) * 0.5;
    if (sh.lit) {
      R.sprite(
        sh.x,
        1.45 + fl * 0.04,
        sh.z,
        0.75 + fl * 0.06,
        1,
        0.6,
        0.15,
        1.3,
      );
      R.sprite(sh.x, 1.75, sh.z, 0.4, 1, 0.85, 0.5, 1.2);
      R.sprite(sh.x, 1.5, sh.z, 2.6, 1, 0.5, 0.1, 0.22);
    } else {
      R.sprite(sh.x, 1.3, sh.z, 0.3 + fl * 0.03, 0.4, 0.6, 1, 0.8);
      R.ring(
        sh.x,
        0.15,
        sh.z,
        2.4,
        2.8,
        0.4,
        0.6,
        1,
        0.25 + 0.15 * Math.sin(G.t * 3),
      );
    }
  }
  if (w.hub) {
    // brazier and sconce flames, each from a tenth under its halo and sized
    // by its s (1.5 a brazier's), then the open portals
    for (const h of w.halos)
      for (let i = 0, k = h.s / 1.5; i < 4; i++) {
        const fl = Math.sin(G.t * (9 + i * 2.3) + h.x + i * 1.7);
        R.sprite(
          h.x + fl * 0.04 * k,
          h.y - 0.1 + (i * 0.17 + fl * 0.03) * k,
          h.z + Math.cos(G.t * 7 + i) * 0.04 * k,
          (0.36 - i * 0.065) * k,
          1,
          0.5 + i * 0.12,
          0.1 + i * 0.06,
          1.1,
        );
      }
    for (const q of w.portals.concat(w.doorways)) if (q.open) drawPortal(q);
  }
  if (G.gate) {
    const g = G.gate,
      k = sat(g.t / 1.2);
    for (let i = 0; i < 9; i++)
      R.sprite(
        g.x,
        0.3 + i * 0.45,
        g.z,
        (1.3 - i * 0.07) * k,
        0.4,
        0.9,
        1,
        0.5,
      );
    R.ring(g.x, 0.15, g.z, 1.2 * k, 1.9 * k, 0.4, 0.9, 1, 1);
    R.ring(
      g.x,
      0.15,
      g.z,
      2.4 * k,
      2.6 * k,
      0.4,
      0.9,
      1,
      0.5 + 0.3 * Math.sin(G.t * 4),
    );
  }
  for (const q of G.parts) {
    const k = q.t / q.life;
    R.sprite(
      q.x,
      q.y,
      q.z,
      q.size * (1 - k * 0.6),
      q.c[0],
      q.c[1],
      q.c[2],
      1.6 * (1 - k),
    );
  }
  for (const q of G.drips) R.sprite(q.x, q.y, q.z, 0.07, 0.7, 0.9, 0.85, 1.2);
  for (const g of G.ghosts) {
    const a = 0.7 * (1 - g.t / 0.35),
      c = g.c || CYAN;
    for (const y of [0.45, 1.0, 1.55])
      R.sprite(g.x, g.y + y, g.z, 0.55, c[0], c[1], c[2], a);
  }
  // plaques: an unlocked class glows in its colour, a live locked one faintly
  for (const q of G.world.plaques || []) {
    if (!q.cls) continue;
    const open = classOpen(q.cls),
      c = open ? CLASSES[q.cls].col : [0.7, 0.75, 0.85],
      k = open ? 0.55 + 0.1 * Math.sin(G.t * 2) : 0.18,
      f = portalFront(q, 0.14);
    R.sprite(f.x, PLAQUE_Y, f.z, 0.55, c[0], c[1], c[2], k);
    R.sprite(f.x, PLAQUE_Y, f.z, 1.4, c[0], c[1], c[2], k * 0.3);
  }
  for (const b of G.bombs) {
    // a blinking light, faster as it runs out
    const per = b.t > 1 ? 0.5 : 0.2,
      on = b.t % per < per * 0.5;
    R.sprite(b.x, b.y, b.z, 0.14, 0.3, 0.3, 0.32, 1);
    if (on) R.sprite(b.x, b.y + 0.05, b.z, 0.32, CRIMSON[0], CRIMSON[1], CRIMSON[2], 1.8);
  }
  for (const pr of G.projs) {
    const c = pr.c,
      k = pr.kind;
    if (k === "arrow" || k === "shard") {
      const n = pr.big ? 9 : 6;
      for (let i = 0; i < n; i++)
        R.sprite(
          pr.x - pr.vx * 0.004 * i,
          pr.y,
          pr.z - pr.vz * 0.004 * i,
          (pr.big ? 0.2 : 0.13) * (1 - i / (n + 2)),
          c[0],
          c[1],
          c[2],
          1.5 - i * 0.12,
        );
      continue;
    }
    if (k === "sticky") {
      R.sprite(pr.x, pr.y, pr.z, 0.16, c[0], c[1], c[2], 1.4);
      continue;
    }
    if (k === "plate") {
      drawPlate(pr);
      continue;
    }
    if (k === "ball") {
      drawBall(pr);
      continue;
    }
    if (k === "bullet") {
      // a thin bright streak
      for (let i = 0; i < 5; i++)
        R.sprite(
          pr.x - pr.vx * 0.003 * i,
          pr.y,
          pr.z - pr.vz * 0.003 * i,
          (pr.heavy ? 0.13 : 0.09) * (1 - i / 7),
          c[0],
          c[1],
          c[2],
          1.6 - i * 0.2,
        );
      continue;
    }
    if (k === "pellet") {
      R.sprite(pr.x, pr.y, pr.z, 0.1, 1, 0.8, 0.5, 1.6);
      R.sprite(pr.x - pr.vx * 0.006, pr.y, pr.z - pr.vz * 0.006, 0.07, c[0], c[1], c[2], 0.9);
      continue;
    }
    if (k === "wave") {
      const sp = Math.hypot(pr.vx, pr.vz),
        nx = -pr.vz / sp,
        nz = pr.vx / sp;
      for (let i = -3; i <= 3; i++)
        for (let j = 0; j < 3; j++)
          R.sprite(
            pr.x + nx * i * 0.32 - pr.vx * 0.012 * Math.abs(i),
            pr.y - 0.25 + j * 0.5,
            pr.z + nz * i * 0.32 - pr.vz * 0.012 * Math.abs(i),
            0.45 - j * 0.08,
            c[0],
            c[1],
            c[2],
            1.1 - j * 0.3,
          );
      continue;
    }
    const s =
      k === "orb"
        ? 0.6 + 0.08 * Math.sin(G.t * 30)
        : k === "spit"
          ? 0.42
          : k === "bolt"
            ? pr.big
              ? 0.42
              : 0.3
            : 0.26;
    R.sprite(pr.x, pr.y, pr.z, s, c[0], c[1], c[2], 1.6);
    if (k === "orb") R.sprite(pr.x, pr.y, pr.z, 1.3, c[0], c[1], c[2], 0.35);
    for (let i = 1; i <= 3; i++)
      R.sprite(
        pr.x - pr.vx * 0.012 * i,
        pr.y,
        pr.z - pr.vz * 0.012 * i,
        s * (1 - i * 0.2),
        c[0],
        c[1],
        c[2],
        0.9 - i * 0.22,
      );
  }
  for (const a of G.arcs) {
    const k = a.t / a.dur,
      fx = Math.sin(a.yaw),
      fz = Math.cos(a.yaw),
      rx = -fz,
      rz = fx,
      c = a.c;
    if (a.tear) {
      // the small tear the cut comes out of: a jagged upright slit
      const al = 1 - k;
      R.ribbon(
        8,
        (t, s) => {
          const j = (((t * 8) | 0) % 2 ? 1 : -1) * 0.07,
            wd = (s ? 1 : -1) * 0.05 * Math.sin(t * PI) + j;
          return [a.x + rx * wd, a.y - 0.7 + t * 1.6, a.z + rz * wd];
        },
        c[0],
        c[1],
        c[2],
        (t) => al * Math.sin(t * PI) * 1.8,
      );
      R.sprite(a.x, a.y + 0.1, a.z, 0.5, c[0], c[1], c[2], al * 0.6);
    }
    if (a.lance) {
      const head = Math.min(1, k * 2.6),
        tail = Math.max(0, k * 2.6 - 1.3);
      R.ribbon(
        6,
        (t, s) => {
          const d = lerp(0.4, a.len, lerp(tail, head, t)),
            wd = (s ? 1 : -1) * (a.wd || 0.26) * (1 - t * 0.7);
          return [a.x + fx * d + rx * wd, a.y, a.z + fz * d + rz * wd];
        },
        c[0],
        c[1],
        c[2],
        (t) => (1 - k * k) * (0.25 + 0.75 * t) * 1.7,
      );
    } else {
      const ct = Math.cos(a.tilt),
        st = Math.sin(a.tilt),
        head = Math.min(1, k * 2.3),
        tail = Math.max(0, k * 2.3 - 1.0);
      R.ribbon(
        16,
        (t, s) => {
          const th = lerp(a.a0, a.a1, lerp(tail, head, t)),
            rr = s ? a.r1 : a.r0,
            co = Math.cos(th) * rr,
            sn = Math.sin(th) * rr;
          return [
            a.x + fx * co + rx * ct * sn,
            a.y + st * sn,
            a.z + fz * co + rz * ct * sn,
          ];
        },
        c[0],
        c[1],
        c[2],
        (t) => (1 - k * k) * (0.1 + 0.9 * t) * 1.7,
      );
    }
  }
  for (const r of G.rings) {
    const k = r.t / r.dur,
      c = r.c,
      lv = r.y || 0;
    if (r.kind === "warn") {
      R.ring(
        r.x,
        lv + 0.16,
        r.z,
        r.r - 0.5,
        r.r,
        c[0],
        c[1],
        c[2],
        0.6 + 0.4 * Math.sin(G.t * 30),
      );
      R.ring(r.x, lv + 0.15, r.z, 0, r.r * k, c[0], c[1], c[2], 0.22);
    } else if (r.kind === "ripple") {
      // a ring spreading on the water's face
      const rr = r.r * (0.15 + 0.85 * k);
      R.ring(r.x, r.y + 0.03, r.z, rr - 0.05, rr, c[0], c[1], c[2], 0.6 * (1 - k));
    } else {
      const rr = r.r * (0.2 + 0.8 * k);
      R.ring(r.x, lv + 0.2, r.z, rr - 1.2, rr, c[0], c[1], c[2], 1.4 * (1 - k));
    }
  }
  // an aftershock, at the radius wavesUpdate judges, o.band deep
  for (const w of G.waves) {
    const o = w.o,
      rr = waveR(w);
    if (rr > 0) R.ring(w.x, 0.2, w.z, Math.max(0, rr - o.band / 2), rr + o.band / 2, RED[0], RED[1], RED[2], 1.4);
  }
  // the frame's skinned figures (07j_skin.js), after every solid draw
  SKIN.flush();
  // the hall's and the library's labels, in the scene (08_hud.js)
  HUD.drawLabels();
  R.end();
}
