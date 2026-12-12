// The Healer in co-op, on the host: what its guardian's hits and cancels,
// and its book slam's knock, do there; Mend between the players; and
// Stillness against the host's enemies.
// Run with: node frontend/build.mjs && node frontend/tests/coop-healer.mjs
import assert from "node:assert/strict";
import { loadHost, fakeClient, run, check, done } from "./lib/coop.mjs";

// A host on cave 99 with the healer joined as pid 1.
function cave() {
  const h = loadHost();
  h.start({ seed: 99, gate: "cave" });
  const a = fakeClient(h, 1, "healer");
  return { h, a };
}
// The husk at index i of the spawn list (cave 99: 37 stands alone near the
// start, 18 in a pack of four).
function husk(h, i) {
  const e = h.G.enemies[i];
  assert.equal(e.type, "husk");
  return e;
}
// A walkable point d metres from enemy e, in its line of sight.
function spot(h, e, d) {
  const w = h.G.world;
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36,
      x = e.x + Math.sin(a) * d,
      z = e.z + Math.cos(a) * d;
    if (w.fieldAt(x, z) > 0.6 && w.los(e.x, e.z, x, z)) return { x, z };
  }
  throw new Error("no spot " + d + " m from the enemy");
}
// e in the wind-up of its attack k (swing number 7), awake, its attack free
// to plan; the healer's proxy 1.5 m from it, at health hp of its whole
function windUp(h, a, e, k, extra = {}) {
  const q = spot(h, e, 1.5);
  a.at(q.x, q.z, extra);
  Object.assign(e, { state: "wind", atk: e.def.atks[k], t: 0, an: 7, aware: true, cd: 0, plan: e.def.atks[k] });
  return q;
}
const WARD = 4,
  CANCEL = 8,
  // HEALER.cancelCD, which the host does not hand out
  CANCEL_CD = 2.5;
// the guardian's first strike on e as its page sends it, having seen e in
// seenState of swing seenAn
const ward = (a, e, seenState = "wind", seenAn = 7, dmg = 8) =>
  a.ev("hit", e.id, dmg, 8, WARD | CANCEL, "ward", null, null, seenState, seenAn, 0);

check("a guardian's cancel stops a wind-up and charges the attack", () => {
  const { h, a } = cave(),
    e = husk(h, 37);
  windUp(h, a, e, "swipe");
  ward(a, e);
  assert.equal(e.state, "hit");
  assert.equal(e.plan, null, "the plan stands");
  assert.ok(e.cd >= CANCEL_CD, "cd " + e.cd);
});
check("a cancel stops the act of the swing the page saw", () => {
  const { h, a } = cave(),
    e = husk(h, 37);
  windUp(h, a, e, "swipe");
  e.state = "act";
  ward(a, e, "wind", 7);
  assert.equal(e.state, "hit");
  assert.equal(e.plan, null, "the plan stands");
  assert.ok(e.cd >= CANCEL_CD, "cd " + e.cd);
});
check("a cancel does not stop the act of another swing", () => {
  const { h, a } = cave(),
    e = husk(h, 37);
  windUp(h, a, e, "swipe");
  e.state = "act";
  e.an = 8;
  const hp0 = e.hp;
  ward(a, e, "wind", 7);
  assert.equal(e.state, "act");
  assert.ok(e.hp < hp0, "the hit did not land");
});
check("a cancel never stops a boss", () => {
  const { h, a } = cave(),
    e = h.G.enemies.find((q) => q.type === "warden");
  assert.ok(e, "no Warden");
  windUp(h, a, e, "c1");
  const hp0 = e.hp;
  ward(a, e);
  assert.equal(e.state, "wind");
  assert.ok(e.hp < hp0, "the hit did not land");
  // nor its act
  e.state = "act";
  ward(a, e);
  assert.equal(e.state, "act");
});
check("a ward hit changes no proxy's health", () => {
  const { h, a } = cave(),
    e = husk(h, 37);
  windUp(h, a, e, "swipe", { hp: 50, maxHp: 100 });
  const px = h.S.px.get(1),
    hp0 = px.hp;
  assert.ok(hp0 > 0 && hp0 < px.maxHp, "the proxy is not hurt: " + hp0 + " of " + px.maxHp);
  ward(a, e);
  assert.ok(e.hp < e.def.hp, "the hit did not land");
  assert.equal(px.hp, hp0);
});
check("the slam's knock is applied, held to 0 to 20", () => {
  const { h, a } = cave(),
    e = husk(h, 37);
  assert.equal(e.def.poise, 0);
  const q = spot(h, e, 1.5);
  a.at(q.x, q.z);
  const px = h.S.px.get(1);
  // the knock that a hit of knock k leaves, along the unit direction from
  // the proxy to e
  const knock = (k) => {
    e.kx = e.kz = 0;
    e.state = "chase";
    e.posture = 0;
    const dl = Math.hypot(e.x - px.x, e.z - px.z),
      ux = (e.x - px.x) / dl,
      uz = (e.z - px.z) / dl;
    a.ev("hit", e.id, 1, 0, 1, "melee", null, null, e.state, e.an, k);
    return { len: Math.hypot(e.kx, e.kz), along: e.kx * ux + e.kz * uz };
  };
  const k16 = knock(16),
    big = knock(1e9),
    nan = knock(NaN),
    neg = knock(-4),
    none = knock(0);
  assert.ok(Math.abs(k16.len - 16) < 1e-6 && Math.abs(k16.along - 16) < 1e-6, JSON.stringify(k16));
  assert.ok(Math.abs(big.len - 20) < 1e-6 && Math.abs(big.along - 20) < 1e-6, JSON.stringify(big));
  // no knock: a heavy hit's own 9
  for (const r of [nan, neg, none]) assert.ok(Math.abs(r.len - 9) < 1e-6, JSON.stringify(r));
});
check("a guardian's killing hit sends the kill with ward 1, a player's with 0", () => {
  const { h, a } = cave(),
    e = husk(h, 37),
    f = husk(h, 18);
  windUp(h, a, e, "swipe");
  e.hp = 5;
  ward(a, e);
  assert.equal(e.dead, true, "the ward did not kill");
  f.hp = 5;
  f.aware = true;
  a.ev("hit", f.id, 8, 0, 0, "melee", null, null, f.state, f.an || 0, 0);
  assert.equal(f.dead, true, "the mace did not kill");
  run(h, 0.1, () => a.at(h.G.world.spawn.x, h.G.world.spawn.z));
  const kills = a.events.filter((ev) => ev[0] === "kill"),
    ke = kills.find((ev) => ev[1] === e.id),
    kf = kills.find((ev) => ev[1] === f.id);
  assert.ok(ke && kf, JSON.stringify(kills));
  assert.equal(ke[4], 1);
  assert.equal(kf[4], 0);
});

// Mend: the healer's page sends ["mend", seq] as its own Mend lands; the
// host names the proxies it reaches in ["mended", t, from, pids].
// A host on cave 99 with the healer pid 1 and a partner pid 2 of class cls
// standing d metres from it along x, both having arrived.
function pair(d, cls = "fighter") {
  const { h, a } = cave(),
    b = fakeClient(h, 2, cls),
    w = h.G.world.spawn;
  a.at(w.x, w.z);
  b.at(w.x + d, w.z);
  run(h, 0.1, () => {
    a.at(w.x, w.z);
    b.at(w.x + d, w.z);
  });
  return { h, a, b, w };
}
const mended = (c) => c.events.filter((ev) => ev[0] === "mended");
check("a Mend reaches a partner within mendR and names both", () => {
  const { a, b } = pair(5);
  a.ev("mend");
  for (const c of [a, b]) {
    const m = mended(c);
    assert.equal(m.length, 1, JSON.stringify(m));
    assert.equal(m[0][2], 1);
    assert.deepEqual(m[0][3], [1, 2]);
    assert.equal(typeof m[0][1], "number");
  }
});
check("a Mend does not reach a partner out of range, dead, away or not there", () => {
  const names = (c) => mended(c).map((ev) => ev[3]);
  // out of range
  let t = pair(7);
  t.a.ev("mend");
  assert.deepEqual(names(t.a), [[1]]);
  // dead
  t = pair(5);
  t.b.at(t.w.x + 5, t.w.z, { state: "dead" });
  run(t.h, 0.1);
  t.a.ev("mend");
  assert.deepEqual(names(t.a), [[1]]);
  // away: unheard for COOP.AWAY
  t = pair(5);
  run(t.h, 3, () => t.a.at(t.w.x, t.w.z));
  assert.ok(t.h.S.px.get(2).away, "the partner is not away");
  t.a.ev("mend");
  assert.deepEqual(names(t.a), [[1]]);
  // not there: a partner that has not answered the world with its at
  const { h, a } = cave(),
    b = fakeClient(h, 2, "fighter", { at: false }),
    w = h.G.world.spawn;
  b.at(w.x + 3, w.z);
  run(h, 0.1, () => a.at(w.x, w.z));
  a.ev("mend");
  assert.deepEqual(names(a), [[1]]);
});
check("a mend from a proxy that is not a Healer is ignored", () => {
  const { a, b } = pair(3);
  b.ev("mend");
  assert.equal(mended(a).length + mended(b).length, 0);
});
check("a mend from a healer that is dead or away is ignored", () => {
  const t = pair(3);
  t.a.at(t.w.x, t.w.z, { state: "dead" });
  run(t.h, 0.1);
  t.a.ev("mend");
  assert.equal(mended(t.a).length + mended(t.b).length, 0);
});
check("a mend from a healer that is away is ignored", () => {
  const t = pair(3);
  // unheard for COOP.AWAY: only the partner sends states
  run(t.h, 3, () => t.b.at(t.w.x + 3, t.w.z));
  assert.ok(t.h.S.px.get(1).away, "the healer is not away");
  t.a.ev("mend");
  assert.equal(mended(t.a).length + mended(t.b).length, 0);
});
check("two healers mend each other", () => {
  const { a, b } = pair(4, "healer");
  a.ev("mend");
  b.ev("mend");
  for (const c of [a, b]) {
    const m = mended(c);
    assert.equal(m.length, 2, JSON.stringify(m));
    assert.deepEqual(m.map((ev) => ev[2]), [1, 2]);
    for (const ev of m) assert.deepEqual(ev[3], [1, 2]);
  }
});
// Stillness: the page sends its veil in every state; the host's enemies
// pass over a hidden healer for the other player, and find one by touch.
// A host on cave 99 with the healer pid 1 and a fighter pid 2, both having
// arrived, and the lone husk 37 awake.
function hide() {
  const { h, a } = cave(),
    b = fakeClient(h, 2, "fighter"),
    e = husk(h, 37);
  e.aware = true;
  e.state = "chase";
  e.cd = 99;
  return { h, a, b, e };
}
const found = (c) => c.events.filter((ev) => ev[0] === "found");
check("an enemy passes over a hidden healer for the other player", () => {
  const { h, a, b, e } = hide(),
    qa = spot(h, e, 4),
    qb = spot(h, e, 8);
  e.tg = 1;
  const both = () => {
    a.at(qa.x, qa.z, { veil: true });
    b.at(qb.x, qb.z);
  };
  both();
  assert.equal(h.S.px.get(1).veil, true);
  run(h, 1 / 60, both);
  assert.equal(e.tg, 2);
  // and back to the healer, nearer by more than COOP.STICK, once the veil
  // is off
  run(h, 1 / 60, () => {
    a.at(qa.x, qa.z);
    b.at(qb.x, qb.z);
  });
  assert.equal(e.tg, 1);
});
check("with nobody else to hunt it loses the hidden healer", () => {
  const { h, a, b, e } = hide(),
    qa = spot(h, e, 6),
    w = h.G.world.spawn;
  // it last saw the healer where it stands, half a second ago (past
  // PURSUIT.lostT: within it a hunter may still swing, as in single player)
  Object.assign(e, { tg: 1, cd: 0, lsx: e.x, lsz: e.z, lvx: 0, lvz: 0, lost: 0.5 });
  const states = new Set();
  run(h, 1, () => {
    a.at(qa.x, qa.z, { veil: true });
    b.at(w.x, w.z, { state: "dead", hp: 0 });
    states.add(e.state);
  });
  assert.equal(e.tg, 1, "it left its target for nobody");
  assert.ok(!states.has("wind") && !states.has("act"), [...states].join());
  let sees = null;
  h.as(h.S.px.get(1), () => (sees = h.canSee(e)));
  assert.equal(sees, false);
  assert.equal(e.aware, true, "it gave up at once");
  assert.equal(e.state, "search");
});
check("a boss always finds a hidden healer", () => {
  const { h, a, b } = hide(),
    e = h.G.enemies.find((q) => q.def.boss),
    bc = h.G.world.boss,
    qa = spot(h, e, 4),
    qb = spot(h, e, 6);
  assert.ok(Math.hypot(qa.x - bc.x, qa.z - bc.z) < bc.r && Math.hypot(qb.x - bc.x, qb.z - bc.z) < bc.r);
  Object.assign(e, { aware: true, state: "chase", cd: 99, tg: 1 });
  run(h, 0.2, () => {
    a.at(qa.x, qa.z, { veil: true });
    b.at(qb.x, qb.z);
  });
  assert.equal(h.S.px.get(1).veil, true);
  assert.equal(e.tg, 1);
});
check("a guardian hit from a hidden healer does not turn the enemy on them", () => {
  const { h, a, b, e } = hide(),
    qa = spot(h, e, 2),
    qb = spot(h, e, 1.5);
  const both = () => {
    a.at(qa.x, qa.z, { veil: true });
    b.at(qb.x, qb.z);
  };
  run(h, 0.1, both);
  assert.equal(e.tg, 2);
  // the guardian's, then a dot's
  a.ev("hit", e.id, 2, 0, WARD, "ward", null, null, e.state, e.an, 0);
  assert.equal(e.tg, 2, "a ward hit turned it");
  a.ev("hit", e.id, 2, 0, 2, "", null, null, e.state, e.an, 0);
  assert.equal(e.tg, 2, "a dot hit turned it");
  // the healer's own mace does
  a.ev("hit", e.id, 2, 0, 0, "melee", null, null, e.state, e.an, 0);
  assert.equal(e.tg, 1);
});
check("a touch finds the healer, tells it once and holds until the veil is off", () => {
  const { h, a } = cave(),
    e = husk(h, 37),
    px = h.S.px.get(1);
  assert.equal(e.aware, false);
  // the proxy 0.3 m from the husk, hidden
  const q = { x: e.x + 0.3, z: e.z };
  a.at(q.x, q.z, { veil: true });
  assert.equal(px.veil, true);
  run(h, 0.2, () => a.at(q.x, q.z, { veil: true }));
  const f = found(a);
  assert.equal(f.length, 1, JSON.stringify(f));
  assert.equal(f[0][1], 1);
  assert.equal(typeof f[0][2], "number");
  assert.equal(e.aware, true, "the husk did not wake");
  // a state sent before the page heard keeps the veil off
  a.at(q.x, q.z, { veil: true });
  assert.equal(px.veil, false);
  assert.equal(px.found, true);
  // the page unveiled: a state with it off, then hidden again
  a.at(q.x, q.z, { veil: false });
  assert.equal(px.found, false);
  a.at(q.x, q.z, { veil: true });
  assert.equal(px.veil, true);
});
check("a touch by an enemy hunting the other player still finds the hidden healer", () => {
  const { h, a, b, e } = hide(),
    qa = spot(h, e, 4),
    qb = spot(h, e, 7);
  e.tg = 1;
  const apart = () => {
    a.at(qa.x, qa.z, { veil: true });
    b.at(qb.x, qb.z);
  };
  run(h, 1 / 60, apart);
  assert.equal(e.tg, 2, "it does not hunt the fighter");
  assert.equal(found(a).length, 0);
  // the hidden healer is walked onto it
  run(h, 1 / 60, () => {
    a.at(e.x + 0.3, e.z, { veil: true });
    b.at(qb.x, qb.z);
  });
  const f = found(a);
  assert.equal(f.length, 1, JSON.stringify(f));
  assert.equal(f[0][1], 1);
  assert.equal(h.S.px.get(1).veil, false);
});
check("a cancel does not cut a later swing's wind-up", () => {
  // a brute (poise 1): only a cancel cuts its wind-up, a husk flinches anyway
  const { h, a } = cave(),
    e = h.G.enemies.find((q) => q.type === "brute");
  windUp(h, a, e, "sw1");
  e.an = 8;
  const hp0 = e.hp;
  ward(a, e, "wind", 7);
  assert.equal(e.state, "wind", "the later swing's wind-up was cut");
  assert.ok(e.plan, "the plan was dropped");
  assert.ok(e.hp < hp0, "the hit did not land");
  // the swing the page saw is cut, as before
  e.an = 7;
  ward(a, e, "wind", 7);
  assert.equal(e.state, "hit");
});
done();
