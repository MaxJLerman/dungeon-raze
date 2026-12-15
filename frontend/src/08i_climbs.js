// ---------- the climbs of the Lava Tower: the question ----------
// The screen the tower's doorway asks with when a climb was left partway: carry on, start
// again or stay out (docs/notes/height.md, "The Lava Tower"). Core opens it by setting
// G.state = "climb" and G.askClimb (towerGo), the frame loop shows it (09_main.js) and
// show("climb") fills it. Not in the co-op host copy.
// The question takes no answer for its first ENTER_GUARD ms, counted from climbAt, which
// show("climb") sets, as the gate's does (09_main.js): a click or a press made before it
// appeared answers nothing, and one inside the guard starts it again.
let climbAt = 0;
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

// ---------- the ledger of climbs ----------
// The screen the lectern beside the tower's doorway opens (docs/notes/height.md, "The Lava
// Tower"), as the run ledger's (08f_ledger.js, which has what the two share: the guard, the
// press gate and the helpers lg*). Core opens it by setting G.state = "climbs" (ledgerOpen),
// the frame loop shows it (09_main.js) and show("climbs") calls climbsRender. Not in the co-op
// host copy. It never writes on a climb: climbsAll() hands out the store's own objects. A
// store can be edited by hand, so every stored string reaches the page through textContent,
// every number was checked by the store (climbOk, asked again here) and what is not a name
// the tower knows is shown as a number.
// sel: the `at` of the climb on show; one: a narrow screen shows the climb rather than the
// list; list: every climb on show, oldest first, as the key held when the screen opened (a row's
// data-i is its place there); open: the `at` of the open one. Reset each time the screen opens.
const CB = { sel: null, one: false, list: [], open: null };
// A dash is where a section was not reached or has no best
const CB_DASH = "–";
// Every kept climb that can be shown, oldest first, each once. The store drops those it cannot
// use, but the screen never trusts a list to hold none.
function climbsList() {
  const had = new Set();
  return climbsAll().filter((c) => climbOk(c) && !had.has(c.at) && had.add(c.at));
}
// What a climb is, in words: "Finished", "Section 4" (the one it is in, as the player counts)
// or "Open, section 4" for the one that can still be carried on
const climbWords = (c) => (c.done ? "Finished" : (c.at === CB.open ? "Open, section " : "Section ") + (c.sec + 1));
// "of 6 sections" for a climb of another layout, whose tower had that many; "" for today's
const climbOfMany = (c) => (c.lay === TOWER.lay ? "" : "of " + c.n + " sections");
// Whether c is the best climb of its own layout, the only layout it is held against
const climbIsBest = (c) => {
  const b = climbBest(c.lay);
  return !!b && !!b.climb && b.climb.at === c.at;
};
const climbClasses = (c) => c.cls.map((k) => lgNamed(CLASSES, k)).join(", ");
// The name of section i of c: the tower's own if it knows the id, else its number in that climb
const climbSecName = (c, i) => {
  const k = TOWER_SECTIONS.find((s) => s.id === c.secs[i].id);
  return k ? k.name : "Section " + (i + 1);
};
// The pieces joined by dots, the false ones left out
function climbDots(into, pieces) {
  pieces
    .filter(Boolean)
    .forEach((q, i) => {
      if (i) into.append(" · ");
      into.append(q);
    });
}
// Draws the screen from CB; fresh (the screen opening) reads the key again and resets CB:
// the newest climb on show, the list. The press that opened it must not land on it (ledgerAt,
// ledgerPressed).
function climbsRender(fresh) {
  const scr = $("scr-climbs");
  if (fresh) {
    ledgerAt = performance.now();
    ledgerPressed = false;
    CB.list = climbsList();
    // the open climb is the one that can be carried on, of today's layout; one of another layout is
    // an unfinished climb like any
    const o = climbOpen();
    CB.open = o ? o.at : null;
    CB.sel = CB.list.length ? CB.list[CB.list.length - 1].at : null;
    CB.one = false;
  }
  const all = CB.list,
    x = all.find((c) => c.at === CB.sel) || all[all.length - 1] || null,
    // opening, the focus is not given back to the row that had it last time (it would scroll the list to it)
    held = fresh ? { pad: null, kb: null } : lgHeld(scr),
    listTop = $("cbList").scrollTop;
  CB.sel = x ? x.at : null;
  scr.classList.toggle("none", !all.length);
  scr.classList.toggle("one", CB.one && !!x);
  // the rows, newest first
  const list = $("cbList");
  list.replaceChildren();
  if (!all.length) list.append(lgEl("p", "lg-none", "No climbs yet."));
  for (let i = all.length - 1; i >= 0; i--) {
    const c = all[i],
      row = lgEl("button", "lg-row" + (c === x ? " sel" : "")),
      names = lgEl("span", "a"),
      more = lgEl("span", "b"),
      text = lgEl("span", "lg-t");
    row.type = "button";
    row.dataset.i = i;
    if (c === x) row.setAttribute("data-padfirst", "");
    names.append(lgEl("span", "lg-c", climbClasses(c)));
    climbDots(more, [
      lgWhen(c.at) && lgEl("span", "lg-d", lgWhen(c.at)),
      lgEl("span", "lg-o", climbWords(c)),
      climbIsBest(c) && lgEl("span", "lg-tag best", "Best"),
      climbOfMany(c) && lgEl("span", "lg-tag", climbOfMany(c)),
    ]);
    text.append(names, more);
    row.append(text, lgEl("span", "s", climbClock(c.t)));
    list.append(row);
  }
  // opened, the list and the climb are at their tops, whatever the last opening left scrolled
  list.scrollTop = fresh ? 0 : listTop;
  if (fresh) scr.querySelector(".lg-body").scrollTop = 0;
  // the climb on show
  const grid = $("cbGrid");
  grid.replaceChildren();
  if (x) {
    $("cbKick").textContent = [climbWords(x), climbOfMany(x)].filter(Boolean).join(" · ");
    $("cbCls").textContent = climbClasses(x);
    $("cbMeta").textContent = [lgWhen(x.at, true), climbIsBest(x) ? "Best" : ""].filter(Boolean).join(" · ");
    $("cbTime").textContent = climbClock(x.t, true);
    const bests = (climbBest(x.lay) || { secs: {} }).secs,
      line = (cls, ...cells) => {
        const l = lgEl("div", "lg-st" + cls);
        cells.forEach((q, i) => l.append(lgEl("span", ["k", "v", "n", "d"][i], q)));
        return l;
      };
    grid.append(line(" head", "Section", "Time", "Sent back", "Best"));
    x.secs.forEach((s, i) => {
      // a section is reached once the climb is in it: its time is what it has so far
      const here = i <= x.sec;
      grid.append(
        line(
          "",
          climbSecName(x, i),
          here ? climbClock(s.t, true) : CB_DASH,
          here ? String(s.backs) : CB_DASH,
          Object.hasOwn(bests, s.id) && climbTime(bests[s.id]) ? climbClock(bests[s.id], true) : CB_DASH,
        ),
      );
    });
  }
  lgRefocus(scr, held, () =>
    lgVisible($("btnClimbsList"))
      ? $("btnClimbsList")
      : list.querySelector(".lg-row.sel") || list.querySelector(".lg-row") || $("btnClimbsBack"),
  );
}
// Shows the climb at i of CB.list; on a narrow screen it then takes the place of the list.
function climbsPick(i) {
  const c = CB.list[i];
  if (!c) return;
  CB.sel = c.at;
  CB.one = true;
  climbsRender();
  document.querySelector("#scr-climbs .lg-body").scrollTop = 0;
}
// Back to play: Back, Esc (lock false: the browser will not lock the mouse from Esc), a pad's
// B and the touch Back gesture; nothing inside the guard.
function climbsClose(lock) {
  if (G.state !== "climbs" || ledgerGuard()) return;
  play(lock);
}
ledgerGate($("scr-climbs"));
// The rows and Climbs, by a click, a tap, Enter on the focused one or a pad's A; nothing inside
// the guard. Back is a [data-back] button, which goes to climbsClose (menuGoBack).
$("scr-climbs").addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button");
  if (!b || b.id === "btnClimbsBack" || G.state !== "climbs" || ledgerGuard()) return;
  if (b.classList.contains("lg-row")) climbsPick(+b.dataset.i);
  else if (b.id === "btnClimbsList") {
    CB.one = false;
    climbsRender();
    // the list's place was lost while it was hidden: the row on show is brought into view
    const sel = $("cbList").querySelector(".lg-row.sel");
    if (sel) sel.scrollIntoView({ block: "nearest" });
  }
});
