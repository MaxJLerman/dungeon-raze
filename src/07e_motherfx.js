// ---- the Pale Mother's effects ----
// Drawn each frame beside drawGroveFx (07_render.js), from her own state:
// her spore burst (spores leaking from the swelling vent, then thrown in an
// arc to where it lands, a ring warning there, and a cloud of them when it
// lands) and her root sweep (the floor cracking round her out to its reach,
// then roots breaking up through it). Effects only (R.sprite, R.ring,
// R.ribbon, R.blob), as 07d_grovefx.js. Also her swallow's root, the
// floor breaking round each growth of hers as it rises, and her root lanes:
// their tell and the lanes racing in.
// Her spores, a pale teal near her light's colour.
const MOTHER_SPORE = [0.55, 0.9, 0.78];
// Turned earth thrown up round a rising growth; the swallow root's pale tip.
const MOTHER_DIRT = [0.5, 0.42, 0.3],
  MOTHER_TIP = [0.85, 0.82, 0.7];
function drawMotherFx() {
  for (const e of G.enemies) {
    if (e.grown && e.rise > 0 && !e.dead) drawRise(e);
    if (e.type !== "mother" || e.dead || !e.vis || !e.atk) continue;
    if (e.atk.kind === "burst") drawBurst(e);
    else if (e.atk.kind === "sweep") drawSweep(e);
    else if (e.atk.kind === "swallow") drawSwallowRoot(e);
    else if (e.atk.kind === "lanes" && e.state === "wind") drawLaneTell(e);
  }
  for (const l of G.lanes) drawLane(l);
}
// The lanes' tell, through her wind-up: at each lane's start (laneLines, as
// laneWave will lay them) a furrow bulges up out of the floor, a dark swell
// with moss heaving over it and clods pricking up, growing toward the player;
// a thin line of her glow runs the whole lane in to the player's spot, a
// pulse running along it, so the four read as a cross with them at its heart.
function drawLaneTell(e) {
  if (!e.ln) return;
  const a = e.atk,
    k = sat(e.t / (a.wind * e.def.stageTm[e.phase - 1])),
    L = e.def.light,
    m = MOSS_COL,
    c = MOTHER_DIRT,
    hw = MOTHER.laneW / 2;
  for (const l of laneLines(e.ln, e.ln.yaw, G.world)) {
    if (l.len <= 0.05) continue;
    const yaw = Math.atan2(l.dx, l.dz),
      // the point d along the lane, side's edge of it at half width h
      at = (d, side, h) => {
        const o = side === undefined ? 0 : (side ? 1 : -1) * h;
        return [l.x0 + l.dx * d - l.dz * o, 0.05, l.z0 + l.dz * d + l.dx * o];
      },
      fur = Math.min(l.len, 1.5 + 2.5 * k);
    // the furrow at the start
    for (let i = 0; i <= 5; i++) {
      const d = (i / 5) * fur,
        q = at(d);
      R.blob(q[0], q[2], hw * (1.1 - 0.4 * (i / 5)) * (0.6 + 0.4 * k), 0.75 * k, yaw, 1.4);
    }
    R.ribbon(8, (t, side) => at(t * fur, side, hw * 0.8), m[0], m[1], m[2], (t) => (0.25 + 0.35 * k) * (1 - 0.6 * t));
    for (let i = 0; i < 8; i++) {
      const d = ((i + 0.5) / 8) * fur,
        o = (i % 2 ? 1 : -1) * hw * 0.55,
        hh = 0.06 + 0.16 * k * (0.5 + 0.5 * Math.sin(G.t * 9 + i * 2.3)),
        q = at(d);
      R.sprite(q[0] - l.dz * o, hh, q[2] + l.dx * o, 0.08 + 0.06 * k, c[0] + 0.2, c[1] + 0.2, c[2] + 0.15, 0.7 * k);
    }
    // the line in to the player's spot
    const pulse = (G.t * 1.6) % 1;
    R.ribbon(16, (t, side) => at(t * l.len, side, 0.06), L[0], L[1], L[2], (t) => k * (0.3 + 0.6 * Math.max(0, 1 - Math.abs(t - pulse) * 6)));
  }
}
// A lane racing in: its head a swell in the floor, the crawler's ripple
// scaled up (a dark heave, moss lit over it, rings running back off it and
// clods thrown up), and behind it the floor broken open to where it began,
// with pale roots breaking the surface along it, fading back. Ahead of it
// the tell's line of her glow still runs on to the lane's end.
function drawLane(l) {
  const d = Math.min(l.s * l.t, l.len),
    hx = l.x0 + l.dx * d,
    hz = l.z0 + l.dz * d,
    yaw = Math.atan2(l.dx, l.dz),
    m = MOSS_COL,
    c = MOTHER_DIRT,
    tip = MOTHER_TIP,
    hw = l.w / 2,
    y = 0.04;
  if (d > 0.05) {
    const n = Math.max(1, Math.ceil(d / 0.5));
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        x = l.x0 + l.dx * d * u,
        z = l.z0 + l.dz * d * u;
      R.blob(x, z, hw * (0.5 + 0.4 * u), 0.35 + 0.45 * u, yaw, 1.6);
    }
    R.ribbon(
      12,
      (t, side) => {
        const o = (side ? 1 : -1) * hw * 0.5 * t;
        return [l.x0 + l.dx * d * t - l.dz * o, 0.05, l.z0 + l.dz * d * t + l.dx * o];
      },
      c[0],
      c[1],
      c[2],
      (t) => 0.15 + 0.4 * t,
    );
    // roots breaking the surface behind the head, a jagged row of them,
    // each a spike of pale sprites narrowing upward
    const N = Math.min(14, Math.ceil(d / 0.6));
    for (let i = 0; i < N; i++) {
      const back = 0.4 + i * 0.6,
        o = Math.sin(i * 2.7 + l.x0) * hw * 0.6,
        x = hx - l.dx * back - l.dz * o,
        z = hz - l.dz * back + l.dx * o,
        f = 1 - i / N,
        h = (0.25 + 0.2 * Math.abs(Math.sin(i * 4.3))) * (0.4 + 0.6 * f);
      if (back > d) break;
      for (let j = 0; j < 3; j++) R.sprite(x, 0.05 + h * (j / 2), z, 0.13 * (1 - j * 0.3), tip[0], tip[1], tip[2], 0.7 * f);
      R.sprite(x, 0.05, z, 0.22, c[0], c[1], c[2], 0.45 * f);
    }
  }
  // the line on to its end
  const L = l.by.def.light,
    rest = l.len - d;
  if (rest > 0.05)
    R.ribbon(
      8,
      (t, side) => {
        const o = (side ? 1 : -1) * 0.06,
          u = d + rest * t;
        return [l.x0 + l.dx * u - l.dz * o, 0.05, l.z0 + l.dz * u + l.dx * o];
      },
      L[0],
      L[1],
      L[2],
      (t) => 0.55 * (1 - 0.4 * t),
    );
  // the head
  R.blob(hx, hz, hw * 1.3, 0.7, yaw, 1.5);
  R.flat(hx, y, hz, hw * 1.4, m[0], m[1], m[2], 0.45);
  for (let i = 0; i < 3; i++) {
    const ph = (G.t * 3 + i / 3) % 1,
      bx = hx - l.dx * ph * 1.8,
      bz = hz - l.dz * ph * 1.8,
      r = hw * (0.5 + ph * 1.1);
    R.ring(bx, y, bz, r, r + 0.08, 0.75, 0.72, 0.5, 0.55 * (1 - ph));
  }
  for (let i = 0; i < 6; i++) {
    const ph = (G.t * 2.2 + i / 6) % 1,
      an = yaw + PI + (i - 2.5) * 0.4,
      rr = hw * (0.4 + 0.9 * ph);
    R.sprite(hx + Math.sin(an) * rr, 0.1 + Math.sin(PI * ph) * 0.45, hz + Math.cos(an) * rr, 0.09, c[0] + 0.15, c[1] + 0.15, c[2] + 0.1, 0.8 * (1 - ph));
  }
}
// A growth coming up out of the floor (its rise, 06h): the floor darkens and
// breaks round it, clods of earth are thrown up and fall back, and a faint
// ring of her glow closes in, all fading as it comes clear.
function drawRise(g) {
  const k = 1 - sat(g.rise / MOTHER.rise),
    c = MOTHER_DIRT,
    L = MOTHER.light,
    r = g.r * 1.7;
  R.blob(g.x, g.z, r * (0.6 + 0.4 * k), 0.75 * (1 - 0.5 * k));
  for (let i = 0; i < 12; i++) {
    const ph = (k * 1.6 + i * 0.083) % 1,
      an = i * 2.39 + g.ph,
      d = r * (0.4 + 0.7 * ph);
    R.sprite(g.x + Math.sin(an) * d, 0.1 + Math.sin(PI * ph) * (0.5 + 0.3 * Math.abs(Math.sin(i * 4.1))), g.z + Math.cos(an) * d, 0.09 + 0.05 * (i % 3), c[0], c[1], c[2], 0.8 * (1 - ph) * (1 - k * 0.6));
  }
  R.ring(g.x, 0.04, g.z, r * (1.3 - 0.6 * k) - 0.12, r * (1.3 - 0.6 * k), L[0], L[1], L[2], 0.35 * (1 - k));
}
// The swallow's root: thick and dark, it creeps over the floor from her foot
// toward where the player stood as it began (e.sw) through the wind-up,
// slow and plain, its pale tip feeling ahead and her glow running along it.
// In the act it has arrived; while she holds the player it reaches to them,
// and in the recovery it sinks away.
function drawSwallowRoot(e) {
  if (!e.sw) return;
  const a = e.atk,
    p = G.player,
    tm = e.def.stageTm[e.phase - 1];
  let to = e.sw,
    k = 1,
    fade = 1;
  if (e.state === "wind") k = sat(e.t / (a.wind * tm));
  else if (e.state === "hold") to = p;
  else if (e.state === "rec") fade = 1 - sat(e.t / 0.6);
  else if (e.state !== "act") return;
  if (fade <= 0) return;
  const dx = to.x - e.x,
    dz = to.z - e.z,
    full = Math.hypot(dx, dz),
    ux = full > 0 ? dx / full : 0,
    uz = full > 0 ? dz / full : 1,
    s0 = Math.min(e.r * 0.8, full),
    len = (full - s0) * k,
    yaw = Math.atan2(ux, uz),
    // the point t along the root (0 at her foot) and side's edge of it, with a
    // slow sway so it reads as alive
    at = (t, side) => {
      const d = s0 + len * t,
        wv = Math.sin(d * 1.1 + G.t * 2 + e.ph) * 0.18 * t,
        wd = (side === undefined ? 0 : side ? 1 : -1) * (0.5 - 0.32 * t);
      return [e.x + ux * d - uz * (wv + wd), 0.06, e.z + uz * d + ux * (wv + wd)];
    };
  if (len <= 0.05) return;
  const n = Math.max(2, Math.ceil(len / 0.4));
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      q = at(t);
    R.blob(q[0], q[2], 0.6 - 0.35 * t, 0.85 * fade, yaw, 1.5);
  }
  R.ribbon(16, at, 0.3, 0.25, 0.18, (t) => 0.7 * fade * (1 - 0.3 * t));
  const L = e.def.light,
    pulse = (G.t * 1.5) % 1;
  R.ribbon(
    16,
    (t, side) => {
      const q = at(t),
        w = (side ? 1 : -1) * 0.07;
      return [q[0] - uz * w, 0.07, q[2] + ux * w];
    },
    L[0],
    L[1],
    L[2],
    (t) => fade * (0.45 + 0.6 * Math.max(0, 1 - Math.abs(t - pulse) * 5)),
  );
  // the pale tip, feeling ahead
  const tip = at(1),
    c = MOTHER_TIP;
  for (let i = 0; i < 4; i++) {
    const an = yaw + (i - 1.5) * 0.45 + Math.sin(G.t * 5 + i) * 0.1,
      d = 0.15 + 0.12 * i;
    R.sprite(tip[0] + Math.sin(an) * d, 0.1, tip[2] + Math.cos(an) * d, 0.12, c[0], c[1], c[2], 0.75 * fade);
  }
  R.sprite(tip[0], 0.14, tip[2], 0.28, c[0], c[1], c[2], 0.6 * fade);
}
// The wind-up: spores leak up from the vent, faster as the cap swells. The
// act: a stream of them arcs from the vent to where the burst lands (bx,
// bz, set as the wind-up ends), and a ring there brightens. Then the cloud
// where it landed, drawn as a spore cloud, fading over the recovery's first
// second.
function drawBurst(e) {
  const a = e.atk,
    c = MOTHER_SPORE,
    v = R.nodePos(e.fig.weapon);
  if (e.state === "wind") {
    const k = sat(e.t / (a.wind * e.def.stageTm[e.phase - 1]));
    for (let i = 0; i < 8; i++) {
      const ph = (G.t * (1.2 + k * 1.6) + i * 0.13) % 1,
        an = i * 2.4;
      R.sprite(v[0] + Math.sin(an) * 0.25 * ph, v[1] + ph * (0.6 + k * 0.6), v[2] + Math.cos(an) * 0.25 * ph, 0.18 + ph * 0.25, c[0], c[1], c[2], 0.55 * k * (1 - ph));
    }
    R.sprite(v[0], v[1], v[2], 0.6 + 1.2 * k, c[0], c[1], c[2], 0.35 * k);
    return;
  }
  if (e.bx === undefined) return;
  if (e.state === "act") {
    const k = sat(e.t / a.act);
    for (let i = 0; i < 16; i++) {
      const u = k - i * 0.04;
      if (u <= 0) continue;
      const x = lerp(v[0], e.bx, u),
        z = lerp(v[2], e.bz, u),
        y = lerp(v[1], 0.4, u) + Math.sin(PI * u) * 2.2;
      R.sprite(x, y, z, 0.35 + 0.2 * Math.abs(Math.sin(i * 7.1)), c[0], c[1], c[2], 0.5 * (1 - i / 16));
    }
    R.ring(e.bx, 0.04, e.bz, a.r - 0.2, a.r, c[0], c[1], c[2], 0.25 + 0.6 * k);
    R.ring(e.bx, 0.04, e.bz, (a.r - 0.2) * k, a.r * k, c[0], c[1], c[2], 0.35 * k);
    return;
  }
  if (e.state === "rec" && e.t < 1.2) drawCloud({ x: e.bx, z: e.bz, r: a.r, t: e.t }, c, 1.2, 0.03);
}
// The wind-up: cracks run out over the floor from her foot to the sweep's
// reach, dark with her glow leaking up from them, and a faint ring shows
// the reach. The act: a ring of roots breaks up at the reach and a pale wave
// runs out to it. The recovery: the ring fades.
function drawSweep(e) {
  const a = e.atk,
    L = e.def.light,
    N = 12;
  if (e.state === "wind") {
    const k = sat(e.t / (a.wind * e.def.stageTm[e.phase - 1])),
      out = e.r * 0.8 + (a.reach - e.r * 0.8) * smooth(k);
    for (let i = 0; i < N; i++) {
      const an = (i / N) * TAU + e.ph,
        jag = (t) => Math.sin(t * 9 + i * 3.7) * 0.25 * t,
        at = (t) => {
          const r = e.r * 0.8 + (out - e.r * 0.8) * t,
            s = an + jag(t) / Math.max(1, r);
          return [e.x + Math.sin(s) * r, e.z + Math.cos(s) * r];
        };
      for (let j = 0; j < 4; j++) {
        const t = (j + 0.5) / 4,
          [x, z] = at(t);
        R.blob(x, z, 0.12, 0.55 * k, an, 3);
      }
      R.ribbon(
        8,
        (t, side) => {
          const [x, z] = at(t),
            w = (side ? 1 : -1) * 0.05;
          return [x + Math.cos(an) * w, 0.05, z - Math.sin(an) * w];
        },
        L[0],
        L[1],
        L[2],
        (t) => 0.7 * k * (1 - t * 0.5),
      );
    }
    R.ring(e.x, 0.04, e.z, a.reach - 0.12, a.reach, L[0], L[1], L[2], 0.15 + 0.35 * k);
    return;
  }
  if (e.state === "act") {
    const k = sat(e.t / a.act),
      r = e.r + (a.reach - e.r) * k;
    R.ring(e.x, 0.05, e.z, r - 0.4, r, 0.85, 0.8, 0.65, 0.7 * (1 - k * 0.5));
    for (let i = 0; i < 18; i++) {
      const an = (i / 18) * TAU + e.ph,
        h = 0.2 + 0.6 * Math.sin(PI * k) * (0.6 + 0.4 * Math.abs(Math.sin(i * 5.3)));
      R.sprite(e.x + Math.sin(an) * r, h, e.z + Math.cos(an) * r, 0.22, 0.8, 0.72, 0.55, 0.7);
    }
    return;
  }
  if (e.state === "rec") {
    const f = 1 - sat(e.t / 0.6);
    if (f > 0) R.ring(e.x, 0.04, e.z, a.reach - 0.3, a.reach, L[0], L[1], L[2], 0.4 * f);
  }
}
