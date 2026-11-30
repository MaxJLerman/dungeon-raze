// ---- the Pale Mother's effects ----
// Drawn each frame beside drawGroveFx (07_render.js), from her own state:
// her spore burst (spores leaking from the swelling vent, then thrown in an
// arc to where it lands, a ring warning there, and a cloud of them when it
// lands) and her root sweep (the floor cracking round her out to its reach,
// then roots breaking up through it). Effects only (R.sprite, R.ring,
// R.ribbon, R.blob), as 07d_grovefx.js.
// Her spores, a pale teal near her light's colour.
const MOTHER_SPORE = [0.55, 0.9, 0.78];
function drawMotherFx() {
  for (const e of G.enemies) {
    if (e.type !== "mother" || e.dead || !e.vis || !e.atk) continue;
    if (e.atk.kind === "burst") drawBurst(e);
    else if (e.atk.kind === "sweep") drawSweep(e);
  }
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
