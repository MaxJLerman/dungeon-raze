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
// ---------- tuning the numbers ----------
// Steppers for the numbers of JUMP (06i_height.js) that most change how a jump
// feels, laid over it as the page opens and kept on this device under
// dungeon-raze.jumptune until reset (docs/notes/height.md, "Tuning"). Core reads
// JUMP and knows nothing of this: a release build has no dev file, so reads no
// tuning, and a co-op run has the jump off. Each entry is [key, step, least,
// most, what it is].
const JUMP_TUNE = [
  ["h", 0.05, 0.1, 5, "Top of a jump, m"],
  ["air", 0.05, 0.2, 3, "Time up and down, s"],
  ["steer", 1, 0, 100, "Stick in the air, m/s a s"],
  ["late", 0.02, 0, 1, "Jump after an edge, s"],
  ["early", 0.02, 0, 1, "Press before landing, s"],
  ["reach", 0.1, 0.4, 4, "Ledge reach over the feet, m"],
  ["climb", 0.05, 0.1, 2, "Pull up onto a ledge, s"],
];
const JUMP_TUNE_KEY = "dungeon-raze.jumptune";
// the numbers as the core sources have them
const JUMP_BASE = { ...JUMP };
// Puts the numbers JUMP_TUNE names back as the core has them, then lays over
// them what the device kept. A kept value that is not a number in its range is
// ignored. This is what the page runs as it opens.
function devTuneLoad() {
  for (const [k] of JUMP_TUNE) JUMP[k] = JUMP_BASE[k];
  let kept = null;
  try {
    kept = JSON.parse(localStorage.getItem(JUMP_TUNE_KEY) || "null");
  } catch (e) {}
  if (!kept || typeof kept !== "object") return;
  for (const [k, , lo, hi] of JUMP_TUNE) {
    const v = kept[k];
    if (typeof v === "number" && v >= lo && v <= hi) JUMP[k] = v;
  }
}
// Keeps the numbers that differ from the core's, or nothing if none does. A
// browser that refuses storage keeps the change for this page only.
function devTuneSave() {
  const out = {};
  for (const [k] of JUMP_TUNE) if (JUMP[k] !== JUMP_BASE[k]) out[k] = JUMP[k];
  try {
    if (Object.keys(out).length) localStorage.setItem(JUMP_TUNE_KEY, JSON.stringify(out));
    else localStorage.removeItem(JUMP_TUNE_KEY);
  } catch (e) {}
}
// Moves a number one step up (dir 1) or down (-1) at once, within its range,
// and keeps it. Returns the new value, or null for a key not in the list.
function devTune(key, dir) {
  const t = JUMP_TUNE.find((q) => q[0] === key);
  if (!t) return null;
  JUMP[key] = Math.min(t[3], Math.max(t[2], +(JUMP[key] + (dir < 0 ? -t[1] : t[1])).toFixed(3)));
  devTuneSave();
  devTuneShow();
  return JUMP[key];
}
// Every number back to the core's, and nothing kept.
function devTuneReset() {
  for (const [k] of JUMP_TUNE) JUMP[k] = JUMP_BASE[k];
  devTuneSave();
  devTuneShow();
}
// The numbers as one line to send back: "h 1.3, air 0.7, ...", the ones the
// owner has moved marked with an asterisk.
function devTuneText() {
  return JUMP_TUNE.map(([k]) => k + " " + JUMP[k] + (JUMP[k] !== JUMP_BASE[k] ? "*" : "")).join(", ");
}
function devTuneShow() {
  for (const [k] of JUMP_TUNE) {
    const s = document.querySelector('[data-dev-tune-value="' + k + '"]');
    if (s) s.textContent = k + " " + JUMP[k];
  }
  const t = $("devTuneText");
  if (t) t.textContent = devTuneText();
}
if (devHost(location)) {
  devTuneLoad();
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
  // the steppers under them: a number between a minus and a plus, and the line to send back
  const tune = document.createElement("div");
  tune.innerHTML =
    '<p class="sub">Tune the jump. Kept on this device until reset.</p>' +
    JUMP_TUNE.map(
      ([k, , , , what]) =>
        '<div class="row" style="align-items:center">' +
        '<button type="button" data-dev-tune="' + k + '" data-dir="-1">\u2212</button>' +
        '<span data-dev-tune-value="' + k + '" style="min-width:12ch;text-align:center;font:20px monospace;color:var(--bone)"></span>' +
        '<button type="button" data-dev-tune="' + k + '" data-dir="1">+</button>' +
        '<span class="sub">' + what + "</span></div>",
    ).join("") +
    '<p class="sub" id="devTuneText" style="user-select:text;font-family:monospace"></p>' +
    '<div class="row"><button type="button" id="devTuneReset">Reset the numbers</button></div>';
  courses.after(tune);
  for (const b of tune.querySelectorAll("[data-dev-tune]")) b.addEventListener("click", () => devTune(b.dataset.devTune, +b.dataset.dir));
  $("devTuneReset").addEventListener("click", devTuneReset);
  devTuneShow();
  Object.assign(DF, { setJump, devCourse, devTune, devTuneReset, devTuneText, devTuneLoad });
  setJump(new URLSearchParams(location.search).get("jump") !== "0");
}
