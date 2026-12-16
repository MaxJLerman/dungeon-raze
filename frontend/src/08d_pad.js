// ---- controller ----
// Pads are polled once a frame. Each button of the standard mapping is merged
// across every listed pad into keys["P:i"], with taps["P:i"] on its press
// edge, and held() and hit() read those through PAD_BIND.
// the name of a pad code, such as "P:5", for a pad family ("xbox" or "ps")
function padName(code, fam) {
  if (!code) return "Unbound";
  const i = +code.slice(2),
    ps = fam === "ps",
    dpad = { 12: "D-pad up", 13: "D-pad down", 14: "D-pad left", 15: "D-pad right" };
  if (dpad[i]) return dpad[i];
  if (i === 17) return ps ? "Touchpad" : "Share";
  const names = ps
    ? ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create", "Options", "L3", "R3"]
    : ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "LS", "RS"];
  return names[i] || code;
}
// ---- the drawn controller (the Controller layout tab) ----
// Where each button's label goes: the side of the drawing ("l" labels end at
// x 232, "r" labels start at x 668), the line it sits on and the leader from
// the button to it. The D-pad, View or Create and the touchpad or Share are
// laid out in padDrawSvg, since they are labelled only when bound.
const PAD_SPOTS = {
  "P:6": { side: "l", y: 114, lead: "M338 114H240" },
  "P:4": { side: "l", y: 135, lead: "M330 135H240" },
  "P:10": { side: "l", y: 318, lead: "M405 278V318H240" },
  "P:7": { side: "r", y: 114, lead: "M562 114H660" },
  "P:5": { side: "r", y: 135, lead: "M570 135H660" },
  "P:3": { side: "r", y: 181, lead: "M556 181H660" },
  "P:1": { side: "r", y: 205, lead: "M580 205H660" },
  "P:0": { side: "r", y: 229, lead: "M556 229H660" },
  "P:2": { side: "r", y: 253, lead: "M521 216V253H660" },
  "P:11": { side: "r", y: 318, lead: "M495 278V318H660" },
};
// The controller as an SVG string, each button labelled with what `bind` (a
// table like PAD_BIND) puts on it, named for the pad family. `layout` is
// what padLayout() calls the table: while it is one of the two layouts the
// buttons they keep empty say what for. Pure, so it draws any table.
function padDrawSvg(bind, fam, layout) {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    SHORT = { mute: "Sound" },
    name = (a) => SHORT[a] || ACTIONS.find((x) => x[0] === a)[1],
    // the actions on each button, in the order of ACTIONS
    on = {};
  for (const [a] of ACTIONS) if (bind[a]) (on[bind[a]] = on[bind[a]] || []).push(a);
  const names = (c) => (on[c] || []).map(name).join(" · "),
    atk = (c) =>
      (on[c] || []).some((a) => a === "light" || a === "heavy") ? " atk" : "",
    preset = layout !== "custom";
  let leads = "",
    texts = "";
  // one label: the button's name beside what it does, the name nearest the pad
  const text = (code, side, x, y, key, act, soft) => {
    const k = (gap) => '<tspan class="pname"' + gap + ">" + esc(key) + "</tspan>",
      a = (gap) =>
        "<tspan" + (soft ? ' class="soft"' : "") + gap + ">" + esc(act) + "</tspan>",
      gap = ' dx="5"';
    texts +=
      '<text data-code="' + code + '" x="' + x + '" y="' + (y + 5) + '"' +
      (side === "l" ? ' text-anchor="end"' : side === "m" ? ' text-anchor="middle"' : "") +
      ">" + (side === "l" ? a("") + " " + k(gap) : k("") + " " + a(gap)) + "</text>";
  };
  const put = (code, side, y, key, act, soft) =>
    text(code, side, side === "l" ? 232 : 668, y, key, act, soft);
  for (const code in PAD_SPOTS) {
    const s = PAD_SPOTS[code],
      stick = code === "P:10" || code === "P:11";
    let key = padName(code, fam),
      act = names(code),
      soft = false;
    if (stick) {
      // a stick always moves or looks; its press is said after that
      const how = { sprint: "to sprint", lock: "to lock on" },
        press = (on[code] || [])
          .map((a) => how[a] || "for " + name(a).toLowerCase())
          .join(", ");
      act = (code === "P:10" ? "Move" : "Look") + (press ? " · press " + key + " " + press : "");
      key = code === "P:10" ? "Left stick" : "Right stick";
    } else if (!act && code === "P:0" && preset) {
      // (with the jump, both layouts hold it here and it is named as any other)
      act = "Jump (not built yet)";
      soft = true;
    }
    if (!act) continue;
    leads += s.lead;
    put(code, s.side, s.y, key, act, soft);
  }
  // the D-pad: a line for each direction that is bound, round its leader
  const dirs = ["P:12", "P:13", "P:14", "P:15"].filter((c) => on[c]);
  if (dirs.length || preset) leads += "M332 205H240";
  if (dirs.length)
    dirs.forEach((c, i) =>
      put(c, "l", 205 - (dirs.length - 1) * 11 + i * 22, padName(c, fam), names(c)),
    );
  else if (preset) put("dpad", "l", 205, "D-pad", "Empty, kept for later abilities", true);
  // View or Create and the touchpad or Share: under the pad, with no leader
  ["P:8", "P:17"]
    .filter((c) => on[c])
    .forEach((c, i) => text(c, "m", 450, 345 + i * 22, padName(c, fam), names(c)));
  const part = (code, shape) =>
      "<" + shape + ' data-btn="' + code + '" class="part' + atk(code) + '"/>',
    arm = (code, x, y, w, h) =>
      '<rect data-btn="' + code + '" class="arm' + atk(code) + '" x="' + x + '" y="' + y +
      '" width="' + w + '" height="' + h + '" rx="3"/>',
    face = (code, x, y) =>
      part(code, 'circle cx="' + x + '" cy="' + y + '" r="11"') +
      '<text class="glyph" x="' + x + '" y="' + (y + 4.5) + '">' +
      esc(padName(code, fam)) + "</text>";
  return (
    '<svg class="paddraw" viewBox="-40 84 980 304" role="img" aria-label="Your controller, with what each button does">' +
    '<path class="lead" d="' + leads + '"/>' +
    part("P:6", 'rect x="338" y="100" width="54" height="24" rx="8"') +
    part("P:7", 'rect x="508" y="100" width="54" height="24" rx="8"') +
    part("P:4", 'rect x="330" y="128" width="70" height="14" rx="7"') +
    part("P:5", 'rect x="500" y="128" width="70" height="14" rx="7"') +
    '<path class="body" d="M345 150C380 140 520 140 555 150C600 160 625 250 630 320C633 365 590 380 570 340C555 310 540 295 510 295L390 295C360 295 345 310 330 340C310 380 267 365 270 320C275 250 300 160 345 150Z"/>' +
    '<rect data-btn="P:17" class="inner' + atk("P:17") + '" x="420" y="158" width="60" height="34" rx="6"/>' +
    '<rect data-btn="P:8" class="inner' + atk("P:8") + '" x="402" y="164" width="7" height="14" rx="3"/>' +
    '<rect class="inner" x="491" y="164" width="7" height="14" rx="3"/>' +
    '<rect class="part" x="348" y="182" width="14" height="46" rx="3"/>' +
    '<rect class="part" x="332" y="198" width="46" height="14" rx="3"/>' +
    // the D-pad's four arms, up, down, left, right: lit when one attacks
    arm("P:12", 348, 182, 14, 16) +
    arm("P:13", 348, 212, 14, 16) +
    arm("P:14", 332, 198, 16, 14) +
    arm("P:15", 362, 198, 16, 14) +
    part("P:10", 'circle cx="405" cy="258" r="20"') +
    '<circle class="inner" cx="405" cy="258" r="12"/>' +
    part("P:11", 'circle cx="495" cy="258" r="20"') +
    '<circle class="inner" cx="495" cy="258" r="12"/>' +
    face("P:3", 545, 181) +
    face("P:1", 569, 205) +
    face("P:0", 545, 229) +
    face("P:2", 521, 205) +
    texts +
    "</svg>"
  );
}
// rumble per beat: duration in ms, strong and weak motor
const PAD_RUMBLE = {
  hurt: [160, 0.7, 0.4],
  gbreak: [260, 1.0, 0.6],
  parry: [90, 0, 0.9],
  heavy: [90, 0.5, 0.3],
  execute: [220, 0.8, 0.5],
  death: [500, 1.0, 1.0],
};
const PAD = {
  // true when a pad was the last input, which shows pad prompts
  active: false,
  // true while a pad is listed
  connected: false,
  // false when a listed pad does not report the standard mapping
  std: true,
  // "xbox" or "ps", from the last pad pressed
  fam: "xbox",
  // the index of the pad last pressed, which is the one that rumbles
  last: null,
  prev: {},
  famSeen: false,
  // axes of a non-standard pad that have read inside the dead zone, by
  // "index:axis"
  axOk: {},
  // left stick: x right, y forward, mag 0..1 past the dead zone
  move: { x: 0, y: 0, mag: 0 },
  // right stick, squared response: x right, y down
  look: { x: 0, y: 0 },
  // the sprint latch: a tap of the sprint button turns it on or off
  sprint: false,
  // the lock flick fires once per push, and the stick must rest in between
  flickArm: true,
  // codes that stay ignored until they are released, so a button held across
  // a screen change is not read again on the new screen
  mute: new Set(),
  // the screen the last poll saw
  screen: null,
  // menus: the focused element, where it sat in the list, the direction held
  // and the time to its next repeat, and a left stick held across a screen change
  focus: null,
  focusIdx: 0,
  rep: null,
  stickMute: false,
  // rebinding: the action waiting for a pad button, and whether every button
  // has been let go since it began. The family the Controls list last showed.
  rebind: null,
  armed: false,
  famShown: null,
  startRebind(a) {
    rebind = null;
    PAD.rebind = a;
    PAD.armed = false;
    renderControls();
  },
  endRebind() {
    PAD.rebind = null;
    PAD.armed = false;
  },
  pads() {
    try {
      const l = navigator.getGamepads ? navigator.getGamepads() : null;
      return l ? [...l].filter((p) => p && p.connected) : [];
    } catch (e) {
      return [];
    }
  },
  setActive(v) {
    const was = PAD.active;
    PAD.active = !!v;
    document.body.classList.toggle("pad", PAD.active);
    if (PAD.active !== was) PAD.prompts();
  },
  // the prompts that name buttons are drawn again for the input and family
  prompts() {
    document.body.classList.toggle("ps", PAD.fam === "ps");
    document.body.classList.toggle("xb", PAD.fam !== "ps");
    HUD.hint();
    renderPicker();
  },
  // plays a beat on the pad last pressed, while a pad is the active input.
  // A missing actuator, a throw or a rejected promise changes nothing.
  rumble(kind) {
    const r = PAD_RUMBLE[kind];
    if (!r || !PAD.active || !OPT.rumble) return;
    try {
      const list = PAD.pads(),
        p = list.find((q) => q.index === PAD.last) || list[0],
        a = p && p.vibrationActuator;
      if (!a || !a.playEffect) return;
      const res = a.playEffect("dual-rumble", {
        startDelay: 0,
        duration: r[0],
        strongMagnitude: r[1],
        weakMagnitude: r[2],
      });
      if (res && res.catch) res.catch(() => {});
    } catch (e) {}
  },
  // a button counts as down at half travel on a trigger, else when pressed
  down(b, i) {
    if (!b) return false;
    return i === 6 || i === 7 ? b.value > 0.5 : !!b.pressed;
  },
  // one axis. On a pad that does not report the standard mapping an axis may
  // rest off-centre (older Firefox puts the triggers on axes at -1), so each
  // is read as 0 until it has once been seen inside the dead zone.
  ax(p, i) {
    const v = p.axes[i] || 0;
    if (p.mapping === "standard") return v;
    const k = p.index + ":" + i;
    if (!PAD.axOk[k]) {
      if (Math.abs(v) >= 0.2) return 0;
      PAD.axOk[k] = true;
    }
    return v;
  },
  // the stick, past a radial dead zone of 0.2 and rescaled to 0..1
  stick(p, ax) {
    const x = PAD.ax(p, ax),
      y = PAD.ax(p, ax + 1),
      len = Math.hypot(x, y);
    return len < 0.2 ? 0 : Math.min(1, (len - 0.2) / 0.8);
  },
  // the stick (ax is its x axis) of whichever pad pushes it furthest, as a
  // direction scaled by its dead-zone magnitude, so an idle pad cannot cancel
  // another's push. y is the raw axis, positive for down.
  vec(list, ax) {
    let best = { x: 0, y: 0, mag: 0 };
    for (const p of list) {
      const mag = PAD.stick(p, ax);
      if (mag <= best.mag) continue;
      const x = PAD.ax(p, ax),
        y = PAD.ax(p, ax + 1),
        len = Math.hypot(x, y);
      best = { x: (x / len) * mag, y: (y / len) * mag, mag };
    }
    return best;
  },
  // "Xbox Wireless Controller" also contains "wireless controller", so a
  // bare match on that is taken for PlayStation only when it names no Xbox
  famOf(p) {
    const id = p.id || "";
    return /054c|dualsense|dualshock/i.test(id) ||
      (/wireless controller/i.test(id) && !/xbox|045e/i.test(id))
      ? "ps"
      : "xbox";
  },
  // what a pad can reach on the open screen. Key bindings are left to the
  // rebind flow.
  focusables() {
    const s = document.querySelector(".scr.show");
    // under the rotate overlay nothing can be pressed
    if (!s || document.body.classList.contains("portrait")) return [];
    return [
      ...s.querySelectorAll(
        'button, .card, input[type="range"], input[type="checkbox"]',
      ),
    ].filter(
      (e) =>
        !e.disabled &&
        !e.matches("#binds button[data-act]") &&
        e.getClientRects().length > 0,
    );
  },
  // scroll false leaves the screen where it is, for the focus a screen opens
  // on: a screen starts at its top (show), even when its first control is
  // below it, as How to play's Back is on a phone
  setFocus(el, list, scroll = true) {
    if (PAD.focus) PAD.focus.classList.remove("padfocus");
    PAD.focus = el;
    if (!el) return;
    PAD.focusIdx = Math.max(0, (list || PAD.focusables()).indexOf(el));
    el.classList.add("padfocus");
    if (scroll)
      try {
        el.scrollIntoView({ block: "nearest" });
      } catch (e) {}
  },
  // the nearest control ahead along dir, by distance along plus twice across
  nav(dir) {
    const list = PAD.focusables(),
      cur = PAD.focus;
    if (!cur || !list.includes(cur)) {
      PAD.setFocus(list[0] || null, list);
      return;
    }
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    const centre = (e) => {
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const [cx, cy] = centre(cur);
    let best = null,
      bestScore = Infinity;
    for (const e of list) {
      if (e === cur) continue;
      const [x, y] = centre(e),
        dx = x - cx,
        dy = y - cy,
        along = dx * v[0] + dy * v[1];
      if (along <= 1) continue;
      const score = along + 2 * Math.abs(dx * v[1] - dy * v[0]);
      if (score < bestScore) {
        best = e;
        bestScore = score;
      }
    }
    if (best) PAD.setFocus(best, list);
    // up or down with no control that way scrolls the screen, so a pad can
    // read a screen taller than the window past its last control
    else if (v[1]) {
      const s = cur.closest(".scr.show");
      if (s) s.scrollTop += v[1] * Math.max(40, s.clientHeight * 0.4);
    }
  },
  // one step in a direction: a range takes left and right, else focus moves
  step(dir) {
    const f = PAD.focus;
    if (f && f.matches('input[type="range"]') && (dir === "left" || dir === "right")) {
      if (dir === "right") f.stepUp();
      else f.stepDown();
      f.dispatchEvent(new Event("input", { bubbles: true }));
    } else PAD.nav(dir);
  },
  // A on the focused control
  press() {
    const f = PAD.focus;
    if (!f) return;
    if (f.matches('input[type="checkbox"]')) {
      f.checked = !f.checked;
      f.dispatchEvent(new Event("change", { bubbles: true }));
    } else f.click();
  },
  // menus: focus follows the screen, the D-pad and the left stick move it,
  // A presses and B goes back
  menu(dt, lv, screenChanged) {
    let dir = null;
    for (const [c, d] of [["P:12", "up"], ["P:13", "down"], ["P:14", "left"], ["P:15", "right"]])
      if (keys[c]) {
        dir = d;
        break;
      }
    let sd = null;
    if (lv.mag > 0.5)
      sd = Math.abs(lv.x) > Math.abs(lv.y) ? (lv.x > 0 ? "right" : "left") : lv.y > 0 ? "down" : "up";
    // a stick held across a screen change says nothing until it rests
    if (!sd) PAD.stickMute = false;
    else if (screenChanged) PAD.stickMute = true;
    if (!dir && !PAD.stickMute) dir = sd;
    const f = PAD.focus;
    if (
      screenChanged ||
      !f ||
      !f.isConnected ||
      f.getClientRects().length === 0 ||
      !f.closest(".scr.show")
    ) {
      const list = PAD.focusables();
      // a screen opens on its first control, or the one marked data-padfirst
      // where class cards come before the button
      const first = list.find((e) => e.hasAttribute("data-padfirst")) || list[0];
      PAD.setFocus(
        (screenChanged ? first : list[Math.min(PAD.focusIdx, list.length - 1)]) || null,
        list,
        !screenChanged,
      );
    }
    if (!dir) PAD.rep = null;
    else if (!PAD.rep || PAD.rep.dir !== dir) {
      PAD.rep = { dir, t: 0.35 };
      PAD.step(dir);
    } else if ((PAD.rep.t -= dt) <= 0) {
      PAD.rep.t += 0.12;
      PAD.step(dir);
    }
    const s = G.state;
    if (taps["P:0"]) {
      delete taps["P:0"];
      PAD.press();
    } else if (taps["P:1"]) {
      delete taps["P:1"];
      // a menu's Back, or a ledger's (play); Stay out at the gate's
      // question and the tower's, Keep fighting at the leaving question
      if (MENUS.includes(s) || s === "ledger" || s === "climbs") {
        const b = $("scr-" + s).querySelector("[data-back]");
        if (b) b.click();
      } else if (s === "enter") $("btnStay").click();
      else if (s === "climb") $("btnClimbOut").click();
      else if (s === "abandon") $("btnKeep").click();
    } else if (taps["P:4"] || taps["P:5"]) {
      // the shoulder buttons go through the Settings tabs (settingsCycle)
      const dir = taps["P:5"] ? 1 : -1;
      delete taps["P:4"];
      delete taps["P:5"];
      settingsCycle(dir);
    }
    // an action that changed the screen takes what is held with it
    if (G.state !== s)
      for (let i = 0; i < 18; i++)
        if (keys["P:" + i]) {
          PAD.mute.add("P:" + i);
          keys["P:" + i] = false;
          delete taps["P:" + i];
        }
  },
  // from a pad press: a pad has no pointer to lock, so play goes fullscreen
  enterPlay() {
    try {
      const r = document.documentElement.requestFullscreen();
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  },
  poll(dt) {
    const list = PAD.pads();
    const wasConnected = PAD.connected,
      wasStd = PAD.std;
    PAD.connected = list.length > 0;
    // a pad that is gone forgets which of its axes were centred
    for (const k in PAD.axOk)
      if (!list.some((p) => p.index === +k.split(":")[0])) delete PAD.axOk[k];
    PAD.std = list.every((p) => p.mapping === "standard");
    document.body.classList.toggle("padc", PAD.connected);
    // the Controls menu says so when a pad may be read wrongly
    if ((PAD.connected !== wasConnected || PAD.std !== wasStd) && G.state === "controls")
      renderControls();
    // buttons: down on any pad counts, and the press edge is against the last
    // poll's merged state, so the first press of a new pad is not lost
    const now = {},
      screenChanged = PAD.screen !== G.state;
    PAD.screen = G.state;
    let pressed = null,
      anyDown = false;
    for (let i = 0; i < 18; i++) {
      const c = "P:" + i,
        down = list.find((p) => PAD.down(p.buttons[i], i));
      if (down) anyDown = true;
      // a screen change mutes what is held now, until it is let go
      if (down && screenChanged) PAD.mute.add(c);
      if (!down) PAD.mute.delete(c);
      if (PAD.mute.has(c)) {
        keys[c] = false;
        delete taps[c];
        continue;
      }
      keys[c] = !!down;
      if (!down) continue;
      now[i] = true;
      if (!PAD.prev[i]) {
        taps[c] = true;
        if (!pressed) pressed = down;
      }
    }
    PAD.prev = now;
    // any pad press cancels a key wait that began with the mouse
    if (rebind && pressed) {
      finishRebind(null);
      for (const k in taps) if (k.startsWith("P:")) delete taps[k];
    }
    // a pad button wait takes every pad button: it ends on the next press
    // after all were let go, and Menu/Options cancels
    if (PAD.rebind) {
      if (G.state !== "controls" || !PAD.connected) {
        PAD.endRebind();
        if (G.state === "controls") renderControls();
      } else {
        if (!PAD.armed) {
          if (!anyDown) PAD.armed = true;
        } else {
          const c = taps["P:9"] ? "P:9" : PAD_CODES.find((k) => taps[k]);
          if (c) {
            PAD.mute.add(c);
            keys[c] = false;
            finishPadRebind(c === "P:9" ? null : c);
          }
        }
        for (const k in taps) if (k.startsWith("P:")) delete taps[k];
        if (PAD.rebind) for (const k in keys) if (k.startsWith("P:")) keys[k] = false;
      }
    }
    // a press may be what lets the browser start audio
    if (pressed) {
      try {
        SFX.init();
      } catch (e) {}
    }
    // a pad that was listed and is gone leaves nothing held, and pauses play
    if (wasConnected && !PAD.connected) {
      for (const k in keys) if (k.startsWith("P:")) keys[k] = false;
      for (const k in taps) if (k.startsWith("P:")) delete taps[k];
      PAD.sprint = false;
      PAD.setActive(false);
      if (G.state === "play") show("pause");
    }
    // a pad only takes over the prompts by a press or a real stick push
    let act = pressed;
    if (!act)
      for (const p of list)
        if (PAD.stick(p, 0) > 0.5 || PAD.stick(p, 2) > 0.5) act = p;
    if (act) {
      const fam = PAD.fam;
      PAD.last = act.index;
      PAD.fam = PAD.famOf(act);
      PAD.famSeen = true;
      const wasActive = PAD.active;
      PAD.setActive(true);
      if (wasActive && PAD.fam !== fam) PAD.prompts();
      if (G.state === "controls" && PAD.fam !== PAD.famShown) renderControls();
    } else if (!PAD.famSeen && list.length) PAD.fam = PAD.famOf(list[0]);
    // the pause button, and the back button of the pause screen, are fixed
    if (taps["P:9"] && (G.state === "play" || G.state === "pause")) {
      delete taps["P:9"];
      if (G.state === "play") show("pause");
      else play();
    } else if (taps["P:1"] && G.state === "pause") {
      delete taps["P:1"];
      play();
    }
    // sticks
    const lv = PAD.vec(list, 0),
      rv = PAD.vec(list, 2),
      inPlay = G.state === "play",
      p = G.player;
    PAD.move = { x: lv.x, y: -lv.y, mag: lv.mag };
    PAD.look = { x: rv.x * rv.mag, y: rv.y * rv.mag };
    if (!inPlay && !PAD.rebind) PAD.menu(dt, lv, screenChanged);
    else if (PAD.focus) PAD.setFocus(null);
    // the sound button has no pad meaning of its own, so a pad press is taken here
    if (inPlay && PAD_BIND.mute && taps[PAD_BIND.mute]) {
      delete taps[PAD_BIND.mute];
      toggleSound();
    }
    // the latch reads the tap without consuming it
    if (inPlay && PAD_BIND.sprint && taps[PAD_BIND.sprint]) PAD.sprint = !PAD.sprint;
    if (PAD.move.mag === 0 || !inPlay) PAD.sprint = false;
    if (inPlay && !(p && p.lock) && !G.insp) {
      const sn = OPT.psens * dt;
      cam.yaw -= PAD.look.x * 3.0 * sn;
      cam.pitch = clamp(
        cam.pitch + PAD.look.y * 1.8 * sn * (OPT.invY ? -1 : 1),
        -0.3,
        1.15,
      );
    }
    // a flick of the right stick while locked switches target
    // a push held past the flick line while not locked also uses up the flick,
    // so locking with the stick held does not switch at once
    if (rv.mag === 0) PAD.flickArm = true;
    else if (Math.abs(rv.x) > 0.7) {
      if (inPlay && p && p.lock && PAD.flickArm) mouse.wheel = Math.sign(rv.x);
      PAD.flickArm = false;
    }
  },
  init() {
    // the last input decides: a key, a mouse or a touch hands back to them
    const off = () => PAD.active && PAD.setActive(false);
    addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (!e.code || e.code === "Unidentified" || /^(Audio|Media)/.test(e.code)) return;
      off();
    });
    addEventListener("mousemove", (e) => {
      if (e.movementX || e.movementY) off();
    });
    addEventListener(
      "pointerdown",
      (e) => {
        // while a pad hides the buttons, a touch is only a camera drag
        if (e.pointerType === "touch" && !document.body.classList.contains("padhide")) off();
      },
      true,
    );
  },
};
