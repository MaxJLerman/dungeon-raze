# Controller (`08d_pad.js`)

- `PAD` reads `navigator.getGamepads()` once a frame in `PAD.poll(dt)`, which
  `frame` calls. It merges every listed pad: a button counts as down on any
  pad. `keys["P:i"]` and `taps["P:i"]` are set from that. A trigger
  (`P:6`, `P:7`) is down past half travel. The press edge is taken against the
  last poll's merged state, so the first press of a pad that has just appeared
  is not lost. A missing or throwing `getGamepads` means no pads, with no error.
- `frame` skips `poll` while `G.manual` is set, so tests call `DF.PAD.poll`
  themselves, usually through `DF.sim(s, () => DF.PAD.poll(1 / 60))`.
- `PAD_BIND` maps an action to a `P:` code and `DEFAULT_PAD` holds the
  defaults. It is saved under `p` in `dungeon-raze.v2`. A saved code that
  is not in `PAD_CODES` falls back to the default. `PAD_CODES` is every
  bindable code: 0 to 8, 10 to 15 and 17. `P:9` (Menu or Options) pauses in
  play and resumes from pause, and is fixed. The D-pad is bindable in play and
  moves menu focus on a menu. `mute` is bindable too: `poll` consumes its
  tap in play and calls `toggleSound` (`zones.md`). `setPadBind` swaps with the action that
  held the code.
- Layouts. `PAD_LAYOUTS` holds two tables with the keys of `DEFAULT_PAD`:
  `shoulder` (which is `DEFAULT_PAD`: attacks on R1 and R2, heal on
  Square, tool on Triangle) and `face` (attacks on Square and Triangle,
  heal on R1, tool on R2). In both, Interact is on the attack button,
  Cross or A (`P:0`) holds nothing, kept for the jump, and the D-pad holds
  nothing, kept for the abilities to come. No layout's name is saved:
  `padLayout()` compares `PAD_BIND` with each table and answers `shoulder`,
  `face` or `custom`, so the bindings and what the screen calls them cannot
  disagree. `applyPadLayout(id)` copies a table into `PAD_BIND` and saves;
  it never touches a key or a setting. With the jump on (`height.md`),
  `jumpBinds` adds `jump: "P:0"` to both tables, and Cross or A reads Jump in
  the drawing.
- The Controls screen has two tabs in the one `controls` state: Bindings,
  which is the screen as it was, and Controller layout. `ctlTab` in
  `09_main.js` is `"binds"` or `"layout"`; `openMenu("controls")` sets it
  to `"binds"`, so the screen opens on Bindings, and `renderControls` puts
  the class `lay` on `#scr-controls` for the layout tab. The panes
  (`#paneBinds`, `#paneLayout`) are `display: contents`, so each one's
  children lay out as the screen's own, and the CSS shows one pane by that
  class. Reset to defaults shows on Bindings only; Back shows on both. The
  tabs and the layout boxes are buttons, so the menu focus reaches them, and
  the screen opens with the focus on Settings' Controls trigger, the
  Bindings tab one press down. A click on a tab
  ends a wait for a pad button. While a key is waited for, the click is
  taken as the key (the left mouse button), as any click on the screen is.
- The layout tab holds a box for each layout and one for Custom
  (`#layouts button[data-layout]`). The box of `padLayout()` is filled. A
  click calls `applyPadLayout`, so a layout applies at once; the screen
  carries no warning, which is why the custom set is remembered. Custom is
  disabled, with a dashed border, while `PAD_SAVE.custom` is `null`. The
  boxes do not name the games the layouts come from: the owner removed
  that. Each has one line, "Strike with R1 and R2." or "Strike with Square
  and Triangle.", named for `PAD.fam` (RB and RT, X and Y).
- The drawn controller. `padDrawSvg(bind, fam, layout)` in `08d_pad.js`
  returns the whole SVG as a string and is pure: it draws any table. It is
  given the live `PAD_BIND`, so the drawing is always what the pad does
  now, a custom set included. Every label is a `<text data-code="P:n">` and
  every button shape has `data-btn="P:n"`. A button's label is the names of
  the actions on it in `ACTIONS` order, joined with a middle dot (`mute`
  reads Sound). The sticks always read Move and Look, with
  what their press does after it. A button holding `light` or `heavy` has
  the class `atk` and is drawn in ember. The D-pad is one cross with four
  arms over it (`.arm`, `data-btn` `P:12` to `P:15`) that draw nothing
  unless they hold an attack. The button's name in a label is a
  `tspan.pname`; it is not `.key`, which How to play styles. A button
  holding nothing has no
  label, except that while `layout` is not `custom` Cross or A reads "Jump
  (not built yet)" with the jump off (it reads "Jump" with it on, as it holds
  it) and the D-pad reads "Empty, kept for later abilities",
  both dim. Bound D-pad directions get a line each round the D-pad's leader,
  and View or Create and the touchpad or Share get a line each under the
  pad with no leader. One shape serves both families and only the names
  change; a real Xbox pad has its left stick and D-pad the other way round,
  which the owner let stand. `PAD_SPOTS` holds where each label goes. Text
  sizes are in the drawing's own units, so they scale with it; under 760 px
  of screen width they are set larger, to stay 11 px or more on the
  smallest phone, and the drawing's overflow is visible so a long label may
  reach into the screen's side padding. `renderControls` redraws it, which
  the family change in `poll` already calls.
- Under touch with no pad listed (`body.touch:not(.padc)`) there are no tabs
  and no layout pane, and the Bindings pane shows whichever tab was left
  open, so a phone whose pad is unplugged on the layout tab is back on its
  touch settings.
- Attack and Interact are the only two actions that may share a button, and
  `setPadBind` keeps it so. One of the two bound to the other's button moves
  nobody. Bound to a button nothing holds, an action moves alone, which is
  how a player splits the two. Otherwise the holders of the button take the
  action's old one, and if the action shared its old button with its
  partner, the partner goes with it: Attack moved from R1 to Triangle takes
  Interact along and puts the tool on R1. An action that had no button
  (`mute`, by default) has none to give, so the holders take the first
  button in `PAD_CODES` that nothing holds: Sound bound to R1 puts Attack
  and Interact on A. No rebind leaves an action without a button; it used
  to leave the holder unbound.
  t16 runs 400 random rebinds and checks no other pair ever shares and no
  action loses its button.
- The custom set. `PAD_SAVE.custom` is a copy of the bindings from the last
  time they matched no layout (`setPadBind` keeps it), or `null`.
  `applyPadLayout("custom")` puts it back, so looking at a layout does not
  cost a player their own bindings. Reset to defaults forgets it.
- The save holds `p` (the bindings), `pc` (the custom set) and `pv: 2`. A
  value counts only when the save holds the key and it is `null` or in
  `PAD_CODES`. A save with no `pv` is from before the layouts, when Interact
  was on `P:0`: one that is exactly that old default becomes `shoulder`, and
  any other is loaded as it was and becomes the custom set. `pv` is what
  stops a player who later puts Interact on Cross by hand from being moved
  again; a `pv` above 2, from a later build, is read as a `pv: 2` save and
  never as an old one. In a `pv: 2` save an action that is missing comes
  from the layout the rest of the save matches, so a new action (the jump)
  cannot take a player off their layout. `fill(t, base)` in `loadOpt` does
  that for `p` and for `pc`, with one condition: if the save gave the
  button to another action, the missing one gets none, so a new action
  never lands on a button the player chose for something else (Interact may
  still join Attack). An old custom set keeps Interact on Cross, so the
  jump loads unbound for that player and does not share Cross. A `pc` is
  filled from the default layout, so adding an action does not drop a
  player's custom set. A `pc` holding a value that is not sound, or one
  that comes out the same as a layout, is dropped.
- Axes. A pad whose `mapping` is not `"standard"` may rest an axis off-centre
  (older Firefox puts the triggers on axes at -1). `PAD.ax(p, i)` reads such an
  axis as 0 until it has once been inside the dead zone (`PAD.axOk`, by pad
  index and axis, forgotten when the pad is gone). Standard pads are read at
  once. Every stick read goes through `PAD.ax`.
- Sticks. `PAD.vec` takes, from whichever pad pushes a stick furthest, a
  direction scaled by its magnitude past a radial dead zone of 0.2, so an idle
  second pad (Steam adds a duplicate) cannot cancel the other. `PAD.move` is the
  left stick: `x` right, `y` forward, `mag` 0 to 1. `playerUpdate` uses it in
  place of the movement keys while `mag > 0` and the touch stick is idle.
  `PAD.look` is the right stick with a squared response.
- Camera. `poll` turns `cam.yaw` and `cam.pitch` itself, at 3.0 and 1.8 rad/s
  at full push and `OPT.psens` 1, with pitch clamped as in `camUpdate`. It does
  not touch the camera while locked. While locked, a flick of the right stick
  past 0.7 in x sets `mouse.wheel` once. The stick must rest before it
  arms again.
- Sprint is a latch. A tap of the sprint binding flips `PAD.sprint`. It
  clears when the stick rests, when the state leaves play or when the pad
  goes. There is no stamina, so a sprint never runs out. The player runs on
  the pad only while the latch is on and `PAD.move.mag >= 0.6`. A sprint attack starts the class dash on every
  input, because `playerUpdate` captures `wasSprint` before it clears
  `p.sprint`. Before this branch that dash was unreachable.
- Mode. `PAD.active` is set by a button press or a stick pushed past 0.5, not
  by drift. A key, a mouse move or a touch clears it (`PAD.init`), except that
  a touch is ignored while `body.padhide` is set, since it is then only a
  camera drag and the buttons it would name are hidden. Unplugging the last
  pad clears it too. It
  toggles `body.pad`, which shows `.padonly` and `.lk-pad` text and hides
  `.kbonly` and `.touchonly`. `body.padc` means a pad is listed at all.
  `body.ps` or `body.xb` is the button family. `PAD.fam` comes from
  `PAD.famOf(pad)`: PlayStation for Sony vendor 054c, DualSense or DualShock, or
  a "Wireless Controller" id that does not name Xbox or 045e (Chrome's Xbox id
  contains "wireless controller"). Use `famOf`, never a raw regex. `padName`
  names a code per family. `keyName` calls it for `P:` codes. `actKey(a)`
  gives the name of the input in use for prompts.
- `PAD.mute` holds codes that stay ignored until released. A screen change mutes
  every button held at that moment. An action in a menu that changes the
  screen takes what is held with it, so a press does not act twice.
- Menus. While the state is not play, `PAD.menu` keeps a focus on the open
  screen: the D-pad or left stick moves it to the nearest control ahead,
  repeating after 0.35 s and then every 0.12 s, `P:0` presses it and `P:1`
  clicks that screen's `[data-back]` button, or on the gate's question
  (`enter`, `zones.md`) its Stay out button, `#btnStay`; that screen opens
  on its `data-padfirst` button, the first open row of the gate's menu (or
  `#btnEnter` with the menu switched off). The d-pad moves through the
  menu's rows as through any screen's buttons: a sealed row is `disabled`,
  so `PAD.focusables` skips it, and `PAD.setFocus` scrolls the focused row
  into the list's view (`nearest`), down past the last row to Random and
  Stay out. On the ledger (`ledger`, `score.md`) B clicks its
  `[data-back]` button, `#btnLedgerBack`, which is play (A and B do
  nothing inside its guard; the press that opened it at the lectern is
  Interact, on the attack button since the layouts, which a menu does not
  read, and any button held through the screen change is muted; the Lava
  Tower's ledger of climbs, `climbs`, is read the same way, B clicking
  `#btnClimbsBack`, `height.md`), and the
  screen
  opens on the selected row (`data-padfirst`). On the Lava Tower's question
  (`climb`, `height.md`: Carry on, Start again, Stay out, in a row) B clicks `#btnClimbOut`, Stay out, the screen opens on Carry on (`data-padfirst`), which loses nothing, and the d-pad's left and right move between the three (t75). On the leaving question
  (`abandon`, `zones.md`) B clicks `#btnKeep`, Keep fighting, and the
  screen opens on it too (`data-padfirst`), so A on the first focus keeps
  the player in the run. On a Settings tab (`zones.md`) L1 and R1 (LB and
  RB, `P:4` and `P:5`) go to the tab before or after (`settingsCycle`), and
  the tab opens with the focus on its trigger (`data-padfirst`), so the
  Controls tab opens on its trigger and Down reaches the Bindings tab.
  B is the dodge by default, and one held as the player
  goes in is muted by the screen change like any other. `focusables` skips the keyboard
  binding column (`#binds button[data-act]`), which the rebind flow covers.
  A screen opens on its first control, or the one with `data-padfirst`
  (`#btnSolo` on the main menu; `#btnPlay` on the class screen when Play
  solo opened it, because class cards come first; `#btnResume` on the
  pause screen, because a co-op host's copy buttons come first; on the
  room screen `#coopHost`, or `#coopJoin` when an invite link opened it). The focus is drawn by
  `.padfocus`, styled under `body.pad`: a focused button, the keyboard's
  (`:focus-visible`) or a pad's, is never drawn with a coloured outline
  (the owner, 2026-12-13). A button of a line of text is drawn pressed,
  bone behind abyss as `:hover` draws it. A button with more in it (a
  ledger row, a class card, a layout box: `.lg-row`, `.card`, `#layouts
  button`) keeps its own colours and gets a bone edge and a soft bone glow
  (`--glow`), as bone behind a rank letter, a gold `Best` and a score was
  too loud (the owner chose this, style C, from four drawn side by side);
  a range or a checkbox keeps an outline, in bone. Only one button is ever
  drawn as selected: under `body.pad` the pad's focus, and neither the
  page's own focus (which a redrawn list hands back to its new element, as
  `renderClass` does for a card) nor `:hover` (a mouse resting still);
  otherwise the page's `:focus-visible`, and the browser's own ring is off.
  While the keyboard moves the focus (Tab, Enter or an arrow add
  `body.keynav`, in `09_main.js`; a mouse that moves or presses takes it
  off) a still mouse's `:hover` is not drawn either. A picked option (a
  class card, a controller layout, the ledger's chip and row: `.on`,
  `.sel`) is marked in vein, never drawn pressed, so what is picked and
  where the focus is stay apart; a picked option with the focus is drawn
  pressed (or glowing) and keeps any vein bar or tint, and the ledger's
  pinned row its ember edge. The mouse over a picked option keeps its vein
  edge and deepens its blue (`rgba(30, 130, 175, 0.35)`) instead of taking
  the plain hover, so the player sees both that it is picked and that the
  mouse is on it (the owner, 2026-12-13; t16). Everything inside a button drawn pressed takes
  its dark text, whatever colour it has of its own. The rule is the last
  of the template's styles and weighs two ids (`:not(#_)` twice), over any
  screen's own (`#scr-ledger`'s buttons). t16's audit puts the focus on
  every button of every screen, by pad and by keyboard with a mouse
  resting over a button, and checks the button is bone (or glows, for a
  row, card or layout box), the only one drawn so, and every text in it
  4.5:1 or better against what is behind it; t8 checks the gate's
  menu by keyboard. **A new screen or button needs nothing** but to be a
  `button` in a `.scr`; give a picked state the vein mark, not bone, and
  add a button with more than a line of text in it to the glow's list
  (`:is(.lg-row, .card, .swrow, #layouts button)` and its `:not()` twin;
  the Sound tab's switch row, `.swrow`, is on it). A range takes left and right.
  The focus a screen opens on does not scroll it (`setFocus` with `scroll`
  false): a screen starts at its top, as `show` leaves it. `PAD.menu` runs
  under touch with no pad listed too, so a focus that scrolled would scroll a
  phone's screen as well; How to play, whose only control was Back at its
  foot, opened at its bottom on a phone that way. (A Settings tab now opens
  on its trigger, at the top.) Every later move of the
  focus scrolls it into view. Up or down with no control that way scrolls
  the screen by 40% of its height, so a pad can read past the last control.
  `PAD.menu` does not run while `PAD.rebind` is set.
- Rebinding. `PAD.startRebind(a)` waits for a pad button, which the Controls
  menu shows as "Press a controller button". It arms once every button is
  let go and takes the next press. `P:9` cancels. A key wait started with the
  mouse is cancelled by any pad press.
- Starting play. `play()` calls `PAD.enterPlay` only when touch mode is off and
  a pad is the active input. It asks for fullscreen and catches a refusal,
  since a pad has no pointer to lock. Under touch, `TOUCH.enterPlay` runs
  instead. A pad press, a key press in play and a click on the canvas also
  call `SFX.init`, so audio is retried until it runs. `play()` does nothing
  while touch is on and the device is upright (`innerHeight > innerWidth`),
  because the rotate overlay covers the page, and `PAD.focusables` is empty
  under `body.portrait`, so no pad button can resume play there.
- Pausing. `P:9` pauses a pad player. So does unplugging the pad during play,
  which also clears every held `P:` key and the latch. On a desktop, play also
  pauses when pointer lock is lost and when fullscreen that the page entered
  ends. Esc or P also pause whenever the pointer is not locked, which is always
  so for a pad player. Under touch the rules in `touch.md` apply.
- With touch on and a pad connected, `TOUCH.update` sets `body.padhide`, which
  hides the buttons and the stick. The heal and tool counts are shown again,
  because no button shows them. `classify` stops treating those areas as
  controls so a finger there turns the camera. The buttons come back when the
  pad is unplugged, when `OPT.padHideTouch` (on by default) is turned off or
  when touch mode ends. A touch alone does not bring them back. The hint line
  (`#hint`) shows under touch only while `body.padhide` is set.
- Rumble. `PAD.rumble(kind)` plays a `dual-rumble` effect from `PAD_RUMBLE` on
  the pad last pressed, only while a pad is the active input and `OPT.rumble`
  is on. `hurtPlayer` plays hurt, parry and guard break, `hitEnemy` plays
  a heavy melee hit. The player's death and `startExecute` play their own.
  A missing actuator, a throw or a rejected promise changes nothing.
- Settings are `OPT.psens` (0.2 to 3), `OPT.padHideTouch` and `OPT.rumble`,
  saved in `o`. The Controls menu shows a pad column and these settings. It
  warns when a listed pad does not report the standard mapping.

## Tests

- Run `frontend/tests/t16.mjs` after any change to `08d_pad.js`, pad bindings or the pad
  menus. It runs on the desktop page and fakes the Gamepad API with
  `navigator.getGamepads`: `SCRIPT=$PWD/frontend/tests/t16.mjs node frontend/test.mjs smoke`.
  Set `DF.G.manual` and call `DF.PAD.poll` yourself, as the steps do.
- t16 also holds the layouts: the tables, the shared pair and 400 random
  rebinds, the custom set, old and damaged saves, the layout tab, the
  drawing's labels for both families and for a custom set, and the pad
  reaching the tabs. Look at `frontend/shots/pad-layout-xbox.png`,
  `pad-layout-ps.png` and `pad-layout-custom.png`: no label may overlap
  another or the drawing. A step that presses a button just after
  `openMenu` must tick with the pad at rest first, because a screen change
  mutes what is held.
- t17 checks the layout tab on a phone with a pad: it fits across, every
  label is on the screen and clear of the next, the text is 11 px or more,
  and the tab goes when the pad is unplugged and comes back with it. Run it
  on `moto-g4` and `iphone-se` too, the narrowest; look at
  `frontend/shots/<device>-pad-layout.png`.
- Run `frontend/tests/t17.mjs` after any change to how a pad and touch share the screen.
  It uses a phone with a fake pad, and checks that How to play opens at its
  top by a tap and by a pad (on its Settings trigger), that the D-pad reaches
  Back and scrolls it, and that up comes back to the tab list. Shots of the fight and the Controls menu go
  to `frontend/shots/`:
  `DEVICE=oneplus-13 SCRIPT=$PWD/frontend/tests/t17.mjs node frontend/test.mjs smoke`.

## Known problems

- Controllers are checked only with a faked Gamepad API. No real pad has been
  tried.
- Whether a pad press may start audio and fullscreen differs by browser.
- The DualSense mapping in Firefox may be wrong. A pad that does not report
  the standard mapping gets a note in the Controls menu.
