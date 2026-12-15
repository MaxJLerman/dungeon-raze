// ---- the obstacle pieces: what sets a stone falling and a door open, and hazards ----
// docs/notes/height.md, "Obstacle pieces". In the co-op host copy (no DOM, nothing
// of 05 or 07 on). How the pieces move is in 03h_blocks.js (FALLER, DOOR). Nothing
// here may name a course: any world of blocks can place them.

// Sets off the pieces the player p is at, asked in update just before the blocks'
// step: a falling stone they stand on or hang from, and a door they are near. Each
// makes its sound there, so none is made far from the player, and so does a stream
// as it goes by.
function blocksWake(w, p) {
  if (!w.blocks.length) return;
  const held = p.hang ? p.hang.b : p.on;
  for (const b of w.blocks) {
    if (b.door) doorWake(w, b, p);
    else if (b.mv && b.mv.kind === "stream") streamWake(b, p);
    else if (b === held && b.mv && b.mv.kind === "fall" && b.began === null) {
      b.began = w.blockT;
      SFX.crack();
    }
  }
}
// A stream higher than the body is heard once in each of its turns, as it comes within
// RUSH metres of it (under the DANGER.hear of all that is heard): about 0.3 s before it
// is there, so that the sound is at its loudest as it goes by. A first guess.
const RUSH = 2;
function streamWake(b, p) {
  const { high, turn, heard } = b.mv;
  if (high <= JUMP.body || turn === heard) return;
  const up = bandGap(p.y, p.y + JUMP.body, b.y0, b.y1);
  if (Math.hypot(Math.max(blockFar(b, p.x, p.z) - p.r, 0), up) > RUSH) return;
  b.mv.heard = turn;
  SFX.rush();
}
// Whether the player p could see the door b: a line from their eyes (EYE_H over the
// feet) to the side of it they are on, at the eyes' height held to the door's, meets no
// other block. Asked to the point nearest to them and to the middle of that side, so
// that a post in front of one of them does not hide it. Blocks alone are asked, as a
// door may stand in a gap of the rock too narrow for w.los.
function doorSeen(w, b, p) {
  const rest = w.blocks.filter((q) => q !== b),
    eye = p.y + EYE_H,
    y = clamp(eye, b.y0, b.y1),
    x = clamp(p.x, b.x0, b.x1),
    z = clamp(p.z, b.z0, b.z1),
    clear = (tx, tz) => blocksLine(rest, p.x, eye, p.z, tx, y, tz) === 1;
  return clear(x, z) || (b.x1 - b.x0 >= b.z1 - b.z0 ? clear((b.x0 + b.x1) / 2, z) : clear(x, (b.z0 + b.z1) / 2));
}
// A real door opens for a player within DOOR.near whose body meets its heights and who
// could see it (doorSeen), so never through a wall; a fake one rattles for the same
// once each time they come within DOOR.rattle (b.close: they are, and it has). The line
// is asked last, as it is the dear part.
function doorWake(w, b, p) {
  const far = blockMeets(b, p.y, p.y + JUMP.body) ? blockFar(b, p.x, p.z) - BLOCK_EPS : Infinity;
  if (b.door === "fake") {
    const close = far <= DOOR.rattle && (b.close || doorSeen(w, b, p));
    if (close && !b.close) SFX.rattle();
    b.close = close;
    return;
  }
  if (!doorShut(b) || far > DOOR.near || !doorSeen(w, b, p)) return;
  b.began = w.blockT;
  SFX.door();
  // it is no wall to routes from now on, and those that went round it are asked anew
  levelsStale(w);
  for (const e of G.enemies) e.route = null;
}

// ---- hazards: what only hits or pushes the player ----
// A world's hazards (w.hazards, makeHazards) are no blocks: nothing stands on one or
// is stopped by it, and enemies are left alone. Each kind is stepped by its entry in
// HAZARDS and drawn by 07n_pieces.js. They run on the blocks' clock (w.blockT) and
// start over with it, so a world with hazards must have blocks.

// First guesses: again, the seconds before the same hazard may hit again; hear, how
// far off in metres a hazard may still be heard.
const DANGER = { again: 0.8, hear: 20 };
// A blade is { kind: "blade", x, y, z, r, wide, axle: "x" | "z", mv, dmg, kb }: a
// cylinder of radius r round a level axle wide long, x, y and z its middle where it
// is given, mv how it moves (a sway or a stream, mvAt), null if it stands still. A
// roller is one with a long axle. h.at is its middle now, { x, y, z, v, turn }, v its
// speed along mv.ax and turn as mvAt's. kb is its push, near how close it comes
// before its sound is made: first guesses.
const BLADE = { kb: 9, near: 4 };
// A gun is { kind: "gun", shot: "arrow" | "ball", x, y, z, yaw, every, ph, lv, dmg }: it
// fires one of its shots from its muzzle (x, y, z) along yaw each time the clock passes
// (n + ph) * every, lv the level it stands on (shotMeets). By shot: v its speed, kb
// its push, warn how long the muzzle flashes before it, r how near the player's
// middle it comes on the flat to hit, and c its colour. life is how long one flies
// that meets nothing. First guesses.
const GUN = {
  arrow: { v: 18, kb: 6, warn: 0.4, r: 0.5, c: [1, 0.42, 0.14] },
  ball: { v: 9, kb: 12, warn: 0.8, r: 0.9, c: [1, 0.32, 0.08] },
  life: 4,
};
// Wind is { kind: "wind", x0, x1, y0, y1, z0, z1, dx, dz, v, every, ph }: gusts in that
// box toward (dx, dz), of length 1, one begun each time the clock passes (n + ph) *
// every. One blows for blow, climbs to the speed v over the first ramp and falls over
// the last, and is seen and heard for warn before it. ground is the share of it that
// moves a player on the ground, and puff how often its sound is made while it lasts.
// Metres and seconds, first guesses.
const WIND = { v: 2.5, every: 5, warn: 1, blow: 1.5, ramp: 0.3, ground: 0.5, puff: 0.15 };
// By kind, { reset(h), step(h, w, p, dt) }: h put at the clock's 0, and one step of it
// against the player p, after the player's own
const HAZARDS = {
  blade: { reset: bladeReset, step: bladeStep },
  gun: { reset: gunReset, step: gunStep },
  wind: { reset: windReset, step: windStep },
};
// What an entry of each kind has if the world does not say
const HAZARD_FILL = {
  blade: { kb: BLADE.kb },
  gun: { ph: 0, lv: 0 },
  wind: { v: WIND.v, every: WIND.every, ph: 0 },
};

// A world's hazards from those given, with all that was left out filled in
function makeHazards(list) {
  return list.map((given) => {
    const h = { dmg: 0, cd: 0, ...HAZARD_FILL[given.kind], ...given, mv: given.mv ? hazardMv(given) : null };
    HAZARDS[h.kind].reset(h);
    return h;
  });
}
// The mv of a hazard of radius r with all mvAt asks for: a stream of one starts and
// ends its own height under its place
function hazardMv({ mv, r }) {
  if (mv.kind !== "stream") return { ph: 0, ...mv };
  return { v1: mv.v, ph: 0, sink: STREAM.sink, deep: 2 * r, ...mv };
}
// Puts every hazard of w at the start of its clock, ready to hit
function hazardsReset(w) {
  for (const h of w.hazards) {
    h.cd = 0;
    HAZARDS[h.kind].reset(h);
  }
}
// One step of the world's hazards, after the player's. p.hazAt is where the player
// was at the end of the last one, null once they have been put somewhere
// (heightClear, or out of a rift, riftBodies), so that nothing is met on a way they
// did not go. One of a section of the Lava Tower far from the player (towerNear) neither
// hits, fires nor sounds.
function hazardsStep(dt) {
  const w = G.world,
    p = G.player;
  if (!w.hazards.length) return;
  for (const h of w.hazards) {
    h.cd = Math.max(0, h.cd - dt);
    if (towerNear(h)) HAZARDS[h.kind].step(h, w, p, dt);
    // its shots are counted all the same, or it would fire them all as it came near
    else if (h.kind === "gun") h.shots = hazardRounds(h, w.blockT);
  }
  p.hazAt = { x: p.x, y: p.y, z: p.z };
}
// Whether the player is in a dodge's safe time
const dodging = (p) => p.state === "dodge" && p.iframe > 0;
// How often the hazard h has come round by the time t of the clock: how many of the
// times (n + ph) * every it has passed since its 0, which is not one of them
function hazardRounds({ every, ph }, t) {
  return Math.floor(t / every - ph) - Math.floor(-ph);
}
// How far into the warning of warn seconds before its next time h is at the time t, 0
// (not yet) to 1
function hazardWarn({ every, ph }, warn, t) {
  const left = (Math.floor(t / every - ph) + 1 + ph) * every - t;
  return sat(1 - left / warn);
}
// Whether the player p is near enough to the box b for a sound made in it to be heard
function hazardHeard(p, { x0, x1, y0, y1, z0, z1 }) {
  const off = (v, lo, hi) => Math.max(lo - v, 0, v - hi);
  return Math.hypot(off(p.x, x0, x1), off(p.y, y0, y1), off(p.z, z0, z1)) <= DANGER.hear;
}
// The hazard h hits the player p, pushed away from (px, pz): what hurtPlayer makes of
// it, or "none" while h may not hit again yet. A hit that came to nothing (god mode)
// does not use h up, but one dodged does, as it does an enemy's attack: a blade
// takes longer to go by than a dodge is safe, so it would hit after it was dodged.
function hazardHit(h, p, px, pz) {
  if (h.cd > 0) return "none";
  const dodged = dodging(p),
    got = hurtPlayer(h.dmg || 0, null, { px, pz, kb: h.kb });
  if (dodged || got !== "none") h.cd = DANGER.again;
  return got;
}

// ---- blades ----
// The blade h's middle at the time t of the clock, as h.at
function bladeAt(h, t) {
  const at = { x: h.x, y: h.y, z: h.z, v: 0, turn: 0 };
  if (!h.mv) return at;
  const m = mvAt(h.mv, t);
  at[h.mv.ax] += m.d;
  at.y += m.dy;
  at.v = m.v;
  at.turn = m.turn;
  return at;
}
function bladeReset(h) {
  h.at = bladeAt(h, 0);
  h.close = false;
}
// How far the blade h is from a body of radius r, 0 when it meets it, its middle
// being (dx, dy, dz) from the body's feet: its span along the axle comes within r
// of the body, and its circle meets the rectangle r each way and JUMP.body high
function bladeGap(h, r, dx, dy, dz) {
  const [along, across] = h.axle === "x" ? [dx, dz] : [dz, dx],
    side = Math.max(Math.abs(across) - r, 0),
    up = bandGap(0, JUMP.body, dy, dy);
  return Math.hypot(Math.max(Math.abs(along) - h.wide / 2 - r, 0), Math.max(Math.hypot(side, up) - h.r, 0));
}
// The longest part of the way a blade and the player go against each other that is
// asked at once, metres
const BLADE_PART = 0.25;
// One step of a blade. Both it and the player have moved, so it is asked all along
// the way they went against each other. Where its stream started over it has gone no
// way, and is asked where it is now alone.
function bladeStep(h, w, p, dt) {
  const was = bladeAt(h, Math.max(0, w.blockT - dt)),
    at = (h.at = bladeAt(h, w.blockT)),
    q = p.hazAt || p,
    to = [at.x - p.x, at.y - p.y, at.z - p.z],
    from = was.turn === at.turn ? [was.x - q.x, was.y - q.y, was.z - q.z] : to,
    way = to.map((v, i) => v - from[i]),
    close = bladeGap(h, p.r, ...to) <= BLADE.near;
  if (close && !h.close) SFX.blade();
  h.close = close;
  if (h.cd > 0) return;
  const n = Math.max(1, Math.ceil(Math.hypot(...way) / BLADE_PART));
  for (let i = 1; i <= n; i++)
    if (bladeGap(h, p.r, ...from.map((v, k) => v + (way[k] * i) / n)) === 0) {
      const [ux, uz] = bladePush(h, p);
      hazardHit(h, p, p.x - ux, p.z - uz);
      return;
    }
}
// The way a blade pushes the player, as [x, z] of length 1: the way it travels, or,
// for one that goes no way on the flat, off its axle to the side they are on
function bladePush(h, p) {
  const { at, mv, axle } = h,
    goes = mv && mv.ax !== "y" && at.v !== 0,
    ax = goes ? mv.ax : axle === "x" ? "z" : "x",
    s = Math.sign(goes ? at.v : p[ax] - at[ax]) || 1;
  return ax === "x" ? [s, 0] : [0, s];
}

// ---- guns ----
// h.shots is how many it has fired since the clock's 0
function gunReset(h) {
  h.shots = 0;
}
// One step of a gun: a shot for each of its times the clock has passed. Counted, so
// that no length of step fires one twice or leaves one out.
function gunStep(h, w, p) {
  for (const n = hazardRounds(h, w.blockT); h.shots < n; h.shots++) gunFire(h, p);
}
// One shot: the game's own, an enemy's with nobody behind it (src null), so one
// parried goes back the way it came. hr and kb are what projUpdate asks of it.
function gunFire({ shot, x, y, z, yaw, lv, dmg }, p) {
  const { v, kb, r, c } = GUN[shot];
  G.projs.push({
    x,
    y,
    z,
    vx: Math.sin(yaw) * v,
    vz: Math.cos(yaw) * v,
    lv,
    life: GUN.life,
    own: "e",
    dmg,
    kb,
    hr: r,
    src: null,
    kind: shot,
    c,
  });
  if (!hazardHeard(p, { x0: x, x1: x, y0: y, y1: y, z0: z, z1: z })) return;
  if (shot === "ball") SFX.cannon();
  else SFX.arrow();
}
// How far into the flash before its next shot the gun h is at the time t, 0 to 1
function gunWarn(h, t) {
  return hazardWarn(h, GUN[h.shot].warn, t);
}
// The longest part of a gun's shot's way that is asked at once, metres
const SHOT_PART = 0.1;
// Whether the shot pr has come within its reach of the player's middle on the flat in
// its last step of dt. A gun's is asked all along its way, so that it hits alike at any
// rate, and only where no block stands between it and the body at its height: its reach
// is wider than the body, so it would hit through a thin wall. Any other is asked where
// it is now alone.
function shotNear(pr, p, dt) {
  if (!pr.hr) return Math.hypot(pr.x - p.x, pr.z - p.z) < 0.8;
  const n = Math.ceil((Math.hypot(pr.vx, pr.vz) * dt) / SHOT_PART),
    y = clamp(pr.y, p.y, p.y + JUMP.body);
  for (let i = 0; i <= n; i++) {
    const back = dt * (1 - i / n),
      x = pr.x - pr.vx * back,
      z = pr.z - pr.vz * back;
    if (Math.hypot(x - p.x, z - p.z) < pr.hr && blockRay(G.world, x, pr.y, z, p.x, y, p.z) === 1) return true;
  }
  return false;
}

// ---- wind ----
// h.puffs is how many times WIND.puff the clock had passed at the last step
function windReset(h) {
  h.puffs = 0;
}
// One step of wind is its sound alone, in short puffs, so that it ends at once with
// the gust, in a pause or when the world starts over. What it does to the player is
// asked by their own step (windPush).
function windStep(h, w, p) {
  const n = Math.floor(w.blockT / WIND.puff);
  if (n === h.puffs) return;
  h.puffs = n;
  const k = Math.max(0.5 * windWarn(h, w.blockT), windBlow(h, w.blockT));
  if (k > 0 && hazardHeard(p, h)) SFX.gust(k);
}
// Seconds since the last gust of h began, at the time t: Infinity before the first
function windAge(h, t) {
  return hazardRounds(h, t) > 0 ? t - (Math.floor(t / h.every - h.ph) + h.ph) * h.every : Infinity;
}
// How hard h blows at the time t, 0 (calm, or only warning) to 1
function windBlow(h, t) {
  const s = windAge(h, t);
  return sat(Math.min(s, WIND.blow - s) / WIND.ramp);
}
// How far into the warning before its next gust h is at the time t, 0 to 1
function windWarn(h, t) {
  return hazardWarn(h, WIND.warn, t);
}
// The seconds of full wind h has blown from the clock's 0 to the time t: its whole
// gusts, and the exact area under the one that blows. 0 for a time before the world
function windBlown(h, t) {
  const { blow, ramp } = WIND,
    n = hazardRounds(h, t),
    s = windAge(h, t);
  if (n <= 0) return 0;
  if (s >= blow) return n * (blow - ramp);
  const up = Math.min(s, ramp),
    down = Math.max(0, s - (blow - ramp));
  return (n - 1) * (blow - ramp) + (up * up) / (2 * ramp) + (s - up) - (down * down) / (2 * ramp);
}
// How far the wind moves the player p from the time t0 of the clock to t1, as [x, z]
// in metres, as they are now: WIND.ground of it on the ground, and nothing outside
// its box, rooted, or in a state gravity leaves alone too (a ledge, a wall, a rope).
// It is a way, not a speed: playerUpdate gives it to bodyMove beside the player's own.
function windPush(w, p, t0, t1) {
  const push = [0, 0];
  if (AFLOAT[p.state] || p.root > 0) return push;
  for (const h of w.hazards) {
    if (h.kind !== "wind" || p.x < h.x0 || p.x > h.x1 || p.z < h.z0 || p.z > h.z1) continue;
    if (!bandMeets(p.y, p.y + JUMP.body, h.y0, h.y1)) continue;
    const d = h.v * (windBlown(h, t1) - windBlown(h, t0)) * (p.air ? 1 : WIND.ground);
    push[0] += h.dx * d;
    push[1] += h.dz * d;
  }
  return push;
}
