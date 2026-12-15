// ---------- the ledger ----------
// The screen that lists the saved runs, shows one run's breakdown and
// compares any two (docs/notes/score.md, "The ledger"). Core opens it by
// setting G.state = "ledger" and the frame loop shows it; show("ledger")
// calls ledgerRender. Not in the co-op host copy.
// It never writes on a record: runsAll() hands out the store's own objects,
// and anything added to one would be saved. A store can be edited by hand,
// so every stored string reaches the page through textContent, and every
// number is checked before it is shown.
// sel: the record on show; pin: the pinned record or null; filter: "ALL" or
// a gate; one: a narrow screen shows the run rather than the list. Reset each
// time the screen opens.
const LG = { sel: null, pin: null, filter: "ALL", one: false };
// The ledger takes nothing for its first ENTER_GUARD ms (the gate's question's
// guard, 350 ms), counted from ledgerAt, which its opening sets: the press,
// click or tap that opened it (at the lectern a tap on the prompt, with a row
// or Back under the finger) or an attack click as it opens must not land on
// it. ledgerGuard() is true inside the guard, and a press there starts it
// again, so a run of presses never lands.
// Time alone is not enough for a press held down: at the lectern the ledger
// opens on the finger's touch, and its click comes when the finger lifts,
// on whatever is under it then, however long it was held. So a pointer's
// click (detail > 0) is taken only when its press began on the ledger:
// ledgerPressed is cleared as it opens and set by a pointerdown on it.
// Enter on a focused button, a pad's A and .click() have detail 0 and go
// to the timed guard alone.
// The tower's ledger of climbs (08i_climbs.js) has the same guard, the same press gate and
// the same helpers below, and only one of the two screens is ever up.
let ledgerAt = 0,
  ledgerPressed = false;
function ledgerGuard() {
  const now = performance.now();
  if (now - ledgerAt >= ENTER_GUARD) return false;
  ledgerAt = now;
  return true;
}
// The press gate (above) in capture on the screen scr, so that it comes before every
// control on it: a pointer's press there is noted, and a pointer's click (detail > 0) whose
// press did not begin on it goes no further.
function ledgerGate(scr) {
  scr.addEventListener(
    "pointerdown",
    () => {
      ledgerPressed = true;
    },
    true,
  );
  scr.addEventListener(
    "click",
    (e) => {
      if (e.detail > 0 && !ledgerPressed) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
}
// What a ledger's lines read, in fixed words so that they read the same in every locale:
// "28 Nov, 14:32" for a row, "28 Nov 2026" with year, "" for a time that is no date
const LG_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const lgTwo = (n) => String(n).padStart(2, "0");
function lgWhen(at, year) {
  const d = new Date(at);
  if (isNaN(d)) return "";
  const day = d.getDate() + " " + LG_MON[d.getMonth()];
  return year ? day + " " + d.getFullYear() : day + ", " + lgTwo(d.getHours()) + ":" + lgTwo(d.getMinutes());
}
// An element with a class and, if given, text: stored text only ever reaches a page this way
const lgEl = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
// A class or enemy by its name, or the id as it is stored
const lgNamed = (table, id) => (Object.hasOwn(table, id) ? table[id].name : String(id));
const lgVisible = (e) => !!e && e.getClientRects().length > 0;
// What has the focus on the screen scr, by pad and by keyboard, as keys that lgRefocus can
// find again once the screen is drawn again: a row by its data-i, a chip by its data-f, any
// other by its id
function lgHeld(scr) {
  const keyOf = (e) =>
    e && scr.contains(e) ? (e.dataset.i != null ? "i" + e.dataset.i : e.dataset.f != null ? "f" + e.dataset.f : e.id) : null;
  return { pad: keyOf(PAD.focus), kb: keyOf(document.activeElement) };
}
// Gives the focus back to what held had it, or where the screen now leaves the way on:
// fallback() is asked for an element when the control is gone or hidden
function lgRefocus(scr, held, fallback) {
  const find = (k) =>
    k && (k[0] === "i" || k[0] === "f") ? scr.querySelector("[data-" + k[0] + '="' + CSS.escape(k.slice(1)) + '"]') : k && $(k);
  const back = (k) => {
    const e = find(k);
    return lgVisible(e) ? e : fallback();
  };
  if (held.pad) PAD.setFocus(back(held.pad));
  if (held.kb) back(held.kb).focus();
}
// Draws the screen from runsAll() and LG; fresh (the screen opening) resets
// LG first: the newest record on show, no pin, every gate.
function ledgerRender(fresh) {
  const all = runsAll(),
    scr = $("scr-ledger"),
    newest = all[all.length - 1] || null;
  if (fresh) {
    ledgerAt = performance.now();
    ledgerPressed = false;
    LG.sel = newest;
    LG.pin = null;
    LG.filter = "ALL";
    LG.one = false;
  }
  // a record no longer kept is let go
  if (!all.includes(LG.sel)) LG.sel = newest;
  if (!all.includes(LG.pin)) LG.pin = null;
  const fin = Number.isFinite,
    obj = (v) => !!v && typeof v === "object" && !Array.isArray(v),
    two = lgTwo,
    when = lgWhen,
    clock = (s) => Math.floor(s / 60) + ":" + two(Math.floor(s % 60)),
    mult = (n) => "×" + numText(n),
    // a multiplier's difference names the pinned run's multiplier: ×8
    // against ×4 is "vs ×4", never "×4" (no multiplier is the difference of
    // two)
    vsMult = (v, w) => "vs " + mult(w),
    tenth = (n) => n.toFixed(1),
    named = lgNamed,
    el = lgEl,
    // the numbers a line reads: whole, or null where the record has none
    whole = (v) => (fin(v) ? Math.round(v) : null),
    killsOf = (r) => (obj(r.kills) ? Object.values(r.kills).reduce((s, n) => (fin(n) ? s + n : s), 0) : null),
    perKill = (r) => {
      const k = killsOf(r),
        l = whole(r.landed);
      if (k === null || l === null) return null;
      return k > 0 ? Math.round((l / k) * 10) / 10 : "–";
    },
    tierOf = (t) => (fin(t) && fin(2 ** t) ? 2 ** t : null),
    bossOf = (r) => (obj(r.boss) ? r.boss : null),
    bossTime = (r) => {
      const b = bossOf(r);
      return b && fin(b.secs) && b.secs >= 0 ? Math.round(b.secs) : null;
    },
    bossN = (k) => (r) => {
      const b = bossOf(r);
      return b ? whole(b[k]) : null;
    };
  // Each line: its section, label, value of a record, which way is better
  // (1 higher, -1 lower, 0 neither), its format and, where it is not the
  // format of the difference, how its difference reads.
  const LINES = [
    ["Combo", "Highest multiplier", (r) => tierOf(r.tier), 1, mult, vsMult],
    ["Combo", "Longest combo", (r) => whole(r.long), 1],
    ["Combo", "Times the combo broke", (r) => whole(r.broke), -1],
    ["Fighting", "Kills", killsOf, 1],
    ["Fighting", "Attacks landed", (r) => whole(r.landed), 0],
    ["Fighting", "Attacks per kill", perKill, -1, tenth],
    ["Fighting", "Damage dealt", (r) => whole(r.dealt), 0],
    ["Fighting", "Damage taken", (r) => whole(r.taken), -1],
    ["Fighting", "Parries", (r) => whole(r.parry), 1],
    ["Fighting", "Perfect dodges", (r) => whole(r.dodge), 1],
    ["Fighting", "Deaths", (r) => whole(r.deaths), -1],
    ["Boss", "Time to kill", bossTime, -1, clock],
    ["Boss", "Damage taken", bossN("taken"), -1],
    ["Boss", "Deaths to it", bossN("deaths"), -1],
    ["Boss", "Best multiplier held", (r) => tierOf(bossOf(r) && bossOf(r).tier), 1, mult, vsMult],
  ];
  // the best of each key, as the store keeps them
  const best = new Set(runsBest(all));
  // the rows on show, newest first; a filter with none of them is let go
  let shown = all.map((r, i) => [r, i]).reverse();
  if (LG.filter !== "ALL" && !shown.some(([r]) => r.gate === LG.filter)) LG.filter = "ALL";
  if (LG.filter !== "ALL") shown = shown.filter(([r]) => r.gate === LG.filter);
  // what has the focus, to give it back once the screen is drawn again
  const held = lgHeld(scr),
    listTop = $("lgList").scrollTop;
  scr.classList.toggle("none", !all.length);
  scr.classList.toggle("one", LG.one && !!LG.sel);
  // the chips: every gate, then one per gate with a record, in GATES' order
  // and any the game does not know after, by id
  const gates = [...new Set(all.map((r) => r.gate))].sort((a, b) => {
    const i = GATES.findIndex((d) => d.id === a),
      j = GATES.findIndex((d) => d.id === b);
    return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (a < b ? -1 : a > b ? 1 : 0);
  });
  const chips = $("lgChips");
  chips.replaceChildren();
  for (const g of ["ALL", ...gates]) {
    const b = el("button", "lg-chip" + (g === LG.filter ? " on" : ""), g === "ALL" ? "ALL GATES" : gateName(g));
    b.type = "button";
    b.dataset.f = g;
    chips.append(b);
  }
  // the rows
  const list = $("lgList");
  list.replaceChildren();
  if (!all.length) list.append(el("p", "lg-none", "No runs recorded yet."));
  for (const [r, i] of shown) {
    const b = el("button", "lg-row" + (r === LG.sel ? " sel" : "") + (r === LG.pin ? " pin" : ""));
    b.type = "button";
    b.dataset.i = i;
    if (r === LG.sel) b.setAttribute("data-padfirst", "");
    const a = el("span", "a"),
      d = el("span", "b"),
      t = el("span", "lg-t");
    a.append(el("span", "lg-c", named(CLASSES, r.cls)));
    if (r.coop) a.append(" · ", el("span", "lg-tag", "co-op"));
    d.append(el("span", "lg-d", when(r.at)));
    if (best.has(r)) d.append(" · ", el("span", "lg-tag best", "Best"));
    if (r === LG.pin) d.append(" · ", el("span", "lg-tag best", "Pinned"));
    t.append(a, d);
    b.append(el("span", "lg-g", typeof r.rank === "string" && r.rank ? r.rank : "?"), t, el("span", "s", numText(r.score)));
    list.append(b);
  }
  list.scrollTop = listTop;
  // the run on show
  const x = LG.sel,
    o = LG.pin && LG.pin !== x ? LG.pin : null,
    grid = $("lgGrid");
  grid.replaceChildren();
  if (x) {
    $("lgGate").textContent = gateName(x.gate) + (typeof x.rank === "string" && x.rank ? " · " + x.rank + "-rank" : "");
    $("lgCls").textContent = named(CLASSES, x.cls);
    const meta = [when(x.at, true)];
    // the run's length as the win screen writes it, never read as a time of day
    if (fin(x.secs) && x.secs >= 0) meta.push("Time " + clock(Math.floor(x.secs)));
    meta.push(x.coop ? "co-op" : "solo");
    $("lgMeta").textContent = meta.filter(Boolean).join(" · ");
    $("lgScore").textContent = numText(x.score);
    const m = x.coop && obj(x.mate) ? x.mate : null,
      ally = [];
    if (m && typeof m.cls === "string") ally.push(named(CLASSES, m.cls));
    if (m && fin(m.score)) ally.push(numText(m.score));
    $("lgMate").textContent = ally.length ? "Ally · " + ally.join(" · ") : "";
    const cmp = $("lgCmp");
    cmp.replaceChildren();
    if (o)
      cmp.append(
        "Compared with ",
        el("b", "", [when(o.at), "Gate " + gateName(o.gate), named(CLASSES, o.cls), numText(o.score)].filter(Boolean).join(" · ")),
      );
    else cmp.textContent = LG.pin === x ? "This run is pinned. Open another to compare." : "Not comparing.";
    $("btnLedgerPin").textContent = LG.pin === x ? "UNPIN" : "COMPARE WITH THIS RUN";
    // a section of lines, left out where the record has none of them
    const section = (name, head) => {
      const sec = el("div", "lg-sec");
      sec.append(el("h3", "", head));
      for (const [s, label, val, better, fmt = numText, vs] of LINES) {
        if (s !== name) continue;
        const v = val(x);
        if (v === null) continue;
        const w = o ? val(o) : null,
          d = el("span", "d");
        // a difference where both runs have the number
        if (typeof v === "number" && typeof w === "number") {
          const diff = Math.round((v - w) * 10) / 10;
          if (diff === 0) d.textContent = "=";
          else {
            d.textContent = (diff > 0 ? "▲ " : "▼ ") + (vs ? vs(v, w) : fmt(Math.abs(diff)));
            if (better) d.classList.add(diff > 0 === better > 0 ? "up" : "dn");
          }
        }
        const line = el("div", "lg-st");
        line.append(el("span", "k", label), el("span", "v", typeof v === "number" ? fmt(v) : v), d);
        sec.append(line);
      }
      return sec.children.length > 1 ? sec : null;
    };
    const left = el("div", "lg-col"),
      right = el("div", "lg-col");
    left.append(...[section("Combo", "Combo"), section("Fighting", "Fighting")].filter(Boolean));
    // a bar per enemy type, the most killed first, against the most
    const kills = obj(x.kills)
      ? Object.entries(x.kills)
          .filter(([, n]) => fin(n) && n > 0)
          .sort((a, b) => b[1] - a[1])
      : [];
    if (kills.length) {
      const sec = el("div", "lg-sec"),
        top = kills[0][1];
      sec.append(el("h3", "", "Kills by enemy"));
      for (const [type, n] of kills) {
        const bar = el("div", "lg-bar"),
          track = el("span", "t"),
          fill = el("i");
        fill.style.width = (n / top) * 100 + "%";
        track.append(fill);
        bar.append(el("span", "k", named(EDEF, type)), track, el("span", "v", numText(n)));
        sec.append(bar);
      }
      right.append(sec);
    }
    const b = bossOf(x);
    if (b) {
      const sec = section("Boss", typeof b.type === "string" ? "Boss · " + named(EDEF, b.type) : "Boss");
      if (sec) right.append(sec);
    }
    grid.append(left, right);
  }
  // the focus goes back where it was, or where the screen now leaves the
  // way on: the run's way back to the list, or the row on show
  lgRefocus(scr, held, () =>
    lgVisible($("btnLedgerList"))
      ? $("btnLedgerList")
      : list.querySelector(".lg-row.sel") || list.querySelector(".lg-row") || $("btnLedgerBack"),
  );
}
// Shows the record at i in runsAll(); on a narrow screen the run then takes
// the place of the list.
function ledgerPick(i) {
  const r = runsAll()[i];
  if (!r) return;
  LG.sel = r;
  LG.one = true;
  ledgerRender();
  document.querySelector("#scr-ledger .lg-body").scrollTop = 0;
}
// Pins the record on show, so every other shows how it differs; on the
// pinned record it unpins. The pin is not saved.
function ledgerPin() {
  if (!LG.sel) return;
  LG.pin = LG.pin === LG.sel ? null : LG.sel;
  ledgerRender();
}
// Shows the runs of one gate, or "ALL"; the run on show becomes the newest
// of them when it is not one.
function ledgerFilter(g) {
  LG.filter = g;
  if (g !== "ALL" && (!LG.sel || LG.sel.gate !== g)) {
    const of = runsAll().filter((r) => r.gate === g);
    if (of.length) LG.sel = of[of.length - 1];
  }
  ledgerRender();
}
// Back to play: Back, Esc (lock false: the browser will not lock the mouse
// from Esc), a pad's B and the touch Back gesture; nothing inside the guard.
function ledgerClose(lock) {
  if (G.state !== "ledger" || ledgerGuard()) return;
  play(lock);
}
// The press gate (ledgerPressed, above) on the screen: it comes before the rows, the chips,
// the pin, Runs and Back. A click that was not pressed here goes no further.
ledgerGate($("scr-ledger"));
// The rows, chips and buttons, by a click, a tap, Enter on the focused one or
// a pad's A (which clicks it); nothing inside the guard. Back is a [data-back]
// button, which goes to ledgerClose.
$("scr-ledger").addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button");
  if (!b || b.id === "btnLedgerBack" || G.state !== "ledger" || ledgerGuard()) return;
  if (b.classList.contains("lg-row")) ledgerPick(+b.dataset.i);
  else if (b.classList.contains("lg-chip")) ledgerFilter(b.dataset.f);
  else if (b.id === "btnLedgerPin") ledgerPin();
  else if (b.id === "btnLedgerList") {
    LG.one = false;
    ledgerRender();
    // the list's place was lost while it was hidden, and where nothing gives
    // the focus back to the row (iOS focuses no button on a tap) nothing
    // would scroll to it: the row on show is brought into view
    const sel = $("lgList").querySelector(".lg-row.sel");
    if (sel) sel.scrollIntoView({ block: "nearest" });
  }
});
