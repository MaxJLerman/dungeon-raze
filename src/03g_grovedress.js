// ---------- Glowcap Grove's dressing ----------

// The caps' palette: blue-green linear colours, each with the glow its
// vertices carry (0.6 to 1). The glades are lit mostly by these. Task 6's
// lurkcap is drawn in them while it hides among the caps.
const GROVE_GLOW = [
  { c: hexc(0x3fe0c8), g: 0.9 },
  { c: hexc(0x4cc8f0), g: 1 },
  { c: hexc(0x62eaa6), g: 0.75 },
  { c: hexc(0x3aa8e0), g: 0.6 },
];
// How much of each prop the dressing puts down, in metres unless named.
// Counts are [least, most]: each glade's (the heart has its own), then each
// tunnel's chance of one.
const GROVE_DRESS = {
  // tall caps: 2.5 to 4 m, their heads `r` across, under the roof by `roof`
  tall: { n: [3, 5], heart: [5, 7], h: [2.5, 4], r: [0.9, 1.6], roof: 1 },
  // root curtains: from the roof to a bottom `h` over the floor
  curtain: { n: [2, 4], heart: [3, 4], h: [0.6, 1], r: [0.8, 1.3], tunnel: 0.35 },
  // clusters of small glowing caps by the walls, at stalks' feet, in every
  // alcove and round every lurkcap spawn
  // (the wall's and the alcoves' clusters each have a halo, `halo.s` across
  // at `halo.y`)
  caps: {
    n: [4, 7],
    each: [3, 6],
    r: [0.22, 0.55],
    h: [0.35, 1.1],
    stalk: [0, 3],
    tunnel: 0.5,
    lurk: [3, 4],
    halo: { y: 0.5, s: 1.1 },
  },
  // hanging fungus: tendrils from the roof, ending at least `low` up
  hang: { n: [2, 4], r: [0.4, 0.9], len: [0.8, 2.2], low: 2.6, tunnel: 0.3 },
  // the start and rest glades take this share of a glade's tall caps and
  // curtains, so the way in stays clear
  quiet: 0.5,
  // one light a glade (two in the heart) under its biggest tall cap
  light: { i: 1.15, r: 13 },
};
const GROVE_ROOT = hexc(0x5c4a36),
  GROVE_TIP = hexc(0x8c7a5c),
  GROVE_STEM = hexc(0x9fb0a6);

// The Grove's props from world w (nodes, edges, spawns, stalks, shrines,
// spawn, fieldAt, ceilAt and seed), each written to the mesh with tri in
// MAT.PROP: { props: [{ kind, x, z, r, h }], lights, halos }. A cap's and a tall
// cap's h is its top, a curtain's and a hanging fungus's the height of its
// lowest point. None is in the field: they block nothing and are walked
// through. Draws from its own stream, so the layout and the spawns never
// move with it; it reads the spawns, and puts caps round any lurkcap's.
function dressGrove(w, tri) {
  const S = GROVE_DRESS,
    Rd = rng((w.seed * 7919 + 17) >>> 0),
    { fieldAt, ceilAt } = w,
    PM = MAT.PROP,
    props = [],
    lights = [],
    halos = [];
  const span = (a) => lerp(a[0], a[1], Rd()),
    count = (a) => a[0] + ((Rd() * (a[1] - a[0] + 1)) | 0),
    mulc = (c, m) => [c[0] * m, c[1] * m, c[2] * m],
    pal = () => GROVE_GLOW[(Rd() * GROVE_GLOW.length) | 0],
    quad = (a, b, c, d, col, glow = 0) => {
      tri(a, b, c, col, glow, PM);
      tri(a, c, d, col, glow, PM);
    };

  // ---- shapes ----
  // a tapering stem of n sides from y0 to y1, its top moved by (lx, lz)
  const stem = (x, z, y0, y1, r0, r1, n, lx, lz, col, glow) => {
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU,
        a1 = ((k + 1) / n) * TAU,
        P = (a, y, r, o) => [x + Math.cos(a) * r + lx * o, y, z + Math.sin(a) * r + lz * o];
      quad(P(a0, y0, r0, 0), P(a1, y0, r0, 0), P(a1, y1, r1, 1), P(a0, y1, r1, 1), mulc(col, k % 2 ? 0.85 : 1), glow);
    }
  };
  // A cap's head: its rim r across at y, a dome hh high over it, and gills
  // under it rising to the stem (rs across). The gills glow most.
  const DOME = [
    [1, 0],
    [0.8, 0.55],
    [0.45, 0.9],
    [0, 1],
  ];
  const head = (x, y, z, r, hh, rs, n, p) => {
    const ph = Rd() * TAU,
      at = (k, f, h) => {
        const a = ph + (k / n) * TAU;
        return [x + Math.cos(a) * r * f, y + hh * h, z + Math.sin(a) * r * f];
      };
    for (let k = 0; k < n; k++) {
      for (let j = 0; j + 1 < DOME.length; j++) {
        const [f0, h0] = DOME[j],
          [f1, h1] = DOME[j + 1],
          col = mulc(p.c, 0.5 + 0.18 * j);
        if (f1 === 0) tri(at(k, f0, h0), at(k + 1, f0, h0), at(k, 0, h1), col, p.g * 0.7, PM);
        else quad(at(k, f0, h0), at(k + 1, f0, h0), at(k + 1, f1, h1), at(k, f1, h1), col, p.g * 0.7);
      }
      const g = (rs / r) * 1;
      quad(at(k, 1, 0), at(k + 1, 1, 0), at(k + 1, g, 0.25), at(k, g, 0.25), p.c, p.g);
    }
  };
  // a cap: a stem and a head, h its top, the head moved off the stem's foot
  // by up to lean of its radius each way
  const cap = (x, z, r, h, p, n = 6, lean = 0.25) => {
    const hh = r * 0.5,
      rs = r * 0.22,
      lx = (Rd() - 0.5) * r * lean * 2,
      lz = (Rd() - 0.5) * r * lean * 2;
    stem(x, z, -0.1, h - hh * 0.8, rs * 1.25, rs, 5, lx, lz, GROVE_STEM, p.g * 0.25);
    head(x + lx, h - hh, z + lz, r, hh, rs, n, p);
  };

  // ---- where a prop may stand ----
  const nodes = w.nodes,
    heart = nodes.find((n) => n.kind === "heart"),
    far = (x, z, rad, list, pad) => list.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + rad + pad),
    // the wailcaps' feet, which no curtain rings: one would stand inside its
    // strips, hidden and hard to reach (r 0: the pad is the clearance)
    wails = w.spawns.filter((q) => q.type === "wailcap").map((q) => ({ x: q.x, z: q.z, r: 0 }));
  const kept = (x, z, rad, pad) =>
    far(x, z, rad, w.stalks, pad.stalk) &&
    far(x, z, rad, props.filter((q) => q.kind === "tall" || q.kind === "curtain"), pad.prop) &&
    w.shrines.every((q) => Math.hypot(q.x - x, q.z - z) >= rad + pad.shrine) &&
    Math.hypot(w.spawn.x - x, w.spawn.z - z) >= rad + pad.shrine &&
    Math.hypot(heart.x - x, heart.z - z) >= rad + pad.heart;
  const BIG = { stalk: 0.4, prop: 0.5, shrine: 2.5, heart: 3 },
    WAIL_CLEAR = 0.5;

  const tall = (x, z) => {
    const r = span(S.tall.r),
      f = fieldAt(x, z),
      top = ceilAt(x, z) - S.tall.roof;
    let h = span(S.tall.h);
    if (f < 1.2 || top < S.tall.h[0] || !kept(x, z, r, BIG)) return null;
    h = Math.min(h, top);
    const p = pal();
    cap(x, z, r, h, p, 9, 0.06);
    const q = { kind: "tall", x, z, r, h, c: p.c };
    props.push(q);
    return q;
  };
  // A ring of overlapping root strips from the roof down to between h and
  // h + 0.35, swaying, its tips paler: from any side it hides what is
  // behind it, but for the see-through rule. None rings a wailcap: its
  // spawn stays WAIL_CLEAR beyond the ring
  const curtain = (x, z, r, h) => {
    if (fieldAt(x, z) < r + 0.4 || !kept(x, z, r, BIG) || !far(x, z, r, wails, WAIL_CLEAR)) return null;
    const n = Math.ceil((TAU * r) / 0.26),
      wd = ((TAU * r) / n) * 0.75,
      ph = Rd() * TAU;
    for (let k = 0; k < n; k++) {
      const a = ph + (k / n) * TAU,
        rr = r * (0.85 + 0.15 * Rd()),
        cx = x + Math.cos(a) * rr,
        cz = z + Math.sin(a) * rr,
        tx = -Math.sin(a) * wd,
        tz = Math.cos(a) * wd,
        top = ceilAt(cx, cz) + 0.4,
        bot = k === 0 ? h : h + Rd() * 0.35,
        sw = 0.12 + Rd() * 0.15,
        sp = Rd() * TAU,
        col = mulc(GROVE_ROOT, 0.6 + 0.4 * Rd());
      // four rows of quads between the five heights of Y, the lowest a
      // pale tip that narrows to 0.55 of the strip's width
      const Y = [top, lerp(top, bot, 0.4), lerp(top, bot, 0.75), bot + 0.25, bot],
        at = (j, s) => {
          const o = Math.sin(sp + j * 1.3) * sw * (j / 4);
          return [cx + tx * s + Math.cos(a) * o, Y[j], cz + tz * s + Math.sin(a) * o];
        };
      for (let j = 0; j < 4; j++) {
        const s1 = j === 3 ? 0.55 : 1;
        quad(at(j, -1), at(j, 1), at(j + 1, s1), at(j + 1, -s1), j === 3 ? GROVE_TIP : mulc(col, 1 - j * 0.08));
      }
    }
    const q = { kind: "curtain", x, z, r, h };
    props.push(q);
    return q;
  };
  // a cluster of k small caps within rad of (x, z), each on open floor and
  // clear of the stalks; with glow, a soft halo over it in one cap's colour
  const caps = (x, z, k, rad, glow = false) => {
    let got = 0,
      hc = null;
    for (let t = 0; t < k * 4 && got < k; t++) {
      const a = Rd() * TAU,
        d = rad * Math.sqrt(Rd()),
        cx = x + Math.cos(a) * d,
        cz = z + Math.sin(a) * d,
        r = span(S.caps.r),
        h = Math.max(span(S.caps.h), r * 1.1);
      if (fieldAt(cx, cz) < 0.3 || !far(cx, cz, r, w.stalks, 0.1)) continue;
      const p = pal();
      cap(cx, cz, r, h, p);
      props.push({ kind: "cap", x: cx, z: cz, r, h });
      hc = hc || p.c;
      got++;
    }
    if (glow && got) halos.push({ x, y: S.caps.halo.y, z, c: hc, s: S.caps.halo.s });
    return got;
  };
  // hanging fungus: 3 to 6 tendrils from the roof, each ending in a glowing
  // bulb, none lower than S.hang.low
  const hang = (x, z) => {
    const r = span(S.hang.r),
      roof = ceilAt(x, z);
    if (fieldAt(x, z) < 1 || roof - S.hang.len[0] < S.hang.low) return null;
    const p = pal(),
      k = 3 + ((Rd() * 4) | 0);
    let low = 1e9;
    for (let i = 0; i < k; i++) {
      const a = Rd() * TAU,
        d = r * Math.sqrt(Rd()),
        tx = x + Math.cos(a) * d,
        tz = z + Math.sin(a) * d,
        top = ceilAt(tx, tz) + 0.3,
        bot = Math.max(S.hang.low, top - 0.3 - span(S.hang.len)),
        br = 0.08 + Rd() * 0.08;
      stem(tx, tz, bot + br, top, 0.03, 0.07, 4, 0, 0, mulc(GROVE_STEM, 0.6), p.g * 0.2);
      // the bulb: a double pyramid
      for (let j = 0; j < 4; j++) {
        const a0 = (j / 4) * TAU,
          a1 = ((j + 1) / 4) * TAU,
          P = (b) => [tx + Math.cos(b) * br, bot + br, tz + Math.sin(b) * br];
        tri(P(a0), P(a1), [tx, bot, tz], p.c, p.g, PM);
        tri(P(a0), P(a1), [tx, bot + br * 2.4, tz], mulc(p.c, 0.7), p.g * 0.8, PM);
      }
      low = Math.min(low, bot);
    }
    const q = { kind: "hang", x, z, r, h: low };
    props.push(q);
    return q;
  };

  // ---- the glades, in node order ----
  for (const n of nodes) {
    const quiet = n.kind === "start" || n.kind === "rest",
      some = (a) => (quiet ? Math.max(1, Math.round(count(a) * S.quiet)) : count(a)),
      spot = (lo, hi) => {
        const a = Rd() * TAU,
          d = lerp(lo, hi, Rd()) * n.r;
        return [n.x + Math.sin(a) * d, n.z + Math.cos(a) * d];
      };
    const talls = [];
    for (let want = some(n.kind === "heart" ? S.tall.heart : S.tall.n), t = 0; t < 120 && talls.length < want; t++) {
      const q = tall(...spot(0.2, 0.85));
      if (q) talls.push(q);
    }
    for (let want = some(n.kind === "heart" ? S.curtain.heart : S.curtain.n), got = 0, t = 0; t < 120 && got < want; t++) {
      const r = span(S.curtain.r),
        h = span(S.curtain.h);
      if (curtain(...spot(0.15, 0.8), r, h)) got++;
    }
    // caps by the walls: where the floor runs out at the glade's edge
    for (let want = count(S.caps.n), got = 0, t = 0; t < 60 && got < want; t++) {
      const [x, z] = spot(0.7, 1.05),
        f = fieldAt(x, z);
      if (f < 0.5 || f > 2.5) continue;
      caps(x, z, count(S.caps.each), 1.2, true);
      got++;
    }
    for (const a of n.alcoves) caps(a.x, a.z, count(S.caps.each), Math.min(1.5, a.r * 0.5), true);
    for (let want = count(S.hang.n), got = 0, t = 0; t < 40 && got < want; t++) if (hang(...spot(0.1, 0.8))) got++;
    // the glade's light, under its biggest tall cap (the heart: its two)
    talls.sort((a, b) => b.r - a.r);
    for (const q of talls.slice(0, n.kind === "heart" ? 2 : 1))
      lights.push({ x: q.x, y: q.h - q.r * 0.5 - 0.4, z: q.z, c: q.c, i: S.light.i, r: S.light.r, ph: Rd() * TAU });
  }
  // caps at the feet of stalks
  for (const s of w.stalks) {
    const k = count(S.caps.stalk);
    if (k) caps(s.x, s.z, k, s.r + 0.9);
  }
  // ---- the tunnels: outside the glades, a cluster of caps by the wall,
  // perhaps a curtain and perhaps hanging fungus ----
  for (const e of w.edges) {
    const A = nodes[e.a],
      B = nodes[e.b],
      out = e.pts.filter((q) => Math.hypot(q.x - A.x, q.z - A.z) > A.r + 2 && Math.hypot(q.x - B.x, q.z - B.z) > B.r + 2);
    if (out.length < 3) continue;
    const pick = () => out[(Rd() * out.length) | 0];
    if (Rd() < S.caps.tunnel) {
      const q = pick(),
        a = Rd() * TAU,
        d = q.r - 0.9;
      caps(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d, count(S.caps.each), 1);
    }
    if (Rd() < S.curtain.tunnel) {
      const q = pick();
      curtain(q.x, q.z, span(S.curtain.r), span(S.curtain.h));
    }
    if (Rd() < S.hang.tunnel) {
      const q = pick();
      hang(q.x, q.z);
    }
  }
  // Ruling P1 of the plan: every lurkcap stands among caps, 0.9 to 1.7 m
  // off it round about it, each on open floor and clear of the stalks as
  // any cap is; a spot that is not is tried again, up to four times a cap
  for (const sp of w.spawns) {
    if (sp.type !== "lurkcap") continue;
    const k = count(S.caps.lurk),
      ph = Rd() * TAU;
    for (let i = 0, got = 0; i < k * 4 && got < k; i++) {
      const a = ph + (i / k) * TAU + (Rd() - 0.5) * 0.6,
        d = 0.9 + Rd() * 0.8,
        x = sp.x + Math.cos(a) * d,
        z = sp.z + Math.sin(a) * d,
        r = span(S.caps.r),
        h = Math.max(span(S.caps.h), r * 1.1);
      if (fieldAt(x, z) < 0.3 || !far(x, z, r, w.stalks, 0.1)) continue;
      cap(x, z, r, h, pal());
      props.push({ kind: "cap", x, z, r, h });
      got++;
    }
  }
  for (const q of props) delete q.c;
  return { props, lights, halos };
}
