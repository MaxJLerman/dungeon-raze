# The Healer in co-op (stage 2)

Design agreed with the owner on 2026-11-29. It finishes the Healer of
`docs/superpowers/specs/2026-11-29-healer-design.md` (stage 1, read it first:
this document only says what changes online). Read `CLAUDE.md` for the
conventions, then `docs/notes/coop.md` (above all the pieces, `NET`, the host's
placeholder and the target swap, the wire, the client, both scores),
`player.md` (the Healer), `enemies.md` (Stillness, `unseen`), `score.md` (the
guardian's hit and kill) and `rendering.md` (the sphere, the guardian, the
hidden look).

The branch is `feat/healer-coop`, stacked on `feat/healer` (PR #45). Its pull
request targets `feat/healer`.

## Why

Stage 1 built the whole class for one player and kept it out of co-op
(`offline: true`; the room screen plays the Assassin in its place). The owner
asked for a healer that heals "themselves or people around them", and that
works "in both multiplayer and single player". The part that only means
anything with two is healing the partner: "if your co-op player is almost
dead, then the healer class should be able to bring them to full health
eventually, or right away". Stage 2 makes the Healer a class you can take
into a room, with all its parts working for two.

Stage 1 has not yet been played by the owner. Their playtest may change
numbers; it should not change anything here, which is how the parts travel
between the pages and the host.

## Goals

1. **The Healer plays online.** It is pickable on the room screen and from
   the pause menu mid-run, like the five other base classes.
2. **Mend reaches the partner.** A Mend lands on the healer and on the other
   player if they are within `HEALER.mendR` (6 m), alive. A partner under a
   quarter of their full health when it arrives is healed to full over the
   same 4 seconds. Never on the healer itself.
3. **Stillness works against the host's enemies.** A hidden healer is not
   seen, heard or hunted by the host's enemies, which turn to the partner.
   An enemy that walks into the healer finds them, as in single player.
4. **The guardian's hits count.** They go to the host as the player's own
   hits do, and its first strike cancels the swing on the host.
5. **The guardian guards whoever is near the healer (owner's choice).** Its
   first strike takes any swing that starts within `HEALER.firstR` (4 m) of
   the healer, whoever the swing is aimed at, which is what the stage 1 code
   already does (`wardFirst` does not ask who an enemy is aiming at). A
   partner fighting at the healer's side is covered; one out of reach is not.
6. **The partner sees the Healer as the healer's own page does,** within
   what the wire carries: the mace and book, the force field, the shimmer
   while hidden, the guardian at its shoulder, the Mend landing.

## Non-goals

- **A revive, or Mend on a dead partner.** The owner said no revive. A Mend
  that reaches a dead player does nothing.
- **The guardian guarding a partner out of its reach,** or knowing whom a
  swing is aimed at. The owner chose reach over target (option 2 of 3).
  Enemies' targets are not added to the snapshot.
- **The guardian's dash on the partner's page.** The partner sees it at the
  healer's shoulder while it is out, not flying out to strike. A strike shows
  there only as the enemy's health dropping, as every hit of the other
  player does today.
- Changing any stage 1 number, the solo Healer, the other classes, the
  Warden for two, or which grades co-op reaches (E only; D stays sealed).
- The hidden classes in co-op. They stay offline.

## Anti-goals

- **Anything that changes single player.** With `NET` null every stage 1
  test, t36 included, passes unchanged but for the room screen's lines.
- **A hidden healer that freezes the fight.** Enemies that lose the healer
  go for the partner, or search as in single player when there is none.
- **A healer that can heal or hide on the host's say-so only.** Each page
  still owns its own player completely: health, the Mend on it, its veil.
  The host only passes things on and runs enemies.
- **Anything that breaks the host copy:** files `^0[1-6]` load in Node and a
  Worker. No DOM there.

## Constraints

- Every rule of `CLAUDE.md` holds, above all: all damage to enemies goes
  through `hitEnemy`; every new way of hitting skips falling, hidden and
  aloft enemies and respects `safe` and the dummy; `NET` is read only in the
  places `coop.md` lists (a new place is added to that list).
- `COOP_V` goes from 5 to 6: the wire changes (below). `COOP_BUILD` changes
  by itself.
- `HEALER` stays the one table for the class's numbers. One is added:
  `mendLow: 0.25`, the share of full health under which a partner's Mend
  heals to full.

## Approaches

The owner chose between these on 2026-11-29.

1. **The healer's page runs the guardian and proposes its hits (chosen).**
   The guardian stays the stage 1 code on the healer's page, striking the
   page's puppets. Each strike goes through `hitEnemy` into `NET.onHit` as a
   proposed hit carrying the guardian's flags, and the host applies it, the
   first strike's cancel included. It protects the healer reliably, since a
   page judges enemy swings on its own player and can drop the cancelled one
   at once. It protects the partner when the cancel reaches the host before
   the swing lands for them: about 100 ms of drawing delay plus the
   connection, against swings that mostly take longer to land. Score,
   drawing and targeting stay on the page; single player is untouched.
2. **The host runs a guardian for each healer.** It would see a wind-up the
   step it begins and cancel it with no delay, for both players. But the
   host does not know the healer's lock, sees the healer late, and would
   have to send every strike and dash back to the page for the meter and the
   drawing; the guardian would become two pieces of code. Rejected as a
   large rebuild for an edge that only matters on a slow connection, under a
   first strike that comes once every 2.5 s.
3. (On who the guardian guards, the owner also weighed **only the healer**,
   which needs each enemy's target on the wire, and **the partner anywhere
   within 6 m**, which makes it much stronger and needs retuning. They chose
   reach, goal 5.)

## The design

### The wire (`06c`)

- **Player states:** `"mend"` is appended to `COOP_PS` (at the end, so no
  index moves). Without it the read of a Mend travels as `"free"`.
- **The client state's flags** (offset 18): bit 5 (32) the veil, bit 6 (64)
  the guardian out. **The snapshot player record's flags** (offset 14): bit 6
  (64) the veil, bit 7 (128) the guardian out. Both encoders read `p.veil`
  and `G.ward` (or a flag the page copies, `p.wardOut`) as the score is read,
  0 for a player without them. Both decoders give `veil` and `ward`.
- **A hit's flags** gain 4 (`o.ward`) and 8 (`o.cancel`), beside 1 heavy and 2
  dot.
- **A hit's knock:** the `hit` request gains a last field, `o.knock` (0 for
  none), and `ASK.hit` passes a finite one from 0 to 20 into `hitEnemy`. The
  book slam's shove (`knock` 16, a stage 1 note) is lost online without it,
  since the host moves the enemies. Every other hit sends 0 and keeps the
  default knock.
- **Mend:** a client event `["mend", seq]` (this page's healer has landed a
  Mend), and a host event `["mended", t, from, pids]` (the pids it reached,
  the healer included, so both pages can draw it), world-bound like `shot`.
- **A guardian kill:** the host's `kill` event gains a last field, 1 when the
  killing hit was the guardian's (`e.wardKill` on the host), else 0. The page
  cannot tell from its own guess: the host's kill may come from a hit the
  page guessed would not kill.
- **Found:** a host event `["found", pid, t]`, sent to that player alone when
  the host's touch rule finds its hidden proxy (below).

### Mend (`06_game.js`, `06d`, `07c`)

- The healer's page lands its own Mend on itself at once, exactly as in
  single player, and sends `mend`.
- The host takes `mend` only from a proxy that is there and alive and of the
  Healer's class. It reaches every other proxy that is there, alive, not
  away and within `HEALER.mendR` of the healer's proxy, as each last said
  where it was, and sends `mended` to every player there. The host judges
  the range because it is the one place that holds both positions without
  either page's delay on the other.
- A page that gets `mended` with its own pid in `pids`, from another player,
  and is alive, calls `mendLand(G.player, G.player.hp < HEALER.mendLow *
  G.player.maxHp)`. The cut on damage taken comes with it, since
  `hurtPlayer` reads `p.mend`. Its own pid as `from` is ignored (already
  landed). For each other pid it draws the Mend landing on that mate.
- `mendStep` never lowers health (a stage 1 note): today `Math.min(t.maxHp,
  t.hp + ...)` would pull a health above `maxHp` down to it. It takes the
  larger of the health now and that result.

### Stillness (`06_game.js`, `06b`, `06d`, `07c`)

- The page sends its veil in every state. The host's `recv` copies it onto
  the proxy as `px.veil`.
- **`unseen(e)` takes the player it asks about.** It becomes `unseen(e, p =
  G.player)`. Inside an enemy's step on the host, `as(px, fn)` already points
  `G.player` at the enemy's target, so the existing callers ask the right
  player. Every host caller outside a step (the hit's turn, `pick`) passes
  the proxy.
- **`pick`** passes over a veiled proxy for an enemy that is not a boss and
  not in a boss's fight (the same exceptions as `unseen`): it goes for the
  other player if there is one, else keeps its target, which it cannot see,
  and searches as in single player.
- **The hit's turn** in `ASK.hit` ("a hit from a player it can see turns it
  on them") does not turn an enemy on a veiled proposer for a guardian, dot
  or foe hit, the rule stage 1's `noticeHit` keeps (`told`).
- **Found by touch.** The page judges touch on its own player: each step, a
  puppet that is not hidden or aloft within `e.r + p.r + HEALER.touch` of a
  veiled healer unveils them, as the host's own touch rule does in
  `enemyUpdate`, so the healer is shown at once on its own screen. The
  host's touch rule still runs on proxies and is the one that counts, since
  the host's enemies are where they really are and the page's puppets are
  drawn about 100 ms late. When it finds a hidden proxy it sends `found` to
  that player, whose page unveils itself (the page still owns its veil: it
  takes the news as it takes a kill), and the proxy stays found (its veil
  bit ignored) until a state arrives with the veil off, so a state sent
  before the page caught up does not hide the healer again. After that the
  usual 1.5 s of stillness hides them again.

### The guardian (`06_game.js`, `06d`, `07c`)

- `wardUpdate`, `wardTarget` and `wardFirst` run on the page unchanged,
  against its puppets. `wardFirst` keeps the healer's own hold for `hold`
  (a hold on the partner is not a first strike).
- `coopHit` sends `o.ward` and `o.cancel` in the hit's flags.
- **The page's guess of a cancel:** when the hit cancels a puppet in its
  wind-up, the page drops that swing (the swing's `an` as the page saw it):
  its own swing judging never lands it on this player, and the puppet is not
  drawn finishing it, until a snapshot shows another swing or the guess
  times out as hit guesses do.
- **The host's cancel:** `ASK.hit` passes `ward` and `cancel` into
  `hitEnemy`. The host cancels (stage 1's `e.plan = null; e.cd = max(e.cd,
  HEALER.cancelCD)`, the enemy out of its swing) when the enemy is in the
  wind-up or in the act of the same swing the page saw (`seenAn`): the act
  is still undecided on the host, since pages judge swings on their own
  players. Never a boss, as in single player. `hitReact` never cancels an
  act, so the act case needs its own code before `hitEnemy`, as the existing
  favour to the attacker in `ASK.hit` has. A cancel that reaches the host in
  the act protects only the healer: the partner's page has already judged
  that act on its own player at its drawn time. The tests expect that.
- **A guardian kill pays as in single player:** no kill bonus, no focus,
  no tool charge, counted in `kills`, whether the page guessed the kill or
  the host's `kill` event told it (its ward field). Today the bonus is held
  back only by `e.foeT === G.t`, which a kill arriving steps later misses,
  and `e.wardKill` is set only on the single-player path, after
  `NET.onHit` has returned; both need the co-op case.
- The guardian's life steal and every other effect on the healer happen on
  the healer's page only. On the host a proposed hit changes no proxy's
  health: `hitEnemy` with `o.ward` steals into `G.player`, which inside
  `as(px)` is the proxy, so the steal (the mace's too) is skipped for a hit
  with `o.pre`.

### Classes and records (`06_game.js`, `06d`, `07c`, `08e`)

- The Healer loses `offline: true`. Nothing else is offline, so
  `classOnline` loses its `offline` test. The room screen's shared line ("The
  X cannot play online yet, so you play the Y", `coopSubText`) stays: the
  hidden classes still reach it (t29 checks it with the Enforcer). The
  Healer just no longer does.
- A cleared run for two as the Healer is recorded and keeps its own best
  (`gate|healer|2`) with nothing new: records already key by class and the
  number of players.

### Drawing (`05`, `07`, `07c`)

- The mate is drawn as a Healer from its class as any mate is. Its
  force field shows while its state is `"guard"`, its read while `"mend"`,
  the shimmer (not nothing) while its veil bit is set, and the guardian at
  its right shoulder while its guardian bit is set. The partner still sees a
  hidden healer: only enemies are fooled.
- A `mended` event draws `drawMendFx`'s landing on each mate it names.

## Tests

- A Node test for the host (beside `coop-host`, with two scripted players):
  `mend` reaches a partner in range, not one out of range, dead or away, and
  only from a Healer; `mended` names the right pids. A veiled proxy is
  passed over by `pick` and by the hit's turn, never by a boss; the touch
  sends `found` and latches; a guardian's killing hit sends the kill's ward
  field, a player's does not; a ward hit on the host changes no proxy's
  health. A ward hit with the cancel stops a wind-up and an act of the swing
  seen, not another swing's act, never a boss.
- `coop-wire`: the new state, the four flag bits both ways, the hit's two
  flags, `mend` and `mended`, a player without them reading 0.
- Page tests: a partner under a quarter healed to full over 4 s, one over a
  quarter by a third, none when dead; the cancelled swing is not landed on
  the healer; the guardian kill pays no bonus through the `kill` event; the
  room screen offers the Healer (t36's offline checks turned round); t29's
  offline classes.
- Every stage 1 test passes, and the other co-op tests (`coop-host`,
  `coop-warden`, `coop-caves`, `t27`, `t28`, `t29`) pass with `COOP_V` 6.

## Notes to update

`coop.md` (the wire, the new events, the new reading of `NET`, the Healer
no longer offline, `unseen` with a player, the touch latch, the cancel from
the act), `player.md` (Mend on a partner, `mendLow`), `enemies.md` (`unseen`
takes a player; `pick` passes over a veiled proxy), `score.md` (a guardian
kill through the `kill` event), `rendering.md` (the mate as a Healer),
`status.md`, and `CLAUDE.md`'s "the Healer, solo only so far" and its
Decisions line, which say co-op is built.

## Left to the builder

- Every number other than those above.
- How the page drops a cancelled swing, within the rule above.
- How the guardian's out-ness reaches the encoder (`G.ward` or a copy on the
  player).
- Names of new functions and fields.
- Whether the host test is a new file or part of `coop-host`.
