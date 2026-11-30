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
// Her growths: growCap the most standing at once, by phase (none before
// stage 2); grow the weights their types are drawn by; rise how long one
// takes to come up out of the floor (s); growNear to growFar how far from her
// one stands, growClear how near the player at most, growFloor the open floor
// it needs round it (w.fieldAt), all in metres.
// Her swallow: swallowW how near the root's line the player must stand to be
// seized (m); heal the share of her health she heals a second while she holds
// the player inside her.
const MOTHER = {
  r: 2.2,
  top: 4.2,
  turn: 0.6,
  marks: [0.75, 0.5, 0.25],
  stageTm: [1, 0.85, 0.72, 0.61],
  roarT: 1.0,
  light: [0.45, 1, 0.8],
  spike: 0.4,
  growCap: [0, 0, 2, 3, 4],
  grow: { puffer: 0.45, crawler: 0.4, wailcap: 0.15 },
  rise: 1.0,
  growNear: 5,
  growFar: 10,
  growClear: 2.5,
  growFloor: 1.2,
  swallowW: 1.0,
  heal: 0.03,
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
    // from stage 2: she shudders and raises growths up to the stage's cap
    // (motherGrow); her act hook ends the act at once
    grow: { kind: "grow", from: 2, wind: 1.2, rec: 1.0, trig: 40 },
    // from stage 3: a root creeps from her to where the player stood as the
    // wind-up began (e.sw); a player near its line as it arrives is seized
    // and dragged into her; her act hook ends the act at once
    swallow: { kind: "swallow", from: 3, wind: 1.5, rec: 1.2, reach: 12, trig: 12 },
  },
};
// The living Pale Mother, or null.
function motherOf() {
  return G.enemies.find((o) => o.type === "mother" && !o.dead) || null;
}
// Her living growths.
function motherGrowths(e) {
  return G.enemies.filter((o) => o.mom === e && o.grown && !o.dead);
}
// Her grow act: growths raised up to her stage's cap, each of a type drawn
// by MOTHER.grow's weights, on open floor growNear to growFar from her and
// at least growClear from the player, facing them (a spot that fails is
// drawn again, up to 40 draws in all). Each is made as any enemy is, on the
// run's table, with no slot (it pays nothing, as a born rat), in her fight
// (inArena), and rising: safe, below the floor, out of the fight
// (enemyUpdate) until her step has counted its rise down.
function motherGrow(e, c) {
  const cap = MOTHER.growCap[e.phase] || 0,
    W = MOTHER.grow;
  let n = motherGrowths(e).length;
  for (let k = 0; k < 40 && n < cap; k++) {
    const an = Math.random() * TAU,
      d = MOTHER.growNear + Math.random() * (MOTHER.growFar - MOTHER.growNear),
      x = e.x + Math.sin(an) * d,
      z = e.z + Math.cos(an) * d;
    if (c.w.fieldAt(x, z) < MOTHER.growFloor || Math.hypot(x - c.p.x, z - c.p.z) < MOTHER.growClear) continue;
    let r = Math.random() * (W.puffer + W.crawler + W.wailcap),
      type = "wailcap";
    for (const t in W) if ((r -= W[t]) < 0) {
      type = t;
      break;
    }
    const g = makeEnemy({ type, x, z, yaw: Math.atan2(c.p.x - x, c.p.z - z), node: e.node });
    Object.assign(g, { grown: true, mom: e, inArena: true, safe: true, rise: MOTHER.rise, y: -g.def.top });
    G.enemies.push(g);
    n++;
  }
  SFX.thud(true);
}
// Each step: her rising growths come up out of the floor; one that is up is
// no longer safe, and is woken toward the player.
function motherRise(e, dt) {
  for (const g of G.enemies) {
    if (g.mom !== e || !g.grown || g.dead || !(g.rise > 0)) continue;
    g.rise = Math.max(0, g.rise - dt);
    g.y = -g.def.top * (g.rise / MOTHER.rise);
    if (g.rise > 0) continue;
    g.y = 0;
    g.safe = false;
    alertE(g, true);
  }
}
// Every growth of hers gone at once, with no kill, score or death hook (as
// crocClearBloats). Each is marked dead and gone too, so a lock or a bomb on
// one lets go of it.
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
    motherRise(e, dt);
    // the swallow's root starts from where the player stands as it begins
    if (e.state === "wind" && e.t === 0 && e.atk && e.atk.kind === "swallow") e.sw = { x: c.p.x, z: c.p.z };
    // the swallow's hold: she keeps it while the player is held by her, and
    // heals while they are inside her, never past her stage's start (so a
    // swallow cannot undo a mark); once it is over, however it ended, she
    // recovers
    if (e.state === "hold") {
      const p = c.p,
        d = e.def;
      if (p.state === "held" && p.hold && p.hold.by === e) {
        const cap = d.hp * (e.phase === 1 ? 1 : d.marks[e.phase - 2]) - 0.01;
        if (Math.hypot(p.x - e.x, p.z - e.z) <= MOTHER.r + 1 && e.hp < cap)
          e.hp = Math.min(cap, e.hp + MOTHER.heal * d.hp * dt);
        return true;
      }
      e.state = "rec";
      e.t = 0;
      e.atk = d.atks.swallow;
      e.token = false;
    }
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
  // her growths only while she is under her stage's cap
  atkOk(e, a, c) {
    if (a.kind === "grow" && motherGrowths(e).length >= (MOTHER.growCap[e.phase] || 0)) return false;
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
  // within its reach on any step of the act, once. The grow and the swallow
  // are done on the act's first step, which ends the act (neither has an act
  // length): her growths raised; or a player within swallowW of the root's
  // line from her to e.sw seized (grabPlayer refuses a dodge's
  // invulnerability, god mode and the rest), dragged into her and held
  act(e, dt, c) {
    const a = e.atk;
    if (a.kind === "grow" || a.kind === "swallow") {
      e.hitDone = true;
      e.state = "rec";
      e.t = 0;
      if (a.kind === "grow") motherGrow(e, c);
      else if (
        c.alive &&
        e.sw &&
        segDist(c.p.x, c.p.z, e.x, e.z, e.sw.x, e.sw.z) <= MOTHER.swallowW &&
        grabPlayer(e, { dps: 4, tx: e.x, tz: e.z, speed: 7, press: 0.175, limit: 5 })
      )
        e.state = "hold";
      return;
    }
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
