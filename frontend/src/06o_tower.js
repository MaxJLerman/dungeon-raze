// ---- a climb of the Lava Tower: its lava, its checkpoints and its timer ----
// docs/notes/height.md ("The Lava Tower"). In the co-op host copy (no DOM, nothing of 05
// or 07 on). The tower is made by genTower (03k_tower.js).

// The lava, first guesses. under: how far under the landing last taken it waits, metres.
// ease: how long it takes to get there, seconds. hear and warn: how near the player's
// feet it is heard and its distance turns red, metres. save: how often a climb under way
// is kept, and split how long the difference to the best is shown, seconds. puff is how
// often its rumble is made while it is heard, seconds: closer together than one is long.
const LAVA = { under: 8, ease: 1.5, hear: 6, warn: 4, save: 5, split: 5, puff: 0.25 };

// G.climb is { began, lay, at, lava, t, secs, cls, live, done, practice, split, splitT, came, hall } in the
// tower and null in every other world (resetRun):
// - began, when the climb began (ms since 1970), which is its name in the store (06p_climbs.js),
//   and lay the layout it is of;
// - at, the last landing taken, and so the section being climbed;
// - lava, { y, from, t, on }: its top, where it was when it last began to ease to its
//   place under a landing, the seconds since, and whether it rises;
// - t, the climb's time, always the sum of those in secs, [{ id, t, backs }]: for each
//   section the seconds spent in it and how often the player was sent back;
// - cls, the ids of the classes it was climbed with, in order: the one it left the foot
//   with, then each that is played with while the timer runs (not one only looked at on
//   the class screen);
// - live, whether the timer runs; done, whether the top was reached; practice, whether it
//   is one never kept; split, how far behind the best climb it was at the last landing
//   taken, in seconds (ahead under 0), null with none to show, and splitT the seconds it
//   has been shown;
// - came, whether they came in with the move held and have held it ever since: it walks
//   them nowhere yet, or it would take them off the landing before they had seen it;
// - hall, whether they came in from the hall, where the way out of the tower then leads
//   (toBase), not to the test world. It is not kept with the climb.

// When the last climb of this page began: no two begin in one millisecond, as a climb's
// beginning is its name
let towerLast = 0;
const towerBegan = (at = Date.now()) => (towerLast = Math.max(at, towerLast + 1));

// Opens the tower w with the player on a landing: a fresh climb from the foot, climb
// carried on from where it was (climbLoad makes one of a kept one), or one that is never
// kept, with practice or from the landing at. The class chosen now joins the list of one
// carried on once its timer runs (towerUpdate).
function enterTower({ at = 0, climb = null, practice = false } = {}, w = genTower()) {
  const hall = G.zone === "hub";
  // the climb that was under way, if any, is kept as the world goes (resetRun)
  enterBlocks(w);
  const { secs, lay } = w.tower,
    C = climb
      ? {
          ...climb,
          began: climb.began ?? towerBegan(),
          lay,
          secs: climb.secs.map((s) => ({ ...s })),
          cls: [...climb.cls],
          live: false,
          split: null,
          splitT: 0,
        }
      : {
          began: towerBegan(),
          lay,
          at,
          t: 0,
          secs: secs.map(({ id }) => ({ id, t: 0, backs: 0 })),
          cls: [OPT.cls],
          live: false,
          done: false,
          practice: practice || at > 0,
          split: null,
          splitT: 0,
        };
  C.came = moveAsked();
  C.hall = hall;
  // enterBlocks has put the player at the world's spawn, the foot: this puts them, and the
  // lava and the enemies, at the landing the climb is at
  towerStart(C);
}
// The landing last taken
const towerLand = () => G.world.tower.lands[G.climb.at];
// Where the lava waits under it
const lavaRest = () => towerLand().y - LAVA.under;
// Whether the lava has come to the height y
const lavaAt = (y) => bandMeets(y, y, -Infinity, G.climb.lava.y);
// How far the lava is under the player p's feet, in metres, 0 once it has come to them
const lavaUnder = (p) => bandGap(p.y, p.y, -Infinity, G.climb.lava.y);
// Whether q, a block, a rope or a hazard, is near enough to be drawn, to fire and to be heard: of
// the section being climbed, the one before or the one after, or of none. Everything is
// with no climb.
const towerNear = (q) => !G.climb || q.sec === undefined || Math.abs(q.sec - G.climb.at) <= 1;
// Whether the class's tool and ability are off: they are in the tower
const noKit = () => !!G.climb;
// Whether the player is over the landing q as their feet have it: they hold up to
// JUMP.foot outside its edges, as supportAt has it. Taking a landing and leaving it both
// ask this, so one taken by its rim is a place to rest at once.
function towerOver(p, q) {
  const r = JUMP.foot;
  return p.x >= q.x0 - r && p.x <= q.x1 + r && p.z >= q.z0 - r && p.z <= q.z1 + r;
}
// Whether the player is off the landing last taken, on foot or in the air: past where it
// holds their feet, or past its edge and stood on what is against it and higher or lower, as
// a corner wall is, whose top is no place to rest
function towerOff(p) {
  const q = towerLand();
  return !towerOver(p, q) || (!p.air && !sameLevel(p.y, q.y) && blockFar(q, p.x, p.z) > 0);
}
// Whether the player stands on the landing q, whatever part of them is over it. Their
// middle over it is not asked, as who comes down on the rim with Jump pressed again is gone
// at the next step. Nor is p.on, which is only told by their own step, after this one.
const towerOn = (p, q) => !p.air && sameLevel(p.y, q.y) && towerOver(p, q);
// Puts the climb C at the landing it last took: the blocks at their start, a fresh player
// on the pad, the section's enemies made anew and the lava at rest at once
function towerStart(C) {
  const w = G.world;
  blocksBegin(w, w.tower.lands[C.at].pad);
  G.climb = C;
  C.lava = { y: lavaRest(), from: lavaRest(), t: LAVA.ease, on: false };
  towerFoes();
}
// The enemies of the section being climbed alone, none at the top. The shots of those that
// were there go with them, as none may reach a player on the landing just taken.
function towerFoes() {
  const s = G.world.tower.secs[G.climb.at];
  G.projs = G.projs.filter((q) => !q.src);
  foesMake(s ? s.foes : []);
}
// Sends the player back to the landing last taken. The timer runs on. At the top there is
// nothing left to count. A move held through it is a move.
function towerBack() {
  const C = G.climb;
  C.came = false;
  if (!C.done) C.secs[C.at].backs++;
  towerStart(C);
}
// How far the climb C is behind the best one of its layout at the landing it has taken,
// seconds, under 0 for ahead; null with no best to measure against, and for a practice,
// which may not have begun at the foot
function towerSplit(C) {
  const best = climbBest(C.lay);
  if (C.practice || !best || !best.climb) return null;
  return C.t - best.climb.secs.slice(0, C.at).reduce((t, s) => t + s.t, 0);
}
// The next landing is reached: the lava eases to its place under it, and the next
// section's enemies come for this one's. The climb is kept as it stands, or, at the top,
// ended. A banner names the section that begins there, or gives the time at the top.
function towerTake() {
  const C = G.climb,
    L = C.lava;
  C.at++;
  if (C.at === C.secs.length) {
    C.done = true;
    C.live = false;
  }
  L.from = L.y;
  L.t = 0;
  L.on = false;
  // measured before this climb can be the best itself
  C.split = towerSplit(C);
  C.splitT = 0;
  towerFoes();
  if (C.done) {
    // the rule the store keeps its best by (climbQuicker), so that this and it cannot differ
    const was = climbBest(C.lay),
      best = towerKept() && climbQuicker({ t: C.t, at: C.began }, was && was.climb);
    towerEnd();
    say(climbClock(C.t, true), "big", 5);
    if (best) say("Best climb", "good", 5);
  } else {
    towerSave();
    say(G.world.tower.secs[C.at].name, "big", 2.5);
  }
}
// Whether the climb in G.climb is one that is kept: not a practice, nor one begun or held
// by the dev menu's switches, nor on the co-op host, and not before the foot has been left
// (the timer, and so t, is then 0)
function towerKept() {
  const C = G.climb;
  return !!C && !C.practice && C.t > 0 && !(DEV && DEV.noSave()) && !(NET && NET.host);
}
// Writes the climb under way as the open one. Called at each checkpoint and send-back (the
// last by resetRun, which every world that replaces the tower passes through, so leaving
// it any way is kept), every LAVA.save seconds the timer runs, and when the page is hidden
// or closed (09_main.js). A climb that has reached the top is ended already.
function towerSave() {
  if (towerKept() && !G.climb.done) climbKeep(climbStored(G.climb));
}
// Ends the climb at the top, once
function towerEnd() {
  if (towerKept()) climbEnd(climbStored(G.climb));
}
// One step of the lava: first what is left of its way to its place under the landing,
// then, once that has been left, up at the section's speed. So it is at the same height
// at any frame rate, and who runs straight on gets no more than the ease.
function lavaStep(dt) {
  const C = G.climb,
    L = C.lava,
    left = LAVA.ease - L.t;
  if (left > 0) {
    L.t = Math.min(LAVA.ease, L.t + dt);
    // at rest to the last digit: a mix of the two may be a rounding off
    L.y = L.t < LAVA.ease ? lerp(L.from, lavaRest(), smooth(L.t / LAVA.ease)) : lavaRest();
    dt -= left;
  }
  if (L.on && dt > 0) L.y += G.world.tower.secs[C.at].v * dt;
}
// The lava's rumble, louder as it comes nearer the player p's feet, in short puffs on the
// blocks' clock as a gust's are (windStep), so that none goes on in a pause
function lavaHeard(p, dt) {
  const t = G.world.blockT / LAVA.puff,
    k = 1 - lavaUnder(p) / LAVA.hear;
  if (k > 0 && Math.floor(t) > Math.floor(t - dt / LAVA.puff)) SFX.lava(k);
}
// Takes away every enemy whose level the lava has come to, and the player's hold on it
function lavaFoes() {
  const p = G.player,
    gone = G.enemies.filter((e) => lavaAt(e.lv || 0));
  if (!gone.length) return;
  G.enemies = G.enemies.filter((e) => !gone.includes(e));
  if (gone.includes(p.lock)) p.lock = null;
  if (gone.includes(p.gT)) p.gT = null;
}
// One step of a climb, after the blocks' and before the player's, so judged by where the
// last step left them. The lava and the timer start as they leave the landing and not
// before, and stepping back onto it stops neither. A dead player is not caught: the lava
// and the timer go on over them until respawn sends them back. The lava is asked before
// the next landing, so one it has reached is no checkpoint.
function towerUpdate(dt) {
  const C = G.climb;
  if (!C) return;
  const w = G.world,
    p = G.player,
    dead = p.state === "dead";
  if (C.came && !moveAsked()) C.came = false;
  // the dev menu's god mode (or a run it is on for) taints the climb for good: the menu
  // remembers it by the run, which a send-back replaces. One kept before it is ended as it
  // stands, not left to be carried on as if it were clean.
  if (!C.practice && DEV && DEV.noSave()) {
    C.practice = true;
    const o = climbOpen();
    if (o && o.at === C.began) climbEnd(o);
  }
  if (!dead && !C.done && towerOff(p)) {
    // a fresh climb is of the class it leaves the foot with, whatever was looked at before
    if (!C.live && C.t === 0) C.cls = [OPT.cls];
    C.live = C.lava.on = true;
  }
  if (C.live && !C.cls.includes(OPT.cls)) C.cls.push(OPT.cls);
  if (C.live) {
    const was = C.t;
    C.secs[C.at].t += dt;
    C.t = C.secs.reduce((t, s) => t + s.t, 0);
    // kept every LAVA.save seconds of the timer, so a page that goes away loses no more
    if (Math.floor(C.t / LAVA.save) > Math.floor(was / LAVA.save)) towerSave();
  }
  if (C.split !== null && (C.splitT += dt) >= LAVA.split) C.split = null;
  lavaStep(dt);
  lavaFoes();
  if (dead) return;
  if (lavaAt(p.y)) {
    SFX.burn();
    return towerBack();
  }
  if (courseSqueezed(w, p)) return towerBack();
  lavaHeard(p, dt);
  const next = w.tower.lands[C.at + 1];
  if (next && towerOn(p, next)) towerTake();
  // a doorway on the foot or the top, back to the test world
  if (wayUnder(w, p)) {
    SFX.cross();
    towerLeave();
  }
}
// ---- going in, and out ----
// Whether the kept climb c can be carried on in the tower as it is made now: of its layout,
// not ended, and of the sections there are, in their order
const towerCarry = (c) =>
  c.lay === TOWER.lay &&
  !c.done &&
  c.secs.length === TOWER_SECTIONS.length &&
  c.secs.every((s, i) => s.id === TOWER_SECTIONS[i].id);
// The player has walked into the tower's doorway, in the test world or the hall (way). With a climb
// kept the question is asked (state "climb", G.askClimb, which 08i_climbs.js shows): carry
// on, start again or stay out. With none they go straight in. A kept climb that cannot be
// carried on (another layout, other sections) is ended as it stands, and nothing is asked.
// A co-op page has no tower.
function towerGo(way) {
  if (NET || G.state !== "play") return;
  climbStale();
  let c = climbOpen();
  if (c && !towerCarry(c)) {
    climbEnd(c);
    c = null;
  }
  if (!c) {
    SFX.cross();
    return enterTower();
  }
  G.askClimb = { c, yaw: way.yaw };
  G.state = "climb";
}
// The answer to the tower's question: "on" carries the climb on from its last landing,
// "new" ends it and begins another, "out" throws the player out of the doorway as the gate's
// "Stay out" does: a free dodge the way the doorway faces, longer than the doorway's reach,
// and G.askOff keeps it quiet until they are out of it. Nothing with none asked or any other
// word, which leaves the question up.
function towerAnswer(choice) {
  const a = G.askClimb;
  if (!a || !["on", "new", "out"].includes(choice)) return;
  G.askClimb = null;
  if (G.state === "climb") G.state = "play";
  if (choice !== "out") SFX.cross();
  if (choice === "on") enterTower({ climb: climbLoad(a.c) });
  else if (choice === "new") {
    climbEnd(a.c);
    enterTower();
  } else {
    G.askOff = true;
    startDodge(Math.sin(a.yaw), Math.cos(a.yaw), 1, true);
  }
}
// Out of the tower to the test world, in front of the tower's doorway, clear of its reach
// and looking away from it, with the doorway quiet until the move is let go (came). The
// climb is kept as the world goes (resetRun).
function towerLeave() {
  enterCourse(null, "course");
  const q = G.world.ways.find((o) => o.to === "tower"),
    p = G.player,
    d = COURSE_WAY.near + 2.5;
  p.x = q.x + Math.sin(q.yaw) * d;
  p.z = q.z + Math.cos(q.yaw) * d;
  p.yaw = q.yaw;
  G.course.came = true;
  snapCam();
}
