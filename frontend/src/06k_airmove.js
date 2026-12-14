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
// What the step of the blocks does to a player in a move (rideStep)
function airMoveRide(p) {
  const m = airMoveOf(p);
  if (m) m.ride(p);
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
