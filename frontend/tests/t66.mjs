// The seam for air moves: ropes in every world's shape, the blocks' fields for
// wall runs and pads, what heightClear forgets, the hang's drop through the
// seam, and the seam's wiring into the jump with a stand-in move
// (docs/notes/height.md, "Air moves").
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t66.mjs node frontend/test.mjs smoke
import { jstep } from "./lib/jump.mjs";

// on top of jstep: one step, the keys let go, and t58's wall and hang
const K = `
  const J = DF.JUMP;
  const step = (hz = 60) => run(1 / hz, null, hz), still = () => { for (const a of ["fwd", "back", "left", "right", "sprint", "guard", "jump"]) up(a); };
  const until = (ok, hz = 60, n = 600) => { let i = 0; while (!ok() && i < n) { step(hz); i++; } return i; };
  const wall = (h, more = [], opts) => { still(); world([[0, h, 11, 8, h, 20], ...more], opts); };
  const hangAt = (hz = 60) => { at(0, 0, 0.4); p.state = "free"; down("fwd"); step(hz); tap("jump"); until(() => p.state === "hang", hz, 2 * hz); still(); return p.state === "hang"; };
`;
const step = (name, body) => jstep(name, K + body);

export default [
  step("shapes", `
    const c = {}, none = (v) => Array.isArray(v.ropes) && v.ropes.length === 0;
    c.cave = none(DF.genWorld(1)); c.sewer = none(DF.genSewer(2)); c.grove = none(DF.genGrove(1)); c.hall = none(DF.genHub()); c.blocks = none(DF.blockWorld({}));
    const r = DF.blockWorld({ ropes: [{ x: 1, y: 6, z: 2, len: 4 }] }).ropes;
    c.given = r.length === 1 && r[0].x === 1 && r[0].y === 6 && r[0].z === 2 && r[0].len === 4;
    return all(c);`),
  step("block fields", `
    const c = {}, [a, b] = DF.makeBlocks([[0, 2, 0, 2, 2, 2, null, { run: "x0 z1", pad: true }], [0, 1, 5, 1, 1, 1]]);
    c.run = JSON.stringify(a.run) === JSON.stringify({ x0: true, x1: false, z0: false, z1: true });
    c.pad = a.pad === true && a.mv === null && a.x0 === -1 && a.y1 === 2;
    c.plain = b.run === null && b.pad === false;
    // a moving one keeps its mover beside the eighth element
    const [m] = DF.makeBlocks([[0, 2, 0, 2, 2, 2, { ax: "x", amp: 1, per: 4 }, { run: "z0" }]]);
    c.moving = !!m.mv && m.run.z0 === true && m.run.x0 === false && m.pad === false;
    return all(c, { a: a.run, b: b.run });`),
  step("cleared", `
    const c = {}, set = () => { p.wall = {}; p.rope = {}; p.wallChain = {}; p.ropeOff = {}; p.ropeCD = 1; };
    const gone = () => p.wall === null && p.rope === null && p.wallChain === null && p.ropeOff === null && p.ropeCD === 0;
    world([]); set(); DF.heightClear(p, 0); c.heightClear = gone();
    set(); DF.setClass("ranger"); p = G.player; c.setClass = gone(); DF.setClass("tanker"); p = G.player;
    set(); DF.enterCourse(null); p = G.player; c.course = gone() && p.y === 0 && !p.air;
    DF.newRun(1); p = G.player; set(); DF.respawn(); p = G.player; c.respawn = gone() && !p.air;
    // the states of the moves hang free, as the hang's do
    c.afloat = !!DF.AFLOAT.wall && !!DF.AFLOAT.rope;
    return all(c);`),
  step("drop is the hang's", `
    const c = {}; wall(2.8); DF.setClass("tanker"); p = G.player; c.hung = hangAt();
    c.held = DF.airMoveHeld(p) === false;
    DF.airMoveDrop(p); c.dropped = p.state === "air" && p.hang === null && p.ledgeCD === J.letGo && p.air;
    // and it lands clean
    run(1); c.landed = p.state === "free" && !p.air && p.y === 0;
    // with nothing held it does nothing
    const y = p.y, st = p.state; DF.airMoveDrop(p); c.nothing = p.y === y && p.state === st && p.ledgeCD < J.letGo;
    return all(c);`),
  // a stand-in move in place of the real ones for this step alone: every hook is
  // asked where the seam says
  step("the seam asks the moves", `
    const c = {}, log = [];
    let arm = false, rideBy = 0, keep = 0.2;
    const E = { state: "wall",
      catch: (q, ix, iz, dt) => { log.push({ k: "catch", st: q.state, ix, iz, dt, hang: q.hang }); if (!arm) return false; q.wall = { t: 0 }; q.state = "wall"; q.t = 0; q.vx = q.vz = q.vy = 0; return true; },
      held: (q) => !!q.wall,
      ride: (q) => { log.push({ k: "ride" }); q.x += rideBy; },
      step: (q, dt, ix, iz) => { log.push({ k: "step", dt }); q.wall.t += dt; if (q.wall.t >= keep - 1e-9) { q.wall = null; q.state = "air"; q.t = 0; q.vx = 6; q.vz = 0; } },
      drop: (q) => { log.push({ k: "drop" }); q.wall = null; q.state = "air"; } };
    const n = (k) => log.filter((e) => e.k === k).length;
    const real = DF.AIRMOVES.splice(0);
    DF.AIRMOVES.push(E);
    try {
      // asked in the air with no stick, in the state "air" alone, never holding a ledge
      world([]); at(0, 0, 0); tap("jump"); run(0.2);
      const asked = log.filter((e) => e.k === "catch");
      c.asked = asked.length > 0 && asked.every((e) => e.st === "air" && e.ix === 0 && e.iz === 0 && e.dt >= 0 && e.hang === null) && n("step") === 0 && n("ride") === 0;
      // caught: nothing else moves the player, gravity included
      arm = true; step(); c.caught = p.state === "wall" && DF.airMoveHeld(p) && p.air; arm = false;
      const x = p.x, y = p.y, z = p.z, s0 = n("step"), r0 = n("ride");
      down("fwd"); run(0.1); still();
      c.still = p.x === x && p.y === y && p.z === z && p.state === "wall" && n("step") - s0 === 6 && n("ride") - r0 === 6;
      // a held move counts for what a block carried the player, as the hang does
      rideBy = 0.05; step(); rideBy = 0; c.rode = near(p.rode.x, 0.05, 1e-9) && near(p.x, x + 0.05, 1e-9);
      // let go in a step: the rest of it is flown at the move's speed
      let moved = null; for (let i = 0; DF.airMoveHeld(p) && i < 60; i++) { const xb = p.x; step(); if (!DF.airMoveHeld(p)) moved = p.x - xb; }
      c.letGo = p.state === "air" && near(moved, 6 / 60, 1e-6);
      run(1.5); c.landed = !p.air && p.state === "free";
      // a hit that throws ends it
      at(0, 0, 0); tap("jump"); step(); arm = true; step(); arm = false; keep = 99;
      const d0 = n("drop"); p.iframe = 0; G.hitstop = 0;
      const hurt = DF.hurtPlayer(5, null, { dmg: 5, px: p.x + 1, pz: p.z });
      c.hit = hurt !== "none" && n("drop") === d0 + 1 && !DF.airMoveHeld(p) && p.state !== "wall";
      run(1.5); c.hitLands = !p.air && p.y === 0;
      // and so does the seam's own drop
      p.hp = p.maxHp; p.state = "free"; p.iframe = 0; at(0, 0, 0); tap("jump"); step(); arm = true; step(); arm = false;
      const d1 = n("drop"); DF.airMoveDrop(p); c.drop = n("drop") === d1 + 1 && p.state === "air" && !DF.airMoveHeld(p);
      run(1.5); c.dropLands = !p.air && p.state === "free";
      // the jump switched off asks nothing
      DF.setJump(false); const k0 = n("catch"); at(0, 3, 0); run(1); c.off = n("catch") === k0 && !p.air; DF.setJump(true);
    } finally { DF.AIRMOVES.splice(0, DF.AIRMOVES.length, ...real); still(); }
    c.removed = DF.AIRMOVES.length === real.length && real.every((m, i) => DF.AIRMOVES[i] === m) && real.some((m) => m.state === "wall");
    return all(c, { log: log.length });`),
];
