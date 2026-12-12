# Controller layouts and a sound button

A project. Date: 2026-11-29.

## Intent

The controller has one layout today, with both attacks on the right shoulder
buttons, as in God of War. The owner also wants a layout with the attacks on
the face buttons, as in Jedi: Fallen Order and Jedi: Survivor, and a screen
that shows a drawn controller with what every button does under the layout in
use. A player picks the layout whose game they already know.

Two things the owner is planning shape both layouts now, though neither is
built here: a jump on Cross or A, and three or four more abilities on the
D-pad (1 to 4 on the keyboard). So both layouts leave Cross and the D-pad
empty.

The owner also asked for a button on the main menu that turns the sound on
and off.

## Goals

- The Controls screen has two tabs: **Bindings**, which is everything on it
  today, and **Controller layout**, which is new.
- Controller layout offers two layouts, **Shoulder attacks** and **Face
  attacks**, and a **Custom** box. Under them is a line drawing of a
  controller with a label beside each button saying what it does now.
- Picking a layout sets the controller bindings at once and the drawing
  follows.
- In both layouts Interact is on the attack button, Cross or A is empty and
  the D-pad is empty.
- A small sound button sits in the top right corner of the main menu.

## Non-goals

- The jump. It is its own design (`docs/notes/status.md`, backlog 7).
- The D-pad abilities and keys 1 to 4.
- Layouts for the keyboard or for touch. Neither changes.
- A third layout.
- A different drawing for an Xbox pad. One shape serves both families and
  only the button names change. A real Xbox pad has its left stick and D-pad
  the other way round; the owner saw this and let it stand.

## Anti-goals

- Picking a layout must not touch a keyboard binding or any setting.
- Looking at a layout must not lose a player's own bindings for good.
- A save from before this change must not come back in a state the player
  never chose that also matches no layout by accident of the old default.
- The drawing must never show something other than what the pad does now.

## The two layouts

Codes are the standard mapping, as in `PAD_BIND`.

| Action | Shoulder attacks | Face attacks |
| --- | --- | --- |
| Attack (`light`) | R1 / RB (`P:5`) | Square / X (`P:2`) |
| Interact (`interact`) | R1 / RB (`P:5`) | Square / X (`P:2`) |
| Heavy attack (`heavy`) | R2 / RT (`P:7`) | Triangle / Y (`P:3`) |
| Guard and parry (`guard`) | L1 / LB (`P:4`) | L1 / LB (`P:4`) |
| Class ability (`special`) | L2 / LT (`P:6`) | L2 / LT (`P:6`) |
| Flask (`heal`) | Square / X (`P:2`) | R1 / RB (`P:5`) |
| Class tool (`tool`) | Triangle / Y (`P:3`) | R2 / RT (`P:7`) |
| Dodge (`dodge`) | Circle / B (`P:1`) | Circle / B (`P:1`) |
| Sprint (`sprint`) | L3 (`P:10`) | L3 (`P:10`) |
| Lock on (`lock`) | R3 (`P:11`) | R3 (`P:11`) |
| Sound on or off (`mute`) | unbound | unbound |
| Nothing | Cross / A (`P:0`), D-pad | Cross / A (`P:0`), D-pad |

Shoulder attacks is the default for a new player. It is today's default with
Interact moved from Cross to R1.

## Approaches

The owner asked for the design to be written up without choosing between
ways of building it, so these three choices are mine.

**How a layout is held.**

- **A. A layout is a table of bindings, and the one in use is worked out by
  comparing (chosen).** Picking a layout copies its table into `PAD_BIND`.
  Which box is lit is found by comparing `PAD_BIND` with each table, and
  Custom is lit when neither matches. Nothing new says "which layout" in the
  save, so the drawing and the bindings cannot disagree.
- B. Save the layout's name and the player's changes on top of it. A later
  change to a layout would reach the players on it, but there are two
  sources of truth to keep in step, and every reader of `PAD_BIND` would
  have to go through the pair.
- C. Layouts as pictures only, with the bindings still set one at a time.
  It misses the point of a preset.

**How the controller is drawn.**

- **A. An inline SVG built in code from a small table of button positions
  (chosen).** It scales with the screen, takes the menu's colours and fonts,
  and the labels are text, so `padName` supplies them for either family.
- B. Positioned HTML boxes. Harder to scale as one piece on a phone.
- C. No drawing, a list in two columns. The owner allowed this if drawing
  was hard. It is not.

**Where the layouts live on the Controls screen.**

- **A. Two tabs inside the one `controls` screen (chosen).** No new game
  state, the Back button and the pad's B work as they do, and the Bindings
  tab is today's screen untouched.
- B. A new screen opened by a button on Controls. A second state, a second
  way back and a second entry in every list of menus, for no gain.

## Design

### Bindings

- `DEFAULT_PAD` becomes the Shoulder attacks table. The Face attacks table
  sits beside it. Both are plain data in `06_game.js`, which the co-op host
  copy holds, so nothing there may touch the screen.
- **Attack and Interact may share a button, and are the only pair that
  may.** Today `setPadBind` swaps: binding an action to a button gives the
  button's old holder the action's old button. That stays, with one
  exception: binding `light` to the button `interact` holds, or `interact`
  to the button `light` holds, moves nobody. While the two share a button
  they move as one whenever a swap is needed, so no other pair can come to
  share:
  - Another action takes the shared button: both go to that action's old
    button.
  - One of the two is bound to a button another action holds: its partner
    goes with it, and the other action gets the button the two left. Attack
    moved from R1 to Triangle takes Interact along and puts Class tool on
    R1.
  - One of the two is bound to a button nothing holds: it moves alone. This
    is how a player splits them.
  (The second and third cases are my call. Nothing is ever left unbound by a
  rebind and the Bindings list shows both rows change.)
- The game already reads the shared press correctly. In the hall, a free
  player at a plaque or the lectern has Interact read first and the press is
  taken, so no swing follows (`playerUpdate`, and `input.md`). Away from
  both, Interact is not read and the press attacks. In the plaque close-up
  Interact closes it, and `closeName` in `08_hud.js` already names another
  way out when Interact shares a button with a code key; neither layout
  does. The one cost, which the owner accepted, is that a pad player cannot
  swing while in reach of a plaque or the lectern.
- The keyboard keeps Interact on G. Touch is untouched.

### Saves

- **A save from before this change.** It holds Interact on `P:0`. If its
  controller bindings are exactly the old default (today's `DEFAULT_PAD`),
  it becomes Shoulder attacks. Any other old save is left as it is and shows
  as Custom, with the old bindings remembered as the custom set. The save
  gets a marker so this runs once: without one, a player who later puts
  Interact on Cross by hand would be moved again on the next load. (My
  call.)
- **The custom set is remembered.** When the bindings match neither layout
  they are also saved as the custom set. Picking a layout leaves the custom
  set alone, and picking Custom puts it back. Until a custom set exists the
  Custom box is dashed and cannot be picked. (My call. It is what keeps a
  look at a layout from costing a player their own bindings, since picking
  applies at once and the screen carries no warning.)
- **An action a save does not hold.** `loadOpt` gives it the default today.
  It should take the value from the layout the rest of the save matches,
  and the default only when it matches none. Nothing needs this yet; it
  keeps a Face attacks player on Face attacks when the jump arrives.
- **Reset to defaults** on the Bindings tab sets Shoulder attacks and
  forgets the custom set.

### The Controller layout tab

```
CONTROLS
Bindings   Controller layout
           -----------------
[ Shoulder attacks       ] [ Face attacks          ] [ Custom             ]
[ Strike with R1 and R2. ] [ Strike with □ and △.  ] [ Your own bindings. ]

     Class ability  L2 ----[__]          [__]---- R2  Heavy attack
   Guard and parry  L1 ---[____]        [____]--- R1  Attack · Interact
                             .-----------------.
                            /    +        (△)---\--- △  Class tool
   Empty, kept for  D-pad -/--- +++     (□) (○)--\-- ○  Dodge
   later abilities        |      +   ()  ()(✕)----|- ✕  Jump (not built yet)
                          |          |    | '-----|- □  Flask
 Move · press L3  Left    |    .-----'----'---.   |
       to sprint  stick --'---'               '---'-- Right stick  Look · press R3
                                                                   to lock on
[ Back ]
```

- The tabs are two buttons at the top of `#scr-controls`. The Bindings pane
  holds everything the screen has now, with its two lines of help. The
  screen opens on Bindings, as today. Back stays outside both panes.
- The layout in use is the filled box. Each layout's box has one line under
  its name, "Strike with R1 and R2." and "Strike with Square and Triangle.",
  with the buttons named for the pad family in use (RB and RT, X and Y). The
  boxes do not name the games the layouts come from: the owner removed "In
  the style of God of War" and "In the style of the Jedi games" from the
  mockup.
- **The drawing shows the live bindings.** Every bound action is labelled at
  its button, with the button's name from `padName` for `PAD.fam`, so
  Custom draws the player's own set. The left stick always says Move and the
  right stick Look, each with whatever is bound to its press. A button that
  is an attack (`light` or `heavy`) is drawn in the ember colour.
- A button with nothing bound has no label, with two exceptions that hold
  only while one of the two layouts is in use: Cross or A reads "Jump (not
  built yet)" and the D-pad reads "Empty, kept for later abilities", both in
  the dim colour. In Custom a bound D-pad direction is labelled like any
  button. How four D-pad directions, View or Create and the touchpad or
  Share are laid out when bound is left to the builder.
- There is no line of text under the drawing. The owner removed the one in
  the mockup ("Options pauses. Choosing a layout replaces your controller
  bindings; the keyboard is left alone."). Pause is not drawn.
- The screen re-draws when the pad family changes, as the bindings list
  does now (`PAD.famShown`).
- A controller can reach the tabs and the layout boxes with the menu focus,
  and A or Cross picks one.
- Under touch with no pad listed, the Bindings list is hidden today; the
  Controller layout tab is hidden with it. With a pad listed it shows. (My
  call.)
- The drawing must be readable on the smallest phone in `frontend/tests/devices.mjs`
  with a pad attached, in landscape. The screen may scroll.

Geometry of the drawing the owner approved, as SVG in a `viewBox` of
`-40 84 980 304`. The builder may adjust it; this is the shape to keep.

```
body    M345 150C380 140 520 140 555 150C600 160 625 250 630 320C633 365 590 380
        570 340C555 310 540 295 510 295L390 295C360 295 345 310 330 340C310 380
        267 365 270 320C275 250 300 160 345 150Z
L2, R2  rect 54x24 rx 8 at (338,100) and (508,100)
L1, R1  rect 70x14 rx 7 at (330,128) and (500,128)
D-pad   rect 14x46 at (348,182) and rect 46x14 at (332,198)
sticks  circle r 20 at (405,258) and (495,258), an inner ring r 12
face    circle r 11: top (545,181), right (569,205), bottom (545,229),
        left (521,205), each with its glyph inside
centre  touchpad outline 60x34 at (420,158), two small pills beside it
labels  left column ends at x 232, right column starts at x 668; a thin
        leader runs level from each button to its label, and the bottom-left
        face button and the sticks drop first and then run level
```

The mockup itself is `.superpowers/brainstorm/12676-1795982468/content/controller-presets-v3.html`
on the owner's machine, and the sound button is the Medium size in `sound-button-v5.html`
beside it. That folder is not committed.

### The sound button

- A small button in the top right corner of the main menu, inside the safe
  area on a phone: a speaker drawn in SVG and the words "Sound on", or the
  speaker struck through and "Sound off". The four menu buttons do not move.
  The owner picked the size from three: 18px text in the body font, a
  speaker 1.25 times the text height, padding of 7px by 14px, and the menu
  buttons' own border and colour. It sits 18px from the top and 20px from
  the right. It must stay clear of the title on the smallest phone in
  `frontend/tests/devices.mjs`, and under touch it needs a 44px target.
- It does what M and a pad's mute binding do. All three flip one saved
  setting, a new `OPT.sound`, and the button always shows it. Today the
  setting is lost on reload. (Saving it is my call.)
- It is on the main menu only, as the owner asked. The pause screen does not
  get one: its top right corner holds the minimap, which stays shown under
  pause. M and a pad's mute binding still work in play.
- A controller reaches it by pressing up from the top row. The screen still
  opens on Play solo.
- `SFX.init` sets the volume to full whatever `on` is, so a mute chosen
  before the first click or key is undone when audio starts. With a saved
  mute that happens on every visit, so `init` must respect it.
- `04_audio.js` is in the co-op host copy. The button and the save belong in
  the menu code, not there.

## Constraints

- Read first: `docs/notes/input.md`, `controller.md`, `zones.md` (the main
  menu and the screens), `touch.md` (the Controls screen under touch) and
  `hidden-classes.md` (the plaques; never commit a plain plaque code).
- Everything is generated in code or inlined. No image files.
- `06_game.js` and `04_audio.js` load in Node and in a Worker.
- One function scope across `frontend/src/`: a name is declared once.
- Tests to run and extend: `t16` (pad bindings and menus; it holds the
  default table), `t17` (a phone with a pad, with shots of the Controls
  screen), `t18` (Interact, the plaques and the lectern; it too holds
  Interact's old default), and for the main menu `t9`, `t30`, `t35`. New checks: each layout applies
  its table; the pair shares, moves as one in a swap, splits onto an empty
  button, and no other pair can share; an old default save
  becomes Shoulder attacks and any other old save becomes Custom; Custom
  comes back after a layout is picked; at a plaque the attack button
  inspects and does not swing; the sound setting survives a reload and
  audio starting. Screenshots of the new tab for both families, of Custom,
  on a phone with a pad, and of the main menu with the sound button.
- Notes to update in the same commit as the code: `input.md`,
  `controller.md`, `zones.md`, and backlog 7 in `status.md` (Cross is now
  kept free for the jump on a pad, and Interact is on the attack button).

## Left to the builder

- The names of the new tables, functions, elements and the save's fields.
- The exact look of the tabs, the layout boxes and the speaker, within the
  menu's existing style.
- How the drawing lays out buttons that are bound only in Custom.
- How the commits are split. The sound button does not depend on the rest.
