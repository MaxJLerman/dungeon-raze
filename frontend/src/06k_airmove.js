// ---- air moves: the seam the wall run and the rope are asked through ----
// docs/notes/height.md, "Air moves". In the co-op host copy (no DOM, nothing of
// 05 or 07 on).

// The moves a flight can be caught by, asked in this order after the ledge.
// Each is { state, catch(p, ix, iz, dt), ride(p), step(p, dt, ix, iz), drop(p),
// held(p) }: catch, asked in each part of a flight as ledgeCatch is (dt into
// the part), takes the player and returns true, having set the state and the
// move's own record on the player; ride, after the blocks' step, carries them
// with what they hold, or lets go when the state was taken; step, each step in
// the state, places them and decides when the move ends; drop ends it at once,
// leaving them in "air"; held says whether they are in it (have its record).
// Empty until the moves' own files push their entries.
const AIRMOVES = [];

// The move that holds the player, or null
function airMoveOf(p) {
  for (const m of AIRMOVES) if (m.held(p)) return m;
  return null;
}
// Whether a move holds the player
function airMoveHeld(p) {
  return !!airMoveOf(p);
}
// Asks each move in turn whether it catches the player, dt into a part of a
// flight (bodyMove), after the ledge. In the state "air" alone, and only with the
// jump on. Returns whether one did.
function airMoveCatch(p, ix, iz, dt) {
  if (!jumpOn() || p.state !== "air") return false;
  for (const m of AIRMOVES) if (m.catch(p, ix, iz, dt)) return true;
  return false;
}
// What the step of the blocks does to a player in a move (rideStep). A state
// taken by anything else (a close-up, a broken guard) has ended the move, here
// for every move, as hangRide ends the hang.
function airMoveRide(p) {
  const m = airMoveOf(p);
  if (!m) return;
  if (m.state !== p.state) m.drop(p);
  else m.ride(p);
}
// A step of the move that holds the player, in a move's state (playerUpdate).
// With none holding them any longer they fall, never left hanging in the air.
function airMoveStep(p, dt, ix, iz) {
  const m = airMoveOf(p);
  if (m) return m.step(p, dt, ix, iz);
  p.state = p.air ? "air" : "free";
  p.t = 0;
}
// Lets go of whatever holds the player, a ledge or a move: the one way out for a
// hit that throws, a hold, a root and death
function airMoveDrop(p) {
  hangDrop(p);
  const m = airMoveOf(p);
  if (m) m.drop(p);
}

// ---- the jump pad ----
// docs/notes/height.md, "The jump pad". A pad is a block with b.pad: not a state,
// asked where a flight lands on it (land) and where a step walks onto it
// (fallStep). Every number a first guess.
const JUMPPAD = {
  h: 4, // how high over the pad's top it throws the player
  fxT: 0.25, // how long the pad's flash lasts, s (p.padFx, drawn by drawPadFx)
};
// The states a pad does not launch, as the player is not themselves in them
const PAD_NOT = { dead: 1, held: 1, execute: 1, inspect: 1 };
// Throws the player off the pad block b: straight up to JUMPPAD.h over its top,
// and a block that is rising adds its own rise. The flat speed is the one they
// arrived with and the block's own (p.ride), uncapped by the class's run, so a
// pad keeps the momentum of a flight, a kick-off or a rope; a dodge's burst is no
// momentum, so a dodge or its tail keeps no more than a run. It is a flight like
// a jump's. vx and vz are the speed they arrived at where the step knows it
// (walking onto the pad, already slowed by water); a landing's is p.vx and p.vz,
// which water has not slowed. Returns false when it does nothing: the player is dead, held, in a
// close-up or the jump is off.
function padLaunch(p, b, vx, vz) {
  if (!jumpOn() || PAD_NOT[p.state]) return false;
  const w = G.world,
    wade = vx === undefined ? wadeUnder(p) : 1,
    max = p.state === "dodge" || p.state === "dtail" ? p.cls.run : Infinity;
  p.on = b;
  launch(p, (vx === undefined ? p.vx : vx) * wade, (vz === undefined ? p.vz : vz) * wade, max);
  p.vy = Math.sqrt(2 * gravity() * JUMPPAD.h) + Math.max(0, blockSpeed(w, b, "y"));
  p.leapt = true;
  p.topY = p.y;
  p.coyT = p.jumpT = 0;
  p.wallChain = null;
  p.air = true;
  p.on = null;
  toAir(p);
  SFX.pad();
  p.padFx = { x: (b.x0 + b.x1) / 2, y: b.y1, z: (b.z0 + b.z1) / 2, t: JUMPPAD.fxT };
  return true;
}
