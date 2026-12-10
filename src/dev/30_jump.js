// ---------- the jump's switch: local builds only ----------
// The jump (src/06i_height.js) is off in the core sources. This turns it on as
// the page opens, unless the address says jump=0, as the tests' does
// (docs/notes/height.md).

// Turns the jump on or off: its keys and controller button, the Controls
// screen and the touch layout follow. Returns the new setting, which is never
// saved.
function setJump(on = !DEV.jump) {
  DEV.jump = !!on;
  jumpBinds(DEV.jump);
  loadOpt();
  renderControls();
  // null when the browser has no WebGL 2, as boot stops before TOUCH.init
  if (TOUCH.relayout) TOUCH.relayout();
  devRender();
  return DEV.jump;
}
if (devHost(location)) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = '<button type="button" id="devJump"></button>';
  $("devFrames").after(row);
  $("devJump").addEventListener("click", () => setJump());
  Object.assign(DF, { setJump });
  setJump(new URLSearchParams(location.search).get("jump") !== "0");
}
