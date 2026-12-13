# Rank portals: six portals on the hall's wall, a dungeon picked at the question

## Intent

The rank rooms (`docs/superpowers/specs/2026-11-29-gate-rooms-design.md`,
project 1) turned the six portal frames on the hall's north wall into six
corridors, each to a small room of four arches. The owner does not like
them: small rooms hung off an already small wall of portals.

The hall goes back to one portal per rank, E to S, along its north wall. A
portal stands for its rank, not for one dungeon. Stepping into an open one
opens the question as today, but the question is now a menu: the rank's
dungeons, Random, and Stay out.

This is groundwork. Later, with a live service and a bigger base world,
rank portals will be dotted around at random and each will send the player
into a random dungeon of its rank, without saying which. The menu is the
layer that can be switched off for that, leaving the random pick. For now
the player chooses, or picks Random.

## Goals

- Six portals on the hall's north wall, one per rank, E to S, rebuilt from
  the layout the hall had before the rank rooms (`d02848c`, `hubPortals` in
  `src/03b_hub.js`: `x = 11.5 - i * 4.6`, `z = 16`, `yaw = PI`). The
  corridors, rank rooms, their mouths and their dressing are removed. The
  library, the plaques, the dummy, the books, block floors and everything
  else built since stay.
- A portal is `{ x, z, yaw, rank, open }`. It has no `gate`. `open` is
  `rankOpen(rank, coop)`, so the rules of opening are unchanged: E always,
  a higher rank once any gate of the rank below is cleared and the rank has
  a live gate; in co-op only E. A sealed portal is bricked up, dark behind
  and solid, as a sealed frame and a sealed arch were.
- The question is a menu titled with the rank ("E-rank gate", from
  `GRADES[rank].name`):
  - a list of every gate of the rank (`rankGates(rank)`, in `GATES` order),
    each row its name. A gate that cannot be entered from this page
    (`!archOpen(def, coop)`) is shown, greyed and marked "Sealed", and
    cannot be picked or focused (owner's choice: shown, not hidden);
  - Random, which picks uniformly among the rank's gates open on this page;
  - Stay out, which works exactly as today.
- The list scrolls, built for six or more gates a rank (owner's plan):
  with the mouse wheel, by dragging with the mouse, by dragging with a
  finger, and on a controller by moving through the rows, the focused row
  kept in view. Random and Stay out sit outside the scrolling list, always
  in view.
- A drag counts as a pick only if the pointer barely moved; a drag that
  scrolls picks nothing.
- Everything else about the question is unchanged: it opens on stepping
  into an open portal while the state is `"play"`, ignores answers inside
  `ENTER_GUARD`, Stay out throws the player out of the portal with the free
  dodge and sets `G.askOff`, Escape and the touch Back and the pad's B are
  Stay out, and `resetRun` clears it.
- Once inside, the dungeon is named as today (the banner "THE CAVE ·
  E-RANK"), whether it was picked or Random (owner's choice). Records, the
  ledger and the library are unchanged: a run is recorded under its gate.
- **The switch.** `HUB_OPT.pick` (core, in `03b_hub.js`, default `true`).
  With it `false` there is no list: the question is the old two buttons,
  "Enter E-rank gate?", Enter / Stay out, and Enter goes to Random's pick.
  The dev menu has a toggle for it (not saved). The published page always
  has it `true`.
- Leaving a dungeon puts the player 3.5 m in front of the portal of the
  rank of the gate they left (`gateDef(fromGate).rank`), facing out of it,
  when that portal is open in this hall; else at the start, as today.
- A library shelf's rank letter is sealed while its rank's portal is not
  open (today it reads the rank's mouth).
- Co-op: the host's page asks with the menu, built for co-op (only gates
  built for two are open, which today is the Cave alone). A page that does
  not ask (`NET.asks()` false) sends `NET.onPortal(gid)` with Random's pick
  among the rank's gates open for two, which today is always the Cave. The
  wire is unchanged: it carries a gate id.

## Non-goals

- Scattered portals, a bigger base world, a live service, or hiding which
  dungeon was entered.
- New dungeons, or placeholder entries in `GATES` to reach six a rank. Tests
  add entries for the length of a test only.
- Any change to ranks, `rankOpen`'s rules, records, the ledger, the
  library's books, or the dungeons themselves.
- The sewer or the Grove for two.

## Anti-goals

- The hall looks cramped or cluttered again: the six frames must sit on
  the wall as cleanly as they did before the rooms.
- A drag to scroll, or a press made before the menu appeared, sends the
  player into a dungeon.
- A sealed dungeon can be entered from the menu, by any input, on any page.
- Random can land on a gate not built (the cave stand-in `newRun` gives an
  unbuilt gate).
- Any seeded world's hash changes (t22): the cave, sewer and Grove must
  come out identical. Random uses `Math.random`, never a world's seeded
  draws.
- The switch or its toggle leaks into a release build, or core names
  anything declared in `frontend/src/dev/`.

## Constraints

- `03b_hub.js` and `06_game.js` are in the co-op host copy (files `01` to
  `04` and `06`): no DOM there. The menu lives in `09_main.js` and the
  template; `gateAsk` and `gateAnswer` stay DOM-free.
- `genHub` keeps returning every field `genWorld` returns. `mouths` goes
  away; nothing outside the hall may read it after this.
- Every rule of `CLAUDE.md` holds: notes updated in the same commit as the
  code, `resetRun` clears new per-run state, input through `held`/`hit` in
  game code, touch positions from `touchLayout`, one declaration per name
  across `frontend/src/`.
- Work on a branch, `feat/rank-portals`, finished with a PR.

## Approaches

The hall: a hand-port, not a `git revert`. The rank rooms came in four
commits on 2026-11-29 (`082e670`, `7e64d86`, `5d7d7da`, `161341a`) and
about ten since build on them (the Grove's D arch, block floors, the move
to `frontend/`); `03b_hub.js` grew from 857 lines to 1402. The six frames
are rebuilt into today's file and the rooms taken out.

The menu: on the existing HTML screen (`scr-enter`), not drawn on the
canvas. HTML gets wheel and finger scrolling for free, and the pad's
focus list, touch Back and keyboard already work on HTML screens; only a
mouse drag needs its own handler.

What a portal stands for (the one real choice):

- **(a)** A portal keeps a `gate`, its rank's first open gate, and the menu
  overrides it. Least churn, but the stand-in gate is wrong for the future
  scattered random portals.
- **(b)** A portal stands for a rank only; the dungeon is chosen at the
  question (list, Random or the switch), and the return point, labels,
  shelves and co-op go by rank.

**Picked: (b)** (owner), because the scattered random portals are the
reason for this change.

## The design in more detail

- `G.ask` becomes `{ rank, yaw }`. `gateAsk(q)` sets it from the portal.
- `gateAnswer(choice)`: `choice` is a gate id, `"random"`, or `false` for
  Stay out (keep `true` meaning Random so `DF.gateAnswer(true)` in tests
  still enters, unless the builder finds it clearer to change every
  caller). A gate id that is not of the asked rank or not `archOpen` on
  this page is refused (nothing happens, the question stays). Random and
  `true` pick with `gatePick(rank, coop)` (a new DOM-free helper beside
  `rankOpen`), which returns a random open gate id or `null` (Random is then
  unavailable; only a test that edits `GATES` can make that happen). The
  host copy's portal check may call it: its `onPortal` does nothing.
- The trip is `startTrans(gid)` or, in a co-op run, `NET.onPortal(gid)`,
  as today.
- `enterAnswer` in `09_main.js` takes the same `choice`. The guard applies
  to every answer.
- The keyboard: focus starts on the first open row, as the pad's does, so
  Enter never answers with nothing focused. Enter answers with the focused button (a row, Random or
  Stay out), Escape is Stay out; arrow keys move between the rows as the
  pad does.
- The pad: the rows are buttons in the focus list; sealed rows are disabled
  and skipped. The first focus (`data-padfirst`) is the first open row.
  Focus moving onto a row scrolls it into view (`block: "nearest"`).
- The list's height: as many rows as fit the screen, with a part of the
  next row showing when there are more, so it reads as scrollable. It must
  work on every device of `frontend/tests/devices.mjs`, landscape phones
  included.

## Tests and notes

Every test that walks into an arch, reads `portals`, `mouths`,
`hubArches`, `hubMouths`, `btnEnter` or `gateAnswer` changes with this:
t8, t9, t18, t25, t26, t27, t28, t29, t35, t43, coop-host and coop-e2e.
Run the scripts `zones.md`'s row in `CLAUDE.md` names (t8, t9, t22, t30,
t34, t35, t43), and t13 to t17 and t19 for the menu on touch and pad, the
co-op ones, and t26-build. New checks, at least:

- the six portals stand on the north wall, E to S, sealed and open as
  `rankOpen` says, solo and co-op;
- the menu lists the rank's gates in order, sealed ones greyed and not
  pickable by click, keyboard, pad or `gateAnswer`;
- Random lands only on open gates (many draws), and with the switch off
  the two-button question goes to a random open gate;
- with gates added for the test, the list scrolls by wheel, mouse drag,
  finger drag (`DEVICE=`) and pad; a drag picks nothing;
- returning from the cave, the sewer and the Grove lands in front of E's
  and D's portals;
- a co-op friend's page stepping into E sends `NET.onPortal("cave")`
  and is refused as today ("Only the host can open a gate.");
- screenshots: the hall's wall of six, the menu on a desktop and on a
  landscape phone with a long list, the switch-off question.

Notes to update in the same commits: `zones.md` (gates, arches, the rank
rooms, labels, a gate asks first, the recipe for adding a gate, tests,
known problems), `rendering.md` (the arch light and rank-room dressing),
`world.md`, `coop.md` (the portal's pick), `dev-menu.md` (the toggle),
`controller.md` and `touch.md` (the list), `status.md`, the README's test
table, and `CLAUDE.md`'s "Built" paragraph (a change of status). The
gate-rooms design gets a line saying its rank rooms were replaced by this
design.

## Left to the builder

- The frames' exact positions if the old ones no longer sit well with what
  the hall has gained since (library door, plaques, block floors), and how
  the arch light is limited now that the rooms are gone.
- What becomes of `HUB_OPT.sealedNames`, `hubReach`, `ARCH_LIGHT`,
  `RANK_TRIM` and the rest of the rooms' code: removed where it has no use
  left.
- The menu's look, row height, the drag threshold, and the order of the
  commits.
- How tests add gates for the length of a test (`GATES` and `GATE_BY_ID`
  must both see them, and both must be put back).
