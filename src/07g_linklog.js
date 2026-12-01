// The link log: what the connection did in a co-op session, in windows of ten
// seconds, kept so the owner can copy it out afterwards (docs/notes/coop.md,
// "The link log"). Core, and not part of the host copy (it sorts after 06).
// Plain functions of wall-clock milliseconds the caller passes in: this file
// reads no clock of its own except Date.now() at a reset. Nothing here throws.
//
// LLG is the log: kind, began (Date.now() at the reset, and the run's name in
// the saved copy), zero (the ms of the first call after it, from which every t
// counts; null before one), win (the open window's raw samples), windows (the
// closed ones, as exported), events, lastSnap (ms of the last snapshot; null
// before one) and the hold being run.
//
// The saved copy keeps the last LINKLOG.RUNS runs that saw a snapshot, as an
// array of exports, oldest first. LLG_KEPT is what the store held at the last
// read or write, so a save turns only its own run to JSON.

const LINKLOG = { WIN: 10000, KEEP: 360, EVENTS: 200, RUNS: 3 };
const LINKLOG_KEY = "dungeon-raze.linklog.v1";
// what the open window reads as before any call has opened one
const LINKLOG_BLANK = { start: null, snaps: 0, rtt: [], gap: [], holds: 0, holdMs: 0, holdMax: 0, jumps: 0, frame: [], slow: 0, waitMs: 0, buf: 0 };
const LLG = {
  kind: "fake",
  began: 0,
  zero: null,
  win: null,
  windows: [],
  events: [],
  lastSnap: null,
  hold: null, // { win, run }: the run of holding frames in progress
};

// nearest-rank percentile of a sorted array, rounded to a whole ms
function linkLogPct(a, p) {
  return Math.round(a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)]);
}

function linkLogSecs(ms) {
  return Math.round(((ms - LLG.zero) / 1000) * 100) / 100;
}

function linkLogReset(kind) {
  LLG.kind = kind || "fake";
  // a run is known in the saved copy by began, so two resets in one
  // millisecond still make two runs
  LLG.began = Math.max(Date.now(), LLG.began + 1);
  LLG.zero = null;
  LLG.win = null;
  LLG.windows = [];
  LLG.events = [];
  LLG.lastSnap = null;
  LLG.hold = null;
  // the other runs are read here, at a join, so that no frame of the run pays
  // for it
  try {
    linkLogKeep(LLG.began);
  } catch (e) {}
}

// the window a call at ms falls in: opens the first one (which also sets the
// log's zero) and closes the open one when ms is a window or more past its start
function linkLogWin(ms) {
  if (LLG.zero === null) LLG.zero = ms;
  let w = LLG.win;
  if (w && ms - w.start >= LINKLOG.WIN) {
    const out = linkLogOut(w);
    w.out = out;
    LLG.windows.push(out);
    if (LLG.windows.length > LINKLOG.KEEP) LLG.windows.shift();
    w = LLG.win = null;
    linkLogSave();
  }
  if (!w)
    w = LLG.win = {
      start: ms,
      snaps: 0,
      rtt: [],
      gap: [],
      holds: 0,
      holdMs: 0,
      holdMax: 0,
      jumps: 0,
      frame: [],
      slow: 0,
      waitMs: 0,
      buf: 0,
      out: null, // the exported form, once closed
    };
  return w;
}

// a window's samples as the exported object
function linkLogOut(w) {
  const sorted = (a) => a.slice().sort((x, y) => x - y);
  const r = sorted(w.rtt),
    g = sorted(w.gap),
    f = sorted(w.frame);
  return {
    t: w.start === null ? 0 : linkLogSecs(w.start),
    snaps: w.snaps,
    rtt: r.length ? [linkLogPct(r, 0.5), linkLogPct(r, 0.95)] : null,
    gap: g.length
      ? [linkLogPct(g, 0.5), linkLogPct(g, 0.95), linkLogPct(g, 0.99), Math.round(g[g.length - 1])]
      : null,
    holds: w.holds,
    holdMs: Math.round(w.holdMs),
    holdMax: Math.round(w.holdMax),
    jumps: w.jumps,
    frame: f.length ? [linkLogPct(f, 0.5), linkLogPct(f, 0.99)] : null,
    slow: w.slow,
    waitMs: Math.round(w.waitMs),
    buf: w.buf,
  };
}

function linkLogSnap(ms, echo, held) {
  const w = linkLogWin(ms);
  w.snaps++;
  if (LLG.lastSnap !== null) w.gap.push(ms - LLG.lastSnap);
  LLG.lastSnap = ms;
  if (held < 255) {
    const rtt = ((ms - echo) & 0xffff) - held;
    if (rtt >= 0 && rtt <= 10000) w.rtt.push(rtt);
  }
}

function linkLogFrame(ms, dtMs, holding, waiting) {
  const w = linkLogWin(ms);
  w.frame.push(dtMs);
  if (dtMs > 25) w.slow++;
  if (waiting) w.waitMs += dtMs;
  if (holding) {
    if (!LLG.hold) {
      LLG.hold = { win: w, run: 0 };
      w.holds++;
    }
    const h = LLG.hold;
    h.run += dtMs;
    w.holdMs += dtMs;
    // the run counts where it began, which may have closed since
    if (h.run > h.win.holdMax) {
      h.win.holdMax = h.run;
      if (h.win.out) h.win.out.holdMax = Math.round(h.run);
    }
  } else LLG.hold = null;
}

function linkLogJump(ms) {
  linkLogWin(ms).jumps++;
}

// the largest n seen in the open window; before any window there is nothing to keep it in
function linkLogBuf(n) {
  if (LLG.win && n > LLG.win.buf) LLG.win.buf = n;
}

function linkLogEvent(ms, kind, why = "") {
  linkLogWin(ms);
  LLG.events.push({ t: linkLogSecs(ms), kind, why });
  if (LLG.events.length > LINKLOG.EVENTS) LLG.events.shift();
}

function linkLogExport() {
  return {
    v: 1,
    build: COOP_BUILD,
    kind: LLG.kind,
    ua: typeof navigator !== "undefined" ? navigator.userAgent : "",
    began: LLG.began,
    windows: LLG.windows.slice(),
    open: linkLogOut(LLG.win || LINKLOG_BLANK),
    events: LLG.events.slice(),
  };
}

// What the store held when this file last read or wrote it, so a save need not
// read the other runs back: text (the stored string), began (the run it was
// read for), runs (each run's JSON, oldest first), at (this run's place in
// runs, -1 before it has one) and ok (false once a write has failed).
const LLG_KEPT = { text: null, began: 0, runs: [], at: -1, ok: false };

// reads the store into LLG_KEPT for the run that began at began
function linkLogKeep(began) {
  const k = LLG_KEPT;
  k.ok = false;
  const text = localStorage.getItem(LINKLOG_KEY);
  let runs = null;
  try {
    runs = JSON.parse(text);
  } catch (e) {}
  if (!Array.isArray(runs)) runs = [];
  k.at = runs.findIndex((r) => r && r.began === began);
  k.runs = runs.map((r) => JSON.stringify(r));
  k.began = began;
  k.text = text;
  k.ok = true;
}

// Puts this run in the saved copy: its entry (the one with its began)
// replaced, or added and the oldest past LINKLOG.RUNS dropped. A run that has
// seen no snapshot (a room left at once, a refused join) is not saved, so it
// pushes out nothing. A stored value that does not read as an array is
// started again. It runs on the frame path at every window close, so only
// this run is turned to JSON: the others are kept as text from the last read,
// and read again only when the store is not what this file left there
// (another tab's save, a cleared store).
function linkLogSave() {
  if (LLG.lastSnap === null) return;
  try {
    const k = LLG_KEPT,
      x = linkLogExport();
    if (!k.ok || k.began !== x.began || localStorage.getItem(LINKLOG_KEY) !== k.text) linkLogKeep(x.began);
    const mine = JSON.stringify(x);
    if (k.at >= 0) k.runs[k.at] = mine;
    else {
      k.runs.push(mine);
      while (k.runs.length > LINKLOG.RUNS) k.runs.shift();
      k.at = k.runs.length - 1;
    }
    const text = "[" + k.runs.join(",") + "]";
    k.ok = false;
    localStorage.setItem(LINKLOG_KEY, text);
    k.text = text;
    k.ok = true;
  } catch (e) {}
}

// The saved runs, oldest first, or null when there are none or on any error.
function linkLogLast() {
  try {
    const runs = JSON.parse(localStorage.getItem(LINKLOG_KEY));
    return Array.isArray(runs) && runs.length ? runs : null;
  } catch (e) {
    return null;
  }
}
