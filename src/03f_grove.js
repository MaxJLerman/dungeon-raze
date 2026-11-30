// ---------- Glowcap Grove: the first D gate ----------
// Every layout number for the Grove, in metres unless named otherwise. The
// side of its plan is its rank's (rankScale(rank).plan), not set here.
const GROVE = {
  // the grid of glades, as planGraph takes it (bossR is the heart's radius)
  SP: 50,
  jit: 16,
  rMin: 10,
  rVar: 4,
  startR: 9.5,
  heartR: 15,
  diagP: 0.35,
  loopP: 0.45,
  loopDiagP: 0.5,
  // root tunnels: each leaves its glade turned mouthTurn (radians) off the
  // straight line, then swings from side to side through `bends` bends, each
  // sway off the line between its mouths but at most swayCap of the gap
  // between bends; its radius swells by up to tunVar round tunR
  tunR: 3.1,
  tunVar: 0.5,
  bends: [2, 4],
  sway: [6, 9],
  swayCap: 0.8,
  mouthTurn: [0.35, 0.75],
  // alcoves: pockets off the rim of every glade but the start and the heart,
  // least and most a glade, their radius, and how far past the rim their
  // centre stands, in radii (0.75 leaves a neck about 4 m wide)
  alcoves: [1, 3],
  alcoveR: [3, 4.5],
  alcoveOut: 0.75,
  // stalks: solid columns in every glade, least and most a glade, and their
  // radius; each is centred on a grid point and leaves `walk` to the wall
  // and to other stalks, and keeps out of each mouth's lane, the outer
  // `lane` of the line from the glade's middle to a mouth or an alcove
  stalks: [2, 4],
  stalkR: [1.1, 1.7],
  walk: 2.2,
  lane: 0.35,
  // ceiling: base + rise * sqrt(field + 0.5), at most top
  ceil: { base: 3.2, rise: 1.7, top: 11 },
  // culling, as SEWER.piece: a tunnel piece is `runs` segments of its
  // polyline, its cells are looked for within `reach` of it, a piece reaches
  // `pad` past its cells, sight samples are `sample` apart and on every
  // `edge`-th rim cell, the sight lines count walls `slack` thinner than
  // world.los does (as CAVE_PIECE), and the fog is 99% at fog / fogD
  piece: { runs: 6, reach: 6, pad: 3, sample: 3, edge: 2, slack: 0.5, fog: 2.146 },
  // the Grove's sounds (groveSoundsUpdate in 06_game.js), each so many a
  // second on average, at random times: the creak of a stalk, a drip, a pod's
  // puff
  sound: { creak: 0.1, drip: 0.6, puff: 0.08 },
};
// The Grove's ground, walls and stalks (linear rgb); its props' colours are in
// 03g_grovedress.js
const GROVE_MOSS = hexc(0x3d5a30),
  GROVE_SOIL = hexc(0x4a3b2c),
  GROVE_STALK = hexc(0xa89a7c),
  GROVE_ROOF = hexc(0x2c3328);

// How far the Grove's fog lets the camera see, in metres: its own air once
// it has one in GATE_ENV, else the cave's (06_game.js, read at call time).
function groveCut() {
  return GROVE.piece.fog / (GATE_ENV.grove || ENV_CAVE).fogD;
}

// A root tunnel from A's centre to B's, as { x, z, r } points about 2.5 m
// apart: straight out of A to its mouth, turned off the line to B, a
// Catmull-Rom curve through the bends to B's mouth, then straight in to B's
// centre. Draws from Rn in a fixed order.
function groveLine(Rn, A, B) {
  const S = GROVE,
    dx = B.x - A.x,
    dz = B.z - A.z,
    L = Math.hypot(dx, dz) || 1,
    ux = dx / L,
    uz = dz / L;
  const turn = () => (Rn() < 0.5 ? -1 : 1) * lerp(S.mouthTurn[0], S.mouthTurn[1], Rn());
  // the point 1 m outside glade n, direction (vx, vz) turned by a
  const mouth = (n, vx, vz, a) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      d = n.r + 1;
    return { x: n.x + (vx * c + vz * s) * d, z: n.z + (-vx * s + vz * c) * d };
  };
  const mA = mouth(A, ux, uz, turn()),
    mB = mouth(B, -ux, -uz, turn());
  const gx = mB.x - mA.x,
    gz = mB.z - mA.z,
    gl = Math.hypot(gx, gz) || 1,
    vx = gx / gl,
    vz = gz / gl,
    nb = S.bends[0] + ((Rn() * (S.bends[1] - S.bends[0] + 1)) | 0),
    step = gl / (nb + 1);
  let side = Rn() < 0.5 ? -1 : 1;
  const C = [A, mA];
  for (let k = 1; k <= nb; k++) {
    const t = (k + (Rn() - 0.5) * 0.3) * step,
      o = side * Math.min(lerp(S.sway[0], S.sway[1], Rn()), S.swayCap * step);
    side = -side;
    C.push({ x: mA.x + vx * t - vz * o, z: mA.z + vz * t + vx * o });
  }
  C.push(mB, B);
  const rp = Rn() * TAU,
    pts = [],
    put = (x, z) => pts.push({ x, z, r: S.tunR + S.tunVar * Math.sin(pts.length * 0.7 + rp) });
  // a straight run from p toward q, q left out
  const run = (p, q) => {
    const k = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 2.5));
    for (let j = 0; j < k; j++) put(lerp(p.x, q.x, j / k), lerp(p.z, q.z, j / k));
  };
  run(A, mA);
  for (let i = 1; i < C.length - 2; i++) {
    const p0 = C[i - 1],
      p1 = C[i],
      p2 = C[i + 1],
      p3 = C[i + 2],
      k = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / 2.5)),
      cr = (a, b, c, d, t) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let j = 0; j < k; j++) {
      const t = j / k;
      put(cr(p0.x, p1.x, p2.x, p3.x, t), cr(p0.z, p1.z, p2.z, p3.z, t));
    }
  }
  run(mB, B);
  put(B.x, B.z);
  return pts;
}

// Glowcap Grove from a seed: glades on its rank's plan joined by twisting
// root tunnels, alcoves off the glades' rims, solid stalks, rest points every
// third glade along the path and the heart glade at its end, where the exit
// opens (heartUpdate in 06_game.js). It returns the shape every generator
// does (world.md), with boss null: a boss would make G.inBoss quiet the heart
// glade's pack. The layout and the spawns draw from Rn alone; the dressing
// (dressGrove in 03g_grovedress.js) draws from a stream of its own,
// rng((seed * 7919 + 17) >>> 0) as the sewer's Rd, so it never moves them.
function genGrove(seed) {
  const S = GROVE,
    rs = rankScale(gateDef("grove").rank),
    Rn = rng(seed);
  const plan = planGraph(Rn, {
    GX: rs.plan,
    GZ: rs.plan,
    SP: S.SP,
    jit: S.jit,
    rMin: S.rMin,
    rVar: S.rVar,
    startR: S.startR,
    bossR: S.heartR,
    diagP: S.diagP,
    loopP: S.loopP,
    loopDiagP: S.loopDiagP,
  });
  const { nodes, edges, start } = plan,
    hn = plan.boss;
  for (const e of edges) {
    e.pts = groveLine(Rn, nodes[e.a], nodes[e.b]);
    e.seen = false;
  }
  const path = linkGraph(nodes, edges, start, hn);
  // ---- kinds: the start, the heart at the end of the path, a rest glade
  // every third glade along it short of the heart, and glades ----
  for (const n of nodes) {
    n.kind = n === start ? "start" : n === hn ? "heart" : "glade";
    n.alcoves = [];
  }
  for (let k = 3; k < path.length - 1; k += 3) nodes[path[k]].kind = "rest";

  // ---- field ----
  let minX = 1e9,
    minZ = 1e9,
    maxX = -1e9,
    maxZ = -1e9;
  const grow = (x, z, r) => {
    minX = Math.min(minX, x - r);
    maxX = Math.max(maxX, x + r);
    minZ = Math.min(minZ, z - r);
    maxZ = Math.max(maxZ, z + r);
  };
  for (const n of nodes) grow(n.x, n.z, n.r);
  for (const e of edges) for (const q of e.pts) grow(q.x, q.z, q.r);
  // the pad holds every alcove, which reaches 1.75 of its radius past a rim
  minX = Math.floor(minX - 12);
  minZ = Math.floor(minZ - 12);
  maxX = Math.ceil(maxX + 12);
  maxZ = Math.ceil(maxZ + 12);
  const W = maxX - minX,
    H = maxZ - minZ,
    W1 = W + 1,
    NP = W1 * (H + 1),
    F = new Float32Array(NP).fill(-3);
  // calls fn(k, x, z) for every grid point in a box
  const each = (x0, z0, x1, z1, fn) => {
    const ia = Math.max(0, Math.floor(x0 - minX)),
      ib = Math.min(W, Math.ceil(x1 - minX)),
      ja = Math.max(0, Math.floor(z0 - minZ)),
      jb = Math.min(H, Math.ceil(z1 - minZ));
    for (let j = ja; j <= jb; j++)
      for (let i = ia; i <= ib; i++) fn(j * W1 + i, i + minX, j + minZ);
  };
  // rooms and tunnels open the field with max, stalks close it with min
  const disc = (cx, cz, r) =>
    each(cx - r - 3, cz - r - 3, cx + r + 3, cz + r + 3, (k, x, z) => {
      const d = r - Math.hypot(x - cx, z - cz);
      if (d > F[k]) F[k] = d;
    });
  const capsule = (a, b, r) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      l2 = dx * dx + dz * dz || 1,
      m = r + 3;
    each(Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m, Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m, (k, x, z) => {
      const t = sat(((x - a.x) * dx + (z - a.z) * dz) / l2),
        d = r - Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (d > F[k]) F[k] = d;
    });
  };
  for (const n of nodes) disc(n.x, n.z, n.r);
  for (const e of edges)
    for (let i = 0; i + 1 < e.pts.length; i++) capsule(e.pts[i], e.pts[i + 1], (e.pts[i].r + e.pts[i + 1].r) / 2);

  // ---- alcoves ----
  // A disc of radius r, its centre alcoveOut of its radius past the rim,
  // with 2 m of rock between it and every tunnel point more than `own` past
  // the rim, and clear of every other glade and alcove, so a pocket never
  // breaks into another way through. A glade with none after 48 tries (one
  // with four or five tunnels, about one in a hundred) tries 48 more of the
  // least radius that may open onto a tunnel's mouth, its first 4 m.
  const alcoves = [];
  const alcoveFits = (n, x, z, r, own) => {
    for (const m of nodes) if (m !== n && Math.hypot(x - m.x, z - m.z) < m.r + r + 3) return false;
    for (const a of alcoves) if (Math.hypot(x - a.x, z - a.z) < a.r + r + 1.5) return false;
    for (const e of edges)
      for (const q of e.pts)
        if (Math.hypot(q.x - n.x, q.z - n.z) > n.r + own && Math.hypot(x - q.x, z - q.z) < q.r + r + 2) return false;
    return true;
  };
  for (const n of nodes) {
    if (n.kind === "start" || n.kind === "heart") continue;
    const want = S.alcoves[0] + ((Rn() * (S.alcoves[1] - S.alcoves[0] + 1)) | 0);
    for (let t = 0; t < 96 && n.alcoves.length < (t < 48 ? want : 1); t++) {
      const a = Rn() * TAU,
        r = t < 48 ? lerp(S.alcoveR[0], S.alcoveR[1], Rn()) : S.alcoveR[0],
        d = n.r + r * S.alcoveOut,
        x = n.x + Math.sin(a) * d,
        z = n.z + Math.cos(a) * d;
      if (!alcoveFits(n, x, z, r, t < 48 ? 0.5 : 4)) continue;
      const o = { x, z, r };
      n.alcoves.push(o);
      alcoves.push(o);
      disc(x, z, r);
    }
  }
  // the walls wander: noise on every point that is not deep rock
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const k = j * W1 + i;
      if (F[k] <= -3) continue;
      const x = i + minX,
        z = j + minZ;
      F[k] = Math.max(
        -3,
        F[k] + (vnoise(x * 0.23 + 4.1, z * 0.23 + 8.3) - 0.5) * 1.1 + (vnoise(x * 0.7 + 2.2, z * 0.7 + 5.9) - 0.5) * 0.45,
      );
    }
  // fieldAt reads F as it is, so the stalks below show in it as they go in
  const fns = fieldFns(F, minX, minZ, W, H),
    { fieldAt, resolve } = fns;
  const ceilRaw = (f) => Math.min(S.ceil.top, S.ceil.base + S.ceil.rise * Math.sqrt(Math.max(f + 0.5, 0)));
  const ceilAt = (x, z) => ceilRaw(fieldAt(x, z));

  // ---- rest points: the lit start's beside where the player lands ----
  const spawn = { x: start.x, z: start.z };
  resolve(spawn, 1);
  const shrines = [];
  for (const n of [start, ...path.map((id) => nodes[id]).filter((n) => n.kind === "rest")])
    shrines.push({
      x: n === start ? n.x : n.x + 2,
      z: n === start ? n.z + 3.5 : n.z,
      node: n.id,
      lit: n === start,
      restT: 0,
    });

  // ---- stalks ----
  // Columns written into the field as holes, as the sewer's piers are, so
  // they block movement, sight, routes, shots and the camera. Each keeps
  // GROVE.walk to the wall and to other stalks, out of the lanes into its
  // glade from each tunnel mouth and alcove, and 3 m from shrines, where the
  // player lands and the middle of the heart, where the exit opens.
  const stalks = [];
  // the distance from (x, z) to the segment a..b
  const segD = (x, z, a, b) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      t = sat(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1));
    return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
  };
  // glade n's lanes, [a, b, clearance]: the outer GROVE.lane of the line
  // from its middle to each mouth (the first tunnel point past its rim) and
  // to each alcove's centre
  const lanesOf = (n) => {
    const out = [],
      lane = (m, c) =>
        out.push([{ x: lerp(m.x, n.x, S.lane), z: lerp(m.z, n.z, S.lane) }, m, c]);
    for (const e of edges) {
      if (e.a !== n.id && e.b !== n.id) continue;
      const pts = e.a === n.id ? e.pts : e.pts.slice().reverse();
      lane(pts.find((q) => Math.hypot(q.x - n.x, q.z - n.z) > n.r) || pts[pts.length - 1], S.tunR);
    }
    for (const a of n.alcoves) lane(a, a.r);
    return out;
  };
  const writeStalk = (c) => {
    const R0 = c.r + S.heartR + 2;
    each(c.x - R0, c.z - R0, c.x + R0, c.z + R0, (k, x, z) => {
      const d = Math.hypot(x - c.x, z - c.z) - c.r;
      if (d < F[k]) F[k] = d;
    });
  };
  for (const n of nodes) {
    const lanes = lanesOf(n),
      want = S.stalks[0] + ((Rn() * (S.stalks[1] - S.stalks[0] + 1)) | 0);
    let got = 0;
    for (let t = 0; t < 60 && got < want; t++) {
      const a = Rn() * TAU,
        d = (0.25 + Rn() * 0.55) * n.r,
        r = lerp(S.stalkR[0], S.stalkR[1], Rn()),
        x = Math.round(n.x + Math.sin(a) * d),
        z = Math.round(n.z + Math.cos(a) * d);
      if (fieldAt(x, z) < r + S.walk) continue;
      if (stalks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + S.walk)) continue;
      if (lanes.some(([a, b, c]) => segD(x, z, a, b) < r + c)) continue;
      if (shrines.some((q) => Math.hypot(q.x - x, q.z - z) < r + 3)) continue;
      if (Math.hypot(spawn.x - x, spawn.z - z) < r + 3) continue;
      if (n === hn && Math.hypot(n.x - x, n.z - z) < r + 3) continue;
      const c = { x, z, r };
      stalks.push(c);
      writeStalk(c);
      got++;
    }
  }

  // ---- spawns: the Grove's own packs ----
  // Each fight glade (every glade but the start and the rest glades, and
  // the heart) takes one of the cave's packs, picked by its depth as a share
  // of the deepest glade's, its size the pack's times the rank's pack scale,
  // rounded up. Its members are the overgrown types of the pack's (in
  // order, repeated) but for its specials at the front: a wailcap in every
  // third fight glade in node order, and one of the puffer, the crawler and
  // the lurkcap in every other glade and in a wailcap's glade of four or
  // more. The heart takes the longest pack at least 5 strong, its specials a
  // wailcap and a puffer and the rest overgrown brutes, and as many more
  // brutes as it needs to outweigh every other glade (threat + 1 a member).
  // A member stands on open floor, 1.5 m clear of every stalk and 2 m of
  // every shrine, or is left out after 30 tries. Half the tunnels have a
  // post at their middle, a crawler or an overgrown husk (node -1).
  const spawns = [],
    // a cave type's overgrown type, and the specials drawn for a glade
    // besides the wailcap
    OVER = { husk: "ohusk", brute: "obrute", spit: "ospit" },
    LONE = ["puffer", "crawler", "lurkcap"],
    weight = (pk) => pk.reduce((t, type) => t + EDEF[type].threat + 1, 0),
    // a cave pack's overgrown types, its length scaled and rounded up (the
    // 1e-9 keeps a whole product, 5 * 1.2, from rounding up past itself)
    sized = (pk, least = 0) => {
      const out = [],
        k = Math.max(least, Math.ceil(pk.length * rs.pack - 1e-9));
      for (let i = 0; i < k; i++) out.push(OVER[pk[i % pk.length]]);
      return out;
    };
  let deepest = 1,
    largest = CAVE_PACKS[0];
  for (const n of nodes) if (n.kind === "glade") deepest = Math.max(deepest, n.depth);
  for (const pk of CAVE_PACKS) if (pk.length > largest.length) largest = pk;
  const packs = new Map();
  let fights = 0,
    heaviest = 0;
  for (const n of nodes) {
    if (n.kind !== "glade") continue;
    const pk = sized(
        CAVE_PACKS[
          clamp(
            Math.floor(((n.depth - 1) / Math.max(1, deepest - 1)) * (CAVE_PACKS.length - 2)) + ((Rn() * 2) | 0),
            0,
            CAVE_PACKS.length - 1,
          )
        ],
      ),
      sp = [];
    if (fights++ % 3 === 0) sp.push("wailcap");
    if (!sp.length || pk.length >= 4) sp.push(LONE[(Rn() * LONE.length) | 0]);
    const out = [...sp, ...pk.slice(0, Math.max(0, pk.length - sp.length))];
    packs.set(n, out);
    heaviest = Math.max(heaviest, weight(out));
  }
  const heart = ["wailcap", "puffer", ...sized(largest, 5).slice(2).map(() => "obrute")];
  while (weight(heart) < heaviest) heart.push("obrute");
  packs.set(hn, heart);
  const place = (type, x, z, node) => {
    const o = { x, z };
    resolve(o, 1.2);
    if (fieldAt(o.x, o.z) < 1.2) return false;
    if (stalks.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < c.r + 1.5)) return false;
    if (shrines.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < 2)) return false;
    spawns.push({ type, x: o.x, z: o.z, yaw: Rn() * TAU, node });
    return true;
  };
  for (const n of nodes) {
    const pk = packs.get(n);
    if (!pk) continue;
    for (const type of pk)
      for (let t = 0; t < 30; t++) {
        const a = Rn() * TAU,
          d = (0.2 + Rn() * 0.45) * n.r;
        if (place(type, n.x + Math.cos(a) * d, n.z + Math.sin(a) * d, n.id)) break;
      }
  }
  for (const e of edges) {
    if (Rn() >= 0.5) continue;
    const q = e.pts[(e.pts.length / 2) | 0];
    place(Rn() < 0.5 ? "crawler" : "ohusk", q.x, q.z, -1);
  }

  // ---- mesh: a plain floor, walls and ceiling in moss and soil; the
  // stalks are walls of their own colour. No draws. ----
  const { P, C, M, tri } = meshSink();
  const mulc = (c, m) => [c[0] * m, c[1] * m, c[2] * m],
    mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  // grid points beside a stalk, for its walls' colour
  const nearStalk = new Uint8Array(NP);
  for (const c of stalks)
    each(c.x - c.r - 1, c.z - c.r - 1, c.x + c.r + 1, c.z + c.r + 1, (k, x, z) => {
      if (Math.hypot(x - c.x, z - c.z) < c.r + 1) nearStalk[k] = 1;
    });
  const stalkAt = (x, z) => nearStalk[clamp(Math.round(z - minZ), 0, H) * W1 + clamp(Math.round(x - minX), 0, W)] === 1;
  const ground = (x, z) => mix(GROVE_SOIL, GROVE_MOSS, smooth(vnoise(x * 0.08 + 11, z * 0.08 + 3) * 1.4 - 0.2));
  // floor and ceiling sheets, the floor rising under the rock
  const fy = (i, j) => {
    const f = F[j * W1 + i],
      jit = (hash2(i * 3 + 1, j * 3 + 2) - 0.5) * 0.14;
    return f < 0 ? Math.min(1.8, -f * 1.15) + jit : jit;
  };
  const cy = (i, j) => ceilRaw(F[j * W1 + i]) + (hash2(i * 5 + 3, j * 5 + 7) - 0.5) * 0.6;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W1 + i;
      if (Math.max(F[k], F[k + 1], F[k + W1], F[k + W1 + 1]) < -1.3) continue;
      const x = i + minX,
        z = j + minZ,
        h = hash2(i + 11, j + 5),
        g = ground(x, z),
        fc = (F[k] + F[k + 1] + F[k + W1] + F[k + W1 + 1]) / 4,
        fcol = mulc(g, (0.5 + 0.3 * h) * (fc < 0.9 ? 0.75 : 1));
      const a = [x, fy(i, j), z],
        b = [x + 1, fy(i + 1, j), z],
        c = [x + 1, fy(i + 1, j + 1), z + 1],
        d = [x, fy(i, j + 1), z + 1];
      if (h < 0.5) {
        tri(a, b, c, fcol);
        tri(a, c, d, mulc(fcol, 0.9));
      } else {
        tri(a, b, d, fcol);
        tri(b, c, d, mulc(fcol, 0.9));
      }
      const ccol = mulc(GROVE_ROOF, 0.5 + 0.3 * hash2(i + 77, j + 31));
      tri([x, cy(i, j), z], [x + 1, cy(i + 1, j), z], [x + 1, cy(i + 1, j + 1), z + 1], ccol);
      tri([x, cy(i, j), z], [x + 1, cy(i + 1, j + 1), z + 1], [x, cy(i, j + 1), z + 1], mulc(ccol, 0.85));
    }
  // walls from marching squares, in rows that lean in to meet the ceiling
  // (ceilRaw at a field of 1 is about the top row's height)
  const WY = [-0.3, 1.4, 3.1, 5.3],
    WO = [-0.3, 0.32, 0.15, -1.0],
    WJ = [0.15, 0.55, 0.55, 0.4];
  const wv = (x, z, l) => {
    const e = 0.6;
    let gx = fieldAt(x + e, z) - fieldAt(x - e, z),
      gz = fieldAt(x, z + e) - fieldAt(x, z - e);
    const gl = Math.hypot(gx, gz) || 1;
    gx /= gl;
    gz /= gl;
    const h = hash2(Math.round(x * 16) * 7 + l * 131, Math.round(z * 16) * 13 + l * 71),
      out = WO[l] + (h - 0.5) * WJ[l];
    return [x - gx * out, WY[l] + (l > 0 && l < 3 ? (h - 0.5) * 0.5 : 0), z - gz * out];
  };
  marchWalls(F, minX, minZ, W, H, (ax, az, bx, bz) => {
    const mx = (ax + bx) / 2,
      mz = (az + bz) / 2,
      base = stalkAt(mx, mz) ? GROVE_STALK : mix(GROVE_SOIL, GROVE_MOSS, 0.3 * vnoise(mx * 0.3, mz * 0.3));
    for (let l = 0; l < 3; l++) {
      const a = wv(ax, az, l),
        b = wv(bx, bz, l),
        c = wv(bx, bz, l + 1),
        d = wv(ax, az, l + 1),
        m = [0.55, 0.85, 0.7][l] * (0.75 + 0.5 * hash2(Math.round(ax * 9) + l * 17, Math.round(bz * 9)));
      tri(a, b, c, mulc(base, m));
      tri(a, c, d, mulc(base, m * 0.88));
    }
  });
  // the rest points' plinths, as the cave's
  const st = hexc(0x3b3f4a);
  for (const sh of shrines)
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * TAU,
        a1 = ((i + 1) / 8) * TAU,
        m = 0.8 + 0.4 * (i % 2),
        at = (a, r, y) => [sh.x + Math.cos(a) * r, y, sh.z + Math.sin(a) * r];
      tri(at(a0, 0.75, 0), at(a1, 0.75, 0), at(a1, 0.4, 0.8), mulc(st, m));
      tri(at(a0, 0.75, 0), at(a1, 0.4, 0.8), at(a0, 0.4, 0.8), mulc(st, m));
      tri(at(a0, 0.4, 0.8), at(a1, 0.4, 0.8), at(a1, 0.8, 1.15), mulc(st, m * 1.2));
      tri(at(a0, 0.4, 0.8), at(a1, 0.8, 1.15), at(a0, 0.8, 1.15), mulc(st, m * 1.2));
    }

  // ---- the props and the glades' lights, from the dressing's own stream ----
  const dress = dressGrove({ seed, nodes, edges, spawns, stalks, shrines, spawn, fieldAt, ceilAt }, tri);

  // ---- pieces ----
  // world.los with walls counted GROVE.piece.slack thinner, for the lists
  const losSlack = (ax, az, bx, bz) => {
    const d = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.ceil(d / 0.8));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (fieldAt(lerp(ax, bx, t), lerp(az, bz, t)) < -S.piece.slack) return false;
    }
    return true;
  };
  const cut = groveCut(),
    cutUp = cutPieces({
      nodes,
      edges,
      F,
      W,
      H,
      minX,
      minZ,
      P,
      C,
      M,
      los: losSlack,
      roomBox: (n) => [n.x - n.r, n.z - n.r, n.x + n.r, n.z + n.r],
      inRoom: (n, x, z) => n.r - Math.hypot(x - n.x, z - n.z),
      line: (e) => e.pts,
      runs: S.piece.runs,
      reach: S.piece.reach,
      pad: S.piece.pad,
      sample: S.piece.sample,
      edge: S.piece.edge,
      cut,
      sees: !COOP_HEADLESS_HERE,
    });
  return {
    seed,
    grove: true,
    nodes,
    edges,
    start,
    boss: null,
    path,
    minX,
    minZ,
    W,
    H,
    F,
    fieldAt,
    ceilAt,
    resolve,
    los: fns.los,
    route: fns.route,
    addRock: fns.addRock,
    removeRock: fns.removeRock,
    clearRocks: fns.clearRocks,
    waterAt: fns.waterAt,
    bodyAt: fns.bodyAt,
    bodies: [],
    grates: [],
    wallTunnels: [],
    shafts: [],
    pieces: cutUp.pieces,
    pieceGrid: cutUp.pieceGrid,
    pieceAt: cutUp.pieceAt,
    cut,
    big: false,
    pos: cutUp.pos,
    col: cutUp.col,
    mat: cutUp.mat,
    lights: dress.lights,
    halos: dress.halos,
    shrines,
    spawns,
    spawn,
    plaques: [],
    spawnYaw: Math.atan2(nodes[path[1]].x - spawn.x, nodes[path[1]].z - spawn.z),
    heart: { node: hn.id, x: hn.x, z: hn.z, r: hn.r },
    stalks,
    props: dress.props,
    sounds: "grove",
  };
}
