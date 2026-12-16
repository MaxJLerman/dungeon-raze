# Input and bindings

- `keys[code]` is true while held and `taps[code]` is true for one update after
  a press. Codes are `KeyboardEvent.code` values, and mouse buttons are
  `Mouse0`, `Mouse1`, `Mouse2`.
- Game code never reads raw codes. It calls `held('action')` and
  `hit('action')`, which look the code up in `BIND`.
- To add an action: add it to `DEFAULT_BINDS` and `ACTIONS`, then read it with
  `held` or `hit`. The controls menu picks it up automatically.
- `interact` is G, and on a pad it shares the attack button (R1 or RB in the
  default layout, Square or X in the other; `controller.md`). The shared
  press needs no special case: Interact is read only where the next lines
  say, before any other action, and `hit` consumes the tap, so at a plaque
  or the lectern the press inspects and does not swing, and anywhere else
  Interact is not read and the press attacks. A pad player cannot swing in
  reach of a plaque or the lectern; the owner accepted that. Cross or A
  (`P:0`) is bound to nothing, kept for the jump. Dodge is Space on the
  keyboard. With the jump on, which no published build has, `P:0` and Space
  are Jump and Dodge is C (`height.md`).
- **Text that names a key reads it from the bindings** (`actKey`, `keyName`,
  `padName`), never writes it out: the hint line, How to play's Jump line, the
  class screen, the prompts. Jump is named only while it works (`jumpOn()`;
  `height.md`, "The words").
  The plaques release had dodge on B and Interact on Space; `loadOpt` moves a
  save holding exactly that pair to Space and G, unless G is taken.
  In the hall, a free player at a plaque opens it with `interact` before
  any other action is read, and at the library's lectern, with no plaque
  in reach, `interact` opens the ledger the same way. A jump pressed
  with it is dropped (`height.md`).
- A touch button does not go through `BIND`. It sets `keys["T:" + action]`
  and `taps["T:" + action]`, and `held(a)` and `hit(a)` read that key beside
  the bound one. `hit` reads both taps so that both are consumed. The stick
  sets `T:sprint` when it is pushed past its ring. An action with a touch
  button needs an entry in `TOUCH_BTNS` and `LOOK` (see `touch.md`).
- A pad button sets `keys["P:i"]` and `taps["P:i"]`, where `i` is the index in
  the standard mapping. `held(a)` and `hit(a)` read it through `PAD_BIND`
  beside the key and the touch button. `hit` reads all three taps so that all
  are consumed. To give an action a pad default, add it to `DEFAULT_PAD`.
  Movement has no entry, because it is the left stick.
- A move held as the player comes into the Lava Tower is none until it is let go once
  (`G.climb.came`), and there a key's repeat turns no key on (`height.md`, "The Lava Tower"): one
  held since before the question's screen, which lets go of every key, would else walk
  them off the landing.
- The screens' questions read raw keys, not actions, in `09_main.js`'s
  keydown handler: at the gate's menu (`zones.md`) ArrowUp and ArrowDown
  move the focus, Enter presses the focused button and Escape is Stay out;
  Space, the dodge, answers nothing there whatever it is bound to: its
  keydown and its keyup are both held back, as some browsers press a
  focused button when Space comes up. On a Settings tab Q and E go to the
  tab before or after (`settingsCycle`, `zones.md`), as raw keys too: a menu
  reads no action, and a key wait on the Controls tab takes them first.

## Known problems

- In the controls menu, Escape cannot be bound, and the pause key in the
  no-pointer-lock fallback is fixed to P.
