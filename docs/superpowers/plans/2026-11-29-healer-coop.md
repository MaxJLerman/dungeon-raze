# The Healer in co-op (stage 2): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Healer plays online: Mend reaches the partner (to full when
they are under a quarter), Stillness hides the healer from the host's
enemies, the guardian's hits and first-strike cancels count on the host, and
the partner sees all of it.

**Architecture:** Each page still owns its player. The healer's page runs the
stage 1 guardian, Mend and Stillness unchanged and tells the host through the
existing wire: two flag bits in the state, two in a hit's flags plus a knock,
and three new events (`mend`, `mended`, `found`). The host copies the veil
onto the proxy, makes `pick`, the hit's turn and `unseen` respect it, applies
the guardian's flags in `ASK.hit`, judges a Mend's range and relays it, and
marks a guardian kill in its `kill` event.

**Tech Stack:** Plain JavaScript concatenated into one scope by
`node frontend/build.mjs`. Host tests in Node (`frontend/tests/lib/coop.mjs`), page tests in
headless Chromium through `frontend/test.mjs` with `DF.coopSolo` (the dev build's fake
link, `frontend/src/dev/20_lagdial.js`).

**Spec:** `docs/superpowers/specs/2026-11-29-healer-coop-design.md`. Read it
first, and the stage 1 spec it builds on
(`docs/superpowers/specs/2026-11-29-healer-design.md`). This plan does not
repeat their reasons.

## Global Constraints

- Branch `feat/healer-coop`, stacked on `feat/healer`. Commit to it; do not
  push unless asked. No `Co-Authored-By` or `Claude-Session` trailers.
- Read the notes of every system before touching it (`CLAUDE.md`'s table).
  `docs/notes/coop.md` for every task. Update the notes in the same commit
  as the code.
- `node frontend/build.mjs` after every source change. Declare each name once across
  `frontend/src/`. No imports, dependencies or assets.
- Files `^0[1-6]` are the host copy: no DOM, no `window`.
  `node frontend/tests/t26-build.mjs` passes after every task.
- `COOP_V` is 6. Each place core newly reads `NET` is added to `coop.md`'s
  list of them in the same commit.
- With `NET` null nothing changes: `SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs
  smoke` passes after every task, with only the online steps of Task 1
  turned round.
- Each page owns its own player. The host never sets a player's health,
  Mend or veil; it only passes news on.
- One new number: `HEALER.mendLow: 0.25`. Others are the stage 1 table's:
  `mendR` 6, `mendT` 4, `mendShare` 1/3, `firstR` 4, `firstCD` 2.5,
  `cancelCD` 2.5, `touch` 0.15, `stillT` 1.5.
- A hit's flags: 1 heavy, 2 dot, 4 ward, 8 cancel. State flags (offset 18):
  1 sprint, tier in bits 1 to 4, 32 veil, 64 guardian out. Snapshot player
  flags (offset 14): 1 sprint, 2 away, tier in bits 2 to 5, 64 veil, 128
  guardian out.
- Events: client `["mend", seq]`; host `["mended", t, from, pids]`,
  `["found", pid, t]`, and `["kill", eid, pid, t, ward]` with `ward` 1 or 0.

## Review Focus

1. **Both players are Healers.** Each Mend reaches the other and each
   guardian strikes on its own page; nothing assumes one healer per room.
   (Task 3 test "two healers mend each other".)
2. **A Mend while the partner is away, not there yet (a world swap), or
   dead.** Nothing reaches them, and the healer still gets their own heal.
   (Task 3 host test.)
3. **A spoofed or stale request.** A `mend` from a proxy that is not a
   Healer, a hit with knock `1e9` or `NaN`, flags on a dead enemy. Each is
   ignored or held to range and the host keeps running. (Tasks 2 and 3.)
4. **The healer hides, the only other player is dead.** Enemies do not
   keep hunting the corpse or freeze: they lose the healer and search, as
   in single player. (Task 4 host test.)
5. **A cancel that arrives after the swing moved on to another one.** The
   new swing is not cancelled. (Task 2 host test, the act of another `an`.)

---

### Task 1: The wire, and the Healer online

**Notes:** `coop.md`, `player.md`, `zones.md` (the room screen's class line).

**Files:**
- Modify: `frontend/src/06c_coopwire.js` (`COOP_V`, `COOP_PS`, `coopStateEncode`,
  `coopStateDecode`, `coopSnapEncode`, `coopSnapDecode`)
- Modify: `frontend/src/06_game.js` (`CLASSES.healer`, `classOnline`)
- Modify: `frontend/src/06d_coophost.js` (the state branch of `recv`)
- Modify: `frontend/src/07c_coopclient.js` (`coopFrame` before it sends the state,
  `coopMate`)
- Test: `frontend/tests/coop-wire.mjs`, `frontend/tests/t36.mjs`

**Interfaces:**
- Produces: `p.wardOut` (boolean, the page sets `G.player.wardOut = !!G.ward`
  just before `coopStateEncode(G.player)`); decoded states and snapshot
  player records carry `veil` and `ward` (booleans); host proxies carry
  `px.veil` and `px.wardOut`; mates carry `m.veil` and `m.wardOut`.
  `COOP_PS` ends in `"mend"`.

- [ ] **Step 1: Write the failing wire tests** in `frontend/tests/coop-wire.mjs`

```js
check("COOP_PS ends in mend, every earlier index unchanged", () => {
  assert.equal(W.ps[W.ps.length - 1], "mend");
  assert.deepEqual(W.ps.slice(0, 13), ["free", "guard", "attack", "dodge", "hit",
    "gbreak", "heal", "execute", "blink", "grapple", "inspect", "held", "dead"]);
});
check("a state carries the veil and the guardian, apart from sprint and tier", () => {
  for (const [veil, wardOut] of [[false, false], [true, false], [false, true], [true, true]]) {
    const s = W.stateDecode(W.stateEncode({ ...player(), state: "mend", tier: 15, veil, wardOut }));
    assert.equal(s.veil, veil); assert.equal(s.ward, wardOut);
    assert.equal(s.tier, 15); assert.equal(s.sprint, true); assert.equal(s.state, "mend");
  }
});
check("a snapshot's player record carries them beside away and tier", () => {
  const p = player({ tier: 15, veil: true, wardOut: true }),
    r = W.snapDecode(W.snapEncode(1, 0, [p], [])).players[0];
  assert.equal(r.veil, true); assert.equal(r.ward, true);
  assert.equal(r.away, true); assert.equal(r.tier, 15); assert.equal(r.sprint, true);
});
check("a player without them reads false", () => {
  const s = W.stateDecode(W.stateEncode(player()));
  assert.equal(s.veil, false); assert.equal(s.ward, false);
});
```

(Use the decoders' own field names for players if `snapDecode` names its
list otherwise; read it first.)

- [ ] **Step 2: Run, expect FAIL**

Run: `node frontend/build.mjs && node frontend/tests/coop-wire.mjs`
Expected: the four new checks FAIL, the rest ok.

- [ ] **Step 3: Implement the wire.** `COOP_V = 6` (and its history line in
  the comment and `coop.md`: "5 until the Healer"). Append `"mend"` to
  `COOP_PS`. Set and read the bits in the Global Constraints. The host's
  `recv` copies `s.veil` to `px.veil` and `s.ward` to `px.wardOut`;
  `coopMate` copies `A.veil` and `A.ward` to `m.veil` and `m.wardOut`; the
  page sets `G.player.wardOut` before it encodes its state.

- [ ] **Step 4: Run, expect PASS.** `node frontend/tests/coop-wire.mjs`: all passed.

- [ ] **Step 5: Turn t36's online steps round.** The step "healer cannot
  play online yet" becomes "healer plays online", passing when
  `DF.coopBaseCls("healer") === "healer" && DF.classOnline("healer") &&
  DF.classOnline("tanker") && !DF.classOnline("sapper")` and the class list
  and pickable checks it already holds. The chain step's `c.offline ===
  true` becomes `c.offline === undefined`. Run: `node frontend/build.mjs &&
  SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs smoke`, expect those two FAIL.

- [ ] **Step 6: Put the Healer online.** Remove `offline: true` from
  `CLASSES.healer` and its comment; `classOnline(id)` becomes "exists and is
  not hidden". The room screen's shared line in `coopSubText` stays (the
  hidden classes reach it).

- [ ] **Step 7: Run every check of this task**

```bash
node frontend/build.mjs && node frontend/tests/coop-wire.mjs && node frontend/tests/coop-host.mjs && node frontend/tests/t26-build.mjs
SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs smoke
SCRIPT=$PWD/frontend/tests/t29.mjs node frontend/test.mjs title
```

Expected: all pass (t29 still checks the shared line with the Enforcer).

- [ ] **Step 8: Commit** with the notes (`coop.md`: the wire bits, `COOP_V`
  6, `"mend"`, the Healer online; `player.md`: no longer offline):
  `feat: the healer online, its veil and guardian on the wire`

---

### Task 2: The guardian's hits on the host

**Notes:** `coop.md`, `player.md`, `score.md`, `enemies.md`.

**Files:**
- Modify: `frontend/src/07c_coopclient.js` (`coopHit`, `coopApply`'s kill branch)
- Modify: `frontend/src/06d_coophost.js` (`ASK.hit`, `onKill`)
- Modify: `frontend/src/06_game.js` (`hitEnemy`'s guardian steal)
- Modify: `frontend/src/06a_score.js` (`scoreKill`)
- Create: `frontend/tests/coop-healer.mjs` (Node, host side; the README test table
  gets its row)
- Test: `frontend/tests/t36.mjs` (page side)

**Interfaces:**
- Consumes: Task 1's online Healer.
- Produces: the `hit` request `["hit", seq, eid, dmg, post, flags, src, fx,
  fz, seenState, seenAn, knock]`; `["kill", eid, pid, t, ward]`; `e.wardKill`
  set on a page's puppet before its rewards.

- [ ] **Step 1: Write the failing host tests** in `frontend/tests/coop-healer.mjs`,
  with `loadHost`, `fakeClient`, `run`, `check`, `done` and a husk of cave
  99 put in its wind-up by hand (`e.state = "wind"; e.atk = <a melee atk of
  its def>; e.t = 0; e.an = 7; e.aware = true`), the healer's proxy 1.5 m
  from it:

```js
check("a guardian's cancel stops a wind-up and charges the attack", ...);
  // a.ev("hit", e.id, 8, 8, 4 | 8, "ward", null, null, "wind", 7, 0)
  // then e.state === "hit", e.plan === null, e.cd >= HEALER.cancelCD
check("a cancel stops the act of the swing the page saw", ...);
  // e.state = "act", e.an = 7; the hit sent with seenAn 7: e.state === "hit"
check("a cancel does not stop the act of another swing", ...);
  // e.state = "act", e.an = 8; the hit sent with seenAn 7: e.state === "act"
check("a cancel never stops a boss", ...);
  // the Warden in its wind-up: still "wind" after the hit, its health lower
check("a ward hit changes no proxy's health", ...);
  // the proxy at hp 50 of 100 before; 50 after the hit's ASK.hit returns
check("the slam's knock is applied, held to 0 to 20", ...);
  // a poise-0 husk: knock 16 gives |e.kx, e.kz| about 16 times the hit's
  // unit direction; knock 1e9 the same as 20; knock NaN as no knock
check("a guardian's killing hit sends the kill with ward 1, a player's with 0", ...);
  // e.hp = 5: a ward hit of 8 -> the kill event's ev[4] === 1;
  // another husk at 5, a melee hit of 8 (flags 0) -> ev[4] === 0
```

- [ ] **Step 2: Run, expect FAIL.** `node frontend/build.mjs && node
  frontend/tests/coop-healer.mjs`

- [ ] **Step 3: Implement the host side.**
  - `ASK.hit` takes a twelfth argument `knock` and reads flags 4 and 8 as
    `ward` and `cancel`, passing `ward`, `cancel` and `knock` (when `num`,
    `clamp(knock, 0, 20)`, and only above 0) into `hitEnemy`'s `o`.
  - The act case, before `hitEnemy` and beside the existing favour to the
    attacker: a `cancel` on a non-boss in `"act"` with `e.an === seenAn`
    puts it in `"wind"` for `hitReact`'s cut to take (or cuts it there by
    the same three lines; your choice, one place).
  - `hitEnemy`: the guardian's steal (`if (o.ward) p.hp = ...`) becomes
    `if (o.ward && !o.pre)`, as the mace's already is.
  - `onKill` sends `e.wardKill ? 1 : 0` as the kill's fifth field.

- [ ] **Step 4: Run, expect PASS.** `node frontend/tests/coop-healer.mjs`, then
  `node frontend/tests/coop-host.mjs && node frontend/tests/coop-warden.mjs` still pass.

- [ ] **Step 5: Write the failing page tests** in `frontend/tests/t36.mjs`, each a
  co-op run alone with `DF.coopSolo()` and the page's player a Healer (set
  its class as t28 and t36 already do; read them):
  - "online, a guardian's first strike proposes ward and cancel": a puppet
    in its wind-up 2 m from the healer, `G.ward` out; after one step the
    host's enemy (from `run.host`) is out of its wind-up with `cd >=
    HEALER.cancelCD`, and the page's puppet was never in `"act"` on the way
    (record its states in `eachStep`).
  - "online, a guardian kill gives no bonus, focus or tool": a puppet at 5
    health killed by a ward strike; after the kill event arrives
    `G.run.score` rose only by the hit's pay (no kill bonus), `p.focus` and
    `p.tool` are unchanged, `G.run.kills` counts it.
  - "online, the book slam shoves": a poise-0 puppet hit by `hslam` moves
    at least 1 m more on the host than one hit by `h1`.

- [ ] **Step 6: Run, expect FAIL.** `node frontend/build.mjs &&
  SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs smoke`

- [ ] **Step 7: Implement the page side.**
  - `coopHit` adds `(o.ward ? 4 : 0) | (o.cancel ? 8 : 0)` to the flags and
    `o.knock || 0` as the last argument. Its existing `hitReact(e, o)`
    already guesses the cancel (state `"hit"`, held by `e.ov`).
  - Before `coopHit` guesses a kill (`kill(e)`), `if (o.ward) e.wardKill =
    true`.
  - `coopApply`'s kill branch reads `ev[4]`: `e.wardKill = !!ev[4]` before
    `kill(e, quiet)` and `scoreKill(e)`.
  - `scoreKill` pays no bonus when `e.wardKill` (beside `e.foeT === G.t`),
    the kill still tallied. Single player is unchanged by this, since a solo
    guardian kill already has `foeT` of the step.

- [ ] **Step 8: Run every check of this task**

```bash
node frontend/build.mjs && node frontend/tests/coop-healer.mjs && node frontend/tests/coop-host.mjs && node frontend/tests/coop-warden.mjs && node frontend/tests/coop-wire.mjs && node frontend/tests/t26-build.mjs
SCRIPT=$PWD/frontend/tests/t36.mjs node frontend/test.mjs smoke
SCRIPT=$PWD/frontend/tests/t33.mjs node frontend/test.mjs smoke
SCRIPT=$PWD/frontend/tests/t28.mjs node frontend/test.mjs smoke
```

- [ ] **Step 9: Commit** with the notes (`coop.md`: the hit's flags and
  knock, the act cancel, the kill's ward; `score.md`: a guardian kill
  through the `kill` event; `player.md`: the steal skipped on the host):
  `feat: the guardian's hits and cancels count on the co-op host`

---

### Task 3: Mend reaches the partner

**Notes:** `coop.md`, `player.md`.

**Files:**
- Modify: `frontend/src/06_game.js` (`HEALER.mendLow`, the `"mend"` case of
  `playerUpdate`, `mendStep`, `NET`'s hook list comment)
- Modify: `frontend/src/06d_coophost.js` (`ASK.mend`, the host's `onMend` no-op,
  `BOUND` gains `"mended"`)
- Modify: `frontend/src/07c_coopclient.js` (`NET.onMend`, `COOP_EV_T.mended`,
  `coopApply`'s `mended` branch)
- Test: `frontend/tests/coop-healer.mjs`, `frontend/tests/t36.mjs`

**Interfaces:**
- Consumes: Task 1.
- Produces: `NET.onMend()` (no arguments, called once as the healer's own
  Mend lands; host no-op, client sends `["mend", seq]`); the host's
  `["mended", t, from, pids]`; a mate's `m.mend` set to `{ left:
  HEALER.mendT, rate: 0 }` by `mended` (drawn only, Task 5).

- [ ] **Step 1: Write the failing host tests** in `frontend/tests/coop-healer.mjs`:

```js
check("a Mend reaches a partner within mendR and names both", ...);
  // healer pid 1 at (x, z), partner pid 2 at 5 m: a.ev("mend") ->
  // both clients get ["mended", t, 1, pids] with pids sorted [1, 2]
check("a Mend does not reach a partner out of range, dead, away or not there", ...);
  // 7 m -> pids [1]; at 5 m with state "dead" -> [1]; after COOP.AWAY
  // unheard -> [1]; after a world swap before its at -> [1]
check("a mend from a proxy that is not a Healer is ignored", ...);
  // the partner's proxy is a Fighter: b.ev("mend") sends no mended
check("two healers mend each other", ...);
  // both Healers within range: each mend names both
```

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement the host side.** `ASK.mend(px)`: taken only when
  `live(px)` and `px.clsId === "healer"`; `pids` is `px.pid` plus each other proxy that is `live` and within
  `HEALER.mendR` of `px`; `all(["mended", now(), px.pid, pids])`. Add
  `"mended"` to `BOUND`.

- [ ] **Step 4: Run, expect PASS.**

- [ ] **Step 5: Write the failing page tests** in `frontend/tests/t36.mjs`, with
  `DF.coopSolo({ mate: "idle" })`, the page a Fighter and the scripted mate
  a Healer whose Mend the test sends with `run.mateAsk("mend")` (put the
  mate within 6 m first; make the mate a Healer with its `cls` request):
  - "online, a partner's Mend heals this player a third over 4 s": at 60 of
    `maxHp`, after 4.2 s of steps health is `60 + maxHp / 3` (within 1),
    and `p.mend` is null after.
  - "online, a partner under a quarter is healed to full": at `0.2 *
    maxHp`, after 4.2 s health is `maxHp` (within 0.5); at 2 s it is
    between the two (over time, not at once).
  - "online, a Mend on a dead player does nothing": dead, `p.mend` stays
    null and health 0.
  - "online, the healer's own Mend is never a full heal": the page a Healer
    at `0.2 * maxHp` reads its Mend (`DF.taps[DF.BIND.tool]`): health after
    4.2 s is `0.2 * maxHp + maxHp / 3` (within 1).
  - "mendStep never lowers health": a record at `hp = maxHp + 10` with a
    Mend; after a step its `hp` is `maxHp + 10`.

- [ ] **Step 6: Run, expect FAIL.**

- [ ] **Step 7: Implement the page side.** `HEALER.mendLow: 0.25` with its
  comment. The `"mend"` case calls `if (NET) NET.onMend()` after
  `mendLand(p, false)`. `mendStep`: `t.hp = Math.max(t.hp,
  Math.min(t.maxHp, t.hp + m.rate * d))`. `coopApply`'s `"mended"`: when
  `from !== CC.pid` and `pids` holds `CC.pid` and `G.player.state !==
  "dead"`, `mendLand(G.player, G.player.hp < HEALER.mendLow *
  G.player.maxHp)` with the stage 1 sound and sparks; for each other pid in
  `pids` that is a mate, `m.mend = { left: HEALER.mendT, rate: 0 }` (and
  `mendStep` runs on mates only to count it down, or `coopMate` counts it;
  one place). `COOP_EV_T.mended` is 1 (the time's index).

- [ ] **Step 8: Run every check of this task** (Task 2's list).

- [ ] **Step 9: Commit** with the notes (`coop.md`: `onMend` among the
  hooks, `mend` and `mended`; `player.md`: Mend on a partner, `mendLow`,
  `mendStep` never lowers): `feat: the healer's Mend reaches its co-op partner`

---

### Task 4: Stillness against the host's enemies

**Notes:** `coop.md`, `enemies.md`, `d-enemies.md` (the `EBEH` callers of
`unseen`), `player.md`.

**Files:**
- Modify: `frontend/src/06_game.js` (`unseen`)
- Modify: `frontend/src/06d_coophost.js` (`nearest`, `ASK.hit`'s turn, the state
  branch of `recv`, `touchFind` in the host's `enemies` hook)
- Modify: `frontend/src/07c_coopclient.js` (`found`, the page's own touch test in
  `coopEnemies`)
- Test: `frontend/tests/coop-healer.mjs`, `frontend/tests/t36.mjs`

**Interfaces:**
- Consumes: Task 1's `px.veil`.
- Produces: `unseen(e, p = G.player)`; the host's `touchFind()` (each
  step, before the enemies move); `px.found` (true from the host's touch
  until a state with the veil off); `["found", pid, t]`. No new `NET` hook:
  `enemyUpdate`'s own touch rule only ever sees the enemy's target, and a
  hidden healer is rarely that once `nearest` passes over it.

- [ ] **Step 1: Write the failing host tests** in `frontend/tests/coop-healer.mjs`:

```js
check("an enemy passes over a hidden healer for the other player", ...);
  // a husk aware between pid 1 (Healer, veil) 4 m and pid 2 (Fighter) 6 m:
  // after a tick e.tg === 2
check("with nobody else to hunt it loses the hidden healer", ...);
  // pid 2 dead: after 1 s the husk is not "wind"/"act" on pid 1 and
  // canSee is false under as(pid 1); it searches as in single player
check("a boss always finds a hidden healer", ...);
  // the Warden with its fight begun: e.tg === 1 with veil on
check("a guardian hit from a hidden healer does not turn the enemy on them", ...);
  // e.tg === 2; a ward hit from pid 1 (veil): e.tg still 2;
  // a melee hit from pid 1 (veil): e.tg === 1
check("a touch finds the healer, tells it once and holds until the veil is off", ...);
  // a husk walked to 0.3 m of the hidden proxy: pid 1 gets one
  // ["found", 1, t]; a state with veil on keeps px.veil false;
  // a state with veil off then one with it on: px.veil true
```

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement the host side.**
  - `unseen(e, p = G.player)` reads `p.veil`. Existing callers keep
    `G.player`, which inside `as(px, fn)` is the enemy's target.
  - `nearest` skips a proxy for which `unseen(e, px)` is true. A target it
    can no longer pick is kept (`e.tg` unchanged) only when nobody else is
    `live`, so the stage 1 search rules play out under `as`.
  - `ASK.hit`'s turn skips a veiled proposer for a `ward` or `dot` hit
    (`unseen(e, px)`), as `noticeHit`'s `told` does.
  - `recv`: `px.veil = s.veil && !px.found`; a state with `s.veil` false
    clears `px.found`.
  - `touchFind()`, called at the start of the host's `enemies` hook (before
    any enemy steps): for each `live` proxy with `px.veil`, the first enemy
    not dead, `hidden` or `aloft` within `e.r + px.r + HEALER.touch` finds
    it: `px.veil = false`, `px.found = true`, `tell(px.pid, ["found",
    px.pid, now()])` and `as(px, () => alertE(e))`. Once per finding, since
    the veil is then off until the page's state clears `found`.

- [ ] **Step 4: Run, expect PASS.**

- [ ] **Step 5: Write the failing page tests** in `frontend/tests/t36.mjs`, the page
  a Healer in `DF.coopSolo()`:
  - "online, a still healer is hidden from the host": after 1.6 s still,
    the host's proxy of pid 1 has `veil` true and a husk 8 m off in sight
    does not become aware.
  - "online, found by the host's touch": the host's husk is moved onto the
    hidden healer's proxy; within 0.5 s the page's `p.veil` is false, and
    1.6 s still after it is true again.
  - "online, found by the page's own touch": a puppet drawn within `e.r +
    p.r + HEALER.touch` of the hidden healer unveils them that step.

- [ ] **Step 6: Run, expect FAIL.**

- [ ] **Step 7: Implement the page side.** `coopApply`'s `"found"` for
  `CC.pid`: `unveil(G.player)`. In `coopEnemies`, after the puppets move:
  for a veiled player, any puppet not `hidden`, not `aloft` and not dead
  within `e.r + p.r + HEALER.touch` calls `unveil(p)`.

- [ ] **Step 8: Run every check of this task** (Task 2's list, plus
  `SCRIPT=$PWD/frontend/tests/t24.mjs node frontend/test.mjs smoke` for the sewer's `unseen`
  callers).

- [ ] **Step 9: Commit** with the notes (`coop.md`: `touchFind`, `found`, the latch, `pick` and the turn; `enemies.md`: `unseen`
  takes a player): `feat: the healer's Stillness against the co-op host's enemies`

---

### Task 5: The partner sees the Healer

**Notes:** `rendering.md`, `coop.md`.

**Files:**
- Modify: `frontend/src/07_render.js` (the mates' loop, `drawMendFx`, `drawVeil`,
  `drawWard`, the force field's drawing)
- Modify: `frontend/src/07c_coopclient.js` (`coopMate`: `veilK` and the mate's Mend
  count-down)
- Test: `frontend/tests/t36.mjs` (screenshots)

**Interfaces:**
- Consumes: `m.veil`, `m.wardOut` (Task 1), `m.mend` (Task 3).
- Produces: `drawWard(p, W)` and the force field's drawing taking the
  player they draw; the mates' loop calls each for a mate.

- [ ] **Step 1: Write the failing test** in `frontend/tests/t36.mjs`: "online, the
  partner sees the Healer": the page a Fighter with a Healer mate beside
  it; the mate's record set by the scripted mate's state to `"guard"`, then
  veil on, then guardian out, then a `mended` naming it. Each pose passes
  when the drawing function for it ran for the mate (count calls through a
  test hook such as `DF.R` counters, or read `m.veilK > 0.9` after 0.3 s,
  `m.mend` set), and takes a screenshot: `healer-mate-field.png`,
  `healer-mate-veil.png`, `healer-mate-ward.png`, `healer-mate-mend.png`.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement.** In `coopMate`, `m.veilK` moves toward `m.veil
  ? 1 : 0` over `HEALER.fadeT` as the page's own does, and `m.mend.left`
  counts down. The mates' loop draws a mate as the player is drawn: solid
  or placed by `veilK`, then the force field when its state is `"guard"`
  and its class has the field, `drawMendFx(m)`, `drawVeil(m)`, and the
  guardian at its right shoulder (`wardHome(m)`, no dash) while
  `m.wardOut`. Split the player's force field drawing and `drawWard` into
  functions taking the player (and for the guardian, its fade and place);
  the page's own drawing does not change.

- [ ] **Step 4: Run, expect PASS, and look at the four screenshots.** The
  hidden mate shows the shimmer, not nothing. The guardian is pale and at
  the mate's right. Then the stage 1 screenshots of t36 still match their
  descriptions in `rendering.md`.

- [ ] **Step 5: Run** `SCRIPT=$PWD/frontend/tests/t28.mjs node frontend/test.mjs smoke`,
  `SCRIPT=$PWD/frontend/tests/t9.mjs node frontend/test.mjs hub`,
  `SCRIPT=$PWD/frontend/tests/t11.mjs node frontend/test.mjs smoke` and `node
  frontend/tests/t26-build.mjs`.

- [ ] **Step 6: Commit** with the notes (`rendering.md`: the mate as a
  Healer): `feat: the co-op partner sees the healer's field, veil, guardian and Mend`

---

### Task 6: The project's notes, and the checks that finish it

**Notes:** `status.md`, `CLAUDE.md`, `README.md`.

**Files:**
- Modify: `CLAUDE.md` ("six base classes (the Healer, solo only so far)"
  and the Decisions line "Its co-op is stage 2 and not built" both say its
  co-op is built), `docs/notes/status.md` (this branch's record and what is
  left: the guardian's dash on the partner's page; the partner unguarded
  out of reach by design; the playtest), `README.md` (the `coop-healer`
  row).

- [ ] **Step 1: Write the notes.**

- [ ] **Step 2: Run everything co-op and everything Healer**

```bash
node frontend/build.mjs && node frontend/tests/t26-build.mjs && node frontend/tests/coop-wire.mjs && node frontend/tests/coop-host.mjs && node frontend/tests/coop-healer.mjs && node frontend/tests/coop-warden.mjs && node frontend/tests/coop-caves.mjs
for t in t36 t6 t24 t27 t28 t33; do SCRIPT=$PWD/frontend/tests/$t.mjs node frontend/test.mjs smoke || echo "FAIL $t"; done
SCRIPT=$PWD/frontend/tests/t35.mjs node frontend/test.mjs hub
SCRIPT=$PWD/frontend/tests/t29.mjs node frontend/test.mjs title
```

Expected: all pass. `coop-relay` and `coop-e2e` need local servers; run
them if you can and say so either way.

- [ ] **Step 3: Commit:** `docs: the healer's co-op in the project's notes`
