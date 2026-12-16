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
  "climb",
  "abandon",
  "ledger",
  "climbs",
  "class",
  "controls",
  "sound",
  "howto",
  "coop",
];
// screens opened on top of the title or pause screen, which Back returns to
const MENUS = ["class", "controls", "sound", "howto", "coop"];
// Settings is one screen (#scr-settings) of tabs, and each tab is a state of
// its own (its pane is #scr-<state>): controls, sound, howto, and dev in a
// local build, whose file adds its tab. The tabs are read from the tab list,
// in its order. setTab is the one Settings opens on: the last one open.
const settingsTabs = () => [...$("setTabs").querySelectorAll("[data-tab]")].map((b) => b.dataset.tab);
let setTab = "controls";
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
// The gate's menu: a mouse drag on the list past ENTER_DRAG pixels scrolls
// it, and the click that ends that drag answers nothing (enterDragged), so
// a drag let go over a row never picks it. The mark is set only for a drag
// let go inside the list, the one whose click passes through it (one let go
// off it sends its click elsewhere), so it never eats a later Enter or A. A finger scrolls the list as the
// browser does, and a scroll there is never a click.
const ENTER_DRAG = 6;
let enterDrag = null,
  enterDragged = false;
// Fills the question's screen for G.ask: with HUB_OPT.pick the rank's name
// over the gate's menu, a row for every gate of the rank in GATES' order
// (one not open on this page greyed, "Sealed", and disabled), Random and
// Stay out; without it the old question, "Enter E-rank gate?", Enter (a
// random open gate) and Stay out. Returns what has the focus first: the
// first open row, or Enter, marked data-padfirst for a pad too.
function enterFill() {
  enterDrag = null;
  enterDragged = false;
  const a = G.ask,
    pick = HUB_OPT.pick,
    list = $("enterList"),
    g = a && GRADES[a.rank];
  $("enterQ").textContent = g ? (pick ? g.name : "Enter " + g.name + "?") : "";
  list.hidden = !pick;
  $("btnRandom").hidden = !pick;
  $("btnEnter").hidden = pick;
  list.textContent = "";
  let first = null;
  if (a && pick)
    for (const def of rankGates(a.rank)) {
      const b = document.createElement("button"),
        n = document.createElement("span");
      b.type = "button";
      b.className = "gaterow";
      b.dataset.gate = def.id;
      n.className = "gname";
      n.textContent = def.name;
      b.append(n);
      if (archOpen(def, !!NET)) first = first || b;
      else {
        const t = document.createElement("span");
        t.className = "sealed";
        t.textContent = "Sealed";
        b.append(t);
        b.disabled = true;
      }
      list.append(b);
    }
  for (const e of $("scr-enter").querySelectorAll("[data-padfirst]")) e.removeAttribute("data-padfirst");
  first = first || (pick ? $("btnRandom") : $("btnEnter"));
  first.setAttribute("data-padfirst", "");
  return first;
}
// The keyboard's arrows at the question (the gate's, or the tower's, scr): the
// focus to the next or the previous button that can be pressed, in the screen's
// order, a row kept in the list's view.
function enterStep(dir, scr = "scr-enter") {
  const bs = [...$(scr).querySelectorAll("button")].filter((b) => !b.disabled && b.getClientRects().length > 0),
    i = bs.indexOf(document.activeElement),
    n = bs[i < 0 ? 0 : Math.max(0, Math.min(bs.length - 1, i + dir))];
  if (!n) return;
  n.focus({ preventScroll: true });
  if (n.classList.contains("gaterow")) n.scrollIntoView({ block: "nearest" });
}
// The leaving question ("abandon", leaveAsk): what was asked for and the
// screen it was asked from, and when it opened, for the same guard.
let abandonFor = null,
  abandonAt = 0;
function show(state) {
  // a plaque closes at once when play stops
  if (state !== "play") closePlaque(true);
  // the portal's question, named by its rank; any other
  // screen ends one that was open, and the gate asks again if the player is
  // still in it
  let enterFirst = null;
  if (state === "enter") {
    enterFirst = enterFill();
    enterAt = performance.now();
  } else G.ask = null;
  // the tower's question, as the gate's: a screen that covers it ends it, and the doorway
  // asks again if the player is still in it
  if (state === "climb") {
    enterFirst = climbFill();
    climbAt = performance.now();
  } else G.askClimb = null;
  if (state === "abandon") abandonAt = performance.now();
  // the ledgers are open only in their states: a world that went under one put
  // the state back to play before the frame loop took the screen down
  const ledgerUp = G.state === "ledger" && $("scr-ledger").classList.contains("show"),
    climbsUp = G.state === "climbs" && $("scr-climbs").classList.contains("show");
  G.state = state;
  // a Settings tab shows the Settings screen around its pane, with its own
  // trigger raised; another tab starts the screen at its top again
  const tabs = settingsTabs(),
    tab = tabs.includes(state),
    sets = $("scr-settings");
  if (tab && !$("scr-" + state).classList.contains("show")) sets.scrollTop = 0;
  sets.classList.toggle("show", tab);
  for (const b of $("setTabs").querySelectorAll("[data-tab]")) {
    const on = b.dataset.tab === state;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", String(on));
    // a pad lands on the open tab's trigger
    b.toggleAttribute("data-padfirst", on);
  }
  for (const s of SCREENS) {
    const e = $("scr-" + s);
    // a screen that comes up again starts at its top
    const fresh = s === state && !e.classList.contains("show");
    e.classList.toggle("show", s === state);
    if (fresh) e.scrollTop = 0;
  }
  // the gate's menu opens at its top, with the focus on its first open row
  // (or Enter), once the screen can take it
  if (enterFirst) {
    if (state === "enter") $("enterList").scrollTop = 0;
    enterFirst.focus({ preventScroll: true });
  }
  // the ledger is drawn as it shows, from the top when it opens
  if (state === "ledger") ledgerRender(!ledgerUp);
  if (state === "climbs") climbsRender(!climbsUp);
  $("hud").classList.toggle(
    "show",
    state === "play" ||
      state === "pause" ||
      state === "dead" ||
      state === "enter" ||
      state === "climb" ||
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
  // the pause screen's buttons two to a row, an odd last one alone in the
  // middle under them: Exit to main menu, when Return to base is there
  const row = $("pauseRow");
  row.classList.toggle("odd", [...row.children].filter((b) => b.style.display !== "none" && !b.hidden).length % 2 === 1);
  $("btnDeadBase").style.display = lead ? "" : "none";
  // in the tower a death sends them to its last landing, and the way out is the tower's,
  // but for who came from the hall and goes back there (toBase)
  $("deadSub").hidden = !!G.climb;
  $("deadTower").hidden = !G.climb;
  for (const id of ["btnBase", "btnDeadBase"]) $(id).textContent = G.climb && !G.climb.hall ? "Leave the tower" : "Return to base";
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
// the portal) and back to play. choice is gateAnswer's: a gate id, true for
// a random one, false for Stay out; a gate gateAnswer refuses leaves the
// question up. lock false is play's.
function enterAnswer(choice, lock) {
  if (G.state !== "enter") return;
  // a press inside the guard starts the guard again, so a run of presses
  // (attack clicks, with the freed mouse over a button) never answers
  const now = performance.now();
  if (now - enterAt < ENTER_GUARD) {
    enterAt = now;
    return;
  }
  gateAnswer(choice);
  if (G.ask) return;
  play(lock);
}
// Leaves the cave for the hall, stepping out of the portal that was used, a world of
// courses out of the hall's doorway to the test world, and the tower for where it was come
// to from: the hall, or the test world in front of its doorway (towerLeave).
// In a co-op run the host is asked to take the party there (coopBase), and
// the world arrives as a world event does.
function toBase() {
  if (G.climb && !G.climb.hall) towerLeave();
  else if (NET && NET.client) coopBase();
  else enterHub(G.climb ? "tower" : G.course ? "course" : G.gid);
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
  // a ledger's Back is play, not a menu's way back
  if (G.state === "ledger") return void ledgerClose();
  if (G.state === "climbs") return void climbsClose();
  if (G.state === "coop") coopLeaveRoom();
  show(menuBack);
}
// why is read for the class screen only: "solo" when Play solo on the main
// menu opens it, nothing when the pause screen does. "settings" opens
// Settings on the tab last open there; a tab's name opens it on that tab.
function openMenu(which, why) {
  if (which === "settings") which = settingsTabs().includes(setTab) ? setTab : settingsTabs()[0];
  if (settingsTabs().includes(which)) setTab = which;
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
  else if (which === "howto") howtoJump();
  else if (which === "sound") soundShow();
  show(which);
  // only a screen that shows can be measured
  cardsReveal();
  if (which === "coop") coopRoomOpen();
}
// Q and E on the keyboard, a pad's shoulder buttons: the next Settings tab
// (dir 1) or the one before (-1), round from the last to the first. A focus
// left on the pane that went is put on the new tab's trigger.
function settingsCycle(dir) {
  const tabs = settingsTabs(),
    i = tabs.indexOf(G.state);
  if (i < 0) return;
  const f = document.activeElement,
    lost = f && f !== document.body && $("scr-settings").contains(f);
  openMenu(tabs[(i + dir + tabs.length) % tabs.length]);
  if (lost) $("setTabs").querySelector('[data-tab="' + G.state + '"]').focus({ preventScroll: true });
}
// The class screen's forward button and its line, from classFor. Opened
// from the pause screen there is no way forward, only Back.
function classRender() {
  const b = $("btnPlay");
  b.hidden = !classFor;
  b.toggleAttribute("data-padfirst", !!classFor);
  $("classSub").hidden = !!classFor;
  // the test world, with the jump only (height.md)
  $("btnCourse").hidden = !classFor || !jumpBuild();
}
// The forward button: into the hall. A solo start clears a line a co-op
// run left on the main menu ("The host has left."), which would otherwise
// still be there after this run.
function classGo() {
  if (classFor !== "solo") return;
  coopSay("");
  play();
}
// The class screen's Test world button: the test world's middle, whose pads
// start its courses. Return to base leaves it for the hall.
function courseGo() {
  if (classFor !== "solo" || !jumpBuild()) return;
  coopSay("");
  enterCourse();
  play();
}
// Turns the jump on or off: its keys and controller button, the Controls
// screen, the touch layout and the class screen follow. Returns the new
// setting, which is never saved. The page opens with it on unless the address
// says jump=0 (boot).
function setJump(on = !jumpSwitch) {
  jumpSwitch = !!on;
  jumpBinds(jumpSwitch);
  loadOpt();
  renderControls();
  classRender();
  // null when the browser has no WebGL 2, as boot stops before TOUCH.init
  if (TOUCH.relayout) TOUCH.relayout();
  return jumpSwitch;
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
// How to play's Jump line, shown only while the jump works (jumpOn): the
// jump's and Dodge's keys as bound, for a keyboard, a touch screen and both
// pad families. With the jump off the screen is today's.
function howtoJump() {
  const li = $("howJump"),
    on = jumpOn(),
    pad = (a) =>
      '<span class="ps">' + padName(PAD_BIND[a], "ps") + '</span><span class="xb">' + padName(PAD_BIND[a], "xb") + "</span>";
  li.hidden = !on;
  li.innerHTML = on
    ? "<b>Jump</b> with <b>" +
      both(keyName(BIND.jump), "the Jump bar", pad("jump")) +
      "</b>, <b>dodge</b> with <b>" +
      both(keyName(BIND.dodge), "the Dodge button", pad("dodge")) +
      "</b>. A jump clears a slam along the floor, not a swing. Push into a ledge you just miss to hang from it; push on, or jump, to climb, and pull away to drop. Jump at a wall with a blue stripe at a slant, the stick pushed into it and along it, to wall run, and Jump again to kick off; grab a rope as you pass and swing on it with the stick; a green jump pad throws you high."
    : "";
}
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
// Sound tab's Master volume switch, the mute key and a pad's mute binding all
// come here. It is saved, and the button and the switch always show it.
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
  const b = $("btnSound"),
    sw = $("sndMaster");
  b.classList.toggle("off", !OPT.sound);
  b.setAttribute("aria-pressed", String(OPT.sound));
  b.querySelector(".sndTxt").textContent = OPT.sound ? "Sound on" : "Sound off";
  sw.setAttribute("aria-checked", String(OPT.sound));
  $("sndMasterV").textContent = OPT.sound ? "On" : "Off";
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
// every tight corner. Among blocks the least distance is camRest's, and the answer
// is to the centimetre, as the camera follows it.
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
    stop = n ? blockRay(w, vx, y0, vz, vx - fx * cp * D, y0 + sp * D, vz - fz * cp * D) : 1,
    // 0 where the line is stopped, 2 where the camera has room, else 1
    spot = (t) => {
      const x = vx - fx * cp * D * t,
        y = y0 + sp * D * t,
        z = vz - fz * cp * D * t,
        f = w.fieldAt(x, z),
        c = w.ceilAt(x, z) - y,
        up = y - w.floorAt(x, z);
      if (f < CAM_SIGHT || c < CAM_SIGHT || up < CAM_SIGHT || t > stop) return 0;
      return f >= CAM_ROOM && c >= CAM_ROOM && up >= 0.35 && (!n || blockGap(w, x, y, z) >= CAM_ROOM) ? 2 : 1;
    };
  let best = 0;
  for (let i = 1, s; i <= N && (s = spot(i / N)); i++) if (s === 2) best = i / N;
  if (n && best < 1) for (let h = 0.5 / N; h > 1e-3; h /= 2) if (spot(best + h) === 2) best += h;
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
  // leave it behind, with the player off the screen (as 0.1 did, backing off a
  // ledge with a wall at the back, seen from CAM_LEAST)
  CAM_LAG = 0.07,
  // the most it moves in a second beyond the player's own rise or fall
  CAM_RISE = 8;
function camFollow(p, dt) {
  const y = feetY(p);
  if (!p.air || p.hang) cam.lv = y;
  // on a rope, the level the feet hang at straight down, so a swing is followed up
  // and down only past CAM_UP and CAM_DOWN, as a jump is
  else if (p.rope) cam.lv = ropeRestY(p);
  const to = clamp(cam.lv, y - CAM_UP, y + CAM_DOWN),
    lag = CAM_LAG * cam.cd,
    max = (CAM_RISE + Math.abs(p.vy)) * dt;
  cam.py += clamp(clamp(damp(cam.py, to, 12, dt), to - lag, to + lag) - cam.py, -max, max);
}
// Among blocks the camera has a place to rest, worked out from where the pivot is
// now (camRest), and goes there at a capped speed (camEase). So nothing can make it
// jump, and nothing is foretold. While it is on its way a block may be between it
// and the player, or round it: that one is thinned out (R.setSee, rendering.md).
// Every number is a first guess. CAM_PULL is in m/s, CAM_TURN in rad/s.
const CAM_PULL = 25,
  CAM_TURN = 2.5,
  // what a radian up or down from the player's own pitch must gain, more to look
  // over a wall than in under a slab, and what the pitch it has counts for (camRest):
  // at 0.5 the view swung up and down by a wall 2.2 to 3.5 m high as the player went
  // to and fro; at 2, it stayed up in a slab over a player looking down
  CAM_OVER = 5.6,
  CAM_UNDER = 2.4,
  CAM_STICK = 1.5,
  // the nearest to the player a block may bring it, in metres
  CAM_LEAST = 2.2;
// Where it rests: the shoulder offset so, the distance d, and tilt, how far the
// view is raised or lowered to look over a block or in under one. The pitch is the
// player's own when no block cuts the distance there, else the one, of that and
// every 0.05 rad, that gives the most distance for its change. cam.aim, the one of
// the frame before, counts for CAM_STICK more, so that two as good do not take turns.
// Blocks never bring it nearer than CAM_LEAST: where they leave less it rests there
// all the same, in one or past it, thinned out. Rock, the vault and the floor do. near
// is the world with the blocks about the pivot, bare with none.
function camRest(near, bare, D) {
  const good = (w, v) => Math.max(CAM_LEAST, camReach(w, cam.px, cam.pz, cam.yaw, v, D, cam.py)),
    stick = (v) => (Math.abs(v - cam.aim) < 0.06 ? CAM_STICK : 0),
    own = cam.pitch,
    most = good(bare, own);
  let pitch = own,
    best = good(near, own);
  if (best < most) {
    best += stick(own);
    for (let i = -6; i <= 26; i++) {
      const v = i * 0.05,
        base = stick(v) - (v > own ? CAM_OVER * (v - own) : CAM_UNDER * (own - v));
      if (most + base <= best) continue;
      const s = Math.min(most, good(near, v)) + base;
      if (s > best) {
        best = s;
        pitch = v;
      }
    }
  }
  cam.aim = pitch;
  const so = camShoulder(near, cam.px, cam.pz, cam.yaw, pitch, D, cam.py),
    reach = (w) => camReach(w, cam.px - Math.cos(cam.yaw) * so, cam.pz + Math.sin(cam.yaw) * so, cam.yaw, pitch, D, cam.py);
  return { tilt: pitch - cam.pitch, so, d: Math.max(reach(near), Math.min(CAM_LEAST, reach(bare))) };
}
// Moves cam.tilt, cam.so and cam.cd toward it. The floor and rock stop the camera
// at once, as they do where there are no blocks, for they are not thinned out.
function camEase(D, dt) {
  const near = Object.create(G.world),
    bare = Object.create(G.world);
  near.blocks = G.world.blocks.filter((b) => blockFar(b, cam.px, cam.pz) < D + 1);
  bare.blocks = [];
  const to = camRest(near, bare, D),
    // the player's own look up or down (since cam.seen, the pitch of the frame
    // before) turns the view only as far as the place allows
    held = cam.tilt + cam.seen - cam.pitch,
    from = clamp(to.tilt, Math.min(cam.tilt, held), Math.max(cam.tilt, held)),
    turn = CAM_TURN * dt,
    pull = CAM_PULL * dt;
  cam.tilt = from + clamp(damp(from, to.tilt, 25, dt) - from, -turn, turn);
  cam.so = damp(cam.so, to.so, 10, dt);
  cam.cd = clamp(to.d < cam.cd ? to.d : damp(cam.cd, to.d, 8, dt), cam.cd - pull, cam.cd + pull);
  const x = cam.px - Math.cos(cam.yaw) * cam.so,
    z = cam.pz + Math.sin(cam.yaw) * cam.so;
  cam.cd = Math.min(cam.cd, camReach(bare, x, z, cam.yaw, cam.pitch + cam.tilt, D, cam.py));
}
function camUpdate(dt) {
  const p = G.player,
    w = G.world;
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
  cam.px = damp(cam.px, p.x, 18, dt);
  cam.pz = damp(cam.pz, p.z, 18, dt);
  camFollow(p, dt);
  const fx = Math.sin(cam.yaw),
    fz = Math.cos(cam.yaw),
    rx = -fz,
    rz = fx;
  const D = cam.dist * (p.lock && p.lock.def.boss ? 1.35 : 1);
  if (w.blocks.length) camEase(D, dt);
  else {
    cam.tilt = 0;
    const want = camShoulder(w, cam.px, cam.pz, cam.yaw, cam.pitch, D, cam.py),
      reach = (o) => camReach(w, cam.px + rx * o, cam.pz + rz * o, cam.yaw, cam.pitch, D, cam.py);
    // the pivot slides to the shoulder it wants, in quickly and out slowly; if
    // on its way it would pull the camera in where the wanted pivot would not,
    // it steps toward that pivot at once, the least that keeps the distance: a
    // short step sideways, not a dive at the player
    let so = damp(cam.so, want, want < cam.so ? 10 : 2.5, dt),
      allow = reach(so);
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
    cam.cd = allow < cam.cd ? allow : damp(cam.cd, allow, 5, dt);
  }
  cam.seen = cam.pitch;
  const cp = Math.cos(cam.pitch + cam.tilt),
    sp = Math.sin(cam.pitch + cam.tilt),
    pvx = cam.px + rx * cam.so,
    pvy = cam.py + 1.62,
    pvz = cam.pz + rz * cam.so;
  cam.x = pvx - fx * cp * cam.cd;
  cam.y = pvy + sp * cam.cd;
  cam.z = pvz - fz * cp * cam.cd;
  // how far a block near the camera's line is thinned out, not only where it
  // hides the player: while one is on the line or round the camera
  if (w.blocks.length)
    cam.thin = damp(cam.thin, blockRay(w, p.x, pvy, p.z, cam.x, cam.y, cam.z) < 1 || blockGap(w, cam.x, cam.y, cam.z) < 0.3 ? 1 : 0, 20, dt);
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
  // the tower's doorway asks the same way
  const climbing = $("scr-climb").classList.contains("show");
  if (G.state === "climb" && !climbing) show("climb");
  else if (G.state === "play" && climbing) show("play");
  // the ledger too: core opens it by its state (the lectern), and a world
  // that goes under it puts the state back to play (resetRun)
  const reading = $("scr-ledger").classList.contains("show");
  if (G.state === "ledger" && !reading) show("ledger");
  else if (G.state === "play" && reading) show("play");
  // and the tower's climbs
  const reads = $("scr-climbs").classList.contains("show");
  if (G.state === "climbs" && !reads) show("climbs");
  else if (G.state === "play" && reads) show("play");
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
  // the jump is on unless the address says jump=0, as the tests' does
  jumpSwitch = new URLSearchParams(location.search).get("jump") !== "0";
  jumpBinds(jumpSwitch);
  loadOpt();
  // an address may choose the figures (07k_rig.js), over the saved choice
  figsFromUrl(location.search);
  // the saved sound setting, before audio can start
  SFX.set(OPT.sound);
  soundShow();
  $("btnSound").addEventListener("click", toggleSound);
  $("sndMaster").addEventListener("click", toggleSound);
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
      // a key held since before the tower's question repeats as play goes on: there it is no
      // press, or it would walk them off the landing (G.climb.came)
      if (!e.repeat || !G.climb) keys[e.code] = true;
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
    // the gate's question: the arrows move the focus, Enter presses the
    // focused button and Esc stays out. Space is the dodge, which a player
    // may be pressing as they go in, so it answers nothing. The browser
    // will not lock the mouse from Esc.
    if (G.state === "enter") {
      if (["Enter", "Space", "Escape", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
      if (e.code === "ArrowUp" || e.code === "ArrowDown") enterStep(e.code === "ArrowDown" ? 1 : -1);
      if (e.repeat) return;
      // Enter presses the button that has the focus, and the first with none
      if (e.code === "Enter") {
        const f = document.activeElement,
          b = f && f.tagName === "BUTTON" && $("scr-enter").contains(f) ? f : $("scr-enter").querySelector("[data-padfirst]");
        if (b && !b.disabled) b.click();
      } else if (e.code === "Escape") enterAnswer(false, false);
      return;
    }
    // the tower's question, as the gate's: the arrows move the focus, Enter presses the
    // focused button (Carry on with none) and Esc stays out. Space, the dodge, answers
    // nothing.
    if (G.state === "climb") {
      if (["Enter", "Space", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      // its buttons lie in a row, so left and right move the focus as up and down do
      if (/^Arrow(Up|Down|Left|Right)$/.test(e.code)) enterStep(e.code === "ArrowDown" || e.code === "ArrowRight" ? 1 : -1, "scr-climb");
      if (e.repeat) return;
      if (e.code === "Enter") {
        const f = document.activeElement,
          b = f && f.tagName === "BUTTON" && $("scr-climb").contains(f) ? f : $("scr-climb").querySelector("[data-padfirst]");
        if (b && !b.disabled) b.click();
      } else if (e.code === "Escape") climbAnswer("out", false);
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
    // the ledger and the climbs': Esc closes it, Space (the dodge) does nothing, and
    // Enter presses the focused button as it would anywhere
    if (G.state === "ledger" || G.state === "climbs") {
      if (e.code === "Space" || e.code === "Escape") e.preventDefault();
      if (e.code === "Escape" && !e.repeat) (G.state === "ledger" ? ledgerClose : climbsClose)(false);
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
    // Q and E go through the Settings tabs. A key wait on the Controls tab
    // never gets here: it takes the key.
    if ((e.code === "KeyQ" || e.code === "KeyE") && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey)
      settingsCycle(e.code === "KeyE" ? 1 : -1);
  });
  // the keyboard moving the focus (body.keynav) hides the hover of a mouse
  // resting still, so only the focus is drawn as selected, until the mouse
  // moves or presses
  addEventListener(
    "keydown",
    (e) => {
      if (e.code === "Tab" || e.code === "Enter" || e.code.startsWith("Arrow")) document.body.classList.add("keynav");
    },
    true,
  );
  addEventListener("mousemove", (e) => {
    if (e.movementX || e.movementY) document.body.classList.remove("keynav");
  });
  addEventListener("pointerdown", () => document.body.classList.remove("keynav"), true);
  addEventListener("keyup", (e) => {
    keys[e.code] = false;
    // a browser may press the focused button when Space comes up even with
    // its keydown held back: at the gate's question and the tower's, and over the climbs' rows,
    // Space presses nothing
    if ((G.state === "enter" || G.state === "climb" || G.state === "climbs") && e.code === "Space") e.preventDefault();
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
  // a climb of the tower is kept when the page is hidden or closed, as it stands. A page that
  // is hidden may never come back, and pagehide is the last that is certain to be seen.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) towerSave();
  });
  addEventListener("pagehide", towerSave);
  // menus
  $("btnSolo").addEventListener("click", () => openMenu("class", "solo"));
  $("btnCoop").addEventListener("click", playOnline);
  $("btnPlay").addEventListener("click", classGo);
  $("btnCourse").addEventListener("click", courseGo);
  $("btnResume").addEventListener("click", () => play());
  $("btnEnter").addEventListener("click", () => enterAnswer(true));
  $("btnRandom").addEventListener("click", () => enterAnswer(true));
  $("btnStay").addEventListener("click", () => enterAnswer(false));
  $("btnClimbOn").addEventListener("click", () => climbAnswer("on"));
  $("btnClimbNew").addEventListener("click", () => climbAnswer("new"));
  $("btnClimbOut").addEventListener("click", () => climbAnswer("out"));
  {
    // the gate's menu: a row answers with its gate; a mouse drag scrolls the
    // list and its closing click answers nothing (ENTER_DRAG)
    const list = $("enterList");
    list.addEventListener(
      "click",
      (e) => {
        if (!enterDragged) return;
        enterDragged = false;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    );
    list.addEventListener("click", (e) => {
      const b = e.target.closest(".gaterow");
      if (b && !b.disabled) enterAnswer(b.dataset.gate);
    });
    list.addEventListener("pointerdown", (e) => {
      enterDragged = false;
      if (e.pointerType === "mouse" && e.button === 0) enterDrag = { y: e.clientY, top: list.scrollTop, moved: false };
    });
    addEventListener("pointermove", (e) => {
      if (!enterDrag) return;
      // the button came up off the window, where no pointerup reaches
      if (!(e.buttons & 1)) {
        enterDrag = null;
        return;
      }
      const dy = e.clientY - enterDrag.y;
      if (Math.abs(dy) > ENTER_DRAG) enterDrag.moved = true;
      if (enterDrag.moved) list.scrollTop = enterDrag.top - dy;
    });
    addEventListener("pointerup", (e) => {
      if (!enterDrag) return;
      // the click that ends the drag goes to what holds both ends of it, so
      // it passes through the list only when let go inside it
      enterDragged = enterDrag.moved && list.contains(e.target);
      enterDrag = null;
    });
    addEventListener("pointercancel", () => (enterDrag = null));
  }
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
  // a Settings tab's trigger opens its pane; the list is read on the click,
  // so a tab added later (the dev file's) works too
  $("setTabs").addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-tab]");
    if (b && b.dataset.tab !== G.state) openMenu(b.dataset.tab);
  });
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
  genWorld,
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
  AFLOAT,
  AIRMOVES,
  airMoveHeld,
  airMoveDrop,
  JUMPPAD,
  padLaunch,
  WALLRUN,
  wallSame,
  ROPE,
  ropeAt,
  ropeRestY,
  ROPE_LOOK,
  BLOCK_LOOK,
  blockSpeed,
  mvAt,
  STREAM,
  FALLER,
  fallAt,
  DOOR,
  doorShut,
  blocksWake,
  DANGER,
  HAZARDS,
  BLADE,
  GUN,
  gunWarn,
  WIND,
  windWarn,
  windBlow,
  windPush,
  hazardsStep,
  hazardsReset,
  hazardHit,
  atkReaches,
  shotMeets,
  waveStart,
  eelShock,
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
  COURSE_SIZES,
  genCourse,
  courseKit,
  courseLane,
  courseWorld,
  COURSE_WORLDS,
  COURSE_WAY,
  wayUnder,
  TOWER,
  TOWER_STONES,
  TOWER_BOB,
  TOWER_RUSH,
  TOWER_SWAY,
  TOWER_MAZE,
  TOWER_SECTIONS,
  genTower,
  LAVA,
  enterTower,
  towerUpdate,
  towerBack,
  towerFoes,
  towerOff,
  towerSave,
  towerGo,
  towerAnswer,
  towerLeave,
  towerCarry,
  towerNear,
  lavaHeard,
  climbClock,
  noKit,
  drawTowerLava,
  climbAnswer,
  climbsAll,
  climbOpen,
  climbKeep,
  climbEnd,
  climbBest,
  climbStale,
  climbsDrop,
  climbStored,
  climbLoad,
  climbOk,
  CLIMBS_KEY,
  CLIMBS_KEEP,
  genYard,
  YARD_LOOK,
  YARD_RUSH,
  YARD_BOB,
  YARD_SWAY,
  YARD_MAZE,
  RUSH,
  courseOf,
  courseAt,
  enterCourse,
  setJump,
  courseReset,
  courseFoes,
  COURSE_TRAP,
  levelOf,
  eWorld,
  eSees,
  canReach,
  coverSpot,
  COVER,
  inSight,
  blockFar,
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
  hubPortals,
  hubDoorways,
  gatePick,
  GATE_BY_ID,
  HUB_OPT,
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
  climbsRender,
  climbsPick,
  climbsClose,
  CB,
  WAY_LOOK,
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
  blowReaches,
  blowOpen,
  swingOpen,
  aimSlope,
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
  startGrapple,
  levelReach,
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
