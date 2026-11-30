// ---- the Pale Mother's body and pose ----
// As 05c_grovebodies.js: EFIG.mother builds the figure, EPOSE.mother.pose
// poses it in place of poseEnemy's body. Her table and hooks are in
// 06h_mother.js.

// A great pale fungus, about 4.2 m tall, built at half size and drawn at
// twice it (o.sc 2, on the root as makeFigure does). A bulb in the floor
// with roots spreading from it, a thick stalk, a pale bell cap with a skirt
// of gills hanging from its rim and glowing veins running down it from the
// vent at its crown (the weapon, where a wind-up glows). Two pale eyes and a
// glowing knot (the core) on the stalk's front, under the gills. The upper
// node (stalk and cap) pivots at the floor, so she rears and sags whole; the
// cap node pivots at the stalk's top, so a burst's wind-up swells the cap.
// Veins are listed in f.veins and glow in her light's colour (EPOSE).
function makeMotherFig() {
  const cap = C_(0xe2dccd),
    crown = C_(0xd2c9b6),
    gill = C_(0x9a8580),
    stalk = C_(0xcfc6b2),
    bulb = C_(0xb9ae98),
    root = C_(0x4d3d2f),
    vein = C_(0x5fae98),
    dark = C_(0x2a2a26);
  const f = { o: { sc: 2 } };
  f.root = new Nd();
  f.root.s = [2, 2, 2];
  f.veins = [];
  const veinPart = (n, ...a) => {
    const v = n.add(part("sph", vein, ...a));
    v.em = [0.05, 0.14, 0.11];
    f.veins.push(v);
    return v;
  };
  // the roots, each on its own node so the sweep can lift and lash it
  f.roots = [];
  for (let i = 0; i < 9; i++) {
    const n = f.root.add(new Nd()),
      a = i * 0.7 + 0.3 + Math.sin(i * 3.1) * 0.2,
      len = 1.0 + ((i * 5) % 3) * 0.22;
    n.p = [0, 0.08, 0];
    n.r = [0, a, 0];
    n.a0 = a;
    // a cone lying along +Z, thick at the bulb, its tip dipping into the floor
    const c = n.add(part("cone", root, 0.5, len, 0.3, 0, 0, 0.4 + len / 2));
    c.r = [PI / 2 + 0.1, 0, 0];
    f.roots.push(n);
  }
  f.root.add(part("sph", bulb, 1.5, 0.5, 1.5, 0, 0.1, 0));
  // stalk, cap and all above the floor
  const up = (f.upper = f.root.add(new Nd()));
  up.add(part("cyl", stalk, 0.95, 1.05, 0.95, 0, 0.525, 0));
  up.add(part("cyl", stalk, 0.86, 0.22, 0.86, 0, 1.02, 0));
  // pale veins up the stalk's sides
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.78,
      v = veinPart(up, 0.07, 0.8, 0.05, Math.sin(a) * 0.47, 0.55, Math.cos(a) * 0.47);
    v.r = [0, a, 0];
  }
  // the core: a glowing knot on the stalk's front, and the eyes above it
  f.core = up.add(part("sph", vein, 0.3, 0.38, 0.16, 0, 0.5, 0.45));
  f.core.em = [0.1, 0.3, 0.24];
  f.veins.push(f.core);
  f.headN = up.add(new Nd());
  f.headN.p = [0, 0.74, 0.33];
  f.headN.add(part("sph", dark, 0.3, 0.14, 0.1, 0, 0.03, 0.14));
  // the cap, pivoting at the stalk's top
  const c = (f.cap = up.add(new Nd()));
  c.p = [0, 1.1, 0];
  // the skirt of gills hanging from under the rim, flared out a little
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU,
      h = 0.16 + ((i * 7) % 5) * 0.035,
      s = c.add(part("box", gill, 0.17, h, 0.03, Math.sin(a) * 1.02, -h / 2, Math.cos(a) * 1.02));
    s.r = [-0.2, a, 0];
    s.em = [0.02, 0.05, 0.04];
  }
  // the bell: a dome, a lip round its rim and a knob at its crown
  // the dome's radius, half its height and its middle's height on the cap
  const DR = 1.2,
    DH = 0.62,
    DY = 0.38;
  c.add(part("sph", cap, DR * 2, DH * 2, DR * 2, 0, DY, 0));
  c.add(part("cyl", crown, 2.32, 0.08, 2.32, 0, 0.02, 0));
  c.add(part("sph", crown, 0.6, 0.24, 0.6, 0, DY + DH - 0.02, 0));
  // veins from the crown down the dome to the rim, in pieces laid along
  // its curve just over the surface
  const domeY = (r) => DY + DH * Math.sqrt(Math.max(0, 1 - (r / DR) ** 2)) + 0.015,
    RS = [0.08, 0.42, 0.72, 0.95, 1.1, 1.2];
  for (let i = 0; i < 9; i++) {
    const n = c.add(new Nd());
    n.r = [0, (i / 9) * TAU + 0.2, 0];
    for (let j = 0; j < RS.length - 1; j++) {
      const r0 = RS[j],
        r1 = RS[j + 1],
        y0 = domeY(r0),
        y1 = domeY(r1);
      veinPart(n, 0.07, 0.06, Math.hypot(r1 - r0, y1 - y0) + 0.04, 0, (y0 + y1) / 2, (r0 + r1) / 2).r = [Math.atan2(y0 - y1, r1 - r0), 0, 0];
    }
  }
  // the vent at the crown: a dark ring round a glowing pore
  f.weapon = c.add(new Nd());
  f.weapon.p = [0, DY + DH + 0.08, 0];
  f.weapon.add(part("cyl", dark, 0.36, 0.05, 0.36, 0, 0, 0));
  veinPart(f.weapon, 0.22, 0.1, 0.22, 0, 0.02, 0).em = [0.1, 0.3, 0.24];
  f.rim = [0.22, 0.3, 0.27];
  f.eye = [0.65, 1, 0.88];
  return finishFigure(f);
}
EFIG.mother = makeMotherFig;
// A slow breath. A burst's wind-up swells the cap and leans her back, its
// act squeezes the cap and throws it forward, the recovery fills it again.
// A sweep's wind-up shudders her and lifts her roots; its act lashes them
// round. Raising her growths or her root lanes she shudders all over; the
// swallow's wind-up leans her toward the player, and while she holds them she
// swells slowly. Her roar rears her back, shaking. A stagger rocks her, a death sags
// the cap and sinks her. Her veins glow in her light's colour, more in each
// stage and with each wind-up.
function poseMother(e) {
  const f = e.fig,
    d = e.def,
    a = e.atk,
    L = d.light,
    tm = d.stageTm[e.phase - 1];
  let sw = 1 + 0.015 * Math.sin(G.t * 1.1 + e.ph),
    tilt = 0,
    roll = 0,
    lift = 0,
    lash = 0,
    sink = 0,
    glow = 0.55 + 0.2 * (e.phase - 1) + 0.1 * Math.sin(G.t * 1.6 + e.ph);
  const burst = a && a.kind === "burst",
    sweep = a && a.kind === "sweep";
  switch (e.state) {
    case "wind": {
      const k = smooth(sat(e.t / (a.wind * tm)));
      if (burst) {
        sw *= 1 + 0.2 * k;
        tilt = -0.1 * k;
        glow += 1.1 * k;
      } else if (sweep) {
        roll = Math.sin(G.t * 31) * 0.025 * k;
        lift = 0.4 * k;
        glow += 0.6 * k;
      } else if (a.kind === "grow" || a.kind === "lanes") {
        roll = Math.sin(G.t * 27) * 0.035 * k;
        sw *= 1 + 0.04 * Math.sin(G.t * 19) * k;
        glow += 0.8 * k;
      } else if (a.kind === "swallow") {
        tilt = 0.12 * k;
        lift = 0.25 * k;
        glow += 0.6 * k;
      }
      break;
    }
    case "hold":
      sw *= 1 + 0.07 * Math.sin(G.t * 3.2);
      tilt = 0.08;
      glow += 0.7 + 0.3 * Math.sin(G.t * 3.2);
      break;
    case "act": {
      const k = smooth(sat(e.t / a.act));
      if (burst) {
        sw *= lerp(1.2, 0.9, k);
        tilt = lerp(-0.1, 0.06, k);
        glow += 1.2 * (1 - k);
      } else if (sweep) {
        lift = 0.4 * (1 - k);
        lash = Math.sin(PI * k);
        glow += 0.8;
      }
      break;
    }
    case "rec": {
      const k = smooth(sat(e.t / (a.rec * tm)));
      if (burst) {
        sw *= lerp(0.9, 1, k);
        tilt = lerp(0.06, 0, k);
      }
      break;
    }
    case "roar": {
      const k = sat(e.t / ((d.roarT && d.roarT[e.phase]) || 1.2)),
        s = Math.sin(PI * k);
      tilt = -0.28 * s;
      roll = Math.sin(G.t * 24) * 0.04 * s;
      sw *= 1 + 0.1 * s;
      lift = 0.3 * s;
      glow += 1.4 * s;
      break;
    }
    case "hit":
    case "recoil": {
      const k = 1 - sat(e.t / 0.32);
      sw *= 1 - 0.05 * k;
      roll = 0.04 * k;
      break;
    }
    case "stagger":
      roll = Math.sin(G.t * 4) * 0.07;
      tilt = 0.08;
      glow += 0.2 + 0.15 * Math.sin(G.t * 10);
      break;
    case "dead": {
      const k = smooth(sat(e.t / 1.8));
      sw *= lerp(1, 0.8, k);
      tilt = 0.45 * k;
      sink = 0.7 * k;
      glow *= 1 - k;
      break;
    }
  }
  f.root.p[0] = e.x;
  f.root.p[1] = e.y - sink;
  f.root.p[2] = e.z;
  f.root.r[0] = 0;
  f.root.r[1] = e.yaw;
  f.root.r[2] = 0;
  f.upper.r[0] = tilt;
  f.upper.r[2] = roll;
  f.cap.s = [sw, sw, sw];
  f.roots.forEach((n, i) => {
    n.r[0] = -lift * (0.7 + 0.3 * Math.sin(i * 2.3));
    n.r[1] = n.a0 + lash * 0.5 * (i & 1 ? 1 : -1);
  });
  setEm(f, e.flash * 0.7, e.flash * 0.7, e.flash * 0.6);
  for (const v of f.veins) {
    v.em[0] += L[0] * glow * 0.5;
    v.em[1] += L[1] * glow * 0.5;
    v.em[2] += L[2] * glow * 0.5;
  }
}
EPOSE.mother = { pose: poseMother };
