// ---------- ink blots: drawing ----------
// The blots (06f_blots.js) drawn onto #blots, a canvas over the game and under
// the HUD and the controls. Not in the co-op host copy: it touches the DOM.
const blotCv = $("blots"),
  blotCx = blotCv.getContext("2d");
// One blot: an irregular splat that stays inside its radius, drawn from its
// seed so it is the same shape each frame. A body of 11 to 16 points, joined by
// curves, with spikes and dips, and a few droplets round it.
function blotSplat(cx, x, y, R, seed) {
  const rn = rng(seed),
    n = 11 + ((rn() * 6) | 0),
    pts = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + rn() * 0.5) / n) * Math.PI * 2,
      k = rn() < 0.3 ? 0.92 + rn() * 0.08 : 0.6 + rn() * 0.28;
    pts.push([x + Math.cos(a) * R * k, y + Math.sin(a) * R * k]);
  }
  cx.beginPath();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  cx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    cx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  cx.fill();
  // droplets, each wholly inside the radius
  const drops = 3 + ((rn() * 4) | 0);
  for (let i = 0; i < drops; i++) {
    const a = rn() * Math.PI * 2,
      rd = R * (0.05 + rn() * 0.09),
      d = R * (0.62 + rn() * 0.2);
    cx.beginPath();
    cx.arc(x + Math.cos(a) * Math.min(d, R - rd), y + Math.sin(a) * Math.min(d, R - rd), rd, 0, Math.PI * 2);
    cx.fill();
  }
}
// Every frame: G.view takes the window's shape for the rules. With no blots
// the canvas is 0 by 0 and hidden, so no page and no world without them pays
// for a layer; with some it takes the window's size in device pixels, the
// ratio capped at 1.5 as R.resize caps the game's (a resize or a turn of the
// phone changes it), and the blots are drawn at their shares of it.
function drawBlots() {
  G.view = { w: innerWidth, h: innerHeight };
  if (!G.blots.length) {
    if (blotCv.width || blotCv.height) {
      blotCv.width = 0;
      blotCv.height = 0;
      blotCv.hidden = true;
    }
    return;
  }
  const dpr = Math.min(devicePixelRatio || 1, 1.5),
    w = Math.max(2, Math.round(innerWidth * dpr)),
    h = Math.max(2, Math.round(innerHeight * dpr));
  blotCv.hidden = false;
  if (blotCv.width !== w || blotCv.height !== h) {
    blotCv.width = w;
    blotCv.height = h;
  } else blotCx.clearRect(0, 0, w, h);
  const S = Math.min(w, h);
  for (const b of G.blots) {
    const k = Math.max(0, Math.min(1, (BLOT.life - b.t) / BLOT.fade));
    if (k <= 0) continue;
    blotCx.fillStyle = "rgba(6, 12, 8, " + (0.92 * k).toFixed(3) + ")";
    blotSplat(blotCx, b.x * w, b.y * h, b.r * S, b.seed);
  }
}
