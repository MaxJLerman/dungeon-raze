// ---------- the jump's menu ----------
// The jump's switch is core (setJump, 09_main.js): every build opens with it
// on unless the address says jump=0, as the tests' does (docs/notes/height.md).
// The menu turns it off and on, opens the courses of the test world and the
// Obstacle Yard and the sections of the Lava Tower, and tunes the numbers.

// The menu's Jump button: the switch, then the menu's own label
function devJumpFlip() {
  setJump();
  devRender();
}
// Opens the test world, or the world of courses of another name (COURSE_WORLDS), at
// the course id's pad, or at the middle with none, and plays
function devCourse(id = null, world = "course") {
  enterCourse(id, world);
  play();
}
// Opens the Lava Tower at the landing at, the foot if not given, as a practice, which is
// never kept, and plays
function devTower(at = 0) {
  enterTower({ at, practice: true });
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
// The same for the moves (06k, 06l, 06m), after the jump's seven. Each entry is
// [table's name, key, step, least, most, what it is], the table named by a string
// and found in MOVE_TABLES. Kept under dungeon-raze.movetune, keyed "WALLRUN.t".
const MOVE_TUNE = [
  ["WALLRUN", "t", 0.1, 0.3, 2, "Wall run's length, s"],
  ["WALLRUN", "push", 0.5, 1, 10, "Kick off a wall, m/s"],
  ["WALLRUN", "fallV", 0.5, 3, 14, "Fastest fall a wall catches, m/s"],
  ["ROPE", "pump", 0.5, 0, 20, "Stick pumping a swing, m/s\u00b2"],
  ["ROPE", "maxA", 0.05, 0.3, 1.4, "Highest swing, rad"],
  ["ROPE", "hop", 0.25, 0, 8, "Jump off a rope, m/s up"],
  ["JUMPPAD", "h", 0.25, 1, 10, "Pad's throw over its top, m"],
];
const MOVE_TUNE_KEY = "dungeon-raze.movetune";
const MOVE_TABLES = { WALLRUN, ROPE, JUMPPAD };
// An id as the screen and the line know it: "WALLRUN.t" for a move's number, the
// bare key for the jump's
const devTuneId = (t) => (t.length === 6 ? t[0] + "." + t[1] : t[0]);
const MOVE_BASE = Object.fromEntries(MOVE_TUNE.map((t) => [devTuneId(t), MOVE_TABLES[t[0]][t[1]]]));
// Puts the numbers JUMP_TUNE names back as the core has them, then lays over
// them what the device kept. A kept value that is not a number in its range is
// ignored. This is what the page runs as it opens.
function devTuneLoad() {
  for (const [k] of JUMP_TUNE) JUMP[k] = JUMP_BASE[k];
  for (const t of MOVE_TUNE) MOVE_TABLES[t[0]][t[1]] = MOVE_BASE[devTuneId(t)];
  const keptOf = (key) => {
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem(key) || "null");
    } catch (e) {}
    return kept && typeof kept === "object" ? kept : {};
  };
  const kept = keptOf(JUMP_TUNE_KEY);
  for (const [k, , lo, hi] of JUMP_TUNE) {
    const v = kept[k];
    if (typeof v === "number" && v >= lo && v <= hi) JUMP[k] = v;
  }
  const keptM = keptOf(MOVE_TUNE_KEY);
  for (const t of MOVE_TUNE) {
    const v = keptM[devTuneId(t)];
    if (typeof v === "number" && v >= t[3] && v <= t[4]) MOVE_TABLES[t[0]][t[1]] = v;
  }
}
// Keeps the numbers that differ from the core's, or nothing if none does. A
// browser that refuses storage keeps the change for this page only.
function devTuneSave() {
  const out = {},
    outM = {};
  for (const [k] of JUMP_TUNE) if (JUMP[k] !== JUMP_BASE[k]) out[k] = JUMP[k];
  for (const t of MOVE_TUNE) {
    const id = devTuneId(t);
    if (MOVE_TABLES[t[0]][t[1]] !== MOVE_BASE[id]) outM[id] = MOVE_TABLES[t[0]][t[1]];
  }
  try {
    if (Object.keys(out).length) localStorage.setItem(JUMP_TUNE_KEY, JSON.stringify(out));
    else localStorage.removeItem(JUMP_TUNE_KEY);
    if (Object.keys(outM).length) localStorage.setItem(MOVE_TUNE_KEY, JSON.stringify(outM));
    else localStorage.removeItem(MOVE_TUNE_KEY);
  } catch (e) {}
}
// Every number the screen steps, in order: the jump's seven, then the moves'.
// Each is [id, its table, its key, step, least, most, what it is].
const devTuneRows = () => [
  ...JUMP_TUNE.map(([k, st, lo, hi, what]) => [k, JUMP, k, st, lo, hi, what]),
  ...MOVE_TUNE.map((t) => [devTuneId(t), MOVE_TABLES[t[0]], t[1], t[2], t[3], t[4], t[5]]),
];
// Moves a number one step up (dir 1) or down (-1) at once, within its range,
// and keeps it. Returns the new value, or null for a key not in the list.
function devTune(key, dir) {
  const t = devTuneRows().find((q) => q[0] === key);
  if (!t) return null;
  const [, tab, k, st, lo, hi] = t;
  tab[k] = Math.min(hi, Math.max(lo, +(tab[k] + (dir < 0 ? -st : st)).toFixed(3)));
  devTuneSave();
  devTuneShow();
  return tab[k];
}
// Every number back to the core's, and nothing kept.
function devTuneReset() {
  for (const [k] of JUMP_TUNE) JUMP[k] = JUMP_BASE[k];
  for (const t of MOVE_TUNE) MOVE_TABLES[t[0]][t[1]] = MOVE_BASE[devTuneId(t)];
  devTuneSave();
  devTuneShow();
}
// The numbers as one line to send back: "h 1.3, air 0.7, ..., WALLRUN.t 1, ...",
// the jump's seven then the moves', the ones the owner has moved marked with an
// asterisk.
function devTuneText() {
  const base = (id) => (id in MOVE_BASE ? MOVE_BASE[id] : JUMP_BASE[id]);
  return devTuneRows()
    .map(([id, tab, k]) => id + " " + tab[k] + (tab[k] !== base(id) ? "*" : ""))
    .join(", ");
}
function devTuneShow() {
  for (const [id, tab, k] of devTuneRows()) {
    const s = document.querySelector('[data-dev-tune-value="' + id + '"]');
    if (s) s.textContent = id + " " + tab[k];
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
  $("devJump").addEventListener("click", devJumpFlip);
  // the test world and the Obstacle Yard, a row to each: a button for the world, and
  // one for each course it has
  let last = row;
  for (const [world, name] of [
    ["course", "Test world"],
    ["yard", "Obstacle Yard"],
  ]) {
    const courses = document.createElement("div");
    courses.className = "row";
    courses.innerHTML = [{ id: "", name }, ...COURSE_WORLDS[world]().courses]
      .map((c) => '<button type="button" data-dev-world="' + world + '" data-dev-course="' + c.id + '">' + c.name + "</button>")
      .join("");
    for (const b of courses.querySelectorAll("[data-dev-course]"))
      b.addEventListener("click", () => devCourse(b.dataset.devCourse || null, world));
    last.after(courses);
    last = courses;
  }
  // the Lava Tower: a button for the foot, and one for each section at its landing
  const tower = document.createElement("div");
  tower.className = "row";
  tower.innerHTML = ["Lava Tower", ...TOWER_SECTIONS.map((s) => s.name)]
    .map((name, i) => '<button type="button" data-dev-tower="' + Math.max(0, i - 1) + '">' + name + "</button>")
    .join("");
  for (const b of tower.querySelectorAll("[data-dev-tower]")) b.addEventListener("click", () => devTower(+b.dataset.devTower));
  last.after(tower);
  last = tower;
  // the steppers under them: a number between a minus and a plus, and the line to send back
  const tune = document.createElement("div");
  tune.innerHTML =
    '<p class="sub">Tune the jump and the moves. Kept on this device until reset.</p>' +
    devTuneRows().map(
      ([k, , , , , , what]) =>
        '<div class="row" style="align-items:center">' +
        '<button type="button" data-dev-tune="' + k + '" data-dir="-1">\u2212</button>' +
        '<span data-dev-tune-value="' + k + '" style="min-width:12ch;text-align:center;font:20px monospace;color:var(--bone)"></span>' +
        '<button type="button" data-dev-tune="' + k + '" data-dir="1">+</button>' +
        '<span class="sub">' + what + "</span></div>",
    ).join("") +
    '<p class="sub" id="devTuneText" style="user-select:text;font-family:monospace"></p>' +
    '<div class="row"><button type="button" id="devTuneReset">Reset the numbers</button></div>';
  last.after(tune);
  for (const b of tune.querySelectorAll("[data-dev-tune]")) b.addEventListener("click", () => devTune(b.dataset.devTune, +b.dataset.dir));
  $("devTuneReset").addEventListener("click", devTuneReset);
  devTuneShow();
  Object.assign(DF, { devCourse, devTower, devTune, devTuneReset, devTuneText, devTuneLoad });
}
