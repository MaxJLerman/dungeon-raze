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
// Every 10 s it prints a line per room from the server's /stats. At the end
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
  ALONG = [w.nodes[w.path[5]].x, w.nodes[w.path[5]].z];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getStats = async () => (await fetch(URL_ + "/stats")).json();
const t0 = Date.now();
const secs = () => Math.round((Date.now() - t0) / 1000);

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
  const R = { code, leader, friend, players, early: [], born: null, reset: false, gone: false };
  for (const c of players) c.closed.then((code) => R.early.push(code));
  // the leader stands in the hall from the start, so the room is started
  R.timer = setInterval(() => {
    for (const c of players) {
      const cave = c.world && c.world.kind === "cave";
      if (!cave) c.at(...HALL);
      else c.at(...(c === leader && !LEADER_ONLY ? START : ALONG));
    }
  }, 1000 / 30);
  // into the cave once seat 2 has joined (the leader hears its peer event)
  const in2 = () => leader.events.some((e) => e[0] === "peer" && e[1] === 2 && e[2] !== null);
  if (LEADER_ONLY) console.log("room " + n + ": waiting in the hall for seat 2");
  while (!in2()) await sleep(100);
  leader.ev("travel", "cave", 99);
  return R;
}

const rooms = [];
for (let n = 1; n <= ROOMS; n++) rooms.push(await room(n));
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
    console.log(
      `[${secs()}s] ${R.code} seats ${st.seats.join(",")} ticks ${st.ticks} zero ${st.zero}` +
        ` | gap ms p50 ${st.gap[0]} p99 ${st.gap[1]} max ${st.gap[2]}` +
        ` | step ms p50 ${st.step[0]} p99 ${st.step[1]} max ${st.step[2]}` +
        ` | sent ${kB(st.sent)} kB (+${kB((st.sent - prev) / span)} kB/s) | enemies in snaps ${en}`,
    );
  }
  console.log(
    `[${secs()}s] server rss ${(mem.rss / 1048576).toFixed(0)} MB heapUsed ${(mem.heapUsed / 1048576).toFixed(0)} MB`,
  );
  lastPoll.t = t;
}

const end = t0 + MINUTES * 60000;
await poll();
while (Date.now() < end) {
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
process.exitCode = marks.some((m) => m.startsWith("FAIL")) ? 1 : 0;
