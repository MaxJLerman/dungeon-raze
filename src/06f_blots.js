// ---------- ink blots ----------
// Spores blot the screen as ink does in Mario Kart: dark splats over the game
// view, under the HUD and the controls (docs/notes/grove.md, "Blots"). This is
// the state and the rules, and part of the co-op host copy, so it has no DOM:
// 08g_blots.js draws them. A blot is { x, y, r, t, seed }: x and y are shares
// of the screen's width and height, r a share of its shorter side, t its age
// in seconds. So a resize or a rotation keeps each where it was. y1 is the
// lowest it drifts to: where it was put plus a life's drift.
// cap: the most cover at once, as a share of the screen; clear: how far a
// blot's centre stays from the screen's centre, in shorter sides; rMin and
// rMax: a blot's radius; life and fade: how long it lasts and how long it
// takes to fade out at the end; drift: how far it runs down the screen, in
// screens a second. Every number is a first guess.
const BLOT = { cap: 0.35, clear: 0.2, rMin: 0.09, rMax: 0.16, life: 4, fade: 1.5, drift: 0.02 };
// The screen's shape: G.view is { w, h }, set by drawBlots each frame. Wide
// until it has been, as a phone held across is.
function blotAspect() {
  const v = G.view;
  return v && v.w > 0 && v.h > 0 ? v : { w: 16, h: 9 };
}
// The cover of the blots as a sum of their discs, in shorter-side squares.
// The screen is never smaller than one of those, so the share truly covered
// is at most this, and holding it at BLOT.cap holds the cap.
function blotCover() {
  let c = 0;
  for (const b of G.blots) c += Math.PI * b.r * b.r;
  return c;
}
// How near a blot put at (x, y) comes to the screen's middle over its life,
// in shorter sides: it drifts straight down to y + a life's drift, so the
// nearest is at whichever end is nearer, or level with the middle if it
// passes it.
function blotNear(x, y) {
  const v = blotAspect(),
    S = Math.min(v.w, v.h),
    dx = ((x - 0.5) * v.w) / S,
    y0 = ((y - 0.5) * v.h) / S,
    y1 = y0 + (BLOT.drift * BLOT.life * v.h) / S;
  return Math.hypot(dx, y0 > 0 ? y0 : y1 < 0 ? y1 : 0);
}
// A place for a blot's centre that stays clear of the screen's middle over
// the whole of its drift (Ruling R7). The edges are hit more than the middle:
// a place is kept more often the further out it is.
function blotPlace() {
  const v = blotAspect(),
    S = Math.min(v.w, v.h),
    far = Math.hypot(0.5 * v.w, 0.5 * v.h) / S;
  for (let i = 0; i < 60; i++) {
    const x = Math.random(),
      y = Math.random(),
      d = Math.hypot((x - 0.5) * v.w, (y - 0.5) * v.h) / S;
    if (blotNear(x, y) >= BLOT.clear && Math.random() < 0.35 + 0.65 * (d / far)) return { x, y };
  }
  // far from the middle in any shape of screen, and below it all its life
  return { x: 0.5, y: 0.95 };
}
// Up to n blots on the player's screen; how many were added or refreshed.
// One that would take the cover over the cap refreshes the oldest instead.
// None in god mode, and none unless playing.
function blotPlayer(n) {
  if ((DEV && DEV.god) || G.state !== "play") return 0;
  let done = 0;
  for (let i = 0; i < n; i++) {
    const r = BLOT.rMin + Math.random() * (BLOT.rMax - BLOT.rMin);
    if (blotCover() + Math.PI * r * r > BLOT.cap) {
      if (!G.blots.length) break;
      let o = G.blots[0];
      for (const b of G.blots) if (b.t > o.t) o = b;
      o.t = 0;
    } else {
      const p = blotPlace();
      const y1 = p.y + BLOT.drift * BLOT.life;
      G.blots.push({ x: p.x, y: p.y, y1, r, t: 0, seed: (Math.random() * 0x7fffffff) | 0 });
    }
    done++;
  }
  return done;
}
// Each step of play: they age, drift down unless motion is reduced (G.rm,
// which 09_main.js keeps as RM) and go at the end of their life. A pause holds
// them, as nothing steps then. None drifts past its y1, so a refreshed blot,
// which lives a second life where it is, stops where its first life would
// have ended and never nears the middle.
function blotsUpdate(dt) {
  if (!G.blots.length) return;
  for (const b of G.blots) {
    b.t += dt;
    if (!G.rm) b.y = Math.min(b.y1, b.y + BLOT.drift * dt);
  }
  G.blots = G.blots.filter((b) => b.t < BLOT.life);
}
