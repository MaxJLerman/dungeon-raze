// The co-op wire formats and the fake link.
// Run with: node frontend/build.mjs && node frontend/tests/coop-wire.mjs
import assert from "node:assert/strict";
import { loadHost, fakeClient, check, done } from "./lib/coop.mjs";

const host = loadHost();
host.start({ seed: 99, gate: "cave" });
const W = host.wire;
const TAU = Math.PI * 2;
const near = (a, b, q, what) =>
  assert.ok(Math.abs(a - b) <= q, `${what}: ${a} vs ${b} (quantum ${q})`);
const angNear = (a, b, what) => {
  const d = Math.abs((((a - b) % TAU) + TAU) % TAU);
  assert.ok(Math.min(d, TAU - d) <= TAU / 65536, `${what}: ${a} vs ${b}`);
};
const player = (o = {}) => ({
  pid: 2, x: -12.34, z: -345.67, yaw: TAU - 0.0001, state: "gbreak", t: 1.234,
  move: W.moves[2], hp: 37, maxHp: 120, speed: 5.6, guardT: 0.37, sprint: true, away: true,
  ...o,
});
const base = host.G.enemies[0];
const enemy = (o = {}) => ({
  id: 4000, x: -88.97, y: 3.4, z: 0.01, yaw: 0.5, state: "stagger", t: 2.468,
  atk: null, an: 255, hp: 7999.875, posture: base.def.posture * 0.4, def: base.def,
  aware: true, phase: 2, dead: false, dur: 3.4, pin: 2, ...o,
});

check("the real enemy has attacks to index", () => {
  assert.ok(Object.keys(base.def.atks).length >= 1);
});

check("a snapshot survives the round trip", () => {
  const keys = Object.keys(base.def.atks);
  const k = keys.length - 1;
  // the score and the tier at their largest beside sprint and away; a player
  // without them (p2) carries 0 and 0
  const p1 = player({ score: 4000000000, tier: 15 });
  const p2 = player({ pid: 1, x: 100.01, z: 0, yaw: 0, state: "free", t: 0, move: null,
    hp: 120, speed: 0, guardT: 0, sprint: false, away: false });
  const e1 = enemy();
  const e2 = enemy({ id: 12, x: 17.5, z: -0.03, y: 0, yaw: 3.1, state: "wind", t: 0.004,
    atk: base.def.atks[keys[k]], an: 3, hp: 0, posture: 0, aware: false, phase: 1,
    dead: true, dur: 0, pin: 0 });
  const buf = W.snapEncode(123.456, 70000, [p1, p2], [e1, e2]);
  assert.equal(W.type(buf), 1);
  const d = W.snapDecode(buf);
  near(d.t, 123.456, 0.0005, "t");
  assert.equal(d.ack, 70000 & 65535);
  assert.equal(d.players.length, 2);
  assert.equal(d.en.length, 2);
  for (const [a, b] of [[d.players[0], p1], [d.players[1], p2]]) {
    assert.equal(a.pid, b.pid);
    near(a.x, b.x, 1 / 64, "px");
    near(a.z, b.z, 1 / 64, "pz");
    angNear(a.yaw, b.yaw, "pyaw");
    assert.equal(a.state, b.state);
    near(a.tt, b.t, 0.0005, "ptt");
    assert.equal(a.move, b.move);
    near(a.hp, b.hp / b.maxHp, 1 / 510, "php");
    near(a.speed, b.speed, 1 / 16, "pspeed");
    near(a.guardT, b.guardT, 0.005, "pguardT");
    assert.equal(a.sprint, b.sprint);
    assert.equal(a.away, b.away);
    assert.equal(a.score, b.score || 0, "pscore");
    assert.equal(a.tier, b.tier || 0, "ptier");
  }
  for (const [a, b] of [[d.en[0], e1], [d.en[1], e2]]) {
    assert.equal(a.id, b.id);
    near(a.x, b.x, 1 / 64, "ex");
    near(a.z, b.z, 1 / 64, "ez");
    near(a.y, b.y, 1 / 16, "ey");
    angNear(a.yaw, b.yaw, "eyaw");
    assert.equal(a.state, b.state);
    near(a.tt, b.t, 0.0005, "ett");
    assert.equal(a.an, b.an);
    near(a.hp, b.hp, 1 / 16, "ehp");
    near(a.post, b.posture / b.def.posture, 1 / 510, "epost");
    assert.equal(a.aware, b.aware);
    assert.equal(a.phase, b.phase);
    assert.equal(a.dead, b.dead);
    near(a.dur, b.dur, 1 / 64, "edur");
    assert.equal(a.pin, b.pin);
  }
  assert.equal(d.en[0].atk, -1);
  assert.equal(d.en[1].atk, k);
  assert.equal(d.en[0].an, 255);
  assert.equal(d.en[0].pin, 2);
  assert.equal(d.en[0].state, "stagger");
  assert.equal(d.players[0].move, W.moves[2]);
  assert.ok(d.players[0].yaw > TAU - 0.001);
});

check("phases 1 to 4 survive the round trip beside aware, dead and pin", () => {
  assert.equal(host.v, 8);
  for (const phase of [1, 2, 3, 4])
    for (const aware of [false, true])
      for (const dead of [false, true])
        for (const pin of [0, 1, 2]) {
          const d = W.snapDecode(W.snapEncode(0, 0, [], [enemy({ phase, aware, dead, pin })])).en[0],
            what = JSON.stringify({ phase, aware, dead, pin });
          assert.equal(d.phase, phase, what);
          assert.equal(d.aware, aware, what);
          assert.equal(d.dead, dead, what);
          assert.equal(d.pin, pin, what);
        }
});

check("every player and enemy state, and every move, has a name on the wire", () => {
  const ps = ["free", "guard", "attack", "dodge", "hit", "gbreak", "heal", "execute",
    "blink", "grapple", "inspect", "held", "dead", "mend"];
  const es = ["idle", "alert", "chase", "search", "wind", "act", "rec", "hit", "recoil",
    "stagger", "roar", "return", "dead", "fall", "hold"];
  assert.deepEqual(W.ps, ps);
  assert.deepEqual(W.es, es);
  const moves = W.moves;
  assert.ok(moves.length > 20, "moves: " + moves.length);
  const d = W.snapDecode(W.snapEncode(0, 0, ps.map((s) => player({ state: s })),
    es.map((s) => enemy({ state: s }))));
  assert.deepEqual(d.players.map((p) => p.state), ps);
  assert.deepEqual(d.en.map((e) => e.state), es);
  {
    const m = W.snapDecode(W.snapEncode(0, 0, moves.map((k) => player({ move: k })), []));
    assert.deepEqual(m.players.map((p) => p.move), moves);
  }
});

check("a snapshot of 31 enemies is at most 700 bytes", () => {
  const es = [];
  for (let i = 0; i < 31; i++) es.push(enemy({ id: i, x: i * 3 - 40 }));
  const buf = W.snapEncode(1, 1, [player(), player({ pid: 1 })], es);
  assert.ok(buf.byteLength <= 700, "bytes: " + buf.byteLength);
  assert.equal(W.snapDecode(buf).en.length, 31);
  const one = (np, ne) =>
    W.snapEncode(1, 1, Array(np).fill(player()), Array(ne).fill(enemy())).byteLength;
  assert.ok(one(1, 0) - one(0, 0) <= 20, "player bytes " + (one(1, 0) - one(0, 0)));
  assert.ok(one(0, 1) - one(0, 0) <= 20, "enemy bytes " + (one(0, 1) - one(0, 0)));
});

check("state and event round trips", () => {
  assert.deepEqual(W.eventDecode(W.eventEncode(["hit", 7, 12, 31.5])), ["hit", 7, 12, 31.5]);
  assert.deepEqual(W.eventDecode(W.eventEncode(["say", "café ☃", { a: [1, null] }])),
    ["say", "café ☃", { a: [1, null] }]);
  assert.equal(W.type(W.eventEncode(["x"])), 3);
  const p = { x: -3.3, z: 250.1, yaw: 4.2, vx: -6.5, vz: 11.3, state: "dodge", t: 0.321,
    move: W.moves[0], hp: 50, maxHp: 100, speed: 24.6, guardT: 0, sprint: true };
  const buf = W.stateEncode(p);
  assert.equal(W.type(buf), 2);
  const d = W.stateDecode(buf);
  near(d.x, p.x, 1 / 64, "x");
  near(d.z, p.z, 1 / 64, "z");
  angNear(d.yaw, p.yaw, "yaw");
  near(d.vx, p.vx, 1 / 128, "vx");
  near(d.vz, p.vz, 1 / 128, "vz");
  assert.equal(d.state, "dodge");
  near(d.tt, p.t, 0.0005, "tt");
  assert.equal(d.move, p.move);
  near(d.hp, 0.5, 1 / 510, "hp");
  near(d.speed, p.speed, 1 / 16, "speed");
  assert.equal(d.guardT, 0);
  assert.equal(d.sprint, true);
  assert.equal(d.score, 0, "a state without a score carries 0");
  assert.equal(d.tier, 0, "a state without a tier carries 0");
  assert.equal(W.stateDecode(W.stateEncode({ ...p, move: null, sprint: false })).move, null);
});

check("a state carries its stamp", () => {
  const p = { x: 1, z: 2, yaw: 0, vx: 0, vz: 0, state: "free", t: 0, move: null, hp: 1, maxHp: 1,
    speed: 0, guardT: 0, sprint: false };
  const b = W.stateEncode(p, 54321);
  assert.equal(b.byteLength, 25);
  assert.equal(W.stateDecode(b).stamp, 54321);
  assert.equal(W.stateDecode(W.stateEncode(p)).stamp, 0);
  assert.equal(W.stateDecode(W.stateEncode(p, 65535)).stamp, 65535);
});

check("a snapshot carries the echo and the held time", () => {
  const ps = [player()], es = [enemy()];
  const s = W.snapDecode(W.snapEncode(1.5, 7, ps, es, 54321, 33));
  const d = W.snapDecode(W.snapEncode(1.5, 7, ps, es));
  assert.equal(s.echo, 54321);
  assert.equal(s.held, 33);
  assert.equal(d.echo, 0);
  assert.equal(d.held, 255);
  assert.equal(s.players.length, ps.length);
  assert.equal(s.en.length, es.length);
  assert.equal(W.snapEncode(0, 0, [], []).byteLength, 13);
});

check("the wire version is 8", () => {
  assert.equal(host.v, 8);
});

check("a state and a snapshot carry the whole score and the tier", () => {
  const p = { x: 1, z: 2, yaw: 0, vx: 0, vz: 0, state: "free", t: 0, move: null, hp: 1, maxHp: 1,
    speed: 0, guardT: 0, sprint: true };
  const st = (o) => W.stateDecode(W.stateEncode({ ...p, ...o }));
  const buf = W.stateEncode({ ...p, score: 4000000000, tier: 15 });
  assert.equal(buf.byteLength, 25);
  const d = W.stateDecode(buf);
  assert.equal(d.score, 4000000000);
  assert.equal(d.tier, 15);
  assert.equal(d.sprint, true, "the tier leaves sprint alone");
  assert.equal(st({ score: 777, tier: 2, sprint: false }).sprint, false);
  assert.deepEqual([st({ score: 777, tier: 2 }).score, st({ score: 777, tier: 2 }).tier], [777, 2]);
  // never NaN, and held inside a u32
  for (const o of [{}, { score: undefined, tier: undefined }, { score: NaN, tier: NaN }, { score: -5, tier: -1 }]) {
    const q = st(o);
    assert.deepEqual([q.score, q.tier], [0, 0], JSON.stringify(o));
  }
  assert.equal(st({ score: 2 ** 40 }).score, 4294967295);
  // a snapshot's player: 19 bytes, the same rules
  const sp = (o) => W.snapDecode(W.snapEncode(0, 0, [player(o)], [])).players[0];
  assert.equal(W.snapEncode(0, 0, [player()], []).byteLength - W.snapEncode(0, 0, [], []).byteLength, 19);
  assert.deepEqual([sp({ score: 4000000000, tier: 15 }).score, sp({ score: 4000000000, tier: 15 }).tier], [4000000000, 15]);
  const both = sp({ score: 1, tier: 15, sprint: true, away: true });
  assert.ok(both.sprint && both.away, "the tier leaves sprint and away alone");
  const none = sp({ tier: 15, sprint: false, away: false });
  assert.ok(!none.sprint && !none.away);
  for (const o of [{}, { score: NaN, tier: NaN }, { score: -5, tier: -1 }]) {
    const q = sp(o);
    assert.deepEqual([q.score, q.tier], [0, 0], JSON.stringify(o));
  }
  assert.equal(sp({ score: 2 ** 40 }).score, 4294967295);
});

check("a world event with a full description survives the round trip", () => {
  const h = loadHost();
  h.start({ hub: true });
  const c = fakeClient(h, 1, "fighter");
  c.ev("travel", "cave", 99);
  const ev = c.events.find((q) => q[0] === "world");
  assert.ok(ev, "no world event");
  const d = ev[1];
  for (const k of ["e", "kind", "gate", "seed", "sum", "n", "enemies", "dead", "bossDead", "t", "from", "won"])
    assert.ok(Object.hasOwn(d, k), "the description has no " + k);
  assert.deepEqual(W.eventDecode(W.eventEncode(ev)), ev);
  // and a hand-made one, back to the hall with a run time
  const back = ["world", { ...d, e: 3, kind: "hub", gate: null, seed: 0, enemies: [[0, "dummy", -5, -1, 3.14]],
    dead: [], bossDead: false, from: "cave", won: 312.45 }];
  assert.deepEqual(W.eventDecode(W.eventEncode(back)), back);
});

check("a join of the big cave built for two fits in one relay frame", () => {
  // the largest joins: a dungeon for two is the big cave with its extra
  // enemies; cave 99 and the seed of 1 to 20 with the most enemies
  const join = (seed) => {
    const h = loadHost();
    h.start({ seed, gate: "cave", two: true });
    const c = fakeClient(h, 1, "fighter");
    fakeClient(h, 2, "mage");
    assert.equal(c.join.n, 2);
    assert.equal(h.G.world.big, true);
    assert.equal(c.join.enemies.length, h.G.enemies.length);
    return { n: c.join.enemies.length, bytes: W.eventEncode(["join", c.join]).byteLength };
  };
  const h = loadHost();
  let most = 0,
    seed = 0;
  for (let s = 1; s <= 20; s++) {
    h.start({ seed: s, gate: "cave", two: true });
    if (h.G.enemies.length > most) [most, seed] = [h.G.enemies.length, s];
  }
  const j99 = join(99),
    jm = join(seed);
  assert.equal(j99.n, 188);
  assert.equal(jm.n, most);
  // the relay closes a socket on a frame over 16,384 bytes; it adds the pid byte
  for (const [s, j] of [[99, j99], [seed, jm]])
    assert.ok(j.bytes + 1 < 16384, "a join of seed " + s + ": " + j.bytes + " bytes");
  console.log(
    "     the larger join: seed " + (jm.bytes > j99.bytes ? seed : 99) + ", " +
      Math.max(jm.bytes, j99.bytes) + " bytes (" + Math.max(jm.n, j99.n) + " enemies); seed 99 " +
      j99.bytes + " bytes",
  );
});

check("the fake link delays, keeps order and never drops", () => {
  const cfg = { ping: 200, jit: 20, loss: 50, hold: false };
  const { client, host: hostEnd, step } = W.fakePair(cfg);
  const got = [];
  let now = 0;
  hostEnd.onmessage = (b) => got.push({ n: new DataView(b).getUint8(1), at: now });
  const sent = [];
  for (let i = 0; i < 200; i++) {
    now = i * 0.01;
    step(now);
    const b = new ArrayBuffer(2);
    new DataView(b).setUint8(1, i % 256);
    sent[i] = now;
    client.send(b);
  }
  for (let k = 0; k < 600; k++) {
    now = 2 + k * 0.01;
    step(now);
  }
  assert.equal(got.length, 200);
  got.forEach((g, i) => {
    assert.equal(g.n, i % 256, "order at " + i);
    assert.ok(g.at - sent[i] >= 0.08 - 1e-9, `frame ${i} arrived after ${g.at - sent[i]}`);
  });
  // the other way, no loss and no jitter: exactly ping / 2
  cfg.loss = 0;
  cfg.jit = 0;
  cfg.ping = 100;
  let back = -1;
  client.onmessage = () => (back = now);
  now = 10;
  step(now);
  hostEnd.send(new ArrayBuffer(1));
  for (let k = 1; k <= 10; k++) {
    now = 10 + k * 0.01;
    step(now);
  }
  near(back, 10.05, 0.0101, "ping read live at each send");
});

check("the fake link draws its loss and jitter from cfg.rnd when it is set", () => {
  // arrival times of 40 frames sent 10 ms apart, with cfg.rnd as given
  const arrivals = (rnd) => {
    const cfg = { ping: 100, jit: 10, loss: 30, hold: false, rnd };
    const { client, host: hostEnd, step } = W.fakePair(cfg);
    const at = [];
    let now = 0;
    hostEnd.onmessage = () => at.push(now);
    for (let i = 0; i < 40; i++) {
      now = i * 0.01;
      step(now);
      client.send(new ArrayBuffer(1));
    }
    for (let k = 1; k <= 200; k++) {
      now = 0.39 + k * 0.005;
      step(now);
    }
    return at;
  };
  const real = Math.random;
  let calls = 0;
  Math.random = () => {
    calls++;
    return real();
  };
  try {
    // a draw of 0: jitter -jit and lost (0 < loss), so ping / 2 - jit + ping + 60
    const zero = arrivals(() => 0);
    assert.equal(zero.length, 40);
    near(zero[0], 0.05 - 0.01 + 0.16, 0.0051, "first frame, all draws 0");
    // a draw of 0.5: no jitter, and lost only when loss is over 50
    const half = arrivals(() => 0.5);
    near(half[0], 0.05, 0.0051, "first frame, all draws 0.5");
    // a seeded generator: the same seed gives the same arrivals
    const seeded = (seed) => {
      let s = seed >>> 0;
      return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    };
    assert.deepEqual(arrivals(seeded(7)), arrivals(seeded(7)));
    assert.notDeepEqual(arrivals(seeded(7)), arrivals(seeded(8)));
    assert.equal(calls, 0, "Math.random is not read while cfg.rnd is set");
    // without cfg.rnd it is Math.random
    arrivals(undefined);
    assert.ok(calls >= 80, "Math.random read " + calls + " times without cfg.rnd");
  } finally {
    Math.random = real;
  }
});

check("the link hands over the same ArrayBuffer", () => {
  const cfg = { ping: 0, jit: 0, loss: 0, hold: false };
  const { client, host: hostEnd, step } = W.fakePair(cfg);
  const b = W.eventEncode(["a"]);
  let got = null;
  hostEnd.onmessage = (m) => (got = m);
  client.send(b);
  step(0.01);
  assert.equal(got, b);
});

check("a held link delivers the backlog in order when released", () => {
  const cfg = { ping: 40, jit: 0, loss: 0, hold: false };
  const { client, host: hostEnd, step } = W.fakePair(cfg);
  const got = [];
  hostEnd.onmessage = (b) => got.push(new DataView(b).getUint8(0));
  const send = (n) => {
    const b = new ArrayBuffer(1);
    new DataView(b).setUint8(0, n);
    client.send(b);
  };
  step(0);
  send(0);
  step(0.05);
  assert.deepEqual(got, [0]);
  cfg.hold = true;
  for (let i = 1; i <= 5; i++) {
    step(0.05 + i * 0.1);
    send(i);
  }
  step(2);
  step(5);
  assert.deepEqual(got, [0], "nothing arrives while held");
  cfg.hold = false;
  send(6);
  step(5.001);
  assert.deepEqual(got, [0, 1, 2, 3, 4, 5], "the backlog arrives on the first step");
  step(5.1);
  assert.deepEqual(got, [0, 1, 2, 3, 4, 5, 6]);
});

check("close() on either end calls the other's onclose on the next step", () => {
  for (const who of ["client", "host"]) {
    const cfg = { ping: 20, jit: 0, loss: 0, hold: false };
    const pair = W.fakePair(cfg);
    const other = who === "client" ? pair.host : pair.client;
    let closed = 0,
      mine = 0;
    other.onclose = () => closed++;
    pair[who].onclose = () => mine++;
    pair[who].close();
    assert.equal(closed, 0, "not before a step");
    pair.step(0.1);
    assert.equal(closed, 1);
    pair.step(0.2);
    assert.equal(closed, 1);
    assert.equal(mine, 0);
  }
});

check("COOP_PS ends in mend, every earlier index unchanged", () => {
  assert.equal(W.ps[W.ps.length - 1], "mend");
  assert.deepEqual(W.ps.slice(0, 13), ["free", "guard", "attack", "dodge", "hit",
    "gbreak", "heal", "execute", "blink", "grapple", "inspect", "held", "dead"]);
});
check("a state carries the veil and the guardian, apart from sprint and tier", () => {
  for (const [veil, wardOut] of [[false, false], [true, false], [false, true], [true, true]]) {
    const s = W.stateDecode(W.stateEncode({ ...player(), state: "mend", tier: 15, veil, wardOut }));
    assert.equal(s.veil, veil); assert.equal(s.ward, wardOut);
    assert.equal(s.tier, 15); assert.equal(s.sprint, true); assert.equal(s.state, "mend");
  }
});
check("a snapshot's player record carries them beside away and tier", () => {
  const p = player({ tier: 15, veil: true, wardOut: true }),
    r = W.snapDecode(W.snapEncode(1, 0, [p], [])).players[0];
  assert.equal(r.veil, true); assert.equal(r.ward, true);
  assert.equal(r.away, true); assert.equal(r.tier, 15); assert.equal(r.sprint, true);
});
check("a player without them reads false", () => {
  const s = W.stateDecode(W.stateEncode(player()));
  assert.equal(s.veil, false); assert.equal(s.ward, false);
  const r = W.snapDecode(W.snapEncode(1, 0, [player()], [])).players[0];
  assert.equal(r.veil, false); assert.equal(r.ward, false);
});

done();
