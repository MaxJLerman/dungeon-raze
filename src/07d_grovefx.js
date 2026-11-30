// ---- effects of Glowcap Grove's enemies ----
// Drawn each frame beside drawWakes (07_render.js), from the enemies' own
// state: a puffer's spray, a hidden crawler's ripple in the moss (it is
// not drawn while hidden, so this is the only sign of it), a wailcap's
// wind-up and scream, and the glow of an overgrown one clinging on. Effects only
// (R.sprite, R.ring, R.flat, R.blob), as 07b_dfx.js.
const SPORE_COL = [0.62, 0.66, 0.22],
  MOSS_COL = [0.42, 0.55, 0.3];
function drawGroveFx() {
  for (const e of G.enemies) {
    if (e.dead || Math.hypot(e.x - R.cam.x, e.z - R.cam.z) > 66) continue;
    if (e.type === "puffer") drawSpray(e);
    else if (e.type === "crawler" && e.hidden) drawRipple(e);
    else if (e.type === "wailcap") drawWail(e);
    else if (e.clingT > 0) drawCling(e);
  }
}
// The wailcap's colour, violet-pink (not the scenery caps' blue-green)
const WAIL_COL = [1, 0.42, 0.85];
// Its wind-up: a glow over the cap that pulses quicker as it comes and a
// tight ring at its foot. Its scream: rings racing out over the floor and
// a burst at the mouth, for 1.2 s, the first ring out to about its sight.
function drawWail(e) {
  if (!e.vis) return;
  const c = WAIL_COL,
    since = e.wailAt === undefined ? 9 : G.t - e.wailAt;
  if (wailWinding(e)) {
    const k = sat(e.wailT / WAIL.wind),
      pu = 0.5 + 0.5 * Math.sin(G.t * (8 + 18 * k));
    R.sprite(e.x, 1.1, e.z, 1.2 + 0.6 * k, c[0], c[1], c[2], (0.2 + 0.4 * pu) * k);
    R.ring(e.x, 0.04, e.z, 0.7 - 0.2 * pu, 0.82 - 0.2 * pu, c[0], c[1], c[2], 0.6 * k);
  }
  if (since < 1.2) {
    const m = e.fig.mouth ? R.nodePos(e.fig.mouth) : [e.x, 0.5, e.z];
    for (let i = 0; i < 3; i++) {
      const u = since / 1.2 - i * 0.12;
      if (u <= 0 || u >= 1) continue;
      const r = 0.6 + u * 9;
      R.ring(e.x, 0.05, e.z, r, r + 0.35, c[0], c[1], c[2], 0.75 * (1 - u));
      R.ring(e.x, 1.0, e.z, r * 0.7, r * 0.7 + 0.18, c[0], c[1], c[2], 0.35 * (1 - u));
    }
    if (since < 0.5) R.sprite(m[0], m[1], m[2], 0.9 + since * 2, c[0], c[1], c[2], 0.8 * (1 - since / 0.5));
  }
}
// An overgrown one clinging on: a pulsing glow of its caps' colour over its
// back and a faint ring at its feet, so one more hit is seen to finish it.
function drawCling(e) {
  if (!e.vis || e.dead) return;
  const k = clingK(e),
    c = GROVE_GLOW[0].c,
    pu = 0.75 + 0.25 * Math.sin(G.t * 9),
    sc = e.fig.o.sc;
  if (!k) return;
  R.sprite(e.x, 1.2 * sc, e.z, 1.3 * sc, c[0], c[1], c[2], 0.55 * k * pu);
  R.ring(e.x, 0.05, e.z, e.r + 0.2, e.r + 0.45, c[0], c[1], c[2], 0.5 * k * pu);
}
// The wind-up leaks a few spores from the vent; the act throws a cone of them
// out to the spray's reach within its arc, which drifts and thins over the
// first part of the recovery. Seeded by the puff's index, so it holds still
// in a still frame.
function drawSpray(e) {
  const a = e.atk;
  if (!e.vis || !a || a.kind !== "spray" || !e.fig.weapon) return;
  const v = R.nodePos(e.fig.weapon, 0, 0, 0.08),
    c = SPORE_COL;
  if (e.state === "wind") {
    const k = sat(e.t / a.wind);
    for (let i = 0; i < 5; i++) {
      const ph = (G.t * 1.6 + i * 0.21) % 1;
      R.sprite(v[0] + Math.sin(i * 2.1) * 0.1, v[1] + ph * 0.3, v[2] + Math.cos(i * 2.1) * 0.1, 0.12 + ph * 0.12, c[0], c[1], c[2], 0.5 * k * (1 - ph));
    }
    return;
  }
  const s = e.state === "act" ? e.t : e.state === "rec" ? a.act + e.t : 9,
    life = a.act + 0.7;
  if (s >= life) return;
  const fade = 1 - sat((s - a.act) / 0.7);
  for (let i = 0; i < 26; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898)),
      h2 = Math.abs(Math.sin(i * 78.233)),
      h3 = Math.abs(Math.sin(i * 39.425)),
      go = sat(s / (a.act * (0.5 + 0.7 * h1))),
      d = 0.3 + (a.reach - 0.3) * go * (0.65 + 0.35 * h2),
      an = e.yaw + (h3 * 2 - 1) * a.arc * (0.4 + 0.6 * go),
      x = v[0] + Math.sin(an) * d,
      z = v[2] + Math.cos(an) * d,
      y = lerp(v[1], 0.5 + 0.6 * h2, go) + s * 0.15,
      sz = 0.2 + 0.55 * go * (0.7 + 0.3 * h1),
      g = 0.75 + 0.25 * h2;
    R.sprite(x, y, z, sz, c[0] * g, c[1] * g, c[2], 0.32 * fade * (0.6 + 0.4 * h3));
  }
  // the burst at the vent
  if (e.state === "act") R.sprite(v[0], v[1], v[2], 0.6, 0.85, 0.9, 0.4, 0.7 * (1 - sat(e.t / a.act)));
}
// Under the floor and moving: the moss heaves over it, a dark swell with a
// faint ring trailing behind. Still: a slow faint pulse. In the tell (its
// snare's wind-up, crawlerTell): rings run out from it toward the player's
// feet, brighter as it comes, with root tips pricking up through the moss.
function drawRipple(e) {
  const t = G.t,
    y = 0.03,
    c = MOSS_COL;
  if (crawlerTell(e)) {
    const a = e.def.atks.snare,
      k = sat(e.t / a.wind);
    R.blob(e.x, e.z, 0.6 + 0.5 * k, 0.5 + 0.3 * k);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 2.4 + i / 3) % 1,
        r = 0.2 + ph * 1.3;
      R.ring(e.x, y, e.z, r, r + 0.08, 0.75, 0.72, 0.5, (0.25 + 0.6 * k) * (1 - ph));
    }
    R.flat(e.x, y, e.z, 0.9 + 0.4 * k, c[0], c[1], c[2], 0.25 + 0.35 * k);
    for (let i = 0; i < 6; i++) {
      const an = i * 1.05 + e.ph,
        rr = 0.35 + 0.5 * Math.abs(Math.sin(i * 4.1)),
        hh = 0.06 + 0.12 * k * (0.5 + 0.5 * Math.sin(t * 9 + i * 2));
      R.sprite(e.x + Math.sin(an) * rr, hh, e.z + Math.cos(an) * rr, 0.07 + 0.05 * k, 0.85, 0.78, 0.55, 0.6 * k);
    }
    return;
  }
  const mv = sat(e.speed / e.def.speed);
  if (mv > 0.1) {
    const fx = Math.sin(e.yaw),
      fz = Math.cos(e.yaw);
    R.blob(e.x, e.z, 0.55, 0.45 * mv, e.yaw, 1.5);
    R.flat(e.x, y, e.z, 0.6, c[0], c[1], c[2], 0.22 * mv);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.8 + i / 3) % 1,
        bx = e.x - fx * ph * 1.4,
        bz = e.z - fz * ph * 1.4,
        r = 0.25 + ph * 0.6;
      R.ring(bx, y, bz, r, r + 0.06, c[0], c[1], c[2], 0.35 * mv * (1 - ph));
    }
    return;
  }
  const pu = 0.5 + 0.5 * Math.sin(t * 1.3 + e.ph);
  R.ring(e.x, y, e.z, 0.35 + 0.2 * pu, 0.42 + 0.2 * pu, c[0], c[1], c[2], 0.1 * pu);
}
