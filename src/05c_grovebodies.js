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

// ---- the wailcap ----
// A squat mushroom with a broad violet cap over glowing pink gills, unlike
// the scenery caps' blue-green (GROVE_GLOW), and a dark mouth low on its
// stem that gapes as it screams. The cap swells and the glow pulses through
// the wind-up (wailWinding); after a scream it shudders.
function makeWailcapFig() {
  const stemc = C_(0xb7a3b8),
    capc = C_(0x7a3470),
    gill = C_(0xff6ad5),
    spot = C_(0xf3cdea),
    dark = C_(0x2a1026);
  const f = { o: { sc: 1 }, root: new Nd() };
  f.body = f.root.add(new Nd());
  f.body.add(part("cyl", stemc, 0.36, 0.95, 0.36, 0, 0.47, 0));
  f.body.add(part("sph", stemc, 0.5, 0.22, 0.5, 0, 0.05, 0));
  f.cap = f.body.add(new Nd());
  f.cap.p = [0, 0.95, 0];
  f.cap.add(part("sph", capc, 1.2, 0.52, 1.2, 0, 0.12, 0));
  f.cap.add(part("sph", gill, 1.1, 0.12, 1.1, 0, -0.04, 0)).em = [0.55, 0.12, 0.42];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.3 + 0.2,
      rr = 0.18 + (i % 3) * 0.13;
    f.cap.add(part("sph", spot, 0.13, 0.06, 0.13, Math.sin(a) * rr, 0.36 - rr * 0.22, Math.cos(a) * rr)).em = [0.12, 0.04, 0.1];
  }
  // the mouth: a dark gape with a glowing rim, opened by its scale
  f.mouth = f.body.add(new Nd());
  f.mouth.p = [0, 0.52, 0.17];
  f.mouth.add(part("sph", dark, 0.2, 0.16, 0.08, 0, 0, 0));
  f.mouth.add(part("sph", gill, 0.24, 0.2, 0.05, 0, 0, -0.015)).em = [0.4, 0.08, 0.3];
  f.headN = f.body.add(new Nd());
  f.headN.p = [0, 0.66, 0.05];
  f.weapon = f.mouth;
  f.rim = [0.3, 0.12, 0.28];
  f.eye = [1, 0.45, 0.85];
  return finishFigure(f);
}
EFIG.wailcap = makeWailcapFig;
function poseWailcap(e) {
  const f = e.fig,
    t = G.t + e.ph,
    wind = wailWinding(e) ? sat(e.wailT / WAIL.wind) : 0,
    since = e.wailAt === undefined ? 9 : G.t - e.wailAt,
    shout = since < 0.8 ? 1 - since / 0.8 : 0,
    dead = e.state === "dead";
  let sw = 1 + 0.02 * Math.sin(t * 1.3),
    roll = 0,
    glow = 0.04,
    mouth = 0.4;
  if (wind > 0) {
    // swelling, and a pulse that quickens as it comes
    const pu = 0.5 + 0.5 * Math.sin(G.t * (8 + 18 * wind));
    sw *= 1 + 0.22 * smooth(wind);
    glow += (0.25 + 0.45 * pu) * wind;
    mouth = 0.4 + 0.6 * wind;
  }
  if (shout > 0) {
    roll = Math.sin(G.t * 40) * 0.08 * shout;
    glow += 0.6 * shout;
    mouth = Math.max(mouth, 1.6 * shout);
  }
  if (e.state === "hit" || e.state === "recoil") roll = 0.2 * (1 - sat(e.t / 0.32));
  if (e.state === "stagger") roll = Math.sin(G.t * 5) * 0.15;
  let sink = 0,
    squash = 1;
  if (dead) {
    const k = smooth(sat(e.t / 0.8));
    sink = 0.3 * k;
    squash = 1 - 0.55 * k;
    glow = 0;
    mouth = 0.2;
  }
  f.root.p[0] = e.x;
  f.root.p[1] = -sink;
  f.root.p[2] = e.z;
  f.root.r[1] = e.yaw;
  f.root.r[2] = roll;
  f.body.s = [1, squash, 1];
  f.cap.s = [sw, sw * (dead ? 0.7 : 1), sw];
  f.mouth.s = [1, mouth, 1];
  setEm(f, glow * 1.1 + e.flash * 0.9, glow * 0.25 + e.flash * 0.85, glow * 0.8 + e.flash * 0.7);
}
EPOSE.wailcap = { pose: poseWailcap };

// ---- the lurkcap ----
// While hidden it is a glowing cap like the scenery's (GROVE_GLOW, its stem
// GROVE_STEM), a little larger than most, still and with its tendrils
// drawn in. Shown, it rears, two pale eyes open under its rim and three
// tendrils lash out from under it, sweeping the front.
const LURK_SEG = [0.55, 0.5];
function makeLurkcapFig() {
  const g = GROVE_GLOW[1],
    stemc = GROVE_STEM,
    capc = [g.c[0] * 0.62, g.c[1] * 0.62, g.c[2] * 0.62],
    tend = C_(0x3c4a44),
    tip = C_(0x9fd8c8);
  const f = { o: { sc: 1 }, root: new Nd(), tend: [] };
  f.body = f.root.add(new Nd());
  f.body.add(part("cyl", stemc, 0.24, 0.8, 0.24, 0, 0.4, 0)).em = [g.c[0] * 0.12, g.c[1] * 0.12, g.c[2] * 0.12];
  f.cap = f.body.add(new Nd());
  f.cap.p = [0, 0.8, 0];
  f.cap.add(part("sph", capc, 1.05, 0.48, 1.05, 0, 0.08, 0)).em = [capc[0] * 0.45 * g.g, capc[1] * 0.45 * g.g, capc[2] * 0.45 * g.g];
  f.cap.add(part("sph", g.c, 0.96, 0.1, 0.96, 0, -0.05, 0)).em = [g.c[0] * 0.8, g.c[1] * 0.8, g.c[2] * 0.8];
  for (let i = 0; i < 3; i++) {
    const base = f.body.add(new Nd()),
      a = (i - 1) * 0.6;
    base.p = [Math.sin(a) * 0.12, 0.7, Math.cos(a) * 0.12];
    base.a0 = a;
    let par = base;
    const segs = [];
    for (let j = 0; j < LURK_SEG.length; j++) {
      const L = LURK_SEG[j],
        W = 0.08 - j * 0.025,
        sg = par.add(new Nd());
      sg.p = [0, 0, j ? LURK_SEG[j - 1] : 0];
      sg.add(part("box", tend, W, W, L, 0, 0, L / 2));
      if (j === LURK_SEG.length - 1) sg.add(part("cone", tip, W, 0.18, W, 0, 0, L + 0.06)).r[0] = PI / 2;
      segs.push(sg);
      par = sg;
    }
    f.tend.push({ base, segs });
  }
  f.headN = f.body.add(new Nd());
  f.headN.p = [0, 0.62, 0.02];
  f.weapon = f.tend[1].segs[1];
  f.rim = [0.08, 0.16, 0.16];
  f.eye = [0.85, 1, 0.9];
  return finishFigure(f);
}
EFIG.lurkcap = makeLurkcapFig;
function poseLurkcap(e) {
  const f = e.fig,
    t = G.t + e.ph,
    shown = !e.hidden,
    dead = e.state === "dead",
    a = e.atk;
  let rear = 0,
    sweep = 0,
    out = shown ? 0.35 : 0,
    glow = 0,
    roll = 0;
  if (shown && !dead) {
    rear = 0.15;
    if (e.state === "wind" && a) {
      const k = smooth(sat(e.t / a.wind));
      rear = 0.15 + 0.3 * k;
      out = 0.35 + 0.45 * k;
      sweep = -0.9 * k;
      glow = 0.25 * k;
    } else if (e.state === "act" && a) {
      // each strike sweeps the other way
      const k = smooth(sat(e.t / a.act)),
        s = e.lashN % 2 ? 1 : -1;
      rear = 0.35;
      out = 1;
      sweep = s * lerp(-0.9, 0.9, k);
      glow = 0.2;
    } else if (e.state === "rec" && a) {
      const k = smooth(sat(e.t / a.rec));
      rear = lerp(0.35, 0.15, k);
      out = lerp(1, 0.35, k);
      sweep = (e.lashN % 2 ? 0.9 : -0.9) * (1 - k);
    } else if (e.state === "hit" || e.state === "recoil") roll = 0.25 * (1 - sat(e.t / 0.32));
    else if (e.state === "stagger") roll = Math.sin(G.t * 5) * 0.18;
  }
  let sink = 0;
  if (dead) {
    const k = smooth(sat(e.t / 0.7));
    sink = 0.35 * k;
    roll = 0.5 * k;
  }
  f.root.p[0] = e.x;
  f.root.p[1] = -sink;
  f.root.p[2] = e.z;
  f.root.r[1] = e.yaw;
  f.root.r[2] = roll;
  f.cap.r[0] = -rear;
  for (let i = 0; i < f.tend.length; i++) {
    const { base, segs } = f.tend[i],
      w = Math.sin(t * 2.6 + i * 1.9);
    base.vis = shown;
    base.r[1] = base.a0 * (0.6 + 0.4 * out) + sweep;
    base.r[0] = lerp(1.3, -0.15, out) + 0.12 * w * (shown ? 1 : 0);
    segs[0].s = segs[1].s = [1, 1, Math.max(0.2, out)];
    segs[1].p[2] = LURK_SEG[0] * Math.max(0.2, out);
    segs[1].r[0] = 0.25 + 0.25 * w;
  }
  setEm(f, glow * 0.6 + e.flash * 0.9, glow * 0.2 + e.flash * 0.85, glow * 0.7 + e.flash * 0.7);
}
EPOSE.lurkcap = { pose: poseLurkcap };

// ---- the overgrown husk, brute and spitter ----
// The cave's bodies (makeEnemyFig, which builds them for these types as none
// is in EFIG) greyed toward moss, with a cluster of small glowing caps on
// the back and moss on the shoulders. While one clings on (e.clingT), it
// sags and its caps glow bright (07d adds a glow over it).
const OVER_MOSS = hexc(0x50683c);
function makeOvergrownFig(type) {
  const f = makeEnemyFig(type),
    o = f.o,
    moss = OVER_MOSS;
  for (const n of f.meshes) if (n !== f.sac) n.col = [lerp(n.col[0], moss[0], 0.4), lerp(n.col[1], moss[1], 0.4), lerp(n.col[2], moss[2], 0.4)];
  f.growth = [];
  const back = -o.d / 2,
    k = 4 + (type === "brute" ? 2 : 0);
  for (let i = 0; i < k; i++) {
    const g = GROVE_GLOW[i % GROVE_GLOW.length],
      r = 0.09 + 0.05 * ((i * 7) % 3),
      x = (((i * 5) % k) / (k - 1) - 0.5) * o.w * 0.8,
      y = o.th * (0.35 + 0.55 * (((i * 3) % k) / (k - 1))),
      n = f.chest.add(new Nd());
    n.p = [x, y, back - 0.02];
    n.r = [-1.1 + 0.25 * (i % 2), 0, 0.3 * (x / o.w)];
    n.add(part("cyl", GROVE_STEM, r * 0.35, r * 1.4, r * 0.35, 0, r * 0.7, 0));
    const head = n.add(part("sph", [g.c[0] * 0.6, g.c[1] * 0.6, g.c[2] * 0.6], r * 2, r * 0.9, r * 2, 0, r * 1.45, 0));
    head.em1 = [g.c[0] * 0.35 * g.g, g.c[1] * 0.35 * g.g, g.c[2] * 0.35 * g.g];
    head.em = head.em1.slice();
    f.growth.push(head);
  }
  for (const s of [-1, 1]) f.chest.add(part("sph", moss, o.aw * 2.6, o.aw * 1.1, o.d * 0.9, s * (o.w / 2), o.th * 0.97, 0));
  f.headN.add(part("sph", moss, o.hs * 1.05, o.hs * 0.35, o.hs * 1.05, 0, o.hs * 0.5, -o.hs * 0.1));
  return finishFigure(f);
}
EFIG.ohusk = () => makeOvergrownFig("husk");
EFIG.obrute = () => makeOvergrownFig("brute");
EFIG.ospit = () => makeOvergrownFig("spit");
// How far a clinging one sags and glows: up over 0.15 s, held, and down over
// the last 0.3 s of its clingT.
function clingK(e) {
  if (!(e.clingT > 0) || e.dead) return 0;
  return smooth(Math.min(1, (1.5 - e.clingT) / 0.15, e.clingT / 0.3));
}
// the shared pose, then the sag and the caps' glow (before poseEnemy's setEm,
// which adds onto each mesh's em0)
function poseOvergrown(e) {
  const f = e.fig,
    k = clingK(e);
  const pu = 1 + 4 * k * (0.75 + 0.25 * Math.sin(G.t * 9));
  for (const g of f.growth) g.em0 = [g.em1[0] * pu, g.em1[1] * pu, g.em1[2] * pu];
  if (!k) return;
  f.chest.r[0] += 0.55 * k;
  f.headN.r[0] += 0.45 * k;
  f.armR.r[0] = lerp(f.armR.r[0], 0.15, k);
  f.armL.r[0] = lerp(f.armL.r[0], 0.15, k);
  f.root.p[1] -= 0.12 * f.o.sc * k;
}
EPOSE.ohusk = EPOSE.obrute = EPOSE.ospit = { after: poseOvergrown };
