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
// The record of the run in G.run, as it stands. gate is the gate's id and
// rank its rank, as the run holds them; twist is null until a gate has one.
// secs is floored, as the win screen writes the run's time; dealt, taken and
// the boss's secs are rounded; tier is the highest reached; kills and boss
// are copies. coop is true only when the run had another player in it (a
// mate), not for a host alone in a room.
function runRecord() {
  const r = G.run,
    m = r.mate,
    b = r.boss;
  return {
    v: 1,
    mode: "gate",
    at: Date.now(),
    gate: r.gate,
    rank: r.rank,
    twist: null,
    cls: G.player.clsId,
    coop: r.coop && !!m,
    mate: m ? { cls: m.cls, score: m.score } : null,
    secs: Math.floor(G.runT),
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
// A gate's name, or the id itself where the game does not know the gate (a
// record of another build, or a damaged one). The ledger shows it.
function gateName(id) {
  const d = gateDef(id);
  return d ? d.name : id;
}
// A record as this build keeps it: a record of the first builds names the
// cave "E" and the sewer "D" (the grades they were then), so those become
// "cave" and "sewer"; a record of a gate the game knows with no rank gets the
// gate's; one with no twist gets null. A gate the game does not know is left
// as it is, and gets no rank. Changes the record it is given and returns it.
function runMigrate(r) {
  if (r.gate === "E") r.gate = "cave";
  else if (r.gate === "D") r.gate = "sewer";
  const d = gateDef(r.gate);
  if (d && r.rank == null) r.rank = d.rank;
  if (r.twist === undefined) r.twist = null;
  return r;
}
// The key a best is kept under: gate, class and mode (1 solo, 2 co-op).
function runBestKey(r) {
  return r.gate + "|" + r.cls + "|" + (r.coop ? 2 : 1);
}
// The best record of each runBestKey in list: the highest score, the older
// (by at) of a tie, the first given of a tie in the same millisecond. Returns
// those records, the list's own objects; changes nothing it is given. The
// store keeps them (runsKeep) and the ledger tags them.
function runsBest(list) {
  const best = new Map();
  for (const r of list) {
    const k = runBestKey(r),
      o = best.get(k);
    if (!o || r.score > o.score || (r.score === o.score && r.at < o.at)) best.set(k, r);
  }
  return [...best.values()];
}
// The records of list to keep, oldest first: the newest RUNS_KEEP by at,
// and the bests (runsBest). Records with the same at keep the order they
// came in. Changes nothing it is given.
function runsKeep(list) {
  const all = list.slice().sort((a, b) => a.at - b.at),
    keep = new Set(all.slice(Math.max(0, all.length - RUNS_KEEP)));
  for (const r of runsBest(all)) keep.add(r);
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
// What the key holds now: its usable records, each through runMigrate (here,
// where the cache and runsAdd's merge by equality both read, so they agree
// on what a record is), [] where it is missing, refused, not JSON or of the
// wrong shape (written over by the next add), or null where it is an object
// whose v is a number other than 1: a later build's store, which this build
// reads as empty and never writes over.
function runsDisk() {
  let d;
  try {
    d = JSON.parse(localStorage.getItem(RUNS_KEY) || "null");
  } catch (e) {
    /* storage may be unavailable, or the key not JSON */
    return [];
  }
  if (!d || typeof d !== "object" || Array.isArray(d)) return [];
  if (Number.isFinite(d.v) && d.v !== 1) return null;
  return d.v === 1 && Array.isArray(d.runs) ? d.runs.filter(runOk).map(runMigrate) : [];
}
// The kept records, oldest first, read from the key on first use (and again
// by each add, runsAdd), not on every call. A copy of the list, so a caller's
// sort or splice cannot change the store.
function runsAll() {
  if (NET && NET.host) return [];
  if (!runsMem) runsMem = runsKeep(runsDisk() || []);
  return runsMem.slice();
}
// Adds a record and writes the store. The key is read again first and what
// another page of the game wrote on it since is merged in: a record on the
// key the cache lacks is added, one in the cache the key lacks is kept (a
// write refused earlier), and one in both is one (the same text; two alike
// from two runs stay two). A later build's store is not written: the record
// is kept for the session, as it is where storage is refused or full.
function runsAdd(rec) {
  if (NET && NET.host) return;
  const disk = runsDisk(),
    list = [...runsAll(), rec],
    have = new Map();
  for (const r of list) {
    const k = JSON.stringify(r);
    have.set(k, (have.get(k) || 0) + 1);
  }
  for (const r of disk || []) {
    const k = JSON.stringify(r),
      n = have.get(k) || 0;
    if (n) have.set(k, n - 1);
    else list.push(r);
  }
  runsMem = runsKeep(list);
  if (!disk) return;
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
