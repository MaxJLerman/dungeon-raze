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
// Opens the test world (genCourse) at the course id's pad, or at the middle
// with none, and plays
function devCourse(id = null) {
  enterCourse(id);
  play();
}
if (devHost(location)) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = '<button type="button" id="devJump"></button>';
  $("devFrames").after(row);
  $("devJump").addEventListener("click", () => setJump());
  // the test world, and a button for each of its courses
  const courses = document.createElement("div");
  courses.className = "row";
  courses.innerHTML =
    '<button type="button" data-dev-course="">Test world</button>' +
    genCourse()
      .courses.map((c) => '<button type="button" data-dev-course="' + c.id + '">' + c.name + "</button>")
      .join("");
  row.after(courses);
  for (const b of courses.querySelectorAll("[data-dev-course]"))
    b.addEventListener("click", () => devCourse(b.dataset.devCourse || null));
  Object.assign(DF, { setJump, devCourse });
  setJump(new URLSearchParams(location.search).get("jump") !== "0");
}
