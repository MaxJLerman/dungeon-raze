// ---- the Pale Mother: Glowcap Grove's boss ----
// A great pale fungus rooted in the middle of the heart glade (genGrove's
// boss node), which is her chamber: G.inBoss, the boss bar and her reset on
// leaving, as the other bosses have. She never moves (no eStep; her step
// pins her to her post) and turns slowly to face the player. Her four stages
// are the shared boss marks (bossRise, hitEnemy): a mark holds her health
// (hpFloor), so no hit passes two, and her roar takes no damage. Her table
// is added to EDEF at load time, as the Grove's types are (06g), so rankDefs
// scales it. Her body is in 05d_mother.js and her effects in 07e_motherfx.js
// (docs/notes/d-enemies.md, the Pale Mother).

// Every number of hers, all first guesses: r her body's radius, top her
// height, turn how fast she turns (rad/s, slower than a player circles her),
// marks the shares of her health that start stages 2 to 4, stageTm the tempo
// of each stage (wind-ups, recoveries and the gaps between), roarT a roar's
// length, light her glow (the Grove's teal), spike what a burst that hits adds
// to the trip.
const MOTHER = {
  r: 2.2,
  top: 4.2,
  turn: 0.6,
  marks: [0.75, 0.5, 0.25],
  stageTm: [1, 0.85, 0.72, 0.61],
  roarT: 1.0,
  light: [0.45, 1, 0.8],
  spike: 0.4,
};
EDEF.mother = {
  name: "The Pale Mother",
  boss: true,
  // her fight holds while the player is in her chamber, and no further
  arena: true,
  fell: "THE PALE MOTHER FALLS",
  threat: 2,
  hp: 900,
  posture: 160,
  // a small speed, never used (a speed of 0 is NaN in the poses): she never steps
  speed: 0.1,
  turn: MOTHER.turn,
  r: MOTHER.r,
  // no further than her chamber's radius, so she never wakes for a player
  // outside it (which would reset her at once)
  sight: GROVE.heartR,
  cd: 1.4,
  poise: 2,
  top: MOTHER.top,
  marks: MOTHER.marks,
  stageTm: MOTHER.stageTm,
  roarT: { 2: MOTHER.roarT, 3: MOTHER.roarT, 4: MOTHER.roarT },
  light: MOTHER.light,
  lines: { 2: "Her brood stirs", 3: "The Pale Mother hungers", 4: "The roots wake" },
  atks: {
    // a burst of spores at the player's spot: aimed as the wind-up ends,
    // lands as the act ends, within r of it
    burst: { kind: "burst", wind: 1.0, act: 0.3, rec: 0.9, dmg: 8, r: 2.2, reach: 16, trig: 16 },
    // roots lash in a ring round her, out to reach
    sweep: { kind: "sweep", wind: 0.8, act: 0.25, rec: 0.8, dmg: 9, reach: 4.5, trig: 5 },
  },
};
// The living Pale Mother, or null.
function motherOf() {
  return G.enemies.find((o) => o.type === "mother" && !o.dead) || null;
}
// Every growth of hers gone at once, with no kill, score or death hook (as
// crocClearBloats). Each is marked dead and gone too, so a lock or a bomb on
// one lets go of it. Her growths come in a later stage of the build.
function motherWither(e) {
  const mine = (o) => o.mom === e && o.grown;
  for (const o of G.enemies) if (mine(o)) Object.assign(o, { dead: true, gone: true, state: "dead", hidden: true });
  G.enemies = G.enemies.filter((o) => !mine(o));
}
// Back to before the fight: full health, stage 1, idle and unaware at her
// post, facing the way in. A hold of hers is let go and her growths wither.
function motherReset(e) {
  const p = G.player;
  if (p && p.hold && p.hold.by === e) releaseHold();
  Object.assign(e, {
    hp: e.def.hp,
    phase: 1,
    state: "idle",
    t: 0,
    aware: false,
    x: e.hx,
    z: e.hz,
    y: 0,
    yaw: e.hyaw,
    kx: 0,
    kz: 0,
    atk: null,
    plan: null,
    token: false,
    posture: 0,
    flash: 0,
    hitDone: false,
  });
  motherWither(e);
  G.bossSeen = false;
}
// For tests and the dev menu: the living Pale Mother put at the start of
// stage n (1 to 4). For 2 to 4 her health goes to just under that stage's
// mark and the phase change runs as a hit's would (bossRise: the roar, her
// line, the stage's attacks); 1 is full health in stage 1. She is woken if
// she was not. Her phase after, or 0 with no living mother.
function motherStage(n) {
  const e = motherOf();
  if (!e) return 0;
  const d = e.def;
  alertE(e, true);
  if (n > 1) {
    e.phase = n - 1;
    e.hp = d.hp * d.marks[n - 2] - 0.01;
    bossRise(e);
  } else {
    e.phase = 1;
    e.hp = d.hp;
  }
  return e.phase;
}
// Her spore burst has hit the player: the trip spikes, never past 1 in all.
// Nothing in god mode.
function tripSpike() {
  if (DEV && DEV.god) return;
  const t = G.trip;
  t.spike = Math.min(t.spike + MOTHER.spike, 1 - t.base);
}
EBEH.mother = {
  // rooted: nothing moves her (a knock, a shove). Leaving her chamber, her
  // giving up or the player's death ends the fight (motherReset). Her
  // alert turns her no faster than her own turn.
  step(e, dt, c) {
    e.x = e.hx;
    e.z = e.hz;
    e.kx = e.kz = 0;
    if (!(e.state === "idle" && !e.aware) && (e.state === "return" || !G.inBoss || !c.alive)) motherReset(e);
    if (e.state !== "alert") return false;
    e.t += dt;
    e.yaw = turnTo(e.yaw, c.toP, MOTHER.turn * dt);
    if (e.t > 0.4) {
      e.state = "chase";
      e.t = 0;
    }
    return true;
  },
  // she turns toward the player and, her cooldown out, starts an attack whose
  // trigger the player is inside; she never steps
  chase(e, dt, c) {
    e.yaw = turnTo(e.yaw, c.toP, MOTHER.turn * dt);
    if (e.cd > 0 || !c.alive) return true;
    const a = chooseAtk(e, c.dist, c);
    if (!a) return true;
    e.atk = a;
    e.plan = null;
    e.state = "wind";
    e.t = 0;
    SFX.tele(!!a.unb);
    return true;
  },
  atkOk(e, a, c) {
    return !c || c.dist <= a.trig;
  },
  // the burst is aimed as the wind-up ends: the player's spot, no further
  // than its reach, and short of a stalk or wall in the way (bx, bz)
  wind(e, c) {
    const a = e.atk;
    if (a.kind !== "burst") return;
    const d = Math.min(c.dist, a.reach),
      ux = c.dist > 0 ? c.dx / c.dist : 0,
      uz = c.dist > 0 ? c.dz / c.dist : 0;
    let k = d;
    while (k > e.r && !c.w.los(e.x, e.z, e.x + ux * k, e.z + uz * k)) k -= 0.25;
    e.bx = e.x + ux * k;
    e.bz = e.z + uz * k;
  },
  // the burst lands as the act ends: a player within its r of where it
  // lands, with nothing between, is hurt, blotted and tripped, once; a
  // guard facing her or a dodge takes all three. The sweep reaches a player
  // within its reach on any step of the act, once
  act(e, dt, c) {
    const a = e.atk;
    if (e.hitDone) return;
    if (a.kind === "burst") {
      if (sat(e.t / a.act) < 1) return;
      e.hitDone = true;
      SFX.puff();
      if (Math.hypot(c.p.x - e.bx, c.p.z - e.bz) > a.r || !c.w.los(e.bx, e.bz, c.p.x, c.p.z)) return;
      if (hurtPlayer(a.dmg, e, a) === "hit") {
        blotPlayer(2);
        tripSpike();
      }
    } else if (a.kind === "sweep") {
      if (c.dist > a.reach) return;
      e.hitDone = true;
      hurtPlayer(a.dmg, e, a);
    }
  },
  // her roar takes nothing: the hit is turned aside
  hit(e) {
    return e.state === "roar" ? { blocked: true, dmg: 0, post: 0 } : null;
  },
  // each mark holds her health just under it, so a hit takes her one stage
  // and no further; past the last, nothing holds
  hpFloor(e) {
    const d = e.def;
    return e.phase <= d.marks.length ? d.hp * d.marks[e.phase - 1] - 0.01 : 0;
  },
  death(e) {
    motherWither(e);
  },
};
