// How long a host step takes, and what a room weighs.
// Run with: node --expose-gc tools/host-bench.mjs [--steps 3600] [--rooms 10]
// It imports the host copy as the module build.mjs writes (dist/host.mjs), so
// run `node build.mjs` first. Without --expose-gc the memory line is left out.
import { pathToFileURL } from "node:url";
import { fakeClient } from "../tests/lib/coop.mjs";

const arg = (name, dflt) => {
  const i = process.argv.indexOf("--" + name);
  const n = i >= 0 ? Number(process.argv[i + 1]) : dflt;
  if (!Number.isInteger(n) || n < 1) throw new Error("--" + name + " wants a whole number of 1 or more");
  return n;
};
const steps = arg("steps", 3600),
  rooms = arg("rooms", 10);
const { makeHost } = await import(pathToFileURL(new URL("../dist/host.mjs", import.meta.url).pathname).href);

const f = (n, d = 3) => n.toFixed(d);
const stats = (times) => {
  const s = Float64Array.from(times).sort(),
    q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  return `step ms mean ${f(s.reduce((a, b) => a + b, 0) / s.length)} p50 ${f(q(0.5))} p99 ${f(q(0.99))} max ${f(s[s.length - 1])}`;
};

// One run: a host with one player of each class given, the first sending the
// room to the cave. where(world, k) says where player k stands; each sends a
// state every second step, as a page does. Prints the step-time stats and the
// bytes a second each player is sent.
function bench(label, classes, seed, where) {
  const t0 = performance.now();
  const h = makeHost();
  h.start({ hub: true });
  const clients = classes.map((c, i) => fakeClient(h, i + 1, c));
  const bytes = {};
  const send0 = h.send;
  h.send = (to, buf) => {
    bytes[to] = (bytes[to] || 0) + buf.byteLength;
    send0(to, buf);
  };
  clients[0].ev("travel", "cave", seed);
  const w = h.G.world,
    built = performance.now() - t0,
    times = new Float64Array(steps);
  for (let i = 0; i < steps; i++) {
    if (i % 2 === 0) clients.forEach((c, k) => c.at(...where(w, k)));
    const s0 = performance.now();
    h.tick(1 / 60);
    times[i] = performance.now() - s0;
  }
  const bps = Object.keys(bytes)
    .map((k) => Math.round(bytes[k] / (steps / 60)) + " B/s")
    .join(" and ");
  console.log(`${label} | enemies ${h.G.enemies.length} | build ${Math.round(built)} ms | ${stats(times)} | to each: ${bps}`);
  return h;
}

const start = (w) => [w.spawn.x, w.spawn.z],
  along = (w) => [w.nodes[w.path[5]].x, w.nodes[w.path[5]].z];
bench("solo, small cave, at start      ", ["fighter"], 99, (w) => start(w));
bench("two, big cave, start + 5 rooms  ", ["fighter", "mage"], 99, (w, k) => (k === 0 ? start(w) : along(w)));

// memory: build more big-cave rooms and see what each holds
if (typeof gc !== "function") {
  console.log("memory per room: not measured (run with --expose-gc)");
} else {
  const keep = [];
  gc();
  const m0 = process.memoryUsage();
  for (let i = 0; i < rooms; i++) {
    const h = makeHost();
    h.start({ hub: true });
    const a = fakeClient(h, 1, "fighter"),
      b = fakeClient(h, 2, "mage");
    a.ev("travel", "cave", 100 + i);
    h.tick(1 / 60);
    keep.push(h, a, b);
  }
  gc();
  const m1 = process.memoryUsage(),
    mb = (k) => (m1[k] - m0[k]) / 1048576;
  console.log(
    `${rooms} more big-cave rooms: heapUsed +${f(mb("heapUsed"), 1)} MB (${f(mb("heapUsed") / rooms, 1)} a room), arrayBuffers +${f(mb("arrayBuffers"), 1)} MB (${f(mb("arrayBuffers") / rooms, 1)} a room), rss +${f(mb("rss"), 0)} MB`,
  );
}
