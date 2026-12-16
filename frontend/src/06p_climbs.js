// ---------- the climbs of the Lava Tower that are kept ----------
// A climb left before the top is kept, one at most open, and every climb ended is kept in a
// short list with the best besides (docs/notes/height.md, "The Lava Tower"; the store is as
// 06e_records.js keeps runs). Part of the co-op host copy, where localStorage is undefined:
// every read and write is inside try, and a host keeps nothing.
// The store's key, never the settings' or the records', and how many of the newest ended
// climbs it keeps besides the best of each layout.
const CLIMBS_KEY = "dungeon-raze.tower.v1",
  CLIMBS_KEEP = 50;
// The most a stored time or count may be: 10 million, about 115 days of seconds. A climb with
// more is damaged, not slow, and a time of 1e308 would be shown as a clock of Infinity.
const CLIMB_MAX = 1e7;
// What the key holds is { v: 1, open, climbs, best }. A climb, as it is kept (G.climb has
// its own shape, climbStored and climbLoad go between):
// { v: 1, at, lay, n, cls, t, done, sec, secs }
// - at, when it began (ms), so also its name: no two are alike;
// - lay, the layout it was climbed (TOWER.lay), n the number of its sections;
// - cls, the ids of the classes it was climbed with, in the order they came;
// - t, its time in seconds, done whether the top was reached;
// - sec, the last landing taken ("Section sec + 1" is where it is), so every section before
//   it was finished;
// - secs, [{ id, t, backs }] for each section, the seconds spent in it and how often the
//   player was sent back.
// open is the climb that was left, null with none; climbs the ended ones, oldest first;
// best, by layout, { climb, secs }: the quickest climb of it that reached the top (null with
// none) and the least time ever spent in each section that was finished, { [id]: seconds },
// kept apart so that a climb that has been pruned has not taken its times with it.
// The store as this page knows it, once read; null until the first use.
let climbsMem = null;
const climbsEmpty = () => ({ open: null, climbs: [], best: {} });
// Whether a section id is one a table of times may be keyed by
const climbIdOk = (id) => typeof id === "string" && id !== "__proto__";
// A stored climb the store can use, and carry on with: every field there and in range, so
// that nothing built from it can throw. Anything else is left out, not mended.
function climbOk(c) {
  const num = (v) => Number.isFinite(v) && v >= 0 && v <= CLIMB_MAX,
    int = (v) => Number.isInteger(v) && v >= 0 && v <= CLIMB_MAX;
  return (
    !!c &&
    typeof c === "object" &&
    c.v === 1 &&
    Number.isFinite(c.at) &&
    Number.isFinite(c.lay) &&
    int(c.n) &&
    c.n > 0 &&
    Array.isArray(c.secs) &&
    c.secs.length === c.n &&
    c.secs.every((s) => !!s && typeof s === "object" && climbIdOk(s.id) && num(s.t) && int(s.backs)) &&
    Array.isArray(c.cls) &&
    c.cls.length > 0 &&
    c.cls.every((k) => typeof k === "string") &&
    num(c.t) &&
    typeof c.done === "boolean" &&
    int(c.sec) &&
    c.sec <= c.n &&
    (c.done ? c.sec === c.n : c.sec < c.n)
  );
}
// The better of two climbs of one at, for a store that holds it twice: the one that got to
// the top, else the one further on, else the first
const climbPick = (a, b) => (a.done !== b.done ? (a.done ? a : b) : b.t > a.t ? b : a);
// Whether v is a time that counts for a best: a number of seconds over 0, and not over the
// most a store holds
const climbTime = (v) => Number.isFinite(v) && v > 0 && v <= CLIMB_MAX;
// A time in seconds as a clock, "12:31", or "12:31.4" with tenths. Floored as a stopwatch
// is, not rounded, so a time never reads later than it is (the millionth is for a sum of
// steps that is a rounding short of its tenth).
function climbClock(s, tenths = false) {
  const n = Math.floor((Number.isFinite(s) && s > 0 ? s : 0) * 10 + 1e-6),
    t = Math.floor(n / 10);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0") + (tenths ? "." + (n % 10) : "");
}
// Whether climb a is quicker than b, both of one layout that reached the top: the older of
// a tie wins
const climbQuicker = (a, b) => !b || a.t < b.t || (a.t === b.t && a.at < b.at);
// One layout's best of two: the quicker climb and each section's least time
function climbBestOf(a, b) {
  const secs = {};
  for (const o of [a, b])
    for (const id of Object.keys(o.secs))
      if (climbIdOk(id) && climbTime(o.secs[id]) && !(Object.hasOwn(secs, id) && secs[id] <= o.secs[id])) secs[id] = o.secs[id];
  const climb = a.climb && b.climb ? (climbQuicker(b.climb, a.climb) ? b.climb : a.climb) : a.climb || b.climb;
  return { climb, secs };
}
// The best table with climb c counted in: if it reached the top and is quicker than the
// best, it is the best; and each section it finished (every one before sec) that took less
// than the best of its id is. A section that was not finished counts for nothing.
function climbFold(best, c) {
  const e = best[c.lay] || (best[c.lay] = { climb: null, secs: {} });
  if (c.done && climbQuicker(c, e.climb)) e.climb = c;
  c.secs.forEach((s, i) => {
    if (i < c.sec && climbTime(s.t) && !(Object.hasOwn(e.secs, s.id) && e.secs[s.id] <= s.t)) e.secs[s.id] = s.t;
  });
}
// What the key holds now, as { open, climbs, best } of the entries the store can use, an
// empty store where it is missing, refused, not JSON or of the wrong shape (written over by
// the next write), or null where it is an object whose v is a number other than 1: a later
// build's store, which this build reads as empty and never writes over.
function climbsDisk() {
  let d;
  try {
    d = JSON.parse(localStorage.getItem(CLIMBS_KEY) || "null");
  } catch (e) {
    /* storage may be unavailable, or the key not JSON */
    return climbsEmpty();
  }
  if (!d || typeof d !== "object" || Array.isArray(d)) return climbsEmpty();
  if (Number.isFinite(d.v) && d.v !== 1) return null;
  if (d.v !== 1) return climbsEmpty();
  const s = climbsEmpty(),
    b = d.best && typeof d.best === "object" && !Array.isArray(d.best) ? d.best : {};
  if (climbOk(d.open)) s.open = d.open;
  if (Array.isArray(d.climbs)) s.climbs = d.climbs.filter(climbOk);
  for (const k of Object.keys(b)) {
    const e = b[k],
      lay = Number(k);
    if (!Number.isFinite(lay) || !e || typeof e !== "object") continue;
    const secs = {};
    if (e.secs && typeof e.secs === "object" && !Array.isArray(e.secs))
      for (const id of Object.keys(e.secs)) if (climbIdOk(id) && climbTime(e.secs[id])) secs[id] = e.secs[id];
    s.best[lay] = { climb: climbOk(e.climb) && e.climb.done && e.climb.lay === lay ? e.climb : null, secs };
  }
  return s;
}
// Two stores as one, as another page of the game may have written the one since this page
// read it: climbs are told apart by their at. An ended climb on either is ended; one of the
// same at on both is the better (climbPick). An open climb that has been ended on either is
// not open; of those that are left the newest is, and an older one has been replaced (by a
// page that began another) and is ended, as it stands. Of one open climb on both the one further
// on (its t only grows; this page's if they are level) is kept. The best of both is kept, as is each best climb, and so are
// the newest CLIMBS_KEEP of the ended ones.
function climbsMerge(a, b) {
  const ended = new Map(),
    put = (c) => ended.set(c.at, ended.has(c.at) ? climbPick(ended.get(c.at), c) : c),
    best = {};
  for (const c of [...a.climbs, ...b.climbs]) put(c);
  // one climb open on both is the one further on: a page that has been waiting has a copy that is behind
  const both = a.open && b.open && a.open.at === b.open.at ? [climbPick(a.open, b.open)] : [a.open, b.open],
    live = both.filter((c) => c && !ended.has(c.at)).sort((x, y) => y.at - x.at),
    open = live[0] || null;
  for (const c of live) if (c.at !== open.at) put(c);
  for (const k of new Set([...Object.keys(a.best), ...Object.keys(b.best)])) {
    const none = { climb: null, secs: {} };
    best[k] = climbBestOf(a.best[k] || none, b.best[k] || none);
    if (best[k].climb) put(best[k].climb);
  }
  const all = [...ended.values()].sort((x, y) => x.at - y.at),
    top = new Set(all.slice(Math.max(0, all.length - CLIMBS_KEEP))),
    keep = new Set(Object.values(best).map((e) => e.climb && e.climb.at));
  return { open, climbs: all.filter((c) => top.has(c) || keep.has(c.at)), best };
}
// The store as this page knows it now: what was read at first, with what another page has
// written on the key since merged in. A later build's store is read as empty.
function climbsSync() {
  climbsMem = climbsMerge(climbsMem || climbsEmpty(), climbsDisk() || climbsEmpty());
  return climbsMem;
}
// Changes the store and writes it: change(s) is given a copy of what this page has, and the
// result is merged with what the key holds now, which another page of the game may have
// written on since this page read it, so that a page that has been open a long while does not
// write over another's climbs. A later build's store is not written, nor is one that cannot
// be: the climb then lasts for the visit.
function climbsEdit(change) {
  if (NET && NET.host) return;
  const mem = climbsMem || climbsEmpty(),
    s = {
      open: mem.open,
      climbs: [...mem.climbs],
      best: Object.fromEntries(Object.entries(mem.best).map(([k, e]) => [k, { climb: e.climb, secs: { ...e.secs } }])),
    },
    disk = climbsDisk();
  change(s);
  climbsMem = climbsMerge(s, disk || climbsEmpty());
  if (!disk) return;
  try {
    localStorage.setItem(CLIMBS_KEY, JSON.stringify({ v: 1, ...climbsMem }));
  } catch (e) {
    /* storage may be unavailable, or full */
  }
}
// Every kept climb, the open one with the ended, oldest first. The store's own objects: a
// caller changes none.
function climbsAll() {
  if (NET && NET.host) return [];
  const s = climbsSync();
  return [...s.climbs, ...(s.open ? [s.open] : [])].sort((a, b) => a.at - b.at);
}
// The open climb if it is of this layout, else null
function climbOpen() {
  if (NET && NET.host) return null;
  const o = climbsSync().open;
  return o && o.lay === TOWER.lay ? o : null;
}
// Ends the open climb if it is of another layout, as it stands: it cannot be carried on
// where its times could not be compared. Returns whether it did.
function climbStale() {
  const o = climbsSync().open;
  if (!o || o.lay === TOWER.lay) return false;
  climbEnd(o);
  return true;
}
// Writes c, a climb as the store keeps it (climbStored), as the open one. One that was
// open before it, of another at, is ended as it stands, and one of the same at is replaced.
// What it has finished counts for the best of each section at once.
function climbKeep(c) {
  climbsEdit((s) => {
    s.open = c;
    climbFold(s.best, c);
  });
}
// Ends c: it is no longer open, and is kept in the list with its times counted for the
// best (its whole time, if it reached the top)
function climbEnd(c) {
  climbsEdit((s) => {
    if (s.open && s.open.at === c.at) s.open = null;
    s.climbs.push(c);
    climbFold(s.best, c);
  });
}
// The best of the layout lay, { climb, secs }, or null with none. Read from what this page
// has, not from the key, as the screen asks it every frame.
function climbBest(lay) {
  if (NET && NET.host) return null;
  return (climbsMem || climbsSync()).best[lay] || null;
}
// Forgets the store, the key too. Tests only.
function climbsDrop() {
  if (NET && NET.host) return;
  climbsMem = null;
  try {
    localStorage.removeItem(CLIMBS_KEY);
  } catch (e) {
    /* storage may be unavailable */
  }
}
// The climb C of G.climb as the store keeps it: a copy, with what the store holds of it
function climbStored(C) {
  return {
    v: 1,
    at: C.began,
    lay: C.lay,
    n: C.secs.length,
    cls: [...C.cls],
    t: C.t,
    done: C.done,
    sec: C.at,
    secs: C.secs.map(({ id, t, backs }) => ({ id, t, backs })),
  };
}
// A stored climb as enterTower takes it, with G.climb's names (began, at) for what it
// holds, and its time the sum of its sections' as G.climb's always is
function climbLoad(c) {
  const secs = c.secs.map(({ id, t, backs }) => ({ id, t, backs }));
  return {
    began: c.at,
    lay: c.lay,
    at: c.sec,
    t: secs.reduce((t, s) => t + s.t, 0),
    secs,
    cls: [...c.cls],
    done: c.done,
    practice: false,
  };
}
