// ---------- run records ----------
// A cleared run's record and the store that keeps them
// (docs/notes/score.md, "Run records"). A run is cleared once its boss is
// dead; its record is written when it is then left, by any way out (resetRun
// calls runEnd first thing, and the solo exit gate calls it before the win
// screen). Part of the co-op host copy, where localStorage is undefined:
// every read and write is inside try, and nothing here does anything on the
// host.
// The store's key, never the settings' ("dungeon-raze.v2"), and how many of
// the newest records it keeps besides the bests.
const RUNS_KEY = "dungeon-raze.runs.v1",
  RUNS_KEEP = 50;
// The kept records, oldest first, once read; null until the first use.
let runsMem = null;
// The record of the run in G.run, as it stands. secs, dealt and taken are
// whole; tier is the highest reached; kills and boss are copies.
function runRecord() {
  const r = G.run,
    m = r.mate,
    b = r.boss;
  return {
    v: 1,
    mode: "gate",
    at: Date.now(),
    gate: r.gate,
    cls: G.player.clsId,
    coop: r.coop,
    mate: m ? { cls: m.cls, score: m.score } : null,
    secs: Math.round(G.runT),
    score: r.score,
    tier: r.best,
    long: r.long,
    broke: r.broke,
    kills: { ...r.kills },
    landed: r.landed,
    dealt: Math.round(r.dealt),
    taken: Math.round(r.taken),
    parry: r.parry,
    dodge: r.dodge,
    deaths: r.deaths,
    boss: b ? { ...b, secs: Math.round(b.secs) } : null,
  };
}
// The key a best is kept under: gate, class and mode (1 solo, 2 co-op).
function runBestKey(r) {
  return r.gate + "|" + r.cls + "|" + (r.coop ? 2 : 1);
}
// The records of list to keep, oldest first: the newest RUNS_KEEP by at,
// and for each runBestKey the one with the highest score (the older of a
// tie). Records with the same at keep the order they came in. Changes
// nothing it is given.
function runsKeep(list) {
  const all = list.slice().sort((a, b) => a.at - b.at),
    keep = new Set(all.slice(Math.max(0, all.length - RUNS_KEEP))),
    best = new Map();
  for (const r of all) {
    const k = runBestKey(r),
      o = best.get(k);
    if (!o || r.score > o.score) best.set(k, r);
  }
  for (const r of best.values()) keep.add(r);
  return all.filter((r) => keep.has(r));
}
// A stored entry the store can use: an object with a numeric at and score
// and a string gate and cls. What else it holds the ledger shows as it can.
function runOk(r) {
  return (
    !!r &&
    typeof r === "object" &&
    Number.isFinite(r.at) &&
    Number.isFinite(r.score) &&
    typeof r.gate === "string" &&
    typeof r.cls === "string"
  );
}
// The kept records, oldest first, read from the key on first use. A key
// missing or unreadable, of another version or with no list of runs is an
// empty store. A copy of the list, so a caller's sort or splice cannot
// change the store.
function runsAll() {
  if (NET && NET.host) return [];
  if (!runsMem) {
    runsMem = [];
    try {
      const d = JSON.parse(localStorage.getItem(RUNS_KEY) || "null");
      if (d && d.v === 1 && Array.isArray(d.runs))
        runsMem = runsKeep(d.runs.filter(runOk));
    } catch (e) {
      /* storage may be unavailable, or the key not JSON */
    }
  }
  return runsMem.slice();
}
// Adds a record and writes the store. Where storage is refused or full the
// record is kept for the session all the same.
function runsAdd(rec) {
  if (NET && NET.host) return;
  runsMem = runsKeep([...runsAll(), rec]);
  try {
    localStorage.setItem(RUNS_KEY, JSON.stringify({ v: 1, runs: runsMem }));
  } catch (e) {
    /* storage may be unavailable */
  }
}
// Forgets the store, the key too. Tests only.
function runsDrop() {
  if (NET && NET.host) return;
  runsMem = null;
  try {
    localStorage.removeItem(RUNS_KEY);
  } catch (e) {
    /* storage may be unavailable */
  }
}
// The run being left: written once, when it is a dungeon's run whose boss
// died with this player in it (not late), outside the dev menu's switches
// and not on the co-op host.
function runEnd() {
  const r = G.run;
  if (!r.gate || !G.bossDead || r.saved || r.late) return;
  if ((DEV && DEV.noSave()) || (NET && NET.host)) return;
  runsAdd(runRecord());
  r.saved = true;
}
// True where leaving would lose a run that could be recorded: in a dungeon
// whose boss is alive, outside the dev menu's switches, not on the host.
function runAtStake() {
  return G.zone === "cave" && !G.bossDead && !(DEV && DEV.noSave()) && !(NET && NET.host);
}
