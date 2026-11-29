// The Healer in co-op, on the host: what its guardian's hits and cancels,
// and its book slam's knock, do there.
// Run with: node build.mjs && node tests/coop-healer.mjs
import assert from "node:assert/strict";
import { loadHost, fakeClient, run, check, done } from "./lib/coop.mjs";

// A host on cave 99 with the healer joined as pid 1.
function cave() {
  const h = loadHost();
  h.start({ seed: 99, grade: "E" });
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
done();
