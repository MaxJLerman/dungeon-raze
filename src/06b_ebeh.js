// ---- per-type enemy behaviour hooks ----
// EBEH maps an enemy type (e.type) to optional hooks that add behaviour to
// the shared state machine. A type with no entry runs exactly as before. The
// `c` argument is { p, w, dx, dz, dist, toP, alive }, what enemyUpdate has
// already worked out for this step.
//   step(e, dt, c) -> bool       each awake step, after the senses and the
//                                knockback, before the state switch; true
//                                skips the switch this step
//   chase(e, dt, c) -> bool      in the chase case after the give-up and
//                                search checks, before the shared steering;
//                                true means the hook handled the step
//   canAttack(e, c) -> bool      false keeps chase from starting an attack
//                                (melee or shot) and from taking a token;
//                                e.plan is kept
//   atkOk(e, a, c) -> bool       in chooseAtk, for each attack that passed the
//                                shared filters (trig, phase, minTrig): false
//                                leaves attack a out of the choice. c is the
//                                hook argument, null for a type with no hooks
//   wind(e, c)                   once, as wind turns to act, for an atk.kind
//                                the shared code does not know (not shot,
//                                volley, slam or charge)
//   act(e, dt, c)                each act step for such a kind; the shared end
//                                of act (k >= 1 goes to rec) still runs
//                                unless the hook changed e.state
//   hit(e, dmg, post, o) -> null | { dmg, post, blocked }
//                                a result must carry both dmg and post
//                                in hitEnemy, after the Riftwalker bonus and
//                                before the ambush multiplier; o carries sx
//                                and sz (where a shot started) for a shot
//   hpFloor(e) -> number         in hitEnemy, once the damage is taken off
//                                after every multiplier (ambush, backstab,
//                                berserk): the least health the hit may
//                                leave. The crocodile's marks hold through it
//   death(e)                     at the end of kill
//   foot(e, x, z) -> bool        whether e may stand at (x, z); read through
//                                footOk, enforced by eStep and keepFooting
//   goal(e, c) -> {x,z} | null   in the chase case, after canAttack: a point to
//                                steer for in place of the player (zero within
//                                0.3 m of it). The enemy still turns to face the
//                                player, a wanting enemy walks to the point,
//                                one not attacking waits there and does not
//                                circle; the attack choice is unchanged
const EBEH = {};
// True when e may stand at (x, z): always, for a type with no foot hook.
function footOk(e, x, z) {
  const b = EBEH[e.type];
  return !b || !b.foot || b.foot(e, x, z);
}
// Run each update after every mover (knockback, lunges, separation, rifts)
// for a living enemy whose type has a foot hook: remember a position it may
// stand on, or put it back on the last one. When that spot is gone too (rock
// rose on it), the nearest point it may stand on: rings 0.25 m apart out to
// 4 m, 16 points each. None found leaves the body where it is.
function keepFooting(e) {
  if (footOk(e, e.x, e.z)) {
    e.okx = e.x;
    e.okz = e.z;
    return;
  }
  if (footOk(e, e.okx, e.okz)) {
    e.x = e.okx;
    e.z = e.okz;
    return;
  }
  for (let r = 0.25; r <= 4 + 1e-6; r += 0.25)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU,
        x = e.x + Math.sin(a) * r,
        z = e.z + Math.cos(a) * r;
      if (footOk(e, x, z)) {
        e.x = e.okx = x;
        e.z = e.okz = z;
        return;
      }
    }
}
// A type bound to water or to a wall: heavy to every class tool that moves an
// enemy, and not pushed by other enemies.
function bound(e) {
  return !!e.def.bound;
}
// The foot rule of every water-bound type: water (0.5 is the shore), room for
// its body, and its own body of water or the shore where there is none.
function waterFoot(e, x, z) {
  const w = G.world;
  if (e.body === undefined) e.body = w.bodyAt(e.x, e.z);
  if (w.waterAt(x, z) < 0.5 || w.fieldAt(x, z) < e.r) return false;
  const b = w.bodyAt(x, z);
  return b === e.body || b === -1;
}
// The foot rule of a wall-bound type: its post and nowhere else.
function wallFoot(e, x, z) {
  return Math.hypot(x - e.hx, z - e.hz) <= 0.01;
}
// The point of e's footing nearest the player (but no nearer than e.r + p.r
// + 0.4), from a 0.5 m lattice (on the world's multiples of 0.5, so it does not shift as e moves) within 12 m of
// e. Cached on e.goal and looked at again every 0.5 s; e's own spot when
// nothing is found.
function waterGoal(e, c) {
  if (e.goal && G.t - e.goalT < 0.5) return e.goal;
  const p = c.p,
    x0 = Math.ceil((e.x - 12) / 0.5) * 0.5,
    z0 = Math.ceil((e.z - 12) / 0.5) * 0.5,
    // a body in the water stops just short of the player and waits there,
    // instead of steering into them and shoving them across the pool
    keep = e.r + p.r + 0.4;
  const pts = [];
  let bd = 1e9;
  for (let x = x0; x <= e.x + 12; x += 0.5)
    for (let z = z0; z <= e.z + 12; z += 0.5) {
      if (Math.hypot(x - e.x, z - e.z) > 12 || !footOk(e, x, z)) continue;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < keep) continue;
      pts.push({ x, z, d });
      if (d < bd) bd = d;
    }
  // the nearest point to the player. With the player in the water that is a
  // ring round them, so among the points about as near as the best the one
  // nearest e wins: it stops on its own side and never steers through them.
  const ring = bd < keep + 0.75;
  let best = null,
    bc = 1e9;
  for (const q of pts) {
    if (q.d > bd + (ring ? 0.5 : 0)) continue;
    const cost = ring ? Math.hypot(q.x - e.x, q.z - e.z) : q.d;
    if (cost < bc) {
      bc = cost;
      best = q;
    }
  }
  e.goal = best ? { x: best.x, z: best.z } : { x: e.x, z: e.z };
  e.goalT = G.t;
  return e.goal;
}
// The rat swims but cannot bite while it does: a reading of 0.5 is still shore.
EBEH.rat = {
  canAttack: (e) => G.world.waterAt(e.x, e.z) <= 0.5,
};
// The drowned's cover stops what comes at its front. A hit's origin is where a
// shot started, else where a blast went off, else the player.
EBEH.drowned = {
  hit(e, dmg, post, o) {
    if (o.src === "aoe" || o.src === "exec" || e.state === "stagger") return null;
    const p = G.player,
      ox = o.sx !== undefined ? o.sx : o.fx !== undefined ? o.fx : p.x,
      oz = o.sz !== undefined ? o.sz : o.fz !== undefined ? o.fz : p.z;
    if (Math.abs(angDiff(e.yaw, Math.atan2(ox - e.x, oz - e.z))) >= e.def.guard) return null;
    return { dmg: 0, post: o.heavy ? post : post * e.def.guardLight, blocked: true };
  },
};
// The brood mother keeps her distance and sends out rats on a timer. The
// timer runs only while she is hunting and in a state where she is up and
// about; it is set on her first step, so nothing is added to makeEnemy.
const BROOD_STATES = { chase: 1, search: 1, wind: 1, act: 1, rec: 1 };
EBEH.brood = {
  step(e, dt, c) {
    if (e.birthT === undefined) e.birthT = BROOD.every - BROOD.first;
    if (!e.aware) {
      // a hunt that ends starts the next one from the first rat's delay
      e.birthT = BROOD.every - BROOD.first;
      return false;
    }
    if (G.inBoss || !BROOD_STATES[e.state]) return false;
    let n = 0;
    for (const o of G.enemies) if (o.mom === e && !o.dead) n++;
    if (n >= BROOD.cap) {
      // at the cap the timer waits: a slot that opens is filled `every` later
      e.birthT = 0;
      return false;
    }
    e.birthT += dt;
    if (e.birthT < BROOD.every) return false;
    e.birthT = 0;
    // behind her, away from the player
    const k = c.dist > 0.01 ? 1.4 / c.dist : 0,
      r = makeEnemy({ type: "rat", x: e.x - c.dx * k, z: e.z - c.dz * k, yaw: e.yaw, node: e.node, lv: e.lv });
    c.w.resolve(r, r.r);
    r.hx = e.hx;
    r.hz = e.hz;
    r.hyaw = e.hyaw;
    r.mom = e;
    r.born = true;
    G.enemies.push(r);
    alertE(r, true);
    e.birthAt = G.t;
    SFX.tele(false);
    sparks(r.x, 0.3, r.z, 10, e.def.eye, 4);
    return false;
  },
  // she bites only when the player is on her, so she takes no token (one of
  // the two attack slots) while she stands off
  canAttack: (e, c) => c.dist <= BROOD.close + 0.5,
  // back away while the player is inside her keep distance but not on her
  chase(e, dt, c) {
    if (!(c.dist > BROOD.close && c.dist < BROOD.keep)) return false;
    e.token = false;
    const ux = c.dx / c.dist,
      uz = c.dz / c.dist;
    e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
    e.strafeT -= dt;
    if (e.strafeT <= 0) {
      e.strafeT = 1.5 + Math.random() * 2;
      if (Math.random() < 0.5) e.strafe = -e.strafe;
    }
    const tx = -uz * e.strafe,
      tz = ux * e.strafe;
    eStep(e, -ux * 0.8 + tx * 0.5, -uz * 0.8 + tz * 0.5, e.def.speed * 0.6, dt);
    return true;
  },
};
// The bloater floats in water and cannot leave it (foot), waits at the shore
// nearest the player (goal) and bursts into a poison cloud when it dies.
EBEH.bloater = {
  foot: waterFoot,
  goal: waterGoal,
  death(e) {
    G.clouds.push({ x: e.x, z: e.z, lv: e.lv || 0, r: CLOUD.r, t: 0, tick: 0 });
  },
};
// The eel lives in one body of water (foot) and waits at the shore nearest the
// player (goal). It is under, and cannot be hit, except while it bites,
// recovers, flinches, is staggered or glows. In a hunt, every EEL.every s it
// glows for EEL.glow s and then shocks its whole pool: the player in the
// water of its body, and every other enemy there that is not an eel, whoever
// is on the bank is safe. A hunt that ends starts the count again.
const EEL_UP = { wind: 1, act: 1, rec: 1, hit: 1, recoil: 1, stagger: 1 };
EBEH.eel = {
  foot: waterFoot,
  goal: waterGoal,
  // a corpse neither glows nor shields itself
  death(e) {
    e.glowT = 0;
    e.safe = false;
  },
  step(e, dt, c) {
    const w = c.w;
    if (e.body === undefined) e.body = w.bodyAt(e.x, e.z);
    if (e.shockT === undefined) e.shockT = e.glowT = 0;
    e.safe = !EEL_UP[e.state] && !(e.glowT > 0);
    if (!e.aware || G.inBoss) {
      // an idle eel never shocks
      e.shockT = e.glowT = 0;
      e.safe = !EEL_UP[e.state];
      return false;
    }
    if (e.state === "stagger") return false;
    if (e.glowT > 0) {
      e.glowT -= dt;
      if (e.glowT > 0) return false;
      e.glowT = 0;
      e.shockT = 0;
      eelShock(e, w, c.p);
      e.safe = !EEL_UP[e.state];
      return false;
    }
    e.shockT += dt;
    if (e.shockT >= EEL.every) {
      e.glowT = EEL.glow;
      e.safe = false;
      SFX.tele(true);
    }
    return false;
  },
};
// The shock: hurts the player and every other enemy in e's body of water, and
// lights the pool for EEL.lit s.
function eelShock(e, w, p) {
  const id = e.body;
  if (id < 0 || id === undefined) return;
  // it feels the player in its water, but not a still Healer (unseen)
  if (p.state !== "dead" && !unseen(e) && w.waterAt(p.x, p.z) > 0.5 && w.bodyAt(p.x, p.z) === id)
    hurtPlayer(EEL.dmg, e, { dmg: EEL.dmg, unb: true, ground: EEL.ground });
  for (const o of G.enemies.slice())
    if (
      o !== e &&
      o.type !== "eel" &&
      !o.dead &&
      o.state !== "fall" &&
      !o.hidden &&
      !o.aloft &&
      w.waterAt(o.x, o.z) > 0.5 &&
      w.bodyAt(o.x, o.z) === id
    )
      // foe: not the player's hit, so it scores nothing
      hitEnemy(o, EEL.dmg, EEL.post, { src: "aoe", fx: e.x, fz: e.z, foe: true });
  const b = w.bodies[id];
  G.shocks.push({
    body: id,
    room: b && b.room >= 0 ? w.nodes[b.room] : null,
    t: 0,
    dur: EEL.lit,
  });
}
// The siren lives in one pool (foot) and comes to the shore nearest the
// player (goal). Her lunge (kind "grab") catches a player in reach in front
// of her and drags them into her pool (held); once the hold is over, however
// it ended, she sinks back toward her post and cannot attack for
// SIREN.grabCD s, but for her rake, which she still uses on a player within
// SIREN.near. Her song (kind "song") pulls the player toward her while she
// can see them; a dodge breaks it. The rake (rake, then rake2) is a plain
// melee attack run by the shared states. She changes pools within her room
// (sirenPick, sirenMove below): a leap over a narrow gap, a swim under a wide
// one, in a state of her own, "hop".
EBEH.siren = {
  foot: sirenFoot,
  goal: waterGoal,
  // she starts no attack without a clear line to the player, so a pier
  // between them stops all of them, nor at a hidden Healer (unseen)
  canAttack: (e, c) => !unseen(e) && c.w.los(e.x, e.z, c.p.x, c.p.z),
  // she cannot leave the water to close in, so she plans only an attack she
  // can start from where she is (else she would wait at the shore for a
  // player out of its reach); while she cannot grab, only the rake
  atkOk: (e, a, c) => c.dist <= sirenTrig(e, a) && (!(e.grabCD > 0) || !a.kind),
  step(e, dt, c) {
    if (e.body === undefined) e.body = c.w.bodyAt(e.x, e.z);
    e.grabCD = Math.max(0, (e.grabCD || 0) - dt);
    e.hopCD = Math.max(0, (e.hopCD || 0) - dt);
    e.hopLook = Math.max(0, (e.hopLook || 0) - dt);
    if (e.state !== "act") e.sing = false;
    // idle, every SIREN.patrol s she swims to another pool of her room
    if (e.state === "idle" && !e.hop) {
      if (e.patrolT === undefined) e.patrolT = sirenPatrolT();
      e.patrolT -= dt;
      if (e.patrolT <= 0) {
        e.patrolT = sirenPatrolT();
        const m = sirenPatrol(e);
        if (m) sirenGo(e, m);
      }
    }
    if (e.hop && sirenMove(e, dt)) return true;
    if (!e.grabbing) return false;
    const p = c.p;
    if (e.state === "hold" && p.hold && p.hold.by === e) {
      e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
      // she backs off to keep clear of the player she drags, so they reach
      // the water and are not shoved back onto the bank by her body
      const gx = e.dragX - e.x,
        gz = e.dragZ - e.z,
        gd = Math.hypot(gx, gz);
      if (gd > 0.05) eStep(e, gx / gd, gz / gd, Math.min(SIREN.dragSpeed, gd / dt), dt);
      return true;
    }
    // the hold is over: she let go, a hit or stagger made her, or the player
    // broke free or died
    e.grabbing = false;
    e.grabCD = SIREN.grabCD;
    if (e.state === "hold") {
      e.state = "rec";
      e.t = 0;
      e.atk = e.def.atks.lunge;
      e.token = false;
    }
    return false;
  },
  // while she cannot grab she makes for her post, watching the player,
  // unless they are close enough to rake
  chase(e, dt, c) {
    // a plan the player has stepped out of, or a grab or song she may not
    // use yet, is dropped and chosen again
    if (e.plan && (c.dist > sirenTrig(e, e.plan) + 0.3 || (e.grabCD > 0 && e.plan.kind))) e.plan = null;
    // a pool nearer a player out of her reach: she goes to it
    if (!(e.hopLook > 0)) {
      e.hopLook = SIREN.look;
      const m = sirenPick(e, c);
      if (m) {
        sirenGo(e, m);
        return true;
      }
    }
    if (!(e.grabCD > 0) || c.dist <= SIREN.near) return false;
    e.token = false;
    e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
    const hx = e.hx - e.x,
      hz = e.hz - e.z,
      hd = Math.hypot(hx, hz);
    if (hd > 0.3) eStep(e, hx / hd, hz / hd, e.def.speed, dt);
    return true;
  },
  // the lunge's wind-up is the shared red warning; the song's is her rising
  wind() {},
  act(e, dt, c) {
    const a = e.atk,
      p = c.p;
    e.sing = false;
    if (a.kind === "grab") {
      if (e.hitDone || c.dist > a.reach + 0.6 || Math.abs(angDiff(e.yaw, c.toP)) > a.arc / 2) return;
      // she cannot reach through a pier or a wall
      if (!c.w.los(e.x, e.z, p.x, p.z)) return;
      e.hitDone = true;
      // a parry that sent her reeling leaves nothing to grab with
      if (hurtPlayer(a.dmg, e, a) === "none" || e.state !== "act") return;
      const t = sirenDrag(e, c);
      if (grabPlayer(e, { dps: SIREN.dps, tx: t.x, tz: t.z, speed: SIREN.dragSpeed })) {
        e.state = "hold";
        e.t = 0;
        e.grabbing = true;
        e.dragX = t.hx;
        e.dragZ = t.hz;
      }
      return;
    }
    if (a.kind !== "song") return;
    e.yaw = turnTo(e.yaw, c.toP, e.def.turn * dt);
    if (!c.alive || ["held", "execute", "blink", "grapple", "inspect"].includes(p.state)) return;
    if (p.state === "dodge") {
      e.state = "rec";
      e.t = 0;
      return;
    }
    // a song sung pulls no one she cannot see: not through a wall, nor a
    // hidden Healer (unseen)
    if (unseen(e) || !c.w.los(e.x, e.z, p.x, p.z)) return;
    // pulled toward her, never into her, and never through a wall
    const room = c.dist - (e.r + p.r + 0.2);
    if (room <= 0) return;
    const s = Math.min(room, SIREN.pull * dt);
    p.x -= (c.dx / c.dist) * s;
    p.z -= (c.dz / c.dist) * s;
    // the player against the world's walls, not her level's ground (c.w)
    G.world.resolve(p, p.r);
    e.sing = true;
  },
};
// The distance at which the shared chase starts the siren's attack `a`.
function sirenTrig(e, a) {
  return a.trig + e.r * 0.3;
}
// Where the siren drags a player she has caught: where the line from the
// player through her crosses into the water, SIREN.drag m further along it,
// walked back toward the shore until it is footing of hers (her own spot when
// none is). hx, hz is where she backs off to meanwhile: e.r + p.r + 0.2 past
// that point on the same line, walked back the same way but no nearer than
// e.r + p.r (she stays where she is when there is no such spot).
function sirenDrag(e, c) {
  const p = c.p,
    w = c.w,
    d = c.dist,
    ux = d > 0.01 ? -c.dx / d : -Math.sin(e.yaw),
    uz = d > 0.01 ? -c.dz / d : -Math.cos(e.yaw);
  let s = 0;
  while (s < d && w.waterAt(p.x + ux * s, p.z + uz * s) < 0.5) s += 0.05;
  const sx = p.x + ux * s,
    sz = p.z + uz * s;
  const back = (x0, z0, k0, k1) => {
    for (let k = k0; k >= k1 - 1e-6; k -= 0.1)
      if (waterFoot(e, x0 + ux * k, z0 + uz * k)) return { x: x0 + ux * k, z: z0 + uz * k };
    return null;
  };
  const t = back(sx, sz, SIREN.drag, 0) || { x: e.x, z: e.z },
    h = back(t.x, t.z, e.r + p.r + 0.2, e.r + p.r) || { x: e.x, z: e.z };
  return { x: t.x, z: t.z, hx: h.x, hz: h.z };
}
// ---- the siren between pools ----
// Her foot rule: open floor (room for her body) while a move is under way
// past its start or she is stranded, else her own pool (waterFoot).
function sirenFoot(e, x, z) {
  if (e.strand || (e.hop && e.hop.ph !== "go")) return G.world.fieldAt(x, z) >= e.r;
  return waterFoot(e, x, z);
}
// Her footing points in body id, on the world's 0.5 m lattice within 25 m of
// the body's own point, cached on e.pts.
function sirenPts(e, id) {
  const all = e.pts || (e.pts = {});
  if (all[id]) return all[id];
  const w = G.world,
    b = w.bodies[id],
    out = [];
  if (b)
    for (let x = Math.ceil((b.x - 25) / 0.5) * 0.5; x <= b.x + 25; x += 0.5)
      for (let z = Math.ceil((b.z - 25) / 0.5) * 0.5; z <= b.z + 25; z += 0.5)
        if (w.waterAt(x, z) >= 0.5 && w.fieldAt(x, z) >= e.r && w.bodyAt(x, z) === id) out.push({ x, z });
  return (all[id] = out);
}
// The other bodies of water in the room of the one she is in (none in a
// tunnel's gutter).
function sirenRoom(e) {
  const w = G.world,
    b = w.bodies[e.body];
  if (!b || b.room < 0) return [];
  return w.bodies.filter((q) => q.room === b.room && q.id !== b.id).map((q) => q.id);
}
// The point of pts nearest (x, z).
function sirenNearest(pts, x, z) {
  let best = null,
    bd = 1e9;
  for (const q of pts) {
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
}
// True when a body of radius r can pass straight from a to b: a clear line,
// and room for it every 0.25 m along.
function sirenClear(w, ax, az, bx, bz, r) {
  if (!w.los(ax, az, bx, bz)) return false;
  const d = Math.hypot(bx - ax, bz - az),
    n = Math.ceil(d / 0.25);
  for (let i = 0; i <= n; i++) {
    const k = n ? i / n : 0;
    if (w.fieldAt(ax + (bx - ax) * k, az + (bz - az) * k) < r) return false;
  }
  return true;
}
// Metres of dry floor along the line from a to b, read every 0.1 m.
function sirenGap(w, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az),
    n = Math.max(1, Math.round(d / 0.1));
  let dry = 0;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    if (w.waterAt(ax + (bx - ax) * k, az + (bz - az) * k) < 0.5) dry += d / n;
  }
  return dry;
}
// The move a hunting siren makes, or null: none while she holds someone, in
// the SIREN.hopCD after a move, without sight of the player, or while the
// player is in her reach from some point of her pool. Otherwise the body of
// her room whose point nearest the player (no nearer than waterGoal keeps) is
// at least SIREN.hopGain m nearer than any of her own, along a line clear for
// her from her own point nearest it; the nearest such. A leap when that
// line's dry gap is at most SIREN.leapGap, else a swim.
function sirenPick(e, c) {
  if (e.grabbing || e.hopCD > 0 || e.lost > 0 || !EBEH.siren.canAttack(e, c)) return null;
  const p = c.p,
    w = c.w,
    own = sirenPts(e, e.body);
  if (!own.length) return null;
  let best = 1e9;
  for (const q of own) best = Math.min(best, Math.hypot(q.x - p.x, q.z - p.z));
  if (best <= sirenTrig(e, e.def.atks.lunge)) return null;
  const keep = e.r + p.r + 0.4;
  let pick = null;
  for (const id of sirenRoom(e)) {
    let T = null,
      td = 1e9;
    for (const q of sirenPts(e, id)) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d >= keep && d < td) {
        td = d;
        T = q;
      }
    }
    if (!T || td > best - SIREN.hopGain) continue;
    const L = sirenNearest(own, T.x, T.z);
    if (!sirenClear(w, L.x, L.z, T.x, T.z, e.r)) continue;
    if (!pick || td < pick.d) pick = { to: id, lx: L.x, lz: L.z, tx: T.x, tz: T.z, d: td };
  }
  if (!pick) return null;
  pick.how = sirenGap(w, pick.lx, pick.lz, pick.tx, pick.tz) <= SIREN.leapGap ? "leap" : "swim";
  // a leap clears the gap and no more: she lands at the body's point nearest
  // her side, taking off from her own point nearest that, and swims on
  if (pick.how === "leap") {
    const T = sirenNearest(sirenPts(e, pick.to), pick.lx, pick.lz),
      L = T && sirenNearest(own, T.x, T.z);
    if (L && sirenClear(w, L.x, L.z, T.x, T.z, e.r)) {
      pick.lx = L.x;
      pick.lz = L.z;
      pick.tx = T.x;
      pick.tz = T.z;
    }
  }
  return pick;
}
// The seconds to her next patrol swim, between the two of SIREN.patrol.
function sirenPatrolT() {
  return SIREN.patrol[0] + Math.random() * (SIREN.patrol[1] - SIREN.patrol[0]);
}
// True when every point 1 m from (x, z), in eight directions, is water.
function sirenDeep(w, x, z) {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    if (w.waterAt(x + Math.sin(a), z + Math.cos(a)) < 0.5) return false;
  }
  return true;
}
// A patrol swim, or null: to a body of her room picked at random among those
// with a deep point (sirenDeep) she has a clear line to, from her own point
// nearest it; that body's deep point nearest its own point (x, z). On patrol
// she never leaps.
function sirenPatrol(e) {
  const w = G.world,
    own = sirenPts(e, e.body),
    opts = [];
  if (!own.length) return null;
  for (const id of sirenRoom(e)) {
    const b = w.bodies[id];
    let T = null,
      td = 1e9;
    for (const q of sirenPts(e, id)) {
      const d = Math.hypot(q.x - b.x, q.z - b.z);
      if (d < td && sirenDeep(w, q.x, q.z)) {
        td = d;
        T = q;
      }
    }
    if (!T) continue;
    const L = sirenNearest(own, T.x, T.z);
    if (sirenClear(w, L.x, L.z, T.x, T.z, e.r)) opts.push({ to: id, lx: L.x, lz: L.z, tx: T.x, tz: T.z, how: "swim" });
  }
  return opts.length ? opts[(Math.random() * opts.length) | 0] : null;
}
// Starts move m: she makes for its start (lx, lz) in her own pool, then
// leaps or sinks.
function sirenGo(e, m) {
  e.hop = { ...m, from: e.body, ph: "go", t: 0 };
  e.state = "hop";
  e.token = false;
  e.plan = null;
  e.sing = false;
}
// True while she swims under with at most SIREN.tell s to go: the bubbles
// show where she will come up.
function sirenTell(e) {
  return !!e.hop && e.hop.ph === "under" && e.hop.left <= SIREN.tell;
}
// One step of a move: false when the shared states are to run this step.
// go: to the start in her pool; crouch, then air (e.y the arc) to the end;
// or sink, then under (hidden), then rise. A flinch or stagger (state no
// longer "hop") ends it where she is, but in the air over dry floor it
// knocks her down onto the floor, stranded (e.strand): a stagger of SIREN.strand s, open to an
// execution, and then she crawls to the nearest water of the two bodies,
// a flinch on the way putting off the crawl till it is over.
function sirenMove(e, dt) {
  const h = e.hop,
    w = G.world;
  if (e.state !== "hop") {
    const down = e.state === "hit" || e.state === "stagger";
    // knocked down over the water of either pool, she falls into it
    const b = w.waterAt(e.x, e.z) >= 0.5 ? w.bodyAt(e.x, e.z) : -1;
    if (h.ph === "air" && down && (b === h.from || b === h.to)) {
      h.to = b;
      h.tx = e.x;
      h.tz = e.z;
      sirenEnd(e, true);
      return false;
    }
    if (h.ph === "air" && down) {
      e.y = 0;
      if (e.state !== "stagger") stagger(e);
      e.dur = SIREN.strand;
      e.strand = true;
      h.ph = "crawl";
      h.t = 0;
      // the nearest footing of the body she left or the one she made for
      let best = null,
        bd = 1e9;
      for (const id of [h.from, h.to])
        for (const q of sirenPts(e, id)) {
          const d = Math.hypot(q.x - e.x, q.z - e.z);
          if (d < bd) {
            bd = d;
            best = { x: q.x, z: q.z, id };
          }
        }
      if (best) {
        h.tx = best.x;
        h.tz = best.z;
        h.to = best.id;
      }
      return false;
    }
    if (h.ph !== "crawl") {
      sirenEnd(e, h.ph === "rise");
      return false;
    }
    if (down) return false;
    e.state = "hop";
  }
  const to = (x, z) => Math.atan2(x - e.x, z - e.z),
    wade = wadeMul(w.waterAt(e.x, e.z), wadeOf(e.def));
  h.t += dt;
  switch (h.ph) {
    case "go": {
      e.yaw = turnTo(e.yaw, to(h.tx, h.tz), e.def.turn * dt);
      const gx = h.lx - e.x,
        gz = h.lz - e.z,
        gd = Math.hypot(gx, gz);
      // held up on the way: the move is given up
      if (h.t > 4) {
        sirenEnd(e, false);
        return false;
      }
      if (gd > 0.3) eStep(e, gx / gd, gz / gd, e.def.speed, dt);
      else {
        h.ph = h.how === "leap" ? "crouch" : "sink";
        h.t = 0;
      }
      break;
    }
    case "crouch":
      e.yaw = turnTo(e.yaw, to(h.tx, h.tz), e.def.turn * 2 * dt);
      if (h.t >= SIREN.crouch) {
        h.ph = "air";
        h.t = 0;
      }
      break;
    case "air": {
      // as far each step as keeps her on time to land at the end
      const gx = h.tx - e.x,
        gz = h.tz - e.z,
        gd = Math.hypot(gx, gz),
        left = Math.max(dt, SIREN.air - (h.t - dt));
      if (gd > 0.01) {
        e.yaw = to(h.tx, h.tz);
        eStep(e, gx / gd, gz / gd, (gd * Math.min(1, dt / left)) / dt / wade, dt);
      }
      const k = Math.min(1, h.t / SIREN.air);
      e.y = 4 * SIREN.leapH * k * (1 - k);
      if (h.t >= SIREN.air) {
        sirenEnd(e, true);
        return false;
      }
      break;
    }
    case "sink":
      if (h.t >= SIREN.sink) {
        h.ph = "under";
        h.t = 0;
        h.dur = Math.hypot(h.tx - e.x, h.tz - e.z) / SIREN.swim;
        e.hidden = true;
      }
      break;
    case "under": {
      const gx = h.tx - e.x,
        gz = h.tz - e.z,
        gd = Math.hypot(gx, gz);
      if (gd > 0.02) {
        e.yaw = to(h.tx, h.tz);
        eStep(e, gx / gd, gz / gd, Math.min(SIREN.swim, gd / dt) / wade, dt);
      }
      const d = Math.hypot(h.tx - e.x, h.tz - e.z);
      h.left = d / SIREN.swim;
      // there, or held up past the time the swim should take: she comes up
      if (d <= 0.02 || h.t > h.dur + 2) {
        h.ph = "rise";
        h.t = 0;
        h.left = 0;
        e.hidden = false;
      }
      break;
    }
    case "rise":
      if (h.t >= SIREN.rise) {
        sirenEnd(e, true);
        return false;
      }
      break;
    case "crawl": {
      const gx = h.tx - e.x,
        gz = h.tz - e.z,
        gd = Math.hypot(gx, gz);
      if (gd > 0.3 && h.t <= 8) {
        e.yaw = turnTo(e.yaw, to(h.tx, h.tz), e.def.turn * dt);
        eStep(e, gx / gd, gz / gd, SIREN.crawl, dt);
        break;
      }
      // there, or held up so long that the footing rule must put her back
      sirenEnd(e, gd <= 0.3);
      return false;
    }
  }
  return true;
}
// The end of a move: in the body she made for when she got there (arrived),
// else the one she left; held to its footing, her post where she is. One
// held up off the water (a wall rose across her way) is put at the nearest
// footing of either body, however far, since keepFooting looks only 4 m out.
// After a swim she starts no attack for SIREN.calm s.
function sirenEnd(e, arrived) {
  const h = e.hop,
    w = G.world;
  if (arrived && Math.hypot(h.tx - e.x, h.tz - e.z) < 1) e.body = h.to;
  e.hop = null;
  e.strand = false;
  e.hidden = false;
  e.y = 0;
  if (!(waterFoot(e, e.x, e.z) && w.bodyAt(e.x, e.z) === e.body)) {
    let best = null,
      bd = 1e9;
    for (const id of [h.from, h.to])
      for (const q of sirenPts(e, id)) {
        const d = Math.hypot(q.x - e.x, q.z - e.z);
        if (d < bd && w.fieldAt(q.x, q.z) >= e.r) {
          bd = d;
          best = { x: q.x, z: q.z, id };
        }
      }
    if (best) {
      e.x = e.okx = best.x;
      e.z = e.okz = best.z;
      e.body = best.id;
    }
  }
  keepFooting(e);
  e.hx = e.x;
  e.hz = e.z;
  e.hyaw = e.yaw;
  e.goal = null;
  e.route = null;
  e.hopCD = SIREN.hopCD;
  e.patrolT = sirenPatrolT();
  if (h.how === "swim") e.cd = Math.max(e.cd, SIREN.calm);
  if (e.state === "hop") {
    e.state = e.aware ? "chase" : "idle";
    e.t = 0;
  }
}
// The drain grabber is an arm in a grate. Its post is the spot 0.4 m out from
// the grate (foot holds it there), so it never moves, and it never chases,
// routes or takes a token: step runs its whole cycle.
//   hidden    (e.hidden) waits for a player within GRAB.r and GRAB.arc of its
//             facing in sight, then strikes: shown, the shared wind (the red
//             warning) and act, whose hook does the grab like the siren's
//   shown     for GRAB.show s after a strike or a hold, then hides; GRAB.back
//             damage taken while shown (e.dmgSince, from the hit hook) hides it
//             at once and ends any hold (its state leaves "hold")
//   hidden    again for GRAB.rearm s (e.rearmT) before it can strike again
// e.showT is how long it stays shown; it holds at GRAB.show while it strikes
// and holds, and runs down after. A flinch, recoil or stagger runs the shared
// timers; it hides when they have ended and the time is up.
const GRAB_BUSY = { wind: 1, act: 1, hold: 1, hit: 1, recoil: 1, stagger: 1, rec: 1 };
function grabHide(e) {
  e.hidden = true;
  e.aware = false;
  e.state = "idle";
  e.t = 0;
  e.atk = null;
  e.token = false;
  e.posture = 0;
  e.dmgSince = 0;
  e.rearmT = GRAB.rearm;
}
EBEH.grabber = {
  foot: wallFoot,
  // it never hunts: whatever wakes it leaves it where it is
  chase: () => true,
  hit(e, dmg) {
    if (!e.hidden) e.dmgSince = (e.dmgSince || 0) + dmg;
    return null;
  },
  step(e, dt, c) {
    const p = c.p;
    // it stays on its post: no knock moves it, not even the little foot allows
    e.x = e.hx;
    e.z = e.hz;
    e.kx = e.kz = 0;
    e.rearmT = Math.max(0, (e.rearmT || 0) - dt);
    if (e.hidden) {
      if (
        e.rearmT === 0 &&
        c.alive &&
        p.state !== "held" &&
        G.grabGrace <= 0 &&
        !unseen(e) &&
        c.dist <= GRAB.r &&
        Math.abs(angDiff(e.yaw, c.toP)) <= GRAB.arc &&
        c.w.los(e.x, e.z, p.x, p.z)
      ) {
        e.hidden = false;
        e.aware = true;
        e.dmgSince = 0;
        e.showT = GRAB.show;
        e.yaw = e.hyaw;
        e.atk = e.def.atks.grab;
        e.state = "wind";
        e.t = 0;
        e.hitDone = false;
        SFX.tele(true);
      }
      return true;
    }
    if (e.dmgSince >= GRAB.back) {
      grabHide(e);
      return true;
    }
    if (e.state === "hold") {
      if (p.state === "held" && p.hold && p.hold.by === e) {
        e.showT = GRAB.show;
        return true;
      }
      // the hold is over, however it ended: it lets go
      e.state = "rec";
      e.t = 0;
      e.atk = e.def.atks.grab;
      e.token = false;
    }
    if (e.state === "wind" || e.state === "act") e.showT = GRAB.show;
    else {
      e.showT -= dt;
      if (e.showT <= 0 && !GRAB_BUSY[e.state]) {
        grabHide(e);
        return true;
      }
    }
    // the shared timers run in the strike, the recovery and a flinch or stagger
    return !GRAB_BUSY[e.state];
  },
  act(e, dt, c) {
    const a = e.atk;
    if (a.kind !== "grab" || e.hitDone) return;
    if (c.dist > a.reach + 0.6 || Math.abs(angDiff(e.yaw, c.toP)) > a.arc / 2) return;
    e.hitDone = true;
    // a parry that sent it reeling leaves nothing to grab with
    if (hurtPlayer(a.dmg, e, a) === "none" || e.state !== "act") return;
    if (grabPlayer(e, { dps: GRAB.dps, tx: e.x, tz: e.z, speed: GRAB.speed })) {
      e.state = "hold";
      e.t = 0;
    }
  },
};
// ---- Old Sluicejaw ----
// The crocodile's fight runs in modes (e.mode), with e.modeT the time left in
// the mode. Its step hook drives every mode but land, where the shared state
// machine runs its attacks, posture, stagger and execution as for any boss.
//   wait   before the fight: hidden at its post until the player is in the
//          cavern (G.inBoss); then the boss bar comes up and it goes under
//   under  hidden, swimming through the water to e.spot, a shore picked on
//          entry; it rises once it is there and its time under is up
//   rise   hidden at e.spot for CROC.warn s: the warning (drawWakes)
//   land   up on the ring, surfacing in the rearing slam, for CROC.land s;
//          the clock stops in a stagger, and each stagger adds stagBonus;
//          a player in the water out of its reach for CROC.reachT ends it
//   dive   up, walking to the nearest shore, then under again
//   leap   at a mark: flying from where it stood to the first mouth of its
//          tunnel phase, over CROC.leapT (safe)
//   tunnel at the cavern's wall tunnels (e.tun): it shows at a mouth and
//          throws plates at the player, then goes on unseen through the wall
//          to the next mouth, which warns first
//   drop   from the last mouth down into the water under it, then under;
//          or, knocked down by a plate parried back from the mouth it stands
//          at (once a phase), onto the dry ring, staggered, then land
// In leap, tunnel and drop it is aloft (e.aloft): up in the wall, where only
// shots reach it, and no hit adds posture. Leaving the cavern or the player
// dying, in any mode, puts it back to wait at full health with no marks
// passed (crocReset).
// The marks: e.marks of the three, at 75%, 50% and 25% of its health, are
// passed. No hit takes it past the next (crocNextMark): its hit hook caps the
// damage and hpFloor holds it past any multiplier (crocFloor). Reaching one,
// once the player is not executing it, breaks off whatever it is doing, a
// hold included, and it leaps into the wall tunnels at once; in the tunnel
// phase hits take at most CROC.tunCap off it, and never pass the next mark.
// Every number is a starting value for the playtest:
//   under     how long a spell under lasts, from and to, in s
//   swim      its least speed under the water, m/s: it swims faster when
//             that is what it takes to reach its spot in its time under
//   warn      how long the warning lasts before it bursts out
//   burst     the damage to a player standing on the spot as it comes up
//   land      how long a land phase lasts, staggers aside
//   stagBonus what each stagger adds to the land phase
//   minNew    how far a new spot must be from the last one
//   near      how near the player a spot may be
//   rollDps   what the death roll's hold hurts a second
//   dragSpeed how fast it drags a caught player, m/s
//   rollIn    how far past the shore into the water it drags them
//   rollCD    how long after a roll, however it ended, before it rolls again
//   reachT    how long it stays up with the player in the water out of its
//             reach before it dives to come up at them
//   wetDry    for a player in the water, how far from dry footing a spot it
//             comes up at may be (the climb-out's furthest reach)
// and for the tunnel phase:
//   leapT     how long the leap from the ring to the first mouth lasts
//   mouthIn   how far toward the cavern's centre from a mouth it stands
//   mouthWarn how long the next mouth warns before it shows there
//   throwWind the whip before each plate
//   throwGap  the time between one plate and the next at a mouth
//   linger    how long it stays at a mouth after its last plate there
//   plateWait how much longer than linger it stays at most while a plate
//             from that mouth is still in the air, out or parried back, so
//             a parry from across the cavern can still knock it down (a
//             plate crosses 52 m in about 3.5 s, and comes back faster)
//   plateSpeed, plateDmg  a plate's speed (m/s) and damage
//   tunCap    the most that hits may take off it in one tunnel phase
//   dropT     how long the drop from the last mouth into the water lasts,
//             and the fall to the ring when a parried plate knocks it down
// and for the falling ceiling, from the 50% mark:
//   fallEvery how often a chunk of the ceiling comes down, from and to, in s
//   fallWarn  how long its dust warning shows on the floor before it lands
//   fallR     how near its centre a player is hurt as it lands
//   fallDmg   what that does to them
//   rockR     the radius of the rubble it leaves (a short capsule)
//   rockCap   how many heaps stand at once; a new one brings the oldest down
// and for the bloaters down the falls:
//   bloatEvery how often one washes down a fall while the fight is on, in s
//   bloatCap   how many of them may be alive at once
// and for its shadow:
//   shadowR   how near a light shaft's centre its shadow shows on the water
//             while it is under, fading out to nothing at this distance over
//             its last CROC_SHADOW_FADE m (the shafts stand over the dry
//             ring; each one's light reaches 11 m)
const CROC = {
  under: [3, 5],
  swim: 7,
  warn: 0.9,
  burst: 18,
  land: 10,
  stagBonus: 3,
  minNew: 8,
  near: 4,
  rollDps: 12,
  dragSpeed: 4,
  rollIn: 2,
  rollCD: 8,
  reachT: 3,
  wetDry: 6,
  leapT: 0.8,
  mouthIn: 1,
  mouthWarn: 1,
  throwWind: 0.5,
  throwGap: 1.2,
  linger: 1,
  plateSpeed: 15,
  plateDmg: 14,
  tunCap: 100,
  dropT: 0.6,
  plateWait: 4,
  fallEvery: [6, 10],
  fallWarn: 1.4,
  fallR: 1.6,
  fallDmg: 20,
  rockR: 1.4,
  rockCap: 5,
  bloatEvery: 14,
  bloatCap: 2,
  shadowR: 5,
};
// the rearing slam's hit is centred this far in front of it
const CROC_SLAM_AHEAD = 1;
// its shadow fades out over this much short of CROC.shadowR (drawWakes)
const CROC_SHADOW_FADE = 1.5;
// states in which it is busy in the water, and does not climb out yet
const CROC_WET_BUSY = { wind: 1, act: 1, hold: 1, stagger: 1 };
// The dry footing point on a 0.5 m lattice within R m (3 unless given) of
// (x, z), and in a clear line from it, nearest (tx, tz); null when there is
// none.
function crocDry(e, w, x, z, tx, tz, R = 3) {
  let best = null,
    bd = 1e9;
  const n = Math.round(R * 2);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      if (i * i + j * j > n * n) continue;
      const qx = x + i * 0.5,
        qz = z + j * 0.5,
        d = Math.hypot(qx - tx, qz - tz);
      if (d >= bd || w.waterAt(qx, qz) >= 0.5 || w.fieldAt(qx, qz) < e.r) continue;
      if (!w.los(x, z, qx, qz)) continue;
      bd = d;
      best = { x: qx, z: qz };
    }
  return best;
}
// The shore spots it may surface at: water points on a 1 m lattice centred on
// the cavern, inside its radius, with room for its body and dry footing
// within 3 m. Cached on e.shores.
function crocShores(e, w) {
  if (e.shores) return e.shores;
  const B = w.boss,
    R = Math.floor(B.r),
    out = [];
  for (let i = -R; i <= R; i++)
    for (let j = -R; j <= R; j++) {
      const x = B.x + i,
        z = B.z + j;
      if (Math.hypot(i, j) > B.r || w.waterAt(x, z) < 0.5 || w.fieldAt(x, z) < e.r) continue;
      if (crocDry(e, w, x, z, x, z)) out.push({ x, z, body: w.bodyAt(x, z) });
    }
  return (e.shores = out);
}
// Where it comes up next: of the shores still clear of rubble and with dry
// footing beside them, at least CROC.minNew from the last spot and CROC.near
// from the player, the nearest to the player; null when there is none.
// With the player in the water the water is its ground: any point of its
// swim net with dry footing within CROC.wetDry (so it can climb out), at any
// distance from the player and any but the last spot (1 m apart on the
// lattice), so it comes up under or beside them. Such a spot is a new object
// carrying R, the reach of its dry footing check.
function crocPickSpot(e, c) {
  const w = c.w || G.world,
    p = c.p,
    L = e.lastSpot,
    wet = w.waterAt(p.x, p.z) >= 0.5,
    cand = [];
  for (const s of wet ? crocSwimNet(e, w).pts : crocShores(e, w)) {
    if (w.fieldAt(s.x, s.z) < e.r) continue;
    if (L && Math.hypot(s.x - L.x, s.z - L.z) < (wet ? 0.5 : CROC.minNew)) continue;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (wet || d >= CROC.near) cand.push({ s, d });
  }
  cand.sort((a, b) => a.d - b.d);
  const R = wet ? CROC.wetDry : 3;
  for (const q of cand)
    if (crocDry(e, w, q.s.x, q.s.z, q.s.x, q.s.z, R))
      return wet ? { x: q.s.x, z: q.s.z, body: w.bodyAt(q.s.x, q.s.z), R } : q.s;
  return null;
}
// Its footing: room for its body, and on land dry floor unless it is in the
// water on purpose (e.wet: coming up, and the death roll). Under, rising and
// waiting the step hook moves it, so nothing is refused.
function crocFoot(e, x, z) {
  if (e.mode !== "land" && e.mode !== "dive") return true;
  const w = G.world;
  if (w.fieldAt(x, z) < e.r) return false;
  return e.mode !== "land" || e.wet || w.waterAt(x, z) < 0.5;
}
// Back to before the fight: full health, no marks passed, hidden at its post.
function crocReset(e) {
  Object.assign(e, {
    hp: e.def.hp,
    marks: 0,
    mode: "wait",
    modeT: 0,
    hidden: true,
    x: e.hx,
    z: e.hz,
    y: 0,
    yaw: e.hyaw,
    okx: e.hx,
    okz: e.hz,
    kx: 0,
    kz: 0,
    aware: false,
    state: "idle",
    t: 0,
    atk: null,
    plan: null,
    token: false,
    posture: 0,
    phase: 1,
    flash: 0,
    route: null,
    spot: null,
    lastSpot: null,
    path: null,
    wet: false,
    landT: 0,
    stagd: false,
    rolling: false,
    rollCD: 0,
    outT: 0,
    aloft: false,
    safe: false,
    tun: null,
    fallT: crocFallT(),
    bloatT: CROC.bloatEvery,
  });
  crocClearChunks(G.world);
  crocClearBloats();
  G.bossSeen = false;
}
// The water it swims under: points 1 m apart over the cavern with room for
// its body, each joined to its 8 neighbours where the midpoint is water too,
// and labelled by the joined piece (comp) it is in. Cached on e.swim.
function crocSwimNet(e, w) {
  if (e.swim) return e.swim;
  const B = w.boss,
    R = Math.ceil(B.r),
    N = 2 * R + 1,
    at = new Int32Array(N * N).fill(-1),
    pts = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = B.x + i - R,
        z = B.z + j - R;
      if (Math.hypot(x - B.x, z - B.z) > B.r || w.waterAt(x, z) < 0.5 || w.fieldAt(x, z) < e.r) continue;
      at[i * N + j] = pts.length;
      pts.push({ x, z, i, j, nb: [] });
    }
  for (const q of pts)
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const i = q.i + di,
          j = q.j + dj;
        if ((!di && !dj) || i < 0 || j < 0 || i >= N || j >= N) continue;
        const k = at[i * N + j];
        if (k >= 0 && w.waterAt(q.x + di / 2, q.z + dj / 2) >= 0.5) q.nb.push(k);
      }
  const comp = new Int32Array(pts.length).fill(-1);
  for (let s = 0, n = 0; s < pts.length; s++) {
    if (comp[s] >= 0) continue;
    comp[s] = n;
    for (let h = 0, qu = [s]; h < qu.length; h++)
      for (const k of pts[qu[h]].nb) if (comp[k] < 0) (comp[k] = n), qu.push(k);
    n++;
  }
  return (e.swim = { pts, comp });
}
// the point of the net nearest (x, z), in piece cp when it is given
function crocNode(net, x, z, cp) {
  let b = -1,
    bd = 1e9;
  for (let k = 0; k < net.pts.length; k++) {
    if (cp !== undefined && net.comp[k] !== cp) continue;
    const d = Math.hypot(net.pts[k].x - x, net.pts[k].z - z);
    if (d < bd) (bd = d), (b = k);
  }
  return b;
}
// The way under the water to e.spot, as points in order (e.path, e.pi). The
// moat and the centre pool are joined below the ring: a spot in water not
// joined to e's is reached by moving at once to that water's point nearest
// e, so its wake ends at one shore and starts at the other, never crossing
// dry floor.
function crocPlan(e, w) {
  const net = crocSwimNet(e, w),
    to = crocNode(net, e.spot.x, e.spot.z);
  e.path = [{ x: e.spot.x, z: e.spot.z }];
  e.pi = 0;
  if (to < 0) return;
  let from = crocNode(net, e.x, e.z);
  if (from < 0 || net.comp[from] !== net.comp[to]) {
    from = crocNode(net, e.x, e.z, net.comp[to]);
    e.x = net.pts[from].x;
    e.z = net.pts[from].z;
  }
  const prev = new Int32Array(net.pts.length).fill(-2);
  prev[from] = -1;
  for (let h = 0, qu = [from]; h < qu.length && prev[to] === -2; h++)
    for (const k of net.pts[qu[h]].nb) if (prev[k] === -2) (prev[k] = qu[h]), qu.push(k);
  for (let k = prev[to]; k >= 0 && k !== from; k = prev[k]) e.path.unshift(net.pts[k]);
}
// The health below which no hit takes it until the next mark is passed: 75%,
// 50% and 25% of its health, then 0 once all three are.
function crocNextMark(e) {
  return e.marks < 3 ? e.def.hp * (1 - 0.25 * (e.marks + 1)) : 0;
}
// the modes of the tunnel phase, in which it is aloft
const CROC_ALOFT = { leap: 1, tunnel: 1, drop: 1 };
// The least health a hit may leave (its hit hook and hpFloor): the next mark,
// and in the tunnel phase no more than CROC.tunCap below its health as the
// phase began, so the next mark is always reached on land.
function crocFloor(e) {
  const m = crocNextMark(e);
  return CROC_ALOFT[e.mode] && e.tun ? Math.max(m, e.tun.hp0 - CROC.tunCap) : m;
}
// Off to the nearest shore clear of rubble (dive), then under.
function crocDive(e, w) {
  let best = null,
    bd = 1e9;
  for (const s of crocShores(e, w)) {
    const d = Math.hypot(s.x - e.x, s.z - e.z);
    if (d < bd && w.fieldAt(s.x, s.z) >= e.r) (bd = d), (best = s);
  }
  e.mode = "dive";
  e.modeT = 4;
  e.spot = best || { x: e.x, z: e.z };
  e.state = "chase";
  e.atk = null;
  e.plan = null;
  e.token = false;
  e.wet = false;
}
const crocUnderT = () => CROC.under[0] + Math.random() * (CROC.under[1] - CROC.under[0]);
function crocUnder(e) {
  e.mode = "under";
  e.modeT = crocUnderT();
  e.hidden = true;
  e.spot = null;
  e.path = null;
  e.wet = false;
  e.state = "chase";
  e.atk = null;
  e.plan = null;
  e.token = false;
}
// It bursts out of the water at e.spot: a player on the spot is hit once and
// pushed clear of its body, and it comes up in the rearing slam.
function crocSurface(e, c) {
  const p = c.p,
    w = c.w;
  e.hidden = false;
  e.lastSpot = e.spot;
  e.mode = "land";
  e.landT = CROC.land;
  e.wet = true;
  e.stagd = false;
  e.outT = 0;
  e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
  splash(e.x, e.z, 30);
  sparks(e.x, 0.2, e.z, 16, [0.55, 0.85, 0.8], 6, 0.6);
  G.shake = Math.max(G.shake, 0.6);
  SFX.slam();
  e.burstHit = false;
  const d = Math.hypot(p.x - e.x, p.z - e.z);
  if (c.alive && d < e.r + 0.8) {
    e.burstHit = hurtPlayer(CROC.burst, e, { dmg: CROC.burst, unb: true }) !== "none";
    // never left inside it: out along the line from it, or toward dry floor
    let ux = 0,
      uz = 0;
    if (d > 0.05) (ux = (p.x - e.x) / d), (uz = (p.z - e.z) / d);
    else {
      const q = crocDry(e, w, e.x, e.z, e.x, e.z),
        qd = q ? Math.hypot(q.x - e.x, q.z - e.z) : 0;
      if (qd > 0.05) (ux = (q.x - e.x) / qd), (uz = (q.z - e.z) / qd);
      else (ux = -Math.sin(p.yaw)), (uz = -Math.cos(p.yaw));
    }
    const need = e.r + p.r + 0.3;
    if (d < need) {
      p.x = e.x + ux * need;
      p.z = e.z + uz * need;
      w.resolve(p, p.r);
    }
  }
  e.state = "wind";
  e.atk = e.def.atks.rear;
  e.t = 0;
  e.hitDone = false;
  e.plan = null;
  SFX.tele(true);
}
// ---- the tunnel phase ----
// how high over the straight line from the ring to the mouth the leap arcs
const CROC_LEAP_ARC = 2;
// a plate is drawn falling to this height over its flight to the player
const CROC_PLATE_Y = 1.25;
// Where it stands at wall tunnel i: the mouth pulled CROC.mouthIn toward the
// cavern's centre, so its body is in front of the wall, at the mouth's height.
function crocMouth(w, i) {
  const m = w.wallTunnels[i];
  return {
    x: m.x + Math.sin(m.yaw) * CROC.mouthIn,
    z: m.z + Math.cos(m.yaw) * CROC.mouthIn,
    y: m.y,
    yaw: m.yaw,
  };
}
// The plan of a tunnel phase: the mouths it visits in order (distinct, 1 to
// 4 of them and at most every mouth) and the plates it throws at each (n[k]:
// 1 or 2 in the phase from the 75% mark, else 1 to 4), each count random.
function crocMouthPlan(e, w) {
  const idx = w.wallTunnels.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const list = idx.slice(0, 1 + ((Math.random() * Math.min(4, idx.length)) | 0)),
    top = e.marks === 1 ? 2 : 4;
  return { list, n: list.map(() => 1 + ((Math.random() * top) | 0)) };
}
// At a mark: it drops what it was doing and leaps for the first mouth of a
// new plan. e.tun is the phase: the plan (list, n), the mouth it is at (k),
// sub "show" or "warn", t the time left in the sub (at a mouth, to the next
// plate, or after the last one to leaving), plates thrown at this mouth,
// hp0 its health as the phase began (the cap), knocked (a parried plate has
// knocked it down), and where the leap or the drop starts (x0, z0, y0) and
// the drop ends (px, pz).
function crocLeap(e, w) {
  const { list, n } = crocMouthPlan(e, w),
    q = crocMouth(w, list[0]);
  e.tun = {
    list,
    k: 0,
    n,
    sub: "show",
    t: CROC.throwWind,
    plates: 0,
    hp0: e.hp,
    knocked: false,
    x0: e.x,
    z0: e.z,
  };
  Object.assign(e, {
    mode: "leap",
    modeT: CROC.leapT,
    aloft: true,
    safe: true,
    hidden: false,
    wet: false,
    state: "chase",
    atk: null,
    plan: null,
    token: false,
    route: null,
    yaw: Math.atan2(q.x - e.x, q.z - e.z),
  });
  sparks(e.x, 0.3, e.z, 18, [0.55, 0.5, 0.45], 6, 0.5);
  G.shake = Math.max(G.shake, 0.4);
  SFX.whoosh(true);
}
// A spiked plate flung at the player from where it stands: a real enemy shot,
// parried and blocked like any other, drawn falling from the mouth's height
// to chest height over its flight to them. It starts out e.r + 0.3 toward
// them, or at them when they stand nearer (right under the mouth), and it
// records the mouth it came from (mouth: a wallTunnels index).
function crocPlate(e, p) {
  const a = Math.atan2(p.x - e.x, p.z - e.z),
    off = Math.min(e.r + 0.3, Math.hypot(p.x - e.x, p.z - e.z)),
    x = e.x + Math.sin(a) * off,
    z = e.z + Math.cos(a) * off,
    d = Math.max(2, Math.hypot(p.x - x, p.z - z)),
    s = CROC.plateSpeed;
  G.projs.push({
    x,
    y: e.y,
    z,
    vx: Math.sin(a) * s,
    vz: Math.cos(a) * s,
    vy: ((CROC_PLATE_Y - e.y) * s) / d,
    yTo: CROC_PLATE_Y,
    life: d / s + 1.5,
    own: "e",
    dmg: CROC.plateDmg,
    src: e,
    kind: "plate",
    plate: true,
    mouth: e.tun ? e.tun.list[e.tun.k] : -1,
    c: [0.78, 0.84, 0.66],
  });
  SFX.whoosh(false);
}
// how far from the foot of a mouth it looks for dry floor when knocked down
// (a fall pool of SEWER.fallR lies under every mouth)
const CROC_KNOCK_R = 9;
// A parried plate back from the mouth it stands at: knocked out of the wall,
// it falls over CROC.dropT to the dry floor of the ring nearest the foot of
// the mouth and lands staggered (the drop step, with T.knocked). Once a phase.
function crocKnock(e) {
  const w = G.world,
    T = e.tun,
    q = crocMouth(w, T.list[T.k]),
    to = crocDry(e, w, q.x, q.z, q.x, q.z, CROC_KNOCK_R) || crocDry(e, w, w.boss.x, w.boss.z, q.x, q.z, w.boss.r);
  T.knocked = true;
  Object.assign(T, { x0: e.x, z0: e.z, y0: e.y, px: to ? to.x : e.x, pz: to ? to.z : e.z });
  e.mode = "drop";
  e.modeT = CROC.dropT;
  e.safe = true;
  e.hidden = false;
  sparks(e.x, e.y, e.z, 22, CYAN, 8, 0.5);
  G.shake = Math.max(G.shake, 0.6);
  SFX.stagger();
  say("KNOCKED DOWN", "good", 1);
}
// The tunnel phase, one step: the leap, each mouth in turn, the drop. It
// stands where the phase puts it, so no knock moves it up there.
function crocTunnelStep(e, dt, c) {
  const w = c.w,
    p = c.p,
    T = e.tun;
  e.kx = e.kz = 0;
  e.speed = 0;
  if (e.mode === "leap") {
    e.modeT -= dt;
    const q = crocMouth(w, T.list[0]),
      k = sat(1 - e.modeT / CROC.leapT);
    e.x = lerp(T.x0, q.x, k);
    e.z = lerp(T.z0, q.z, k);
    e.y = q.y * k + CROC_LEAP_ARC * 4 * k * (1 - k);
    if (e.modeT > 1e-9) return true;
    e.mode = "tunnel";
    e.safe = false;
    e.x = q.x;
    e.z = q.z;
    e.y = q.y;
    sparks(e.x, e.y, e.z, 14, [0.55, 0.5, 0.45], 4, 0.4);
    SFX.thud(true);
    return true;
  }
  if (e.mode === "tunnel") {
    const q = crocMouth(w, T.list[T.k]);
    e.x = q.x;
    e.z = q.z;
    e.y = q.y;
    T.t -= dt;
    if (T.sub === "warn") {
      e.hidden = true;
      if (T.t > 1e-9) return true;
      T.sub = "show";
      T.t = CROC.throwWind;
      T.plates = 0;
      e.hidden = false;
      SFX.slam();
    }
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    if (T.t > 1e-9) return true;
    if (T.plates < T.n[T.k]) {
      crocPlate(e, p);
      T.plates++;
      T.t = T.plates < T.n[T.k] ? CROC.throwGap : CROC.linger;
      return true;
    }
    // a plate from this mouth still in the air, on its way out or parried
    // back: it waits for it, at most CROC.plateWait past the linger (T.t
    // runs on below 0 while it waits)
    const at = T.list[T.k];
    if (T.t > -CROC.plateWait && G.projs.some((r) => r.plate && r.src === e && r.mouth === at && r.life > 0))
      return true;
    // done at this mouth: on through the wall to the next, which warns first
    if (++T.k < T.list.length) {
      const n = crocMouth(w, T.list[T.k]);
      T.sub = "warn";
      T.t = CROC.mouthWarn;
      e.hidden = true;
      e.x = n.x;
      e.z = n.z;
      SFX.tele(false);
      return true;
    }
    // or down into the water under the last one
    const net = crocSwimNet(e, w),
      i = crocNode(net, q.x, q.z),
      to = i >= 0 ? net.pts[i] : q;
    Object.assign(T, { x0: e.x, z0: e.z, y0: e.y, px: to.x, pz: to.z });
    e.mode = "drop";
    e.modeT = CROC.dropT;
    e.safe = true;
    return true;
  }
  // drop: falling ever faster from the mouth into the water
  e.modeT -= dt;
  const k = sat(1 - e.modeT / CROC.dropT);
  e.x = lerp(T.x0, T.px, k);
  e.z = lerp(T.z0, T.pz, k);
  e.y = T.y0 * (1 - k * k);
  if (e.modeT > 1e-9) return true;
  e.y = 0;
  e.aloft = false;
  e.safe = false;
  if (T.knocked) {
    // knocked down onto the ring: staggered, and the land fight goes on
    // (e.tun stays, knocked, until the next leap)
    Object.assign(e, { mode: "land", landT: CROC.land, wet: false, stagd: false, outT: 0, atk: null, plan: null });
    stagger(e);
    sparks(e.x, 0.3, e.z, 24, [0.55, 0.5, 0.45], 7, 0.6);
    G.shake = Math.max(G.shake, 0.8);
    SFX.slam();
    return true;
  }
  e.tun = null;
  splash(e.x, e.z, 34);
  G.shake = Math.max(G.shake, 0.5);
  SFX.slam();
  crocUnder(e);
  return true;
}
// ---- the falling ceiling ----
// From the 50% mark (e.marks 2) a chunk of the cavern's ceiling comes down
// every CROC.fallEvery s while the fight is on. Each is an entry of G.chunks,
// { x, z, t, id, yaw, seed, ceil }: t counts down its dust warning
// (drawDust), and id is its rock once it lands (0 until then). It lands only
// on the dry ring, never in water or on the entrance crossing, hurts a player
// under it and never an enemy, and at most CROC.rockCap heaps stand at once.
// Its death leaves the heaps that have landed; a reset takes them all away.
// how far a chunk's capsule runs either side of its centre
const CROC_CHUNK_HL = 0.4;
// how far a chunk keeps from the entrance crossing
const CROC_CROSS_KEEP = 4;
const crocFallT = () => CROC.fallEvery[0] + Math.random() * (CROC.fallEvery[1] - CROC.fallEvery[0]);
// The entrance crossing, the dry gap in the moat where the cavern's one
// tunnel comes in: the longest arc of the circle through the middle of the
// moat that is not all water (waterAt below 1, so the gap runs out to the
// water's first grid points and is never narrower than the floor drawn dry).
// { ax, az, bx, bz, hw }: its middle line, from the moat's inner edge to the
// wall, and its half width. null when the moat has no gap. Cached on e.cross.
function crocCrossing(e, w) {
  if (e.cross !== undefined) return e.cross;
  const B = w.boss,
    r = B.r - SEWER.moatW / 2,
    N = 1440,
    dry = (k) => w.waterAt(B.x + Math.sin((k / N) * TAU) * r, B.z + Math.cos((k / N) * TAU) * r) < 1;
  let s0 = 0;
  while (s0 < N && dry(s0)) s0++;
  let best = null;
  // runs of dry samples, starting from a wet one so none is cut in two
  for (let k = 1, run = 0; k <= N && s0 < N; k++) {
    if (dry((s0 + k) % N)) run++;
    else run = 0;
    if (run && (!best || run > best.n)) best = { n: run, end: s0 + k };
  }
  if (!best) return (e.cross = null);
  const a = ((best.end - (best.n - 1) / 2) / N) * TAU,
    ux = Math.sin(a),
    uz = Math.cos(a);
  return (e.cross = {
    ax: B.x + ux * (B.r - SEWER.moatW),
    az: B.z + uz * (B.r - SEWER.moatW),
    bx: B.x + ux * B.r,
    bz: B.z + uz * B.r,
    hw: ((best.n / N) * TAU * r) / 2,
  });
}
// No water within CROC.rockR of (x, z): every grid point of the world's
// field within rockR + 1.5 is dry, so no cell the disc reaches has a wet
// corner and waterAt reads 0 all over it.
function crocChunkDry(w, x, z) {
  const R = CROC.rockR + 1.5,
    ox = w.minX || 0,
    oz = w.minZ || 0;
  for (let i = Math.ceil(x - R - ox); i <= x + R - ox; i++)
    for (let j = Math.ceil(z - R - oz); j <= z + R - oz; j++) {
      const gx = ox + i,
        gz = oz + j;
      if (Math.hypot(gx - x, gz - z) <= R && w.waterAt(gx, gz) > 0) return false;
    }
  return true;
}
// Where the next chunk comes down: a point 3 to 8 m from the player inside
// the cavern, dry within CROC.rockR, with fieldAt at least rockR + 0.5,
// CROC_CROSS_KEEP from the entrance crossing, clear of the crocodile's body
// and 2 rockR from every other chunk; null when none of 40 tries fits.
function crocChunkSpot(e, w, p) {
  const B = w.boss,
    R = CROC.rockR,
    X = crocCrossing(e, w);
  for (let k = 0; k < 40; k++) {
    const a = Math.random() * TAU,
      d = 3 + Math.random() * 5,
      x = p.x + Math.sin(a) * d,
      z = p.z + Math.cos(a) * d;
    if (Math.hypot(x - B.x, z - B.z) > B.r || w.fieldAt(x, z) < R + 0.5) continue;
    if (X && segDist(x, z, X.ax, X.az, X.bx, X.bz) - X.hw < CROC_CROSS_KEEP) continue;
    if (Math.hypot(x - e.x, z - e.z) < e.r + R) continue;
    if (G.chunks.some((q) => Math.hypot(q.x - x, q.z - z) < 2 * R)) continue;
    if (crocChunkDry(w, x, z)) return { x, z };
  }
  return null;
}
// A chunk starts to come down at (x, z): its warning shows from now.
function crocDropChunk(x, z) {
  const k = {
    x,
    z,
    t: CROC.fallWarn,
    id: 0,
    yaw: Math.random() * TAU,
    seed: (Math.random() * 1e9) | 0,
    ceil: G.world.ceilAt(x, z),
  };
  G.chunks.push(k);
  SFX.crumble();
  return k;
}
// A heap gives way: its rock out of the field, and every route asked again.
function crocChunkGone(w, k) {
  w.removeRock(k.id);
  for (const o of G.enemies) o.route = null;
  sparks(k.x, 0.8, k.z, 14, [0.55, 0.5, 0.45], 3, 0.8, 0.22);
  G.chunks = G.chunks.filter((q) => q !== k);
}
// Every chunk away, its rock out of the field: only the ceiling's own, so a
// cave-in standing elsewhere stays.
function crocClearChunks(w) {
  for (const k of G.chunks || []) if (k.id) w.removeRock(k.id);
  G.chunks = [];
}
// Moves o to the nearest point where ok holds, on rings 0.25 m apart out to
// 10 m; false, and o where it was, when there is none.
function crocFree(o, ok) {
  if (ok(o.x, o.z)) return true;
  for (let r = 0.25; r <= 10 + 1e-6; r += 0.25)
    for (let i = 0, n = Math.max(16, Math.ceil(r * 8)); i < n; i++) {
      const a = (i / n) * TAU,
        x = o.x + Math.sin(a) * r,
        z = o.z + Math.cos(a) * r;
      if (ok(x, z)) {
        o.x = x;
        o.z = z;
        return true;
      }
    }
  return false;
}
// A chunk lands: the oldest heap gives way when rockCap stand, the rock goes
// into the field, a player within CROC.fallR is hurt (unblockable; a
// dodge's invulnerability avoids it), and nobody is left inside: each body
// the rock reaches (it lowered fieldAt there below the body's radius) goes
// out from its line and is resolved, and one still short of room (a pocket
// between heaps, which resolve cannot climb out of) goes to the nearest
// point with room for it, for a body with a foot hook (the crocodile) the
// nearest it may stand on. A body the rock does not reach is not touched,
// so one leaning on a wall elsewhere stays where it is.
function crocChunkLand(w, k) {
  const p = G.player,
    stand = G.chunks.filter((q) => q.id);
  if (stand.length >= CROC.rockCap) crocChunkGone(w, stand[0]);
  const ux = Math.cos(k.yaw) * CROC_CHUNK_HL,
    uz = -Math.sin(k.yaw) * CROC_CHUNK_HL;
  Object.assign(k, { ax: k.x - ux, az: k.z - uz, bx: k.x + ux, bz: k.z + uz, t: 0 });
  const bodies = [p, ...G.enemies].map((o) => ({ o, f: w.fieldAt(o.x, o.z) }));
  k.id = w.addRock(k.ax, k.az, k.bx, k.bz, CROC.rockR);
  const reached = new Set();
  for (const { o, f } of bodies) {
    const f1 = w.fieldAt(o.x, o.z);
    if (f1 < o.r && f1 < f - 1e-6) reached.add(o);
  }
  if (p.state !== "dead" && Math.hypot(p.x - k.x, p.z - k.z) < CROC.fallR)
    // it falls from the ceiling, so it reaches every height
    hurtPlayer(CROC.fallDmg, null, { dmg: CROC.fallDmg, unb: true, px: k.x, pz: k.z, r: Infinity });
  const out = (o, r) => {
    const sx = k.bx - k.ax,
      sz = k.bz - k.az,
      s = clamp(((o.x - k.ax) * sx + (o.z - k.az) * sz) / (sx * sx + sz * sz), 0, 1),
      cx = k.ax + sx * s,
      cz = k.az + sz * s;
    let dx = o.x - cx,
      dz = o.z - cz;
    const d = Math.hypot(dx, dz),
      need = CROC.rockR + r + 0.15;
    if (d >= need) return;
    if (d > 1e-3) (dx /= d), (dz /= d);
    else (dx = Math.sin(k.yaw)), (dz = Math.cos(k.yaw));
    o.x = cx + dx * need;
    o.z = cz + dz * need;
    w.resolve(o, r);
  };
  // resolve leaves a body a little short of its radius against a wall: that
  // much is not being in rock
  const room = (r) => (x, z) => w.fieldAt(x, z) >= r - 0.1;
  if (reached.has(p)) {
    out(p, p.r);
    w.resolve(p, p.r);
    crocFree(p, room(p.r));
  }
  for (const o of G.enemies) {
    o.route = null;
    if (o.dead || o.def.dummy || o.hidden || o.aloft || o.state === "fall" || !reached.has(o)) continue;
    out(o, o.r);
    w.resolve(o, o.r);
    if (!crocFree(o, (x, z) => w.fieldAt(x, z) >= o.r && footOk(o, x, z))) crocFree(o, room(o.r));
    if (footOk(o, o.x, o.z)) {
      o.okx = o.x;
      o.okz = o.z;
    }
  }
  sparks(k.x, 0.5, k.z, 30, [0.55, 0.5, 0.45], 6, 0.8, 0.22);
  G.shake = Math.max(G.shake, 0.8);
  SFX.rumble();
}
// Each step of the fight: the chunks in the air come down when their warning
// is up, and from the 50% mark a new one starts every CROC.fallEvery s (half
// a second later when no spot fits).
function crocCeiling(e, dt, c) {
  for (const k of [...G.chunks]) if (!k.id && (k.t -= dt) <= 0) crocChunkLand(c.w, k);
  if (e.marks < 2 || (e.fallT -= dt) > 0) return;
  const q = crocChunkSpot(e, c.w, c.p);
  e.fallT = q ? crocFallT() : 0.5;
  if (q) crocDropChunk(q.x, q.z);
}
// ---- bloaters down the falls ----
// While the fight is on, every CROC.bloatEvery s a bloater washes down one of
// the wall tunnels' falls into the pool under it, if fewer than CROC.bloatCap
// of them are alive. It is a normal bloater (its cloud hurts the crocodile
// too, through the hit hook and the floor) but for two flags: e.fromFall, and
// e.inArena, which keeps it in the hunt while the player is in the cavern
// (huntOver, alertE, its sight). A reset takes them all away, quietly.
// Where a bloater comes down under wall tunnel m: the water point nearest the
// foot of its fall (as drawSewerSet draws it) where waterFoot holds for a
// bloater made there, on rings 0.25 m apart out to 4 m; null when none.
function crocFallSpot(w, m) {
  const r = EDEF.bloater.r,
    d = SEWER.mouthOut + 1.1,
    x0 = m.x + Math.sin(m.yaw) * d,
    z0 = m.z + Math.cos(m.yaw) * d,
    ok = (x, z) => w.waterAt(x, z) >= 0.5 && w.fieldAt(x, z) >= r && w.bodyAt(x, z) >= 0;
  if (ok(x0, z0)) return { x: x0, z: z0 };
  for (let k = 0.25; k <= 4 + 1e-6; k += 0.25)
    for (let i = 0, n = Math.max(12, Math.ceil(k * 8)); i < n; i++) {
      const a = (i / n) * TAU,
        x = x0 + Math.sin(a) * k,
        z = z0 + Math.cos(a) * k;
      if (ok(x, z)) return { x, z };
    }
  return null;
}
// One bloater down the fall of a random wall tunnel (or tunnel i), hunting
// at once; null when no fall has room for it.
function crocBloat(e, w, i) {
  const W = w.wallTunnels;
  if (!W.length) return null;
  const m = W[i === undefined ? (Math.random() * W.length) | 0 : i],
    q = crocFallSpot(w, m);
  if (!q) return null;
  const b = makeEnemy({ type: "bloater", x: q.x, z: q.z, yaw: m.yaw, node: e.node, lv: e.lv });
  b.inArena = true;
  b.fromFall = true;
  G.enemies.push(b);
  alertE(b, true);
  splash(q.x, q.z, 20);
  return b;
}
// Each step of the fight: the next one comes down when its time is up.
function crocBloats(e, dt, c) {
  if ((e.bloatT -= dt) > 0) return;
  e.bloatT = CROC.bloatEvery;
  if (G.enemies.filter((o) => o.fromFall && !o.dead).length < CROC.bloatCap) crocBloat(e, c.w);
}
// Every bloater from the falls away, alive or dead: no cloud, no reward and
// no kill. Each is marked dead and gone too, so a lock or a bomb on one lets
// go of it.
function crocClearBloats() {
  if (!G.enemies) return;
  for (const o of G.enemies) if (o.fromFall) Object.assign(o, { dead: true, gone: true, state: "dead", hidden: true });
  G.enemies = G.enemies.filter((o) => !o.fromFall);
}
EBEH.croc = {
  foot: crocFoot,
  // its death leaves the heaps that have landed, and no chunk still to fall
  death() {
    G.chunks = G.chunks.filter((k) => k.id);
  },
  // no hit takes it past the floor (the next mark, or the tunnel cap); up
  // in the wall no hit adds posture, and a plate parried back from the
  // mouth it stands at knocks it down, once a phase
  hit(e, dmg, post, o) {
    const T = e.tun,
      up = CROC_ALOFT[e.mode];
    if (o.plate && e.mode === "tunnel" && T && !T.knocked && T.sub === "show" && o.mouth === T.list[T.k])
      crocKnock(e);
    return { dmg: Math.min(dmg, Math.max(0, e.hp - crocFloor(e))), post: up ? 0 : post };
  },
  hpFloor: crocFloor,
  atkOk(e, a, c) {
    const A = e.def.atks;
    if (a === A.rear) return false;
    if (a === A.roll && e.rollCD > 0) return false;
    if (!c) return true;
    const off = Math.abs(angDiff(e.yaw, c.toP));
    if (a === A.b1 || a === A.roll) return off <= 1.2;
    if (a === A.tail) return off > 1.9;
    return true;
  },
  // the tail sweep starts with the player behind it, without turning first
  chase(e, dt, c) {
    const a = e.plan;
    if (a !== e.def.atks.tail || e.cd > 0 || c.dist > a.trig + e.r * 0.3) return false;
    e.atk = a;
    e.plan = null;
    e.state = "wind";
    e.t = 0;
    SFX.tele(false);
    return true;
  },
  step(e, dt, c) {
    const w = c.w,
      p = c.p;
    if (e.mode === undefined) crocReset(e);
    e.rollCD = Math.max(0, (e.rollCD || 0) - dt);
    // leaving the cavern or dying ends the fight, in every mode
    if (e.mode !== "wait" && (e.state === "return" || !G.inBoss || !c.alive)) crocReset(e);
    if (e.mode !== "wait") {
      crocCeiling(e, dt, c);
      crocBloats(e, dt, c);
    }
    // a mark reached, once an execution of it has played out: it lets go of
    // a held player, drops its attack (a stagger too) and leaps at once
    if (
      (e.mode === "land" || e.mode === "dive") &&
      e.hp <= crocNextMark(e) &&
      !(p.state === "execute" && p.exT === e)
    ) {
      e.marks++;
      if (p.hold && p.hold.by === e) releaseHold();
      if (e.rolling) {
        e.rolling = false;
        e.rollCD = CROC.rollCD;
      }
      if (e.state === "stagger") e.posture = 0;
      crocLeap(e, w);
      return true;
    }
    if (CROC_ALOFT[e.mode]) return crocTunnelStep(e, dt, c);
    if (e.mode === "wait") {
      e.hidden = true;
      if (G.inBoss && c.alive) {
        alertE(e);
        crocUnder(e);
      }
      return true;
    }
    if (e.mode === "under") {
      e.hidden = true;
      e.modeT -= dt;
      if (e.spot && w.fieldAt(e.spot.x, e.spot.z) < e.r) e.spot = null;
      if (!e.spot) {
        e.spot = crocPickSpot(e, c);
        if (!e.spot) return true;
        e.path = null;
      }
      if (!e.path) crocPlan(e, w);
      if (e.pi < e.path.length) {
        // the way left; it swims fast enough to be there when its time is up
        let left = 0;
        for (let i = e.pi, x = e.x, z = e.z; i < e.path.length; i++) {
          left += Math.hypot(e.path[i].x - x, e.path[i].z - z);
          x = e.path[i].x;
          z = e.path[i].z;
        }
        let go = Math.max(CROC.swim, left / Math.max(e.modeT, dt)) * dt,
          moved = 0;
        while (go > 1e-6 && e.pi < e.path.length) {
          const q = e.path[e.pi],
            dx = q.x - e.x,
            dz = q.z - e.z,
            d = Math.hypot(dx, dz),
            m = Math.min(go, d);
          if (d > 1e-6) {
            e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), 8 * dt);
            eStep(e, dx / d, dz / d, m / dt, dt);
          }
          go -= m;
          moved += m;
          if (m >= d - 1e-6) e.pi++;
        }
        e.speed = moved / dt;
        if (e.pi < e.path.length) return true;
      }
      if (e.modeT > 0) return true;
      // rubble on the ring beside it since it was picked: another spot
      if (!crocDry(e, w, e.spot.x, e.spot.z, e.spot.x, e.spot.z, e.spot.R || 3)) {
        e.spot = null;
        return true;
      }
      e.mode = "rise";
      e.modeT = CROC.warn;
      e.x = e.spot.x;
      e.z = e.spot.z;
      SFX.tele(true);
      return true;
    }
    if (e.mode === "rise") {
      e.hidden = true;
      e.x = e.spot.x;
      e.z = e.spot.z;
      if (w.fieldAt(e.x, e.z) < e.r) {
        e.mode = "under";
        e.spot = null;
        return true;
      }
      e.modeT -= dt;
      if (e.modeT > 0) return true;
      crocSurface(e, c);
      return false;
    }
    // a stagger stops its walk to the water: it stays up
    if (e.mode === "dive" && e.state === "stagger") e.mode = "land";
    if (e.mode === "dive") {
      e.modeT -= dt;
      const s = e.spot,
        dx = s.x - e.x,
        dz = s.z - e.z,
        d = Math.hypot(dx, dz);
      if (d > 0.3 && e.modeT > 0) {
        e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), e.def.turn * dt);
        eStep(e, dx / d, dz / d, Math.min(e.def.speed, d / dt), dt);
        return true;
      }
      splash(e.x, e.z, 24);
      crocUnder(e);
      return true;
    }
    // land: the clock runs but in a stagger, and a stagger adds to it
    const st = e.state === "stagger";
    if (st && !e.stagd) e.landT += CROC.stagBonus;
    e.stagd = st;
    if (!st) e.landT -= dt;
    // the death roll: it keeps beside the player it drags until the hold
    // ends, however it ended, and then cannot roll for CROC.rollCD
    if (e.rolling) {
      if (e.state === "hold" && p.hold && p.hold.by === e) {
        crocRollStep(e, dt, c);
        return true;
      }
      e.rolling = false;
      e.rollCD = CROC.rollCD;
      if (e.state === "hold") {
        e.state = "rec";
        e.t = 0;
        e.token = false;
      }
    }
    // in the water on purpose and done there: climb out onto dry floor
    if (e.wet && !CROC_WET_BUSY[e.state]) {
      const q =
        w.waterAt(e.x, e.z) >= 0.5 &&
        (crocDry(e, w, e.x, e.z, e.x, e.z) || crocDry(e, w, e.x, e.z, e.x, e.z, 6));
      if (!q) e.wet = false;
      else {
        const dx = q.x - e.x,
          dz = q.z - e.z,
          d = Math.hypot(dx, dz);
        eStep(e, dx / d, dz / d, Math.min(e.def.speed, d / dt), dt);
        if (d < 0.1) e.wet = false;
        return true;
      }
    }
    // the player in the water beyond the reach of every attack it starts
    // (the least: its lunges stop at the shore) for CROC.reachT, its attacks
    // and recoveries included: it gives up the land phase and dives, to come
    // up at them
    let reach = 1e9;
    for (const k in e.def.atks) {
      const a = e.def.atks[k];
      if (a.trig !== undefined) reach = Math.min(reach, a.reach);
    }
    if (!st && c.alive && w.waterAt(p.x, p.z) >= 0.5 && c.dist > reach + p.r) e.outT += dt;
    else e.outT = 0;
    if ((e.state === "chase" || e.state === "rec") && (e.landT <= 0 || e.outT >= CROC.reachT)) {
      crocDive(e, w);
      return true;
    }
    return false;
  },
  // the rearing slam: up on its hind legs at the shore, then onto the dry
  // floor nearest the player and down in front of it
  wind(e, c) {
    if (e.atk.kind !== "rear") return;
    const s = e.lastSpot || { x: e.x, z: e.z },
      q = crocDry(e, c.w, s.x, s.z, c.p.x, c.p.z) || { x: e.x, z: e.z },
      a = Math.atan2(c.p.x - q.x, c.p.z - q.z);
    e.rx = q.x;
    e.rz = q.z;
    // the hit lands where the ring is, wherever the player goes
    e.rhx = q.x + Math.sin(a) * CROC_SLAM_AHEAD;
    e.rhz = q.z + Math.cos(a) * CROC_SLAM_AHEAD;
    G.rings.push({
      x: e.rhx,
      z: e.rhz,
      r: e.atk.radius,
      t: 0,
      dur: e.atk.act,
      kind: "warn",
      c: RED,
    });
  },
  act(e, dt, c) {
    const a = e.atk,
      p = c.p;
    if (a.kind === "roll") return crocRollAct(e, dt, c);
    if (a.kind !== "rear") return;
    const gx = e.rx - e.x,
      gz = e.rz - e.z,
      gd = Math.hypot(gx, gz);
    if (gd > 0.02) eStep(e, gx / gd, gz / gd, gd / Math.max(a.act - e.t, dt), dt);
    // it comes down facing its ring, and the hit is centred on the ring
    const hx = e.rhx,
      hz = e.rhz;
    if (Math.hypot(hx - e.x, hz - e.z) > 0.05)
      e.yaw = turnTo(e.yaw, Math.atan2(hx - e.x, hz - e.z), e.def.turn * dt);
    if (e.t < a.act || e.hitDone) return;
    e.hitDone = true;
    SFX.slam();
    G.shake = 1;
    G.rings.push({ x: hx, z: hz, r: a.radius, t: 0, dur: 0.45, kind: "shock", c: RED });
    sparks(hx, 0.3, hz, 40, [1, 0.5, 0.2], 9, 0.6, 0.16);
    // a player the burst already hit is not hit again as it comes down
    if (c.alive && !e.burstHit && Math.hypot(p.x - hx, p.z - hz) < a.radius) hurtPlayer(a.dmg, e, a);
  },
};
// The death roll's lunge: forward until it is up against the player, and a
// grab of a player in reach, in its arc and in sight, as the siren's. A
// caught player is dragged into the water at crocRollSpot, and it goes in
// with them (e.wet), rolling.
function crocRollAct(e, dt, c) {
  const a = e.atk,
    p = c.p,
    sep = e.r + p.r + 0.15;
  if (c.dist > sep)
    eStep(e, Math.sin(e.yaw), Math.cos(e.yaw), Math.min(a.lunge / a.act, (c.dist - sep) / dt), dt);
  if (e.hitDone || e.t < 0.02 || c.dist > a.reach + p.r) return;
  if (Math.abs(angDiff(e.yaw, c.toP)) > a.arc / 2) return;
  if (!c.w.los(e.x, e.z, p.x, p.z)) return;
  e.hitDone = true;
  // a parry that sent it reeling leaves nothing to grab with
  if (hurtPlayer(a.dmg, e, a) === "none" || e.state !== "act") return;
  const t = crocRollSpot(e, c);
  if (!grabPlayer(e, { dps: CROC.rollDps, tx: t.x, tz: t.z, speed: CROC.dragSpeed })) return;
  e.state = "hold";
  e.t = 0;
  e.rolling = true;
  e.wet = true;
  // it ends up beside the drag, on the side it is on: rollA is the bearing
  // from the player to it, turned round the player toward that side
  const ux = t.x - p.x,
    uz = t.z - p.z,
    side = Math.sign(-uz * (e.x - p.x) + ux * (e.z - p.z)) || 1;
  e.rollA = Math.atan2(e.x - p.x, e.z - p.z);
  e.rollTo = Math.hypot(ux, uz) > 0.05 ? Math.atan2(-uz * side, ux * side) : e.rollA;
}
// Each step of the hold: round the player toward its side of the drag and
// along with them, never into them, facing them.
function crocRollStep(e, dt, c) {
  const p = c.p,
    sep = e.r + p.r + 0.15;
  e.rollA = turnTo(e.rollA, e.rollTo, 4 * dt);
  const gx = p.x + Math.sin(e.rollA) * sep - e.x,
    gz = p.z + Math.cos(e.rollA) * sep - e.z,
    gd = Math.hypot(gx, gz);
  if (gd > 0.02) eStep(e, gx / gd, gz / gd, Math.min(CROC.dragSpeed * 2, gd / dt), dt);
  e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
}
// Where the death roll drags the player: the water point nearest them that
// they can be dragged to in a straight line (0.25 m lattice, with room for
// them all the way), then CROC.rollIn further along the same line, walked
// back until it is water they can be dragged to the same way; the player's
// own spot when there is no such point. Only water near enough that the
// whole drag fits in one hold counts, so the player always gets there.
function crocRollSpot(e, c) {
  const p = c.p,
    w = c.w,
    cand = [],
    far = HOLD.max * CROC.dragSpeed - CROC.rollIn,
    n = Math.floor(far / 0.25),
    // room for the player's body all along the line, so rock never stops
    // the drag short
    clear = (x, z) => {
      const n = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.25);
      for (let i = 1; i <= n; i++)
        if (w.fieldAt(lerp(p.x, x, i / n), lerp(p.z, z, i / n)) < p.r - 0.05) return false;
      return true;
    };
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const d = Math.hypot(i, j) * 0.25,
        x = p.x + i * 0.25,
        z = p.z + j * 0.25;
      if (d <= far && w.waterAt(x, z) >= 0.5 && w.fieldAt(x, z) >= p.r) cand.push({ x, z, d });
    }
  cand.sort((a, b) => a.d - b.d);
  const W = cand.find((q) => clear(q.x, q.z));
  if (!W) return { x: p.x, z: p.z };
  // already in the water: on, away from the crocodile
  const ux = W.d > 0.05 ? (W.x - p.x) / W.d : (p.x - e.x) / (c.dist || 1),
    uz = W.d > 0.05 ? (W.z - p.z) / W.d : (p.z - e.z) / (c.dist || 1);
  for (let k = CROC.rollIn; k > 1e-6; k -= 0.1) {
    const x = W.x + ux * k,
      z = W.z + uz * k;
    if (w.waterAt(x, z) >= 0.5 && w.fieldAt(x, z) >= p.r && clear(x, z)) return { x, z };
  }
  return { x: W.x, z: W.z };
}

// ---- the Warden for two ----
// The Warden of a cave built for two co-op players (docs/notes/coop.md, "The
// Warden for two") is EDEF.warden behind its own entry of coopTwoDefs, which
// reads this table; EDEF.warden itself is never changed. Every number of
// that fight is here.
//   hp     its health, as a multiple of the solo Warden's
//   marks  the shares of full health below which phases 2, 3 and 4 begin
//          (hitEnemy); one hit across two marks roars once
//   roar   how long the roar lasts on entering a phase, in seconds, by the
//          phase entered; one not listed lasts today's 1.2 s
//   lines  what a page says as the Warden enters each phase
//   heed   whom it hunts (the host's pick): a player's score is the health
//          they took off it, halving every half seconds; it turns to the
//          other player when that score is at least lead times the
//          target's, at most once every every seconds, and never in a
//          swing ("wind", "act") or a hold
//   wave   the aftershock its slam sends from phase from on (the slam's
//          after): a ring rolls out from where the slam landed, wait s
//          after it, at speed m/s to reach m, band m deep, and hurts the
//          player it passes for dmg (waveStart, wavesUpdate in 06)
//   seize  its grab, from phase from: an attack (the definition's seize)
//          started within trig m, winding wind s, reaching reach m in an
//          arc of arc rad, unblockable; not chosen again for again s after
//          its wind-up or its hold ends. The page of the player it lands on
//          judges it and drags that player to front m before it at pull
//          m/s; the host takes it if it is in that swing, in its act or no
//          more than late s into its recovery, and the player within reach
//          + their radius + slack m. It holds for hold s at dps a second.
//          breakAt damage from the other player in that time breaks it
//          (staggered stag s); else it crushes for crush and throws the
//          player toss m toward the chamber's centre. say is the other
//          player's line while it holds. The host lets go of a player it
//          has never seen held after unseen s (a page's state comes a little
//          after its report) (06d, 07c)
//   seal   the chamber closing as phase 4 begins: n capsules of rock of
//          radius rock m end to end on a circle of radius ring m round the
//          chamber's centre (sealRing), each shown by its dust for warn s
//          and landing in a sweep round the circle over sweep s. The door
//          spot (sealDoor) is door m inside the rock; a player brought
//          there from outside sees a fade of fade s
//   dark   the cave's light while the seal stands (G.dark): over over s the
//          crystals' light and glow fall to floor of what they were, the
//          cave's ambient light to amb and the player's lamp to lamp, and
//          they come back over over s when it ends. The Warden's light,
//          shots, rings, sparks and the exit gate's light are not dimmed
const WARDEN2 = {
  hp: 2.5,
  marks: [0.75, 0.5, 0.25],
  roar: { 4: 2.2 },
  lines: { 2: "The Warden burns hotter", 3: "The Warden reaches for you", 4: "The way out is gone" },
  heed: { half: 4, lead: 1.3, every: 3 },
  wave: { from: 2, wait: 0.35, speed: 11, reach: 24, band: 1.2, dmg: 14, ground: 0.4 },
  seize: {
    from: 3,
    trig: 5,
    wind: 0.9,
    act: 0.25,
    rec: 0.9,
    reach: 4.6,
    arc: 1.2,
    again: 14,
    hold: 4,
    dps: 6,
    breakAt: 80,
    stag: 2,
    crush: 40,
    toss: 6,
    slack: 2,
    late: 0.6,
    say: "Break its grip!",
    front: 1.6,
    pull: 8,
    unseen: 0.5,
  },
  seal: { n: 24, ring: 12.5, rock: 1.4, warn: 1.4, sweep: 0.6, door: 2, fade: 0.4 },
  dark: { floor: 0.12, amb: 0.12, lamp: 0.25, over: 2 },
};
// ---- the seal ----
// In phase 4 of the Warden for two a ring of rock falls round its chamber's
// centre and stands until the Warden dies or the party is wiped. G.seal is
// { t, ids, down, fade } while it stands, else null: t the seconds since it
// began, ids the rock of each capsule landed so far, down once all have,
// fade the seconds left of a fade this player was brought in under. Its
// capsules are entries of G.chunks with seal set and their own ends, so
// drawDust and drawChunks show them as they show the crocodile's ceiling.
// The host and both pages run the same code from world.boss alone, so the
// three lay the same rock. The host begins it (06d) and tells the pages.
// The n capsules [ax, az, bx, bz] end to end on the circle of radius ring
// round the chamber's centre, the first starting at angle 0, in order.
function sealRing(w) {
  const B = w.boss,
    S = WARDEN2.seal,
    at = (i) => [B.x + Math.sin((i / S.n) * TAU) * S.ring, B.z + Math.cos((i / S.n) * TAU) * S.ring],
    out = [];
  for (let i = 0; i < S.n; i++) out.push([...at(i), ...at(i + 1)]);
  return out;
}
// The door spot { x, z, yaw }: on the line from the chamber's centre toward
// the room before it on the route, door m inside the rock, resolved for a
// body of 0.6, facing the centre. Every arrival while the seal stands is
// here.
function sealDoor(w) {
  const B = w.boss,
    S = WARDEN2.seal,
    n = w.nodes[w.path[w.path.length - 2]],
    a = Math.atan2(n.x - B.x, n.z - B.z),
    d = S.ring - S.rock - S.door,
    q = { x: B.x + Math.sin(a) * d, z: B.z + Math.cos(a) * d };
  w.resolve(q, 0.6);
  return { x: q.x, z: q.z, yaw: Math.atan2(B.x - q.x, B.z - q.z) };
}
// Capsule i of the ring as an entry of G.chunks, t seconds from landing.
// Its warning is drawn for warn s, with the rock's radius and its ring
// 0.2 m outside it (drawDust).
function sealChunk(w, c, i, t) {
  const [ax, az, bx, bz] = c,
    x = (ax + bx) / 2,
    z = (az + bz) / 2,
    S = WARDEN2.seal;
  return {
    x,
    z,
    t,
    id: 0,
    // the heap's ridge runs from a to b
    yaw: Math.atan2(az - bz, bx - ax),
    seed: 7919 * (i + 1),
    ceil: w.ceilAt(x, z),
    ends: c,
    seal: true,
    warn: S.warn,
    rockR: S.rock,
    fallR: S.rock + 0.2,
  };
}
// The seal begins, adv seconds ago: each capsule in its warning, capsule i
// landing warn + sweep * i / n seconds after the start. A seal already
// standing is taken away first.
function sealBegin(adv = 0) {
  const w = G.world,
    S = WARDEN2.seal;
  sealEnd(false);
  G.dark.to = 1;
  G.seal = { t: adv, ids: [], down: false, fade: 0 };
  sealRing(w).forEach((c, i) => G.chunks.push(sealChunk(w, c, i, S.warn + (S.sweep * i) / S.n - adv)));
  SFX.crumble();
}
// The whole ring down at once, quietly (a late join, a respawn). The cave is
// dark from the first frame of a join; a seal already standing (a respawn)
// keeps its dark as it was, so the lights do not flash back on.
function sealNow() {
  const w = G.world,
    S = WARDEN2.seal,
    v = G.seal ? G.dark.v : 1;
  sealEnd(false);
  G.dark = { v, to: 1 };
  G.seal = { t: S.warn + S.sweep, ids: [], down: true, fade: 0 };
  sealRing(w).forEach((c, i) => {
    const k = sealChunk(w, c, i, 0);
    G.chunks.push(k);
    sealLand(w, k, true);
  });
}
// The seal ends: its rock out of the field, its chunks gone (crumbling as
// the crocodile's heaps give way when crumble), every route asked again,
// and a fade it began cleared.
function sealEnd(crumble) {
  const s = G.seal,
    w = G.world;
  G.dark.to = 0;
  if (!crumble) G.dark.v = 0;
  if (!s) return;
  if (s.fade > 0) G.fade = 0;
  for (const k of G.chunks.filter((q) => q.seal)) {
    if (k.id && crumble) crocChunkGone(w, k);
    else if (k.id) w.removeRock(k.id);
  }
  G.chunks = G.chunks.filter((q) => !q.seal);
  for (const o of G.enemies) o.route = null;
  if (crumble) SFX.crumble();
  G.seal = null;
}
// Each step: the dark moves toward its target at 1 / over a second.
function darkUpdate(dt) {
  const d = G.dark,
    s = dt / WARDEN2.dark.over;
  d.v = d.to > d.v ? Math.min(d.to, d.v + s) : Math.max(d.to, d.v - s);
}
// What a light that goes down to floor f is multiplied by: 1 when it is
// light. darkMul is the crystals'.
const darkK = (f) => 1 + (f - 1) * G.dark.v,
  darkMul = () => darkK(WARDEN2.dark.floor);
// Moves body o of radius r radially in to open floor inside the ring.
function sealIn(w, o, r) {
  const B = w.boss,
    S = WARDEN2.seal,
    dx = o.x - B.x,
    dz = o.z - B.z,
    d = Math.hypot(dx, dz) || 1,
    to = S.ring - S.rock - r - 0.15;
  if (d > to) {
    o.x = B.x + (dx / d) * to;
    o.z = B.z + (dz / d) * to;
  }
  w.resolve(o, r);
  crocFree(o, (x, z) => w.fieldAt(x, z) >= r - 0.1 && footOk(o, x, z));
}
// An enemy the seal moves: not dead, falling, hidden, aloft or the dummy.
const sealMoves = (o) => !(o.dead || o.def.dummy || o.hidden || o.aloft || o.state === "fall");
// A capsule lands: its rock goes into the field and every route is asked
// again. A body the rock reaches (its fieldAt fell below its radius as the
// rock went in) is moved in to open floor: any enemy sealMoves allows, and
// on a page this player unless dead or held. When the last lands, every
// such enemy within the chamber's reach (w.boss.r and its own radius of
// the centre) not on the open floor inside the ring is moved in too: one
// standing in a tunnel mouth, past the rock's reach, would be shut out of
// its own fight. It hurts nobody: the seal is a rule of the fight, not an
// attack. quiet: no sparks, shake or sound.
function sealLand(w, k, quiet) {
  const s = G.seal,
    p = G.player,
    bodies = [...G.enemies, ...(p.remote ? [] : [p])].map((o) => ({ o, f: w.fieldAt(o.x, o.z) }));
  k.t = 0;
  k.id = w.addRock(k.ends[0], k.ends[1], k.ends[2], k.ends[3], WARDEN2.seal.rock);
  s.ids.push(k.id);
  for (const { o, f } of bodies) {
    if (o !== p) o.route = null;
    const f1 = w.fieldAt(o.x, o.z);
    if (!(f1 < o.r && f1 < f - 1e-6)) continue;
    if (o === p ? p.state === "dead" || p.state === "held" : !sealMoves(o)) continue;
    sealIn(w, o, o.r);
  }
  if (s.ids.length === WARDEN2.seal.n) {
    const B = w.boss,
      S = WARDEN2.seal;
    for (const o of G.enemies) {
      const d = Math.hypot(o.x - B.x, o.z - B.z);
      if (!sealMoves(o) || d > B.r + o.r) continue;
      if (d > S.ring - S.rock - o.r || w.fieldAt(o.x, o.z) < o.r - 0.1) sealIn(w, o, o.r);
    }
  }
  if (quiet) return;
  sparks(k.x, 0.5, k.z, 30, [0.55, 0.5, 0.45], 6, 0.8, 0.22);
  G.shake = Math.max(G.shake, 0.8);
  if (s.ids.length === 1) SFX.rumble();
}
// Each step while the seal stands: the capsules land when their time comes,
// down once all have, and on a page (G.player is a real player there, the
// host's placeholder is remote) this player is kept in (sealKeep).
function sealUpdate(dt) {
  const s = G.seal,
    w = G.world,
    S = WARDEN2.seal,
    p = G.player;
  s.t += dt;
  for (const k of G.chunks) if (k.seal && !k.id && (k.t -= dt) <= 0) sealLand(w, k, false);
  if (!s.down && s.ids.length >= S.n) s.down = true;
  if (s.fade > 0) {
    s.fade = Math.max(0, s.fade - dt);
    G.fade = s.fade / S.fade;
  }
  if (s.down && !p.remote) sealKeep(w, p);
}
// This player, alive and not held, once the ring is down: one past the
// rock's inner edge and within half a metre of its outer edge is moved
// radially to 0.6 m inside it; one further out (outside the ring when it
// fell, or back from away) is put at the door spot under a fade. The fade
// is the screen's alone: it stops nothing, so hurtPlayer stands.
function sealKeep(w, p) {
  if (p.state === "dead" || p.state === "held") return;
  const B = w.boss,
    S = WARDEN2.seal,
    dx = p.x - B.x,
    dz = p.z - B.z,
    d = Math.hypot(dx, dz);
  if (d <= S.ring - S.rock) return;
  if (d <= S.ring + S.rock + 0.5) {
    const k = (S.ring - S.rock - 0.6) / d;
    p.x = B.x + dx * k;
    p.z = B.z + dz * k;
    w.resolve(p, p.r);
    return;
  }
  const q = sealDoor(w);
  Object.assign(p, { x: q.x, z: q.z, yaw: q.yaw, vx: 0, vz: 0, kx: 0, kz: 0 });
  cam.yaw = q.yaw;
  cam.px = q.x;
  cam.pz = q.z;
  G.seal.fade = S.fade;
  G.fade = 1;
}
// The Warden for two's hooks, EBEH.warden, are put in place by the host
// copy (06d), the only thing that steps one: a page's EBEH has no warden
// entry, so its Warden runs with no hooks at all.
