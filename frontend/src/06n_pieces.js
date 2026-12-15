// ---- the obstacle pieces: what sets a stone falling and a door open, and hazards ----
// docs/notes/height.md, "Obstacle pieces". In the co-op host copy (no DOM, nothing
// of 05 or 07 on). How the pieces move is in 03h_blocks.js (FALLER, DOOR). Nothing
// here may name a course: any world of blocks can place them.

// Sets off the pieces the player p is at, asked in update just before the blocks'
// step: a falling stone they stand on or hang from, and a door they are near. Each
// makes its sound there, so none is made far from the player.
function blocksWake(w, p) {
  if (!w.blocks.length) return;
  const held = p.hang ? p.hang.b : p.on;
  for (const b of w.blocks) {
    if (b.door) doorWake(w, b, p);
    else if (b === held && b.mv && b.mv.kind === "fall" && b.began === null) {
      b.began = w.blockT;
      SFX.crack();
    }
  }
}
// A real door opens for a player within DOOR.near whose body meets its heights; a
// fake one rattles once each time they come within DOOR.rattle (b.close: they are)
function doorWake(w, b, p) {
  const far = blockMeets(b, p.y, p.y + JUMP.body) ? blockFar(b, p.x, p.z) - BLOCK_EPS : Infinity;
  if (b.door === "fake") {
    const close = far <= DOOR.rattle;
    if (close && !b.close) SFX.rattle();
    b.close = close;
    return;
  }
  if (!doorShut(b) || far > DOOR.near) return;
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
// By kind, { reset(h), step(h, w, p, dt) }: h put at the clock's 0, and one step of it
// against the player p, after the player's own
const HAZARDS = { blade: { reset: bladeReset, step: bladeStep } };
// What an entry of each kind has if the world does not say
const HAZARD_FILL = { blade: { kb: BLADE.kb } };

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
// did not go.
function hazardsStep(dt) {
  const w = G.world,
    p = G.player;
  if (!w.hazards.length) return;
  for (const h of w.hazards) {
    h.cd = Math.max(0, h.cd - dt);
    HAZARDS[h.kind].step(h, w, p, dt);
  }
  p.hazAt = { x: p.x, y: p.y, z: p.z };
}
// The hazard h hits the player p, pushed away from (px, pz): what hurtPlayer makes of
// it, or "none" while h may not hit again yet. A hit that came to nothing (god mode)
// does not use h up, but one dodged does, as it does an enemy's attack: a blade
// takes longer to go by than a dodge is safe, so it would hit after it was dodged.
function hazardHit(h, p, px, pz) {
  if (h.cd > 0) return "none";
  const dodged = p.state === "dodge" && p.iframe > 0,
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
    up = Math.max(-dy, dy - JUMP.body, 0);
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
