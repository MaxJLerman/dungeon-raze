// ---- the jump and height ----
// docs/notes/height.md. In the co-op host copy (no DOM, nothing of 05 or 07 on).

// Every number of the jump, each a first guess. Metres, seconds and m/s.
const JUMP = {
  h: 1.3, // the top of a jump, every class
  air: 0.7, // up and back down to the same level, every class
  steer: 10, // how hard the stick bends the flight, m/s a second
  late: 0.1, // a jump still works this long after leaving an edge
  early: 0.1, // a press this long before landing jumps on landing
  step: 0.35, // a lip this low is walked over
  reach: 1.6, // a ledge top this far above the feet can be caught
  climb: 0.45, // pulling up onto it
  fall: 25, // the fastest fall
  foot: 0.2, // how far past an edge the player's centre still stands
  carry: 0.25, // how long the run is remembered once the left thumb leaves the stick
  noise: 1, // a fall this far is heard, as any landing from a jump is
  letGo: 0.3, // a ledge let go of cannot be caught again for this long
  grabV: 2, // a ledge is caught only while rising slower than this
  body: 1.8, // the player's height
};
// Whether this build has the jump at all: its action in the binds, on the
// Controls screen and in the touch layout. Only the dev files switch it on
// (DEV.jump), so a release build never has it.
function jumpBuild() {
  return !!(DEV && DEV.jump);
}
// Whether the player can jump now, and whether height counts in a fight.
// Co-op knows nothing of height yet.
function jumpOn() {
  return jumpBuild() && !NET;
}
