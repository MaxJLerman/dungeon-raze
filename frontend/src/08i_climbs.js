// ---------- the climbs of the Lava Tower: the question ----------
// The screen the tower's doorway asks with when a climb was left partway: carry on, start
// again or stay out (docs/notes/height.md, "The Lava Tower"). Core opens it by setting
// G.state = "climb" and G.askClimb (towerGo), the frame loop shows it (09_main.js) and
// show("climb") fills it. Not in the co-op host copy.
// The question takes no answer for its first ENTER_GUARD ms, counted from climbAt, which
// show("climb") sets, as the gate's does (09_main.js): a click or a press made before it
// appeared answers nothing, and one inside the guard starts it again.
let climbAt = 0;
// A time in seconds as a clock, "12:31". Whole seconds are floored as a stopwatch is, not
// rounded, so a time never reads later than it is.
function climbClock(s) {
  const t = Math.floor(Number.isFinite(s) && s > 0 ? s : 0);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}
// Fills the question's screen for G.askClimb: where the climb is and its time. Returns the
// button that has the focus first, Carry on, the one that loses nothing. Every number of a
// stored climb was checked by the store (climbOk), and it reaches the page by textContent.
function climbFill() {
  const c = G.askClimb && G.askClimb.c;
  $("climbQ").textContent = c ? "Your climb is at section " + (c.sec + 1) + " of " + c.n + ", " + climbClock(c.t) + "." : "";
  return $("btnClimbOn");
}
// The answer to the tower's question from its screen, "on", "new" or "out" (towerAnswer):
// nothing off the screen or inside its guard, else the answer and back to play. lock false
// is play's, for a key (Esc) the browser will not lock the mouse from.
function climbAnswer(choice, lock) {
  if (G.state !== "climb") return;
  const now = performance.now();
  if (now - climbAt < ENTER_GUARD) {
    climbAt = now;
    return;
  }
  towerAnswer(choice);
  if (G.askClimb) return;
  play(lock);
}
