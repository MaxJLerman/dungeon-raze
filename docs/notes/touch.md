# Touch (`08b_touchlayout.js`, `08c_touch.js`)

- `touchLayout(W, H, insets, { size, notch, jump })` is a pure function. It returns
  every position: `btns` (`{ act, x, y, d }`, `d` is corner-to-corner width),
  `pause`, the stick area `move`, its resting place `rest`, radius `R` and
  sprint `ring`, and the `vitals`, `map`, `boss` and `score` boxes for the HUD. It
  tries the requested size and steps down by 0.05, to 0.8 at the least, until
  `layoutProblems(L)` finds nothing. `L.scale` is the size it used.
- **Every control comes from the layout.** Nothing else in `frontend/src/` holds a
  pixel position for a touch control. The overlay is an SVG drawn from
  `TOUCH.layout`, hit-testing is `hexContains` on the same entries, and
  `place()` writes the HUD boxes as inline styles. To add a button, add it to
  `TOUCH_BTNS` and `LOOK`, give it a spot in `layoutAt`, and make
  `layoutProblems` pass on every device in `frontend/tests/devices.mjs`.
- The sizes, button positions and margins are in the comments and code of
  `layoutAt`. They derive from the short side of the screen. The button
  arrangement is one the owner drew on a OnePlus 13 (905 by 412): each
  button sits a set gap from the one it hangs off, in the direction that
  layout had, and `frontend/tests/t13.mjs` holds it to within 3 px there.
- **The Jump bar** is there only in a build with the jump (`height.md`): `jump`
  true gives `L.jump`, its box `{ x, y, w, h }`, and false or nothing gives
  `null` and every other number as it was before there was a jump. It is not in
  `btns`, which stays the eight hexagons.
  - It is a long flat hexagon, 46 px high at every size. `BAR_PT` gives its
    points, for the drawing and for `barContains`, which hit-tests it. Its top
    is `g` under Ability and its right end `g` left of Dodge. Its left end is at
    46% of the width, or `g` past the stick area if that is further.
  - The whole cluster rises as one to make room: 7 px on the OnePlus 13, 15 on
    the Pixel 5, 16 at the most in t13's sweep, nothing on tablets. The bar's
    bottom is then as far from the edge as Dodge's is without it. The minimap
    gives up height where the cluster needs it.
  - `layoutProblems` counts the bar (88 px wide at the least; the sweep's
    narrowest is 90), so the size steps down for it too. That happens only
    above size 1, on small screens.
  - `barOn()` in `08c` says whether it is drawn, and a finger finds it only
    then. In a co-op room it is not, and the cluster stays where it is. When it
    hides, `update` lifts any finger on it, so `T:jump` is never held unseen.
  - The plaque's card keeps clear of the bar where that leaves it 150 px, so it
    sits further left than without the jump. Where it does not (iPhone SE,
    iPhone 16, Moto G4) the card covers the bar, and the bar is not drawn
    until the plaque closes. A shorter card, ending above the bar, was tried:
    it cut an unlocked class's text on the iPhone 16.
  - Either thumb may press it: the run the left thumb let go of is kept for
    `JUMP.carry` (0.25 s, a first guess) for the jump alone (`runKeep`,
    `height.md`).
- `TOUCH` is the controller. A finger belongs to the control it first touched
  (`TOUCH.owners`, keyed by pointer id) until it lifts: a button, the pause
  square, the stick or the camera. A second finger in the stick area turns the
  camera. `release()` drops every finger and every `T:` key, and runs when the
  state leaves play, on every relayout and when touch mode turns off.
- The stick lands where the thumb does. `TOUCH.move` is `{ x, y, mag }`, and
  `playerUpdate` uses it in place of the movement keys while `mag > 0`, with
  `mag` scaling walk speed. A drag of the camera area is added to `mouse.dx`
  and `mouse.dy`, as a mouse would be. The Attack finger aims after it moves
  8 px. A quick sideways swipe of a camera finger while locked sets
  `mouse.wheel`, which switches the lock.
- **Touch mode.** `TOUCH.on` is set at start when the browser reports a coarse
  pointer, or no hover with touch points, or the URL has `?touch=1`
  (`TOUCH.forced`). It adds `body.touch`, which the CSS uses to show the
  buttons and hide keyboard-only parts. Unless forced, the last input decides:
  a key or a mouse move turns it off, a touch turns it on, and that touch is
  handled as the first press on the controls. Volume and media keys, an
  on-screen keyboard's composition and unidentified keys do not count as a
  keyboard. A forced page ignores the mouse and shows a readout of size,
  insets and scale.
- Layout follows the visible size and the safe-area insets, read through a
  hidden probe element with `env(safe-area-inset-*)`, which is read again only
  after a resize, orientation or visual viewport event or a `TOUCH.relayout()`
  call. `update` compares the size and settings every frame, and those events
  call `relayout` only when that comparison changed, so a resize that changed
  nothing keeps the fingers.
  Tests fake the insets with `window.__fakeInsets` or `TOUCH.fakeInsets`.
- Held upright, a touch device gets `body.portrait`, which shows `#rotate`
  ("Turn your device sideways to play.", with a smaller line about rotation
  lock) over everything, and the game pauses. A tap on it asks for fullscreen
  and a landscape lock (`goLandscape`), for phones with auto-rotate off; it
  does not arm Back or start play. The layout is made for a visible short side
  of 280 px or more.
- `TOUCH.enterPlay` runs from the play tap: one history entry so that Back
  pauses the game, then `goLandscape` (fullscreen, then a landscape lock).
  `popstate` under touch pauses from play and arms another entry. On the
  gate's question (`enter`, `zones.md`) it is Stay out (`enterAnswer(false)`)
  and arms another (on Android in fullscreen the first Back likely only
  leaves fullscreen, as it does in play, and the second is Stay out; not
  tried on a phone). The gate's menu's list scrolls by a finger as the
  browser scrolls any list (`touch-action: pan-y`), and a drag is never a
  tap, so it picks no row; on a phone held sideways (`max-height: 420px`)
  its heading and gaps shrink so the list keeps two and a half rows or more
  above Random and Stay out (t14). On the ledger (`score.md`) it closes the ledger
  (`ledgerClose()`, play; nothing inside its guard) and arms another. On the Lava Tower's question
  (`climb`, `height.md`, built as the gate's) it is Stay out (`climbAnswer("out")`, nothing inside its guard) and arms another. On the leaving question
  (`abandon`, `zones.md`) it is Keep fighting (`abandonAnswer(false)`,
  back to the pause or death screen) and arms another. From the
  pause, dead and win screens it only arms another, and from a menu it goes
  to the menu's return screen as that screen's Back button does, so a second
  Back does not leave the page. `TOUCH.menuOpen`, which `openMenu` calls
  for a menu opened over the main menu, arms the entry too, so Back on the
  class screen, the room screen, How to play or Controls returns to the
  main menu even before the first play (`frontend/tests/t30.mjs` checks it with a
  real `history.back()`, since a made-up `popstate` cannot tell). Back is
  not caught on the main menu itself; an entry left armed there (the
  menu's own Back button was used) takes one Back that does nothing. Each
  of fullscreen and the lock can be refused or missing, as on iPhone, and
  every refusal is caught.
- Under touch the game also pauses when fullscreen ends (Android's Back
  leaves fullscreen first and sends no `popstate`), when the page is hidden
  and when the window loses focus. Resume asks for fullscreen again. Desktop
  keeps its own rule, pausing when pointer lock is lost. A test that calls
  `exitFullscreen` in play therefore ends up paused.
- Plaques by touch. The layout gives `prompt` (the Inspect prompt, tapped to
  open; the first of four spots clear of buttons and HUD), `dpad` (in the
  stick area) and `close` (the card's box; a tap on the card closes it).
  `layoutProblems` checks all three. While a plaque is open, `classify`
  sends the D-pad arms as `T:fwd`, `T:back`, `T:left`, `T:right`, the buttons
  as usual, the card as `T:interact`, and nothing else. The D-pad replaces
  the stick in the SVG only then. `place()` sizes the prompt and the card.
- **The second prompt.** At the library's lectern the same box shows `TAP`
  and `Read the ledger`, and a tap on it is Interact, which opens the
  ledger (`zones.md`): `promptUp` holds at a plaque or at a lectern
  (`plaqueAt() || lecternAt()`), so the box takes the finger only while
  one of them shows. The test world's lectern shows `TAP Read the climbs`
  in the same box and the same way (`height.md`, "The ledger of climbs"; t77
  taps it on every device, and holds the finger past the guard); the screen
  it opens has the run ledger's press gate, and the touch Back gesture
  closes it. The box is `clamp(W * 0.3, 150, 240)` wide and the
  longer text is wider than that at 20 px (200 px on the smallest phone),
  so under touch the prompt is one line (`white-space: nowrap`, 8 px of
  padding each side) and the HUD fits its size to the box: from 20 px down
  a pixel at a time to 11 until nothing overflows, fitted again when the
  text or the box's width changes and only while it can be measured (it
  is not under the ledger, where the HUD is hidden). On the smallest phone
  `Read the ledger` is 16 px; `Inspect` keeps 20 px. The tap opens the
  ledger with that finger still down, and the browser sends the tap's
  click when the finger lifts, to whatever is under it then: the list, or
  high in the box the empty ledger's Back on the smallest phone. Time
  alone cannot stop it, since the finger may stay down past the ledger's
  350 ms guard, so the ledger also has a press gate (`score.md`): a click
  from a pointer is taken only when its press began on the ledger, and
  this one began on the prompt. A second tap is a press of its own and
  works as any (t35's slow taps).
- Settings are `OPT.tsize` (0.8 to 1.2), `OPT.topac` (0.2 to 1) and
  `OPT.tnotch`, saved under `o` in `dungeon-raze.v2` and set in the Controls
  menu. Menu text that differs by input uses `.kbonly` and `.touchonly`, or
  `.lk-mouse` and `.lk-touch` inline. On a phone on its side the class
  cards are one line that a thumb drags sideways (`zones.md`); it scrolls
  by the browser's own panning, since `TOUCH` takes pointers only in
  play. The Execute prompt and the class kit
  show the button names (ATTACK, HEAVY, TOOL, ABILITY) under touch, and How to
  play names the pause button. Button hover styles apply only where
  `(hover: hover)`, so a tap leaves nothing highlighted. The ABILITY
  button is drawn empty while focus is short of its cost, and for the
  Healer also while a guardian is out (`G.ward`), since it cannot be
  called again then (`player.md`).
- The Grove's ink blots (`#blots`, `grove.md`) are a canvas in the DOM before
  `#hud`, so they sit under every HUD block and under `#touch` (z-index 3):
  the controls are never covered. While it holds blots it follows the
  window's size (`innerWidth` by `innerHeight`, in device pixels at a ratio
  capped at 1.5, as the game's own canvas), so a turn of the phone resizes it
  and keeps each blot at its share of the screen (t39, phones). With none it
  is 0 by 0 and hidden, so a 3x phone pays for no full-screen layer.
- The Controls screen's Controller layout tab (`controller.md`) is for a
  pad. Under touch with no pad listed, the tabs and the layout pane are not
  shown and the screen is its Bindings pane, with the touch settings.
- The stick lands where the thumb does, but its origin is clamped so the stick
  body stays inside the stick area, clear of the health bars. Landing at an
  edge therefore starts with the stick already pushed.
- Under touch the HUD hides the heal and tool counts, because the Heal and
  Tool buttons show them, and the boss name plate is held inside the boss box.
  The Healer's `HIDDEN` mark (`#veilM`, `player.md`) sits inside the vitals
  box at the right of the focus bar's row, so it needs no box of its own
  (`frontend/shots/iphone-se-t36-hidden.png`).
- **The score box** (`L.score`, `SCORE_H` = 22 px high) holds `#score`
  (`score.md`), placed by `place()` like the other HUD boxes. It has two
  places. Where the boss box sits beside the vitals it is a row under them,
  `{ x: vitals.x, y: vitals.y + VITALS_H + g, w: vitals.w }`, and the stick
  area's `move.y0` starts `g` below it. Where the boss box is under the
  vitals (the nine smallest cases of t13's sweep: 498 by 280 and 516 by 290
  with 24 px side insets, 569 by 320 with the notch) there is no room for a
  row under it, so the score takes the row beside the vitals that the boss
  bar was too wide for, `{ x: vitals.x + vitals.w + g, y: vitals.y, w:
  pause.x - g - x }` (136 to 152 px wide), and `move.y0` is unchanged.
  `place()` gives `#score` the class `side` there. `layoutProblems` checks
  the box against the buttons, the prompt, the vitals, the map, pause, the
  boss box and the stick area, and the prompt's spots must clear it.
- **The Lava Tower's climb** (`height.md`) has no score and no boss bar, so `HUD_BOXES`
  puts `#climb`, the timer and the lava's distance in one row, in the `score` box, and
  `#climbMore`, the section, the best and the difference in three lines of 17 px, in the
  `boss` box. The longest is first and the shortest last (`order`, under touch only), as a
  landing's sign is drawn beside the lowest line: with the section last it ran under that
  line on three phones (`pixel-9`, `pixel-5`, `fold-7-cover`). t76 "the sign and the lines"
  reads it on every device, for the camera as a landing is begun at; a camera turned by hand
  can still bring a sign under a line. It asks the sections' signs alone: at the foot the
  doorway's own, "To the test world", still touches the section's line on those three
  phones and the lava's on `ipad-pro-13`. `place()` gives `#climb` the class `side` too, which makes its letters 14 px
  for the 136 px row. `refresh()` draws TOOL and ABILITY empty there (`noKit()`).
  t76 reads the longest texts against the buttons on every device and at 498 by 280.
- The co-op partner's bar (`#mateBar`, 4 px, 1 px under the vitals) ends
  before the gap `g` (6 px or more) under the vitals, so the score row
  clears it with no change of place; t33 checks it on every device.
- **The compact row.** Under touch `#score` is one row: the player's score
  (18 px), multiplier (18 px) and hit count, then in co-op the ally's score
  (`#ally`: `ALLY`, the number, dim, and its multiplier, 12 px), over the
  meter, a 3 px bar along the bottom of the box. `#ally` is `display:
  contents` and its parts take `order: 1`, so they are items of the row
  after the combo; the combo takes the room they leave, so they sit at the
  box's right. While `#ally` shows (`:has`) the score drops to 14 px and the
  ally to 11 px. The `SCORE` label and the next-tier line are hidden.
- `#combo` is `position: static` under touch, so the meter and the streak
  are placed in `#score`'s box and span all of it. A break therefore
  animates `.cr` and the meter, not `#combo`: a transform on `#combo` would
  make it their box for the 0.7 s. They come back to opaque as it ends, so
  `scoreHud` takes `show` off `#combo` then with its fade off, hiding it at
  once (`score.md`); with the fade they showed `×1 0 HITS` for 0.2 s.
- **What gives way.** When the row is short of room it gives way in this
  order until it fits: the hit count, then the ally's multiplier
  (`#allyM`), then the word `ALLY`. The player's score and multiplier and
  the ally's number always stay, except in the row beside the vitals
  (`.side`), where the hit count is always hidden and the ally's number
  gives way last, after the word: on those smallest sizes the partner's
  score may not show at big numbers. Each part that can give way sits in a
  `.gw` wrapper (`.gwh`, `.gwm`, `.gwa`, and `.gwv` round `#allyV`, a
  wrapper only in `.side`) that has no width of its own and at most its
  content's (`max-width: max-content`), takes only room left over, and
  hides its overflow behind a first item of nothing as tall as the row, so
  content wider than the wrapper wraps to a second line out of sight,
  whole, never cut. The leftover goes by grow: `.gwv` 10^9 (in `.side`),
  `.gwa` 10^6, `.gwm` 1,000 and the combo, which holds `.gwh`, 1, so each
  fills before the next has any. The order of giving way does not depend
  on where a part sits in the row. Spacing sits inside what gives way
  (margins, not `gap`), so a part that goes takes its space with it. At
  12,345,678 and ×128 for both players the row fits on the narrowest box
  (Moto G4, 166 px) with about 5 px spare in the fallback fonts, giving way
  as far as the word `ALLY`; beside the vitals (136 px) the ally's number
  goes too. On a box 210 px wide or more the row shows everything at
  12,345 beside 8,420 at ×8 and ×2 (t33's ally step).

## Tests

- Run `frontend/tests/t13.mjs` after any change to `touchLayout`. It runs on the plain
  desktop page: `SCRIPT=$PWD/frontend/tests/t13.mjs node frontend/test.mjs title`.
- Run `frontend/tests/t55.mjs` on every device after any change to the Jump bar:
  `JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t55.mjs`. Look at
  `frontend/shots/oneplus-13-jump-bar.png` and `frontend/shots/pixel-5-jump-bar.png`. t13 holds
  the bar's place on every size of its sweep, with no `JUMP` needed. `t19` also
  passes with `JUMP=1`; `t14` counts eight hexagons and is for `jump=0`.
- Run `frontend/tests/t14.mjs` on every device after any change to the touch controller,
  the touch HUD or menus on small screens:
  `node frontend/tests/touch-all.mjs frontend/tests/t14.mjs`. Touch steps send real touches, so
  they wait two animation frames before reading the result, compare positions
  with a tolerance, and read `TOUCH.owners` by iteration because the browser
  numbers pointers itself. Text from the template is compared with its
  whitespace collapsed (`replace(/\\s+/g, " ")` inside a step's string),
  since a formatter wraps the template's lines. The fullscreen step waits
  for a `fullscreenchange` with nothing left in fullscreen, not a fixed
  time: on the iPads the change in sometimes came late, after the exit had
  begun, and the change out after the old 200 ms wait, so the step failed
  now and then.
- Run `frontend/tests/t33.mjs` on every device after any change to the score box or
  the touch row: `node frontend/tests/touch-all.mjs frontend/tests/t33.mjs smoke`. Under touch
  its HUD steps check the block against `L.score`: 12,345,678 at ×128 inside
  the box with only the hit count given way, the hit count shown at 12,345
  and ×8, the meter along the box's bottom, the ally in the row (sample text
  in `#ally`, up to 12,345,678 at ×128 for both players: the order of what
  gives way, the row reading own first, nothing past the box's right edge),
  and, at 498 by 280 with 24 px insets, the row beside the vitals, solo and
  with the ally at the worst case. That step restores the size and insets
  in a `finally`. Another draws real frames through the end of a break and
  checks that nothing of the combo shows just after it. Look at `frontend/shots/<device>-t33-combo.png`.
- Run `frontend/tests/t35.mjs` on every device after any change to the prompt or
  the lectern: `node frontend/tests/touch-all.mjs frontend/tests/t35.mjs hub`. Its "it works
  on a controller and a phone" step checks under touch that the lectern's
  prompt reads `TAP Read the ledger` in one line inside `L.prompt`, and
  that a real tap on it opens the ledger with nothing picked: quick, in
  the box's middle and high in it, and held 420 ms high in it with no
  records (the ledger stays open) and with 12 (nothing picked, pinned or
  filtered, no flip to the run), each of the slow ones followed by a
  separate tap on a row, which picks it, and one on Back, which closes
  it; look at `frontend/shots/iphone-se-t35-lectern.png`.
- Run `frontend/tests/t15.mjs` on every device to look at the controls over the hall
  and over a fight. Open `frontend/shots/<device>-touch-hall.png` and
  `frontend/shots/<device>-touch-fight.png` and check them by eye.

## Known problems

- iPhones cannot run the file directly; they play at
  https://maxjlerman.github.io/dungeon-raze/.
- Touch was checked only in Chromium device emulation. Fullscreen, the
  orientation lock and the Back gesture in particular have not run on a real
  phone or on Safari. Nor has the Jump bar: whether a thumb finds it without
  looking, and whether the left thumb's run carries over as it should, are the
  owner's to judge on the phone.
- At button size 1.2 the Jump bar is 141 to 155 px long on Moto G4, iPhone SE
  and iPhone 16. The design asks 170 px at the default size; its 90 px floor
  over all sizes is met.
- A swipe to switch lock target picks the next target without regard to the
  direction of the swipe.
- The tap that opens the ledger from the lectern's prompt: in Chromium's
  emulation on the smallest phone, before the press gate, a tap held 420
  ms high in the prompt's box (past the 350 ms guard) sent its click to
  what lay under the finger: with no records it closed the ledger through
  its Back, and with 12 it picked the row there and flipped the phone to
  the run (t35's slow taps, seen failing then). How Safari and a real
  phone send that click is not known; the press gate drops any pointer's
  click whose press did not begin on the ledger, whatever its timing.
- The tier up's punch (the multiplier at 2.2 times) is larger than the
  22 px row for a moment and reaches past it, up into the gap under the
  vitals and down toward the stick area.
