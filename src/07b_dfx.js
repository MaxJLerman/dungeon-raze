// ---- effects of the D gate's enemies ----
// A bloater's poison cloud: drifting green sprites inside its radius that thin
// out over its life, a faint ring on the water at its edge, and a bright puff
// at the start of the burst. Everything is additive, so overlapping puffs
// thicken the gas. A puffer's spore cloud (kind "spore", SPORE) is drawn the
// same way in a dusty yellow-green, its ring on the moss.
function drawClouds() {
  for (const c of G.clouds) {
    const spore = c.kind === "spore";
    drawCloud(c, spore ? [0.62, 0.66, 0.22] : [0.2, 0.75, 0.1], spore ? SPORE.life : CLOUD.life, spore ? 0.03 : -0.25);
  }
}
// One cloud of puffs ({ x, z, r, t }) in colour col over a life of life
// seconds, its ring at height ry; drawClouds' look, which the Pale Mother's
// spore burst shares (07e_motherfx.js).
function drawCloud(c, col, life, ry) {
  const k = sat(c.t / life),
    fade = sat(c.t / 0.12) * (1 - k) * (1 - k * 0.3),
    seed = c.x * 12.9898 + c.z * 78.233;
  const PUFFS = 18;
  for (let i = 0; i < PUFFS; i++) {
    // each puff circles slowly at its own radius and rises as it thins
    const h = Math.abs(Math.sin(seed + i * 7.31)),
      h2 = Math.abs(Math.sin(seed * 1.7 + i * 3.17)),
      a = (i / PUFFS) * TAU + c.t * (0.35 + h * 0.3) * (i & 1 ? 1 : -1) + h2 * 6,
      rr = c.r * (0.1 + 0.85 * h2) * (0.85 + 0.15 * Math.sin(c.t * 1.3 + i)),
      y = -0.1 + 0.3 * h + c.t * (0.1 + 0.12 * h2) + 0.15 * Math.sin(c.t * 1.9 + i * 2),
      s = (0.5 + 0.8 * h) * (0.8 + 0.4 * sat(c.t / 1.2)),
      g = 0.65 + 0.3 * h;
    R.sprite(c.x + Math.sin(a) * rr, y, c.z + Math.cos(a) * rr, s, col[0] * g, col[1] * g, col[2], 0.26 * fade);
  }
  // the dense core, and the burst's flash
  R.sprite(c.x, 0.15 + c.t * 0.1, c.z, c.r * 0.7, col[0] + 0.1, col[1] + 0.1, col[2] + 0.1, 0.1 * fade);
  const b = sat(1 - c.t / 0.3);
  if (b > 0) R.sprite(c.x, 0.2, c.z, c.r * 1.3, 0.7, 1, 0.5, 0.7 * b);
  R.ring(c.x, ry, c.z, c.r * 0.9, c.r, col[0] + 0.1, col[1] + 0.15, col[2] + 0.1, 0.45 * fade);
}
// An eel's shock: every point of the shocked body's water on a 1 m lattice
// over its room (12 m round the body's middle when it has none) lights bright
// blue-white and crackles with short bright streaks for EEL.lit s. Only
// points where bodyAt is that body's id, so another pool stays dark. An eel
// that is gathering the charge shows a gathering glow on the water along it.
function drawShocks() {
  const w = G.world;
  for (const s of G.shocks) {
    const b = w.bodies[s.body];
    if (!b) continue;
    const n = s.room,
      x0 = n ? n.x - n.hw : b.x - 12,
      x1 = n ? n.x + n.hw : b.x + 12,
      z0 = n ? n.z - n.hd : b.z - 12,
      z1 = n ? n.z + n.hd : b.z + 12,
      k = sat(s.t / s.dur),
      env = sat(s.t / 0.04) * (1 - k * k),
      step = Math.floor(G.t * 24);
    for (let x = Math.ceil(x0); x <= x1; x++)
      for (let z = Math.ceil(z0); z <= z1; z++) {
        if (w.waterAt(x, z) < 0.5 || w.bodyAt(x, z) !== s.body) continue;
        const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233)),
          fl = 0.7 + 0.3 * Math.abs(Math.sin(step * 1.7 + h * 40));
        R.flat(x, 0.05, z, 1.1, 0.3, 0.55, 1, 0.75 * env * fl);
        R.flat(x, 0.06, z, 0.7, 0.85, 0.95, 1, 0.4 * env * fl);
        // a crackling streak up off the water, a new shape every 1/24 s
        const q = Math.abs(Math.sin(x * 4.37 + z * 9.11 + step * 2.9));
        if (q < 0.45) {
          const a = q * 40,
            ln = 0.5 + 0.9 * h,
            sx = Math.sin(a),
            sz = Math.cos(a);
          R.ribbon(
            4,
            (t, side) => {
              const j = Math.sin(t * 17 + a * 5 + step) * 0.12;
              return [
                x + sx * ln * t + j * sz + (side ? 0.035 : 0),
                0.08 + t * (0.25 + 0.5 * h),
                z + sz * ln * t - j * sx,
              ];
            },
            0.8,
            0.95,
            1,
            (t) => 0.9 * env * (1 - t * 0.7),
          );
        }
      }
    // a tall flash over the middle of the water at the moment of the shock
    const f = sat(1 - s.t / 0.15);
    if (f > 0) R.sprite(b.x, 0.5, b.z, 3.2, 0.5, 0.75, 1, 0.4 * f);
  }
  // the charge gathering: glows along a glowing eel, strengthening to the shock
  for (const e of G.enemies) {
    if (e.type !== "eel" || e.dead || !(e.glowT > 0) || !e.vis) continue;
    const g = sat(1 - e.glowT / EEL.glow),
      fl = 0.7 + 0.3 * Math.sin(G.t * 40);
    for (let i = 0; i < 6; i++) {
      const d = i * 0.6;
      R.sprite(e.x - Math.sin(e.yaw) * d, 0.12, e.z - Math.cos(e.yaw) * d, 0.5 + 0.5 * g, 0.4, 0.75, 1, (0.15 + 0.45 * g) * fl);
    }
    R.ring(e.x, 0.06, e.z, 0.6 + 2.2 * g, 0.7 + 2.2 * g, 0.4, 0.75, 1, 0.5 * (1 - g * 0.5));
  }
}
// A siren's song: while it pulls, pale rings travel from her to the player,
// each standing across the line between them and closing as it nears them,
// and slow rings spread on the water round her.
function drawSongs() {
  const p = G.player,
    wl = -WATER.sink + 0.03;
  for (const e of G.enemies) {
    if (e.type !== "siren" || e.dead || !e.vis || !e.sing) continue;
    const dx = p.x - e.x,
      dz = p.z - e.z,
      d = Math.hypot(dx, dz) || 1,
      rx = -dz / d,
      rz = dx / d;
    for (let i = 0; i < 4; i++) {
      // 0 leaving her mouth, 1 reaching the player
      const k = (G.t * 0.8 + i / 4) % 1,
        cx = e.x + dx * k,
        cz = e.z + dz * k,
        cy = lerp(0.65, feetY(p) + 1.15, k),
        rr = lerp(0.75, 0.3, k),
        a = 0.55 * Math.sin(PI * k);
      R.ribbon(
        20,
        (t, side) => {
          const an = t * TAU,
            r = rr + (side ? 0.07 : 0);
          return [cx + rx * Math.cos(an) * r, cy + Math.sin(an) * r, cz + rz * Math.cos(an) * r];
        },
        0.75,
        0.95,
        1,
        () => a,
      );
    }
    for (let i = 0; i < 2; i++) {
      const k = (G.t * 0.5 + i / 2) % 1,
        r = 0.7 + 2.2 * k;
      R.ring(e.x, wl, e.z, r - 0.06, r, 0.65, 0.9, 0.95, 0.45 * (1 - k));
    }
  }
}
// Where a siren swimming under will come up, for the last SIREN.tell s of
// the swim (sirenTell): bubbles boil up over the spot, more and faster as she
// nears, with a churn and two rings widening from it on the water only.
function drawSirenTell() {
  const w = G.world,
    wl = -WATER.sink + 0.03,
    foam = [0.72, 0.95, 0.9];
  for (const e of G.enemies) {
    if (e.type !== "siren" || e.dead || !sirenTell(e)) continue;
    const h = e.hop,
      x0 = h.tx,
      z0 = h.tz;
    if (Math.hypot(x0 - R.cam.x, z0 - R.cam.z) > 66) continue;
    const t = G.t,
      k = sat(1 - h.left / SIREN.tell),
      n = 5 + Math.round(k * 11);
    for (let i = 0; i < n; i++) {
      const ph = (t * (1.6 + k * 2.4) + i * 0.173) % 1,
        q = Math.sin(i * 78.233 + Math.floor(t * 2 + i * 0.173) * 3.7),
        rr = (0.2 + Math.abs(q) * 0.7) * (0.6 + 0.4 * k),
        an = q * 20 + i,
        x = x0 + Math.sin(an) * rr,
        z = z0 + Math.cos(an) * rr;
      if (w.waterAt(x, z) < 0.5) continue;
      R.sprite(x, wl + ph * (0.15 + 0.3 * k), z, 0.09 + 0.09 * k, foam[0], foam[1], foam[2], (0.6 + 0.4 * k) * (1 - ph));
    }
    R.flat(x0, wl, z0, 0.6 + 0.5 * k, foam[0], foam[1], foam[2], 0.35 + 0.45 * k);
    for (let i = 0; i < 2; i++) {
      const q = (t * (0.9 + k) + i / 2) % 1,
        r = 0.4 + 1.4 * q;
      R.ribbon(
        24,
        (u, sd) => {
          const an = u * TAU,
            rr = sd ? r : r - 0.08;
          return [x0 + Math.cos(an) * rr, wl, z0 + Math.sin(an) * rr];
        },
        foam[0],
        foam[1],
        foam[2],
        (u) => (w.waterAt(x0 + Math.cos(u * TAU) * r, z0 + Math.sin(u * TAU) * r) >= 0.5 ? (0.5 + 0.4 * k) * (1 - q) : 0),
      );
    }
  }
}
// Old Sluicejaw under the water. Swimming, a V of foam spreads back from
// just ahead of its head along its heading, brighter the faster it goes, with
// a few bubbles over its back; rising, bubbles boil up over the spot and a
// ring widens on the water, both quickening toward the burst. Everything is
// drawn on water only, so no wake ever crosses dry floor.
function drawWakes() {
  const w = G.world,
    wl = -WATER.sink + 0.03,
    wet = (x, z) => w.waterAt(x, z) >= 0.5,
    foam = [0.7, 0.88, 0.82];
  // a ring on the water that fades out where it would cross dry floor
  const waterRing = (x, z, r0, r1, a) =>
    R.ribbon(
      32,
      (t, s) => {
        const an = t * TAU,
          rr = s ? r1 : r0;
        return [x + Math.cos(an) * rr, wl, z + Math.sin(an) * rr];
      },
      foam[0],
      foam[1],
      foam[2],
      (t) => (wet(x + Math.cos(t * TAU) * r1, z + Math.sin(t * TAU) * r1) ? a : 0),
    );
  for (const e of G.enemies) {
    if (e.type !== "croc" || e.dead || (e.mode !== "under" && e.mode !== "rise")) continue;
    if (Math.hypot(e.x - R.cam.x, e.z - R.cam.z) > 66) continue;
    const t = G.t;
    if (e.mode === "under") {
      const k = sat(e.speed / (CROC.swim * 0.5)),
        fx = Math.sin(e.yaw),
        fz = Math.cos(e.yaw),
        // right of its heading: (-cos yaw, sin yaw)
        rx = -fz,
        rz = fx,
        hx = e.x + fx * 1.4,
        hz = e.z + fz * 1.4;
      if (k > 0.1) {
        // the bow wave, then the two arms of the V, each puff drifting outward
        if (wet(hx, hz)) R.flat(hx, wl, hz, 0.9, foam[0], foam[1], foam[2], 0.9 * k);
        for (let i = 1; i <= 12; i++)
          for (const sd of [-1, 1]) {
            const d = i * 0.5,
              j = Math.sin(t * 7 + i * 1.9 + sd) * 0.12,
              sp = d * 0.42 + j,
              x = hx - fx * d + rx * sd * sp,
              z = hz - fz * d + rz * sd * sp;
            if (!wet(x, z)) continue;
            const a = k * (1 - i / 13) * (0.8 + 0.2 * Math.sin(t * 11 + i));
            R.flat(x, wl, z, 0.4 + d * 0.07, foam[0], foam[1], foam[2], 1.1 * a);
          }
        // the trail of churned water over its back
        for (let i = 0; i < 6; i++) {
          const d = i * 0.6,
            x = e.x - fx * d,
            z = e.z - fz * d;
          if (wet(x, z)) R.flat(x, wl, z, 0.6, foam[0], foam[1], foam[2], 0.5 * k * (1 - i / 6));
        }
      }
      // a few bubbles over it, rising and bursting at the surface
      for (let i = 0; i < 4; i++) {
        const ph = (t * 1.3 + i * 0.37) % 1,
          h = Math.sin(i * 12.9898 + Math.floor(t * 1.3 + i * 0.37) * 4.1),
          x = e.x + Math.sin(h * 9) * 0.7,
          z = e.z + Math.cos(h * 7) * 0.7;
        if (wet(x, z)) R.sprite(x, wl + ph * 0.15, z, 0.1 + ph * 0.08, 0.8, 0.95, 0.9, 0.9 * (1 - ph));
      }
      // near a shaft its dark shape shows through the water: the shaft's
      // light lies on the water round it, in two soft bands out from the
      // outline of its body (an ellipse along its heading, a little back of
      // its middle for the tail), and none on the body, which a blob darkens
      // further. Additive light is drawn after blobs, so it is kept off the
      // body rather than drawn under it. Full out to CROC_SHADOW_FADE short
      // of CROC.shadowR and fading to nothing there (the water nearest a
      // shaft is 3 to 4 m from it).
      let sh = 0;
      if (wet(e.x, e.z))
        for (const h of w.shafts)
          sh = Math.max(sh, sat((CROC.shadowR - Math.hypot(e.x - h.x, e.z - h.z)) / CROC_SHADOW_FADE));
      if (sh > 0) {
        const cx = e.x - fx * 0.6,
          cz = e.z - fz * 0.6,
          bw = 0.9,
          bl = 2.7,
          sky = SEWER_SKY,
          fl = sh * (0.9 + 0.1 * Math.sin(t * 1.7)),
          band = (d0, d1, a) =>
            R.ribbon(
              40,
              (q, s) => {
                const an = q * TAU,
                  d = s ? d1 : d0,
                  c = Math.cos(an) * (bw + d),
                  n = Math.sin(an) * (bl + d);
                return [cx + rx * c + fx * n, wl + 0.01, cz + rz * c + fz * n];
              },
              sky[0],
              sky[1],
              sky[2],
              () => a * fl,
            );
        band(0, 1.4, 0.55);
        band(0.6, 3.2, 0.3);
        R.blob(cx, cz, bw, 0.95 * sh, e.yaw, bl / bw, wl + 0.02);
      }
      continue;
    }
    // rising: k runs 0 to 1 over the warning
    const k = sat(1 - e.modeT / CROC.warn),
      n = 6 + Math.round(k * 14);
    for (let i = 0; i < n; i++) {
      const ph = (t * (1.6 + k * 2.4) + i * 0.173) % 1,
        h = Math.sin(i * 78.233 + Math.floor(t * 2 + i * 0.173) * 3.7),
        rr = (0.3 + Math.abs(h) * 1.2) * (0.6 + 0.4 * k),
        an = h * 20 + i,
        x = e.x + Math.sin(an) * rr,
        z = e.z + Math.cos(an) * rr;
      if (!wet(x, z)) continue;
      R.sprite(x, wl + ph * (0.2 + 0.4 * k), z, 0.12 + 0.12 * k, 0.8, 0.95, 0.9, (0.6 + 0.4 * k) * (1 - ph));
    }
    // the churn over the spot, and the rings widening from it
    R.flat(e.x, wl, e.z, 1.0 + 0.8 * k, foam[0], foam[1], foam[2], 0.45 + 0.5 * k);
    for (let i = 0; i < 2; i++) {
      const q = (t * (0.9 + k) + i / 2) % 1,
        r = 0.6 + 2.2 * q;
      waterRing(e.x, e.z, r - 0.12, r, (0.6 + 0.5 * k) * (1 - q));
    }
  }
}
// Old Sluicejaw's tunnel phase. While it goes on through the wall to the next
// mouth (the warn), that mouth surges: foam boils over its lip and pours down
// its fall in a thick sheet, splashing out on the water below, and two amber
// eyes glow in the dark of the outlet, all growing toward the moment it shows.
function drawMouths() {
  const w = G.world,
    wl = -WATER.sink + 0.03,
    foam = [0.72, 0.9, 0.84];
  for (const e of G.enemies) {
    const T = e.tun;
    if (e.type !== "croc" || e.dead || e.mode !== "tunnel" || !T || T.sub !== "warn") continue;
    const m = w.wallTunnels[T.list[T.k]];
    if (!m || Math.hypot(m.x - R.cam.x, m.z - R.cam.z) > 80) continue;
    const k = sat(1 - T.t / CROC.mouthWarn),
      t = G.t,
      fx = Math.sin(m.yaw),
      fz = Math.cos(m.yaw),
      // right of the outlet's facing
      rx = -fz,
      rz = fx,
      y0 = m.y - 0.8,
      E = SEWER.mouthOut,
      hw = SEWER.mouthHW * 0.85,
      at = (l, out, y) => [m.x + rx * l + fx * out, y, m.z + rz * l + fz * out],
      fall = Math.sqrt((2 * (y0 - wl)) / 9.8),
      g = 0.45 + 0.55 * k;
    // the sheet: foam leaving the lip and falling faster and faster
    const N = 14 + Math.round(26 * k);
    for (let i = 0; i < N; i++) {
      const h = Math.abs(Math.sin(i * 12.9898 + m.x)),
        u = (t * (0.9 + 0.5 * h) + i * 0.137) % 1,
        tau = u * fall,
        l = (h * 2 - 1) * hw,
        [x, , z] = at(l, E + (1.2 + 1.4 * k) * tau, 0),
        y = y0 - 4.9 * tau * tau;
      R.sprite(x, y, z, 0.16 + 0.28 * u, foam[0], foam[1], foam[2], g * (0.75 - 0.35 * u));
    }
    // boiling over the lip
    for (let i = 0; i < 7; i++) {
      const l = (i / 6 - 0.5) * 2 * hw,
        b = 0.5 + 0.5 * Math.sin(t * 9 + i * 2.3),
        [x, y, z] = at(l, E * (0.4 + 0.6 * b), y0 + 0.08 + 0.12 * b * k);
      R.sprite(x, y, z, 0.3 + 0.15 * b, foam[0], foam[1], foam[2], g * 0.7);
    }
    // where it lands: churned foam and rings on the water
    const [lx, , lz] = at(0, E + (1.2 + 1.4 * k) * fall * 0.85, 0);
    if (w.waterAt(lx, lz) >= 0.5) {
      R.flat(lx, wl, lz, 1.2 + 0.8 * k, foam[0], foam[1], foam[2], 0.35 + 0.5 * k);
      for (let i = 0; i < 2; i++) {
        const q = (t * 1.4 + i / 2) % 1,
          r = 0.5 + 1.8 * q;
        R.ring(lx, wl, lz, r - 0.1, r, foam[0], foam[1], foam[2], g * 0.6 * (1 - q));
      }
    }
    // the eyes in the dark, a little blink now and then
    const blink = Math.sin(t * 2.3 + m.x) > 0.96 ? 0.15 : 1,
      a = (0.35 + 0.9 * k) * blink;
    for (const s of [-1, 1]) {
      const [x, y, z] = at(s * 0.24, 0.16, m.y - 0.35);
      R.sprite(x, y, z, 0.11, 1, 0.78, 0.22, 1.6 * a);
      R.sprite(x, y, z, 0.32, 1, 0.6, 0.12, 0.45 * a);
    }
  }
}
// A spiked plate in flight: a pale disc spinning flat, six spikes round its
// rim and a faint trail behind it.
function drawPlate(pr) {
  const c = pr.c,
    sp = Math.hypot(pr.vx, pr.vz) || 1,
    bx = pr.vx / sp,
    bz = pr.vz / sp,
    spin = G.t * 16 + pr.x * 0.3;
  R.sprite(pr.x, pr.y, pr.z, 0.24, c[0], c[1], c[2], 1.3);
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * TAU;
    R.sprite(pr.x + Math.cos(a) * 0.3, pr.y + Math.sin(a * 2) * 0.03, pr.z + Math.sin(a) * 0.3, 0.08, 1, 0.97, 0.85, 1.5);
  }
  for (let i = 1; i <= 3; i++)
    R.sprite(pr.x - bx * 0.3 * i, pr.y - (pr.vy || 0) * 0.02 * i, pr.z - bz * 0.3 * i, 0.18 * (1 - i * 0.22), c[0] * 0.6, c[1] * 0.8, c[2] * 0.6, 0.5 - i * 0.12);
}
// The falling ceiling's warning, for each chunk still in the air: grit
// pouring from the roof over the spot through a haze of dust, a puff where
// it gives way, grit kicking up off the floor, the rock's shadow darkening
// and a ring at CROC.fallR, with a second ring closing in from it to the
// centre as it comes, landing as the two meet. The rock itself falls over
// the last 0.3 s (drawChunks). A chunk may carry its own warn, fallR and
// rockR (a capsule of the Warden for two's seal); one without them is the
// crocodile's.
function drawDust() {
  const dust = [0.8, 0.7, 0.56],
    warm = [1, 0.62, 0.3];
  for (const c of G.chunks) {
    if (c.id || Math.hypot(c.x - R.cam.x, c.z - R.cam.z) > 80) continue;
    const fallR = c.fallR || CROC.fallR,
      k = sat(1 - c.t / (c.warn || CROC.fallWarn)),
      t = G.t,
      top = c.ceil,
      a = 0.5 + 0.5 * k;
    // the grit, falling faster and faster
    for (let i = 0; i < 26; i++) {
      const h = Math.abs(Math.sin(i * 12.9898 + c.seed)),
        h2 = Math.abs(Math.sin(i * 78.233 + c.seed * 0.7)),
        u = (t * (0.7 + 0.6 * h) + h2) % 1,
        rr = fallR * 0.6 * h2,
        q = h * TAU;
      R.sprite(c.x + Math.sin(q) * rr, top * (1 - u * u), c.z + Math.cos(q) * rr, 0.1 + 0.16 * h, dust[0], dust[1], dust[2], 0.9 * a);
    }
    // the haze in the column, and the puff at the roof
    for (let i = 0; i < 5; i++) {
      const y = top * (0.12 + 0.2 * i),
        s = 0.9 + 0.25 * Math.sin(t * 2 + i * 1.7);
      R.sprite(c.x, y, c.z, s, dust[0], dust[1], dust[2], 0.12 * a);
    }
    R.sprite(c.x, top - 0.4, c.z, 1.6 + k, dust[0], dust[1], dust[2], 0.35 * a);
    // grit kicking up where it lands
    for (let i = 0; i < 6; i++) {
      const h = Math.abs(Math.sin(i * 4.37 + c.seed * 0.3)),
        u = (t * 2.2 + h) % 1,
        q = h * TAU * 3;
      R.sprite(c.x + Math.sin(q) * (0.3 + 0.6 * u), 0.05 + 0.35 * u * (1 - u), c.z + Math.cos(q) * (0.3 + 0.6 * u), 0.22, dust[0], dust[1], dust[2], 0.5 * a * (1 - u));
    }
    R.blob(c.x, c.z, (c.rockR || CROC.rockR) * (0.6 + 0.5 * k), 0.45 + 0.5 * k);
    const pulse = 0.75 + 0.25 * Math.sin(t * 18),
      r = fallR * (1 - k);
    R.ring(c.x, 0.06, c.z, fallR - 0.1, fallR, warm[0], warm[1], warm[2], 1.2 * a * pulse);
    if (r > 0.12) R.ring(c.x, 0.06, c.z, r - 0.1, r, warm[0], warm[1], warm[2], 0.9 * a);
  }
}
