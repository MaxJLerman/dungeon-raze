// ---- a climb of the Lava Tower: its lava, its checkpoints and its timer ----
// docs/notes/height.md ("The Lava Tower"). In the co-op host copy (no DOM, nothing of 05
// or 07 on). The tower is made by genTower (03k_tower.js).

// The lava, first guesses. under: how far under the landing last taken it waits, metres.
// ease: how long it takes to get there, seconds. hear and warn: how near the player's
// feet it is heard and its distance turns red, metres. save: how often a climb under way
// is kept, and split how long the difference to the best is shown, seconds.
const LAVA = { under: 8, ease: 1.5, hear: 6, warn: 4, save: 5, split: 5 };

// G.climb is { at, lava, t, secs, cls, live, done, practice, split } in the tower and null in
// every other world (resetRun):
// - at, the last landing taken, and so the section being climbed;
// - lava, { y, from, t, on }: its top, where it was when it last began to ease to its
//   place under a landing, the seconds since, and whether it rises;
// - t, the climb's time, always the sum of those in secs, [{ id, t, backs }]: for each
//   section the seconds spent in it and how often the player was sent back;
// - cls, the ids of the classes it was climbed with;
// - live, whether the timer runs; done, whether the top was reached; practice, whether it
//   is one never kept; split, the difference to the best climb, null with none to show.

// Opens the tower w with the player on a landing: a fresh climb from the foot, climb
// carried on from where it was, or one that is never kept, with practice or from the
// landing at
function enterTower({ at = 0, climb = null, practice = false } = {}, w = genTower()) {
  enterBlocks(w);
  const { secs } = w.tower,
    C = climb
      ? { ...climb, secs: climb.secs.map((s) => ({ ...s })), cls: [...climb.cls], live: false, split: null }
      : {
          at,
          t: 0,
          secs: secs.map(({ id }) => ({ id, t: 0, backs: 0 })),
          cls: [OPT.cls],
          live: false,
          done: false,
          practice: practice || at > 0,
          split: null,
        };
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
// Whether the player's middle is off the landing last taken, on foot or in the air
function towerOff(p) {
  return blockFar(towerLand(), p.x, p.z) > 0;
}
// Puts the climb C at the landing it last took: the blocks at their start, a fresh player
// on the pad, the section's enemies made anew and the lava at rest at once
function towerStart(C) {
  const w = G.world;
  blocksBegin(w, w.tower.lands[C.at].pad);
  G.climb = C;
  C.lava = { y: lavaRest(), from: lavaRest(), t: LAVA.ease, on: false };
  towerFoes();
}
// The enemies of the section being climbed alone, none at the top
function towerFoes() {
  const s = G.world.tower.secs[G.climb.at];
  foesMake(s ? s.foes : []);
}
// Sends the player back to the landing last taken. The timer runs on. At the top there is
// nothing left to count.
function towerBack() {
  const C = G.climb;
  if (!C.done) C.secs[C.at].backs++;
  towerStart(C);
}
// The next landing is reached: the lava eases to its place under it, and the next
// section's enemies come for this one's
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
  towerFoes();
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
  if (!dead && !C.done && towerOff(p)) C.live = C.lava.on = true;
  if (C.live) {
    C.secs[C.at].t += dt;
    C.t = C.secs.reduce((t, s) => t + s.t, 0);
  }
  lavaStep(dt);
  lavaFoes();
  if (dead) return;
  if (lavaAt(p.y) || courseSqueezed(w, p)) return towerBack();
  const next = w.tower.lands[C.at + 1];
  if (next && !p.air && sameLevel(p.y, next.y) && blockFar(next, p.x, p.z) === 0) towerTake();
}
