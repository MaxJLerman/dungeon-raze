// ---------- game state, classes, combat, AI ----------
const G = {
  state: "title",
  t: 0,
  slowT: 0,
  hitstop: 0,
  shake: 0,
  world: null,
  player: null,
  enemies: [],
  projs: [],
  parts: [],
  arcs: [],
  rings: [],
  drips: [],
  ghosts: [],
  pending: [],
  kills: 0,
  deaths: 0,
  runT: 0,
  checkpoint: null,
  bossDead: false,
  bossSeen: false,
  // routes found so far in this update; setRoute allows two
  routeN: 0,
  // true while the player is inside the boss chamber
  inBoss: false,
  // the enemy definitions of this world when they are not EDEF's own (a
  // rank above E, rankDefs; a co-op dungeon for two, coopTwoDefs), else null
  edef: null,
  gate: null,
  // the hall portal that is asking which gate to enter, { rank, yaw }
  // (gateAsk), and true from "Stay out" until the player is outside every
  // open portal
  ask: null,
  askOff: false,
  // the tower's doorway asking what to do with the climb kept, { c, yaw }: the climb as the
  // store keeps it and the doorway's facing (towerGo). While it is asked the state is
  // "climb". askOff is true from "Stay out" there too.
  askClimb: null,
  flashRed: 0,
  flashWhite: 0,
  msgs: [],
  noLock: false,
  seed: 1,
  // "hub" is the hall, "cave" is a dungeon, "course" is a world of blocks
  // (enterBlocks), which clears the next two. gid is the gate last entered (an
  // id of GATES) and grade its rank; neither is cleared in the hall. grade is
  // the rank of the run: newRun builds G.edef from it (rankDefs) and
  // turnLimit reads it.
  zone: "cave",
  grade: null,
  gid: null,
  // the test world's own state (enterCourse), null in every other world
  course: null,
  // the climb of the Lava Tower (enterTower), null in every other world
  climb: null,
  // a running portal transition { t, gate, swapped }, and the black overlay
  // amount it drives, 0 to 1
  trans: null,
  fade: 0,
  // clock for the title screen's camera sway
  t0: 0,
  // the Riftwalker's open rift ends, oldest first, and its Drop holes
  rifts: [],
  holes: [],
  // poison clouds left by bloaters and spore clouds by puffers, { kind, x, z, lv, r, t, tick }
  clouds: [],
  // the ink blots on this player's screen (06f_blots.js), and the screen's
  // shape and whether motion is reduced, which the main file keeps
  blots: [],
  view: null,
  rm: false,
  // the pools an eel has shocked, { body, room, t, dur }
  shocks: [],
  // the aftershocks of the Warden for two's slam, { x, z, lv, t, o, hit } (waveStart)
  waves: [],
  // chunks of the crocodile's cavern ceiling, falling and fallen (crocCeiling),
  // and the capsules of the Warden for two's seal
  chunks: [],
  // the Warden for two's seal while it stands, { t, ids, down, fade } (sealBegin)
  seal: null,
  // the Healer's guardian spirit while one is out (useSpecial, wardUpdate), else null
  ward: null,
  // how dark the cave is, { v, to }: both 0 to 1, v moving toward to (darkUpdate)
  dark: { v: 0, to: 0 },
  // the Pale Mother's bad trip (06h_mother.js): a base by her stage, a spike
  // her spore burst adds, and their sum k, 0 to 1
  trip: { base: 0, spike: 0, k: 0 },
  // the Pale Mother's root lanes racing in over the floor (laneWave, 06h_mother.js),
  // { x0, z0, dx, dz, s, len, w, t, hit, by }
  lanes: [],
  // this run's score and combo (runFresh, 06a_score.js), the run before
  // it, { score, best, mate } when it scored, and the count of the
  // player's attacks, which keys a combo hit
  run: runFresh(),
  lastRun: null,
  atkN: 0,
};
const keys = {},
  taps = {},
  mouse = { dx: 0, dy: 0, wheel: 0 };
const cam = {
  yaw: 0,
  pitch: 0.3,
  dist: 5.6,
  cd: 5.6,
  // the shoulder offset now (camUpdate)
  so: 0.6,
  x: 0,
  y: 2,
  z: 0,
  fov: 1.08,
  px: 0,
  pz: 0,
  // the height the pivot stands on, and the level it keeps through a hop
  // (camFollow); how far the view is raised or lowered for a block (camRest);
  // the pitch it was last to rest at (camRest); the player's own a frame ago
  // (camEase); and how far blocks near the camera's line are thinned out, 0 to 1
  // (camUpdate)
  py: 0,
  lv: 0,
  tilt: 0,
  aim: 0,
  seen: 0,
  thin: 0,
  sens: 0.0024,
};
const tap = (c) => {
  if (taps[c]) {
    taps[c] = false;
    return true;
  }
  return false;
};
const say = (text, cls = "", dur = 1.2) => {
  G.msgs.push({ text, cls, t: dur });
  if (G.msgs.length > 3) G.msgs.shift();
};

// ---- bindings + options ----
const DEFAULT_BINDS = {
  fwd: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  light: "Mouse0",
  heavy: "KeyF",
  guard: "Mouse2",
  dodge: "Space",
  lock: "KeyQ",
  special: "KeyV",
  tool: "KeyR",
  heal: "KeyE",
  mute: "KeyM",
  interact: "KeyG",
};
const ACTIONS = [
  ["fwd", "Move forward"],
  ["back", "Move back"],
  ["left", "Move left"],
  ["right", "Move right"],
  ["sprint", "Sprint"],
  ["light", "Attack"],
  ["heavy", "Heavy attack"],
  ["guard", "Guard and parry"],
  ["dodge", "Dodge"],
  ["interact", "Interact"],
  ["lock", "Lock on"],
  ["special", "Class ability"],
  ["tool", "Class tool"],
  ["heal", "Heal"],
  ["mute", "Sound on or off"],
];
const BIND = Object.assign({}, DEFAULT_BINDS);
// What the jump (06i_height.js) needs kept beside the tables. `dodge` is
// Dodge's key without the jump, which "b" in the save holds even while there
// is one, so that a build with no jump reads its own keys. `j` is the pair of
// keys { dodge, jump } with it, saved under "j", and `pad` the jump's
// controller button: both are kept while it is off, and null with none saved.
const JUMP_SAVE = { dodge: "Space", j: null, pad: null };
// controller buttons, as "P:" and the standard-mapping index. Movement has no
// entry: it is the left stick. null is unbound. The default is the Shoulder
// attacks layout. Interact shares the attack button, and both layouts leave
// Cross or A (P:0) for the jump (jumpBinds) and the D-pad for the abilities to
// come.
const DEFAULT_PAD = {
  light: "P:5",
  heavy: "P:7",
  guard: "P:4",
  special: "P:6",
  dodge: "P:1",
  sprint: "P:10",
  lock: "P:11",
  heal: "P:2",
  tool: "P:3",
  mute: null,
  interact: "P:5",
};
// the layouts a player can pick: a table each, with the keys of DEFAULT_PAD
const PAD_LAYOUTS = {
  shoulder: DEFAULT_PAD,
  face: {
    light: "P:2",
    heavy: "P:3",
    guard: "P:4",
    special: "P:6",
    dodge: "P:1",
    sprint: "P:10",
    lock: "P:11",
    heal: "P:5",
    tool: "P:7",
    mute: null,
    interact: "P:2",
  },
};
const PAD_BIND = Object.assign({}, DEFAULT_PAD);
// the player's own bindings, kept while a layout is in use so that picking
// Custom brings them back. null until the bindings have matched no layout.
const PAD_SAVE = { custom: null };
// Puts the jump into the tables above, or takes it out, in place: with it
// Jump is Space (Cross or A on a pad) and Dodge moves to C. Nothing is saved.
function jumpBinds(on) {
  if (!!on === ("jump" in DEFAULT_BINDS)) return;
  const at = ACTIONS.findIndex(([a]) => a === "dodge") + 1;
  if (on) {
    DEFAULT_BINDS.dodge = "KeyC";
    DEFAULT_BINDS.jump = "Space";
    ACTIONS.splice(at, 0, ["jump", "Jump"]);
    for (const id in PAD_LAYOUTS) PAD_LAYOUTS[id].jump = "P:0";
    PAD_BIND.jump = Object.values(PAD_BIND).includes("P:0") ? null : "P:0";
    JUMP_SAVE.dodge = BIND.dodge;
    jumpKeys();
  } else {
    DEFAULT_BINDS.dodge = "Space";
    delete DEFAULT_BINDS.jump;
    ACTIONS.splice(at, 1);
    for (const id in PAD_LAYOUTS) delete PAD_LAYOUTS[id].jump;
    delete PAD_BIND.jump;
    BIND.dodge = jumpOffDodge();
    delete BIND.jump;
  }
}
// Binds Dodge and Jump while there is a jump: to the saved pair, or with none
// to C and Space, a Dodge the player had moved staying where it is. A key
// another action holds stays that action's. The one that wanted it takes the
// first free of C, X, Z and B, or failing those of the default keys: there are
// 16 of them for 16 actions, so one is always free.
function jumpKeys() {
  const own = JUMP_SAVE.dodge,
    want = JUMP_SAVE.j || { dodge: own === "Space" ? "KeyC" : own, jump: "Space" },
    used = new Set();
  for (const a in BIND) if (a !== "dodge" && a !== "jump") used.add(BIND[a]);
  for (const a of ["dodge", "jump"]) {
    BIND[a] = [want[a], "KeyC", "KeyX", "KeyZ", "KeyB", ...Object.values(DEFAULT_BINDS)].find(
      // a Dodge that falls does not take the key Jump wants
      (c) => !used.has(c) && (c === want[a] || c !== want.jump),
    );
    used.add(BIND[a]);
  }
}
// Dodge's key without the jump, asked while there is one. If another action
// has been put on it since, it is the key Dodge has with the jump, which
// nothing else holds.
function jumpOffDodge() {
  for (const a in BIND)
    if (a !== "dodge" && a !== "jump" && BIND[a] === JUMP_SAVE.dodge) return BIND.dodge;
  return JUMP_SAVE.dodge;
}
// P:9 pauses and is not bindable. The D-pad is bindable in play, and moves
// menu focus on a menu.
const PAD_CODES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 17].map(
  (i) => "P:" + i,
);
// tsize scales the touch buttons, topac is their idle opacity and tnotch keeps
// them clear of the notch and rounded corners
const OPT = {
  cls: "assassin",
  sens: 1,
  invY: false,
  psens: 1,
  padHideTouch: true,
  rumble: true,
  tsize: 1,
  topac: 0.6,
  tnotch: true,
  // sound on or off, set through setSound (09_main.js)
  sound: true,
  // which figures are drawn: null (not chosen), "rigged" or "blocks"
  // (07k_rig.js, docs/notes/characters.md)
  figs: null,
};
// a touch button sets "T:action" and a pad button "P:i"; both are read here
// beside the bound key
const held = (a) =>
    !!keys[BIND[a]] ||
    !!keys["T:" + a] ||
    (!!PAD_BIND[a] && !!keys[PAD_BIND[a]]),
  hit = (a) => {
    // all three taps are read, so that all are consumed
    const k = tap(BIND[a]),
      t = tap("T:" + a),
      d = PAD_BIND[a] ? tap(PAD_BIND[a]) : false;
    return k || t || d;
  };
function keyName(c) {
  if (!c) return "Unbound";
  if (c.startsWith("P:")) return padName(c, PAD.fam);
  const M = {
    Mouse0: "Left click",
    Mouse1: "Middle click",
    Mouse2: "Right click",
    Mouse3: "Mouse 4",
    Mouse4: "Mouse 5",
    Space: "Space",
    ShiftLeft: "Left Shift",
    ShiftRight: "Right Shift",
    ControlLeft: "Left Ctrl",
    ControlRight: "Right Ctrl",
    AltLeft: "Left Alt",
    AltRight: "Right Alt",
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    Backquote: "`",
    Minus: "-",
    Equal: "=",
    BracketLeft: "[",
    BracketRight: "]",
    Semicolon: ";",
    Quote: "'",
    Comma: ",",
    Period: ".",
    Slash: "/",
    Backslash: "\\",
  };
  if (M[c]) return M[c];
  if (c.startsWith("Key")) return c.slice(3);
  if (c.startsWith("Digit")) return c.slice(5);
  if (c.startsWith("Numpad")) return "Num " + c.slice(6);
  return c;
}
// the name of the button for an action on the input in use: the pad's
// binding while a pad was the last input, else the keyboard or mouse one
function actKey(a) {
  return PAD.active ? padName(PAD_BIND[a], PAD.fam) : keyName(BIND[a]);
}
// Hidden classes unlocked at their plaques, saved under "u". A class without
// `hidden` is always open.
const UNLOCKED = new Set();
// The dev menu (the dev folder), set only on a local page of a build that includes
// it. A release build leaves that folder out, so this stays null and every
// `DEV &&` check is inert.
let DEV = null;
// The figure of a player (kind "player", a class id) or an enemy (kind
// "enemy", a type). The page's builders make it; the host copy holds no
// figure file, FIGS is null there and so is every fig. Only this reads FIGS.
function figFor(kind, id) {
  return FIGS ? FIGS[kind](id) : null;
}
// Co-op (06d_coophost.js and the client): null except during a co-op run, so
// every `NET` check is inert in single player. Its hooks are always all there.
let NET = null;
function classOpen(id) {
  return (
    Object.hasOwn(CLASSES, id) &&
    (!CLASSES[id].hidden || UNLOCKED.has(id) || !!(DEV && DEV.unlocked.has(id)))
  );
}
function pickable() {
  return CLASS_IDS.filter(classOpen);
}
// A class co-op plays: one that exists and is not hidden.
// The room's picker, the client and the host all ask this one question.
function classOnline(id) {
  return Object.hasOwn(CLASSES, id) && !CLASSES[id].hidden;
}
// true when the class was locked until now
function unlockClass(id) {
  if (!Object.hasOwn(CLASSES, id) || UNLOCKED.has(id)) return false;
  UNLOCKED.add(id);
  saveOpt();
  return true;
}
// Gates whose boss a class has beaten, saved under "c": class id to gate
// ids. A rank opens when any class has cleared any gate of the rank before it
// (rankOpen). No prototype, so a saved key such as "__proto__" is only ever a
// key.
const CLEARED = Object.create(null);
// true when this class had not cleared the gate until now
function clearGate(gid, cls) {
  if (!Object.hasOwn(CLASSES, cls) || !gateDef(gid)) return false;
  const list = CLEARED[cls] || (CLEARED[cls] = []);
  if (list.includes(gid)) return false;
  list.push(gid);
  saveOpt();
  return true;
}
function gateCleared(gid) {
  for (const id in CLEARED) if (CLEARED[id].includes(gid)) return true;
  return false;
}
// any gate of the rank, by any class
function rankCleared(rank) {
  for (const id in CLEARED) if (CLEARED[id].some((g) => gateDef(g)?.rank === rank)) return true;
  return false;
}
function resetCleared() {
  for (const id in CLEARED) delete CLEARED[id];
  saveOpt();
}
function saveOpt() {
  const on = jumpBuild(),
    b = Object.assign({}, BIND),
    p = Object.assign({}, PAD_BIND);
  if (on) {
    b.dodge = jumpOffDodge();
    delete b.jump;
  } else if (JUMP_SAVE.pad && !Object.values(p).includes(JUMP_SAVE.pad)) p.jump = JUMP_SAVE.pad;
  try {
    localStorage.setItem(
      "dungeon-raze.v2",
      JSON.stringify({
        b,
        p,
        // the custom set, and the mark of a save made since the layouts
        pc: PAD_SAVE.custom,
        pv: 2,
        o: OPT,
        u: [...UNLOCKED],
        c: CLEARED,
        // the keys with the jump; left out while there are none to keep
        j: on ? { dodge: BIND.dodge, jump: BIND.jump } : JUMP_SAVE.j || undefined,
      }),
    );
  } catch (e) {
    /* storage may be unavailable */
  }
}
function loadOpt() {
  try {
    const d = JSON.parse(localStorage.getItem("dungeon-raze.v2") || "null");
    if (!d) return;
    // "b" is read as it is without the jump, whose keys are laid over it after
    if (jumpBuild()) BIND.dodge = JUMP_SAVE.dodge;
    for (const k in DEFAULT_BINDS)
      if (d.b && typeof d.b[k] === "string") BIND[k] = d.b[k];
    // the plaques release had dodge on B and Interact on Space: a save with
    // that pair takes today's defaults, Space and G, unless G is taken
    if (
      d.b &&
      d.b.dodge === "KeyB" &&
      d.b.interact === "Space" &&
      !Object.values(d.b).includes("KeyG")
    ) {
      BIND.dodge = "Space";
      BIND.interact = "KeyG";
    }
    JUMP_SAVE.j =
      d.j && typeof d.j.dodge === "string" && typeof d.j.jump === "string"
        ? { dodge: d.j.dodge, jump: d.j.jump }
        : null;
    JUMP_SAVE.pad = d.p && PAD_CODES.includes(d.p.jump) ? d.p.jump : null;
    if (jumpBuild()) {
      JUMP_SAVE.dodge = BIND.dodge;
      jumpKeys();
    }
    // Controller bindings. A value counts only when the save holds the key
    // and it is unbound or a bindable code.
    PAD_SAVE.custom = null;
    if (d.p && typeof d.p === "object") {
      const has = (t, k) =>
        !!t && Object.hasOwn(t, k) && (t[k] === null || PAD_CODES.includes(t[k]));
      // A whole table from a saved one. An action the save does not hold
      // (one added since it was written) takes the button `base` gives it
      // if the save leaves that free, and none if not: a new action never
      // lands on a button the player gave to something else. Interact may
      // join Attack, as anywhere.
      const fill = (t, base) => {
        const out = {};
        for (const k in DEFAULT_PAD) {
          if (has(t, k)) {
            out[k] = t[k];
            continue;
          }
          const want = base[k],
            pair = k === "light" ? "interact" : k === "interact" ? "light" : null;
          let free = true;
          for (const j in DEFAULT_PAD)
            if (j !== pair && has(t, j) && t[j] === want) free = false;
          out[k] = want && free ? want : null;
        }
        return out;
      };
      if (!(d.pv >= 2)) {
        // A save from before the layouts, when Interact was on Cross or A.
        // (A later build's save, with a higher mark, is not one of these.)
        // One still on that default takes today's; any other is left as it
        // was, which makes it the custom set.
        const was = Object.assign({}, DEFAULT_PAD, { interact: "P:0" });
        let same = true;
        for (const k in was) {
          PAD_BIND[k] = has(d.p, k) ? d.p[k] : was[k];
          if (PAD_BIND[k] !== was[k]) same = false;
        }
        if (same) Object.assign(PAD_BIND, DEFAULT_PAD);
        // the jump is newer than such a save: it takes no button in use
        else if (jumpBuild() && Object.keys(was).some((k) => k !== "jump" && PAD_BIND[k] === "P:0"))
          PAD_BIND.jump = null;
      } else {
        // an action the save does not hold comes from the layout the rest of
        // it matches, so a new action cannot take a player off their layout
        let base = DEFAULT_PAD;
        for (const id in PAD_LAYOUTS) {
          let fits = true;
          for (const k in DEFAULT_PAD)
            if (has(d.p, k) && d.p[k] !== PAD_LAYOUTS[id][k]) fits = false;
          if (fits) {
            base = PAD_LAYOUTS[id];
            break;
          }
        }
        Object.assign(PAD_BIND, fill(d.p, base));
        // The remembered custom set, only when every action it holds is
        // sound; one it does not hold is filled from the default, so a new
        // action does not cost a player their set. A set that comes out as
        // a layout is no custom set.
        const pc = d.pc;
        let sound = !!pc && typeof pc === "object" && !Array.isArray(pc);
        for (const k in DEFAULT_PAD)
          if (sound && Object.hasOwn(pc, k) && !has(pc, k)) sound = false;
        if (sound) {
          const made = fill(pc, DEFAULT_PAD);
          let isLayout = false;
          for (const id in PAD_LAYOUTS) {
            let fits = true;
            for (const k in DEFAULT_PAD) if (made[k] !== PAD_LAYOUTS[id][k]) fits = false;
            if (fits) isLayout = true;
          }
          if (!isLayout) PAD_SAVE.custom = made;
        }
      }
      // (with the jump always: a set saved while it was off has not its button)
      if ((!PAD_SAVE.custom || jumpBuild()) && padLayout() === "custom")
        PAD_SAVE.custom = Object.assign({}, PAD_BIND);
    }
    if (Array.isArray(d.u))
      for (const id of d.u) if (Object.hasOwn(CLASSES, id)) UNLOCKED.add(id);
    // only known classes and gates; anything else in "c" is dropped. A save
    // from before gates had ids holds grade letters: E was the cave and D the
    // sewer
    if (d.c && typeof d.c === "object" && !Array.isArray(d.c))
      for (const id in d.c)
        if (Object.hasOwn(CLASSES, id) && Array.isArray(d.c[id]))
          for (const v of d.c[id]) {
            const g = v === "E" ? "cave" : v === "D" ? "sewer" : v;
            if (gateDef(g)) {
              const list = CLEARED[id] || (CLEARED[id] = []);
              if (!list.includes(g)) list.push(g);
            }
          }
    if (d.o) {
      // a hidden class that is not unlocked falls back to the first open one
      if (Object.hasOwn(CLASSES, d.o.cls)) OPT.cls = classOpen(d.o.cls) ? d.o.cls : pickable()[0];
      if (d.o.sens > 0.1 && d.o.sens < 5) OPT.sens = d.o.sens;
      OPT.invY = !!d.o.invY;
      const num = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi;
      OPT.psens = num(d.o.psens, 0.2, 3) ? d.o.psens : 1;
      OPT.padHideTouch =
        typeof d.o.padHideTouch === "boolean" ? d.o.padHideTouch : true;
      OPT.rumble = typeof d.o.rumble === "boolean" ? d.o.rumble : true;
      if (num(d.o.tsize, 0.8, 1.2)) OPT.tsize = d.o.tsize;
      if (num(d.o.topac, 0.2, 1)) OPT.topac = d.o.topac;
      if (typeof d.o.tnotch === "boolean") OPT.tnotch = d.o.tnotch;
      OPT.sound = typeof d.o.sound === "boolean" ? d.o.sound : true;
      if (d.o.figs === "rigged" || d.o.figs === "blocks") OPT.figs = d.o.figs;
    }
  } catch (e) {
    /* ignore */
  }
}
function setBind(a, code) {
  const old = BIND[a];
  for (const k in BIND) if (k !== a && BIND[k] === code) BIND[k] = old;
  BIND[a] = code;
  saveOpt();
}
// the layout PAD_BIND is, or "custom" when it is neither
function padLayout() {
  for (const id in PAD_LAYOUTS) {
    const t = PAD_LAYOUTS[id];
    let same = true;
    for (const k in DEFAULT_PAD) if (PAD_BIND[k] !== t[k]) same = false;
    if (same) return id;
  }
  return "custom";
}
// Take a layout, or the remembered custom set. False, with nothing changed,
// for an unknown name or for "custom" with no set remembered. Keys and
// settings are never touched.
function applyPadLayout(id) {
  const t =
    id === "custom"
      ? PAD_SAVE.custom
      : Object.hasOwn(PAD_LAYOUTS, id)
        ? PAD_LAYOUTS[id]
        : null;
  if (!t) return false;
  for (const k in DEFAULT_PAD) PAD_BIND[k] = t[k];
  saveOpt();
  return true;
}
// The same swap rule for a controller button, with one pair let off it:
// Attack and Interact may share a button. While they do they move as one in
// a swap, so no other two actions can come to share:
//  - one of the two bound to the other's button moves nobody
//  - bound to a button nothing holds, an action moves alone (how the two split)
//  - otherwise the holders take the action's old button, and its partner,
//    if they shared, goes with it
//  - an action that had no button (Sound, by default) has none to give, so
//    the holders take the first button nothing holds: no rebind leaves an
//    action without a button. There is always one: 16 codes, 11 actions (12
//    with the jump).
function setPadBind(a, code) {
  const old = PAD_BIND[a],
    pair = a === "light" ? "interact" : a === "interact" ? "light" : null,
    shared = !!pair && !!old && PAD_BIND[pair] === old;
  if (code && !(pair && PAD_BIND[pair] === code)) {
    let held = false;
    const used = Object.values(PAD_BIND),
      to = old || PAD_CODES.find((c) => c !== code && !used.includes(c)) || null;
    for (const k in PAD_BIND)
      if (k !== a && PAD_BIND[k] === code) {
        PAD_BIND[k] = to;
        held = true;
      }
    if (held && shared) PAD_BIND[pair] = code;
  }
  PAD_BIND[a] = code;
  if (padLayout() === "custom") PAD_SAVE.custom = Object.assign({}, PAD_BIND);
  saveOpt();
}

const WHITE = [1, 0.95, 0.8],
  CYAN = [0.3, 0.9, 1],
  RED = [1, 0.2, 0.12],
  AMBER = [1, 0.65, 0.2],
  VIOLET = [0.7, 0.45, 1],
  GREEN = [0.55, 1, 0.45],
  ORANGE = [1, 0.5, 0.18],
  GOLD = [1, 0.85, 0.45],
  CRIMSON = [1, 0.28, 0.32],
  HAZARD = [1, 0.92, 0.15],
  MAGENTA = [0.95, 0.3, 0.75],
  AZURE = [0.45, 0.65, 1];

// The Healer's numbers, every one a first guess (docs/notes/player.md). A
// field is read where its behaviour lives; stage 1's first task uses `steal`.
const HEALER = {
  steal: 0.06, // mace hit life steal, share of damage dealt
  parryHeal: 8, // health a parry gives
  counterT: 1, // seconds after a parry the next swing is a counter
  counterMul: 1.6, // a counter's damage
  counterSteal: 0.25, // a counter's life steal
  mendRead: 0.6, // seconds rooted reading Mend
  mendT: 4, // seconds a Mend heals and buffs
  mendShare: 1 / 3, // share of full health a Mend heals
  mendCut: 0.3, // share of damage a Mend's buff takes off
  mendR: 6, // metres a Mend reaches (stage 2: the partner)
  mendLow: 0.25, // a partner under this share of full health when a Mend reaches them is healed to full
  wardT: 15, // seconds the guardian lasts
  wardEvery: 1.1, // seconds between its strikes
  wardDmg: 8,
  wardPost: 8,
  wardLock: 6, // metres: lock or last-hit target in reach
  wardNear: 5, // metres: nearest hunter in reach
  wardSteal: 0.2, // share of its damage that heals the healer
  firstR: 4, // metres: wind-ups it strikes first at
  firstCD: 2.5, // seconds between first strikes
  cancelCD: 2.5, // seconds a cancelled attacker waits before it plans another attack
  wardSide: 0.75, // metres right of the healer it floats (its hits come from there)
  wardY: 0.3, // metres it floats above the floor (drawing only)
  wardDash: 0.35, // seconds a strike's dash out to the target and back takes
  stillT: 1.5, // seconds still before fading
  fadeT: 0.25, // seconds to fade in or out (drawing only)
  touch: 0.15, // metres past the two bodies' radii that finds a hidden healer
};
// The player's guard posture, every number a first guess (docs/notes/player.md).
// Only a blocked hit fills it (`raw * blockMul`); a full bar breaks the guard.
// A class's `posture` is its bar's size.
const POSTURE = {
  parry: 20, // a parry takes this off
  delay: 0.9, // seconds after a blocked hit before it drains
  drainOut: 38, // a second, outside the guard
  drainIn: 12, // a second, while guarding
  after: 0.5, // share of the bar left on leaving a guard break
  warn: 0.75, // share at which the HUD bar warns
};
// The dodge's reward, first guesses too: a perfect dodge opens a counter
// window in which the player's next hit does more posture damage.
const DODGE = {
  counterT: 0.8, // seconds the window stays open
  counterMul: 2, // posture damage of the hit that lands in it
};

// ---- classes ----
const CLASSES = {
  assassin: {
    name: "Assassin",
    tag: "Twin daggers",
    hp: 100,
    posture: 100,
    walk: 5.6,
    run: 8.4,
    chain: "l1",
    heavy: "heavy",
    dash: "dash",
    ambush: 3,
    back: 1.5,
    parry: 0.2,
    blockMul: 1.1,
    chip: 0.12,
    guardArc: 1.9,
    col: CYAN,
    dodge: { dist: 5.4, dur: 0.42, ifr: 0.15, tail: 0.15 },
    tool: { id: "knife", name: "Knife", max: 5, ch: "▲" },
    special: { id: "blink", name: "Blink", cost: 40 },
    kit: [
      ["Attack", "Four-hit dagger chain"],
      ["Heavy", "Long lunging thrust"],
      ["Tool", "Throwing knives"],
      ["Ability", "Blink behind your target and stab"],
      [
        "Trait",
        "Triple damage on enemies that have not noticed you. Harder hits from behind",
      ],
    ],
  },
  fighter: {
    name: "Fighter",
    tag: "Greatsword",
    hp: 125,
    posture: 110,
    walk: 5.2,
    run: 7.8,
    chain: "g1",
    heavy: "gheavy",
    dash: "gdash",
    ambush: 1.5,
    back: 1.25,
    parry: 0.18,
    blockMul: 1.0,
    chip: 0.1,
    guardArc: 1.9,
    col: ORANGE,
    armor: true,
    dodge: { dist: 4.6, dur: 0.46, ifr: 0.15, tail: 0.15 },
    tool: { id: "rend", name: "Rend", max: 3, ch: "▼" },
    special: { id: "berserk", name: "Berserk", cost: 50 },
    kit: [
      ["Attack", "Three wide, slow sweeps that hit everything in front"],
      ["Heavy", "Full spinning cleave"],
      ["Tool", "Rend: a ground wave that cuts through a line of enemies"],
      ["Ability", "Berserk: 8 seconds of extra damage and life steal"],
      ["Trait", "Your swings are never interrupted by a hit"],
    ],
  },
  tanker: {
    name: "Tanker",
    tag: "Shield and mace",
    hp: 160,
    posture: 120,
    walk: 4.8,
    run: 7.2,
    chain: "t1",
    heavy: "tbash",
    dash: "tbash",
    ambush: 1.5,
    back: 1.25,
    parry: 0.28,
    blockMul: 0.5,
    chip: 0,
    guardArc: 2.6,
    col: GOLD,
    dodge: { dist: 3.8, dur: 0.44, ifr: 0.15, tail: 0.15 },
    tool: { id: "rush", name: "Rush", max: 3, ch: "■" },
    special: { id: "fortress", name: "Fortress", cost: 40 },
    kit: [
      ["Attack", "Three mace blows that build posture fast"],
      ["Heavy", "Shield bash that cracks guards"],
      ["Tool", "Shield rush: charge through danger and slam the first enemy"],
      [
        "Ability",
        "Fortress: for 6 seconds every guarded hit is a parry, even red ones",
      ],
      [
        "Trait",
        "Blocking is cheap and takes no chip damage. The widest parry window",
      ],
    ],
  },
  mage: {
    name: "Mage",
    tag: "Staff",
    hp: 75,
    posture: 100,
    walk: 5.4,
    run: 8.0,
    chain: "m1",
    heavy: "morb",
    dash: "m1",
    ambush: 1.5,
    back: 1,
    parry: 0.2,
    blockMul: 1.3,
    chip: 0.2,
    guardArc: 1.9,
    col: VIOLET,
    ranged: true,
    focusRegen: 2,
    dodge: { dist: 6.4, dur: 0.26, ifr: 0.15, tail: 0.15, warp: true },
    tool: { id: "nova", name: "Nova", max: 3, ch: "●" },
    special: { id: "meteor", name: "Starfall", cost: 60 },
    kit: [
      ["Attack", "Arcane bolts, fired where the camera points"],
      ["Heavy", "Slow orb that bursts on impact"],
      ["Tool", "Nova: a blast around you that throws enemies back"],
      ["Ability", "Starfall: call down a huge burst on your target"],
      ["Trait", "Dodge is a short teleport. Focus refills on its own. Fragile"],
    ],
  },
  ranger: {
    name: "Ranger",
    tag: "Longbow",
    hp: 90,
    posture: 110,
    walk: 5.8,
    run: 8.8,
    chain: "r1",
    heavy: "rpierce",
    dash: "r1",
    ambush: 2,
    back: 1,
    parry: 0.2,
    blockMul: 1.2,
    chip: 0.15,
    guardArc: 1.9,
    col: GREEN,
    ranged: true,
    dodge: { dist: 5.6, dur: 0.4, ifr: 0.15, tail: 0.15 },
    tool: { id: "leap", name: "Leap shot", max: 4, ch: "▶" },
    special: { id: "volley", name: "Volley", cost: 40 },
    kit: [
      ["Attack", "Fast arrows, fired where the camera points"],
      ["Heavy", "Drawn shot that pierces every enemy in line"],
      ["Tool", "Leap shot: spring backwards and fire"],
      ["Ability", "Volley: a fan of seven piercing arrows"],
      [
        "Trait",
        "Fastest on foot. Double damage on enemies that have not noticed you",
      ],
    ],
  },
  // the sixth base class: a mace and a book. `steal` is the share of a mace
  // hit it keeps as life
  healer: {
    name: "Healer",
    tag: "Mace and book",
    hp: 110,
    posture: 100,
    walk: 5.0,
    run: 7.5,
    chain: "h1",
    heavy: "hslam",
    dash: "hdash",
    ambush: 1.5,
    back: 1.25,
    parry: 0.2,
    blockMul: 1.4,
    chip: 0.2,
    // more than pi: the guard holds from every side (hurtPlayer's facing test)
    guardArc: 3.3,
    col: AZURE,
    steal: HEALER.steal,
    // a parry heals and readies a counter (hurtPlayer, doAct)
    counter: true,
    // standing still fades it from sight (stillUpdate)
    still: true,
    dodge: { dist: 4.6, dur: 0.44, ifr: 0.15, tail: 0.15 },
    tool: { id: "mend", name: "Mend", max: 3, ch: "✚" },
    special: { id: "ward", name: "Guardian", cost: 50 },
    kit: [
      ["Attack", "Three mace blows. Each one steals a little life"],
      ["Heavy", "Book slam: shove back what is in front of you"],
      [
        "Tool",
        "Mend: heal yourself and anyone near over 4 seconds, and take less damage meanwhile",
      ],
      [
        "Ability",
        "Guardian: a spirit fights at your side and strikes first at anything about to hit you",
      ],
      [
        "Trait",
        "Stand still to fade from sight. Your force field guards every side",
      ],
    ],
  },
  // hidden: only in the picker once unlocked at its plaque in the hall
  enforcer: {
    name: "Enforcer",
    tag: "Pistols and shotgun",
    hidden: true,
    hp: 100,
    posture: 105,
    walk: 5.5,
    run: 8.4,
    chain: "e1",
    heavy: "eshot",
    dash: "eslide",
    ambush: 1.5,
    back: 1,
    parry: 0.2,
    blockMul: 1.15,
    chip: 0.15,
    guardArc: 1.9,
    col: CRIMSON,
    ranged: true,
    dodge: { dist: 5.0, dur: 0.4, ifr: 0.15, tail: 0.15 },
    tool: { id: "sticky", name: "Sticky bomb", max: 3, ch: "◆" },
    special: { id: "grapple", name: "Grapple", cost: 35 },
    kit: [
      ["Attack", "Pistol shots, fired where the camera points"],
      ["Heavy", "Shotgun: devastating up close, useless at range"],
      [
        "Tool",
        "Sticky bomb: sticks to what it hits and blows after 3 seconds. Mind the blast",
      ],
      [
        "Ability",
        "Grapple: yank light enemies to you, or pull yourself to heavy ones",
      ],
      [
        "Trait",
        "Executions are a sniper shot from range and give back a sticky bomb",
      ],
    ],
  },
  // hidden: the demolitions class, unlocked at its plaque in the hall
  sapper: {
    name: "Sapper",
    tag: "Sledgehammer and charges",
    hidden: true,
    hp: 135,
    posture: 115,
    walk: 5.0,
    run: 7.6,
    chain: "s1",
    heavy: "sslam",
    dash: "sdrop",
    ambush: 1.5,
    back: 1.25,
    parry: 0.2,
    blockMul: 0.85,
    chip: 0.08,
    guardArc: 2.0,
    col: HAZARD,
    // the trait: posture damage from the Sapper's explosions is multiplied by
    // this in explode, and none of them hurt the Sapper
    blastPost: 1.5,
    dodge: { dist: 4.2, dur: 0.46, ifr: 0.15, tail: 0.15 },
    tool: { id: "mine", name: "Landmine", max: 4, ch: "◎" },
    special: { id: "cavein", name: "Cave-in", cost: 50 },
    kit: [
      ["Attack", "Three heavy sledgehammer swings"],
      ["Heavy", "Hammer slam that sets off a blast in front of you"],
      ["Tool", "Landmines. Two mines close together are joined by a tripwire"],
      [
        "Ability",
        "Cave-in: bring the roof down on a pack and wall off the tunnel",
      ],
      ["Trait", "Your own blasts never hurt you, and they break guards faster"],
    ],
  },
  riftwalker: {
    name: "Riftwalker",
    tag: "Rifts and a short blade",
    hidden: true,
    hp: 110,
    posture: 105,
    walk: 5.4,
    run: 8.1,
    chain: "v1",
    heavy: "vsnap",
    dash: "vstep",
    ambush: 2,
    back: 1.35,
    parry: 0.2,
    blockMul: 1.0,
    chip: 0.1,
    guardArc: 1.9,
    col: MAGENTA,
    dodge: { dist: 5.0, dur: 0.42, ifr: 0.15, tail: 0.15 },
    tool: { id: "rift", name: "Rift", max: 4, ch: "◇" },
    special: { id: "drop", name: "Drop", cost: 45 },
    kit: [
      [
        "Attack",
        "Cuts through small tears that reach about 5 m. The third throws a shard",
      ],
      ["Heavy", "A tear snaps shut on the target"],
      [
        "Tool",
        "Rift ends. Open two: you, enemies and shots that go into one come out of the other",
      ],
      [
        "Ability",
        "Drop: the floor opens under a pack and it falls from the ceiling over your other rift",
      ],
      [
        "Trait",
        "Untouchable while passing through a rift, and the next hit after does more",
      ],
    ],
  },
};
const CLASS_IDS = Object.keys(CLASSES);

const MOVES = {
  // assassin
  l1: {
    anim: "r",
    wind: 0.1,
    act: 0.09,
    rec: 0.26,
    dmg: 11,
    post: 9,
    range: 2.6,
    arc: 2.0,
    lunge: 1.5,
    next: "l2",
    tilt: 0.3,
    dir: 1,
  },
  l2: {
    anim: "l",
    wind: 0.09,
    act: 0.09,
    rec: 0.26,
    dmg: 11,
    post: 9,
    range: 2.6,
    arc: 2.0,
    lunge: 1.4,
    next: "l3",
    tilt: -0.3,
    dir: -1,
  },
  l3: {
    anim: "x",
    wind: 0.12,
    act: 0.1,
    rec: 0.3,
    dmg: 15,
    post: 13,
    range: 2.8,
    arc: 2.2,
    lunge: 1.8,
    next: "l4",
    tilt: 0.9,
    dir: 1,
    dbl: true,
  },
  l4: {
    anim: "spin",
    wind: 0.16,
    act: 0.14,
    rec: 0.44,
    dmg: 24,
    post: 22,
    range: 3.1,
    arc: TAU,
    lunge: 1.6,
    next: null,
    tilt: 0,
    dir: 1,
    heavy: true,
  },
  heavy: {
    anim: "thrust",
    wind: 0.3,
    act: 0.12,
    rec: 0.46,
    dmg: 30,
    post: 38,
    range: 3.4,
    arc: 1.2,
    lunge: 4.0,
    next: null,
    heavy: true,
    lance: true,
  },
  dash: {
    anim: "thrust",
    wind: 0.08,
    act: 0.12,
    rec: 0.34,
    dmg: 18,
    post: 16,
    range: 3.2,
    arc: 1.3,
    lunge: 3.4,
    next: "l2",
    lance: true,
  },
  // fighter
  g1: {
    anim: "gr",
    wind: 0.22,
    act: 0.12,
    rec: 0.4,
    dmg: 22,
    post: 20,
    range: 3.5,
    arc: 2.7,
    lunge: 1.6,
    next: "g2",
    tilt: 0.2,
    dir: 1,
    wide: 1.5,
  },
  g2: {
    anim: "gl",
    wind: 0.2,
    act: 0.12,
    rec: 0.42,
    dmg: 22,
    post: 20,
    range: 3.5,
    arc: 2.7,
    lunge: 1.6,
    next: "g3",
    tilt: -0.2,
    dir: -1,
    wide: 1.5,
  },
  g3: {
    anim: "gover",
    wind: 0.3,
    act: 0.12,
    rec: 0.55,
    dmg: 36,
    post: 36,
    range: 3.7,
    arc: 1.3,
    lunge: 2.0,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
  },
  gheavy: {
    anim: "spin",
    wind: 0.42,
    act: 0.18,
    rec: 0.55,
    dmg: 40,
    post: 45,
    range: 3.8,
    arc: TAU,
    lunge: 1.2,
    next: null,
    tilt: 0,
    dir: 1,
    heavy: true,
  },
  gdash: {
    anim: "gover",
    wind: 0.16,
    act: 0.12,
    rec: 0.45,
    dmg: 28,
    post: 26,
    range: 3.6,
    arc: 1.4,
    lunge: 4.2,
    next: "g2",
    tilt: 1.45,
    dir: 1,
    heavy: true,
  },
  // tanker
  t1: {
    anim: "r",
    wind: 0.16,
    act: 0.1,
    rec: 0.32,
    dmg: 15,
    post: 17,
    range: 2.8,
    arc: 2.0,
    lunge: 1.3,
    next: "t2",
    tilt: 0.25,
    dir: 1,
  },
  t2: {
    anim: "rb",
    wind: 0.16,
    act: 0.1,
    rec: 0.32,
    dmg: 15,
    post: 17,
    range: 2.8,
    arc: 2.0,
    lunge: 1.3,
    next: "t3",
    tilt: -0.2,
    dir: -1,
  },
  t3: {
    anim: "over",
    wind: 0.26,
    act: 0.12,
    rec: 0.46,
    dmg: 25,
    post: 32,
    range: 2.9,
    arc: 1.4,
    lunge: 1.5,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
  },
  tbash: {
    anim: "bash",
    wind: 0.18,
    act: 0.12,
    rec: 0.4,
    dmg: 12,
    post: 46,
    range: 2.5,
    arc: 1.9,
    lunge: 2.6,
    next: "t1",
    heavy: true,
    lance: true,
  },
  trush: {
    anim: "bash",
    wind: 0.06,
    act: 0.36,
    rec: 0.3,
    dmg: 16,
    post: 38,
    range: 2.5,
    arc: 2.2,
    lunge: 8.0,
    next: "t1",
    heavy: true,
    lance: true,
    ifr: 0.42,
  },
  // healer: a mace between the Tanker's and the Fighter's in damage; the book
  // slam is a wide cone that shoves, for little damage
  h1: {
    anim: "r",
    wind: 0.17,
    act: 0.1,
    rec: 0.33,
    dmg: 17,
    post: 16,
    range: 2.8,
    arc: 2.0,
    lunge: 1.3,
    next: "h2",
    tilt: 0.25,
    dir: 1,
  },
  h2: {
    anim: "rb",
    wind: 0.17,
    act: 0.1,
    rec: 0.33,
    dmg: 18,
    post: 16,
    range: 2.8,
    arc: 2.0,
    lunge: 1.3,
    next: "h3",
    tilt: -0.2,
    dir: -1,
  },
  h3: {
    anim: "over",
    wind: 0.28,
    act: 0.12,
    rec: 0.48,
    dmg: 28,
    post: 30,
    range: 2.9,
    arc: 1.4,
    lunge: 1.5,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
  },
  hslam: {
    anim: "hslam",
    wind: 0.3,
    act: 0.1,
    rec: 0.4,
    dmg: 8,
    post: 40,
    range: 2.4,
    arc: 2.0,
    lunge: 0.6,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
    knock: 16,
  },
  hdash: {
    anim: "over",
    wind: 0.14,
    act: 0.12,
    rec: 0.4,
    dmg: 20,
    post: 22,
    range: 3.0,
    arc: 1.4,
    lunge: 3.8,
    next: "h2",
    tilt: 1.45,
    dir: 1,
    heavy: true,
    lance: true,
  },
  // mage
  m1: {
    anim: "cast",
    wind: 0.14,
    act: 0.06,
    rec: 0.24,
    next: "m2",
    proj: { speed: 30, dmg: 11, post: 8, kind: "bolt" },
  },
  m2: {
    anim: "cast",
    wind: 0.12,
    act: 0.06,
    rec: 0.24,
    next: "m3",
    proj: { speed: 30, dmg: 11, post: 8, kind: "bolt" },
  },
  m3: {
    anim: "cast",
    wind: 0.2,
    act: 0.06,
    rec: 0.36,
    next: null,
    proj: {
      speed: 32,
      dmg: 19,
      post: 15,
      kind: "bolt",
      big: true,
      heavy: true,
    },
  },
  morb: {
    anim: "castup",
    wind: 0.42,
    act: 0.08,
    rec: 0.42,
    next: null,
    heavy: true,
    proj: { speed: 16, dmg: 26, post: 30, kind: "orb", aoe: 3.6, life: 1.6 },
  },
  // ranger
  r1: {
    anim: "bow",
    wind: 0.16,
    act: 0.05,
    rec: 0.22,
    next: "r2",
    proj: { speed: 46, dmg: 13, post: 9, kind: "arrow" },
  },
  r2: {
    anim: "bow",
    wind: 0.14,
    act: 0.05,
    rec: 0.22,
    next: "r3",
    proj: { speed: 46, dmg: 13, post: 9, kind: "arrow" },
  },
  r3: {
    anim: "bow",
    wind: 0.22,
    act: 0.05,
    rec: 0.34,
    next: null,
    proj: { speed: 50, dmg: 21, post: 16, kind: "arrow", heavy: true },
  },
  rpierce: {
    anim: "bow",
    wind: 0.5,
    act: 0.06,
    rec: 0.38,
    next: null,
    heavy: true,
    proj: {
      speed: 60,
      dmg: 34,
      post: 30,
      kind: "arrow",
      pierce: true,
      heavy: true,
      big: true,
    },
  },
  // enforcer
  e1: {
    anim: "pistol",
    wind: 0.08,
    act: 0.04,
    rec: 0.18,
    next: "e2",
    proj: { speed: 60, dmg: 9, post: 6, kind: "bullet" },
  },
  e2: {
    anim: "pistolL",
    wind: 0.08,
    act: 0.04,
    rec: 0.18,
    next: "e3",
    proj: { speed: 60, dmg: 9, post: 6, kind: "bullet" },
  },
  e3: {
    anim: "pistol2",
    wind: 0.14,
    act: 0.04,
    rec: 0.3,
    next: null,
    proj: { speed: 60, dmg: 16, post: 14, kind: "bullet", heavy: true },
  },
  // a spread of pellets, each fired `spread` radians from the next
  eshot: {
    anim: "shotgun",
    wind: 0.3,
    act: 0.06,
    rec: 0.45,
    next: null,
    heavy: true,
    proj: {
      speed: 40,
      dmg: 7,
      post: 7,
      kind: "pellet",
      life: 0.25,
      pellets: 7,
      spread: 0.09,
    },
  },
  // a proj move with a lunge slides forward while it fires
  eslide: {
    anim: "slide",
    wind: 0.12,
    act: 0.18,
    rec: 0.3,
    next: null,
    lunge: 4,
    proj: { speed: 60, dmg: 14, post: 10, kind: "bullet" },
  },
  // sapper: a sledgehammer
  s1: {
    anim: "gr",
    wind: 0.22,
    act: 0.1,
    rec: 0.34,
    dmg: 18,
    post: 16,
    range: 2.7,
    arc: 1.9,
    lunge: 0.6,
    next: "s2",
    tilt: 0.25,
    dir: 1,
  },
  s2: {
    anim: "gl",
    wind: 0.24,
    act: 0.1,
    rec: 0.36,
    dmg: 20,
    post: 18,
    range: 2.7,
    arc: 1.9,
    lunge: 0.6,
    next: "s3",
    tilt: -0.25,
    dir: -1,
  },
  s3: {
    anim: "gover",
    wind: 0.36,
    act: 0.12,
    rec: 0.5,
    dmg: 30,
    post: 30,
    range: 2.8,
    arc: 1.4,
    lunge: 0.8,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
  },
  // a move with `blast` hits only through an explosion d metres ahead
  sslam: {
    anim: "hslam",
    wind: 0.45,
    act: 0.08,
    rec: 0.6,
    dmg: 0,
    post: 0,
    range: 2.4,
    arc: 1.4,
    lunge: 0.4,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
    blast: { d: 1.9, r: 2.4, dmg: 32, post: 34 },
  },
  sdrop: {
    anim: "gover",
    wind: 0.3,
    act: 0.12,
    rec: 0.5,
    dmg: 26,
    post: 30,
    range: 2.6,
    arc: 1.4,
    lunge: 3.5,
    next: null,
    tilt: 1.45,
    dir: 1,
    heavy: true,
  },
  // riftwalker: `reach` cuts come out of a small tear beside the target, so
  // they land from range; aimYaw looks that far for a target
  v1: {
    anim: "r",
    wind: 0.16,
    act: 0.08,
    rec: 0.28,
    dmg: 12,
    post: 11,
    range: 5.0,
    arc: 0.6,
    lunge: 0.3,
    next: "v2",
    tilt: 0.3,
    dir: 1,
    reach: true,
  },
  v2: {
    anim: "l",
    wind: 0.15,
    act: 0.08,
    rec: 0.28,
    dmg: 12,
    post: 11,
    range: 5.0,
    arc: 0.6,
    lunge: 0.3,
    next: "v3",
    tilt: -0.3,
    dir: -1,
    reach: true,
  },
  v3: {
    anim: "r",
    wind: 0.18,
    act: 0.05,
    rec: 0.34,
    next: null,
    proj: { speed: 26, dmg: 18, post: 16, kind: "shard", life: 0.9 },
  },
  vsnap: {
    anim: "x",
    wind: 0.38,
    act: 0.1,
    rec: 0.5,
    dmg: 30,
    post: 42,
    range: 6.0,
    arc: 0.6,
    lunge: 0,
    next: null,
    tilt: 0.9,
    dir: 1,
    heavy: true,
    reach: true,
  },
  vstep: {
    anim: "thrust",
    wind: 0.12,
    act: 0.12,
    rec: 0.42,
    dmg: 24,
    post: 26,
    range: 3.0,
    arc: 1.2,
    lunge: 5.0,
    next: null,
    tilt: 0,
    dir: 1,
    heavy: true,
    // safe for its start only, as the dodge is, so dodge, vstep, dodge
    // cannot chain into being untouchable
    ifr: 0.15,
  },
};
// Water wades the player and every enemy that has no `wade` of its own.
// slow is the speed left at full depth; sink is for the look of the wading.
const WATER = { slow: 0.6, sink: 0.3 };
const wadeOf = (def) => (typeof def.wade === "number" ? def.wade : WATER.slow);
const wadeMul = (water, wade) => lerp(1, wade, sat(water));
// The brood mother: a rat every `every` s (the first `first` s into a hunt),
// at most `cap` of hers alive. She backs off while the player is between
// `close` and `keep` m. A rat of hers gives `focus` and no tool charge.
const BROOD = { every: 6, first: 3, cap: 4, keep: 7, close: 3, focus: 2 };
// The bloater's poison cloud, left where it bursts: it hurts everything within
// r of its middle (the player and every enemy) every `tick` s for `life` s.
const CLOUD = { r: 1.5, life: 3, tick: 0.5, dmg: 4 };
// The eel's shock: every `every` s of a hunt it glows for `glow` s and then
// shocks everything standing in its body of water for `dmg` (and `post`
// posture, for an enemy). The pool is drawn lit for `lit` s. The shock runs
// along the water, `ground` m up, so a jump clears it.
const EEL = { every: 8, glow: 1.2, dmg: 22, post: 20, lit: 0.4, ground: 0.4 };
// The siren: her lunge drags a caught player `drag` m past the shore into
// her pool at `dragSpeed` m/s, hurting them `dps` a second, and she cannot
// grab again for `grabCD` s after. Her song pulls the player toward her at
// `pull` m/s, about half a walk, so walking away still wins. While she
// cannot grab she still rakes a player within `near` m of her with her claws.
// She changes pools within her room (EBEH.siren, 06b_ebeh.js): hunting, when
// another pool puts her at least `hopGain` m nearer a player out of her reach
// (looked at every `look` s, and not again for `hopCD` s after a move); she
// leaps a dry gap of at most `leapGap` m (a `crouch`, then `air` s at most
// `leapH` m high) and swims under a wider one (`sink` s, then hidden at
// `swim` m/s, bubbles showing where she will come up for the last `tell` s,
// then `rise` s; no attack for `calm` s after). Knocked out of a leap she is
// stranded `strand` s and crawls back at `crawl` m/s. Idle, she swims to
// another pool every `patrol` s (between the two).
const SIREN = {
  drag: 2,
  grabCD: 6,
  pull: 2.6,
  dps: 8,
  dragSpeed: 5,
  near: 3.6,
  hopCD: 4,
  hopGain: 2,
  leapGap: 3.2,
  crouch: 0.4,
  air: 0.7,
  leapH: 1.2,
  sink: 0.6,
  swim: 4,
  tell: 1,
  rise: 0.5,
  calm: 1,
  strand: 2.5,
  crawl: 1,
  patrol: [10, 20],
  look: 0.5,
};
// The drain grabber: it strikes a player within `r` m and `arc` rad either side
// of its grate's facing, stays shown `show` s after a strike or a hold, and
// hides at once when it has taken `back` damage while shown. It cannot strike
// again for `rearm` s after hiding. Its grip hurts `dps` a second and pulls the
// player in at `speed` m/s.
const GRAB = { r: 2.5, arc: 1.2, show: 2.5, back: 15, rearm: 4, dps: 6, speed: 4 };
// Every enemy type. An attack with `ground` runs along the floor and covers
// only that many metres up from the attacker's level, so a jump clears it;
// any other covers the attacker's height (top) and 0.2 m (atkReaches).
const EDEF = {
  husk: {
    name: "Husk",
    sc: 1,
    eye: [1, 0.75, 0.2],
    threat: 0,
    hp: 42,
    posture: 50,
    speed: 4.4,
    turn: 7,
    r: 0.5,
    sight: 15,
    cd: 1.3,
    poise: 0,
    hunch: 0.45,
    top: 1.9,
    atks: {
      swipe: {
        style: "over",
        wind: 0.5,
        act: 0.12,
        rec: 0.5,
        dmg: 13,
        reach: 2.5,
        arc: 1.7,
        lunge: 1.2,
        trig: 2.3,
      },
      lunge: {
        style: "thrust",
        wind: 0.65,
        act: 0.2,
        rec: 0.7,
        dmg: 16,
        reach: 2.2,
        arc: 1.3,
        lunge: 4.6,
        trig: 5.6,
        minTrig: 3.2,
      },
    },
  },
  // D gate: a swarming sewer rat. It is quick, especially in water, and cannot
  // bite while swimming (EBEH.rat.canAttack).
  rat: {
    name: "Rat",
    sc: 1.2,
    eye: [1, 0.3, 0.2],
    threat: 0,
    hp: 18,
    posture: 20,
    speed: 5.2,
    turn: 8,
    r: 0.35,
    sight: 14,
    cd: 1.1,
    poise: 0,
    hunch: 0,
    top: 0.9,
    wade: 1.6,
    atks: {
      bite: {
        style: "thrust",
        wind: 0.4,
        act: 0.12,
        rec: 0.45,
        dmg: 7,
        reach: 1.6,
        arc: 1.6,
        lunge: 0.8,
        trig: 1.7,
      },
      pounce: {
        style: "thrust",
        wind: 0.55,
        act: 0.22,
        rec: 0.6,
        dmg: 10,
        reach: 1.6,
        arc: 1.2,
        lunge: 3.6,
        trig: 4.4,
        minTrig: 2.4,
      },
    },
  },
  // D gate: a brood mother. She keeps back and sends out rats on a timer
  // (EBEH.brood, BROOD); a rat of hers gives little back when it dies.
  brood: {
    name: "Brood Mother",
    sc: 1.9,
    eye: [1, 0.55, 0.3],
    threat: 1,
    hp: 110,
    posture: 90,
    speed: 2.6,
    turn: 3,
    r: 0.8,
    sight: 15,
    cd: 1.8,
    poise: 1,
    hunch: 0,
    top: 1.5,
    atks: {
      bite: {
        style: "thrust",
        wind: 0.75,
        act: 0.18,
        rec: 0.8,
        dmg: 18,
        reach: 2.4,
        arc: 1.6,
        lunge: 0.8,
        trig: 2.4,
      },
    },
  },
  // D gate: a drowned guard behind a manhole cover. The cover stops every hit
  // from the front (EBEH.drowned.hit): `guard` is its half-angle, `guardLight`
  // the share of a light hit's posture that gets through. Heavy blows fill
  // posture in full and break it open; the sides and back are bare.
  drowned: {
    name: "Drowned",
    sc: 1.1,
    eye: [0.5, 0.9, 0.8],
    threat: 1,
    hp: 90,
    posture: 80,
    speed: 2.4,
    turn: 2.2,
    r: 0.55,
    sight: 14,
    cd: 1.5,
    poise: 1,
    hunch: 0.25,
    top: 2.0,
    guard: 1.05,
    guardLight: 0.25,
    atks: {
      bash: {
        style: "thrust",
        wind: 0.6,
        act: 0.15,
        rec: 0.6,
        dmg: 12,
        reach: 2.0,
        arc: 1.6,
        lunge: 1.0,
        trig: 2.0,
        kb: 14,
      },
      edge: {
        style: "over",
        wind: 0.8,
        act: 0.16,
        rec: 0.8,
        dmg: 22,
        reach: 2.4,
        arc: 1.3,
        lunge: 1.2,
        trig: 2.3,
      },
    },
  },
  // D gate: a bloater, a swollen sac that floats in the sewer's water and
  // cannot leave it (EBEH.bloater). It bumps, and when it bursts it leaves a
  // poison cloud (CLOUD) that hurts whoever stands in it, enemies too.
  bloater: {
    name: "Bloater",
    sc: 1,
    eye: [0.7, 1, 0.35],
    threat: 0,
    hp: 20,
    posture: 20,
    speed: 1.2,
    wade: 1.0,
    turn: 3,
    r: 0.4,
    sight: 12,
    cd: 1.4,
    poise: 0,
    top: 1.0,
    bound: "water",
    atks: {
      bump: {
        style: "thrust",
        wind: 0.5,
        act: 0.15,
        rec: 0.6,
        dmg: 5,
        reach: 1.4,
        arc: 2.0,
        lunge: 0.6,
        trig: 1.4,
      },
    },
  },
  // D gate: an eel, which lives under the water of one pool and comes up to
  // bite whoever stands at the shore. Every EEL.every s of a hunt it glows and
  // shocks its whole pool (EBEH.eel); it can be hit only while surfaced.
  eel: {
    name: "Eel",
    sc: 1,
    eye: [0.5, 0.95, 0.95],
    threat: 1,
    hp: 70,
    posture: 60,
    speed: 2.5,
    wade: 2.0,
    turn: 6,
    r: 0.45,
    sight: 14,
    cd: 1.6,
    poise: 1,
    top: 1.0,
    bound: "water",
    atks: {
      bite: {
        style: "thrust",
        wind: 0.45,
        act: 0.12,
        rec: 0.6,
        dmg: 12,
        reach: 2.2,
        arc: 1.4,
        lunge: 0.6,
        trig: 2.2,
      },
    },
  },
  // D gate: a siren, who guards a pool room's crossing from the water and
  // never leaves it. Her lunge grabs a player on the bank and drags them into
  // her pool (held); her song pulls them toward her (EBEH.siren, SIREN). Up
  // close she rakes with one claw and then the other (`claw` is the hand:
  // 1 right, -1 left), a plain melee hit that can be blocked and parried.
  siren: {
    name: "Siren",
    sc: 1.3,
    eye: [0.55, 1, 0.9],
    threat: 2,
    hp: 150,
    posture: 110,
    speed: 3.2,
    wade: 1.8,
    turn: 5,
    r: 0.6,
    sight: 18,
    cd: 1.4,
    poise: 1,
    top: 1.4,
    bound: "water",
    atks: {
      rake: {
        style: "thrust",
        wind: 0.45,
        act: 0.16,
        rec: 0.3,
        dmg: 10,
        reach: 2.4,
        arc: 1.8,
        lunge: 0.5,
        trig: 2.6,
        w: 2,
        claw: 1,
        chain: "rake2",
      },
      rake2: {
        style: "thrust",
        wind: 0.3,
        act: 0.16,
        rec: 0.7,
        dmg: 12,
        reach: 2.4,
        arc: 1.8,
        lunge: 0.4,
        claw: -1,
      },
      lunge: {
        kind: "grab",
        style: "thrust",
        wind: 0.7,
        act: 0.35,
        rec: 0.9,
        dmg: 6,
        reach: 4,
        arc: 1.2,
        trig: 5,
        unb: true,
      },
      song: {
        kind: "song",
        style: "cast",
        wind: 0.9,
        act: 2.0,
        rec: 0.8,
        dmg: 0,
        trig: 12,
        minTrig: 3,
      },
    },
  },
  // D gate: a drain grabber, an arm that lives in a tunnel grate or drain and
  // grabs a player who passes in front of it (held). It is hidden until it
  // strikes and never moves, chases or takes a token (EBEH.grabber, GRAB).
  grabber: {
    name: "Drain Grabber",
    sc: 1,
    eye: [0.95, 1, 0.45],
    threat: 1,
    hp: 45,
    posture: 40,
    speed: 0,
    turn: 0,
    r: 0.35,
    sight: 3,
    cd: 4,
    poise: 1,
    top: 1.3,
    bound: "wall",
    ambush: true,
    atks: {
      grab: {
        kind: "grab",
        style: "thrust",
        wind: 0.45,
        act: 0.25,
        rec: 0.8,
        dmg: 6,
        reach: 2.6,
        trig: 2.5,
        arc: 2.4,
        unb: true,
      },
    },
  },
  brute: {
    name: "Brute",
    sc: 1.45,
    eye: [1, 0.4, 0.15],
    threat: 1,
    hp: 120,
    posture: 100,
    speed: 2.9,
    turn: 4,
    r: 0.85,
    sight: 15,
    cd: 1.6,
    poise: 1,
    hunch: 0.2,
    top: 2.8,
    atks: {
      sw1: {
        style: "sweep",
        wind: 0.7,
        act: 0.16,
        rec: 0.35,
        dmg: 20,
        reach: 3.5,
        arc: 2.6,
        lunge: 1.0,
        trig: 3.3,
        chain: "sw2",
      },
      sw2: {
        style: "over",
        wind: 0.55,
        act: 0.16,
        rec: 0.85,
        dmg: 24,
        reach: 3.6,
        arc: 1.5,
        lunge: 1.4,
      },
      crush: {
        style: "slam",
        wind: 1.0,
        act: 0.18,
        rec: 1.0,
        dmg: 34,
        reach: 3.9,
        arc: 1.8,
        lunge: 1.6,
        trig: 3.6,
        unb: true,
        w: 0.6,
        ground: 0.4,
      },
    },
  },
  spit: {
    name: "Spitter",
    sc: 0.95,
    eye: [1, 0.35, 0.6],
    threat: 0,
    hp: 30,
    posture: 36,
    speed: 3.4,
    turn: 6,
    r: 0.45,
    sight: 19,
    cd: 2.4,
    poise: 0,
    hunch: 0.15,
    top: 1.9,
    ranged: true,
    atks: {
      shot: {
        style: "cast",
        kind: "shot",
        wind: 0.7,
        act: 0.1,
        rec: 0.5,
        dmg: 13,
        trig: 17,
      },
    },
  },
  warden: {
    name: "The Ossuary Warden",
    sc: 2.15,
    eye: [1, 0.2, 0.1],
    boss: true,
    fell: "THE WARDEN FALLS",
    threat: 2,
    hp: 620,
    posture: 140,
    speed: 3.7,
    turn: 4.5,
    r: 1.35,
    sight: 22,
    cd: 1.0,
    poise: 2,
    hunch: 0.1,
    top: 4.4,
    atks: {
      c1: {
        style: "sweep",
        wind: 0.6,
        act: 0.16,
        rec: 0.2,
        dmg: 17,
        reach: 5.2,
        arc: 2.6,
        lunge: 1.6,
        trig: 5.2,
        chain: "c2",
        w: 2,
      },
      c2: {
        style: "sweep",
        wind: 0.42,
        act: 0.16,
        rec: 0.2,
        dmg: 17,
        reach: 5.2,
        arc: 2.6,
        lunge: 1.8,
        chain: "c3",
      },
      c3: {
        style: "over",
        wind: 0.62,
        act: 0.18,
        rec: 0.95,
        dmg: 24,
        reach: 5.6,
        arc: 1.5,
        lunge: 2.2,
      },
      slam: {
        style: "slam",
        kind: "slam",
        wind: 0.75,
        act: 0.6,
        rec: 0.95,
        dmg: 28,
        trig: 16,
        minTrig: 5,
        unb: true,
        radius: 5.4,
        ground: 0.4,
      },
      charge: {
        style: "thrust",
        kind: "charge",
        wind: 0.85,
        act: 0.5,
        rec: 0.85,
        dmg: 28,
        trig: 15,
        minTrig: 6,
        unb: true,
      },
      volley: {
        style: "cast",
        kind: "volley",
        wind: 0.8,
        act: 0.1,
        rec: 0.7,
        dmg: 12,
        trig: 20,
        minTrig: 6,
        p2: true,
      },
    },
  },
  // Old Sluicejaw, D's boss: a crocodile in the sewer cavern's centre pool.
  // arena: it holds while the player is in the cavern; ownPhases: no
  // half-health roar. rear has no trig (only surfacing starts it) and the
  // kinds rear and roll belong to its EBEH hooks. Every number is a starting
  // value for the playtest.
  croc: {
    name: "Old Sluicejaw",
    sc: 1.4,
    eye: [1, 0.8, 0.25],
    boss: true,
    arena: true,
    ownPhases: true,
    fell: "OLD SLUICEJAW FALLS",
    threat: 2,
    hp: 800,
    posture: 160,
    speed: 3.4,
    // not slowed in water: it goes in to dive and for the death roll
    wade: 1,
    turn: 2.2,
    r: 1.3,
    sight: 30,
    cd: 0.9,
    poise: 2,
    top: 2.2,
    atks: {
      rear: {
        kind: "rear",
        style: "slam",
        wind: 0.5,
        act: 0.4,
        rec: 0.9,
        dmg: 26,
        radius: 3.5,
        unb: true,
        ground: 0.4,
      },
      b1: {
        style: "thrust",
        wind: 0.5,
        act: 0.14,
        rec: 0.25,
        dmg: 16,
        reach: 3.6,
        arc: 1.2,
        lunge: 1.2,
        trig: 3.6,
        chain: "b2",
        w: 3,
      },
      b2: {
        style: "thrust",
        wind: 0.32,
        act: 0.14,
        rec: 0.25,
        dmg: 16,
        reach: 3.6,
        arc: 1.2,
        lunge: 1.2,
        chain: "b3",
      },
      b3: {
        style: "thrust",
        wind: 0.45,
        act: 0.16,
        rec: 0.8,
        dmg: 22,
        reach: 3.8,
        arc: 1.2,
        lunge: 1.6,
      },
      tail: {
        style: "sweep",
        wind: 0.55,
        act: 0.2,
        rec: 0.7,
        dmg: 20,
        reach: 4.6,
        arc: TAU,
        trig: 4.6,
        w: 2,
        ground: 0.8,
      },
      roll: {
        kind: "roll",
        style: "thrust",
        wind: 0.75,
        act: 0.25,
        rec: 0.9,
        dmg: 8,
        reach: 3.8,
        arc: 1.0,
        lunge: 2.4,
        trig: 4.5,
        unb: true,
        w: 1.5,
      },
    },
  },
  // The training dummy in the hall. The dummy flag makes it inert and
  // unkillable: see makeEnemy, enemyUpdate, hitEnemy, kill and the execute
  // case. It has no speed, senses or attacks because it never uses them.
  dummy: {
    name: "Training dummy",
    sc: 1,
    eye: [0, 0, 0],
    threat: 0,
    dummy: true,
    hp: 100,
    posture: 60,
    r: 0.5,
    poise: 2,
    top: 1.9,
    atks: {},
  },
};

// How an enemy compares with the player: 0 weaker, 1 around the player's
// level or slightly above, 2 much stronger. Fixed per type until levels
// exist; then this compares levels and nothing else needs to change.
// How regular enemies hunt and when they stop. One table so tuning is one
// place. The boss keeps its own limits in the chase case of enemyUpdate.
const PURSUIT = {
  seeMul: 1.5, // hunting sight range as a multiple of sight
  lostT: 0.35, // seconds of broken sight tolerated before searching
  guessDist: 8, // metres walked on in the player's last direction
  guessT: 3.5, // and the longest that walk may take; slow enemies stop short
  look: 2.5, // seconds spent looking around before giving up
  leash: 32, // furthest a regular enemy hunts from its post
  edge: 6, // territory is the leash less this
  pack: 16, // an enemy that sees the player keeps others this near informed
  provoke: 4, // seconds the leash is ignored after a hit
  bossPad: 3, // added to the boss chamber radius for leaving and for posts
};
function threatOf(e) {
  return e.def.threat;
}

function makePlayer(id) {
  const w = G.world,
    c = CLASSES[id];
  const p = {
    cls: c,
    clsId: id,
    x: w.spawn.x,
    z: w.spawn.z,
    yaw: w.spawnYaw,
    r: 0.45,
    hp: c.hp,
    maxHp: c.hp,
    posture: 0,
    maxPosture: c.posture,
    postDelay: 0,
    postBroke: false,
    pdT: 0,
    tailGuard: false,
    focus: 40,
    heals: 3,
    tool: c.tool.max,
    state: "free",
    t: 0,
    move: null,
    hitSet: null,
    buf: null,
    bufT: 0,
    iframe: 0,
    guardT: 0,
    parryWin: c.parry,
    parryCD: 0,
    lock: null,
    vx: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    speed: 0,
    dspeed: 0,
    walk: 0,
    stride: 0,
    sprint: false,
    fig: figFor("player", id),
    flash: 0,
    toolCD: 0,
    restCD: 0,
    refillT: 0,
    buff: null,
    buffT: 0,
    throwT: 0,
    gLine: 0,
    ddur: 0.42,
    hold: null,
    counterT: 0,
    countering: false,
    shieldFx: 0,
    mend: null,
    // the enemy the player last hit (hitEnemy), for the guardian's aim
    lastHit: null,
    // the Healer's Stillness: hidden, seconds still, and how far faded (drawing)
    veil: false,
    stillT: 0,
    veilK: 0,
    // a root crawler's snare (rootPlayer): seconds left, and the crawler
    root: 0,
    rootBy: null,
  };
  // the feet's height and everything of a jump (06i_height.js)
  heightClear(p, w.spawnY || 0);
  return p;
}
function setClass(id) {
  if (!CLASSES[id]) return;
  OPT.cls = id;
  saveOpt();
  const p = G.player;
  if (!p) return;
  // the tiers' lengths change with the class; the class already in play
  // changes nothing
  if (p.cls !== CLASSES[id]) scoreBreak();
  // what is straight below them, a block's top included. Among blocks it may be far
  // down, or under the lava: one off the ground there (a class's move over a gap has
  // no p.air) lets go of what holds them and falls on from where they are
  const w = G.world,
    below = supportAt(w, p.x, p.z, p.y).y,
    off = w.blocks.length > 0 && (p.air || (!!AFLOAT[p.state] && !sameLevel(below, p.y)));
  if (off) airMoveDrop(p);
  const c = CLASSES[id],
    fr = p.hp / p.maxHp,
    dead = p.state === "dead";
  Object.assign(p, {
    cls: c,
    clsId: id,
    maxHp: c.hp,
    hp: dead ? 0 : Math.max(1, c.hp * fr),
    maxPosture: c.posture,
    posture: 0,
    postDelay: 0,
    postBroke: false,
    pdT: 0,
    tailGuard: false,
    tool: c.tool.max,
    fig: figFor("player", id),
    state: dead ? "dead" : "free",
    buff: null,
    buffT: 0,
    buf: null,
    parryWin: c.parry,
    counterT: 0,
    countering: false,
    shieldFx: 0,
    mend: null,
    lastHit: null,
    veilK: 0,
    root: 0,
    rootBy: null,
  });
  if (off) {
    if (!p.air) launch(p, 0, 0);
    toAir(p);
  } else heightClear(p, below);
  unveil(p);
  G.ward = null;
}
function makeEnemy(s) {
  const d = (G.edef || EDEF)[s.type],
    w = G.world;
  return {
    type: s.type,
    node: s.node,
    def: d,
    x: s.x,
    z: s.z,
    // its level, the height of the ground it keeps to (height.md): the
    // spawn's, else what stands highest under it, 0 in a world of no blocks.
    // y is its own leap over that
    lv: s.lv ?? (w && w.blocks.length ? supportAt(w, s.x, s.z, Infinity).y : 0),
    // the door it is posted behind, a block, or null: nothing wakes it while that
    // is shut (alertE). The spawn's door is its index in w.blocks.
    door: (w && w.blocks[s.door]) || null,
    y: 0,
    yaw: s.yaw,
    hx: s.x,
    hz: s.z,
    hyaw: s.yaw,
    r: d.r,
    hp: d.hp,
    posture: 0,
    postT: 9,
    state: "idle",
    t: 0,
    // a dummy counts as aware so it cannot be ambushed and its bar shows
    aware: !!d.dummy,
    alertIn: -1,
    cd: 0.4 + Math.random() * 0.8,
    atk: null,
    plan: null,
    hitDone: false,
    flash: 0,
    speed: 0,
    walk: Math.random() * 6,
    ph: Math.random() * 6,
    strafe: Math.random() < 0.5 ? 1 : -1,
    strafeT: 0,
    fig: figFor("enemy", s.type),
    dead: false,
    gone: false,
    phase: 1,
    kx: 0,
    kz: 0,
    token: false,
    snap: null,
    dur: 0,
    // the route being walked: points in order, the next one, how many were
    // abandoned since the state began, and progress toward the next point
    route: null,
    ri: 0,
    fails: 0,
    best: 1e9,
    stuck: 0,
    rt: 0,
    // where the current route was asked to end
    rgx: s.x,
    rgz: s.z,
    // where the player was last seen and how they were moving, seconds since
    // then, and the step of a search: go, guess or look
    lsx: s.x,
    lsz: s.z,
    lvx: 0,
    lvz: 0,
    lost: 0,
    sub: "",
    gd: 0,
    gsx: 0,
    gsz: 0,
    gpx: 0,
    gpz: 0,
    ly: 0,
    alertBy: null,
    // true while a pack-mate that can see the player is feeding last seen
    told: false,
    // seconds left in which a hit makes it ignore its leash
    prov: 0,
    // the last spot it may stand on, for a type whose footing is limited
    okx: s.x,
    okz: s.z,
    // an ambush type starts out of sight
    hidden: !!d.ambush,
    // cover (06i_height.js): seconds the player has been out of its reach,
    // the spot it hides at and the time to ask about it again
    nrT: 0,
    cov: null,
    ct: 0,
    // the last spot it stood on its level's ground (levelKeep)
    onX: s.x,
    onZ: s.z,
  };
}
function spawnEnemies() {
  G.enemies = [];
  G.world.spawns.forEach((s, i) => {
    if (G.bossDead && EDEF[s.type] && EDEF[s.type].boss) return;
    // its place in the spawn list, which a score is paid by
    G.enemies.push(Object.assign(makeEnemy(s), { slot: i }));
  });
}
// Air for each zone. The cave keeps the renderer's defaults; the hall is a
// built room, so it is clearer and a little brighter.
const ENV_CAVE = {
    amb: R.env.amb.slice(),
    fog: R.env.fog.slice(),
    fogD: R.env.fogD,
  },
  ENV_HUB = { amb: [0.15, 0.17, 0.22], fog: [0.03, 0.035, 0.05], fogD: 0.014 },
  // the sewer: damp and green-dark, with thicker fog than the cave
  ENV_SEWER = { amb: [0.07, 0.11, 0.08], fog: [0.015, 0.03, 0.02], fogD: 0.032 },
  // the Grove: dark blue-green, lit mostly by its caps (grove.md)
  ENV_GROVE = { amb: [0.05, 0.08, 0.09], fog: [0.01, 0.03, 0.035], fogD: 0.036 };
// How each gate builds its world and what its air is like, by gate id. A gate
// not listed (one not built yet) gets the cave.
const GATE_GEN = { cave: genWorld, sewer: genSewer, grove: genGrove },
  GATE_ENV = { sewer: ENV_SEWER, grove: ENV_GROVE };
// Copies, so nothing that later adjusts R.env can change the presets.
function setEnv(e) {
  R.env.amb = e.amb.slice();
  R.env.fog = e.fog.slice();
  R.env.fogD = e.fogD;
}
// Clears everything that must not carry from one world into the next.
function resetRun() {
  // a cleared run being left is recorded, before anything of it is reset, and a climb of
  // the tower is kept as it stands
  runEnd();
  towerSave();
  // the run being left, for whatever reads it after the swap: one that
  // scored, or had a mate (co-op), whose score is said on the way out
  const r = G.run;
  G.lastRun = r.score > 0 || r.mate ? { score: r.score, best: r.best, mate: r.mate } : null;
  G.run = runFresh();
  G.atkN = 0;
  if (G.world && G.world.clearRocks) {
    G.world.clearRocks();
    levelsStale(G.world);
  }
  G.caveins = [];
  G.mines = [];
  G.rifts = [];
  G.holes = [];
  G.clouds = [];
  G.blots = [];
  G.shocks = [];
  G.waves = [];
  G.lanes = [];
  G.chunks = [];
  G.seal = null;
  G.dark = { v: 0, to: 0 };
  G.trip = { base: 0, spike: 0, k: 0 };
  G.insp = null;
  G.grabGrace = 0;
  // the Healer's counter, force field and Mend do not outlive the run they were won in
  if (G.player) {
    G.player.posture = 0;
    G.player.postDelay = 0;
    G.player.pdT = 0;
    G.player.postBroke = false;
    G.player.tailGuard = false;
    G.player.counterT = 0;
    G.player.countering = false;
    G.player.shieldFx = 0;
    G.player.mend = null;
    G.player.lastHit = null;
    unveil(G.player);
    G.player.veilK = 0;
    G.player.root = 0;
    G.player.rootBy = null;
    // Leap Shot's edge window (useTool) does not outlive the run
    G.player.dEdge = 0;
    heightClear(G.player, G.world.spawnY || 0);
  }
  G.ward = null;
  G.bossDead = false;
  G.bossSeen = false;
  G.gate = null;
  // a world that goes under a gate's question, the tower's, the leaving question or
  // a ledger takes it with it
  if (["enter", "climb", "abandon", "ledger", "climbs"].includes(G.state)) G.state = "play";
  G.ask = null;
  G.askClimb = null;
  G.askOff = false;
  G.kills = 0;
  G.deaths = 0;
  G.runT = 0;
  G.projs = [];
  G.bombs = [];
  G.parts = [];
  G.arcs = [];
  G.rings = [];
  G.drips = [];
  G.ghosts = [];
  G.msgs = [];
  G.pending = [];
  G.hitstop = 0;
  G.slowT = 0;
  G.shake = 0;
  G.flashRed = 0;
  G.flashWhite = 0;
  G.trans = null;
  G.fade = 0;
  G.routeN = 0;
  G.inBoss = false;
  G.edef = null;
  G.course = null;
  G.climb = null;
}
function snapCam() {
  cam.yaw = G.player.yaw;
  cam.pitch = 0.3;
  cam.px = G.player.x;
  cam.pz = G.player.z;
  cam.py = cam.lv = feetY(G.player);
  cam.tilt = 0;
}
// Starts a dungeon of the gate gid from a seed. Tests call this directly. big
// builds the big cave, and only for a gate with big: any other gate's
// generator never sees it. An id that is not a gate throws.
function newRun(seed, gid = "cave", big = false) {
  const def = gateDef(gid);
  if (!def) throw new Error("unknown gate " + gid);
  G.zone = "cave";
  G.grade = def.rank;
  G.gid = gid;
  setEnv(GATE_ENV[gid] || ENV_CAVE);
  G.seed = seed;
  const gen = GATE_GEN[gid] || genWorld;
  G.world = def.big ? gen(seed, big) : gen(seed);
  SFX.setEcho(!!G.world.sewer);
  R.setWorld(G.world.pos, G.world.col, G.world.mat, G.world.pieces);
  resetRun();
  G.edef = rankDefs(G.grade);
  // for the run's record: its gate and rank, and whether it is played in
  // co-op
  G.run.gate = gid;
  G.run.rank = def.rank;
  G.run.coop = !!NET;
  G.player = makePlayer(OPT.cls);
  G.checkpoint = G.world.shrines[0];
  spawnEnemies();
  snapCam();
}
// Puts the player in the hall. With fromGate they step out of the portal that
// leads to that gate, or of the doorway to that world ("course", "tower"),
// facing into the hall; otherwise they stand at the start point.
// coop builds the co-op hall (genHub) for a co-op world swap, which stays in
// co-op.
function enterHub(fromGate = null, coop = false) {
  // leaving a co-op run for the base ends co-op before the world goes
  if (!coop && NET && NET.client) coopEnd("left");
  G.zone = "hub";
  setEnv(ENV_HUB);
  G.world = genHub(coop);
  SFX.setEcho(!!G.world.sewer);
  resetRun();
  // The hall's mesh and, after it, a book for every record in the store,
  // uploaded after resetRun so the run just left (recorded there) has its
  // book now. The books are not put in G.world: its pos stays genHub's, the
  // same on the co-op host and both pages (coopWorldSum). The host has no
  // store, so it uploads the hall alone (to nothing). The hall has no pieces
  // (w.pieces is null) and is drawn whole: were it ever cut into pieces, the
  // books appended past the pieces' triangles would not be drawn.
  {
    const w = G.world,
      b = hubBooks(runsAll()),
      cat = (A, B) => {
        const o = new A.constructor(A.length + B.length);
        o.set(A);
        o.set(B, A.length);
        return o;
      };
    if (!b.n) R.setWorld(w.pos, w.col, w.mat, w.pieces);
    else
      R.setWorld(
        cat(w.pos, b.pos),
        cat(w.col, b.col),
        w.mat && cat(w.mat, new Uint8Array(b.pos.length / 3)),
        w.pieces,
      );
  }
  const p = (G.player = makePlayer(OPT.cls));
  // in front of the portal of the gate's rank, only when it is open in this
  // hall: a rank not open yet (the dev menu can enter its gate) has its
  // portal bricked up, and the player is put at the start
  const def = gateDef(fromGate),
    q = def
      ? G.world.portals.find((o) => o.rank === def.rank)
      : G.world.doorways.find((o) => o.to === fromGate);
  if (q && q.open) {
    const f = portalFront(q, 3.5);
    p.x = f.x;
    p.z = f.z;
    // looking away from the portal toward the middle of the hall, not
    // straight ahead: the end portals line up with the pillar rows
    p.yaw = Math.atan2(-f.x, -f.z);
  }
  G.checkpoint = null;
  spawnEnemies();
  snapCam();
}
// Enters a freshly generated dungeon of the gate gid, with its name and rank
// as the banner. big is passed on to newRun.
function enterCave(
  gid,
  seed = (Math.random() * 1e9) | 0 || 7,
  big = false,
) {
  newRun(seed, gid, big);
  const def = gateDef(G.gid);
  say(def.name.toUpperCase() + " · " + def.rank + "-RANK", "big", 3);
}
// Begins the fade into the gate gid's dungeon. A cut swaps at once, for
// reduced motion. A transition is { t, swapped, gate } or, for one that
// makes its own world (a co-op swap), { t, swapped, swap }: at full black
// swap() runs in place of enterCave, and returning false says it left the
// world for good (the fade then stops there).
function startTrans(gid, cut = RM) {
  SFX.blink();
  if (cut) enterCave(gid);
  else G.trans = { t: 0, gate: gid, swapped: false };
}
// An open hall portal the player has stepped into asks before the trip: the
// state is "enter" and the frame loop shows its screen (09_main.js), the
// gate's menu of the rank's gates. q is the portal.
function gateAsk(q) {
  G.ask = { rank: q.rank, yaw: q.yaw };
  G.state = "enter";
}
// The answer to a portal's question; nothing with none asked. choice is a
// gate id, true for Random (gatePick) or false for Stay out. A gate id that
// is not of the asked rank, or not open on this page, answers nothing and
// the question stays; so does Random with no gate open. A gate is the trip
// (in a co-op run it is asked of the host). Stay out throws the player out
// of the portal: a free dodge the way it faces, whichever way they walked
// in, with their facing, their lock and the camera left alone. The shortest
// dodge is longer than the portal's circle is deep, so it lands outside,
// and G.askOff keeps the portal quiet until it has.
function gateAnswer(choice) {
  const a = G.ask;
  if (!a) return;
  let gid = null;
  if (choice === true) gid = gatePick(a.rank, !!NET);
  else if (typeof choice === "string") {
    const def = gateDef(choice);
    if (def && def.rank === a.rank && archOpen(def, !!NET)) gid = def.id;
  }
  if (choice !== false && !gid) return;
  G.ask = null;
  if (G.state === "enter") G.state = "play";
  if (gid) {
    if (NET) NET.onPortal(gid);
    else startTrans(gid);
  } else {
    G.askOff = true;
    startDodge(Math.sin(a.yaw), Math.cos(a.yaw), 1, true);
  }
}
const TRANS_HALF = 0.4;
function transUpdate(dt) {
  const tr = G.trans;
  tr.t += dt;
  if (!tr.swapped && tr.t >= TRANS_HALF) {
    tr.swapped = true;
    const went = tr.swap ? tr.swap() : enterCave(tr.gate);
    if (went === false) {
      G.trans = null;
      G.fade = 0;
      return;
    }
    // entering the world reset the transition; put it back to fade in
    G.trans = tr;
  }
  G.fade =
    tr.t < TRANS_HALF ? tr.t / TRANS_HALF : sat(2 - tr.t / TRANS_HALF);
  if (tr.t >= TRANS_HALF * 2) {
    G.trans = null;
    G.fade = 0;
  }
}
function respawn() {
  // nor has a world of blocks: it starts over too, the test world at the
  // course the player was in and the tower at the last landing taken
  if (G.zone === "course") {
    if (G.course) courseReset();
    else if (G.climb) towerBack();
    else enterBlocks(G.world);
    G.state = "play";
    return;
  }
  // the hall has no shrine to wake at; start it over
  if (!G.checkpoint) {
    enterHub();
    G.state = "play";
    return;
  }
  const p = G.player,
    c = G.checkpoint;
  Object.assign(p, {
    x: c.x,
    z: c.z - 1.6,
    hp: p.maxHp,
    posture: 0,
    postDelay: 0,
    postBroke: false,
    pdT: 0,
    tailGuard: false,
    focus: 40,
    heals: 3,
    tool: p.cls.tool.max,
    state: "free",
    t: 0,
    lock: null,
    vx: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    iframe: 1,
    buf: null,
    buff: null,
    buffT: 0,
    hold: null,
    counterT: 0,
    countering: false,
    shieldFx: 0,
    mend: null,
    lastHit: null,
    veilK: 0,
    root: 0,
    rootBy: null,
    dEdge: 0,
  });
  heightClear(p, G.world.spawnY || 0);
  unveil(p);
  G.ward = null;
  G.grabGrace = 0;
  // the same cave again: its rubble has to come out of the field
  G.world.clearRocks();
  levelsStale(G.world);
  G.caveins = [];
  G.mines = [];
  G.rifts = [];
  G.holes = [];
  G.clouds = [];
  G.blots = [];
  G.shocks = [];
  G.waves = [];
  G.lanes = [];
  G.chunks = [];
  G.trip = { base: 0, spike: 0, k: 0 };
  // the Warden for two's seal outlives a death: its rock goes back in, and
  // the player gets up at the door spot inside it
  if (G.seal) {
    sealNow();
    const q = sealDoor(G.world);
    p.x = q.x;
    p.z = q.z;
    p.yaw = cam.yaw = q.yaw;
  }
  G.world.resolve(p, 0.6);
  G.projs = [];
  G.bombs = [];
  G.rings = [];
  G.drips = [];
  G.pending = [];
  G.bossSeen = false;
  // in a co-op run the host owns the enemies: one death rebuilds none
  if (NET) NET.onRespawn();
  else spawnEnemies();
  cam.px = p.x;
  cam.pz = p.z;
  cam.py = cam.lv = p.y;
  cam.tilt = 0;
  G.state = "play";
}

// ---- fx helpers ----
// What is made at the player is made at the height of their feet (p.y, which a
// co-op partner has not), and stays there.
const feetY = (p) => p.y || 0;
// The level of what the player lays on the ground at (x, z), seen from theirs
const layY = (x, z) => supportAt(G.world, x, z, feetY(G.player)).y;
// The same for something thrown at the lock: what is under (x, z) from the
// lock's level, if that is over the player's feet, so a hole or a cave-in
// thrown at one up on a block opens up there
const aimLay = (x, z) => {
  const p = G.player;
  return supportAt(G.world, x, z, Math.max(feetY(p), p.lock ? p.lock.lv || 0 : -Infinity)).y;
};
function sparks(x, y, z, n, col, spd = 6, life = 0.4, size = 0.12) {
  // they bounce off what is under them
  const fl = supportAt(G.world, x, z, y).y + 0.05;
  for (let i = 0; i < n && G.parts.length < 700; i++) {
    const a = Math.random() * TAU,
      u = Math.random() * 2 - 1,
      s = Math.sqrt(1 - u * u),
      v = spd * (0.3 + Math.random() * 0.9);
    G.parts.push({
      x,
      y,
      z,
      vx: Math.cos(a) * s * v,
      vy: u * v + spd * 0.25,
      vz: Math.sin(a) * s * v,
      t: 0,
      life: life * (0.5 + Math.random()),
      size,
      c: col,
      g: 9,
      fl,
    });
  }
}
// A splash on the water's face: droplets thrown up and two rings spreading.
function splash(x, z, n = 14) {
  const y = -WATER.sink + 0.03,
    c = [0.55, 0.85, 0.8];
  for (let i = 0; i < n && G.parts.length < 700; i++) {
    const a = Math.random() * TAU,
      v = 1.2 + Math.random() * 1.6;
    G.parts.push({
      x: x + Math.cos(a) * 0.2,
      y,
      z: z + Math.sin(a) * 0.2,
      vx: Math.cos(a) * v,
      vy: 2 + Math.random() * 2.2,
      vz: Math.sin(a) * v,
      t: 0,
      life: 0.4 + Math.random() * 0.25,
      size: 0.1,
      c,
      g: 11,
      fl: y,
    });
  }
  G.rings.push({ x, y: -WATER.sink, z, r: 1.5, t: 0, dur: 0.55, kind: "ripple", c });
  G.rings.push({ x, y: -WATER.sink, z, r: 0.9, t: 0, dur: 0.4, kind: "ripple", c });
}
// Drips from the sewer's roof: they start at the ceiling within DRIP.range of
// the player, more of them over water, fall, leave a ring and are gone.
// `rate` is drips a second; `voice` the chance a landing within `near` is heard.
const DRIP = { range: 15, cap: 25, rate: 15, dry: 0.35, g: 9.8, near: 10, voice: 0.25 };
function dripsUpdate(dt) {
  const p = G.player,
    w = G.world;
  const want = DRIP.rate * dt;
  for (let n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0); n > 0; n--) {
    if (G.drips.length >= DRIP.cap) break;
    const a = Math.random() * TAU,
      d = DRIP.range * Math.sqrt(Math.random()),
      x = p.x + Math.cos(a) * d,
      z = p.z + Math.sin(a) * d;
    if (w.fieldAt(x, z) < 0.3) continue;
    if (w.waterAt(x, z) < 0.5 && Math.random() > DRIP.dry) continue;
    G.drips.push({ x, y: w.ceilAt(x, z) - 0.05, z, vy: 0 });
  }
  const keep = [];
  for (const q of G.drips) {
    q.vy -= DRIP.g * dt;
    q.y += q.vy * dt;
    const wet = w.waterAt(q.x, q.z) > 0.5,
      top = wet ? -WATER.sink : 0;
    if (q.y > top) {
      keep.push(q);
      continue;
    }
    if (G.rings.length < 120)
      G.rings.push({
        x: q.x,
        y: top,
        z: q.z,
        r: wet ? 0.45 : 0.3,
        t: 0,
        dur: 0.6,
        kind: "ripple",
        c: [0.55, 0.85, 0.8],
      });
    if (Math.hypot(q.x - p.x, q.z - p.z) < DRIP.near && Math.random() < DRIP.voice)
      SFX.drip();
  }
  G.drips = keep;
}
// The Grove's sounds: a stalk's creak, a drip and a pod's puff, each at
// random times, GROVE.sound of them a second on average, while the world says
// its sounds are the Grove's. Nothing to clear: each step draws afresh.
function groveSoundsUpdate(dt) {
  if (G.world.sounds !== "grove") return;
  const r = GROVE.sound;
  if (Math.random() < r.creak * dt) SFX.creak();
  if (Math.random() < r.drip * dt) SFX.drip();
  if (Math.random() < r.puff * dt) SFX.puff();
}
function ghost(p) {
  G.ghosts.push({ x: p.x, y: feetY(p), z: p.z, t: 0, c: p.cls.col });
}
// lv is the level it goes off on: where it is drawn, and from where it reaches
// r up and down as it does sideways (burstReaches). A block between shields an
// enemy from it, as a wall does (burstSees)
function explode(x, z, r, dmg, post, c, lv = G.player.y) {
  post *= G.player.cls.blastPost || 1;
  // a co-op client shows its blast to the other player
  if (NET) NET.onBlast(x, z, r, c);
  G.rings.push({ x, y: lv, z, r, t: 0, dur: 0.4, kind: "shock", c });
  sparks(x, lv + 0.8, z, 30, c, 9, 0.6, 0.15);
  G.shake = Math.max(G.shake, r > 4.5 ? 0.9 : 0.45);
  SFX.slam();
  for (const e of G.enemies) {
    if (e.dead || e.state === "fall" || e.hidden || e.aloft) continue;
    if (
      Math.hypot(e.x - x, e.z - z) < r + e.r &&
      burstReaches(e, lv, r) &&
      burstSees(x, lv + BLAST_H, z, e)
    )
      hitEnemy(e, dmg, post, { src: "aoe", heavy: true, fx: x, fz: z });
  }
}

// ---- ranks ----
// What a rank changes about its enemies, by rank letter. hp and dmg scale
// each type's health and each attack's damage, wind its attacks' wind-ups,
// turns is how many regular enemies may attack at once (turnLimit), pack
// scales the size of the packs a generator draws and plan is the side of its
// room grid. E is identity. Every number is a first guess.
const RANK_SCALE = {
  E: { hp: 1, dmg: 1, wind: 1, turns: 2, pack: 1, plan: 4 },
  D: { hp: 1.25, dmg: 1.2, wind: 0.9, turns: 3, pack: 1.2, plan: 5 },
};
// The entry of a rank. No gate of C to S is built, so those have none yet and
// take E's.
function rankScale(rank) {
  return RANK_SCALE[rank] || RANK_SCALE.E;
}
// The enemy definitions of a rank, by type, for G.edef: null for a rank whose
// entry is identity (E), else each type's own entry behind an object with its
// health scaled and a rebuilt atks, each attack a copy with its damage and
// wind-up scaled. The dummy's entry is EDEF's own. EDEF itself is never
// changed. coopTwoDefs(rankDefs(rank)) puts a dungeon for two on top.
function rankDefs(rank) {
  const s = rankScale(rank);
  if (s.hp === 1 && s.dmg === 1 && s.wind === 1) return null;
  const out = {};
  for (const [k, d] of Object.entries(EDEF)) {
    if (d.dummy) {
      out[k] = d;
      continue;
    }
    const o = Object.create(d);
    o.hp = Math.round(d.hp * s.hp);
    const atks = {};
    for (const [n, a] of Object.entries(d.atks)) {
      const b = { ...a, wind: a.wind * s.wind };
      if (a.dmg !== undefined) b.dmg = Math.round(a.dmg * s.dmg);
      atks[n] = b;
    }
    o.atks = atks;
    out[k] = o;
  }
  return out;
}
// How many regular enemies may attack at once: COOP_TWO.turns against each
// player in a dungeon for two, else the run's rank's.
function turnLimit() {
  return NET && NET.two ? COOP_TWO.turns : rankScale(G.grade).turns;
}

// ---- tokens ----
// At most turnLimit() regular enemies attack at once (two in E). In a co-op
// dungeon built for two (NET.two, only ever set on the host) they count
// against each player: only holders hunting the same player (tg) count.
function takeToken(e) {
  if (e.def.boss || e.token) return true;
  const two = !!(NET && NET.two);
  let n = 0;
  for (const o of G.enemies) if (o.token && !o.dead && (!two || o.tg === e.tg)) n++;
  if (n >= turnLimit()) return false;
  e.token = true;
  return true;
}

// True when e can see the player: alive, not hidden from it by the Healer's
// Stillness (unseen), within hunting sight range and with a clear line, past
// blocks too (eSees). Facing does not matter to an enemy that is already
// hunting.
function canSee(e) {
  const p = G.player;
  return (
    p.state !== "dead" &&
    !unseen(e) &&
    Math.hypot(p.x - e.x, p.z - e.z) <= e.def.sight * PURSUIT.seeMul &&
    eSees(e)
  );
}
// How far from its post a regular enemy will hunt.
function leashOf(e) {
  return e.def.leash || PURSUIT.leash;
}
// True when the player is close enough to e's post for e to take notice of
// them on its way home. Narrower than the leash, so an enemy that gave up at
// the leash does not turn straight back.
function inTerritory(e) {
  const p = G.player;
  return Math.hypot(p.x - e.hx, p.z - e.hz) < leashOf(e) - PURSUIT.edge;
}
// True when a regular enemy should stop hunting: the player is in the boss
// chamber or dead, or it is past its leash and no recent hit is keeping it
// out there. A hit never overrides the boss chamber. One that is part of the
// boss's fight (e.inArena: a bloater down the crocodile's falls) hunts on in
// the boss chamber, with no leash while the player is in it, as the arena
// boss does.
function huntOver(e) {
  if (G.player.state === "dead") return true;
  if (e.inArena) return !G.inBoss && e.prov <= 0 && Math.hypot(e.x - e.hx, e.z - e.hz) > leashOf(e);
  return G.inBoss || (e.prov <= 0 && Math.hypot(e.x - e.hx, e.z - e.hz) > leashOf(e));
}
// A regular enemy that is hunting and can see the player right now.
function seesNow(o) {
  return o.aware && !o.dead && o.lost === 0 && !o.def.boss && !o.def.dummy;
}
// The nearest pack-mate of e that can see the player, within calling
// distance, or null. e takes the player's position from it.
function seeingMate(e) {
  if (e.def.ambush || e.def.aloof) return null;
  let best = null,
    bd = PURSUIT.pack;
  for (const o of G.enemies) {
    if (o === e || !seesNow(o) || o.def.ambush || o.def.aloof) continue;
    const d = Math.hypot(o.x - e.x, o.z - e.z);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}
// e can see the player: wake any regular enemy within calling distance that
// is idle or walking home, as long as the player is in its territory or e is
// provoked. The wake-up runs through alertIn, like a first alert.
function callPack(e) {
  if (e.def.ambush || e.def.aloof) return;
  for (const o of G.enemies) {
    if (o === e || o.aware || o.dead || o.alertIn > 0) continue;
    if (o.def.boss || o.def.dummy || o.def.ambush || o.def.aloof) continue;
    if (o.state !== "idle" && o.state !== "return") continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) >= PURSUIT.pack) continue;
    if (!inTerritory(o) && !(e.prov > 0)) continue;
    o.alertIn = 0.25 + Math.random() * 0.35;
    o.alertBy = e;
  }
}
// Sight is broken: run to where the player was last seen, guess, look round.
function toSearch(e) {
  e.state = "search";
  e.sub = "go";
  e.t = 0;
  e.gd = 0;
  e.token = false;
  e.plan = null;
  e.route = null;
  e.fails = 0;
}
// The hunt is over: forget the player and walk back to the post.
function giveUp(e) {
  e.aware = false;
  // woken again, it hunts COVER.after before it may hide again
  e.nrT = 0;
  e.state = "return";
  e.token = false;
  e.plan = null;
  e.route = null;
  e.fails = 0;
}
// by is the enemy that woke this one, if any. It passes on where it last saw
// the player; otherwise the enemy starts from where the player is now.
function alertE(e, quiet, by) {
  if (e.aware || e.dead) return;
  // one posted behind a door sleeps until it opens (makeEnemy)
  if (e.door && doorShut(e.door)) return;
  // nothing but the boss and its fight takes notice of a player in the boss
  // chamber
  if (G.inBoss && !e.def.boss && !e.inArena) return;
  // nor does anything with no waker wake toward a hidden Healer: there is no
  // spot to take (a brood mother's new rat, a cloud's tick). A waker passes
  // on its own last-seen spot, as ever
  if (!by && unseen(e)) return;
  e.aware = true;
  const src = by || G.player;
  e.lsx = by ? by.lsx : src.x;
  e.lsz = by ? by.lsz : src.z;
  e.lvx = by ? by.lvx : src.vx;
  e.lvz = by ? by.lvz : src.vz;
  e.lost = 0;
  if (e.state === "idle" || e.state === "return") {
    e.state = "alert";
    e.t = 0;
  }
  if (!quiet) SFX.alert();
  if (e.def.boss) G.bossSeen = true;
  // an ambush or aloof type takes no part in a neighbour's wake-up, either way
  if (e.def.ambush || e.def.aloof) return;
  for (const o of G.enemies)
    if (
      o !== e &&
      !o.aware &&
      !o.dead &&
      !o.def.ambush &&
      !o.def.aloof &&
      Math.hypot(o.x - e.x, o.z - e.z) < 12
    ) {
      o.alertIn = 0.25 + Math.random() * 0.35;
      o.alertBy = e;
    }
}
// k scales how long it lasts: the Sapper's cave-in staggers a brute for less
function stagger(e, k = 1) {
  e.state = "stagger";
  e.t = 0;
  e.dur = (e.def.boss ? 3.4 : 3.0) * k;
  e.posture = e.def.posture;
  e.token = false;
  e.y = 0;
  SFX.stagger();
  sparks(e.x, e.def.top * 0.6, e.z, 14, AMBER, 5);
}
// quiet (a co-op client applying a death long after it happened) changes
// the same state with no sound, sparks or message; single player never
// passes it.
function kill(e, quiet = false) {
  if (e.def.dummy) return;
  // the kill bonus and the run's count of kills; in co-op the host's kill
  // event says whose they are
  if (!NET) scoreKill(e);
  e.dead = true;
  e.state = "dead";
  e.t = 0;
  e.token = false;
  e.y = 0;
  G.kills++;
  const p = G.player,
    // a kill by the Healer's guardian feeds nothing: it cannot pay for itself
    fed = !e.wardKill;
  if (fed) p.focus = Math.min(100, p.focus + (e.born ? BROOD.focus : 6));
  // the roll is taken for every enemy, so E's draws are as they were
  if (Math.random() < 0.4 && !e.born && fed) p.tool = Math.min(p.cls.tool.max, p.tool + 1);
  if (!quiet) {
    SFX.kill();
    sparks(e.x, e.def.top * 0.5, e.z, 26, e.def.eye, 7, 0.7, 0.14);
  }
  if (p.lastHit === e) p.lastHit = null;
  if (p.lock === e) {
    p.lock = null;
    let b = null,
      bd = p.cls.ranged ? 22 : 13;
    for (const o of G.enemies)
      if (!o.dead && o.aware && o.state !== "fall" && !o.hidden && !o.aloft) {
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < bd) {
          bd = d;
          b = o;
        }
      }
    p.lock = b;
  }
  if (e.def.boss) bossFell(e, quiet);
  const b = EBEH[e.type];
  if (b && b.death) b.death(e);
  if (NET) NET.onKill(e);
}
// A boss has died: the gate is cleared and the gate out opens. quiet as for
// kill.
function bossFell(e, quiet = false) {
  const gid = G.gid || "cave",
    rank = gateDef(gid).rank;
  const next = GRADE_IDS[GRADE_IDS.indexOf(rank) + 1];
  const before = next ? rankOpen(next) : true;
  // a kill in a run the dev menu started, or under its god mode, is not
  // saved; nor on a co-op host, which has no save and no player of its own.
  // A co-op client saves it under the class that played (a hidden class
  // plays as a base class there).
  if (!(DEV && DEV.noSave()) && !(NET && NET.host))
    clearGate(gid, NET && NET.client ? G.player.clsId : OPT.cls);
  G.bossDead = true;
  openGate();
  if (quiet) return;
  G.slowT = 1.2;
  say(e.def.fell, "big", 4);
  say("A gate opens. Step through to leave.", "", 6);
  // in co-op the hall keeps every rank above E sealed, so the line would not
  // be true there
  if (!NET && next && !before && rankOpen(next))
    say("A new gate has opened in the base.", "good", 6);
  SFX.win();
}
// The gate out of a run, over the boss's chamber once its boss is dead, or
// at another spot.
function openGate(at = G.world.boss) {
  G.gate = { x: at.x, z: at.z, t: 0 };
}
// What any hit does to the one it lands on, before damage and knock: it
// flashes, hunts (past the leash), learns where the player is and fills
// posture. Shared by hitEnemy and blockHit so the two cannot drift apart.
// A hit that is not the player's own (the guardian's o.ward, a foe's o.foe, a
// cloud's o.dot) on an enemy the Healer is hidden from (unseen) tells it
// nothing of the healer: it wakes nothing and sets no last-seen spot.
function noticeHit(e, post, o = {}) {
  const p = G.player;
  e.flash = 1;
  const told = !((o.ward || o.foe || o.dot) && unseen(e));
  // a hit always starts a hunt, even past the leash
  if (told && !e.def.boss && !e.def.dummy) e.prov = PURSUIT.provoke;
  if (told) alertE(e, true);
  if (told && !e.def.boss && !e.def.dummy) {
    // a hit tells the enemy where it came from
    e.lsx = p.x;
    e.lsz = p.z;
    e.lvx = e.lvz = 0;
    if (e.state === "search") {
      e.sub = "go";
      e.route = null;
      e.fails = 0;
    }
  }
  if (e.state !== "stagger") {
    e.posture += post * (e.state === "wind" ? 1.25 : 1);
    e.postT = 0;
  }
}
// A hit a type's hook refused: no damage, no knock, no flinch, no hitstop and
// no focus. It still counts as an attack on the enemy.
function blockHit(e, post, o) {
  noticeHit(e, post, o);
  sparks(e.x, (e.lv || 0) + 1.0 * e.def.sc + 0.2, e.z, 7, WHITE, 5, 0.25);
  SFX.block();
  if (e.state !== "stagger" && e.state !== "roar" && e.posture >= e.def.posture)
    stagger(e);
}
function hitEnemy(e, dmg, post, o = {}) {
  // a hidden or safe enemy refuses a hit quietly: no sparks, sound or alert
  if (e.dead || e.state === "fall" || e.hidden || e.safe) return;
  const p = G.player,
    c = p.cls;
  // the guardian's aim: every hit of the player's own, not a foe's, a cloud's
  // or the guardian's
  if (!o.ward && !o.foe && !o.dot) p.lastHit = e;
  // the Riftwalker's trait: the first hit after coming out of a rift
  if (p.riftBonus > 0 && !o.dot && !o.ward) {
    dmg *= 1 + RIFT.bonus;
    p.riftBonus = 0;
  }
  // a type's own say over the hit: change what lands, or refuse it
  const bh = EBEH[e.type];
  if (bh && bh.hit) {
    const r = bh.hit(e, dmg, post, o);
    if (r) {
      if (r.blocked) return blockHit(e, r.post, o);
      dmg = r.dmg;
      post = r.post;
    }
  }
  // a perfect dodge's counter: the next of the player's own hits that
  // carries posture does more of it, once
  if (p.pdT > 0 && post > 0 && !o.ward && !o.foe && !o.dot && !o.pre) {
    post *= DODGE.counterMul;
    p.pdT = 0;
    sparks(e.x, (e.lv || 0) + 1.2 * e.def.sc, e.z, 14, c.col, 6, 0.35);
  }
  let mult = 1;
  const back = Math.abs(angDiff(e.yaw, Math.atan2(p.x - e.x, p.z - e.z))) > 2.1;
  // An enemy that the boss chamber rule keeps from waking is not caught off
  // guard: without this every hit on it would be an ambush.
  const held = G.inBoss && !e.def.boss && !e.inArena;
  // o.pre: a co-op client's proposal, its multipliers already in the damage;
  // o.ward: the Healer's guardian, which no multiplier touches
  if (o.pre || o.ward) {
    // nothing more
  } else if (
    !e.aware &&
    !held &&
    o.src !== "reflect" &&
    o.src !== "aoe" &&
    c.ambush > 1
  ) {
    mult = c.ambush;
    say("AMBUSH", "crit");
    SFX.crit();
  } else if (
    back &&
    (o.src === "melee" || o.src === "blink") &&
    e.state !== "stagger" &&
    c.back > 1
  ) {
    mult = c.back;
    say("BACKSTAB", "crit", 0.8);
    SFX.crit();
  }
  if (p.buff === "berserk" && !o.pre && !o.ward) {
    mult *= 1.4;
    p.hp = Math.min(p.maxHp, p.hp + dmg * 0.15);
  }
  // the Healer's mace keeps a share of what it deals, past every multiplier
  // (a counter hits harder and keeps more)
  if (c.counter && p.countering && o.src === "melee" && !o.pre) mult *= HEALER.counterMul;
  if (c.steal && o.src === "melee" && !o.pre)
    p.hp = Math.min(
      p.maxHp,
      p.hp +
        dmg * mult * (c.counter && p.countering ? HEALER.counterSteal : c.steal),
    );
  // the guardian's strike heals the healer by a share of it (on its own
  // page, never into a co-op host's proxy)
  if (o.ward && !o.pre) p.hp = Math.min(p.maxHp, p.hp + dmg * HEALER.wardSteal);
  const hp0 = e.hp;
  // a co-op client proposes its hit to the host and shows its own guess
  if (NET && NET.onHit(e, dmg * mult, post, o, mult)) {
    scoreHit(e, Math.min(dmg * mult, Math.max(0, hp0)), o);
    return;
  }
  e.hp -= dmg * mult;
  if (e.def.dummy) e.hp = e.def.hp;
  // a type's least health after a hit, past every multiplier (the crocodile's marks)
  if (bh && bh.hpFloor) e.hp = Math.max(e.hp, bh.hpFloor(e));
  scoreHit(e, hp0 - Math.max(0, e.hp), o);
  noticeHit(e, post, o);
  const [dx, dz] = hitShow(e, o, mult);
  // o.dot: damage over time (a poison cloud's tick). It deals its damage and
  // posture and can stagger or kill, but gives no knockback, flinch, hitstop,
  // shake, focus or hit sound, like atk.dot in hurtPlayer.
  if (e.def.poise === 0 && !o.dot) {
    const k = o.knock || (o.heavy ? 9 : 5);
    e.kx = dx * k;
    e.kz = dz * k;
  }
  if (e.hp <= 0) {
    // a guardian's kill gives no focus and no tool charge (kill reads it)
    if (o.ward) e.wardKill = true;
    kill(e);
    return;
  }
  if (bossRise(e)) return;
  hitReact(e, o);
}
// A boss's phase is 1 plus the marks (shares of its full health, by default
// half) its health is below. Entering a later one roars, once a hit however
// many marks it crossed; a phase never falls here. True when it rose. After
// a hit (hitEnemy) and from motherStage, which puts the Pale Mother at a
// stage as a hit would.
function bossRise(e) {
  const p = G.player;
  const ph =
    e.def.boss && !e.def.ownPhases
      ? 1 + (e.def.marks || [0.5]).filter((m) => e.hp < e.def.hp * m).length
      : 0;
  if (ph <= e.phase) return false;
  e.phase = ph;
  e.state = "roar";
  e.t = 0;
  e.posture = 0;
  e.y = 0;
  SFX.roar();
  G.shake = 1;
  G.rings.push({
    x: e.x,
    z: e.z,
    r: 9,
    t: 0,
    dur: 0.6,
    kind: "shock",
    c: RED,
  });
  const d = Math.hypot(e.x - p.x, e.z - p.z) || 1;
  if (d < 9) {
    p.kx = ((p.x - e.x) / d) * 16;
    p.kz = ((p.z - e.z) / d) * 16;
  }
  say((e.def.lines && e.def.lines[ph]) || "The Warden burns hotter", "", 2.5);
  return true;
}
// What a hit shows and gives the player as it lands on e: sparks on the side
// it came from (amber when a multiplier made it a crit), and unless it is
// damage over time, hit-stop or shake, focus, the hit sound and, for a heavy
// melee hit, the rumble. Shared by hitEnemy and a co-op client's guess.
// Returns the unit direction from where it came to e.
function hitShow(e, o, mult) {
  const p = G.player,
    c = p.cls,
    close = o.src === "melee" || o.src === "blink" || o.src === "exec";
  const ox = o.fx !== undefined ? o.fx : p.x,
    oz = o.fz !== undefined ? o.fz : p.z;
  let dx = e.x - ox,
    dz = e.z - oz;
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  sparks(
    e.x - dx * e.r * 0.6,
    (e.lv || 0) + 1.0 * e.def.sc + 0.2,
    e.z - dz * e.r * 0.6,
    o.dot ? 3 : o.heavy ? 16 : 9,
    mult > 1 ? AMBER : o.ward ? wardPale(c.col) : close ? WHITE : c.col,
    o.heavy ? 8 : 6,
  );
  // the guardian's strike gives the player nothing either, and sounds softly
  if (o.dot || o.ward) {
    // nothing for the player
  } else if (close) {
    G.hitstop = Math.max(G.hitstop, o.heavy ? 0.1 : 0.055);
    G.shake = Math.max(G.shake, o.heavy ? 0.5 : 0.28);
    p.focus = Math.min(100, p.focus + (o.heavy ? 6 : 4));
  } else if (o.src !== "reflect") {
    G.shake = Math.max(G.shake, o.heavy ? 0.3 : 0.12);
    p.focus = Math.min(100, p.focus + (o.src === "aoe" ? 2 : 3));
  }
  if (!o.dot) SFX.hit(o.heavy, o.ward ? 0.4 : 1);
  if (o.heavy && o.src === "melee") PAD.rumble("heavy");
  return [dx, dz];
}
// True when a hit flinches an enemy of kind def that is in state: never damage
// over time; poise 0 always; poise 1 only from a heavy hit outside a wind-up.
// One rule for hitEnemy, a co-op client's guess and the host's favour to the
// attacker.
function hitFlinches(def, heavy, dot, state) {
  return (
    !dot && (def.poise === 0 || (def.poise === 1 && heavy && state !== "wind"))
  );
}
// What a hit that did not kill does to e's state: nothing in a stagger or a
// roar; a stagger once its posture is full; else a flinch, unless it is mid
// swing. A guardian's first strike (o.cancel) flinches a non-boss in a wind-up
// or a hold whatever its poise, so the attack never lands and a hold ends; the
// cancel also charges the attack (its plan is dropped and its cooldown set to
// HEALER.cancelCD), so the same attacker does not wind up again at once.
// True when its state changed. Shared by hitEnemy and a co-op client's guess.
function hitReact(e, o) {
  if (e.state === "stagger" || e.state === "roar") return false;
  if (e.posture >= e.def.posture) {
    stagger(e);
    return true;
  }
  const cut = o.cancel && !e.def.boss && (e.state === "wind" || e.state === "hold");
  if ((cut || hitFlinches(e.def, o.heavy, o.dot, e.state)) && e.state !== "act") {
    e.state = "hit";
    e.t = 0;
    e.hitT = 0;
    e.token = false;
    if (cut) {
      e.plan = null;
      e.cd = Math.max(e.cd, HEALER.cancelCD);
    }
    return true;
  }
  return false;
}
function hurtPlayer(dmg, e, atk) {
  const p = G.player,
    c = p.cls;
  // a hit that passes over or under the player is nothing, not a dodge
  if (!atkReaches(e, atk)) return "none";
  // a co-op host never judges a hit on a player: their own machine does
  if (p.remote) return "remote";
  // in a co-op run the dungeon does not pause, so a paused player can be hit
  if (p.state === "dead" || (G.state !== "play" && !(NET && NET.live)) || G.trans)
    return "none";
  if (p.state === "execute" || p.state === "blink") return "none";
  if (p.iframe > 0) {
    if (p.state === "dodge" && !p.dFree && !p.pdUsed && !atk.dot) {
      p.pdUsed = true;
      p.pdT = DODGE.counterT;
      G.slowT = Math.max(G.slowT, 0.4);
      p.focus = Math.min(100, p.focus + 15);
      say("PERFECT DODGE", "good", 0.9);
      G.run.dodge++;
      SFX.stagger();
    }
    return "none";
  }
  // a Mend's buff takes its share off the health a hit takes that gets this
  // far, the chip of a block and a plain hit alike; a block's posture cost
  // stays that of the hit as it came (`raw`)
  const raw = dmg;
  if (p.mend) dmg *= 1 - HEALER.mendCut;
  const sx = e ? e.x : atk.px,
    sz = e ? e.z : atk.pz,
    fort = p.buff === "fortress";
  const from = Math.atan2(sx - p.x, sz - p.z),
    facing = Math.abs(angDiff(p.yaw, from)) < c.guardArc;
  const kdx = Math.sin(from),
    kdz = Math.cos(from);
  if (p.state === "guard" && facing && !atk.dot && (!atk.unb || fort)) {
    if (p.guardT <= p.parryWin || fort) {
      SFX.parry();
      sparks(p.x + kdx * 0.7, feetY(p) + 1.3, p.z + kdz * 0.7, 18, WHITE, 9, 0.35);
      G.slowT = Math.max(G.slowT, 0.16);
      G.shake = Math.max(G.shake, 0.35);
      G.flashWhite = 0.5;
      p.focus = Math.min(100, p.focus + (fort ? 3 : 10));
      p.posture = Math.max(0, p.posture - POSTURE.parry);
      say("PARRY", "good", 0.7);
      G.run.parry++;
      // the Healer's parry heals and readies a counter: the next swing
      if (c.counter) {
        p.hp = Math.min(p.maxHp, p.hp + HEALER.parryHeal);
        p.counterT = HEALER.counterT;
        p.shieldFx = 1;
      }
      PAD.rumble("parry");
      if (e && !e.dead) {
        e.posture += atk.pp || (e.def.boss ? 30 : 42);
        e.postT = 0;
        if (e.posture >= e.def.posture) stagger(e);
        else {
          e.state = "recoil";
          e.t = 0;
          e.dur = e.def.boss ? 0.55 : 1.0;
          e.token = false;
          e.y = 0;
        }
      }
      return "parry";
    }
    // god mode (a local build's test switch) blocks for nothing
    const take = DEV && DEV.god ? 0 : 1,
      chip = dmg * c.chip * take;
    p.posture = Math.min(p.maxPosture, p.posture + raw * c.blockMul * take);
    p.postDelay = POSTURE.delay;
    // the run counts the health lost, not the chip past it
    scoreHurt(Math.max(0, Math.min(chip, p.hp)), true);
    p.hp -= chip;
    if (chip > 0) unveil(p);
    p.kx = -kdx * 4;
    p.kz = -kdz * 4;
    SFX.block();
    sparks(p.x + kdx * 0.6, feetY(p) + 1.2, p.z + kdz * 0.6, 6, WHITE, 5, 0.25);
    G.shake = Math.max(G.shake, 0.3);
    if (c.counter) p.shieldFx = Math.max(p.shieldFx, 0.6);
    if (p.posture >= p.maxPosture) {
      p.state = "gbreak";
      // however the break ends (its time out, a hit, a grab), the bar drops
      // to half after it (playerUpdate)
      p.postBroke = true;
      p.t = 0;
      say("GUARD BROKEN", "bad", 1);
      PAD.rumble("gbreak");
    }
    if (p.hp <= 0) playerDie();
    return "block";
  }
  // god mode takes the hit as nothing; dodge, parry and block above still work
  if (DEV && DEV.god) return "none";
  const armored = (c.armor && p.state === "attack") || p.buff === "berserk";
  if (armored) dmg *= 0.85;
  // the health lost, not a killing blow's overkill; any hit that takes
  // health breaks the combo, as before
  scoreHurt(Math.max(0, Math.min(dmg, p.hp)), false);
  p.hp -= dmg;
  // any hit that takes health finds a hidden Healer
  if (dmg > 0) unveil(p);
  p.flash = 1;
  G.flashRed = 0.6;
  // a hold's tick, or any hit while held, neither throws the player nor
  // changes their state
  const soft = atk.dot || p.state === "held";
  G.shake = Math.max(G.shake, atk.dot ? 0.3 : 0.7);
  if (!atk.dot) G.hitstop = Math.max(G.hitstop, 0.06);
  SFX.hurt();
  if (!soft) {
    // off a ledge or an air move held, armour or not
    airMoveDrop(p);
    const kb = (atk.kb || (atk.unb ? 11 : 7)) * (armored ? 0.3 : 1);
    p.kx = -kdx * kb;
    p.kz = -kdz * kb;
  }
  sparks(p.x, feetY(p) + 1.2, p.z, atk.dot ? 5 : 10, RED, 5);
  if (p.hp <= 0) {
    playerDie();
    return "hit";
  }
  PAD.rumble("hurt");
  if (!armored && !soft) {
    p.state = "hit";
    p.t = 0;
    p.buf = null;
    p.jumpT = 0;
  }
  return "hit";
}
// ---- being held ----
// A grabbing enemy takes the player with grabPlayer and sets its own state to
// "hold"; the shared state switch has no case for it, so its hook drives it.
// The player breaks free by pressing dodge, or when the time is up.
const HOLD = { max: 2, mash: 0.35, safe: 0.4, grace: 1.5, tick: 0.5 };
// dps: damage per second; tx, tz and speed: where to drag the player and how
// fast. mash: whether a dodge press counts toward breaking free, or a
// function that says whether it does now; max: when the hold ends by itself
// while it does not (while it does, at HOLD.max). D's grabs pass neither.
// press: what one press adds to the hold's clock while struggling works
// (default HOLD.mash); limit: when the hold ends while it works (default
// HOLD.max). They are apart from max and mash, which keep their meaning.
function grabPlayer(e, { dps, tx, tz, speed, max = HOLD.max, mash = true, press, limit }) {
  const p = G.player;
  // the attack it comes with must reach the player's height
  if (!atkReaches(e, e.atk || {})) return false;
  if (
    (DEV && DEV.god) ||
    G.state !== "play" ||
    p.iframe > 0 ||
    G.grabGrace > 0 ||
    ["dead", "execute", "blink", "inspect", "grapple", "held"].includes(p.state)
  )
    return false;
  airMoveDrop(p);
  p.state = "held";
  unveil(p);
  p.hold = { by: e, t: 0, tick: 0, jolt: 0, dps, tx, tz, speed, max, mash, press, limit };
  p.buf = null;
  p.jumpT = 0;
  p.lock = null;
  p.sprint = false;
  SFX.hurt();
  PAD.rumble("hurt");
  return true;
}
// forgets the hold and puts a holder back to rec (it was in state "hold")
function endHold() {
  G.player.hold = null;
  G.grabGrace = 0;
  for (const e of G.enemies)
    if (e.state === "hold") {
      e.state = "rec";
      e.t = 0;
      e.token = false;
      if (!e.atk) e.atk = Object.values(e.def.atks)[0];
    }
}
function releaseHold() {
  const p = G.player;
  p.state = "free";
  p.iframe = Math.max(p.iframe, HOLD.safe);
  G.grabGrace = HOLD.grace;
  p.hold = null;
  p.buf = null;
  // the press that broke free must not also dodge
  taps[BIND.dodge] = false;
  taps["T:dodge"] = false;
  if (PAD_BIND.dodge) taps[PAD_BIND.dodge] = false;
}
// ---- rooted ----
// A root crawler's snare roots the player's feet for up to t seconds: not a
// hold and not a state. While p.root > 0 there is no walk, sprint, dash,
// dodge, blink, grapple or tool dash, nothing moves the feet (a lunge, a
// knock, a shove), but turning, attacking and guarding work. It refuses
// where grabPlayer refuses (but for grabGrace, which is the holds' own). It
// ends at 0, on releaseRoot(), or when the crawler (p.rootBy) dies.
function rootPlayer(e, t) {
  const p = G.player;
  // as a hold, only within the height its attack reaches
  if (!atkReaches(e, e.atk || {})) return false;
  if (
    (DEV && DEV.god) ||
    G.state !== "play" ||
    p.iframe > 0 ||
    ["dead", "execute", "blink", "inspect", "grapple", "held"].includes(p.state)
  )
    return false;
  airMoveDrop(p);
  p.root = t;
  p.rootBy = e;
  p.sprint = false;
  return true;
}
function releaseRoot() {
  const p = G.player;
  p.root = 0;
  p.rootBy = null;
}
// the root's count, each step in every state
function rootStep(p, dt) {
  if (p.root > 0 && ((p.root -= dt) <= 0 || !p.rootBy || p.rootBy.dead)) releaseRoot();
}
// whether struggling (a dodge press) works in hold h now
function holdMash(h) {
  return typeof h.mash === "function" ? !!h.mash() : h.mash;
}
function heldUpdate(dt) {
  const p = G.player,
    h = p.hold,
    can = holdMash(h);
  p.vx = p.vz = p.kx = p.kz = 0;
  p.speed = p.dspeed = 0;
  p.walk += dt * 6;
  h.t += dt;
  h.jolt = Math.max(0, h.jolt - dt * 6);
  // a press is taken either way, so it cannot dodge once the hold is over
  if (hit("dodge") && can) {
    h.t += h.press ?? HOLD.mash;
    h.jolt = 1;
    SFX.whoosh(false);
  }
  const dx = h.tx - p.x,
    dz = h.tz - p.z,
    d = Math.hypot(dx, dz),
    s = Math.min(d, h.speed * dt);
  if (s > 0) {
    blockWalk(G.world, p, (dx / d) * s, (dz / d) * s, p.r, p.y, JUMP.body, JUMP.step);
    G.world.resolve(p, p.r);
  }
  const by = h.by;
  if (by && !by.dead) p.yaw = Math.atan2(by.x - p.x, by.z - p.z);
  // a holder that is gone frees the player before any tick lands
  if (!by || by.dead || by.state !== "hold") {
    releaseHold();
    return;
  }
  h.tick += dt;
  // a small allowance, so that four ticks fit in the full hold
  while (h.tick >= HOLD.tick - 1e-9 && p.state === "held") {
    h.tick -= HOLD.tick;
    const dmg = h.dps * HOLD.tick;
    if (dmg > 0) hurtPlayer(dmg, by, { dmg, dot: true });
  }
  if (p.state !== "held") return;
  if (h.t >= (can ? (h.limit ?? HOLD.max) : h.max)) releaseHold();
}
function playerDie() {
  const p = G.player;
  p.hp = 0;
  airMoveDrop(p);
  p.state = "dead";
  G.insp = null;
  endHold();
  p.t = 0;
  p.lock = null;
  p.buff = null;
  unveil(p);
  G.ward = null;
  G.deaths++;
  // the run's deaths, and the boss fight's when it is on
  G.run.deaths++;
  const b = scoreBoss();
  if (b) b.deaths++;
  scoreBreak();
  G.slowT = 0.8;
  SFX.die();
  PAD.rumble("death");
  for (const e of G.enemies) e.token = false;
}

// ---- player ----
// The staggered enemy a light attack executes (and the HUD's Execute prompt
// names), the nearest within 3.7 of the player. Rooted feet do not lunge: a
// rooted execution happens where the player stands, so it reaches only as far
// as the class's first light swing, and one beyond that is no execution and the
// light attack goes as ever (docs/notes/player.md, Roots).
function nearestStaggered() {
  const p = G.player;
  let b = null,
    bd = p.root > 0 ? Math.min(3.7, MOVES[p.cls.chain].range) : 3.7;
  for (const e of G.enemies)
    if (
      !e.dead &&
      !e.hidden &&
      !e.aloft &&
      e.state === "stagger" &&
      // one the blow could not land on is no execution
      blowReaches(e) &&
      // in co-op, one the other player has begun to execute is theirs
      !(NET && NET.taken(e))
    ) {
      const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r;
      if (d < bd && blowOpen(e)) {
        bd = d;
        b = e;
      }
    }
  return b;
}
function pickLock(exclude) {
  const p = G.player;
  let best = null,
    bs = 1e9;
  const far = p.cls.ranged ? 34 : 24;
  for (const e of G.enemies) {
    if (e.dead || e === exclude || e.state === "fall" || e.hidden || e.aloft) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d > far) continue;
    const a = Math.abs(angDiff(cam.yaw, Math.atan2(e.x - p.x, e.z - p.z)));
    if (a > 1.25 && d > 5) continue;
    // at any height, if it is in view
    if (!inSight(e)) continue;
    const s = a * 8 + d * 0.5;
    if (s < bs) {
      bs = s;
      best = e;
    }
  }
  return best;
}
function aimYaw(base, range = 4.8, cone = 1.1) {
  const p = G.player;
  if (p.lock) return Math.atan2(p.lock.x - p.x, p.lock.z - p.z);
  let best = null,
    bs = 1e9;
  for (const e of G.enemies) {
    // a safe enemy cannot be hurt, so the assist passes it over; one aloft is
    // out of reach of everything but shots
    // nor one the blow could not land on, up or down from the player
    if (e.dead || e.state === "fall" || e.hidden || e.aloft || e.safe || !blowReaches(e)) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d > range + e.r) continue;
    const a = Math.abs(angDiff(base, Math.atan2(e.x - p.x, e.z - p.z)));
    // nor one behind a wall of blocks or a shut door
    if (a > cone || !blowOpen(e)) continue;
    const s = a * 2 + d * 0.4;
    if (s < bs) {
      bs = s;
      best = e;
    }
  }
  return best ? Math.atan2(best.x - p.x, best.z - p.z) : base;
}
// ranged aim: lock target, else the enemy nearest the camera's forward line, else straight ahead
function aimRanged() {
  const p = G.player;
  if (p.lock) return Math.atan2(p.lock.x - p.x, p.lock.z - p.z);
  let best = null,
    bs = 1;
  for (const e of G.enemies) {
    if (e.dead || e.state === "fall" || e.hidden || e.safe) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d > 36) continue;
    const ey = Math.atan2(e.x - p.x, e.z - p.z),
      s = Math.abs(angDiff(cam.yaw, ey)) / (d < 6 ? 0.9 : 0.3);
    if (s < bs && inSight(e)) {
      bs = s;
      best = ey;
    }
  }
  return best === null ? cam.yaw : best;
}
// A shot of the player's along a, as spec and extra say. It climbs (sl, metres
// a second) to the height of its target's middle (aimSlope), or flies level.
function fire(spec, a, extra) {
  const p = G.player,
    s = Object.assign({}, spec, extra),
    from = { x: p.x + Math.sin(a) * 0.7, y: feetY(p) + (s.y || 1.25), z: p.z + Math.cos(a) * 0.7 };
  G.projs.push({
    x: from.x,
    y: from.y,
    z: from.z,
    vx: Math.sin(a) * s.speed,
    vz: Math.cos(a) * s.speed,
    sl: aimSlope(a, s.speed, from),
    life: s.life || 1.2,
    own: "p",
    // the level it was fired on
    lv: feetY(p),
    dmg: s.dmg,
    post: s.post,
    kind: s.kind,
    c: s.c || p.cls.col,
    aoe: s.aoe || 0,
    rad: s.rad || 0,
    heavy: !!s.heavy,
    big: !!s.big,
    hitSet: s.pierce ? new Set() : null,
    // the attack it belongs to: a volley, or one shot over several steps,
    // is one combo hit
    atk: G.atkN,
  });
  // a co-op client shows its shot to the other player
  if (NET) NET.onPShot(G.projs[G.projs.length - 1]);
}
function startMove(id, base) {
  const p = G.player,
    m = MOVES[id];
  p.state = "attack";
  p.countering = false;
  p.move = id;
  p.atk = ++G.atkN;
  p.t = 0;
  p.hitSet = new Set();
  p.arcDone = false;
  const b0 = base === undefined ? p.yaw : base;
  p.aim = m.proj
    ? aimRanged()
    : m.reach
      ? aimYaw(b0, m.range + 0.5, 0.7)
      : aimYaw(b0);
  p.buf = null;
  if (m.ifr) p.iframe = Math.max(p.iframe, m.ifr);
  return true;
}
// How long the speed Leap Shot's spring back leaves (damped at 14 a second)
// still stops at an edge after it, unless the player steers: by then under
// 1 cm is left of it
const LEAP_EDGE_T = 0.3;
function startDodge(ix, iz, il, free) {
  const p = G.player,
    d = p.cls.dodge;
  // rooted feet do not dodge. A free one (a gate's answer) still starts, but
  // the rooted block in playerUpdate zeroes its movement, so it moves nothing
  if (p.root > 0 && !free) return false;
  p.state = "dodge";
  // a dodge the player did not press (a gate's answer, Leap Shot) keeps its
  // own invulnerability, ends without a tail and is never a perfect dodge
  p.dFree = !!free;
  // Leap Shot's spring back stops at an edge (useTool); no other dodge does
  p.dEdge = 0;
  p.t = 0;
  p.pdUsed = false;
  p.buf = null;
  p.ddur = d.dur;
  if (il > 0) {
    p.ddx = ix;
    p.ddz = iz;
    p.ddist = d.dist;
    if (!p.lock && !free) p.yaw = Math.atan2(ix, iz);
  } else {
    p.ddx = -Math.sin(p.yaw);
    p.ddz = -Math.cos(p.yaw);
    p.ddist = d.dist * 0.63;
  }
  p.iframe = d.ifr;
  ghost(p);
  if (d.warp) {
    SFX.blink();
    sparks(p.x, feetY(p) + 1.1, p.z, 12, p.cls.col, 4, 0.4);
  } else SFX.dodge();
  if (G.world.waterAt(p.x, p.z) > 0.5) {
    splash(p.x, p.z);
    SFX.wade(true);
  }
  return true;
}
function startExecute(e) {
  const p = G.player,
    a = Math.atan2(p.x - e.x, p.z - e.z);
  p.state = "execute";
  unveil(p);
  PAD.rumble("execute");
  p.t = 0;
  p.exT = e;
  p.exDone = false;
  // the Enforcer steps back and finishes with a sniper shot. Rooted feet stay
  // where they are (nearestStaggered keeps the target within reach). Among
  // blocks the step ends where the ground at the player's level does, or at a
  // block (groundReach)
  const back = e.r + (p.clsId === "enforcer" ? 4.5 : 1.0),
    to = groundReach(p, e.x + Math.sin(a) * back, e.z + Math.cos(a) * back);
  p.exX = p.root > 0 ? p.x : to.x;
  p.exZ = p.root > 0 ? p.z : to.z;
  p.iframe = 0.9;
  p.buf = null;
  e.dur = Math.max(e.dur, e.t + 1.0);
  ghost(p);
}
// Among blocks Blink ends on ground with room to stand: behind its target on
// that one's level, or along the stick on the player's own, crossing a gap if
// there is ground beyond it, short of any wall or block (height.md, "Classes'
// moves"). p.by is the height it ends at.
function startBlink(ix, iz, il) {
  const p = G.player,
    w = G.world,
    blk = w.blocks.length > 0;
  if (p.root > 0) return false;
  let e = p.lock;
  if (!e) {
    e = pickLock();
    if (e && Math.hypot(e.x - p.x, e.z - p.z) > 16) e = null;
  }
  // among blocks it goes only to a target in view, never through a block: a
  // lock out of view refuses (one picked is always in view)
  if (e && blk && !inSight(e)) {
    say("Not in sight", "bad", 0.8);
    return false;
  }
  let spot = null;
  if (e) {
    const lv = e.lv || 0;
    for (const off of [PI, PI - 0.9, PI + 0.9, PI - 1.6, PI + 1.6]) {
      const a = e.yaw + off,
        tx = e.x + Math.sin(a) * (e.r + 1.15),
        tz = e.z + Math.cos(a) * (e.r + 1.15);
      if (w.fieldAt(tx, tz) > 0.55 && (!blk || besideClear(e, tx, tz, lv))) {
        spot = [tx, tz, lv];
        break;
      }
    }
  }
  if (e && spot) {
    if (p.focus < 40) {
      say("Not enough focus", "bad", 0.8);
      return false;
    }
    p.focus -= 40;
    p.bT = e;
  } else if (e && blk && e === p.lock) {
    // a locked target with no room to stand by it: nothing, rather than a
    // blink elsewhere. One only picked for being in front is passed over
    say("No room there", "bad", 0.8);
    return false;
  } else {
    if (p.focus < 25) {
      say("Not enough focus", "bad", 0.8);
      return false;
    }
    const dx = il > 0 ? ix : Math.sin(p.yaw),
      dz = il > 0 ? iz : Math.cos(p.yaw);
    // the last spot to stand on; a gap is passed over, a wall or a block ends it
    let ok = 0;
    for (let d = 0.5; d <= 7.5; d += 0.5) {
      const x = p.x + dx * d,
        z = p.z + dz * d;
      if (w.fieldAt(x, z) <= 0.6) break;
      if (!blk) ok = d;
      else if (!bodyPasses(w, p.x, p.z, x, z, p.y)) break;
      else if (standAt(w, x, z, p.y, p.r)) ok = d;
    }
    if (ok < 2) return false;
    p.focus -= 25;
    spot = [p.x + dx * ok, p.z + dz * ok, p.y];
    p.bT = null;
    if (!p.lock) p.yaw = Math.atan2(dx, dz);
  }
  p.state = "blink";
  p.t = 0;
  p.bx = spot[0];
  p.bz = spot[1];
  p.by = spot[2];
  p.bDone = false;
  p.bHit = false;
  p.iframe = 0.5;
  p.buf = null;
  SFX.blink();
  ghost(p);
  sparks(p.x, feetY(p) + 1.1, p.z, 14, CYAN, 4, 0.5);
  return true;
}
// The hall plaque the player is at: within 2.6 m of its face and roughly in
// the camera's view, or null.
function plaqueAt() {
  const p = G.player;
  if (G.zone !== "hub" || !p) return null;
  for (const q of G.world.plaques) {
    if (Math.hypot(q.x - p.x, q.z - p.z) > 2.6) continue;
    if (Math.abs(angDiff(cam.yaw, Math.atan2(q.x - p.x, q.z - p.z))) < 1.2)
      return q;
  }
  return null;
}
// The lectern of the world, when the player is at it as at a plaque (the same
// 2.6 m and 1.2 rad of the camera's view), or null: the library's in the hall, the
// climbs' in the test world, in any world that has one. It is not a plaque: Interact
// there opens the book it names (ledgerOpen), the run ledger where it names none. Where a
// world has blocks the player must be at the level it stands on (its y, 0 if it has none), as
// at a doorway: a player far below the platform's edge is not at it.
function lecternAt() {
  const p = G.player,
    q = G.world.lectern;
  if (!p || !q) return null;
  if (Math.hypot(q.x - p.x, q.z - p.z) > 2.6) return null;
  if (G.world.blocks.length && !sameLevel(p.y, q.y || 0)) return null;
  return Math.abs(angDiff(cam.yaw, Math.atan2(q.x - p.x, q.z - p.z))) < 1.2 ? q : null;
}
// Opens the book of a lectern (its book: "climbs" is the Lava Tower's, none the run
// ledger), from play only (in co-op update runs under every screen): core sets the
// state, and the frame loop shows the screen, as for the gate's question.
function ledgerOpen(book) {
  if (G.state === "play") G.state = book === "climbs" ? "climbs" : "ledger";
}
// Inspecting a plaque. G.insp is { q, k, dir, syms, stick } or null: k runs
// 0 to 1 over 0.5 s while opening (dir 1) and back while closing (dir -1),
// and drives the camera and the card.
const INSPECT_T = 0.5;
// what a locked plaque says instead of the class name
const PLAQUE_TEXT = {
  enforcer: "The one who settles accounts",
  sapper: "The one who brings the roof down",
  riftwalker: "The one who is never where you left them",
};
// A code is a list of action names: fwd, back, left, right, dodge, heal and
// tool, entered with whatever they are bound to. Its hash is taken over the
// names joined by spaces. Only the hash ships; the codes themselves are kept
// out of the repo. codeText writes a code in an input's own notation.
const SHIPPED_CODES = {
  enforcer: { hash: "14ac1f9c18e2c", len: 10 },
  sapper: { hash: "b469f1954f03b", len: 10 },
  riftwalker: { hash: "d78746fe4dee0", len: 10 },
};
const PLAQUE_CODES = {};
function resetPlaqueCodes() {
  for (const k in PLAQUE_CODES) delete PLAQUE_CODES[k];
  for (const k in SHIPPED_CODES) PLAQUE_CODES[k] = { ...SHIPPED_CODES[k] };
}
resetPlaqueCodes();
// for tests: give a plaque a code of their own
function setPlaqueCode(id, syms) {
  const a = Array.isArray(syms) ? syms : syms.trim().split(/\s+/);
  PLAQUE_CODES[id] = { hash: codeHash(a.join(" ")), len: a.length };
}
// the input in use: "kb", "touch", or the pad family "xbox" or "ps"
function inputMode() {
  return PAD.active ? PAD.fam : TOUCH.on ? "touch" : "kb";
}
// One code symbol in an input's notation. Directions are the D-pad's arrows
// on a pad and by touch, the movement keys on a keyboard; the actions are
// their bound key, pad button or touch button.
const SYM_ARROW = { fwd: "↑", back: "↓", left: "←", right: "→" };
const SYM_TOUCH = { dodge: "DODGE", heal: "HEAL", tool: "TOOL" };
function symText(sym, mode) {
  if (mode === "kb") return keyName(BIND[sym]);
  if (SYM_ARROW[sym]) return SYM_ARROW[sym];
  if (mode === "touch") return SYM_TOUCH[sym] || sym;
  return padName(PAD_BIND[sym], mode);
}
function codeText(syms, mode = inputMode()) {
  return syms.map((s) => symText(s, mode));
}
// a 53-bit string hash (cyrb53), as hex
function codeHash(str) {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
// This update's new code symbols, in order. The actions are read first, so a
// key that Interact shares with one of them enters the symbol. Only presses
// count, so a key held as the plaque opened adds nothing, and the left stick
// counts once per push.
function readSyms() {
  const out = [],
    i = G.insp;
  // the D-pad first and raw, so an action bound to it still enters its
  // direction; Interact's own button is left to close the plaque
  for (const [c, sy] of [
    ["P:12", "fwd"],
    ["P:13", "back"],
    ["P:14", "left"],
    ["P:15", "right"],
  ])
    if (c !== PAD_BIND.interact && tap(c)) out.push(sy);
  for (const a of ["dodge", "heal", "tool"]) if (hit(a)) out.push(a);
  for (const a of ["fwd", "back", "left", "right"]) if (hit(a)) out.push(a);
  const m = PAD.move;
  if (i && m.mag < 0.2) i.stick = false;
  else if (i && !i.stick && m.mag > 0.5) {
    i.stick = true;
    out.push(
      Math.abs(m.x) > Math.abs(m.y) ? (m.x > 0 ? "right" : "left") : m.y > 0 ? "fwd" : "back",
    );
  }
  return out;
}
function openPlaque(q) {
  const p = G.player;
  p.state = "inspect";
  p.vx = p.vz = 0;
  p.sprint = false;
  p.buf = null;
  p.jumpT = 0;
  p.lock = null;
  // a stick already pushed must come back to rest before it counts
  G.insp = { q, k: 0, dir: 1, syms: [], stick: PAD.move.mag >= 0.2 };
  SFX.whoosh(false);
}
// now skips the ease, for leaving play
function closePlaque(now) {
  const p = G.player;
  if (!G.insp) return;
  if (now) {
    G.insp = null;
    if (p && p.state === "inspect") p.state = "free";
  } else G.insp.dir = -1;
}
function inspectUpdate(dt) {
  const p = G.player,
    i = G.insp;
  p.vx = p.vz = 0;
  p.speed = p.dspeed = 0;
  if (!i) {
    p.state = "free";
    return;
  }
  i.k = clamp(i.k + (i.dir * dt) / INSPECT_T, 0, 1);
  if (i.dir < 0) {
    if (i.k <= 0) closePlaque(true);
    return;
  }
  // a live plaque whose class is still locked takes its code, but not during
  // a co-op run, where it can only be read
  const id = i.q.cls,
    code = !NET && id && !classOpen(id) && PLAQUE_CODES[id];
  for (const sy of readSyms()) {
    if (!code) continue;
    i.syms.push(sy);
    if (i.syms.length > 10) i.syms.shift();
    if (
      i.syms.length >= code.len &&
      codeHash(i.syms.slice(-code.len).join(" ")) === code.hash
    ) {
      unlockClass(id);
      i.flare = true;
      SFX.unlock();
      say(CLASSES[id].name.toUpperCase() + " UNLOCKED", "crit", 2.5);
      say("Choose it from the class picker", "good", 2.5);
      break;
    }
  }
  if (hit("interact")) i.dir = -1;
}
// The grapple's target: the locked enemy, or the one the camera points at,
// within 14 m and in sight.
function grappleTarget() {
  const p = G.player,
    w = G.world,
    ok = (e) =>
      e &&
      !e.dead &&
      e.state !== "fall" &&
      !e.hidden &&
      !e.aloft &&
      Math.hypot(e.x - p.x, e.z - p.z) <= 14 &&
      inSight(e);
  if (p.lock) return ok(p.lock) ? p.lock : null;
  const a = aimRanged();
  let best = null,
    bd = 0.3;
  for (const e of G.enemies) {
    if (!ok(e)) continue;
    const d = Math.abs(angDiff(a, Math.atan2(e.x - p.x, e.z - p.z)));
    if (d <= bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
// light enemies come to the Enforcer; heavy ones, the boss and the pinned
// dummy pull the Enforcer to them
function grappleLight(e) {
  return !e.def.boss && !e.def.dummy && !bound(e) && e.def.poise === 0;
}
function startGrapple() {
  const p = G.player;
  if (p.root > 0) return false;
  const e = grappleTarget();
  if (!e) {
    say("No target", "bad", 0.8);
    return false;
  }
  const a = Math.atan2(e.x - p.x, e.z - p.z),
    gap = e.r + 1.2,
    light = grappleLight(e),
    // pulled to a heavy one: by it, on its level, where there is room (reelTo)
    to = light ? null : reelTo(e, a, gap);
  if (!light && !to) {
    say("No room there", "bad", 0.8);
    return false;
  }
  p.yaw = a;
  p.gT = e;
  SFX.hook();
  if (light) {
    // pulled toward the Enforcer, as far as its own level reaches that way
    const to = levelReach(e, p.x + Math.sin(a) * gap, p.z + Math.cos(a) * gap);
    e.yank = {
      tx: to.x,
      tz: to.z,
      t: 0.25,
    };
    p.throwT = 0.3;
    p.gLine = 0.3;
  } else {
    p.state = "grapple";
    p.t = 0;
    p.gx = to.x;
    p.gz = to.z;
    p.gy = to.y;
    p.g0 = { x: p.x, y: p.y, z: p.z };
    p.buf = null;
    p.gLine = 0.35;
    if (!e.def.dummy && !e.def.boss && e.state !== "stagger") {
      e.state = "hit";
      e.t = 0;
      e.hitT = 0.85;
      e.token = false;
    }
  }
  return true;
}
function useSpecial(ix, iz, il) {
  const p = G.player,
    sp = p.cls.special,
    w = G.world;
  if (sp.id === "blink") return startBlink(ix, iz, il);
  if (sp.id === "ward" && G.ward) {
    say("The guardian is already here", "bad", 0.8);
    return false;
  }
  if (p.focus < sp.cost) {
    say("Not enough focus", "bad", 0.8);
    return false;
  }
  ++G.atkN;
  if (sp.id === "berserk") {
    p.buff = "berserk";
    p.buffT = 8;
    SFX.roar();
    sparks(p.x, feetY(p) + 1.2, p.z, 30, ORANGE, 7, 0.6);
    G.shake = 0.6;
    say("BERSERK", "crit", 1);
  } else if (sp.id === "fortress") {
    p.buff = "fortress";
    p.buffT = 6;
    SFX.shrine();
    SFX.parry();
    sparks(p.x, feetY(p) + 1.2, p.z, 30, GOLD, 6, 0.6);
    say("FORTRESS", "good", 1);
  } else if (sp.id === "meteor") {
    // tg, the enemy it falls on, if any: it goes off on that one's level
    let tx, tz, tg = null;
    if (p.lock) {
      tx = p.lock.x;
      tz = p.lock.z;
      tg = p.lock;
    } else {
      const a = aimRanged();
      let ok = 2;
      for (let d = 2; d <= 11; d += 0.5) {
        if (w.fieldAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d) > 0.3)
          ok = d;
        else break;
      }
      let best = null,
        bd = 1e9;
      for (const e of G.enemies) {
        if (e.dead || e.state === "fall" || e.hidden || e.aloft) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (
          d < 30 &&
          Math.abs(angDiff(a, Math.atan2(e.x - p.x, e.z - p.z))) < 0.2 &&
          d < bd &&
          inSight(e)
        ) {
          bd = d;
          best = e;
        }
      }
      if (best) {
        tx = best.x;
        tz = best.z;
        tg = best;
      } else {
        tx = p.x + Math.sin(a) * ok;
        tz = p.z + Math.cos(a) * ok;
      }
      p.yaw = a;
    }
    const lv = tg ? tg.lv || 0 : layY(tx, tz);
    G.rings.push({
      x: tx,
      y: lv,
      z: tz,
      r: 5.5,
      t: 0,
      dur: 0.9,
      kind: "warn",
      c: VIOLET,
    });
    G.pending.push({
      t: 0.9,
      x: tx,
      z: tz,
      r: 5.5,
      dmg: 75,
      post: 60,
      c: VIOLET,
      lv,
      beam: true,
    });
    SFX.tele(true);
    p.throwT = 0.5;
    say("STARFALL", "good", 1);
  } else if (sp.id === "cavein") {
    // thrown at the lock target or along the camera, short of any wall
    const a = p.lock ? Math.atan2(p.lock.x - p.x, p.lock.z - p.z) : cam.yaw,
      far = p.lock
        ? Math.min(CAVEIN.range, Math.hypot(p.lock.x - p.x, p.lock.z - p.z))
        : 9;
    let ok = 0.5;
    for (let d = 0.5; d <= far; d += 0.25) {
      if (w.fieldAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d) > 0.3) ok = d;
      else break;
    }
    const x = p.x + Math.sin(a) * ok,
      z = p.z + Math.cos(a) * ok;
    p.yaw = a;
    p.throwT = 0.4;
    SFX.whoosh(true);
    startCaveIn(x, z, aimLay(x, z));
  } else if (sp.id === "drop") {
    // the floor opens at the lock target or along the camera, short of walls
    const a = p.lock ? Math.atan2(p.lock.x - p.x, p.lock.z - p.z) : cam.yaw,
      far = p.lock
        ? Math.min(CAVEIN.range, Math.hypot(p.lock.x - p.x, p.lock.z - p.z))
        : 9;
    let ok = 0.5;
    for (let d = 0.5; d <= far; d += 0.25) {
      if (w.fieldAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d) > 0.3) ok = d;
      else break;
    }
    const x = p.x + Math.sin(a) * ok,
      z = p.z + Math.cos(a) * ok;
    p.yaw = a;
    p.throwT = 0.3;
    startDrop(x, z, aimLay(x, z));
  } else if (sp.id === "grapple") {
    if (!startGrapple()) return false;
  } else if (sp.id === "ward") {
    // it leaves the healer as they were: no pose, no move, Stillness kept
    G.ward = { t: HEALER.wardT, cd: 0, first: 0, x: p.x, z: p.z, y: HEALER.wardY, aim: null, dash: 0 };
    wardPlace(G.ward, p);
    SFX.shrine();
    sparks(G.ward.x, feetY(p) + 1.4, G.ward.z, 24, wardPale(p.cls.col), 4, 0.7);
    say("GUARDIAN", "good", 1);
  } else if (sp.id === "volley") {
    const a = aimRanged();
    p.yaw = a;
    for (let i = -3; i <= 3; i++)
      fire(
        { speed: 48, dmg: 15, post: 12, kind: "arrow", pierce: true },
        a + i * 0.13,
      );
    SFX.whoosh(true);
    SFX.knife();
    p.throwT = 0.3;
    G.shake = 0.3;
  }
  p.focus -= sp.cost;
  return true;
}
// Lays a Mend on the player record `t` (G.player now, a partner's record in
// stage 2): a heal of `HEALER.mendShare` of full health, or with `full` all
// that is missing, spread over `mendT` seconds, and the same seconds of
// `mendCut` off every hit. A Mend on a target already mending keeps the larger
// of the two heals still to come and restarts the clock, so two never add.
function mendLand(t, full) {
  const heal = full ? t.maxHp - t.hp : t.maxHp * HEALER.mendShare,
    old = t.mend ? t.mend.left * t.mend.rate : 0,
    best = Math.max(heal, old);
  t.mend = { left: HEALER.mendT, rate: best / HEALER.mendT };
}
// One step of a Mend on `t`: heals `rate * dt` (never past full, and never
// lowering a health already above it) and ends it.
function mendStep(t, dt) {
  const m = t.mend;
  if (!m) return;
  const d = Math.min(dt, m.left);
  t.hp = Math.max(t.hp, Math.min(t.maxHp, t.hp + m.rate * d));
  m.left -= d;
  if (m.left <= 0) t.mend = null;
}
// ---- the Healer's Stillness ----
// p.veil while hidden, p.stillT the seconds still so far, p.veilK how far the
// figure has faded (0 to 1 over HEALER.fadeT, drawing only). Standing still
// is no move input in one of these states: reading Mend, healing, or
// free (which calling the guardian leaves the player in). Turning, the
// camera, the lock and a shove are not move input. Neither is the move input
// of a step that reads Mend (`read`): the read is rooted, so it only turns.
const STILL_KEEP = { free: 1, mend: 1, heal: 1 };
// One step of it for a class with `still`: il is the move input's length and
// read whether this step began or ended in the Mend's read.
function stillUpdate(p, dt, il, read) {
  if ((il > 0 && !read) || !STILL_KEEP[p.state]) {
    unveil(p);
    return;
  }
  p.stillT = Math.min(HEALER.stillT, p.stillT + dt);
  if (p.stillT >= HEALER.stillT) p.veil = true;
}
// Shows the healer and starts the count again from the next still moment.
function unveil(p) {
  p.veil = false;
  p.stillT = 0;
}
// True when e cannot find player p: the Healer is hidden and e is neither
// a boss nor in the boss's fight (e.inArena), which always know. p is the
// one player, or on the co-op host the enemy's target (as points G.player
// at it for the enemy's step); the host passes a proxy outside a step.
function unseen(e, p = G.player) {
  return !!p.veil && !e.def.boss && !e.inArena;
}
// ---- the Healer's guardian spirit ----
// G.ward while one is out: { t, cd, first, x, z, y, aim, dash }. t is the
// seconds left, cd until its next plain strike, first until its next first
// strike; x, z, y where it is drawn, at the healer's right shoulder or out on
// a strike's dash; aim the enemy it last struck and dash how far into that
// strike (0 to 1, back home at 1). Each strike lands at once, as it leaves the
// shoulder, so a first strike stops a wind-up in the step it is seen; the
// dash out and back is for the eye.
function wardUpdate(dt) {
  const W = G.ward,
    p = G.player;
  W.t -= dt;
  if (W.t <= 0) {
    G.ward = null;
    return;
  }
  W.cd = Math.max(0, W.cd - dt);
  W.first = Math.max(0, W.first - dt);
  if (W.aim && (W.dash += dt / HEALER.wardDash) >= 1) {
    W.aim = null;
    W.dash = 0;
  }
  wardPlace(W, p);
  const f = wardFirst();
  if (f) {
    W.first = HEALER.firstCD;
    wardStrike(f, !f.def.boss);
    return;
  }
  // veiled, it only strikes first: it does not go hunting
  if (W.cd > 0 || p.veil) return;
  const e = wardTarget();
  if (e) wardStrike(e, false);
}
// Where the guardian is drawn: at the healer's right shoulder, or on the way
// out to its target and back (out over the first 30% of the dash).
function wardPlace(W, p) {
  const h = wardHome(p),
    hx = h.x,
    hz = h.z;
  W.x = hx;
  W.z = hz;
  if (!W.aim) return;
  const a = W.aim,
    dx = a.x - hx,
    dz = a.z - hz,
    d = Math.hypot(dx, dz) || 1,
    reach = Math.max(0, d - a.r - 0.35),
    k = W.dash < 0.3 ? smooth(W.dash / 0.3) : 1 - smooth((W.dash - 0.3) / 0.7);
  W.x = hx + (dx / d) * reach * k;
  W.z = hz + (dz / d) * reach * k;
}
// its spot at the healer's right shoulder
function wardHome(p) {
  return { x: p.x - Math.cos(p.yaw) * HEALER.wardSide, z: p.z + Math.sin(p.yaw) * HEALER.wardSide };
}
function wardStrike(e, cancel) {
  const W = G.ward;
  W.cd = HEALER.wardEvery;
  // its hit comes from the shoulder it leaves, not from where it is drawn
  // (which may still be out on the last strike's dash)
  const h = wardHome(G.player),
    fx = h.x,
    fz = h.z;
  W.aim = e;
  W.dash = 0;
  hitEnemy(e, HEALER.wardDmg, HEALER.wardPost, { src: "ward", ward: true, fx, fz, cancel });
}
// What the guardian may strike: what any new way of hitting skips, it skips
function wardCan(e) {
  return !e.dead && e.state !== "fall" && !e.hidden && !e.aloft && !e.safe;
}
// and only what the healer can see: it never strikes, or wakes, what is behind
// rock or a block (inSight). Asked last, after the cheaper tests and the reach.
function wardSees(e) {
  return inSight(e);
}
// Its plain target: the lock within wardLock of the healer, else the enemy
// the player last hit within wardLock, else the nearest hunter within
// wardNear; each in the healer's sight (wardSees).
function wardTarget() {
  const p = G.player,
    near = (e, r) => e && wardCan(e) && Math.hypot(e.x - p.x, e.z - p.z) <= r && wardSees(e);
  if (near(p.lock, HEALER.wardLock)) return p.lock;
  if (near(p.lastHit, HEALER.wardLock)) return p.lastHit;
  let b = null,
    bd = HEALER.wardNear;
  for (const e of G.enemies)
    if (e.aware && wardCan(e)) {
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d <= bd && wardSees(e)) {
        bd = d;
        b = e;
      }
    }
  return b;
}
// The one enemy it strikes first this step, once its cooldown is clear: the
// nearest within firstR and in sight in the wind-up of anything but a shot or
// a volley, or holding the healer.
function wardFirst() {
  const p = G.player;
  if (G.ward.first > 0) return null;
  let b = null,
    bd = HEALER.firstR;
  for (const e of G.enemies) {
    if (!wardCan(e)) continue;
    const wind = e.state === "wind" && e.atk && e.atk.kind !== "shot" && e.atk.kind !== "volley",
      hold = e.state === "hold" && p.hold && p.hold.by === e;
    if (!wind && !hold) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d <= bd && wardSees(e)) {
      bd = d;
      b = e;
    }
  }
  return b;
}
// the guardian's light: the class colour washed pale
function wardPale(c) {
  return [0.55 + 0.45 * c[0], 0.55 + 0.45 * c[1], 0.55 + 0.45 * c[2]];
}
function useTool(ix, iz, il) {
  const p = G.player,
    id = p.cls.tool.id;
  if (p.tool <= 0 || p.toolCD > 0) return false;
  // the tools that dash: not on rooted feet
  if (p.root > 0 && (id === "rush" || id === "leap")) return false;
  ++G.atkN;
  if (id === "rush") {
    if (!startMove("trush", il > 0 ? Math.atan2(ix, iz) : p.yaw))
      return false;
    SFX.dodge();
    ghost(p);
  } else if (id === "knife") {
    const a = p.lock ? Math.atan2(p.lock.x - p.x, p.lock.z - p.z) : aimRanged();
    p.yaw = a;
    p.throwT = 0.2;
    fire({ speed: 32, dmg: 14, post: 14, kind: "knife", life: 1.1 }, a);
    SFX.knife();
  } else if (id === "rend") {
    const a = aimYaw(il > 0 ? Math.atan2(ix, iz) : p.yaw, 13, 0.8);
    p.yaw = a;
    p.throwT = 0.3;
    fire(
      {
        speed: 20,
        dmg: 20,
        post: 24,
        kind: "wave",
        pierce: true,
        rad: 0.9,
        life: 0.75,
        heavy: true,
        y: 0.5,
      },
      a,
    );
    SFX.whoosh(true);
    G.shake = 0.3;
  } else if (id === "nova") {
    p.throwT = 0.35;
    p.iframe = Math.max(p.iframe, 0.25);
    explode(p.x, p.z, 5, 12, 32, VIOLET, feetY(p));
  } else if (id === "sticky") {
    const a = p.lock ? Math.atan2(p.lock.x - p.x, p.lock.z - p.z) : aimRanged();
    p.yaw = a;
    p.throwT = 0.25;
    fire({ speed: 22, dmg: 0, post: 0, kind: "sticky", life: 0.9 }, a);
    SFX.knife();
  } else if (id === "rift") {
    // along the camera, the furthest spot with room, from near to far. Among
    // blocks, the furthest the player could stand on at their level, over a
    // gap if there is ground beyond it, short of any block in the way
    const a = cam.yaw,
      w = G.world,
      blk = w.blocks.length > 0;
    let ok = 0;
    for (let d = RIFT.near; d <= RIFT.far + 1e-6; d += 0.25) {
      const x = p.x + Math.sin(a) * d,
        z = p.z + Math.cos(a) * d;
      if (w.fieldAt(x, z) < RIFT.room) break;
      if (!blk) ok = d;
      else if (!bodyPasses(w, p.x, p.z, x, z, p.y)) break;
      else if (standAt(w, x, z, p.y, p.r)) ok = d;
    }
    const r = ok
      ? openRift(p.x + Math.sin(a) * ok, p.z + Math.cos(a) * ok, a + PI, blk ? p.y : undefined)
      : "room";
    if (typeof r === "string") {
      say(
        r === "close" ? "Too close to the other rift" : "No room for a rift",
        "bad",
        0.8,
      );
      return false;
    }
    p.yaw = a;
    p.throwT = 0.25;
  } else if (id === "mine") {
    plantMine(p.x, p.z, feetY(p));
    p.throwT = 0.3;
    SFX.mine();
  } else if (id === "leap") {
    const a = aimRanged();
    p.yaw = a;
    fire({ speed: 46, dmg: 18, post: 20, kind: "arrow", heavy: true }, a);
    SFX.knife();
    startDodge(-Math.sin(a), -Math.cos(a), 1, true);
    p.dEdge = Infinity;
    p.iframe = 0.36;
  } else if (id === "mend") {
    // a read from the book, rooted; the charge goes when it lands (playerUpdate)
    p.state = "mend";
    p.t = 0;
    p.vx = p.vz = 0;
    p.toolCD = 0.35;
    return true;
  }
  p.tool--;
  p.toolCD = 0.35;
  return true;
}
// The slash a melee move leaves as it lands: a straight thrust, a cut out of
// a small tear beside its target, or an arc (two for a double). A co-op run
// draws the other player's swings with it too, from their move and timing.
function swingArcs(p, m) {
  const c = p.cls;
  if (m.lance)
    G.arcs.push({
      lance: true,
      x: p.x,
      y: feetY(p) + 1.2,
      z: p.z,
      yaw: p.yaw,
      len: m.range + 0.3,
      t: 0,
      dur: 0.2,
      c: c.col,
      wd: m.anim === "bash" ? 0.7 : 0.26,
    });
  else if (m.reach) {
    // the cut comes out of a small tear 1.4 m short of the target, to
    // one side
    const e = G.enemies.find(
        (e) =>
          !e.dead &&
          !e.hidden &&
          !e.aloft &&
          blowReaches(e) &&
          Math.hypot(e.x - p.x, e.z - p.z) < m.range + e.r &&
          Math.abs(angDiff(p.yaw, Math.atan2(e.x - p.x, e.z - p.z))) <
            m.arc / 2 + 0.2 &&
          blowOpen(e),
      ),
      d = e ? Math.max(0.8, Math.hypot(e.x - p.x, e.z - p.z) - 1.4) : 2,
      sx = -Math.cos(p.yaw) * 0.5 * m.dir,
      sz = Math.sin(p.yaw) * 0.5 * m.dir;
    G.arcs.push({
      x: p.x + Math.sin(p.yaw) * d + sx,
      y: feetY(p) + 1.2,
      z: p.z + Math.cos(p.yaw) * d + sz,
      yaw: p.yaw,
      tilt: m.tilt,
      r0: 0.2,
      r1: 1.6,
      a0: 1.25 * m.dir,
      a1: -1.25 * m.dir,
      t: 0,
      dur: 0.24,
      c: c.col,
      tear: true,
    });
  } else {
    const wd = m.wide || 1;
    G.arcs.push({
      x: p.x,
      y: feetY(p) + 1.2,
      z: p.z,
      yaw: p.yaw,
      tilt: m.tilt,
      r0: 0.9,
      r1: m.range - 0.1,
      a0: m.arc >= TAU ? 0 : 1.25 * m.dir * (m.tilt > 1.2 ? 1.5 : 1),
      a1: m.arc >= TAU ? TAU : -1.25 * m.dir * (m.tilt > 1.2 ? 0.2 : 1),
      t: 0,
      dur: 0.2 * wd,
      c: c.col,
    });
    if (m.dbl)
      G.arcs.push({
        x: p.x,
        y: feetY(p) + 1.2,
        z: p.z,
        yaw: p.yaw,
        tilt: -m.tilt,
        r0: 0.9,
        r1: m.range - 0.1,
        a0: -1.25,
        a1: 1.25,
        t: 0,
        dur: 0.2,
        c: c.col,
      });
  }
}
// The move asked for now, by touch, a controller's stick or the keys, the first of
// them in use: f forward and s to the right of the camera, both 0 with none, and im
// how far the stick is pushed (1 for the keys)
function moveInput() {
  for (const { move: m } of [TOUCH, PAD]) if (m.mag > 0) return { f: m.y, s: m.x, im: m.mag };
  return {
    f: (held("fwd") ? 1 : 0) - (held("back") ? 1 : 0),
    s: (held("right") ? 1 : 0) - (held("left") ? 1 : 0),
    im: 1,
  };
}
// Whether a move is asked for at all
function moveAsked() {
  const { f, s } = moveInput();
  return !!(f || s);
}
function playerUpdate(dt) {
  const p = G.player,
    w = G.world,
    c = p.cls;
  rideStep(p);
  lookStep(p, dt);
  p.flash = Math.max(0, p.flash - dt * 5);
  if (p.noise > 0) p.noise -= dt;
  if (p.runMem.t > 0) p.runMem.t -= dt;
  if (p.ledgeCD > 0) p.ledgeCD -= dt;
  if (p.ropeCD > 0) p.ropeCD -= dt;
  p.toolCD -= dt;
  p.parryCD -= dt;
  p.restCD -= dt;
  // the Healer's counter: a window after a parry, spent by the next swing, and
  // over when that attack is
  if (p.counterT > 0) p.counterT = Math.max(0, p.counterT - dt);
  if (p.state !== "attack") p.countering = false;
  if (p.shieldFx > 0) p.shieldFx = Math.max(0, p.shieldFx - dt / 0.3);
  // Stillness ends in any state it does not keep (a hold, death, a close-up),
  // and the figure fades in and out over fadeT
  if (p.veil && !STILL_KEEP[p.state]) unveil(p);
  p.veilK = p.veil ? Math.min(1, p.veilK + dt / HEALER.fadeT) : Math.max(0, p.veilK - dt / HEALER.fadeT);
  if (G.zone === "hub") {
    // the hall is for practice: focus and tool charges come back on their own
    p.focus = Math.min(100, p.focus + 25 * dt);
    p.refillT += dt;
    if (p.refillT >= 1.5) {
      p.refillT = 0;
      p.tool = Math.min(c.tool.max, p.tool + 1);
    }
  }
  if (p.throwT > 0) p.throwT -= dt;
  if (p.gLine > 0) p.gLine -= dt;
  rootStep(p, dt);
  if (p.state === "dead") {
    p.t += dt;
    fallStep(p, dt);
    return;
  }
  // a landed Mend runs on whatever the player is doing, a hold or a close-up too
  mendStep(p, dt);
  // a press of Jump is dropped in these, or it could jump as they end
  if (p.state === "inspect" || p.state === "held") {
    hit("jump");
    p.jumpT = 0;
  }
  if (p.state === "inspect") {
    inspectUpdate(dt);
    fallStep(p, dt);
    return;
  }
  if (p.state === "held") {
    heldUpdate(dt);
    fallStep(p, dt);
    return;
  }
  toAir(p);
  // a close-up lasts only while the player is in it: whatever moved them out
  // (a hit, a bomb going off) puts the camera back at once
  if (G.insp) closePlaque(true);
  p.iframe = Math.max(0, p.iframe - dt);
  if (p.pdT > 0) p.pdT = Math.max(0, p.pdT - dt);
  // out of a guard break by any way: the bar left at half, not full
  if (p.postBroke && p.state !== "gbreak") {
    p.postBroke = false;
    p.posture = p.maxPosture * POSTURE.after;
    p.postDelay = POSTURE.delay;
  }
  if (p.buff) {
    p.buffT -= dt;
    if (p.buffT <= 0) p.buff = null;
    else if (Math.random() < dt * 14)
      sparks(
        p.x,
        feetY(p) + 0.4 + Math.random() * 1.2,
        p.z,
        1,
        p.buff === "berserk" ? ORANGE : GOLD,
        1.5,
        0.5,
        0.09,
      );
  }
  if (c.focusRegen) p.focus = Math.min(100, p.focus + c.focusRegen * dt);
  // input. One who came into the tower with the move held has none until it is let go
  const { f, s, im } = G.climb && G.climb.came ? { f: 0, s: 0, im: 1 } : moveInput();
  const fx = Math.sin(cam.yaw),
    fz = Math.cos(cam.yaw);
  let ix = fx * f - fz * s,
    iz = fz * f + fx * s,
    il = Math.hypot(ix, iz);
  const wasMend = p.state === "mend";
  if (il > 0) {
    ix /= il;
    iz /= il;
  }
  // rooted (rootPlayer): the move is nothing, so no walk, sprint, dash or
  // dodge's way, but the raw input (tx, tz, tl) still turns the player
  const tx = ix,
    tz = iz,
    tl = il;
  if (p.root > 0) ix = iz = il = 0;
  // at a plaque, Interact opens it and takes the press, even from an action
  // that shares the key; at a lectern, with no plaque in reach, it opens its book
  if (p.state === "free") {
    const q = plaqueAt(),
      book = q ? null : lecternAt();
    if (q && hit("interact")) {
      openPlaque(q);
      return;
    }
    if (book && hit("interact")) {
      // a jump pressed with it does not start under the book, nor as it closes
      hit("jump");
      p.jumpT = 0;
      ledgerOpen(book.book);
      return;
    }
  }
  let act = null;
  if (hit("light")) act = "light";
  if (hit("heavy")) act = "heavy";
  if (hit("dodge")) act = "dodge";
  // in the Lava Tower a press of the tool or the ability is taken and dropped
  const kit = !noKit();
  if (hit("tool") && kit) act = "tool";
  if (hit("heal")) act = "heal";
  if (hit("special") && kit) act = "special";
  if (hit("lock")) {
    p.lock = p.lock ? null : pickLock();
    if (!p.lock) cam.pitch = Math.min(cam.pitch, 0.5);
  }
  if (mouse.wheel && p.lock) {
    const n = pickLock(p.lock);
    if (n) p.lock = n;
  }
  mouse.wheel = 0;
  if (
    p.lock &&
    (p.lock.dead ||
      p.lock.hidden ||
      p.lock.aloft ||
      Math.hypot(p.lock.x - p.x, p.lock.z - p.z) > (c.ranged ? 42 : 30))
  )
    p.lock = null;
  const guardPress = hit("guard"),
    guardHeld = held("guard");
  // of a jump and another press both waiting, the later one counts
  if (act) {
    p.buf = act;
    p.bufT = 0.3;
    p.jumpT = 0;
  }
  if (jumpOn() && hit("jump")) jumpPress(p);
  if (p.buf) {
    p.bufT -= dt;
    if (p.bufT <= 0) p.buf = null;
  }
  const lockYaw = p.lock ? Math.atan2(p.lock.x - p.x, p.lock.z - p.z) : null;
  const inYaw = () => (tl > 0 ? Math.atan2(tx, tz) : p.yaw);
  // p.sprint is cleared each update before a buffered attack is read, so a
  // running start is judged from the update before
  const wasSprint = p.sprint;
  const doAct = (a) => {
    // in the air a press waits for the ground
    if (p.air) return false;
    if (a === "light") {
      const e = nearestStaggered();
      if (e) {
        startExecute(e);
        return true;
      }
      const ok = startMove(
        wasSprint && p.dspeed > c.run * 0.8 ? c.dash : c.chain,
        inYaw(),
      );
      if (ok && c.counter && p.counterT > 0) {
        p.countering = true;
        p.counterT = 0;
      }
      return ok;
    }
    if (a === "heavy") return startMove(c.heavy, inYaw());
    if (a === "dodge") return startDodge(ix, iz, il);
    if (a === "tool") {
      p.buf = null;
      return useTool(ix, iz, il);
    }
    if (a === "heal") {
      p.buf = null;
      if (p.heals > 0 && p.hp < p.maxHp) {
        p.state = "heal";
        p.t = 0;
        p.healed = false;
        return true;
      }
      return false;
    }
    if (a === "special") {
      p.buf = null;
      return useSpecial(ix, iz, il);
    }
    return false;
  };
  const startGuard = () => {
    p.state = "guard";
    p.guardT = 0;
    p.parryWin = p.parryCD > 0 ? c.parry * 0.5 : c.parry;
    p.parryCD = 0.55;
  };
  let mvx = 0,
    mvz = 0;
  p.sprint = false;
  if (p.jumpT > 0 && !(jumpOn() && tryJump(p, dt)) && !p.air) p.jumpT -= dt;
  switch (p.state) {
    case "air": {
      p.t += dt;
      [mvx, mvz] = airSteer(p, ix, iz, il > 0 ? im : 0, dt);
      if (p.lock && p.topV <= c.walk) p.yaw = dampAng(p.yaw, lockYaw, 16, dt);
      else if (tl > 0) p.yaw = dampAng(p.yaw, Math.atan2(tx, tz), 14, dt);
      break;
    }
    case "hang":
    case "climb": {
      hangUpdate(p, dt, ix, iz);
      // let go: the fall begins in this step
      if (p.air && !p.hang) {
        mvx = p.vx;
        mvz = p.vz;
      }
      break;
    }
    case "wall":
    case "rope": {
      airMoveStep(p, dt, ix, iz);
      // let go: the flight begins in this step, at the move's speed
      if (p.air && !airMoveHeld(p)) {
        mvx = p.vx;
        mvz = p.vz;
      }
      break;
    }
    case "free": {
      if (guardPress || guardHeld) {
        startGuard();
        break;
      }
      if (p.buf && doAct(p.buf)) break;
      // a pad stick sprints from the latch, and only at a hard push
      const padMove = TOUCH.move.mag === 0 && PAD.move.mag > 0,
        run = padMove ? PAD.sprint && PAD.move.mag >= 0.6 : held("sprint");
      p.sprint = run && il > 0;
      const sp = p.sprint ? c.run : (p.lock ? c.walk * 0.88 : c.walk) * im;
      p.vx = damp(p.vx, ix * sp, 14, dt);
      p.vz = damp(p.vz, iz * sp, 14, dt);
      mvx = p.vx;
      mvz = p.vz;
      if (p.lock && !p.sprint) p.yaw = dampAng(p.yaw, lockYaw, 16, dt);
      else if (tl > 0) p.yaw = dampAng(p.yaw, Math.atan2(tx, tz), 14, dt);
      break;
    }
    case "guard": {
      p.guardT += dt;
      if (
        p.buf === "dodge" ||
        p.buf === "light" ||
        p.buf === "heavy" ||
        p.buf === "special" ||
        p.buf === "tool"
      ) {
        if (doAct(p.buf)) break;
      }
      if (guardPress) {
        p.guardT = 0;
        p.parryWin = c.parry * 0.5;
        p.parryCD = 0.55;
      }
      if (!guardHeld && p.guardT >= 0.22) {
        p.state = "free";
        break;
      }
      p.vx = damp(p.vx, ix * 2.4, 14, dt);
      p.vz = damp(p.vz, iz * 2.4, 14, dt);
      mvx = p.vx;
      mvz = p.vz;
      p.yaw = dampAng(p.yaw, p.lock ? lockYaw : cam.yaw, 16, dt);
      break;
    }
    case "attack": {
      const m = MOVES[p.move];
      p.t += dt;
      const t = p.t;
      if (m.proj) {
        if (t < m.wind) p.aim = aimRanged();
      } else if (p.lock) p.aim = lockYaw;
      if (t < m.wind + m.act * 0.5) p.yaw = dampAng(p.yaw, p.aim, 24, dt);
      if (m.proj && m.lunge && t < m.wind + m.act) {
        const v = m.lunge / (m.wind + m.act);
        p.vx = Math.sin(p.yaw) * v;
        p.vz = Math.cos(p.yaw) * v;
        mvx = p.vx;
        mvz = p.vz;
      } else if (m.proj) {
        p.vx = damp(p.vx, ix * c.walk * 0.55, 12, dt);
        p.vz = damp(p.vz, iz * c.walk * 0.55, 12, dt);
        mvx = p.vx;
        mvz = p.vz;
      } else {
        if (t > m.wind * 0.4 && t < m.wind + m.act) {
          let blocked = false;
          const hx = Math.sin(p.yaw),
            hz = Math.cos(p.yaw);
          for (const e of G.enemies) {
            if (e.dead || e.state === "fall" || e.hidden || e.aloft || !bodiesMeet(e)) continue;
            const dx = e.x - p.x,
              dz = e.z - p.z,
              d = Math.hypot(dx, dz);
            if (d < e.r + p.r + 0.75 && dx * hx + dz * hz > 0) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            const v = m.lunge / (m.wind * 0.6 + m.act);
            mvx = hx * v;
            mvz = hz * v;
          }
        }
        p.vx = mvx;
        p.vz = mvz;
      }
      if (t >= m.wind && !p.arcDone) {
        p.arcDone = true;
        SFX.whoosh(m.heavy);
        if (m.blast) {
          const b = m.blast;
          const d = blastAhead(p, b.d);
          explode(
            p.x + Math.sin(p.yaw) * d,
            p.z + Math.cos(p.yaw) * d,
            b.r,
            b.dmg,
            b.post,
            c.col,
            feetY(p),
          );
          SFX.thud(true);
        } else if (m.proj) {
          p.yaw = p.aim;
          const n = m.proj.pellets || 1;
          for (let i = 0; i < n; i++)
            fire(m.proj, p.aim + (i - (n - 1) / 2) * (m.proj.spread || 0));
          if (m.proj.kind === "arrow") SFX.knife();
          else if (m.proj.kind === "pellet") SFX.shotgun();
          else if (m.proj.kind === "bullet") SFX.gun(m.proj.heavy);
          else SFX.shot();
        } else swingArcs(p, m);
      }
      if (
        !m.proj &&
        !m.blast &&
        t >= m.wind &&
        t < m.wind + m.act + 0.03
      ) {
        for (const e of G.enemies) {
          if (e.dead || e.state === "fall" || e.hidden || e.aloft || p.hitSet.has(e) || !blowReaches(e))
            continue;
          const dx = e.x - p.x,
            dz = e.z - p.z,
            d = Math.hypot(dx, dz);
          if (d > m.range + e.r) continue;
          if (
            m.arc < TAU &&
            d > e.r + 0.8 &&
            Math.abs(angDiff(p.yaw, Math.atan2(dx, dz))) > m.arc / 2
          )
            continue;
          if (!w.los(p.x, p.z, e.x, e.z) || !blowOpen(e)) continue;
          p.hitSet.add(e);
          hitEnemy(e, m.dmg, m.post, {
            heavy: m.heavy,
            src: "melee",
            atk: p.atk,
            knock: m.knock,
          });
        }
      }
      const tr = t - m.wind - m.act;
      if (tr > 0) {
        if (p.buf === "dodge" && doAct("dodge")) break;
        if (tr > m.rec * 0.3 && !p.air) {
          if (p.buf === "light") {
            const e = nearestStaggered();
            if (e) {
              startExecute(e);
              break;
            }
            if (m.next && startMove(m.next, inYaw())) break;
          }
          if (p.buf === "heavy" && tr > m.rec * 0.45 && doAct("heavy")) break;
          if ((p.buf === "special" || p.buf === "tool") && doAct(p.buf)) break;
          if ((guardPress || guardHeld) && tr > m.rec * 0.5) {
            startGuard();
            break;
          }
        }
        if (tr >= m.rec) {
          p.state = "free";
          if (p.buf === "light") doAct("light");
        }
      } else if (t < m.wind * 0.8 && p.buf === "dodge" && !m.ifr)
        doAct("dodge");
      break;
    }
    case "dodge": {
      p.t += dt;
      const dur = p.ddur,
        k = p.t / dur,
        v = (p.ddist / dur) * (1.6 - 1.2 * k);
      mvx = p.ddx * v;
      mvz = p.ddz * v;
      p.vx = mvx * 0.4;
      p.vz = mvz * 0.4;
      if (p.lock) p.yaw = dampAng(p.yaw, lockYaw, 10, dt);
      if (k > 0.72 && p.buf === "light") {
        p.state = "free";
        startMove(c.dash, inYaw());
        break;
      }
      if (k >= 1) {
        // a pressed dodge ends in its tail, open to a hit; a perfect one,
        // or one the player did not press, does not
        p.state = p.dFree || p.pdUsed ? "free" : "dtail";
        p.t = 0;
        // Leap Shot's spring back: the speed it leaves stops at an edge too,
        // until it has run out
        if (p.dEdge) p.dEdge = LEAP_EDGE_T;
        if (c.dodge.warp) sparks(p.x, feetY(p) + 1.1, p.z, 10, c.col, 4, 0.4);
      }
      break;
    }
    case "dtail": {
      // a dodge's recovery: no dodge, guard, heal or tool until it ends
      // (those wait in the buffer), but an attack cancels it
      p.t += dt;
      p.vx = damp(p.vx, 0, 14, dt);
      p.vz = damp(p.vz, 0, 14, dt);
      mvx = p.vx;
      mvz = p.vz;
      // a guard tap here comes up as the tail ends, its parry window fresh
      if (guardPress) p.tailGuard = true;
      if (p.buf === "light" || p.buf === "heavy") {
        const light = p.buf === "light",
          st = light ? nearestStaggered() : null;
        p.state = "free";
        p.tailGuard = false;
        if (st) startExecute(st);
        else if (light && startMove(c.dash, inYaw()) && c.counter && p.counterT > 0) {
          p.countering = true;
          p.counterT = 0;
        } else if (!light) startMove(c.heavy, inYaw());
        break;
      }
      if (p.t >= c.dodge.tail) {
        p.state = "free";
        if (p.tailGuard || guardHeld) startGuard();
        p.tailGuard = false;
      }
      break;
    }
    case "hit": {
      p.t += dt;
      p.vx = p.vz = 0;
      if (p.t > 0.34) p.state = "free";
      break;
    }
    case "gbreak": {
      p.t += dt;
      p.vx = p.vz = 0;
      if (p.t > 1.0) {
        p.state = "free";
      }
      break;
    }
    case "heal": {
      p.t += dt;
      p.vx = damp(p.vx, ix * 1.8, 10, dt);
      p.vz = damp(p.vz, iz * 1.8, 10, dt);
      mvx = p.vx;
      mvz = p.vz;
      if (p.t > 0.55 && !p.healed) {
        p.healed = true;
        p.heals--;
        p.hp = Math.min(p.maxHp, p.hp + 45);
        SFX.heal();
        sparks(p.x, feetY(p) + 1.2, p.z, 14, [0.4, 1, 0.5], 3, 0.7);
      }
      if (p.t > 0.9) p.state = "free";
      if (p.buf === "dodge" && p.t < 0.4) doAct("dodge");
      break;
    }
    case "mend": {
      // the read: rooted, the turn allowed; the Mend lands at its end
      p.t += dt;
      p.vx = p.vz = 0;
      p.yaw = dampAng(p.yaw, p.lock ? lockYaw : tl > 0 ? Math.atan2(tx, tz) : p.yaw, 10, dt);
      if (p.t >= HEALER.mendRead) {
        p.state = "free";
        p.tool--;
        mendLand(p, false);
        // online, the host judges who else it reaches (never this player again)
        if (NET) NET.onMend();
        SFX.heal();
        sparks(p.x, feetY(p) + 1.2, p.z, 14, [0.4, 1, 0.5], 3, 0.7);
      }
      break;
    }
    case "execute": {
      p.t += dt;
      const e = p.exT;
      p.x = damp(p.x, p.exX, 22, dt);
      p.z = damp(p.z, p.exZ, 22, dt);
      p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
      p.vx = p.vz = 0;
      p.iframe = Math.max(p.iframe, 0.2);
      if (p.t >= 0.26 && !p.exDone) {
        p.exDone = true;
        SFX.exec();
        G.slowT = 0.4;
        G.shake = 1;
        G.flashWhite = 0.6;
        p.hp = Math.min(p.maxHp, p.hp + 10);
        // a rat a brood mother sent out gives what it gives when killed
        p.focus = Math.min(100, p.focus + (e.born ? BROOD.focus : 12));
        const sniper = p.clsId === "enforcer",
          sapper = p.clsId === "sapper",
          rift = p.clsId === "riftwalker";
        if (sniper) {
          // a tracer all the way to the target, and a sticky bomb back
          SFX.gun(true);
          if (!e.born) p.tool = Math.min(c.tool.max, p.tool + 1);
        }
        G.arcs.push({
          lance: true,
          x: p.x,
          y: feetY(p) + (sniper ? 1.45 : 1.2),
          z: p.z,
          yaw: p.yaw,
          len: sniper ? Math.hypot(e.x - p.x, e.z - p.z) : 3.5,
          t: 0,
          dur: 0.3,
          c: sniper ? c.col : AMBER,
          wd: sniper ? 0.1 : undefined,
        });
        sparks(e.x, 1.2 * e.def.sc, e.z, 30, AMBER, 10, 0.6, 0.15);
        // the Sapper jams a charge in and kicks: the body flies on and the
        // charge goes off where it lands. The boss and the dummy are too
        // heavy to kick, so it goes off on them.
        let bx = e.x,
          bz = e.z;
        if (sapper) {
          const heavy = e.def.boss || e.def.dummy || bound(e),
            a = Math.atan2(e.x - p.x, e.z - p.z);
          if (!heavy) {
            // as far as the ground of its level goes (eWorld): a kick never
            // takes it off its block
            const L = eWorld(e);
            let d = 0;
            while (
              d < 4 &&
              L.fieldAt(
                e.x + Math.sin(a) * (d + 0.25),
                e.z + Math.cos(a) * (d + 0.25),
              ) > 0.5
            )
              d += 0.25;
            bx = e.x + Math.sin(a) * d;
            bz = e.z + Math.cos(a) * d;
          }
          // it goes off where the body lands, on its level
          G.pending.push({
            t: 0.45,
            x: bx,
            z: bz,
            r: 3.5,
            dmg: 50,
            post: 50,
            c: c.col,
            lv: e.lv || 0,
          });
          SFX.thud(true);
          SFX.mine();
        }
        if (rift && (e.def.boss || e.def.dummy || bound(e)))
          // too heavy to drop: a tear snaps on it where it stands
          sparks(e.x, 1.2 * e.def.sc, e.z, 26, c.col, 8, 0.5);
        if (e.def.boss) {
          e.state = "recoil";
          e.t = 0;
          e.dur = 1.0;
          e.posture = 0;
          hitEnemy(e, 120, 0, { heavy: true, src: "exec" });
          if (!e.dead && e.state !== "roar") {
            e.state = "recoil";
            e.t = 0;
            e.dur = 1.0;
          }
        } else if (e.def.dummy) {
          // the dummy takes the execution and stands back up
          e.state = "idle";
          e.t = 0;
          e.posture = 0;
          G.hitstop = 0.13;
        } else {
          scoreHit(e, Math.max(0, e.hp), { src: "exec", atk: ++G.atkN });
          e.hp = 0;
          G.hitstop = 0.13;
          kill(e);
          if (rift && !bound(e)) {
            // the floor opens under it: it falls out of the roof over the
            // other end of a pair, or back onto the spot, and lands hard
            const [lx, lz, lv] = dropSpot(e.x, e.z, e.lv || 0);
            dropEnemy(e, lx, lz, 0, 1, true, lv);
            SFX.hole();
          }
          if (sapper && !bound(e)) {
            const k = Math.hypot(bx - e.x, bz - e.z) / 0.4;
            const a = Math.atan2(bx - e.x, bz - e.z);
            e.kick = { vx: Math.sin(a) * k, vz: Math.cos(a) * k, t: 0.4 };
          }
        }
        say("EXECUTION", "crit", 0.9);
      }
      if (p.t > 0.62) p.state = "free";
      break;
    }
    case "grapple": {
      // reeled to a heavy target, untouchable on the way
      p.t += dt;
      p.vx = p.vz = 0;
      p.iframe = Math.max(p.iframe, 0.1);
      if (w.blocks.length) {
        // up, across and down, to its level (reelStep)
        reelStep(p, Math.min(1, p.t / 0.3));
      } else {
        const k = Math.min(1, dt / Math.max(dt, 0.3 - p.t + dt));
        p.x += (p.gx - p.x) * k;
        p.z += (p.gz - p.z) * k;
      }
      w.resolve(p, p.r);
      if (p.gT && !p.gT.dead) p.yaw = Math.atan2(p.gT.x - p.x, p.gT.z - p.z);
      if (p.t >= 0.3) p.state = "free";
      break;
    }
    case "blink": {
      p.t += dt;
      p.vx = p.vz = 0;
      if (p.t >= 0.12 && !p.bDone) {
        p.bDone = true;
        p.x = p.bx;
        p.z = p.bz;
        if (w.blocks.length) standHere(p, p.by);
        if (p.bT) p.yaw = Math.atan2(p.bT.x - p.x, p.bT.z - p.z);
        sparks(p.x, feetY(p) + 1.1, p.z, 14, CYAN, 4, 0.5);
        ghost(p);
      }
      if (p.bT && p.t >= 0.2 && !p.bHit) {
        p.bHit = true;
        SFX.whoosh(true);
        G.arcs.push({
          lance: true,
          x: p.x,
          y: feetY(p) + 1.2,
          z: p.z,
          yaw: p.yaw,
          len: 3,
          t: 0,
          dur: 0.2,
          c: CYAN,
        });
        if (!p.bT.dead && !p.bT.aloft && blowReaches(p.bT))
          hitEnemy(p.bT, 34, 30, { heavy: true, src: "blink" });
      }
      if (p.t > (p.bT ? 0.44 : 0.22)) {
        p.state = "free";
      }
      break;
    }
  }
  // the Healer's Stillness, once this step's move input and state are known
  if (c.still) stillUpdate(p, dt, il, wasMend || p.state === "mend");
  // the ground went from under an attack: it runs on where the player falls
  if (p.air && p.state === "attack") mvx = mvz = p.vx = p.vz = 0;
  // rooted: nothing moves the feet, a lunge or a knock included
  if (p.root > 0) {
    mvx = mvz = 0;
    p.vx = p.vz = p.kx = p.kz = 0;
  }
  // knockback + integrate
  p.kx = damp(p.kx, 0, 9, dt);
  p.kz = damp(p.kz, 0, 9, dt);
  if (p.air) knockHold(p, mvx, mvz);
  // dspeed is the speed before the wade, which the sprint attack reads
  p.dspeed = Math.hypot(mvx, mvz);
  // off the ground the player is not in the water
  const wade = p.air ? 1 : wadeMul(G.world.waterAt(p.x, p.z), WATER.slow);
  mvx *= wade;
  mvz *= wade;
  const x0 = p.x,
    z0 = p.z,
    // the wind of the time the blocks' clock has just gone (06n_pieces.js)
    [wx, wz] = windPush(w, p, w.blockT - dt, w.blockT),
    // an attack's lunge, and Leap Shot's spring back to its last step, end
    // where the ground does (bodyMove)
    met = bodyMove(p, (mvx + p.kx) * dt, (mvz + p.kz) * dt, dt, p.state === "attack" || p.dEdge > 0, ix, iz, wx, wz);
  // out of the dodge however it ended (its end, a light, a hit), the window is
  // LEAP_EDGE_T at most, and over as soon as the player steers
  if (p.state !== "dodge" && p.dEdge > 0) p.dEdge = il > 0 ? 0 : Math.max(0, Math.min(p.dEdge, LEAP_EDGE_T) - dt);
  // flown into a block with no stick held, the flight keeps what speed the block
  // left it, and gets none from a block that moved into it
  if (met && p.state === "air" && !(il > 0)) {
    p.vx = clamp((p.x - x0 + p.rode.x - wx) / dt - p.kx, Math.min(p.vx, 0), Math.max(p.vx, 0));
    p.vz = clamp((p.z - z0 + p.rode.z - wz) / dt - p.kz, Math.min(p.vz, 0), Math.max(p.vz, 0));
  }
  if (TOUCH.on && jumpOn()) runKeep(p);
  p.speed = Math.hypot(mvx, mvz);
  if (!p.air) p.walk += p.speed * dt * 2.1;
  // each stride in water is a wade, not a step
  const stride = Math.floor(p.walk / PI);
  if (stride !== p.stride) {
    p.stride = stride;
    if (
      p.speed > 1.5 &&
      (p.state === "free" || p.state === "guard") &&
      G.world.waterAt(p.x, p.z) > 0.5
    )
      SFX.wade();
  }
  // guard posture drains once blocked hits stop, slower while guarding
  if (p.postDelay > 0) p.postDelay -= dt;
  else
    p.posture = Math.max(
      0,
      p.posture - (p.state === "guard" ? POSTURE.drainIn : POSTURE.drainOut) * dt,
    );
  // shrines + gate
  for (const sh of w.shrines) {
    const d = Math.hypot(sh.x - p.x, sh.z - p.z);
    if (d < 0.95) {
      const a = Math.atan2(p.x - sh.x, p.z - sh.z);
      p.x = sh.x + Math.sin(a) * 0.95;
      p.z = sh.z + Math.cos(a) * 0.95;
    }
    if (
      d < 2.8 &&
      (!sh.lit ||
        (p.restCD <= 0 &&
          (p.hp < p.maxHp || p.heals < 3 || p.tool < c.tool.max)))
    ) {
      const first = !sh.lit;
      sh.lit = true;
      G.checkpoint = sh;
      p.hp = p.maxHp;
      p.heals = 3;
      p.tool = c.tool.max;
      p.restCD = 8;
      SFX.shrine();
      sparks(sh.x, 1.5, sh.z, 30, AMBER, 4, 1.0);
      say(first ? "SHRINE KINDLED" : "RESTED", "good", 2);
      if (first)
        say("Checkpoint set. Health, heals and tools restored.", "", 3);
    }
  }
  if (
    G.gate &&
    G.gate.t > 1.2 &&
    Math.hypot(G.gate.x - p.x, G.gate.z - p.z) < 1.5
  ) {
    // in a co-op run the host takes both players back to the hall
    if (NET) NET.onGate();
    else {
      // the cleared run is recorded as the win screen comes up
      runEnd();
      G.state = "win";
      SFX.win();
    }
  }
}

// ---- enemies ----
function chooseAtk(e, dist, ctx) {
  const c = [],
    b = EBEH[e.type];
  for (const k in e.def.atks) {
    const a = e.def.atks[k];
    if (a.trig === undefined) continue;
    // an attack's first phase: from, else 2 for p2, else 1
    if ((a.from || (a.p2 ? 2 : 1)) > e.phase) continue;
    if (dist < (a.minTrig || 0)) continue;
    if (b && b.atkOk && !b.atkOk(e, a, ctx)) continue;
    c.push(a);
  }
  if (!c.length) return null;
  let tot = 0;
  for (const a of c) tot += a.w || 1;
  let r = Math.random() * tot;
  for (const a of c) {
    r -= a.w || 1;
    if (r <= 0) return a;
  }
  return c[0];
}
function eStep(e, dx, dz, spd, dt) {
  spd *= wadeMul(G.world.waterAt(e.x, e.z), wadeOf(e.def));
  const b = EBEH[e.type];
  if (b && b.foot) {
    // a body held to its footing: the whole step, else along x or along z,
    // else none; speed and walk reflect the step taken
    const mx = dx * spd * dt,
      mz = dz * spd * dt;
    let sx = 0,
      sz = 0;
    if (b.foot(e, e.x + mx, e.z + mz)) {
      sx = mx;
      sz = mz;
    } else if (b.foot(e, e.x + mx, e.z)) sx = mx;
    else if (b.foot(e, e.x, e.z + mz)) sz = mz;
    e.x += sx;
    e.z += sz;
    const moved = Math.hypot(sx, sz);
    e.speed = dt > 0 ? moved / dt : 0;
    e.walk += (moved * 2.0) / e.def.sc;
    return;
  }
  e.x += dx * spd * dt;
  e.z += dz * spd * dt;
  e.speed = spd;
  e.walk += (spd * dt * 2.0) / e.def.sc;
}
// Gives e a route to (x, z), on its level (eWorld). A point nothing can route
// to becomes a straight walk, so an enemy never stands still for want of a
// route. At most two routes are found per update; false means ask again next
// step.
function setRoute(e, x, z) {
  if (G.routeN >= 2) return false;
  G.routeN++;
  const fb = EBEH[e.type];
  // a body held to its footing walks straight, sliding on it (eStep)
  e.route =
    fb && fb.foot ? [{ x, z }] : eWorld(e).route(e.x, e.z, x, z, e.r) || [{ x, z }];
  e.rgx = x;
  e.rgz = z;
  e.ri = 0;
  e.best = 1e9;
  e.stuck = 0;
  return true;
}
// The unit direction from e to the next point of its route, moving on past
// points it has reached. null when there is no route or it has been walked.
function routeAim(e) {
  const R = e.route;
  if (!R) return null;
  while (e.ri < R.length) {
    const q = R[e.ri],
      dx = q.x - e.x,
      dz = q.z - e.z,
      dl = Math.hypot(dx, dz);
    if (dl >= 0.6) return { x: dx / dl, z: dz / dl, d: dl };
    e.ri++;
    e.best = 1e9;
    e.stuck = 0;
  }
  return null;
}
// Walks e along its route. True once the last point is reached. A walk that
// makes no headway for 1.5 seconds drops the route and counts a failure.
function walkRoute(e, spd, dt) {
  if (!e.route) return false;
  const a = routeAim(e);
  if (!a) return true;
  if (a.d < e.best - 0.2) {
    e.best = a.d;
    e.stuck = 0;
  } else if ((e.stuck += dt) > 1.5) {
    e.route = null;
    e.fails++;
    return false;
  }
  e.yaw = turnTo(e.yaw, Math.atan2(a.x, a.z), e.def.turn * dt);
  eStep(e, a.x, a.z, spd, dt);
  return false;
}
// An enemy's shot, from its mouth at angle a. It belongs to the level it is
// fired on (lv) and climbs sl metres a second, to the player's middle unless
// they stand on the ground at that level (shotClimb).
function shoot(e, a, dmg, spd) {
  const lv = e.lv || 0,
    x = e.x + Math.sin(a) * (e.r + 0.3),
    y = lv + 1.25 * e.def.sc,
    z = e.z + Math.cos(a) * (e.r + 0.3);
  G.projs.push({
    x,
    y,
    z,
    vx: Math.sin(a) * spd,
    vz: Math.cos(a) * spd,
    lv,
    sl: shotClimb(lv, x, y, z, spd),
    life: 2.6,
    own: "e",
    dmg,
    src: e,
    kind: "spit",
    c: e.def.boss ? RED : [1, 0.45, 0.2],
  });
  if (NET) NET.onShoot(G.projs[G.projs.length - 1]);
}
// The tempo of an enemy's attacks in its phase, by which its wind-ups,
// recoveries and gaps are multiplied: its table's stageTm for the phase if it
// has one (the Pale Mother), else 0.85 from phase 2 (the Warden) and 1. Here
// in 06 so the host copy has it; the drawing reads it too (07_render.js,
// 07e_motherfx.js), so a wind-up's glow keeps time with the wind-up.
function stageTempo(e) {
  const d = e.def;
  return d.stageTm ? d.stageTm[e.phase - 1] : e.phase >= 2 ? 0.85 : 1;
}
function enemyUpdate(e, dt) {
  // w is the ground of its level (eWorld): what it walks on, is pushed out of
  // and asks a way across, its type's hooks too. One dozing does none of that.
  // What it sees is eSees
  const p = G.player,
    doze = dozing(e),
    w = doze ? G.world : eWorld(e),
    d = e.def;
  e.flash = Math.max(0, e.flash - dt * 6);
  e.speed = 0;
  if (d.dummy) {
    // pinned to its spot: no senses, no movement, no attacks
    e.x = e.hx;
    e.z = e.hz;
    e.yaw = e.hyaw;
    e.kx = e.kz = 0;
    e.postT += dt;
    if (e.state === "stagger") {
      e.t += dt;
      if (e.t > e.dur) {
        e.state = "idle";
        e.posture = 0;
      }
    } else if (e.postT > 2.5) e.posture = Math.max(0, e.posture - 14 * dt);
    return;
  }
  if (e.state === "dead") {
    e.t += dt;
    // kicked away by the Sapper's execution
    if (e.kick && e.kick.t > 0) {
      e.x += e.kick.vx * dt;
      e.z += e.kick.vz * dt;
      e.kick.t -= dt;
      w.resolve(e, e.r);
      // among blocks, out of them exactly and kept on its level, as separate
      // keeps the living
      if (w !== G.world) {
        blockPush(G.world, e, e.r, e.lv || 0, JUMP.body, 0);
        levelKeep(e, w);
      }
    }
    // an execution's body falling out of the roof; it lands in a blast
    if (e.y > 0 && e.fallH > 0) {
      e.vy -= DROP.g * dt;
      e.y += e.vy * dt;
      if (e.y <= 0) landEnemy(e);
    }
    if (e.t > 2.4 && !(e.y > 0)) e.gone = true;
    return;
  }
  if (e.state === "fall") {
    // dropped through the floor, out of the roof: out of the fight till down
    e.vy -= DROP.g * dt;
    e.y += e.vy * dt;
    if (e.y <= 0) landEnemy(e);
    return;
  }
  // a growth of the Pale Mother's coming up out of the floor: out of the
  // fight till it is up (her step counts its rise down, 06h_mother.js)
  if (e.rise > 0) return;
  if (e.yank) {
    // reeled in by the Enforcer's grapple, then reeling from it
    const y = e.yank,
      k = Math.min(1, dt / Math.max(dt, y.t));
    e.x += (y.tx - e.x) * k;
    e.z += (y.tz - e.z) * k;
    w.resolve(e, e.r);
    y.t -= dt;
    if (y.t <= 0) e.yank = null;
    // a staggered enemy stays open to an execution; any other reels a moment
    if (e.state !== "stagger") {
      e.state = "hit";
      e.t = 0;
      e.hitT = 0.5;
      e.token = false;
    }
    return;
  }
  const dx = p.x - e.x,
    dz = p.z - e.z,
    dist = Math.hypot(dx, dz),
    toP = Math.atan2(dx, dz),
    alive = p.state !== "dead";
  if (dist > 75 && !e.aware && e.state !== "return") return;
  // a hidden Healer is found by touch: a body that comes within HEALER.touch
  // of theirs, hunting or not, shows them and wakes
  if (p.veil && !e.hidden && !e.aloft && dist < e.r + p.r + HEALER.touch) {
    unveil(p);
    alertE(e);
  }
  e.postT += dt;
  if (e.postT > 2.5 && e.state !== "stagger")
    e.posture = Math.max(0, e.posture - 14 * dt);
  e.cd -= dt;
  e.prov = Math.max(0, e.prov - dt);
  e.kx = damp(e.kx, 0, 10, dt);
  e.kz = damp(e.kz, 0, 10, dt);
  e.x += e.kx * dt;
  e.z += e.kz * dt;
  const spdMul = e.phase >= 2 ? 1.2 : 1,
    tm = stageTempo(e);
  if (e.alertIn > 0) {
    e.alertIn -= dt;
    if (e.alertIn <= 0 && alive) {
      // one walking home is woken only inside its territory, or by a
      // provoked neighbour, whose provoke it then shares
      const by = e.alertBy;
      if (d.boss || e.state !== "return" || inTerritory(e)) alertE(e, true, by);
      else if (by && by.prov > 0) {
        e.prov = by.prov;
        alertE(e, true, by);
      }
      e.alertBy = null;
    }
  }
  // an ambush or aloof type notices nothing: its own rule decides when it
  // acts. A hidden enemy is never seen, so sight cannot wake one either; nor
  // does sight wake anything toward a hidden Healer (unseen)
  if (
    !e.aware &&
    alive &&
    !d.ambush &&
    !d.aloof &&
    !e.hidden &&
    !e.aloft &&
    !unseen(e) &&
    (d.boss || e.state !== "return" || inTerritory(e))
  ) {
    const front = Math.abs(angDiff(e.yaw, toP)) < 1.75,
      // a sprint is heard, and so is a landing from a jump or far enough up
      rad = front ? d.sight : p.sprint || p.noise > 0 ? 7.5 : p.state === "attack" ? 0 : 3.0;
    if (dist < rad && eSees(e)) alertE(e);
  }
  // sight memory, in every state, for a regular enemy that is hunting. One
  // in the boss's fight knows where the player is in the boss chamber, as
  // the boss does, so it never loses them there
  if (e.aware && !d.boss) {
    const sees = canSee(e);
    if (sees || (e.inArena && G.inBoss && alive)) {
      e.lsx = p.x;
      e.lsz = p.z;
      e.lvx = p.vx;
      e.lvz = p.vz;
      e.lost = 0;
      e.told = false;
      if (sees) callPack(e);
    } else {
      e.lost += dt;
      // a pack-mate that can see the player says where they are
      const m = seeingMate(e);
      e.told = !!m;
      if (m) {
        e.lsx = m.lsx;
        e.lsz = m.lsz;
        e.lvx = m.lvx;
        e.lvz = m.lvz;
      }
    }
  }
  const face = (rate) => {
    e.yaw = turnTo(e.yaw, toP, rate * dt);
  };
  // a type's hooks, and what they are told (built only for a type with some)
  const b = EBEH[e.type],
    c = b ? { p, w, dx, dz, dist, toP, alive } : null;
  if (b && b.step && b.step(e, dt, c)) return;
  // no sniping from a ledge: time out of reach, and to cover (06i_height.js)
  if (!doze && coverable(e)) coverTick(e, dt);
  switch (e.state) {
    case "idle":
      // shoved off the post, for example by one walking past: go back
      if (!d.boss && Math.hypot(e.x - e.hx, e.z - e.hz) > 1) {
        e.state = "return";
        e.route = null;
        e.fails = 0;
      }
      break;
    case "alert":
      e.t += dt;
      face(d.turn * 1.5);
      if (e.t > 0.4) {
        e.state = "chase";
        e.t = 0;
      }
      break;
    case "return": {
      const hx = e.hx - e.x,
        hz = e.hz - e.z,
        hd = Math.hypot(hx, hz);
      const arrive = () => {
        e.state = "idle";
        e.yaw = e.hyaw;
        e.route = null;
        if (d.boss) {
          e.hp = d.hp;
          e.phase = 1;
          G.bossSeen = false;
        }
      };
      if (hd < 0.6) {
        arrive();
        break;
      }
      if (!e.route) setRoute(e, e.hx, e.hz);
      // A post too tight against a wall for a body to stand on: the route
      // ends as near as a body fits, and that spot becomes the post.
      if (walkRoute(e, d.speed * 0.8, dt)) {
        e.hx = e.x;
        e.hz = e.z;
        arrive();
      }
      break;
    }
    case "chase": {
      if (
        d.arena
          ? !alive || !G.inBoss
          : d.boss
          ? !alive || dist > 38 || Math.hypot(e.x - e.hx, e.z - e.hz) > 30
          : huntOver(e)
      ) {
        giveUp(e);
        break;
      }
      // a flinch can end here without the enemy ever having been alerted
      if (!d.boss && !e.aware) {
        giveUp(e);
        break;
      }
      if (!d.boss && e.lost > PURSUIT.lostT) {
        toSearch(e);
        break;
      }
      if (b && b.chase && b.chase(e, dt, c)) break;
      const mayAtk = !(b && b.canAttack) || b.canAttack(e, c);
      let ux = dx / (dist || 1),
        uz = dz / (dist || 1),
        aim = null;
      // a type that cannot reach the player steers for a point of its own
      // footing instead; it still turns to face the player (face, below)
      const goal = b && b.goal ? b.goal(e, c) : null;
      if (goal) {
        const gx = goal.x - e.x,
          gz = goal.z - e.z,
          gd = Math.hypot(gx, gz);
        ux = gd > 0.3 ? gx / gd : 0;
        uz = gd > 0.3 ? gz / gd : 0;
      }
      if (d.boss || (G.world.blocks.length && !goal)) {
        // the boss always knows where the player is; with rock in the way
        // it walks round, planning again at most twice a second. So does
        // any enemy in a world of blocks, round a block on its level
        if (w.los(e.x, e.z, p.x, p.z)) e.route = null;
        else {
          e.rt -= dt;
          if ((!e.route || e.rt <= 0) && setRoute(e, p.x, p.z)) e.rt = 0.5;
          aim = routeAim(e);
        }
      }
      if (aim) {
        ux = aim.x;
        uz = aim.z;
        e.yaw = turnTo(e.yaw, Math.atan2(ux, uz), d.turn * dt);
      } else face(d.turn);
      const tx = -uz * e.strafe,
        tz = ux * e.strafe;
      e.strafeT -= dt;
      if (e.strafeT <= 0) {
        e.strafeT = 1.5 + Math.random() * 2;
        if (Math.random() < 0.5) e.strafe = -e.strafe;
      }
      if (d.ranged) {
        if (dist < 6.5)
          eStep(
            e,
            -ux * 0.9 + tx * 0.4,
            -uz * 0.9 + tz * 0.4,
            d.speed * 0.8,
            dt,
          );
        else if (dist > 14 || !eSees(e))
          eStep(e, ux, uz, d.speed, dt);
        else eStep(e, tx, tz, d.speed * 0.35, dt);
        if (
          e.cd <= 0 &&
          dist < 17 &&
          dist > 3 &&
          Math.abs(angDiff(e.yaw, toP)) < 0.5 &&
          eSees(e) &&
          mayAtk
        ) {
          e.atk = d.atks.shot;
          e.state = "wind";
          e.t = 0;
          SFX.tele(false);
        }
        break;
      }
      if (e.cd <= 0 && !e.plan) e.plan = chooseAtk(e, dist, c);
      if (e.plan && dist < (e.plan.minTrig || 0)) e.plan = null;
      if (!mayAtk) e.token = false;
      const want = e.plan && e.cd <= 0 && mayAtk && (e.token || takeToken(e));
      if (want) {
        if (dist <= e.plan.trig + e.r * 0.3) {
          if (Math.abs(angDiff(e.yaw, toP)) < 0.7) {
            e.atk = e.plan;
            e.plan = null;
            e.state = "wind";
            e.t = 0;
            SFX.tele(!!e.atk.unb);
          }
        } else eStep(e, ux, uz, d.speed * spdMul, dt);
      } else if (goal) {
        eStep(e, ux, uz, d.speed * spdMul, dt);
      } else {
        const ring = d.boss ? 6 : 4.6 + e.r;
        if (dist > ring + 1.2) eStep(e, ux, uz, d.speed * spdMul, dt);
        else if (dist < ring - 1.2)
          eStep(
            e,
            -ux * 0.8 + tx * 0.5,
            -uz * 0.8 + tz * 0.5,
            d.speed * 0.5,
            dt,
          );
        else eStep(e, tx, tz, d.speed * 0.42, dt);
      }
      break;
    }
    case "search": {
      if (huntOver(e)) {
        giveUp(e);
        break;
      }
      if (e.lost === 0) {
        // seen again
        e.state = "chase";
        e.route = null;
        break;
      }
      // Told where the player is now, and it is not where this search was
      // heading: go there instead. Planned at most twice a second.
      e.rt -= dt;
      if (
        e.told &&
        e.rt <= 0 &&
        Math.hypot(e.lsx - e.rgx, e.lsz - e.rgz) > 2 &&
        setRoute(e, e.lsx, e.lsz)
      ) {
        e.sub = "go";
        e.fails = 0;
        e.rt = 0.5;
      }
      if (e.sub === "go") {
        if (e.fails >= 2) {
          giveUp(e);
          break;
        }
        if (!e.route && !setRoute(e, e.lsx, e.lsz)) break;
        if (walkRoute(e, d.speed * spdMul, dt)) {
          e.route = null;
          e.t = 0;
          if (Math.hypot(e.lvx, e.lvz) > 0.5) {
            e.sub = "guess";
            e.gd = 0;
            e.gsx = e.gpx = e.x;
            e.gsz = e.gpz = e.z;
            e.stuck = 0;
          } else {
            e.sub = "look";
            e.ly = e.yaw;
          }
        }
      } else if (e.sub === "guess") {
        // carry on the way the player was heading, sliding along walls
        const v = Math.hypot(e.lvx, e.lvz) || 1,
          gx = e.lvx / v,
          gz = e.lvz / v;
        e.t += dt;
        e.yaw = turnTo(e.yaw, Math.atan2(gx, gz), d.turn * dt);
        eStep(e, gx, gz, d.speed * 0.6, dt);
        e.gd = Math.hypot(e.x - e.gsx, e.z - e.gsz);
        let done = e.gd >= PURSUIT.guessDist || e.t >= PURSUIT.guessT;
        if ((e.stuck += dt) >= 0.5) {
          // no headway in half a second means a wall
          if (Math.hypot(e.x - e.gpx, e.z - e.gpz) < 0.3) done = true;
          e.gpx = e.x;
          e.gpz = e.z;
          e.stuck = 0;
        }
        if (done) {
          e.sub = "look";
          e.t = 0;
          e.ly = e.yaw;
        }
      } else {
        e.t += dt;
        e.yaw = e.ly + Math.sin(e.t * 2.6) * 1.1;
        // a pack-mate still has eyes on the player: keep looking
        if (e.t >= PURSUIT.look && !e.told) giveUp(e);
      }
      break;
    }
    case "wind": {
      e.t += dt;
      const a = e.atk,
        wd = a.wind * tm;
      if (e.t < wd - 0.13) face((a.kind === "charge" ? 6 : d.turn) * 0.9);
      if (e.t >= wd) {
        e.state = "act";
        e.t = 0;
        e.hitDone = false;
        SFX.whoosh(true);
        if (a.kind === "shot") {
          const lead = (dist / 14) * 0.5;
          shoot(e, Math.atan2(dx + p.vx * lead, dz + p.vz * lead), a.dmg, 14);
          SFX.shot();
        } else if (a.kind === "volley") {
          for (let i = -2; i <= 2; i++) shoot(e, toP + i * 0.24, a.dmg, 15);
          SFX.shot();
        } else if (a.kind === "slam") {
          e.sx = e.x;
          e.sz = e.z;
          let k = Math.min(1, 15 / (dist || 1));
          const o = { x: e.x + dx * k, z: e.z + dz * k };
          w.resolve(o, e.r + 0.2);
          e.tx = o.x;
          e.tz = o.z;
          G.rings.push({
            x: o.x,
            z: o.z,
            r: a.radius,
            t: 0,
            dur: a.act,
            kind: "warn",
            c: RED,
          });
        } else if (
          a.kind &&
          a.kind !== "charge" &&
          b &&
          b.wind
        )
          b.wind(e, c);
      }
      break;
    }
    case "act": {
      e.t += dt;
      const a = e.atk,
        k = sat(e.t / a.act),
        hx = Math.sin(e.yaw),
        hz = Math.cos(e.yaw);
      if (a.kind === "slam") {
        const sk = smooth(k);
        e.x = lerp(e.sx, e.tx, sk);
        e.z = lerp(e.sz, e.tz, sk);
        e.y = Math.sin(PI * k) * 3.4;
        if (k >= 1) {
          e.y = 0;
          SFX.slam();
          G.shake = 1;
          G.rings.push({
            x: e.x,
            z: e.z,
            r: a.radius,
            t: 0,
            dur: 0.45,
            kind: "shock",
            c: RED,
          });
          sparks(e.x, 0.3, e.z, 40, [1, 0.5, 0.2], 9, 0.6, 0.16);
          if (a.after && e.phase >= a.after.from) waveStart(e.x, e.z, a.after, e.lv);
          if (Math.hypot(p.x - e.x, p.z - e.z) < a.radius)
            hurtPlayer(a.dmg, e, a);
          e.state = "rec";
          e.t = 0;
        }
        break;
      }
      if (a.kind === "charge") {
        eStep(e, hx, hz, 28, dt);
        if (Math.random() < 0.6) sparks(e.x, 0.3, e.z, 1, RED, 2, 0.4);
        if (!e.hitDone && dist < e.r + p.r + 0.9) {
          e.hitDone = true;
          hurtPlayer(a.dmg, e, a);
        }
        if (w.fieldAt(e.x + hx * (e.r + 0.4), e.z + hz * (e.r + 0.4)) < 0.3) {
          e.state = "rec";
          e.t = 0;
          G.shake = Math.max(G.shake, 0.6);
          SFX.slam();
          break;
        }
      } else if (!a.kind) {
        eStep(e, hx, hz, (a.lunge || 0) / a.act, dt);
        if (
          !e.hitDone &&
          e.t > 0.02 &&
          dist < a.reach + p.r &&
          (dist < e.r + 0.9 || Math.abs(angDiff(e.yaw, toP)) < a.arc / 2) &&
          swingOpen(e)
        ) {
          e.hitDone = true;
          hurtPlayer(a.dmg, e, a);
          if (e.state !== "act") break;
        }
      } else if (a.kind !== "shot" && a.kind !== "volley" && b && b.act) {
        b.act(e, dt, c);
        if (e.state !== "act") break;
      }
      if (k >= 1) {
        e.state = "rec";
        e.t = 0;
      }
      break;
    }
    case "rec": {
      e.t += dt;
      const a = e.atk;
      if (e.t >= a.rec * tm) {
        if (a.chain && dist < 8 && alive) {
          e.atk = d.atks[a.chain];
          e.state = "wind";
          e.t = 0;
          SFX.tele(!!e.atk.unb);
        } else {
          e.token = false;
          e.cd = d.cd * (0.6 + Math.random() * 0.7) * tm;
          e.state = "chase";
          e.atk = null;
        }
      }
      break;
    }
    case "hit":
      e.t += dt;
      // a flinch is short; the grapple sets a longer one in hitT
      if (e.t > (e.hitT || 0.32)) {
        e.hitT = 0;
        e.state = "chase";
        e.cd = Math.max(e.cd, 0.25);
      }
      break;
    case "recoil":
      e.t += dt;
      if (e.t > e.dur) {
        e.state = "chase";
        e.cd = 0.3;
      }
      break;
    case "stagger":
      e.t += dt;
      if (e.t > e.dur) {
        e.state = "chase";
        e.posture = 0;
        e.cd = 0.4;
      }
      break;
    case "cover":
      coverUpdate(e, dt, spdMul);
      break;
    case "roar":
      // def.roarT: the roar's length by the phase entered, else 1.2 s
      e.t += dt;
      if (e.t > ((d.roarT && d.roarT[e.phase]) || 1.2)) {
        e.state = "chase";
        e.cd = 0.2;
      }
      break;
  }
}
// The Enforcer's sticky bomb: stuck to an enemy (moving with it) or to a
// spot, it goes off after STICKY.t seconds and hurts the thrower too, at
// STICKY.self of the damage, through hurtPlayer.
const STICKY = { t: 3, r: 3.5, dmg: 45, post: 40, self: 0.5 };
function plantBomb(x, z, e, lv = 0) {
  G.bombs.push({
    x,
    y: lv + (e ? 1.1 : 0.4),
    lv,
    z,
    e,
    ox: e ? x - e.x : 0,
    oz: e ? z - e.z : 0,
    t: STICKY.t,
  });
  SFX.beep();
}
function bombsUpdate(dt) {
  const p = G.player,
    w = G.world;
  for (const b of G.bombs) {
    // its enemy dead, gone hidden (under the water) or aloft (up in the wall):
    // it drops where it is
    if (b.e && (b.e.dead || b.e.hidden || b.e.aloft)) {
      b.e = null;
      b.y = b.lv + 0.4;
    }
    if (b.e) {
      b.x = b.e.x + b.ox;
      b.z = b.e.z + b.oz;
    }
    // beeps quicken as it runs out
    const per = b.t > 1 ? 0.5 : 0.2,
      was = Math.floor(b.t / per);
    b.t -= dt;
    if (b.t > 0 && Math.floor(b.t / per) !== was) SFX.beep();
    if (b.t <= 0) {
      explode(b.x, b.z, STICKY.r, STICKY.dmg, STICKY.post, CRIMSON, b.lv);
      if (
        Math.hypot(p.x - b.x, p.z - b.z) < STICKY.r + 0.5 &&
        w.los(b.x, b.z, p.x, p.z)
      )
        hurtPlayer(STICKY.dmg * STICKY.self, null, { px: b.x, pz: b.z, lv: b.lv, r: STICKY.r });
    }
  }
  G.bombs = G.bombs.filter((b) => b.t > 0);
}
// The Sapper's cave-in. A charge lands where it was thrown; at the end of its
// fuse rock falls on a ridge lying across the throw, crushing and staggering
// what is under it, and the rubble stands as rock in the walkable field for
// CAVEIN.life seconds. Everything that reads the field treats it as wall.
const CAVEIN = {
  fuse: 0.9,
  range: 12,
  thick: 1,
  half: 5.5,
  into: 0.8,
  dmg: 55,
  post: 60,
  life: 12,
  crumble: 1.5,
  // standing at once; a new one brings the oldest down early
  cap: 3,
  // a forced stagger lasts this share of the usual time, by enemy type
  stag: { brute: 0.75 },
};
// distance from (x, z) to the segment from (ax, az) to (bx, bz)
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax,
    dz = bz - az,
    l2 = dx * dx + dz * dz,
    t = l2 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
// distance from (x, z) to a cave-in's ridge line
function ridgeD(c, x, z) {
  return segDist(x, z, c.ax, c.az, c.bx, c.bz);
}
function inRubble(x, z) {
  for (const c of G.caveins)
    if (c.phase === "stand" && ridgeD(c, x, z) < CAVEIN.thick + 0.3) return true;
  return false;
}
// lv is the level it comes down on, what is under (tx, tz) from the player's
// feet if not given. Among blocks its ridge keeps to that level's ground
// (levelOf), so its rock, which stands in the field at every height, lies on
// nothing else: it stops where it would come within CAVEIN.thick of that
// ground's edge or of a block on it
function startCaveIn(tx, tz, lv = layY(tx, tz)) {
  const p = G.player,
    w = G.world,
    L = levelOf(w, lv),
    yaw =
      Math.hypot(tx - p.x, tz - p.z) > 0.5
        ? Math.atan2(tx - p.x, tz - p.z)
        : p.yaw,
    // along the ridge: across the throw
    ux = Math.cos(yaw),
    uz = -Math.sin(yaw);
  // each end runs out to the rock, past other rubble, and into it
  const end = (s) => {
    let d = 0;
    while (d < CAVEIN.half) {
      const x = tx + ux * s * (d + 0.25),
        z = tz + uz * s * (d + 0.25);
      if (w.fieldAt(x, z) < 0.3 && !inRubble(x, z)) break;
      // the level's own edge, not the rock it shares with the world
      if (L !== w && !inRubble(x, z) && L.fieldAt(x, z) < Math.min(CAVEIN.thick, w.fieldAt(x, z) - 0.01)) return d;
      d += 0.25;
    }
    return d + CAVEIN.into;
  };
  const ea = end(-1),
    eb = end(1);
  const c = {
    x: tx,
    z: tz,
    yaw,
    t: CAVEIN.fuse,
    phase: "fuse",
    lv,
    fx: p.x,
    fz: p.z,
    ax: tx - ux * ea,
    az: tz - uz * ea,
    bx: tx + ux * eb,
    bz: tz + uz * eb,
    id: 0,
    ceil: w.ceilAt(tx, tz),
    seed: (Math.random() * 1e9) | 0,
  };
  while (G.caveins.length >= CAVEIN.cap) {
    const old = G.caveins.shift();
    if (old.phase === "stand") crumbleCave(old);
  }
  G.caveins.push(c);
  SFX.beep();
}
function crumbleCave(c) {
  G.world.removeRock(c.id);
  levelsStale(G.world);
  for (const e of G.enemies) e.route = null;
  SFX.crumble();
  for (let s = 0; s <= 1; s += 0.1)
    sparks(lerp(c.ax, c.bx, s), c.lv + 0.8, lerp(c.az, c.bz, s), 3, [0.55, 0.5, 0.45], 3, 0.8, 0.22);
  c.gone = true;
}
function caveImpact(c) {
  const p = G.player,
    w = G.world,
    th = CAVEIN.thick,
    nx = Math.sin(c.yaw),
    nz = Math.cos(c.yaw),
    // which side of the ridge a point is on, along the throw
    off = (o) => (o.x - c.x) * nx + (o.z - c.z) * nz,
    thrown = Math.sign((c.fx - c.x) * nx + (c.fz - c.z) * nz) || -1;
  // the rock comes down from the roof onto its level: what is under that
  // level is not under it
  const under = (e) => !bodyIn(e, c.lv, c.ceil),
    pUnder = jumpOn() && !bandMeets(p.y, p.y + JUMP.body, c.lv, c.ceil);
  for (const e of G.enemies) {
    if (e.dead || e.aloft || ridgeD(c, e.x, e.z) > th + e.r + 0.4 || under(e)) continue;
    hitEnemy(e, CAVEIN.dmg, CAVEIN.post, {
      src: "aoe",
      heavy: true,
      fx: c.x,
      fz: c.z,
    });
    // a stagger the crush earned by filling posture keeps its full length
    if (!e.dead && !e.def.boss && !e.hidden && !e.safe && e.state !== "stagger")
      stagger(e, CAVEIN.stag[e.type] || 1);
  }
  // mines under the ridge go off now, before the rock would bury their blast
  for (const m of [...G.mines])
    if (ridgeD(c, m.x, m.z) < th + 0.5 && (!jumpOn() || bandMeets(m.lv, m.lv, c.lv, c.ceil))) blowMine(m);
  c.id = w.addRock(c.ax, c.az, c.bx, c.bz, th);
  levelsStale(w);
  // nobody is left inside: out along the throw to the side they are on; one
  // on the line goes to the player's side, and the player to where it threw
  // from. The dummy stays pinned.
  const po = off(p),
    pside = Math.abs(po) < 0.05 ? thrown : Math.sign(po);
  // Among blocks an enemy goes to the other side if its own has no ground of
  // its level there, and the player is moved as a body is (blockWalk)
  const out = (o, r, side, L) => {
    if (ridgeD(c, o.x, o.z) >= th + r) return;
    const d = off(o);
    let s = Math.abs(d) < 0.05 ? side : Math.sign(d),
      to = s * (th + r + 0.15) - d;
    if (L && L !== w && L.fieldAt(o.x + nx * to, o.z + nz * to) < r - 0.05) {
      const t2 = -s * (th + r + 0.15) - d;
      if (L.fieldAt(o.x + nx * t2, o.z + nz * t2) >= r - 0.05) to = t2;
    }
    if (o === p && w.blocks.length) {
      const n = Math.ceil(Math.abs(to) / 0.2);
      for (let i = 0; i < n; i++) blockWalk(w, p, (nx * to) / n, (nz * to) / n, p.r, p.y, JUMP.body, JUMP.step);
    } else {
      o.x += nx * to;
      o.z += nz * to;
    }
    w.resolve(o, r);
  };
  if (!pUnder) out(p, 0.6, pside);
  for (const e of G.enemies) if (!e.def.dummy && !e.aloft && !under(e)) out(e, e.r, pside, eWorld(e));
  for (const e of G.enemies) e.route = null;
  for (let s = 0; s <= 1; s += 0.1)
    sparks(
      lerp(c.ax, c.bx, s),
      c.lv + 0.6,
      lerp(c.az, c.bz, s),
      4,
      [0.55, 0.5, 0.45],
      5,
      0.7,
      0.2,
    );
  G.shake = Math.max(G.shake, 1);
  SFX.rumble();
}
function caveUpdate(dt) {
  for (const c of G.caveins) {
    c.t -= dt;
    if (c.phase === "fuse") {
      if (c.t <= 0) {
        caveImpact(c);
        c.phase = "stand";
        c.t = CAVEIN.life;
      }
    } else if (c.t <= 0) crumbleCave(c);
    else if (c.t < CAVEIN.crumble && Math.random() < dt * 12) {
      const s = Math.random();
      sparks(lerp(c.ax, c.bx, s), c.lv + 1.2, lerp(c.az, c.bz, s), 2, [0.55, 0.5, 0.45], 1.5, 0.6, 0.15);
    }
  }
  G.caveins = G.caveins.filter((c) => !c.gone);
}
// The Sapper's landmines. Each arms MINE.arm seconds after planting and goes
// off when an enemy body comes within MINE.trig of it. A mine planted near
// another is wired to it, and an enemy crossing a wire whose mines are both
// armed sets off both. A mine going off sets off the mines in its blast, a
// moment later. The player never sets one off.
const MINE = {
  arm: 0.8,
  trig: 0.5,
  r: 3,
  dmg: 40,
  post: 35,
  link: 6,
  wires: 2,
  cap: 8,
  chain: 0.12,
};
// lv is the level it lies on
function plantMine(x, z, lv = 0) {
  const w = G.world,
    m = { x, z, lv, t: 0, links: [], fuse: null };
  let best = null,
    bd = MINE.link;
  for (const o of G.mines) {
    if (o.fuse !== null || o.links.length >= MINE.wires) continue;
    const d = Math.hypot(o.x - x, o.z - z);
    if (d < bd && w.los(x, z, o.x, o.z) && minesOpen(m, o)) {
      bd = d;
      best = o;
    }
  }
  if (best) {
    m.links.push(best);
    best.links.push(m);
  }
  G.mines.push(m);
  // past the cap the oldest goes quiet, with its wires
  while (G.mines.length > MINE.cap) dropMine(G.mines[0]);
  return m;
}
function dropMine(m) {
  for (const o of m.links) o.links = o.links.filter((q) => q !== m);
  G.mines = G.mines.filter((q) => q !== m);
}
function boomMine(m) {
  if (m.fuse === null) m.fuse = 0;
}
function minesUpdate(dt) {
  for (const m of G.mines) {
    m.t += dt;
    if (m.fuse !== null || m.t < MINE.arm) continue;
    for (const e of G.enemies)
      if (
        !e.dead &&
        e.state !== "fall" &&
        !e.hidden &&
        !e.aloft &&
        !e.safe &&
        Math.hypot(e.x - m.x, e.z - m.z) < MINE.trig + e.r &&
        // only a body on its level, MINE.trig up and down, and one its blast
        // would reach: not through a wall of blocks or a shut door
        burstReaches(e, m.lv, MINE.trig) &&
        (!G.world.blocks.length || burstSees(m.x, m.lv + BLAST_H, m.z, e))
      ) {
        boomMine(m);
        break;
      }
    for (const o of m.links) {
      if (o.t < MINE.arm || o.fuse !== null) continue;
      for (const e of G.enemies)
        if (
          !e.dead &&
          e.state !== "fall" &&
          !e.hidden &&
          !e.aloft &&
          !e.safe &&
          segDist(e.x, e.z, m.x, m.z, o.x, o.z) < e.r &&
          // the wire runs between the two mines' levels
          bodyIn(e, Math.min(m.lv, o.lv), Math.max(m.lv, o.lv))
        ) {
          boomMine(m);
          boomMine(o);
          SFX.wire();
          break;
        }
    }
  }
  for (const m of [...G.mines]) {
    if (m.fuse === null) continue;
    m.fuse -= dt;
    if (m.fuse <= 0) blowMine(m);
  }
}
// a mine going off: the blast, and the mines in it go off a moment later
function blowMine(m) {
  const w = G.world;
  dropMine(m);
  explode(m.x, m.z, MINE.r, MINE.dmg, MINE.post, HAZARD, m.lv);
  for (const o of G.mines)
    if (
      o.fuse === null &&
      Math.hypot(o.x - m.x, o.z - m.z) < MINE.r &&
      w.los(m.x, m.z, o.x, o.z) &&
      minesOpen(m, o)
    )
      o.fuse = MINE.chain;
}
// ---- the Riftwalker's rifts ----
// An end is a short line across its facing; a pair carries what crosses one
// line out of the other (riftMove). Rifts never touch the walkable field.
const RIFT = {
  // half the width of an end's line, and how tall it is drawn
  half: 0.9,
  tall: 2.2,
  life: 20,
  // the tool opens an end this far ahead, at least and at most
  near: 2,
  far: 8,
  // two ends no closer than this; the field an end needs
  apart: 3,
  room: 1.0,
  // an enemy that came out of a rift passes through ends as air this long
  rest: 3,
  // the trait: untouchable this long after a crossing, and the next hit
  // within bonusT does bonus more
  safe: 0.4,
  bonus: 0.5,
  bonusT: 2,
  // the player cannot cross again this soon
  cd: 0.25,
};
let riftId = 0;
// the end, or why not: "close" to the other end, or no "room". y is the level
// it stands on, what is under it from the player's feet if not given
function openRift(x, z, yaw, y = layY(x, z)) {
  const w = G.world;
  // the oldest of a full pair is about to go, so only the newer one counts
  for (const o of G.rifts.length >= 2 ? G.rifts.slice(1) : G.rifts)
    if (Math.hypot(o.x - x, o.z - z) < RIFT.apart) return "close";
  if (w.fieldAt(x, z) < RIFT.room) return "room";
  const ux = Math.cos(yaw),
    uz = -Math.sin(yaw);
  for (let d = -RIFT.half; d <= RIFT.half + 1e-6; d += RIFT.half / 3)
    if (w.fieldAt(x + ux * d, z + uz * d) < 0.3) return "room";
  const e = { x, y, z, yaw, t: 0, life: RIFT.life, id: ++riftId };
  // the oldest goes; a pair is never more than two
  while (G.rifts.length >= 2) G.rifts.shift();
  G.rifts.push(e);
  SFX.tear();
  return e;
}
function riftPair(A) {
  if (G.rifts.length < 2) return null;
  return G.rifts[0] === A ? G.rifts[1] : G.rifts[1] === A ? G.rifts[0] : null;
}
// turn a vector (x, z) by angle a: a facing yaw becomes yaw + a
function riftTurn(x, z, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}
// the angle the last crossing turned its mover by, and how far it rose (the
// far end's level less the near one's)
let riftA = 0,
  riftDy = 0;
// Did o, moving from (ox, oz) to where it is now, cross an end of a pair? If
// so it comes out of the other end, offset and heading turned by
// yaw_B - yaw_A + PI, on the side that turn puts it, clear of the line by
// its radius r, and put through resolve (r 0 for a shot: no resolve).
// may(A, B, x, z), if given, says whether o may go from A to come out at
// (x, z) of B; if not, A is air to it. Moving o up or down by riftDy is the
// caller's.
function riftMove(o, ox, oz, r, may) {
  if (G.rifts.length < 2) return false;
  for (const A of G.rifts) {
    const B = riftPair(A),
      nx = Math.sin(A.yaw),
      nz = Math.cos(A.yaw),
      s0 = (ox - A.x) * nx + (oz - A.z) * nz,
      s1 = (o.x - A.x) * nx + (o.z - A.z) * nz;
    if (!((s0 > 0 && s1 <= 0) || (s0 < 0 && s1 >= 0))) continue;
    const k = s0 / (s0 - s1),
      qx = ox + (o.x - ox) * k,
      qz = oz + (o.z - oz) * k;
    if (Math.abs((qx - A.x) * nz - (qz - A.z) * nx) > RIFT.half) continue;
    const a = B.yaw - A.yaw + PI,
      [rx, rz] = riftTurn(qx - A.x, qz - A.z, a),
      [dx, dz] = riftTurn(o.x - ox, o.z - oz, a),
      bx = Math.sin(B.yaw),
      bz = Math.cos(B.yaw),
      sd = dx * bx + dz * bz >= 0 ? 1 : -1,
      tx = B.x + rx + bx * sd * (r + 0.15),
      tz = B.z + rz + bz * sd * (r + 0.15);
    if (may && !may(A, B, tx, tz)) continue;
    o.x = tx;
    o.z = tz;
    if ("vx" in o) [o.vx, o.vz] = riftTurn(o.vx, o.vz, a);
    if ("yaw" in o) o.yaw += a;
    if (r > 0) G.world.resolve(o, r);
    A.flash = B.flash = 1;
    riftA = a;
    riftDy = B.y - A.y;
    return true;
  }
  return false;
}
// where the player and every enemy stood before this update moved them, or
// null with no pair open
function riftSnap() {
  if (G.rifts.length < 2) return null;
  const e = new Map();
  for (const o of G.enemies) e.set(o, [o.x, o.z]);
  return { p: [G.player.x, G.player.z], e };
}
// bodies that crossed an end this update. The player, not while dead,
// executing or inspecting, keeps a lock and turns the camera with them, and
// gets the trait. A regular enemy that comes out rests: ends are air to it
// for RIFT.rest. The boss, the dummy, a falling or airborne enemy never cross.
function riftBodies(prev) {
  const p = G.player,
    w = G.world;
  if (
    p.state !== "dead" &&
    p.state !== "execute" &&
    p.state !== "inspect" &&
    p.state !== "held" &&
    !p.hang &&
    !airMoveHeld(p) &&
    !(p.riftCD > 0) &&
    riftMove(p, prev.p[0], prev.p[1], p.r, (A, B, x, z) => riftMeets(A, p.y, p.y + JUMP.body) && (!w.blocks.length || roomAt(w, x, z, p.y + B.y - A.y, p.r, JUMP.body)))
  ) {
    const a = riftA;
    // out of the far end at its own height, standing or in flight as they went in
    if (riftDy) {
      p.y += riftDy;
      p.topY += riftDy;
      p.sepY += riftDy;
      p.on = null;
    }
    [p.ddx, p.ddz] = riftTurn(p.ddx || 0, p.ddz || 0, a);
    [p.kx, p.kz] = riftTurn(p.kx || 0, p.kz || 0, a);
    if (p.aim !== undefined) p.aim += a;
    cam.yaw += a;
    cam.px = p.x;
    cam.pz = p.z;
    // they did not go the way between the ends, so no hazard there was met (hazardsStep)
    p.hazAt = null;
    p.iframe = Math.max(p.iframe, RIFT.safe);
    p.riftBonus = RIFT.bonusT;
    p.riftCD = RIFT.cd;
    SFX.cross();
  }
  for (const e of G.enemies) {
    if (
      e.dead ||
      e.def.boss ||
      e.def.dummy ||
      e.state === "fall" ||
      bound(e) ||
      e.hidden ||
      e.aloft
    )
      continue;
    if (e.rest > 0 || e.y > 0.3) continue;
    const q = prev.e.get(e),
      lv = e.lv || 0,
      // only between two ends on its own level, and onto its ground there
      may = (A, B, x, z) =>
        sameLevel(A.y, lv) && sameLevel(B.y, lv) && (!w.blocks.length || eWorld(e).fieldAt(x, z) >= 0);
    if (!q || !riftMove(e, q[0], q[1], e.r, may)) continue;
    [e.kx, e.kz] = riftTurn(e.kx || 0, e.kz || 0, riftA);
    e.route = null;
    e.rest = RIFT.rest;
  }
}
// a shot that crossed an end this step; a regular enemy's shot becomes the
// player's, as a parried one does. The boss's shots go through as if the
// tear were air.
function riftShot(pr, ox, oz) {
  if (pr.src && pr.src.def && pr.src.def.boss) return;
  // at the height of the tear, and out of the other at the same height over it
  if (!riftMove(pr, ox, oz, 0, (A) => riftMeets(A, pr.y, pr.y))) return;
  pr.y += riftDy;
  if (pr.lv !== undefined) pr.lv += riftDy;
  if (pr.own === "e") {
    pr.own = "p";
    pr.post = 20;
    pr.c = MAGENTA;
    pr.life = Math.max(pr.life, 1.2);
  }
}
// Whether the heights lo to hi meet the tear of the end A, RIFT.tall from its
// level: always with the jump off
function riftMeets(A, lo, hi) {
  return !jumpOn() || bandMeets(lo, hi, A.y, A.y + RIFT.tall);
}
function riftsUpdate(dt) {
  const p = G.player;
  if (p.riftCD > 0) p.riftCD -= dt;
  if (p.riftBonus > 0) p.riftBonus = Math.max(0, p.riftBonus - dt);
  for (const e of G.enemies) if (e.rest > 0) e.rest -= dt;
  for (const e of G.rifts) {
    e.t += dt;
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 3);
  }
  const n = G.rifts.length;
  G.rifts = G.rifts.filter((e) => e.t < e.life);
  if (G.rifts.length < n) SFX.shut();
}
// ---- Drop: the floor opens under a pack ----
const DROP = {
  fuse: 0.5,
  r: 2.2,
  g: 22,
  // damage per metre fallen
  dmg: 4.5,
  // a landing hurts other enemies round it, never the player
  impact: { r: 1.6, dmg: 14, post: 20 },
  // the blast an execution's body lands in
  exec: { r: 3.2, dmg: 45, post: 45 },
  // the highest over its level a body falls from, a first guess: over every
  // cave's ceiling (the sewer's top is 16 m), so only a world of blocks with a
  // high one feels it
  high: 18,
};
// where something dropped at (x, z) on the level lv lands, as [x, z, level]:
// under the end of an open pair further from it, on that end's level,
// otherwise back on the spot
function dropSpot(x, z, lv) {
  if (G.rifts.length === 2) {
    const [a, b] = G.rifts,
      e = Math.hypot(a.x - x, a.z - z) > Math.hypot(b.x - x, b.z - z) ? a : b;
    return [e.x, e.z, e.y];
  }
  return [x, z, lv];
}
// A hole on the level lv, what is under (x, z) from the player's feet if not
// given. It takes only the bodies on that level (holesUpdate)
function startDrop(x, z, lv = layY(x, z)) {
  const [lx, lz, llv] = dropSpot(x, z, lv),
    h = { x, z, lv, t: 0, lx, lz, llv };
  G.holes.push(h);
  SFX.hole();
  return h;
}
// e drops out of the ceiling over the i-th of n spots round (lx, lz), onto the
// level lv (its own if not given), which becomes its level: its spot is put on
// that level's ground. It is out of the fight (state "fall") until it lands.
// kill: an execution's body.
function dropEnemy(e, lx, lz, i, n, kill, lv = e.lv || 0) {
  const w = G.world,
    L = levelOf(w, lv),
    a = (i / Math.max(1, n)) * TAU,
    rr = n > 1 ? 0.9 + e.r : 0,
    o = { x: lx + Math.sin(a) * rr, z: lz + Math.cos(a) * rr };
  for (let k = 0; k < 4; k++) L.resolve(o, e.r);
  if (L !== w) blockPush(w, o, e.r, lv, JUMP.body, 0);
  e.x = o.x;
  e.z = o.z;
  e.lv = lv;
  e.onX = o.x;
  e.onZ = o.z;
  // e.y is its height over its level: out of the ceiling, or the underside of
  // a block over the spot, no higher than DROP.high, and at least a little
  const top = Math.min(w.ceilAt(o.x, o.z), lv + DROP.high, blockUnder(w, o.x, o.z, lv, e.r));
  e.y = Math.max(0.5, top - 0.6 - lv);
  e.vy = 0;
  e.fallH = e.y;
  e.token = false;
  e.route = null;
  e.kx = e.kz = 0;
  if (!kill) {
    e.wasAware = e.aware;
    e.state = "fall";
  }
  if (G.player.lock === e) G.player.lock = null;
  // a small tear in the roof where it comes out
  sparks(o.x, e.y, o.z, 16, MAGENTA, 4, 0.5);
}
function landEnemy(e) {
  const lv = e.lv || 0;
  e.y = 0;
  e.vy = 0;
  G.shake = Math.max(G.shake, 0.5);
  SFX.thud(true);
  sparks(e.x, lv + 0.2, e.z, 20, [0.6, 0.55, 0.5], 5, 0.5);
  // an execution's body lands in one blast
  if (e.dead) {
    explode(e.x, e.z, DROP.exec.r, DROP.exec.dmg, DROP.exec.post, MAGENTA, lv);
    return;
  }
  // the impact reaches im.r up and down from its level, as a burst does
  const im = DROP.impact;
  for (const o of G.enemies)
    if (
      o !== e &&
      !o.dead &&
      o.state !== "fall" &&
      !o.aloft &&
      Math.hypot(o.x - e.x, o.z - e.z) < im.r + o.r &&
      burstReaches(o, lv, im.r)
    )
      hitEnemy(o, im.dmg, im.post, { src: "aoe", heavy: true, fx: e.x, fz: e.z });
  e.state = "idle";
  e.t = 0;
  // an area hit, as the Sapper's crush is: no ambush bonus for a fall
  hitEnemy(e, DROP.dmg * e.fallH, 30, { heavy: true, src: "aoe", fx: e.x, fz: e.z });
  if (!e.dead) {
    if (e.wasAware) alertE(e, true);
    stagger(e, CAVEIN.stag[e.type] || 1);
    // it came out of a rift: ends are air to it until its stagger and a
    // rest are over, so it does not walk straight back through the far end
    e.rest = e.dur + RIFT.rest;
  }
}
// Poison clouds: every CLOUD.tick the player and each living enemy within r
// of the middle take CLOUD.dmg. The player's tick goes round guard, knock and
// the perfect dodge (atk.dot); an enemy's is an aoe hit. A cloud goes after
// CLOUD.life. Another bloater that bursts in one adds its own cloud, so the
// loop runs over a copy.
function cloudsUpdate(dt) {
  if (!G.clouds.length) return;
  const p = G.player;
  for (const c of G.clouds.slice()) {
    // a spore cloud (a puffer's) only blots a player inside; one with no
    // kind is the bloater's poison
    const spore = c.kind === "spore";
    c.t += dt;
    c.tick += dt;
    while (c.tick >= (spore ? SPORE.tick : CLOUD.tick) - 1e-9) {
      c.tick -= spore ? SPORE.tick : CLOUD.tick;
      if (spore) {
        // it reaches its r up and down from its level, as the poison does
        if (
          p.state !== "dead" &&
          Math.hypot(p.x - c.x, p.z - c.z) < c.r &&
          atkReaches(null, { lv: c.lv, r: c.r })
        )
          blotPlayer(1);
        continue;
      }
      if (p.state !== "dead" && Math.hypot(p.x - c.x, p.z - c.z) < c.r)
        hurtPlayer(CLOUD.dmg, null, { dmg: CLOUD.dmg, dot: true, px: c.x, pz: c.z, lv: c.lv, r: c.r });
      for (const o of G.enemies.slice())
        if (
          !o.dead &&
          o.state !== "fall" &&
          !o.hidden &&
          !o.aloft &&
          Math.hypot(o.x - c.x, o.z - c.z) < c.r &&
          burstReaches(o, c.lv || 0, c.r)
        )
          hitEnemy(o, CLOUD.dmg, 0, { src: "aoe", dot: true, fx: c.x, fz: c.z });
    }
  }
  G.clouds = G.clouds.filter((c) => c.t < (c.kind === "spore" ? SPORE.life : CLOUD.life));
}
// The pools an eel has shocked are drawn lit for EEL.lit s (drawShocks).
function shocksUpdate(dt) {
  if (!G.shocks.length) return;
  for (const s of G.shocks) s.t += dt;
  G.shocks = G.shocks.filter((s) => s.t < s.dur);
}
// An aftershock of a slam (an attack's after, WARDEN2.wave): a ring rolling
// out from (x, z) on the level lv, o.wait seconds after the landing, at
// o.speed up to o.reach. Each page judges it on its own player (wavesUpdate);
// the host's player is a placeholder, so there it hurts nobody.
function waveStart(x, z, o, lv = 0) {
  G.waves.push({ x, z, lv, t: 0, o, hit: false });
}
// A wave's radius now: where it is judged and where it is drawn.
const waveR = (w) => (w.t - w.o.wait) * w.o.speed;
// A wave hurts this player once, on the step its front edge (half a band
// ahead of the radius) reaches them; hurtPlayer judges it, so a dodge, a
// parry or a guard facing its centre answers it as they answer a slam, and it
// runs along the floor (o.ground), so a jump clears it.
function wavesUpdate(dt) {
  if (!G.waves.length) return;
  const p = G.player;
  for (const w of G.waves) {
    w.t += dt;
    const o = w.o;
    if (!w.hit && waveR(w) >= Math.hypot(p.x - w.x, p.z - w.z) - o.band / 2) {
      w.hit = true;
      hurtPlayer(o.dmg, null, { dmg: o.dmg, px: w.x, pz: w.z, lv: w.lv, ground: o.ground });
    }
  }
  G.waves = G.waves.filter((w) => waveR(w) <= w.o.reach);
}
function holesUpdate(dt) {
  for (const h of G.holes) {
    h.t += dt;
    if (h.t < DROP.fuse) continue;
    const fall = G.enemies.filter(
      (e) =>
        !e.dead &&
        !e.def.boss &&
        !e.def.dummy &&
        !bound(e) &&
        !e.hidden &&
        !e.aloft &&
        e.state !== "fall" &&
        Math.hypot(e.x - h.x, e.z - h.z) < DROP.r + e.r &&
        // a hole in the floor of its own level
        sameLevel(e.lv || 0, h.lv),
    );
    fall.forEach((e, i) => dropEnemy(e, h.lx, h.lz, i, fall.length, false, h.llv));
    h.done = true;
  }
  G.holes = G.holes.filter((h) => !h.done);
}
function projUpdate(dt) {
  const p = G.player,
    w = G.world;
  for (const pr of G.projs) {
    const ox = pr.x,
      oy = pr.y,
      oz = pr.z;
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    if (pr.sl) pr.y += pr.sl * dt;
    // a shot thrown from high up (the crocodile's plates) falls to yTo, and
    // one parried back up climbs to it
    if (pr.vy)
      pr.y =
        pr.vy < 0
          ? Math.max(pr.yTo, pr.y + pr.vy * dt)
          : Math.min(pr.yTo, pr.y + pr.vy * dt);
    // a shot stops at a block in its way, and at the floor. One of the
    // player's that bursts or sticks does so there, on the level under it
    if (shotStops(w, pr, ox, oy, oz)) {
      if (pr.own === "p" && pr.kind === "sticky") plantBomb(ox, oz, null, supportAt(w, ox, oz, oy).y);
      else if (pr.own === "p" && pr.aoe) explode(ox, oz, pr.aoe, pr.dmg, pr.post, pr.c, supportAt(w, ox, oz, oy).y);
      else sparks(ox, oy, oz, 6, pr.c, 4, 0.3);
      pr.life = -1;
      continue;
    }
    if (G.rifts.length === 2)
      riftShot(pr, pr.x - pr.vx * dt, pr.z - pr.vz * dt);
    const wall = w.fieldAt(pr.x, pr.z) < 0.12,
      // where it stops, a step back from a wall, and the level under it
      bx = pr.x - pr.vx * dt,
      bz = pr.z - pr.vz * dt;
    if (pr.kind === "sticky" && (wall || pr.life <= 0)) {
      plantBomb(bx, bz, null, stopLv(w, bx, bz, pr));
      pr.life = -1;
      continue;
    }
    if (wall || pr.life <= 0) {
      if (pr.aoe) explode(bx, bz, pr.aoe, pr.dmg, pr.post, pr.c, stopLv(w, bx, bz, pr));
      else if (wall) sparks(pr.x, pr.y, pr.z, 6, pr.c, 4, 0.3);
      pr.life = -1;
      continue;
    }
    // the other player's shot in a co-op run is only drawn here
    if (pr.own === "m") continue;
    if (pr.own === "e") {
      // a shot hits the player only where it passes through them. A gun's has its own
      // reach (hr, shotNear) and push (kb), and one that was dodged (past) goes by: it may take
      // longer to than a dodge is safe
      if (!pr.past && shotNear(pr, p, dt) && shotMeets(pr, p.y, p.y + JUMP.body)) {
        const dodged = dodging(p),
          res = hurtPlayer(pr.dmg, null, {
            px: pr.x - pr.vx,
            pz: pr.z - pr.vz,
            proj: true,
            kb: pr.kb,
          });
        if (res === "parry") {
          pr.own = "p";
          pr.dmg = 30;
          pr.post = 30;
          pr.kind = "reflect";
          pr.life = 2;
          pr.c = CYAN;
          pr.heavy = true;
          const s = pr.src;
          let a = Math.atan2(-pr.vx, -pr.vz);
          if (s && !s.dead) a = Math.atan2(s.x - pr.x, s.z - pr.z);
          pr.vx = Math.sin(a) * 24;
          pr.vz = Math.cos(a) * 24;
          // a falling shot climbs back to the height of the one it came from
          if (pr.vy) {
            const live = s && !s.dead;
            pr.yTo = live ? s.y : pr.y;
            pr.vy = live ? ((s.y - pr.y) * 24) / Math.max(1, Math.hypot(s.x - pr.x, s.z - pr.z)) : 0;
          }
          // one that climbed to the player goes back down to the mouth it came from
          if (pr.sl) {
            const live = s && !s.dead;
            pr.sl = live
              ? (((s.lv || 0) + 1.25 * s.def.sc - pr.y) * 24) / Math.max(1, Math.hypot(s.x - pr.x, s.z - pr.z))
              : 0;
          }
        } else if (res !== "none" || p.iframe <= 0) pr.life = -1;
        else if (pr.hr && dodged) pr.past = true;
      }
    } else {
      for (const e of G.enemies) {
        if (
          e.dead ||
          e.state === "fall" ||
          e.hidden ||
          e.safe ||
          (pr.hitSet && pr.hitSet.has(e)) ||
          // a plate parried back flies up to the mouth it came from, over
          // everything on the floor between
          (pr.plate && e !== pr.src)
        )
          continue;
        const elv = e.lv || 0;
        if (
          Math.hypot(pr.x - e.x, pr.z - e.z) < e.r + 0.45 + (pr.rad || 0) &&
          // on another level, only where it passes through the body
          shotMeets(pr, elv, elv + (e.def.top ?? JUMP.body))
        ) {
          // what sticks or bursts on it does so on its level
          if (pr.kind === "sticky") {
            plantBomb(pr.x, pr.z, e, elv);
            pr.life = -1;
            break;
          }
          if (pr.aoe) {
            explode(pr.x, pr.z, pr.aoe, pr.dmg, pr.post, pr.c, elv);
            // a burst passes over one up in the wall, so the shot that
            // struck it lands its damage on it itself
            if (e.aloft)
              hitEnemy(e, pr.dmg, pr.post * (G.player.cls.blastPost || 1), {
                src: "aoe",
                heavy: true,
                fx: pr.x,
                fz: pr.z,
              });
            pr.life = -1;
            break;
          }
          hitEnemy(e, pr.dmg, pr.post, {
            src: pr.kind,
            heavy: pr.heavy,
            atk: pr.atk,
            // a crocodile's plate parried back, and the mouth it came from
            plate: !!pr.plate,
            mouth: pr.mouth,
            sx: pr.x - pr.vx * 0.05,
            sz: pr.z - pr.vz * 0.05,
          });
          if (pr.hitSet) pr.hitSet.add(e);
          else {
            pr.life = -1;
            break;
          }
        }
      }
    }
  }
  G.projs = G.projs.filter((q) => q.life > 0);
}
// Bodies push each other apart where their heights meet (bodyIn): with the
// jump off, or on one level, always. A player who came down on an enemy's head
// slides off it (slidePush). dt is the step's length.
function separate(dt = 1 / 60) {
  const p = G.player,
    w = G.world,
    es = G.enemies;
  for (let i = 0; i < es.length; i++) {
    const a = es[i];
    if (a.dead || a.state === "fall" || a.hidden || a.aloft) continue;
    const alv = a.lv || 0;
    for (let j = i + 1; j < es.length; j++) {
      const b = es[j];
      if (b.dead || b.state === "fall" || b.hidden || b.aloft) continue;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        d = Math.hypot(dx, dz),
        m = a.r + b.r + 0.15;
      if (d < m && d > 1e-4 && bodyIn(b, alv, alv + (a.def.top ?? JUMP.body))) {
        const k = ((m - d) / d) * 0.5,
          wa = a.def.boss || bound(a) ? 0 : b.def.boss || bound(b) ? 1 : 0.5;
        a.x -= dx * k * wa * 2;
        a.z -= dz * k * wa * 2;
        b.x += dx * k * (1 - wa) * 2;
        b.z += dz * k * (1 - wa) * 2;
      }
    }
    if (
      p.state !== "dead" &&
      !p.hang &&
      !airMoveHeld(p) &&
      p.state !== "dodge" &&
      p.state !== "blink" &&
      p.state !== "execute" &&
      a.y < 0.5 &&
      bodiesMeet(a)
    ) {
      const dx = p.x - a.x,
        dz = p.z - a.z,
        d = Math.hypot(dx, dz),
        m = a.r + p.r,
        // come down on its head: only the player moves, and a little a step
        sl = d < m ? slidePush(p, a, dx, dz, d, m, dt) : null;
      if (sl) {
        const x0 = p.x,
          z0 = p.z;
        blockWalk(w, p, sl.x, sl.z, p.r, p.y, JUMP.body, JUMP.step);
        w.resolve(p, p.r);
        // no headway that way (a wall, a block): the next step tries another
        if (Math.hypot(p.x - x0, p.z - z0) < 0.5 * Math.hypot(sl.x, sl.z))
          p.slideStuck = Math.atan2(sl.x, sl.z);
      } else if (d < m && d > 1e-4) {
        // a rooted player is not shoved: an ordinary enemy gives way. The
        // dummy, a boss and a bound body never yield, rooted or not
        const k = (m - d) / d,
          firm = a.def.dummy || a.def.boss || bound(a),
          wp = p.root > 0 && !firm ? 0 : a.def.poise || bound(a) ? 1 : 0.6;
        blockWalk(w, p, dx * k * wp, dz * k * wp, p.r, p.y, JUMP.body, JUMP.step);
        a.x -= dx * k * (1 - wp);
        a.z -= dz * k * (1 - wp);
      }
    }
    // the dummy stays on its spot, even inside a cave-in's rubble. Any other
    // is kept on the ground of its level, and out of its blocks exactly: the
    // level's field, on a grid of 1 m, makes a block's outer corner up to
    // 0.15 m too far
    if (a.y < 0.5 && !a.def.dummy && !dozing(a)) {
      const L = eWorld(a);
      L.resolve(a, a.r);
      if (L !== w) {
        blockPush(w, a, a.r, a.lv || 0, JUMP.body, 0);
        levelKeep(a, L);
      }
    }
  }
  w.resolve(p, p.r);
  // a slide ends once the player is clear of that body
  const s = p.slide;
  if (s && (s.dead || s.hidden || Math.hypot(p.x - s.x, p.z - s.z) >= s.r + p.r - 1e-6 || !bodiesMeet(s))) p.slide = null;
  p.sepY = p.y;
}
function update(dt) {
  G.t += dt;
  G.routeN = 0;
  // a portal transition freezes the world until it has finished
  if (G.trans) {
    transUpdate(dt);
    return;
  }
  if (G.zone === "cave") G.runT += dt;
  // The boss chamber: in once within its radius, out once past the pad, so
  // standing on the line does not flicker.
  const bc = G.world.boss;
  if (!bc) G.inBoss = false;
  else {
    const bd = Math.hypot(G.player.x - bc.x, G.player.z - bc.z);
    if (bd < bc.r) G.inBoss = true;
    else if (bd > bc.r + PURSUIT.bossPad) G.inBoss = false;
  }
  if (G.grabGrace > 0) G.grabGrace = Math.max(0, G.grabGrace - dt);
  const prev = riftSnap();
  blocksWake(G.world, G.player);
  blocksStep(G.world, dt);
  courseUpdate(dt);
  towerUpdate(dt);
  // a co-op host has no player of its own, and steps its enemies itself
  if (!(NET && NET.host)) playerUpdate(dt);
  if (NET) NET.enemies(dt);
  else for (const e of G.enemies) enemyUpdate(e, dt);
  // after the enemies, so it sees this step's wind-ups
  if (G.ward) wardUpdate(dt);
  scoreUpdate(dt);
  if (prev) riftBodies(prev);
  hazardsStep(dt);
  projUpdate(dt);
  bombsUpdate(dt);
  caveUpdate(dt);
  minesUpdate(dt);
  riftsUpdate(dt);
  holesUpdate(dt);
  cloudsUpdate(dt);
  lanesUpdate(dt);
  tripUpdate(dt);
  blotsUpdate(dt);
  shocksUpdate(dt);
  wavesUpdate(dt);
  if (G.seal) sealUpdate(dt);
  darkUpdate(dt);
  for (const q of G.pending) {
    q.t -= dt;
    if (q.t <= 0) {
      explode(q.x, q.z, q.r, q.dmg, q.post, q.c, q.lv);
      G.flashWhite = 0.4;
    }
  }
  G.pending = G.pending.filter((q) => q.t > 0);
  separate(dt);
  for (const e of G.enemies)
    if (!e.dead && e.state !== "fall" && EBEH[e.type] && EBEH[e.type].foot)
      keepFooting(e);
  G.enemies = G.enemies.filter((e) => !e.gone);
  for (const q of G.parts) {
    q.t += dt;
    q.vy -= q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    const fl = q.fl === undefined ? 0.05 : q.fl;
    if (q.y < fl) {
      q.y = fl;
      q.vy *= -0.4;
      q.vx *= 0.6;
      q.vz *= 0.6;
    }
  }
  G.parts = G.parts.filter((q) => q.t < q.life);
  for (const a of G.arcs) a.t += dt;
  G.arcs = G.arcs.filter((a) => a.t < a.dur);
  for (const r of G.rings) r.t += dt;
  G.rings = G.rings.filter((r) => r.t < r.dur);
  if (G.world.sewer) dripsUpdate(dt);
  groveSoundsUpdate(dt);
  for (const g of G.ghosts) g.t += dt;
  G.ghosts = G.ghosts.filter((g) => g.t < 0.35);
  if (G.gate) G.gate.t += dt;
  // map discovery: a room with a half width and depth (the sewer's) is seen
  // from anywhere in its rectangle and 3 m round it, a cave chamber within
  // its radius and 3 m
  const p = G.player,
    w = G.world;
  for (const n of w.nodes)
    if (
      !n.seen &&
      (n.hw > 0
        ? Math.abs(n.x - p.x) < n.hw + 3 && Math.abs(n.z - p.z) < n.hd + 3
        : Math.hypot(n.x - p.x, n.z - p.z) < n.r + 3)
    )
      n.seen = true;
  for (const e of w.edges)
    if (!e.seen) {
      for (let i = 0; i < e.pts.length; i += 2) {
        const q = e.pts[i];
        if (Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5) {
          e.seen = true;
          break;
        }
      }
    }
  // in a co-op run a death under the pause screen or a menu shows the dead
  // screen too, since the dungeon ran on under it; the leaving question stays,
  // and Keep fighting goes back to the screen it was asked from
  if (p.state === "dead" && p.t > 1.6 && G.state !== "abandon" && (G.state === "play" || (NET && NET.live)))
    G.state = "dead";
  // a local build's test switches top the player up (null in a release build)
  if (DEV) DEV.tick();
  // open portals in the hall: stepping into one asks which gate to enter
  // (gateAsk), once, and not again after "Stay out" until the player has
  // been outside every portal. A co-op page that may not ask (a friend's, or
  // the host's with a trip under way) goes to NET.onPortal with a random
  // gate of the rank built for two (today always the cave). The doorways to the
  // worlds of blocks are walked into as the portals are, and go at once (wayGo).
  if (G.zone === "hub" && p.state !== "dead" && !G.ask) {
    let at = null;
    for (const q of w.portals.concat(w.doorways)) {
      if (!q.open) continue;
      const c = portalFront(q, -PORTAL_IN);
      if (Math.hypot(c.x - p.x, c.z - p.z) < PORTAL_R) {
        at = q;
        break;
      }
    }
    if (!at) G.askOff = false;
    else if (at.to) {
      // a hall built with the jump on still stands where it has gone since
      if (jumpOn() && !G.askOff && !p.air && G.state === "play") wayGo(at);
    } else if (NET && !NET.asks()) {
      const gid = gatePick(at.rank, true);
      if (gid) NET.onPortal(gid);
    }
    // only on the play screen: in a co-op run update runs under a pause
    // or a menu too, and the question waits for play to come back
    // nor in mid-jump, where "Stay out" could not throw them clear
    else if (!G.askOff && !p.air && G.state === "play") gateAsk(at);
  }
}
