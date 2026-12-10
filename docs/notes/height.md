# The jump and height (`src/06i_height.js`)

The design is `docs/superpowers/specs/2026-12-10-jump-and-height-design.md`.
So far there is the switch, the keys, the controller button and the Jump bar on
a phone. Pressing them does nothing yet.

## The switch

- The jump is in the owner's own builds only. Core never turns it on: it reads
  `DEV.jump`, which `setJump(on)` in `src/dev/30_jump.js` sets, so a release
  build, where `DEV` is `null`, cannot have it.
- `jumpBuild()` is `!!(DEV && DEV.jump)`. It decides what the player is shown:
  the binds, the Controls screen and the touch layout. `jumpOn()` is
  `jumpBuild() && !NET`. It decides what the game does: the jump itself and every
  height check. Ask one of the two, never `DEV.jump`.
- A plain build opens with the jump on. `?jump=0` in the address opens it off,
  and the dev menu's Jump button (`#devJump`) turns it off and on. The setting
  is never saved.
- **The tests play today's game.** `test.mjs`, `tests/t30-nogl.mjs`,
  `tests/coop-e2e.mjs` and `spike/page-join.mjs` open the page with `jump=0`
  unless `JUMP` is set in the environment. A new script that opens a plain build
  itself must do the same. `JUMP=1` is for the jump's own scripts.
- `JUMP` holds every number, each a first guess. Gravity is `8h/air²` and the
  take-off speed `4h/air`.

## The keys and the save

- `jumpBinds(on)` (`06_game.js`) changes `DEFAULT_BINDS`, `ACTIONS`,
  `DEFAULT_PAD` and `PAD_LAYOUTS` in place. On: Jump is Space, Dodge is C, and
  Jump is Cross or A in both layouts. Off: today's tables, with no `jump` key in
  any of them, nor in `BIND` or `PAD_BIND`.
- `setJump` then calls `loadOpt`, so what a player sees after a switch is what a
  reload would give. A binding must be saved as it is made (`setBind` and
  `setPadBind` do) or a switch loses it.
- **`b` in the save is always the keys without the jump,** so a release build
  reads its own. While the jump is on, `b.dodge` is the key Dodge has without
  it (`JUMP_SAVE.dodge`), `b` has no `jump`, and `j: { dodge, jump }` holds the
  two keys with it. Every other key is shared by both. If another action has
  been put on Dodge's old key, `b.dodge` is the key Dodge has with the jump, which
  nothing else holds (`jumpOffDodge`).
- `j` is kept by a save made while the jump is off, as is the jump's controller
  button in `p`, unless another action has taken that button. A save that never
  had a jump gets neither, so a release build writes what it always did. Reset
  to defaults forgets both.
- `jumpKeys` binds the two. With no sound `j`, Dodge on Space wants C, a Dodge
  anywhere else stays, and Jump wants Space. A key another action holds stays that
  action's, and the one that wanted it takes the first free of C, X, Z and B, then
  of the default keys. No action is left without a key and no two share one.
- The older moves in `loadOpt` (the plaques release's B and Space, the pad sets
  from before the layouts) run first, unchanged. A pad set that uses Cross keeps
  it, and Jump loads unbound.

## The Jump bar

- The layout asks `jumpBuild()` and the drawing asks `jumpOn()`, so in a co-op
  room the bar goes and the other buttons do not move. The rules of its place
  are in `touch.md`.
- A finger on it sets `keys["T:jump"]` and `taps["T:jump"]`, as any button's
  does, so game code reads it with `held("jump")` and `hit("jump")`.

## Known problems

- With a layout in use and a custom set remembered, a save made while the jump is
  off drops the jump's button from the remembered set. It comes back on Cross or
  A, or unbound if the set uses that.
- With the jump on, Dodge on B and Interact on Space with nothing else on G
  reads as the plaques release's pair at the next load, as it does without the
  jump, and Interact goes back to G.

## Tests

- `JUMP=1 SCRIPT=$PWD/tests/t54.mjs node test.mjs title`: the tables on and off,
  old saves, there and back, a save that reads right without the jump, old pad
  sets, the Controls screen and the dev button. Look at
  `shots/jump-controls-pad.png`.
- `JUMP=1 node tests/touch-all.mjs tests/t55.mjs`: the Jump bar with real
  touches on every device (`touch.md`).
- `node tests/t26-build.mjs` opens the release page with a save a jump build
  wrote and checks that no jump shows and that Dodge is on Space.
