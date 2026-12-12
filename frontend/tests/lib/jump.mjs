// The set-up the jump's scripts share (docs/notes/height.md). Run them with
// JUMP=1: without it the page plays the game with no jump.
//
// jstep(name, body, shot) is a test step. Its body is the inside of an async
// function on the page and returns an object with a boolean `pass`. It has:
//   G, cam, p, w        the game, the camera, the player and the world (p and
//                       w follow world())
//   world(list, opts)   enters a world of blocks (list as makeBlocks takes it),
//                       half 40, floor 0 and ceil 30 unless opts says, and
//                       returns it
//   at(x, y, z, yaw)    puts the player there with their feet at y, at rest
//                       but for vx and vz, the camera behind them
//   tap(a), down(a), up(a)   an action pressed for one step, held, let go
//   run(s, each, hz)    s seconds of steps, 60 a second unless hz says;
//                       each(i) is called before a step, and false ends the run.
//                       Returns the steps run
//   near(a, b, e)       a is within e (0.01) of b
//   all(c, more)        a result that passes when every value of c is true
//   onScreen()          the player's middle (1 m over the feet) is inside the view as last set by
//                       the camera's step
export const jstep = (name, body, shot) => ({
  name,
  shot,
  eval: `(async () => { const { G, cam } = DF; G.manual = true; let p = G.player, w = G.world;
  const world = (list, opts) => { DF.enterBlocks(DF.blockWorld({ half: 40, floor: 0, ceil: 30, list, ...opts })); DF.show("play"); p = G.player; w = G.world; return w; };
  const at = (x, y, z, yaw = 0) => { p.x = x; p.z = z; DF.heightClear(p, y); p.yaw = cam.yaw = yaw; cam.px = x; cam.pz = z; };
  const tap = (a) => { DF.taps[DF.BIND[a]] = true; }, down = (a) => { DF.keys[DF.BIND[a]] = true; }, up = (a) => { DF.keys[DF.BIND[a]] = false; };
  const run = (s, each, hz = 60) => { const n = Math.round(s * hz); for (let i = 0; i < n; i++) { if (each && each(i) === false) return i; DF.update(1 / hz); for (const k in DF.taps) DF.taps[k] = false; } return n; };
  const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
  const onScreen = () => { const s = DF.R.toScreen(p.x, p.y + 1, p.z), c = document.querySelector("canvas"); return !!s && s[0] > 0 && s[0] < c.clientWidth && s[1] > 0 && s[1] < c.clientHeight; };
  const all = (c, more) => ({ pass: Object.values(c).every((v) => v === true), ...c, ...more });
  ${body} })()`,
});
