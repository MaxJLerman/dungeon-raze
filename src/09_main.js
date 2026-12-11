// ---------- input, menus, camera, loop ----------
const canvas = $("c");
// reduced motion: portal trips cut instead of fading (a test sets it with
// DF.setRM)
let RM = !!(
  window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches
);
G.rm = RM;
const SCREENS = [
  "title",
  "pause",
  "dead",
  "win",
  "enter",
  "abandon",
  "ledger",
  "class",
  "controls",
  "howto",
  "coop",
];
// screens opened on top of the title or pause screen, which Back returns to
const MENUS = ["class", "controls", "howto", "coop"];
let menuBack = "title",
  rebind = null,
  swallowClick = false;
// the Controls screen's tab: "binds", or "layout" for the controller layouts
let ctlTab = "binds";
// What the class screen was opened for: "solo" from the main menu's Play
// solo, null from the pause screen (a change mid-run). An online start has
// no class screen: its classes are chosen on the room screen.
let classFor = null;
// The gate's question ("enter", a hall gate asking whether to go in) takes
// no answer for its first ENTER_GUARD ms, counted from enterAt, so a click
// or press made before it appeared answers nothing.
const ENTER_GUARD = 350;
let enterAt = 0;
// The leaving question ("abandon", leaveAsk): what was asked for and the
// screen it was asked from, and when it opened, for the same guard.
let abandonFor = null,
  abandonAt = 0;
function show(state) {
  // a plaque closes at once when play stops
  if (state !== "play") closePlaque(true);
  // the gate's question, named by its gate's name and rank; any other
  // screen ends one that was open, and the gate asks again if the player is
  // still in it
  if (state === "enter") {
    const def = G.ask && gateDef(G.ask.gate);
    $("enterQ").textContent = def ? "Enter " + def.name + " (" + def.rank + "-rank)?" : "";
    enterAt = performance.now();
  } else G.ask = null;
  if (state === "abandon") abandonAt = performance.now();
  // the ledger is open only in its state: a world that went under it put
  // the state back to play before the frame loop took the screen down
  const ledgerUp = G.state === "ledger" && $("scr-ledger").classList.contains("show");
  G.state = state;
  for (const s of SCREENS) {
    const e = $("scr-" + s);
    // a screen that comes up again starts at its top
    const fresh = s === state && !e.classList.contains("show");
    e.classList.toggle("show", s === state);
    if (fresh) e.scrollTop = 0;
  }
  // the ledger is drawn as it shows, from the top when it opens
  if (state === "ledger") ledgerRender(!ledgerUp);
  $("hud").classList.toggle(
    "show",
    state === "play" ||
      state === "pause" ||
      state === "dead" ||
      state === "enter" ||
      state === "abandon" ||
      (MENUS.includes(state) && menuBack !== "title"),
  );
  if (state === "win") {
    const t = Math.floor(G.runT),
      m = Math.floor(t / 60),
      s = t % 60;
    $("winStats").textContent =
      G.player.cls.name +
      "   Time " +
      m +
      ":" +
      String(s).padStart(2, "0") +
      "   Kills " +
      G.kills +
      "   Deaths " +
      G.deaths +
      "   Score " +
      numText(G.run.score) +
      "   Best ×" +
      2 ** G.run.best;
  }
  // there is nowhere to return to from the hall itself, and in a co-op run
  // only the host's page leads the party back
  const lead = coopLeads();
  $("btnBase").style.display = G.zone === "hub" || !lead ? "none" : "";
  $("btnDeadBase").style.display = lead ? "" : "none";
  if (state !== "play" && document.pointerLockElement === canvas)
    document.exitPointerLock();
  if (state !== "play") {
    for (const k in keys) keys[k] = false;
    TOUCH.release();
  }
}
function lockPointer() {
  try {
    const r = canvas.requestPointerLock();
    if (r && r.catch)
      r.catch(() => {
        G.noLock = true;
      });
  } catch (e) {
    G.noLock = true;
  }
}
// lock false leaves the mouse unlocked, for a start the browser would
// refuse to lock from (an Esc press): the next click on the canvas locks it.
function play(lock) {
  // upright on a touch device the rotate overlay covers the page, and play
  // waits for the device to be turned
  if (TOUCH.on && innerHeight > innerWidth) return;
  SFX.init();
  show("play");
  TOUCH.release();
  // a touch screen has no pointer to lock, and goes fullscreen instead, and
  // so does a pad
  if (TOUCH.on) TOUCH.enterPlay();
  else if (PAD.active) PAD.enterPlay();
  else if (lock !== false) lockPointer();
  canvas.focus();
  for (const k in taps) taps[k] = false;
  mouse.dx = mouse.dy = 0;
  HUD.hint();
}
// The answer to the gate's question from its screen: nothing off that
// screen or inside its guard, else gateAnswer (the trip, or the throw out of
// the arch) and back to play. lock false is play's.
function enterAnswer(yes, lock) {
  if (G.state !== "enter") return;
  // a press inside the guard starts the guard again, so a run of presses
  // (attack clicks, with the freed mouse over a button) never answers
  const now = performance.now();
  if (now - enterAt < ENTER_GUARD) {
    enterAt = now;
    return;
  }
  gateAnswer(yes);
  play(lock);
}
// Leaves the cave for the hall, stepping out of the portal that was used.
// In a co-op run the host is asked to take the party there (coopBase), and
// the world arrives as a world event does.
function toBase() {
  if (NET && NET.client) coopBase();
  else enterHub(G.gid);
  play();
}
// Out to the main menu from the pause, death or win screen: a fresh hall
// behind it (the pause and death screens ask first, leaveAsk). enterHub ends a
// co-op run for this page first, so a friend's exit leaves the host playing
// and a host's exit closes the room.
function toTitle() {
  enterHub();
  show("title");
}
// Leaving a run asks first. Return to base and Exit to main menu, on the
// pause and death screens, call this with act "base" or "title": with a run
// at stake (runAtStake: a dungeon whose boss is alive, a run that could still
// be recorded) it remembers act and the screen it was asked from and asks
// "Abandon the run?" (the "abandon" state); otherwise it acts at once. A co-op
// host's Return to base takes both players, and its line says so while there
// is another player in the room; alone, it has the solo line.
function leaveAsk(act) {
  if (!runAtStake()) return void (act === "base" ? toBase() : toTitle());
  if (G.state === "abandon") return;
  abandonFor = { act, from: G.state };
  $("abandonSub").textContent =
    act === "base" && NET && NET.client && coopLeads() && NET.mates.length > 0
      ? "Both of you go back and the score is not recorded."
      : "Its score will not be recorded.";
  show("abandon");
}
// The answer to the leaving question: nothing off its screen or inside its
// guard (ENTER_GUARD, as the gate's, and a press inside it starts it again),
// else yes does what was asked for and no goes back to the screen it was
// asked from (in co-op a player who died under it then gets the death screen).
function abandonAnswer(yes) {
  if (G.state !== "abandon" || !abandonFor) return;
  const now = performance.now();
  if (now - abandonAt < ENTER_GUARD) {
    abandonAt = now;
    return;
  }
  const { act, from } = abandonFor;
  abandonFor = null;
  if (!yes) show(from);
  else if (act === "base") toBase();
  else toTitle();
}
// Back from a menu, by its Back button, Esc, a pad's back button (which
// clicks the button) or the Back gesture: the screen it was opened over.
// Leaving the room screen first ends a room not yet entered.
function menuGoBack() {
  // the ledger's Back is play, not a menu's way back
  if (G.state === "ledger") return void ledgerClose();
  if (G.state === "coop") coopLeaveRoom();
  show(menuBack);
}
// why is read for the class screen only: "solo" when Play solo on the main
// menu opens it, nothing when the pause screen does.
function openMenu(which, why) {
  if (!MENUS.includes(G.state)) menuBack = G.state;
  // under touch, Back from a menu over the main menu must have an entry to use
  if (menuBack === "title") TOUCH.menuOpen();
  if (which === "controls") {
    // the screen opens on Bindings
    ctlTab = "binds";
    renderControls();
  } else if (which === "class") {
    classFor = why === "solo" ? why : null;
    renderPicker();
    classRender();
  } else if (which === "coop") renderPicker();
  show(which);
  // only a screen that shows can be measured
  cardsReveal();
  if (which === "coop") coopRoomOpen();
}
// The class screen's forward button and its line, from classFor. Opened
// from the pause screen there is no way forward, only Back.
function classRender() {
  const b = $("btnPlay");
  b.hidden = !classFor;
  b.toggleAttribute("data-padfirst", !!classFor);
  $("classSub").hidden = !!classFor;
}
// The forward button: into the hall. A solo start clears a line a co-op
// run left on the main menu ("The host has left."), which would otherwise
// still be there after this run.
function classGo() {
  if (classFor !== "solo") return;
  coopSay("");
  play();
}
// Play online on the main menu: straight to the room screen, where the
// class is chosen once a room is up. A page that cannot play co-op at all
// (a file, another site's copy, no relay) is told so here, on the main
// menu, and goes no further.
function playOnline() {
  const bad = coopCheck();
  if (bad) coopSay(COOP_SAY[bad]);
  else openMenu("coop");
}

// ---- class picker ----
// the key shown beside a kit line, and the name of the touch button
const KIT_KEYS = {
  Tool: ["tool", "TOOL"],
  Ability: ["special", "ABILITY"],
  Heavy: ["heavy", "HEAVY"],
};
// text for a mouse and keyboard, for a touch screen and for a pad (the
// keyboard's when none is given); the CSS shows one
const both = (kb, touch, pad = kb) =>
  '<span class="lk-mouse">' +
  kb +
  '</span><span class="lk-touch">' +
  touch +
  '</span><span class="lk-pad">' +
  pad +
  "</span>";
// On a phone on its side the cards are one line that scrolls sideways (the
// template's short-screen rules). This brings the chosen card into it,
// clear of the side padding. A grid, or a hidden line, is left as it is.
function cardsReveal() {
  for (const line of document.querySelectorAll(".picker .cards")) {
    const on = line.querySelector(".card.on");
    if (!on || line.scrollWidth <= line.clientWidth) continue;
    const cs = getComputedStyle(line),
      a = line.getBoundingClientRect(),
      b = on.getBoundingClientRect(),
      lo = a.left + (parseFloat(cs.paddingLeft) || 0),
      hi = a.right - (parseFloat(cs.paddingRight) || 0);
    if (b.left < lo) line.scrollLeft -= lo - b.left;
    else if (b.right > hi) line.scrollLeft += b.right - hi;
  }
}
function renderPicker() {
  // a rebuilt picker keeps the focused card, the pad's and the keyboard's,
  // and how far its line of cards was scrolled
  const hosts = [...document.querySelectorAll(".picker")],
    at = hosts.map((h) => (h.firstElementChild ? h.firstElementChild.scrollLeft : 0)),
    keep = [PAD.focus, document.activeElement].map((f) => {
      const h = f && f.closest && f.closest(".picker");
      return h && f.dataset.cls ? [hosts.indexOf(h), f.dataset.cls] : null;
    });
  for (const host of hosts) {
    // the room screen's picker, and every picker during a co-op run,
    // offers the classes co-op plays and marks the one this page plays
    const run = !!(NET && NET.client),
      room = run || host.id === "coopCls",
      on = run ? G.player.clsId : room ? coopMyCls() : OPT.cls,
      ids = room ? pickable().filter(classOnline) : pickable(),
      cur = CLASSES[on];
    host.innerHTML =
      '<div class="cards">' +
      ids.map((id) => {
        const c = CLASSES[id];
        return (
          '<button type="button" class="card' +
          (id === on ? " on" : "") +
          '" data-cls="' +
          id +
          '" aria-pressed="' +
          (id === on) +
          '"><b>' +
          c.name +
          "</b><span>" +
          c.tag +
          "</span></button>"
        );
      }).join("") +
      "</div>" +
      '<div class="kit"><div class="stat">Health ' +
      cur.hp +
      "   Guard " +
      cur.posture +
      "</div>" +
      cur.kit
        .map(
          (k) =>
            "<div><b>" +
            k[0] +
            (KIT_KEYS[k[0]]
              ? " <kbd>" +
                both(
                  keyName(BIND[KIT_KEYS[k[0]][0]]),
                  KIT_KEYS[k[0]][1],
                  padName(PAD_BIND[KIT_KEYS[k[0]][0]], PAD.fam),
                ) +
                "</kbd>"
              : "") +
            "</b><span>" +
            k[1] +
            "</span></div>",
        )
        .join("") +
      "</div>";
  }
  hosts.forEach((h, i) => (h.firstElementChild.scrollLeft = at[i]));
  cardsReveal();
  const card = (k) =>
    k && hosts[k[0]].querySelector('.card[data-cls="' + k[1] + '"]');
  if (keep[0] && card(keep[0])) PAD.setFocus(card(keep[0]));
  if (keep[1] && card(keep[1])) card(keep[1]).focus();
}
// ---- controls menu ----
function renderControls() {
  // a rebuilt list keeps the pad's place in it
  const fk =
    PAD.focus && $("binds").contains(PAD.focus) ? PAD.focus.dataset.pact : null;
  PAD.famShown = PAD.fam;
  $("binds").innerHTML =
    ACTIONS.map(([a, label]) => {
      const moves = !(a in DEFAULT_PAD);
      return (
        '<div class="bind"><span>' +
        label +
        '</span><button type="button" data-act="' +
        a +
        '"' +
        (rebind === a ? ' class="wait"' : "") +
        ">" +
        (rebind === a ? "Press a key or mouse button" : keyName(BIND[a])) +
        '</button><button type="button" data-pact="' +
        a +
        '"' +
        (PAD.rebind === a ? ' class="wait"' : "") +
        (moves ? " disabled" : "") +
        ">" +
        (moves
          ? "Left stick"
          : PAD.rebind === a
            ? "Press a controller button"
            : padName(PAD_BIND[a], PAD.fam)) +
        "</button></div>"
      );
    }).join("");
  if (fk) PAD.setFocus($("binds").querySelector('[data-pact="' + fk + '"]'));
  // the Controller layout tab: the layouts as boxes, the one in use filled,
  // and the pad drawn with what every button does now
  const lay = padLayout(),
    fl = PAD.focus && $("layouts").contains(PAD.focus) ? PAD.focus.dataset.layout : null,
    box = (id, name, line, off) =>
      '<button type="button" data-layout="' + id + '" aria-pressed="' + (lay === id) + '"' +
      (lay === id ? ' class="on"' : "") + (off ? " disabled" : "") +
      "><b>" + name + "</b><span>" + line + "</span></button>";
  $("scr-controls").classList.toggle("lay", ctlTab === "layout");
  $("tabBinds").classList.toggle("on", ctlTab !== "layout");
  $("tabLayout").classList.toggle("on", ctlTab === "layout");
  $("layouts").innerHTML =
    box(
      "shoulder",
      "Shoulder attacks",
      "Strike with " + padName("P:5", PAD.fam) + " and " + padName("P:7", PAD.fam) + ".",
    ) +
    box(
      "face",
      "Face attacks",
      PAD.fam === "ps" ? "Strike with Square and Triangle." : "Strike with X and Y.",
    ) +
    // nothing to bring back until the player has bound a button themselves
    box("custom", "Custom", "Your own bindings.", !PAD_SAVE.custom);
  $("padDraw").innerHTML = padDrawSvg(PAD_BIND, PAD.fam, lay);
  if (fl) PAD.setFocus($("layouts").querySelector('[data-layout="' + fl + '"]'));
  $("sens").value = OPT.sens;
  $("sensV").textContent = OPT.sens.toFixed(2) + "×";
  $("invY").checked = OPT.invY;
  $("psens").value = OPT.psens;
  $("psensV").textContent = OPT.psens.toFixed(2) + "×";
  $("padHideTouch").checked = OPT.padHideTouch;
  $("rumble").checked = OPT.rumble;
  $("tsize").value = OPT.tsize;
  $("tsizeV").textContent = OPT.tsize.toFixed(2) + "×";
  $("topac").value = OPT.topac;
  $("topacV").textContent = Math.round(OPT.topac * 100) + "%";
  $("tnotch").checked = OPT.tnotch;
  $("pnote").hidden = !(PAD.connected && !PAD.std);
  HUD.hint();
}
function finishPadRebind(code) {
  if (code) setPadBind(PAD.rebind, code);
  PAD.endRebind();
  renderControls();
  renderPicker();
}
// ---- sound on or off ----
// The one way sound is turned on or off: the main menu's corner button, the
// pause screen's button, the mute key and a pad's mute binding all come here.
// It is saved, and both buttons always show it.
function setSound(v) {
  OPT.sound = !!v;
  SFX.set(OPT.sound);
  saveOpt();
  soundShow();
}
function toggleSound() {
  setSound(!OPT.sound);
}
function soundShow() {
  for (const id of ["btnSound", "btnSoundP"]) {
    const b = $(id);
    b.classList.toggle("off", !OPT.sound);
    b.setAttribute("aria-pressed", String(OPT.sound));
    b.querySelector(".sndTxt").textContent = OPT.sound ? "Sound on" : "Sound off";
  }
}
function finishRebind(code) {
  if (code) setBind(rebind, code);
  rebind = null;
  renderControls();
  renderPicker();
}

// How far behind the pivot (vx, py + 1.62, vz) the camera may sit, up to D,
// looking along yaw and pitch (py is the height it follows, cam.py): the furthest
// spot with room for the camera (CAM_ROOM from rock, the vault, the floor and
// blocks) that the line from the pivot reaches without passing through any of
// them (CAM_SIGHT). Only the camera's own spot needs the room. Asked of the
// whole line, a wall beside the player (the pivot sits 0.6 m to their right)
// pulled the camera in to its least distance with nothing between the two, at
// every tight corner. Among blocks the least distance gives way, as a camera in
// a block sees nothing but its inside.
const CAM_ROOM = 0.4,
  CAM_SIGHT = 0.05,
  CAM_MIN = 0.6;
function camReach(w, vx, vz, yaw, pitch, D, py = 0) {
  const fx = Math.sin(yaw),
    fz = Math.cos(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    N = 32,
    y0 = py + 1.62,
    n = w.blocks.length,
    stop = n ? blockRay(w, vx, y0, vz, vx - fx * cp * D, y0 + sp * D, vz - fz * cp * D) : 1;
  let best = 0;
  for (let i = 1; i <= N; i++) {
    const t = i / N,
      x = vx - fx * cp * D * t,
      y = y0 + sp * D * t,
      z = vz - fz * cp * D * t,
      f = w.fieldAt(x, z),
      c = w.ceilAt(x, z) - y,
      up = y - w.floorAt(x, z);
    if (f < CAM_SIGHT || c < CAM_SIGHT || up < CAM_SIGHT || t > stop) break;
    if (f >= CAM_ROOM && c >= CAM_ROOM && up >= 0.35 && (!n || blockGap(w, x, y, z) >= CAM_ROOM)) best = t;
  }
  return Math.max(n ? 0 : CAM_MIN, D * best);
}
// The shoulder offset the camera wants at (x, z): CAM_SHOULDER to the right
// when that pivot has room and its line reaches as far as the line from the
// player's centre, else none. A corner on the right cut the shoulder's line
// and pulled the camera in where the centre's line ran clear.
const CAM_SHOULDER = 0.6;
function camShoulder(w, x, z, yaw, pitch, D, py = 0) {
  const vx = x - Math.cos(yaw) * CAM_SHOULDER,
    vz = z + Math.sin(yaw) * CAM_SHOULDER,
    y = py + 1.62;
  if (w.fieldAt(vx, vz) < 0.5) return 0;
  if (w.blocks.length && (blockGap(w, vx, y, vz) < CAM_ROOM || blockRay(w, x, y, z, vx, y, vz) < 1)) return 0;
  return camReach(w, vx, vz, yaw, pitch, D, py) >= camReach(w, x, z, yaw, pitch, D, py) - 0.05
    ? CAM_SHOULDER
    : 0;
}
// The height the camera follows (cam.py): the ground's under a player who
// stands, hangs or climbs, and in the air the level they left (cam.lv) until
// they are CAM_UP over it or CAM_DOWN under it. So a hop on the spot does not bob
// the view, and a climb or a long fall is kept up with.
const CAM_UP = 1.5,
  CAM_DOWN = 0.3,
  // the furthest it lags, for each metre the camera is off: a long fall would
  // leave it behind, with the player off the screen
  CAM_LAG = 0.15;
function camFollow(p, dt) {
  const y = feetY(p);
  if (!p.air || p.hang) cam.lv = y;
  const to = clamp(cam.lv, y - CAM_UP, y + CAM_DOWN);
  const lag = CAM_LAG * cam.cd;
  cam.py = clamp(damp(cam.py, to, 12, dt), to - lag, to + lag);
}
// w with only the blocks within m of the line on the flat from (x, z) back along yaw
// for D: all that the camera behind a pivot there can meet, at any pitch
function camStrip(w, x, z, yaw, D, m) {
  const dx = -Math.sin(yaw) * D || 1e-9,
    dz = -Math.cos(yaw) * D || 1e-9,
    near = Object.create(w);
  near.blocks = w.blocks.filter((b) => {
    const p = (b.x0 - m - x) / dx,
      q = (b.x1 + m - x) / dx,
      r = (b.z0 - m - z) / dz,
      s = (b.z1 + m - z) / dz;
    return Math.max(0, Math.min(p, q), Math.min(r, s)) <= Math.min(1, Math.max(p, q), Math.max(r, s));
  });
  return near;
}
// How far back from a spot ahead (camAhead) the camera can be, raised by tilt: as
// camReach has it, but of the blocks alone. One overhead counts as in the way from
// CAM_ROOM off: the line may run on past its edge closer than that, but the camera
// then has no place to stop on it, and cannot come in under the block but by a jump.
// Less where the eye itself has less over it, or no line at all would do.
function camClear(q, tilt, D) {
  if (!q.w.blocks.length) return D;
  const pitch = cam.pitch + tilt,
    dx = -Math.sin(q.yaw) * Math.cos(pitch) * D,
    dy = Math.sin(pitch) * D,
    dz = -Math.cos(q.yaw) * Math.cos(pitch) * D,
    y = q.y + 1.62,
    N = 32;
  let t = blockRay(q.w, q.x, y, q.z, q.x + dx, y + dy, q.z + dz);
  for (const b of q.w.blocks) if (b.y0 >= y) t = Math.min(t, blockLine(b, -Math.min(CAM_ROOM, (b.y0 - y) * 0.7), q.x, y, q.z, q.x + dx, y + dy, q.z + dz));
  if (t > 0 && blockGap(q.w, q.x + dx * t, y + dy * t, q.z + dz * t) >= CAM_ROOM - 0.01) return D * t;
  for (let i = Math.floor(N * t); i > 0; i--)
    if (blockGap(q.w, q.x + (dx * i) / N, y + (dy * i) / N, q.z + (dz * i) / N) >= CAM_ROOM) return (D * i) / N;
  return 0;
}
// camClear at step i of CAM_STEP, worked out once for each spot
function camStep(q, i, D) {
  if (!q.m.has(i)) q.m.set(i, camClear(q, i * CAM_STEP, D));
  return q.m.get(i);
}
// Whether a spot ahead has room for the pivot at the shoulder, with as long a line
function camSide(q, tilt, D) {
  const x = q.x - Math.cos(q.yaw) * CAM_SHOULDER,
    z = q.z + Math.sin(q.yaw) * CAM_SHOULDER,
    y = q.y + 1.62;
  if (blockGap(q.w, x, y, z) < CAM_ROOM || blockRay(q.w, q.x, y, q.z, x, y, z) < 1) return false;
  const d = camClear({ ...q, x, z }, tilt, D);
  return d >= D - 0.05 || d >= camClear(q, tilt, D) - 0.05;
}
// Where the pivot is and where it will be CAM_TIMES from now, as spots { t, x, y, z,
// yaw, w, m }, y being the height it follows, w the blocks the camera can meet there
// (camStrip) and m what camStep has worked out: a view turned or brought in only once a
// block is in the way has to do it in one frame. Foretold by the speed the pivot has, the one the stick asks for
// (goX and goZ, so from a standing start too), the fall or the landing to come, and
// how fast the view is being turned. A body stops at a block. Returns { now, next, or }:
// next the spots to come, and or, for a player who stands, those of a start at a run
// each way, as nothing tells of that a frame before it.
const CAM_TIMES = [2, 4, 7, 12, 22, 36, 54].map((n) => n / 60);
function camAhead(D) {
  const p = G.player,
    // no further than the pivot can get, and the camera from there
    W = Object.create(G.world),
    far = p.cls.run * 1.3 * CAM_TIMES[6] + D + 1;
  W.blocks = G.world.blocks.filter((b) => blockFar(b, p.x, p.z) < far);
  const spot = (t, x, y, z, yaw) => ({ t, x, y, z, yaw, m: new Map(), w: camStrip(W, x, z, yaw, D, CAM_SHOULDER + CAM_ROOM) }),
    out = { now: spot(0, cam.px, cam.py, cam.pz, cam.yaw), next: [], or: [] },
    falls = p.air && !p.hang,
    vx0 = (p.x - cam.px) * 18,
    vz0 = (p.z - cam.pz) * 18;
  if (!W.blocks.length) return out;
  const go = (gx, gz, n) => {
    const list = [];
    let x = p.x,
      z = p.z,
      vx = vx0,
      vz = vz0,
      px = cam.px,
      pz = cam.pz,
      t = 0;
    for (const to of CAM_TIMES.slice(0, n)) {
      for (let m = Math.ceil((to - t) / 0.06), h = (to - t) / m; m > 0; m--) {
        const nx = x + (vx = damp(vx, gx, 14, h)) * h,
          nz = z + (vz = damp(vz, gz, 14, h)) * h;
        if (blockRay(W, x, p.y + 0.9, z, nx, p.y + 0.9, nz) === 1) {
          x = nx;
          z = nz;
        }
        px = damp(px, x, 18, h);
        pz = damp(pz, z, 18, h);
      }
      t = to;
      let y = p.y;
      if (falls) {
        const fy = p.y + p.vy * t - (gravity() * t * t) / 2,
          ly = supportAt(W, x, z, p.y).y;
        y = p.vy <= gravity() * t && fy <= ly ? ly : clamp(cam.py, fy - CAM_UP, fy + CAM_DOWN);
      }
      list.push(spot(t, px, y, pz, cam.yaw + (cam.spin * (1 - Math.exp(-4 * t))) / 4));
    }
    return list;
  };
  const rests = Math.hypot(vx0, vz0) < 0.5 && Math.hypot(p.goX, p.goZ) < 0.05;
  if (!rests || falls || Math.abs(cam.spin) >= 0.05 || Math.abs(cam.py - p.y) >= 0.01) out.next = go(p.goX, p.goZ, 7);
  if (rests) {
    const c = Math.cos(cam.yaw) * p.cls.run,
      n = Math.sin(cam.yaw) * p.cls.run;
    out.or = [go(n, c, 5), go(-n, -c, 5), go(c, -n, 5), go(-c, n, 5)];
  }
  return out;
}
// How far the view should be raised (or lowered, less than 0) so that blocks leave
// the camera its whole distance, or else 4 m, or else CAM_LEAST, now and where the
// pivot is going (camAhead): the least of steps of CAM_STEP. Raised, no more than
// CAM_TILT; lowered, as far as it must, as a player under a slab may look down at
// any pitch. Lowered first where what is in the way hangs over the eye. It keeps
// to its side of a block: where the view is will do before one that cannot be
// turned to without coming in to under 4 m on the way, and one that is needed may
// take it in to CAM_PASS. When none gives even CAM_LEAST, the one that gives most.
// Returns that and the distance it gives.
const CAM_LEAST = 2.2,
  CAM_PASS = 1.5,
  CAM_TILT = 0.6,
  CAM_STEP = 0.05;
function camTilt(ahead, D) {
  const spots = [ahead.now, ...ahead.next],
    // from where it is now the walls count too
    walls = (t) => (ahead.now.w.blocks.length ? camReach(ahead.now.w, cam.px, cam.pz, cam.yaw, cam.pitch + t, D, cam.py) : D),
    least = (t, f) => spots.reduce((m, q) => (m > 0 ? Math.min(m, f(q)) : 0), walls(t)),
    soonAt = (t) => least(t, (q) => camClear(q, t, D)),
    full = D - 0.2;
  if (!cam.tilt && soonAt(0) >= full) return [0, D];
  const kept = (f) => {
      const m = new Map();
      return (i) => (m.has(i) || m.set(i, f(i)), m.get(i));
    },
    soon = kept((i) => least(i * CAM_STEP, (q) => camStep(q, i, D))),
    now = kept((i) => Math.min(camStep(ahead.now, i, D), walls(i * CAM_STEP))),
    from = cam.tilt / CAM_STEP,
    // the least distance on the way from here to step i
    way = (i) => {
      let m = D;
      for (let j = i; i > from ? j > from : j < from; j += i > from ? -1 : 1) m = Math.min(m, now(j));
      return m;
    },
    flat = soon(0) * Math.cos(cam.pitch),
    // along a wall a steeper line is longer and gains nothing: only one that gets
    // the camera further off on the flat is past what was in the way
    past = (i) => !i || soon(i) * Math.cos(cam.pitch + i * CAM_STEP) > flat + 0.5,
    r = Math.cos(cam.pitch) * D,
    over = (q) => {
      const y = q.y + 1.62,
        to = [q.x - Math.sin(q.yaw) * r, y + Math.sin(cam.pitch) * D, q.z - Math.cos(q.yaw) * r];
      return q.w.blocks.some((b) => b.y0 >= y && blockLine(b, -CAM_ROOM, q.x, y, q.z, ...to) < 1);
    },
    steps = [0];
  for (const s of spots.some(over) ? [-1, 1] : [1, -1])
    for (let i = 1; i <= 32; i++) {
      const t = s * i * CAM_STEP;
      if (t > CAM_TILT + 1e-6 || cam.pitch + t > 1.3 || cam.pitch + t < -0.35) break;
      steps.push(s * i);
    }
  const needs = [full, 4, CAM_LEAST],
    fits = (i, need) => soon(i) >= need && (need === CAM_LEAST || past(i));
  for (const need of needs) {
    const here = soonAt(cam.tilt) >= need,
      room = here ? Math.min(4, need) : CAM_PASS;
    for (const i of steps) if (fits(i, need) && way(i) >= room) return [i * CAM_STEP, soon(i)];
    if (here) return [cam.tilt, soonAt(cam.tilt)];
  }
  for (const need of needs) for (const i of steps) if (fits(i, need)) return [i * CAM_STEP, soon(i)];
  let best = 0;
  for (const i of steps) if (past(i) && soon(i) > soon(best) + 0.2) best = i;
  return [best * CAM_STEP, soon(best)];
}
// How far off the camera may be now for it to keep clear at every spot of list without
// a jump: worked out backward from the last one, with the view turned no faster than
// CAM_TURN and the camera brought in at CAM_PULL. Returns it as a function of the tilt,
// the reach at that tilt now and now(i), the reach at step i of CAM_STEP; lo and hi are
// the steps the view may turn among.
const CAM_TURN = 4.8,
  CAM_PULL = 30;
function camKeep(list, D, lo, hi) {
  let v = new Map();
  // the furthest at step i (a fraction too), s seconds before v is so: to some step j
  // in that time, and no further off on the way than each step between allows
  const back = (i, s, here) => {
    const pull = CAM_PULL * s,
      m = (CAM_TURN * s) / CAM_STEP;
    let best = 0;
    for (const d of [1, -1]) {
      let way = Infinity;
      for (let j = d > 0 ? Math.ceil(i) : Math.floor(i); Math.abs(j - i) <= m && j >= lo && j <= hi; j += d) {
        best = Math.max(best, Math.min(way, v.get(j) + pull));
        way = Math.min(way, here(j) + (pull * Math.abs(j - i)) / m);
        if (way <= best) break;
      }
    }
    return best;
  };
  for (let k = list.length - 1; k >= 0; k--) {
    const u = new Map(),
      q = list[k],
      at = (i) => camStep(q, i, D);
    for (let i = lo; i <= hi; i++) u.set(i, list[k + 1] ? Math.min(at(i), back(i, list[k + 1].t - q.t, at)) : at(i));
    v = u;
  }
  return (tilt, r, now) => Math.min(r, back(tilt / CAM_STEP, list[0].t, now));
}
// Moves cam.tilt toward what camTilt wants, eased and no faster than CAM_TURN, and
// returns how far off the camera may be meanwhile. Where the next step of the turn
// would make a jump, now or in what is to come (camKeep), it waits if that is much
// better, while the camera comes in to where the turn can go on, at no more than
// CAM_JUMP. The player's own look up or down (since cam.seen, the pitch of the frame
// before) is followed as far as the place allows it and no further.
const CAM_JUMP = 45,
  // seconds the camera may wait beyond a block it should be nearer than (camUpdate)
  CAM_KEPT = 0.5;
function camLean(ahead, D, dt) {
  const w = ahead.now.w,
    held = cam.tilt + cam.seen - cam.pitch;
  cam.seen = cam.pitch;
  const [want, far] = camTilt(ahead, D),
    lists = ahead.next.length ? [ahead.next, ...ahead.or] : ahead.or;
  if (!want && !cam.tilt && far >= D - 0.2 && lists.every((l) => l.every((q) => camStep(q, 0, D) >= D - 0.2))) return D;
  const from = clamp(want, Math.min(cam.tilt, held), Math.max(cam.tilt, held)),
    max = CAM_TURN * dt,
    step = Math.abs(want - from) < 2e-3 ? want - from : clamp(damp(from, want, 20, dt) - from, -max, max),
    least = Math.max(CAM_MIN, cam.cd - CAM_JUMP * dt),
    lo = Math.floor(Math.min(from, want, -0.35 - cam.pitch) / CAM_STEP),
    hi = Math.ceil(Math.max(from, want, Math.min(CAM_TILT, 1.3 - cam.pitch)) / CAM_STEP),
    keeps = lists.map((l) => camKeep(l, D, lo, hi)),
    kept = new Map(),
    reach = (t) => (w.blocks.length ? camReach(w, cam.px, cam.pz, cam.yaw, cam.pitch + t, D, cam.py) : D),
    now = (i) => (kept.has(i) || kept.set(i, reach(i * CAM_STEP)), kept.get(i)),
    may = (t) => {
      const r = reach(t);
      return keeps.reduce((m, f) => Math.min(m, f(t, r, now)), r);
    },
    gap = (t) => {
      const d = cam.cd * Math.cos(cam.pitch + t);
      return blockGap(w, cam.px - Math.sin(cam.yaw) * d, cam.py + 1.62 + Math.sin(cam.pitch + t) * cam.cd, cam.pz - Math.cos(cam.yaw) * d);
    },
    // nor does it turn the camera up against a block it is clear of
    free = gap(from + step) >= Math.min(gap(from), 0.32);
  let t = from + step,
    off = may(t);
  const on = free ? off : Math.min(off, CAM_PASS);
  if (on < least || !free) {
    const stay = may(from);
    if (stay >= least || stay > off + 0.5) (t = from), (off = stay);
  }
  // cut there as well: away from what cuts it, if that is better
  if (reach(t) < least)
    for (const o of [from - max, from + max]) {
      const m = o >= lo * CAM_STEP && o <= hi * CAM_STEP ? may(o) : 0;
      if (m > off + 0.05) (t = o), (off = m);
    }
  cam.tilt = t;
  return Math.max(least, Math.min(off, on, far < D - 0.2 ? Math.max(far, CAM_LEAST) : D));
}
function camUpdate(dt) {
  const p = G.player;
  if (G.state === "play" && G.insp) {
    // looking at a plaque: the view is fixed on it
  } else if (G.state === "play") {
    const sn = cam.sens * OPT.sens;
    cam.yaw -= mouse.dx * sn;
    cam.pitch = clamp(
      cam.pitch + mouse.dy * sn * (OPT.invY ? -1 : 1),
      -0.3,
      1.15,
    );
    if (p.lock && !p.lock.dead) {
      cam.yaw = dampAng(
        cam.yaw,
        Math.atan2(p.lock.x - p.x, p.lock.z - p.z),
        6,
        dt,
      );
      cam.pitch = damp(cam.pitch, p.lock.def.boss ? 0.2 : 0.28, 2.5, dt);
    }
  } else if (G.state === "title") {
    // sway instead of orbiting, so the row of gates stays in view
    G.t0 += dt;
    cam.yaw = 0.45 * Math.sin(G.t0 * 0.1);
  }
  mouse.dx = mouse.dy = 0;
  // how fast the view is being turned
  cam.spin = damp(cam.spin, angDiff(cam.from, cam.yaw) / Math.max(dt, 1e-3), 20, dt);
  cam.from = cam.yaw;
  cam.px = damp(cam.px, p.x, 18, dt);
  cam.pz = damp(cam.pz, p.z, 18, dt);
  camFollow(p, dt);
  const fx = Math.sin(cam.yaw),
    fz = Math.cos(cam.yaw),
    rx = -fz,
    rz = fx;
  const D = cam.dist * (p.lock && p.lock.def.boss ? 1.35 : 1),
    boxed = G.world.blocks.length > 0,
    spots = boxed ? camAhead(D) : null,
    w = boxed ? spots.now.w : G.world,
    off = boxed ? camLean(spots, D, dt) : ((cam.tilt = 0), D),
    pitch = cam.pitch + cam.tilt,
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    // none where a block will soon be in its way
    want = spots && [spots.next, ...spots.or].some((l) => l.some((q) => q.w.blocks.length && !camSide(q, cam.tilt, D)))
      ? 0
      : camShoulder(w, cam.px, cam.pz, cam.yaw, pitch, D, cam.py),
    reach = (o) => camReach(w, cam.px + rx * o, cam.pz + rz * o, cam.yaw, pitch, D, cam.py);
  // the pivot slides to the shoulder it wants, in quickly and out slowly; if
  // on its way it would pull the camera in where the wanted pivot would not,
  // it steps toward that pivot at once, the least that keeps the distance: a
  // short step sideways, not a dive at the player
  let so = damp(cam.so, want, want < cam.so ? 10 : 2.5, dt);
  // a pivot on its way in is never left in a block, nor against one
  const tight = (o) => blockGap(w, cam.px + rx * o, cam.py + 1.62, cam.pz + rz * o) < 0.3;
  for (let i = 1, o = so; i <= 6 && tight(so); i++) so = lerp(o, want, i / 6);
  let allow = reach(so);
  if (allow < cam.cd && so !== want) {
    const a = reach(want),
      need = Math.min(cam.cd, a) - 0.05;
    if (a > allow)
      for (let i = 1; i <= 6; i++) {
        const o = i === 6 ? want : lerp(so, want, i / 6),
          r = i === 6 ? a : reach(o);
        if (r >= need || i === 6) {
          so = o;
          allow = r;
          break;
        }
      }
  }
  cam.so = so;
  const pvx = cam.px + rx * so,
    pvy = cam.py + 1.62,
    pvz = cam.pz + rz * so;
  const most = allow,
    was = cam.cd;
  allow = Math.min(allow, off);
  cam.cd = allow < cam.cd ? allow : damp(cam.cd, allow, 5, dt);
  const place = (d) => {
    cam.x = pvx - fx * cp * d;
    cam.y = pvy + sp * d;
    cam.z = pvz - fz * cp * d;
    return blockGap(w, cam.x, cam.y, cam.z) >= 0.3;
  };
  if (place(cam.cd)) cam.kept = 0;
  else {
    // too near a block there. Wanted well in, it goes in past the block,
    // by up to 1 m, and further once it has been kept out for a while. Else it goes on
    // out past it by a short step, or stays where it was, or comes in by a short step,
    // or, as the last, goes out however far.
    const near = [1, 2, 3, 4, 5, 6, 7].map((i) => i * 0.1),
      hop = cam.kept > CAM_KEPT ? D : cam.kept > CAM_KEPT / 4 ? 1.5 : 1,
      to = Math.max(CAM_MIN, was - hop);
    let d = cam.cd < was - 0.4 ? cam.cd - 0.1 : to;
    while (d > to && !place(d)) d -= 0.1;
    if (d <= to) d = [...near.map((v) => cam.cd + v), was, ...near.map((v) => was - v)].find((v) => v >= 0 && v <= most && v - was <= 0.75 && place(v));
    if (d === undefined)
      for (let i = 1; i <= 6; i++) if (place((d = lerp(cam.cd, most, i / 6)))) break;
    // kept in by a block's edge that the line only skims (a low wall behind), it steps
    // out past it once, if that is no further than it may be
    if (cam.cd > was && d === was && cam.kept > CAM_KEPT) {
      let v = cam.cd;
      while (v < allow && !place(v)) v += 0.1;
      if (v < allow || place((v = allow))) d = v;
    }
    cam.kept = d === was || d > cam.cd ? cam.kept + dt : 0;
    place((cam.cd = d));
  }
  G.shake = Math.max(0, G.shake - dt * 2.6);
  const sh = G.shake * G.shake * (RM ? 0.04 : 0.22);
  const sx = (Math.random() - 0.5) * sh,
    sy = (Math.random() - 0.5) * sh,
    sz = (Math.random() - 0.5) * sh;
  cam.fov = damp(cam.fov, p.sprint ? 1.16 : 1.08, 5, dt);
  const eye = [cam.x + sx, cam.y + sy, cam.z + sz],
    look = [
      cam.x + fx * cp * 10 + sx,
      cam.y - sp * 10 + sy,
      cam.z + fz * cp * 10 + sz,
    ];
  if (G.insp) {
    // glide to face the plaque from in front of it
    const q = G.insp.q,
      k = smooth(G.insp.k),
      f = plaqueFront(q, 1.6),
      to = [f.x, PLAQUE_Y, f.z],
      at = [q.x, PLAQUE_Y, q.z],
      L = TOUCH.on && TOUCH.layout;
    if (L) {
      // under touch the card may sit off centre, clear of the buttons: turn
      // the view so the plaque itself sits behind the card
      const off = L.close.x + L.close.w / 2 - L.W / 2,
        focal = L.H / 2 / Math.tan(cam.fov / 2),
        yaw = Math.atan2(at[0] - to[0], at[2] - to[2]),
        sh = (-off * 1.6) / focal;
      at[0] += -Math.cos(yaw) * sh;
      at[2] += Math.sin(yaw) * sh;
    }
    for (let i = 0; i < 3; i++) {
      eye[i] = lerp(eye[i], to[i], k);
      look[i] = lerp(look[i], at[i], k);
    }
  }
  R.setCam(eye[0], eye[1], eye[2], look[0], look[1], look[2], cam.fov);
}
// In a co-op run the simulation runs whatever the screen; off the play and
// dead screens nothing this player holds moves them, so a paused player
// stands where they were (and can still be hit).
function coopStill() {
  if (!(NET && NET.live) || G.state === "play" || G.state === "dead") return;
  for (const k in keys) keys[k] = false;
  for (const k in taps) taps[k] = false;
  PAD.move = { x: 0, y: 0, mag: 0 };
  TOUCH.move.x = TOUCH.move.y = TOUCH.move.mag = 0;
}
let last = 0;
function frame(now) {
  // the wall time of this whole call, simulation, render and HUD, kept in
  // R.stats.js for the frame test (dev-menu.md)
  const js0 = performance.now();
  requestAnimationFrame(frame);
  let dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!(dt > 0)) dt = 0.016;
  // tests set G.manual and poll the pads themselves
  if (!G.manual) PAD.poll(dt);
  // a co-op run's link and clock move on real time, whatever the screen
  if (NET && !G.manual) NET.frame(dt);
  // a co-op run's dungeon runs on under every screen, where this player stands
  if (!G.manual && (G.state === "play" || G.state === "dead" || (NET && NET.live))) {
    coopStill();
    let sim = dt;
    if (G.hitstop > 0) {
      G.hitstop -= dt;
      sim = 0;
    } else if (G.slowT > 0) {
      G.slowT -= dt;
      sim = dt * 0.3;
    }
    if (sim > 0) {
      const n = sim > 0.022 ? 2 : 1;
      for (let i = 0; i < n; i++) update(sim / n);
    }
    // a jump pressed while a hit holds the world still is kept for after it
    else if (jumpOn() && hit("jump")) jumpPress(G.player);
    for (const k in taps) taps[k] = false;
  }
  // nothing is simulated on the title, but its backdrop should still move
  if (G.state === "title" && !(NET && NET.live)) G.t += dt;
  camUpdate(dt);
  render();
  HUD.update(dt);
  drawBlots();
  drawSwallow();
  TOUCH.update(dt);
  if (G.state === "dead" && !$("scr-dead").classList.contains("show"))
    show("dead");
  if (G.state === "win" && !$("scr-win").classList.contains("show"))
    show("win");
  // a gate's question opens from update (gateAsk) and can be answered from
  // there too (gateAnswer, by a test or a world that went): the screen follows
  const asking = $("scr-enter").classList.contains("show");
  if (G.state === "enter" && !asking) show("enter");
  else if (G.state === "play" && asking) show("play");
  // the ledger too: core opens it by its state (the lectern), and a world
  // that goes under it puts the state back to play (resetRun)
  const reading = $("scr-ledger").classList.contains("show");
  if (G.state === "ledger" && !reading) show("ledger");
  else if (G.state === "play" && reading) show("play");
  // the leaving question goes with a world that went under it (resetRun)
  if (G.state === "play" && $("scr-abandon").classList.contains("show")) show("play");
  R.stats.js = performance.now() - js0;
}
function boot() {
  if (!R.init(canvas)) {
    const say = $("scr-title").querySelector(".sub");
    say.textContent =
      "This browser cannot start WebGL 2, so the game cannot draw. Try a recent Chrome, Edge, Firefox or Safari.";
    say.hidden = false;
    $("btnSolo").disabled = true;
    $("btnCoop").disabled = true;
    // nothing below runs, so the sound button would do nothing: take it away
    $("btnSound").hidden = true;
    return;
  }
  loadOpt();
  // an address may choose the figures (07k_rig.js), over the saved choice
  figsFromUrl(location.search);
  // the saved sound setting, before audio can start
  SFX.set(OPT.sound);
  soundShow();
  $("btnSound").addEventListener("click", toggleSound);
  $("btnSoundP").addEventListener("click", toggleSound);
  HUD.init();
  TOUCH.init();
  PAD.init();
  coopUiInit();
  enterHub();
  renderPicker();
  renderControls();
  // rebinding captures the next key or mouse button before anything else sees it
  addEventListener(
    "keydown",
    (e) => {
      // a key cancels a wait for a pad button
      if (PAD.rebind) {
        e.preventDefault();
        e.stopImmediatePropagation();
        PAD.endRebind();
        renderControls();
        return;
      }
      if (!rebind) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      finishRebind(e.code === "Escape" ? null : e.code);
    },
    true,
  );
  addEventListener(
    "mousedown",
    (e) => {
      if (!rebind) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      swallowClick = true;
      finishRebind("Mouse" + e.button);
    },
    true,
  );
  addEventListener(
    "click",
    (e) => {
      if (swallowClick) {
        swallowClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  addEventListener("keydown", (e) => {
    if (G.state === "play") {
      // a key press may be what lets the browser start audio
      try {
        SFX.init();
      } catch (err) {}
      if (!e.repeat) taps[e.code] = true;
      keys[e.code] = true;
      if (!e.ctrlKey && !e.metaKey && !/^F\d+$/.test(e.code))
        e.preventDefault();
      // with no pointer lock, the browser sends no Esc to leave, so pause here
      if (
        (e.code === "Escape" || e.code === "KeyP") &&
        document.pointerLockElement !== canvas
      )
        show("pause");
      if (e.code === BIND.mute && !e.repeat) toggleSound();
      return;
    }
    // the gate's question: Enter enters and Esc stays out. Space is the
    // dodge, which a player may be pressing as they go in, so it answers
    // nothing. The browser will not lock the mouse from Esc.
    if (G.state === "enter") {
      if (e.code === "Enter" || e.code === "Space" || e.code === "Escape")
        e.preventDefault();
      if (e.repeat) return;
      // Enter presses the button that has the focus, and enters with none
      if (e.code === "Enter")
        enterAnswer(document.activeElement !== $("btnStay"));
      else if (e.code === "Escape") enterAnswer(false, false);
      return;
    }
    // the leaving question, as the gate's: Enter presses the focused button
    // (Keep fighting with none), Esc is Keep fighting and Space, the dodge,
    // answers nothing
    if (G.state === "abandon") {
      if (e.code === "Enter" || e.code === "Space" || e.code === "Escape")
        e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Enter") abandonAnswer(document.activeElement === $("btnAbandon"));
      else if (e.code === "Escape") abandonAnswer(false);
      return;
    }
    // the ledger: Esc closes it, Space (the dodge) does nothing, and Enter
    // presses the focused button as it would anywhere
    if (G.state === "ledger") {
      if (e.code === "Space" || e.code === "Escape") e.preventDefault();
      if (e.code === "Escape" && !e.repeat) ledgerClose(false);
      return;
    }
    const idle =
      !document.activeElement ||
      document.activeElement === document.body ||
      document.activeElement === canvas;
    if ((e.code === "Enter" || e.code === "Space") && idle) {
      e.preventDefault();
      if (G.state === "dead") {
        respawn();
        play();
      } else if (G.state === "pause") play();
      // on the main menu, what Play solo does; on the class screen Play
      // solo opened, the way forward
      else if (G.state === "title") openMenu("class", "solo");
      else if (G.state === "class" && classFor) classGo();
    }
    if (e.code === "Escape" && MENUS.includes(G.state)) menuGoBack();
  });
  addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
    TOUCH.release();
  });
  canvas.addEventListener("mousedown", (e) => {
    if (G.state !== "play") return;
    e.preventDefault();
    try {
      SFX.init();
    } catch (err) {}
    if (document.pointerLockElement !== canvas && !G.noLock) lockPointer();
    taps["Mouse" + e.button] = true;
    keys["Mouse" + e.button] = true;
  });
  addEventListener("mouseup", (e) => {
    keys["Mouse" + e.button] = false;
  });
  addEventListener("mousemove", (e) => {
    if (
      G.state === "play" &&
      (document.pointerLockElement === canvas || G.noLock)
    ) {
      mouse.dx += e.movementX || 0;
      mouse.dy += e.movementY || 0;
    }
  });
  addEventListener(
    "wheel",
    (e) => {
      if (G.state === "play") mouse.wheel = e.deltaY;
    },
    { passive: true },
  );
  addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("pointerlockchange", () => {
    if (
      document.pointerLockElement !== canvas &&
      G.state === "play" &&
      !G.noLock
    )
      show("pause");
  });
  // leaving fullscreen pauses on a desktop, which touch does for itself. Only
  // a change out of fullscreen counts, not an event with nothing left to leave.
  let wasFull = false;
  document.addEventListener("fullscreenchange", () => {
    const full = !!document.fullscreenElement;
    if (!TOUCH.on && G.state === "play" && wasFull && !full) show("pause");
    wasFull = full;
  });
  document.addEventListener("pointerlockerror", () => {
    G.noLock = true;
  });
  // a co-op run's link log notes when the page is hidden and shown again
  document.addEventListener("visibilitychange", () => {
    if (CC.link) linkLogEvent(coopWall(), document.visibilityState === "hidden" ? "hidden" : "visible");
  });
  // menus
  $("btnSolo").addEventListener("click", () => openMenu("class", "solo"));
  $("btnCoop").addEventListener("click", playOnline);
  $("btnPlay").addEventListener("click", classGo);
  $("btnResume").addEventListener("click", () => play());
  $("btnEnter").addEventListener("click", () => enterAnswer(true));
  $("btnStay").addEventListener("click", () => enterAnswer(false));
  $("btnRise").addEventListener("click", () => {
    respawn();
    play();
  });
  // a run left from the pause or death screen asks first; the win screen's
  // run is cleared and recorded, and asks nothing
  $("btnAgain").addEventListener("click", toBase);
  $("btnWinExit").addEventListener("click", toTitle);
  for (const id of ["btnBase", "btnDeadBase"])
    $(id).addEventListener("click", () => leaveAsk("base"));
  for (const id of ["btnExit", "btnDeadExit"])
    $(id).addEventListener("click", () => leaveAsk("title"));
  $("btnAbandon").addEventListener("click", () => abandonAnswer(true));
  $("btnKeep").addEventListener("click", () => abandonAnswer(false));
  for (const b of document.querySelectorAll("[data-open]"))
    b.addEventListener("click", () => openMenu(b.dataset.open));
  for (const b of document.querySelectorAll("[data-back]")) b.addEventListener("click", menuGoBack);
  document.addEventListener("click", (e) => {
    const card = e.target.closest && e.target.closest(".card");
    if (card) {
      setClass(card.dataset.cls);
      // in a co-op run, in the room or from the pause menu, the host is told
      coopClsPicked();
      renderPicker();
      HUD.hint();
      const again = document.querySelector(".scr.show .card.on");
      if (again) again.focus();
      return;
    }
    // the Controls screen's tabs; a wait for a pad button ends with the tab (a
    // click while a key is waited for never gets here: it is taken as the key)
    const tab = e.target.closest && e.target.closest("#ctlTabs button");
    if (tab) {
      ctlTab = tab.id === "tabLayout" ? "layout" : "binds";
      PAD.endRebind();
      rebind = null;
      renderControls();
      return;
    }
    // a layout box sets the controller's bindings at once
    const lb = e.target.closest && e.target.closest("#layouts button[data-layout]");
    if (lb) {
      applyPadLayout(lb.dataset.layout);
      renderControls();
      renderPicker();
      return;
    }
    const pb = e.target.closest && e.target.closest("#binds button[data-pact]");
    if (pb) {
      PAD.startRebind(pb.dataset.pact);
      return;
    }
    const bb = e.target.closest && e.target.closest("#binds button[data-act]");
    if (bb) {
      PAD.endRebind();
      rebind = bb.dataset.act;
      renderControls();
    }
  });
  $("sens").addEventListener("input", (e) => {
    OPT.sens = clamp(parseFloat(e.target.value) || 1, 0.2, 3);
    $("sensV").textContent = OPT.sens.toFixed(2) + "×";
    saveOpt();
  });
  $("invY").addEventListener("change", (e) => {
    OPT.invY = e.target.checked;
    saveOpt();
  });
  $("psens").addEventListener("input", (e) => {
    OPT.psens = clamp(parseFloat(e.target.value) || 1, 0.2, 3);
    $("psensV").textContent = OPT.psens.toFixed(2) + "×";
    saveOpt();
  });
  $("padHideTouch").addEventListener("change", (e) => {
    OPT.padHideTouch = e.target.checked;
    saveOpt();
  });
  $("rumble").addEventListener("change", (e) => {
    OPT.rumble = e.target.checked;
    saveOpt();
  });
  // touch settings: each one saves and lays the buttons out again
  $("tsize").addEventListener("input", (e) => {
    OPT.tsize = clamp(parseFloat(e.target.value) || 1, 0.8, 1.2);
    $("tsizeV").textContent = OPT.tsize.toFixed(2) + "×";
    saveOpt();
    TOUCH.relayout();
  });
  $("topac").addEventListener("input", (e) => {
    OPT.topac = clamp(parseFloat(e.target.value) || 0.6, 0.2, 1);
    $("topacV").textContent = Math.round(OPT.topac * 100) + "%";
    saveOpt();
    TOUCH.relayout();
  });
  $("tnotch").addEventListener("change", (e) => {
    OPT.tnotch = e.target.checked;
    saveOpt();
    TOUCH.relayout();
  });
  $("btnDefaults").addEventListener("click", () => {
    Object.assign(BIND, DEFAULT_BINDS);
    Object.assign(PAD_BIND, DEFAULT_PAD);
    PAD_SAVE.custom = null;
    JUMP_SAVE.dodge = "Space";
    JUMP_SAVE.j = JUMP_SAVE.pad = null;
    PAD.endRebind();
    OPT.sens = 1;
    OPT.invY = false;
    OPT.psens = 1;
    OPT.padHideTouch = true;
    OPT.rumble = true;
    OPT.tsize = 1;
    OPT.topac = 0.6;
    OPT.tnotch = true;
    saveOpt();
    TOUCH.relayout();
    renderControls();
    renderPicker();
  });
  show("title");
  // an invite link opens the room screen with its code filled in
  coopInvite(location.search);
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
}
window.DF = {
  G,
  cam,
  R,
  keys,
  taps,
  mouse,
  update,
  newRun,
  enterHub,
  enterCave,
  startTrans,
  gateAnswer,
  enterAnswer,
  genHub,
  genSewer,
  genGrove,
  GROVE,
  GROVE_GLOW,
  dressGrove,
  openGate,
  bigCaveGraph,
  CRY,
  visiblePieces,
  SEWER,
  SEWER_LAMP,
  lampFlicker,
  ENV_SEWER,
  ENV_GROVE,
  TOUCH,
  PAD,
  PAD_BIND,
  DEFAULT_PAD,
  PAD_LAYOUTS,
  PAD_SAVE,
  PAD_CODES,
  padLayout,
  applyPadLayout,
  padDrawSvg,
  renderControls,
  setSound,
  DEFAULT_BINDS,
  ACTIONS,
  JUMP,
  jumpBuild,
  jumpOn,
  heightClear,
  makeBlocks,
  supportAt,
  roomAt,
  standAt,
  blockPush,
  blockWalk,
  blockUnder,
  blockRay,
  sees3,
  blockGap,
  blocksStep,
  blocksReset,
  blockWorld,
  enterBlocks,
  setPadBind,
  padName,
  keyName,
  actKey,
  SFX,
  touchLayout,
  layoutProblems,
  hexContains,
  barContains,
  hexGap,
  fieldFns,
  WATER,
  GATES,
  gateDef,
  rankGates,
  rankOpen,
  archOpen,
  CLEARED,
  clearGate,
  gateCleared,
  rankCleared,
  resetCleared,
  hubRooms,
  hubMouths,
  hubArches,
  hubFloors,
  archLightR,
  ARCH_LIGHT,
  HUB_OPT,
  hubDressing,
  kill,
  wadeOf,
  wadeMul,
  eStep,
  portalFront,
  hubPlaques,
  LIB,
  hubShelves,
  hubBooks,
  bookBinding,
  camUpdate,
  camReach,
  camShoulder,
  buildLights,
  plaqueFront,
  plaqueAt,
  lecternAt,
  ledgerOpen,
  GRADES,
  GRADE_IDS,
  respawn,
  show,
  play,
  MOVES,
  EDEF,
  RANK_SCALE,
  rankScale,
  rankDefs,
  coopTwoDefs,
  makeEnemyFig,
  FIGS,
  figFor,
  turnLimit,
  takeToken,
  threatOf,
  TAG,
  PURSUIT,
  CLASSES,
  UNLOCKED,
  classOpen,
  classOnline,
  coopBaseCls,
  HEALER,
  mendLand,
  mendStep,
  wardTarget,
  wardFirst,
  unseen,
  unveil,
  canSee,
  CLASS_IDS,
  pickable,
  unlockClass,
  renderPicker,
  BIND,
  OPT,
  setClass,
  setBind,
  toBase,
  toTitle,
  leaveAsk,
  abandonAnswer,
  hitEnemy,
  alertE,
  hurtPlayer,
  playerDie,
  SCORE,
  runFresh,
  runsAll,
  runsKeep,
  runsAdd,
  runsDrop,
  runRecord,
  runMigrate,
  gateName,
  runEnd,
  runBestKey,
  runsBest,
  runAtStake,
  LG,
  ledgerRender,
  ledgerPick,
  ledgerPin,
  ledgerFilter,
  ledgerClose,
  chainLen,
  tierNeed,
  scoreHit,
  scoreKill,
  scoreHurt,
  scoreBreak,
  grabPlayer,
  releaseHold,
  HOLD,
  startExecute,
  startCaveIn,
  RIFT,
  openRift,
  riftMove,
  riftBodies,
  DROP,
  startDrop,
  pickLock,
  aimYaw,
  aimRanged,
  explode,
  MAGENTA,
  shoot,
  fire,
  angDiff,
  plantMine,
  boomMine,
  MINE,
  CAVEIN,
  stagger,
  openPlaque,
  closePlaque,
  posePlayer,
  poseEnemy,
  EBEH,
  chooseAtk,
  BROOD,
  CLOUD,
  BLOT,
  SPORE,
  ROOT,
  rootPlayer,
  releaseRoot,
  crawlerTell,
  WAIL,
  LURK,
  wailWinding,
  clingFloor,
  scoreFighting,
  cloudsUpdate,
  blotPlayer,
  blotCover,
  blotsUpdate,
  EEL,
  SIREN,
  GRAB,
  CROC,
  crocShores,
  crocFoot,
  crocPickSpot,
  crocReset,
  MOTHER,
  motherOf,
  motherReset,
  motherStage,
  motherWither,
  laneWave,
  laneLines,
  lanesUpdate,
  tripSpike,
  tripUpdate,
  tripAmount,
  tripGhosts,
  crocMouthPlan,
  crocChunkSpot,
  crocCrossing,
  crocDropChunk,
  crocChunkLand,
  WARDEN2,
  sealRing,
  sealDoor,
  crocBloat,
  crocFallSpot,
  crocSwimNet,
  CROC_SHADOW_FADE,
  drawMouths,
  grappleTarget,
  nearestStaggered,
  EFIG,
  EPOSE,
  makeEnemy,
  separate,
  spawnEnemies,
  footOk,
  bound,
  waterFoot,
  wallFoot,
  waterGoal,
  sirenFoot,
  sirenPts,
  sirenRoom,
  sirenClear,
  sirenGap,
  sirenPick,
  sirenGo,
  sirenTell,
  sirenPatrol,
  sirenTrig,
  giveUp,
  keepFooting,
  setRoute,
  HUD,
  setPlaqueCode,
  codeText,
  inputMode,
  resetPlaqueCodes,
  openMenu,
  classFor: () => classFor,
  loadOpt,
  saveOpt,
  figsDefault,
  figsOn,
  figsFromUrl,
  RIG_LOOKS,
  RIG_BEND,
  RIG_CLIPS,
  RIG_FALLBACK,
  RIG_FADE,
  rigDraw,
  rigPose,
  rigFallback,
  RIG_UPRIGHT,
  rigStandIn,
  rigCheck,
  RIG_NEAR,
  RIG_STAT,
  rigCrowd,
  rigCrowdPick,
  render,
  ASSETS,
  SKIN,
  SKIN_MAX,
  Quat,
  clipSample,
  clipTime,
  poseBlend,
  poseMask,
  poseMats,
  net: () => NET,
  CC,
  coopBegin,
  coopEnter,
  coopEnd,
  coopMakeHost,
  coopSay,
  coopWorldSum,
  coopBuild: COOP_BUILD,
  linkLog: {
    reset: linkLogReset,
    snap: linkLogSnap,
    frame: linkLogFrame,
    jump: linkLogJump,
    buf: linkLogBuf,
    event: linkLogEvent,
    export: linkLogExport,
    save: linkLogSave,
    last: linkLogLast,
  },
  // tests: the relay's address, a stand-in for location, the next hosted seed
  coopRelay: (url) => (COOP_RELAY = url || ""),
  coopLoc: (loc) => (CR.loc = loc || null),
  coopSeed: (seed) => (CR.seed = seed === null || seed === undefined ? null : seed),
  coopInvite,
  coopInviteUrl,
  setRM: (on) => (G.rm = RM = !!on),
  sim(sec, each) {
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) {
      if (each && each(i) === false) return i;
      // as the frame loop does, for a co-op run under another screen
      coopStill();
      update(1 / 60);
      for (const k in taps) taps[k] = false;
    }
    return n;
  },
};
boot();
