// ---- bodies and poses for Glowcap Grove's enemies ----
// As 05b_dbodies.js: EFIG.<type> builds the figure, EPOSE.<type>.pose poses
// it in place of poseEnemy's body.

// ---- the spore puffer ----
// A fat sac on stubby legs under a broad cap, its gills and the vent on its
// front glowing a sickly yellow-green (not the scenery caps' blue-green). The
// chest's origin is the middle of the sac, so scaling the chest swells it.
function makePufferFig() {
  const sac = C_(0x8a7468),
    cap = C_(0x5b3d52),
    spot = C_(0xd9cfae),
    gill = C_(0xb8c45a),
    dark = C_(0x3a2a30);
  const f = makeFigure({
    sc: 1,
    leg: 0.35,
    w: 1.0,
    th: 0.9,
    d: 1.0,
    hs: 0.2,
    aw: 0.11,
    al: 0.3,
    lw: 0.15,
    body: sac,
    trim: dark,
    skin: C_(0xa08a7a),
    limb: C_(0x6e5a52),
    headPrim: "sph",
  });
  const slab = f.chest.ch.find((n) => n !== f.torso && n.prim === "box");
  if (slab) f.chest.ch.splice(f.chest.ch.indexOf(slab), 1);
  // the sac's middle 0.85 m up; the legs reach down from its underside
  f.hips.p[1] = 0.85;
  f.torso.prim = "sph";
  f.torso.s = [1.15, 1.0, 1.1];
  f.torso.p = [0, 0, 0];
  f.legR.p = [-0.25, -0.5, 0];
  f.legL.p = [0.25, -0.5, 0];
  f.armR.p = [-0.56, 0, 0.1];
  f.armL.p = [0.56, 0, 0.1];
  // the cap: a broad dome over glowing gills, with pale spots
  f.cap = f.chest.add(new Nd());
  f.cap.p = [0, 0.42, -0.02];
  f.cap.add(part("sph", cap, 1.4, 0.5, 1.35, 0, 0.12, 0));
  f.cap.add(part("sph", gill, 1.3, 0.12, 1.25, 0, -0.02, 0)).em = [0.25, 0.3, 0.05];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + 0.3,
      rr = 0.2 + (i % 3) * 0.14;
    f.cap.add(part("sph", spot, 0.16, 0.07, 0.16, Math.sin(a) * rr, 0.33 - rr * 0.18, Math.cos(a) * rr));
  }
  // a blind little head low on the front, and the vent under it
  f.headN.p = [0, 0.18, 0.5];
  f.head.s = [0.24, 0.2, 0.18];
  f.weapon = f.chest.add(new Nd());
  f.weapon.p = [0, -0.08, 0.56];
  f.weapon.add(part("sph", dark, 0.26, 0.2, 0.12, 0, 0, 0));
  f.weapon.add(part("sph", gill, 0.14, 0.1, 0.08, 0, 0, 0.03)).em = [0.4, 0.45, 0.08];
  // pores over the sac, set on its surface
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.5,
      el = ((i * 4) % 7) / 7 - 0.55,
      n = f.chest.add(part("sph", dark, 0.1, 0.1, 0.03, Math.sin(a) * Math.cos(el) * 0.56, Math.sin(el) * 0.48, Math.cos(a) * Math.cos(el) * 0.54));
    n.r = [-el, a, 0];
  }
  f.rim = [0.22, 0.18, 0.12];
  f.eye = [0.85, 0.95, 0.3];
  return finishFigure(f);
}
EFIG.puffer = makePufferFig;
// A slow waddle and a slow breath; the wind-up swells it and lights its
// gills, the spray squeezes it and throws it forward, the recovery fills it
// again. A death sags it flat.
function posePuffer(e) {
  const f = e.fig,
    d = e.def,
    mv = sat(e.speed / d.speed);
  let sw = 1 + 0.03 * Math.sin(G.t * 2.2 + e.ph),
    pitch = 0.08 * mv,
    roll = Math.sin(e.walk * 0.5) * 0.06 * mv,
    glow = 0.05,
    sink = 0;
  switch (e.state) {
    case "wind": {
      const k = smooth(sat(e.t / e.atk.wind));
      sw *= 1 + 0.38 * k;
      pitch = -0.22 * k;
      glow += 0.55 * k;
      break;
    }
    case "act": {
      const k = smooth(sat(e.t / e.atk.act));
      sw *= lerp(1.38, 0.82, k);
      pitch = lerp(-0.1, 0.32, k);
      glow += 0.6 * (1 - k);
      break;
    }
    case "rec": {
      const k = smooth(sat(e.t / e.atk.rec));
      sw *= lerp(0.82, 1, k);
      pitch = lerp(0.32, 0, k);
      break;
    }
    case "hit":
    case "recoil": {
      const k = 1 - sat(e.t / 0.32);
      sw *= 1 - 0.14 * k;
      roll = 0.25 * k;
      break;
    }
    case "stagger":
      roll = Math.sin(G.t * 5) * 0.2;
      glow += 0.2 + 0.15 * Math.sin(G.t * 10);
      break;
    case "dead": {
      const k = smooth(sat(e.t / 0.6));
      sw *= lerp(1, 0.55, k);
      sink = 0.45 * k;
      roll = 0.3 * k;
      break;
    }
  }
  f.root.p[0] = e.x;
  f.root.p[1] = e.y - sink;
  f.root.p[2] = e.z;
  f.root.r[0] = 0;
  f.root.r[1] = e.yaw;
  f.root.r[2] = roll;
  f.chest.r[0] = pitch;
  f.chest.s = [sw, sw, sw];
  const st = Math.sin(e.walk * 2) * 0.5 * mv;
  f.legR.r[0] = st;
  f.legL.r[0] = -st;
  f.armR.r[0] = f.armL.r[0] = -0.2;
  f.armR.r[2] = -0.35;
  f.armL.r[2] = 0.35;
  setEm(f, glow * 0.8 + e.flash * 0.7, glow + e.flash * 0.7, glow * 0.15 + e.flash * 0.5);
}
EPOSE.puffer = { pose: posePuffer };

// ---- the root crawler ----
// A gnarled knot of root with tendrils round it and two pale eyes on its
// front. Under the floor it is not drawn (07d draws its ripple). It comes up
// out of the moss; snaring, its three front tendrils run along the floor to
// the player's feet and curl up round them, the rest writhe.
const CRAWL_SEG = [0.42, 0.36, 0.3],
  CRAWL_N = 7;
function makeCrawlerFig() {
  const bark = C_(0x5a4632),
    dark = C_(0x2e241b),
    pale = C_(0xc9b98f),
    moss = C_(0x4f6b3a);
  const f = { o: { sc: 1 }, root: new Nd(), tend: [] };
  f.body = f.root.add(new Nd());
  f.body.add(part("sph", bark, 0.85, 0.55, 0.8, 0, 0.18, 0));
  f.body.add(part("sph", dark, 0.6, 0.4, 0.62, 0.12, 0.34, -0.1));
  f.body.add(part("sph", moss, 0.5, 0.18, 0.45, -0.15, 0.42, -0.12));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4;
    f.body.add(part("cone", bark, 0.16, 0.34, 0.16, Math.sin(a) * 0.3, 0.38, Math.cos(a) * 0.28)).r = [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5];
  }
  // the tendrils: three straight ahead (index 0 to 2), the rest round it
  for (let i = 0; i < CRAWL_N; i++) {
    const base = f.body.add(new Nd()),
      a = i < 3 ? (i - 1) * 0.35 : PI * 0.45 + ((i - 3) / (CRAWL_N - 3)) * PI * 1.1;
    base.p = [Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.3];
    base.a0 = a;
    let par = base;
    const segs = [];
    for (let j = 0; j < CRAWL_SEG.length; j++) {
      const L = CRAWL_SEG[j],
        W = 0.1 - j * 0.022,
        sg = par.add(new Nd());
      sg.p = [0, 0, j ? CRAWL_SEG[j - 1] : 0];
      sg.add(part("box", j ? bark : dark, W, W, L, 0, 0, L / 2));
      if (j === CRAWL_SEG.length - 1) sg.add(part("cone", pale, W * 0.9, 0.16, W * 0.9, 0, 0, L + 0.05)).r[0] = PI / 2;
      segs.push(sg);
      par = sg;
    }
    f.tend.push({ base, segs });
  }
  f.headN = f.body.add(new Nd());
  f.headN.p = [0, 0.36, 0.34];
  f.weapon = f.body.add(new Nd());
  f.weapon.p = [0, 0.2, 0.4];
  f.rim = [0.14, 0.12, 0.08];
  f.eye = [0.95, 0.9, 0.55];
  return finishFigure(f);
}
EFIG.crawler = makeCrawlerFig;
// How far up it is: 0 under the moss, 1 up, over CRAWL_RISE s from when it
// surfaced (e.upAt, game time), and back down over a second once dead.
const CRAWL_RISE = 0.2;
function poseCrawler(e) {
  const f = e.fig,
    p = G.player,
    dead = e.state === "dead",
    up = smooth(sat((G.t - (e.upAt === undefined ? -9 : e.upAt)) / CRAWL_RISE)) * (dead ? 1 - sat(e.t / 1.2) : 1),
    snare = e.cw === "snare" && !dead,
    dP = Math.hypot(p.x - e.x, p.z - e.z),
    t = G.t + e.ph;
  let glow = 0.05,
    roll = 0;
  if (e.state === "hit" || e.state === "recoil") roll = 0.25 * (1 - sat(e.t / 0.32));
  if (e.state === "stagger") {
    roll = Math.sin(G.t * 5) * 0.2;
    glow += 0.2;
  }
  f.root.p[0] = e.x;
  f.root.p[1] = 0;
  f.root.p[2] = e.z;
  f.root.r[1] = e.yaw;
  f.root.r[2] = roll;
  f.body.p[1] = lerp(-0.75, 0, up) + Math.sin(t * 1.7) * 0.03;
  for (let i = 0; i < f.tend.length; i++) {
    const { base, segs } = f.tend[i],
      w = Math.sin(t * 2.3 + i * 1.7);
    base.r[1] = base.a0;
    if (snare && i < 3) {
      // along the floor to the player's feet, then up and round them
      const reach = clamp((dP - 0.45) / (CRAWL_SEG[0] + CRAWL_SEG[1]), 0.5, 1.3);
      base.r[1] = (i - 1) * 0.22;
      base.r[0] = 0.12;
      segs[0].s = segs[1].s = [1, 1, reach];
      segs[1].p[2] = CRAWL_SEG[0] * reach;
      segs[2].p[2] = CRAWL_SEG[1] * reach;
      segs[0].r[0] = -0.05;
      segs[1].r[0] = 0.0;
      segs[2].r[0] = -1.4 + 0.15 * w;
      segs[2].r[1] = (1 - i) * 0.8;
    } else {
      segs[0].s = segs[1].s = [1, 1, 1];
      segs[1].p[2] = CRAWL_SEG[0];
      segs[2].p[2] = CRAWL_SEG[1];
      // up out of the floor and writhing; drooping as it dies
      base.r[0] = dead ? 0.3 : lerp(0.4, -0.55, up) + 0.15 * w;
      segs[0].r[0] = 0.2 + 0.2 * Math.sin(t * 3.1 + i);
      segs[1].r[0] = 0.35 + 0.25 * Math.sin(t * 2.7 + i * 2);
      segs[2].r[0] = 0.4 + 0.3 * w;
      segs[2].r[1] = 0;
    }
  }
  setEm(f, glow + e.flash * 0.9, glow + e.flash * 0.85, glow * 0.6 + e.flash * 0.7);
}
EPOSE.crawler = { pose: poseCrawler };
