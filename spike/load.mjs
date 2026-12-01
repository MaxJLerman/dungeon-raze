// Loads a room server with scripted players and prints the hosting gate's
// marks. Throwaway (spike/README.md).
// Run with: node spike/load.mjs --url http://127.0.0.1:8790 --rooms 2 --minutes 30 [--leader-only]
//
// Each room gets a leader and a friend (sockClient). They meet in the hall,
// as rooms do today; once the friend is in, the leader travels to the cave
// from seed 99, which, two being in, is the big cave for two. 30 times a
// second the leader says it stands at the cave's start and the friend at the
// fifth room along its path (from a local host that builds the same cave),
// where it draws a fight (the start has about one enemy in range).
// --leader-only leaves seat 2 for a real page: the room's code is printed,
// the leader waits in the hall until seat 2 has joined, and in the cave the
// leader stands in the fifth room, so the fight it draws reaches the page
// standing at the start (a snapshot carries every enemy that is awake).
//
// Every 10 s it prints a line per room from the server's /stats (or each
// room's /stats/CODE where /stats answers 404), and the server's memory where
// it reports one. At the end
// it prints the gate's marks, from the server's stats, each PASS or FAIL,
// and exits 1 if any failed.
import { pathToFileURL } from "node:url";
import { sockClient } from "./sock-client.mjs";

const argv = process.argv;
const opt = (name, dflt) => {
  const i = argv.indexOf("--" + name);
  return i >= 0 ? argv[i + 1] : dflt;
};
const URL_ = String(opt("url", "http://127.0.0.1:8790")).replace(/\/+$/, ""),
  ROOMS = Number(opt("rooms", 2)),
  MINUTES = Number(opt("minutes", 30)),
  LEADER_ONLY = argv.includes("--leader-only"),
  WS_URL = URL_.replace(/^http/, "ws");
if (!Number.isInteger(ROOMS) || ROOMS < 1) throw new Error("--rooms wants a whole number of 1 or more");
if (!(MINUTES > 0)) throw new Error("--minutes wants a number above 0");

// the gate's thresholds (docs/superpowers/specs/2026-12-01-online-play-design.md)
const P99_MAX = 25, // ms, at or under
  GAP_MAX = 250; // ms, under (COOP.TICK_MAX)

// Where the players stand: the hall's start, and the cave's start and fifth
// room for two from seed 99, as the room will build them.
const { makeHost } = await import(pathToFileURL(new URL("../dist/host.mjs", import.meta.url).pathname).href);
const ref = makeHost();
ref.start({ hub: true });
const HALL = [ref.G.world.spawn.x, ref.G.world.spawn.z];
ref.start({ seed: 99, gate: "cave", two: true });
const w = ref.G.world,
  START = [w.spawn.x, w.spawn.z],
  ALONG = [w.nodes[w.path[5]].x, w.nodes[w.path[5]].z],
  // the cave the room must build: for two (n 2, the big cave), this sum
  CAVE_SUM = ref.sum(w),
  CAVE_WAIT = 15000; // ms for both players to be in it after the travel

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The server's /stats, or, where that answers 404 (the Durable Object shell,
// whose rooms are each their own object), /stats/CODE for each room made
// here, merged into the same shape. A room whose /stats/CODE does not answer
// 200 is left out, and so counts as gone.
const getStats = async () => {
  const r = await fetch(URL_ + "/stats");
  if (r.status !== 404) return r.json();
  const out = { build: null, rooms: {}, mem: null };
  for (const R of rooms) {
    const q = await fetch(URL_ + "/stats/" + R.code);
    if (!q.ok) {
      console.log(`[${secs()}s] /stats/${R.code} answered ${q.status}`);
      continue;
    }
    const s = await q.json();
    out.build = s.build;
    Object.assign(out.rooms, s.rooms);
  }
  return out;
};
const t0 = Date.now();
const secs = () => Math.round((Date.now() - t0) / 1000);

// A world description is the big cave for two from seed 99, as built here.
const inCave = (d) => !!d && d.kind === "cave" && d.gate === "cave" && d.seed === 99 && d.n === 2 && d.sum === CAVE_SUM;

// One room: its code, its players and what was seen of it.
async function room(n) {
  const r = await fetch(URL_ + "/new", { method: "POST" });
  if (!r.ok) throw new Error("POST /new: " + r.status);
  const { code } = await r.json();
  const url = WS_URL + "/room/" + code;
  if (LEADER_ONLY) console.log("room " + n + ": code " + code + " (seat 2 is free for a page)");
  const leader = await sockClient(url, "fighter");
  const friend = LEADER_ONLY ? null : await sockClient(url, "mage");
  const players = [leader, friend].filter(Boolean);
  const R = {
    code,
    leader,
    friend,
    players,
    early: [],
    born: null,
    reset: false,
    gone: false,
    epoch: 0, // the cave's epoch, once both are in it
    polls: 0,
    flat: [], // polls (seconds) at which sent or a player's snapshots did not rise
    nsnap: players.map(() => 0),
  };
  for (const c of players) c.closed.then((code) => R.early.push(code));
  // the leader stands in the hall from the start, so the room is started
  R.timer = setInterval(() => {
    for (const c of players) {
      const cave = c.world && c.world.kind === "cave";
      // the stamp lets the host's held say whether these states keep arriving
      const extra = { stamp: Date.now() & 0xffff };
      if (!cave) c.at(...HALL, extra);
      else c.at(...(c === leader && !LEADER_ONLY ? START : ALONG), extra);
    }
  }, 1000 / 30);
  // into the cave once seat 2 has joined (the leader hears its peer event)
  const in2 = () => leader.events.some((e) => e[0] === "peer" && e[1] === 2 && e[2] !== null);
  if (LEADER_ONLY) console.log("room " + n + ": waiting in the hall for seat 2");
  while (!in2()) await sleep(100);
  leader.ev("travel", "cave", 99);
  // the load is the big cave for two, or nothing: wait for every player this
  // script owns to be told it
  const t1 = Date.now();
  while (!players.every((c) => inCave(c.world))) {
    if (Date.now() - t1 > CAVE_WAIT) {
      const saw = players.map((c) => (c.world ? `${c.world.kind} n ${c.world.n} seed ${c.world.seed}` : "none"));
      throw new Error(
        `room ${code}: not in big cave 99 ${CAVE_WAIT / 1000} s after the travel (worlds: ${saw.join("; ")})`,
      );
    }
    await sleep(50);
  }
  R.epoch = leader.world.e;
  return R;
}

const rooms = [];
try {
  for (let n = 1; n <= ROOMS; n++) rooms.push(await room(n));
} catch (e) {
  // no load to measure: no marks, and the run fails
  console.log("load valid: FAIL " + e.message);
  process.exit(1);
}
console.log(
  rooms.length +
    " room(s) travelled to big cave 99; running " +
    MINUTES +
    " min" +
    (LEADER_ONLY ? " (leader only)" : ""),
);

// The server keeps each room's last 36,000 tick intervals (about 10 minutes).
// The longest is the longest any poll saw, so a long run's early stall is not
// lost. The p99 is the worst of the polls whose window was full (polls 10
// minutes apart cover the whole run), or, in a run too short to fill one, the
// last poll's: an early poll's few ticks make its p99 its max.
const FULL = 36000;
const worst = new Map(rooms.map((R) => [R.code, { p99Full: -1, p99Last: 0, max: 0, zero: 0 }]));
const kB = (b) => (b / 1024).toFixed(1);
const lastPoll = { t: Date.now(), sent: new Map() };
let memSaid = false;

async function poll() {
  let s;
  try {
    s = await getStats();
  } catch (e) {
    // a server that does not answer has lost its rooms
    console.log(`[${secs()}s] /stats did not answer (${e.cause ? e.cause.code : e.message})`);
    for (const R of rooms) R.gone = true;
    return;
  }
  const t = Date.now(),
    span = (t - lastPoll.t) / 1000,
    mem = s.mem;
  for (const R of rooms) {
    const st = s.rooms[R.code];
    if (!st) {
      R.gone = true;
      console.log(`[${secs()}s] ${R.code} gone from the server`);
      continue;
    }
    if (R.born === null) R.born = st.born;
    else if (st.born !== R.born) R.reset = true;
    const W = worst.get(R.code);
    if (st.ticks >= FULL) W.p99Full = Math.max(W.p99Full, st.gap[1]);
    W.p99Last = st.gap[1];
    W.max = Math.max(W.max, st.gap[2]);
    W.zero = st.zero;
    const prev = lastPoll.sent.get(R.code) ?? st.sent,
      en = R.players.map((c) => (c.snap ? c.snap.en.length : 0)).join("/");
    lastPoll.sent.set(R.code, st.sent);
    // after the first poll, every poll must find more sent, and more
    // snapshots at every player (polls are at least a second apart)
    if (R.polls++ > 0 && (st.sent <= prev || R.players.some((c, k) => c.nsnap <= R.nsnap[k]))) R.flat.push(secs());
    R.players.forEach((c, k) => (R.nsnap[k] = c.nsnap));
    console.log(
      `[${secs()}s] ${R.code} seats ${st.seats.join(",")} ticks ${st.ticks} zero ${st.zero}` +
        ` | gap ms p50 ${st.gap[0]} p99 ${st.gap[1]} max ${st.gap[2]}` +
        ` | step ms p50 ${st.step[0]} p99 ${st.step[1]} max ${st.step[2]}` +
        ` | sent ${kB(st.sent)} kB (+${kB((st.sent - prev) / span)} kB/s) | enemies in snaps ${en}` +
        (st.bad ? ` | bad frames ${st.bad}` : ""),
    );
  }
  if (mem)
    console.log(
      `[${secs()}s] server rss ${(mem.rss / 1048576).toFixed(0)} MB heapUsed ${(mem.heapUsed / 1048576).toFixed(0)} MB`,
    );
  else if (!memSaid) {
    memSaid = true;
    console.log(`[${secs()}s] the server reports no memory (a Durable Object cannot read its own)`);
  }
  lastPoll.t = t;
}

const end = t0 + MINUTES * 60000;
await poll();
// polls at least a second apart: the last is within a second of the end
while (end - Date.now() >= 1000) {
  await sleep(Math.min(10000, end - Date.now()));
  await poll();
}
const closedEarly = rooms.flatMap((R) => R.early);

for (const R of rooms) clearInterval(R.timer);
for (const R of rooms) for (const c of R.players) c.close();

// the marks, from the server's stats
const marks = [];
const mark = (ok, text) => marks.push((ok ? "PASS " : "FAIL ") + text);
const all = [...worst.values()];
const p99 = Math.max(...all.map((W) => (W.p99Full >= 0 ? W.p99Full : W.p99Last))),
  gap = Math.max(...all.map((W) => W.max)),
  zero = all.reduce((a, W) => a + W.zero, 0);
mark(p99 <= P99_MAX, `tick interval p99 ${p99} ms (at or under ${P99_MAX})`);
mark(gap < GAP_MAX, `longest tick interval ${gap} ms (under ${GAP_MAX})`);
mark(zero === 0, `ticks that found no time passed: ${zero} (0)`);
const reset = rooms.filter((R) => R.reset || R.gone).map((R) => R.code);
mark(
  !reset.length && !closedEarly.length,
  "no room reset" +
    (reset.length ? `: ${reset.join(", ")} made again or gone` : "") +
    (closedEarly.length ? `; sockets closed early with ${closedEarly.join(", ")}` : ""),
);
console.log("\nThe hosting gate, " + MINUTES + " min, " + rooms.length + " room(s):");
for (const m of marks) console.log("  " + m);

// Not a mark of the gate: whether the load the marks were taken under was
// the one meant. Each player this script owns must still be in the big cave
// it travelled to, its last snapshot must carry enemies and say its states
// were arriving (held under 255 ms), and sent and the snapshots must have
// risen at every poll after the first.
const why = [];
for (const R of rooms) {
  R.players.forEach((c) => {
    const who = `${R.code} ${c === R.leader ? "leader" : "friend"}`;
    if (!inCave(c.world) || c.world.e !== R.epoch) why.push(`${who} is no longer in big cave 99`);
    if (!c.snap || !c.snap.en.length) why.push(`${who}'s last snapshot carried no enemies`);
    if (!c.snap || c.snap.held >= 255) why.push(`${who}'s states had stopped reaching the host`);
  });
  if (R.flat.length) why.push(`${R.code}: sent or snapshots did not rise by the polls at ${R.flat.join(", ")} s`);
}
console.log(
  "  load valid: " +
    (why.length ? "FAIL " + why.join("; ") : "PASS (big cave 99 for two, players playing, snapshots flowing)"),
);
process.exitCode = marks.some((m) => m.startsWith("FAIL")) || why.length ? 1 : 0;
