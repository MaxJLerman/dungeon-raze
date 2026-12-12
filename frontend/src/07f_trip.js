// ---------- the bad trip, drawn ----------
// The Pale Mother's spores make the world lie (G.trip and tripUpdate in
// 06h_mother.js; docs/notes/grove.md, "The bad trip", and rendering.md).
// render() turns the hue and raises the saturation of everything solid through
// the lit shader (R.trip), darkens the enemies and draws them larger on screen
// only (tripDraw: never through o.sc), and draws false shapes at the edges of
// view (tripGhosts). The player and a mate are drawn true. Nothing here is
// game state: what can be hit and what hits stay as they are.

// The false shapes: at most max at once, each living life seconds and
// shrinking out over the last fade of it, near to far metres from the camera,
// only while the trip is over from, gap the least and most wait between two
// (s), y the height and w the half width (m, across the view) their place on
// screen is judged by, and the Grove types whose form they take (not the
// lurkcap, which is drawn as a cap).
const TRIP_GHOST = {
  max: 3,
  life: 1.2,
  fade: 0.4,
  near: 6,
  far: 14,
  from: 0.3,
  gap: [0.3, 0.9],
  y: 1,
  w: 1,
  types: ["puffer", "crawler", "wailcap", "ohusk", "obrute", "ospit"],
};
// { type, x, z, yaw, t }: never in G.enemies, never a target, never a sound
const tripGhosts = [];
// one figure of each type, made the first time one is drawn
const tripFigs = {};
let tripGhostT = 0,
  tripGhostGap = 0;
// The turn of the hue at a trip of 1 (radians), drifting slowly; held still
// under reduced motion.
function tripHue(t) {
  return G.rm ? 0.9 : 0.9 + 0.35 * Math.sin(t * 0.3);
}
// How much larger an enemy is drawn at trip k, pulsing; without the pulse
// under reduced motion.
function tripScale(e, k) {
  return G.rm ? 1 + 0.4 * k : 1 + 0.4 * k * (0.85 + 0.15 * Math.sin(G.t * 3 + e.ph));
}
// An enemy's figure drawn at trip k: its root scaled by tripScale times o.sc
// for the draw and put back after, so nothing that reads o.sc or the root
// sees it. R.nodePos then follows the larger figure this frame.
function tripDraw(e, k) {
  const f = e.fig;
  if (!(k > 0)) return void R.drawNode(f.root, f.rim);
  const s = f.root.s,
    s0 = s[0],
    s1 = s[1],
    s2 = s[2];
  s[0] = s[1] = s[2] = tripScale(e, k) * f.o.sc;
  R.drawNode(f.root, f.rim);
  s[0] = s0;
  s[1] = s1;
  s[2] = s2;
}
// Whether a false shape at x, z lies on screen out of its middle third
// (|x - 0.5| > 1/6 of the width): its point at TRIP_GHOST.y and the points
// TRIP_GHOST.w to each side of it across the view, all on one side, so no
// part of a broad body reaches in. With on, its point is also well inside
// the screen's sides. Read against this frame's camera.
function tripSide(x, z, on) {
  const T = TRIP_GHOST,
    W = canvas.clientWidth,
    rx = R.cam.rx * T.w,
    rz = R.cam.rz * T.w,
    s = R.toScreen(x, T.y, z),
    a = R.toScreen(x - rx, T.y, z - rz),
    b = R.toScreen(x + rx, T.y, z + rz);
  if (!s || !a || !b) return false;
  const u = s[0] / W,
    side = Math.sign(u - 0.5);
  for (const q of [u, a[0] / W, b[0] / W]) if ((q - 0.5) * side <= 1 / 6) return false;
  return !on || (u > 0.03 && u < 0.97);
}
// Once a frame, after the camera is set: the false shapes age by the game's
// clock (so a pause holds them) and go at the end of their life or once the
// camera brings one into the middle third. While the trip is over
// TRIP_GHOST.from a new one comes after a random gap, on open floor in sight
// of the player, near to far from the camera, off to a side of the view.
// None with no trip or under reduced motion.
function tripGhostsStep(k) {
  const T = TRIP_GHOST,
    dt = clamp(G.t - tripGhostT, 0, 0.25);
  tripGhostT = G.t;
  if (!(k > 0) || G.rm) {
    tripGhosts.length = 0;
    return;
  }
  for (let i = tripGhosts.length - 1; i >= 0; i--) {
    const g = tripGhosts[i];
    g.t += dt;
    if (g.t >= T.life || !tripSide(g.x, g.z)) tripGhosts.splice(i, 1);
  }
  tripGhostGap -= dt;
  if (k <= T.from || tripGhostGap > 0 || tripGhosts.length >= T.max) return;
  const p = G.player,
    w = G.world;
  for (let i = 0; i < 8; i++) {
    const a = cam.yaw + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.6),
      d = T.near + Math.random() * (T.far - T.near),
      x = R.cam.x + Math.sin(a) * d,
      z = R.cam.z + Math.cos(a) * d;
    if (w.fieldAt(x, z) < 0.8 || !w.los(p.x, p.z, x, z) || !tripSide(x, z, true)) continue;
    tripGhosts.push({
      type: T.types[(Math.random() * T.types.length) | 0],
      x,
      z,
      yaw: Math.atan2(p.x - x, p.z - z),
      t: 0,
    });
    tripGhostGap = T.gap[0] + Math.random() * (T.gap[1] - T.gap[0]);
    return;
  }
}
// The false shapes, dark (R.trip's dark at 1) and warped as the enemies are,
// each shrinking out over its last TRIP_GHOST.fade seconds.
function drawTripGhosts(k, hue) {
  if (!tripGhosts.length) return;
  R.trip(k, hue, 1);
  for (const g of tripGhosts) {
    const f = tripFigs[g.type] || (tripFigs[g.type] = makeEnemyFig(g.type)),
      r = f.root,
      sc = f.o.sc * Math.min(1, (TRIP_GHOST.life - g.t) / TRIP_GHOST.fade);
    r.p[0] = g.x;
    r.p[1] = 0;
    r.p[2] = g.z;
    r.r[1] = g.yaw;
    r.s[0] = r.s[1] = r.s[2] = sc;
    R.drawNode(r, null);
  }
}
