# Online play: co-op rooms on a server

Design of 2026-12-01, approved by the owner the same day. The research behind it is
`research_notes/Fullstack revitalisation/online_play.md` (the notes), whose
section numbers are cited below as "notes 3.3". Costs and platform limits
there were read through a summarising fetch and must be rechecked before
money is spent.

This is the first of four projects the owner asked for on 2026-12-01. The
other three (a Three.js renderer with rigged characters, class looks and
outfits, environment detail) get their own designs and are not covered here.

## Intent

The game is moving from a prototype to a full build with a server and a
database. The owner's first priority is that solo and co-op play run smoothly
online without connection problems, so that motion and combat feel fluid.

Today a co-op dungeon is simulated in a Web Worker on the host player's page
and the friend reaches it through a relay (`docs/notes/coop.md`). That has
three known weak points: the dungeon freezes or dies when the host hides the
tab, locks a phone or closes a lid; the room ends the moment the host's
socket closes; and a friend who drops joins again as a new player. It has
never been played between two real machines or on a phone network.

## Goals

1. A co-op room survives either player hiding the tab, losing the connection
   for up to the hold time or switching network, and the player who dropped
   returns to the same seat in the same dungeon with their own player as it
   was.
2. Enemies and the partner move smoothly on a real home or mobile connection,
   with a draw delay that follows the connection.
3. A player can see when the connection is poor and when it is being
   restored.
4. Running cost stays inside £10 to £15 a month (£20 at most) and cannot run
   past it through abuse.
5. The choices above are made from measurements on real networks, not from
   the lag rig alone.

## Non-goals

- More than two players in a room. The owner capped rooms at two on
  2026-12-01.
- Strangers, matchmaking and public lobbies.
- The sewer and Glowcap Grove for two. They stay solo; opening them is
  content work with its own design.
- A transport other than one WebSocket (notes 4.3). It is revisited only if
  the phone session in Phase 0 says so.
- Host migration between players. A server-run room removes the need.
- Resuming a dungeon after the room server itself restarts. The first build
  restarts the dungeon from its seed; a checkpoint is later work.
- Accounts, leaderboards and the API itself. They are the backend project
  (`docs/notes/backend.md` on branch `docs/backend-runbook`). This design
  only names what it needs from them.

## Anti-goals

- Solo combat must not get worse. Solo enemies stay simulated on the player's
  own page with no network delay.
- The authority model does not change: each page owns its own player and
  judges hits on itself, the room owns enemies, and a player's own hits show
  at once and are proposed to the room. The owner judged this at 200 ms on
  the lag rig on 2026-11-24.
- No bill without a ceiling.

## Constraints

- Files `01` to `06` must keep loading with no DOM, as now. That is what lets
  the host copy run on a server.
- The wire relies on one ordered stream (events before the snapshot that
  acks them), so snapshots and events stay on one socket.
- A room server and the pages in its rooms must be the same build
  (`COOP_BUILD`).
- Durable Objects refuse `eval` and `new Function`, hold 128 MB per isolate,
  never hibernate while a timer runs, are reset by a deploy with no warning,
  and have no spending cap (notes 3.3).
- Cloudflare can close any WebSocket when it restarts servers, on every path
  considered, so resume is needed whichever host is chosen.
- The single-file page and the no-dependency rule were retired by the owner
  on 2026-12-01, so a module build and server packages are allowed.

## Approaches considered

**A. Keep the host on a player's page and harden it.** Hold the host's seat
in the relay, reconnect the Worker, give the friend a resume token. Cheapest
to build and nearly free to run. It still fails when the host is a phone, a
closed lid or a frozen tab, which is the main weakness today.

**B. Run rooms on Cloudflare, in the room's Durable Object.** Both pages
become plain clients. Rooms sit near the players, survive either player
leaving, and the room witnesses kills and the clear. About $0.008 a
room-hour, so £15 buys roughly 2,500 room-hours a month (estimate). Risks:
untested platform limits, and spending must be capped in code.

**C. Run rooms on the owner's home Linux box behind a Cloudflare Tunnel.** No
cost per hour and no platform unknowns. Risks: the home line's uptime, one
location, and a game server on the home network.

**Chosen by the owner on 2026-12-01: B, with C as staging and fallback.**
The host copy already runs in Node and in a Worker, so one room module with
two thin shells serves both. If the Durable Object spike in Phase 0 fails,
the two swap roles.

**Solo, chosen by the owner the same day:** simulated on the player's page
and supervised by the server, not run as a server room. A server room would
put every solo enemy about 100 ms behind for no gain in feel.

## What gets built

### Phase 0: measure before building

1. **A link log on the page** (dev and release). Each snapshot echoes the
   page's last state timestamp, which gives a round trip with no extra
   message. The page records, per 10 s window: round trip p50 and p95,
   snapshot inter-arrival p50, p95, p99 and max, holds (frames with no later
   snapshot to draw toward) and their lengths, drawn-clock jumps, frame time
   p50 and p99, disconnects and seconds to recover. A button on the pause
   screen copies it as JSON.
2. **Real-network sessions on today's deployed build**, run by the owner with
   the log on (notes 7): two computers in two homes; a phone on mobile data
   as the friend; the host hiding its tab for 10 s, 1 minute and 6 minutes;
   a phone switching Wi-Fi to mobile data mid-fight.
3. **A Durable Object spike** (throwaway, one to two days): the host copy as
   a module in a room object with two real pages. It must report tick
   interval p50, p99 and max under `setInterval`, whether elapsed time reads
   zero on a timer-only tick, isolate memory with one, two and three big-cave
   rooms, CPU per tick, whether the Free plan runs it, and what a deploy does
   to a live room.
4. **A home-box day**: the host copy under Node with `ws` behind a Cloudflare
   Tunnel, the step-time script of notes 9 run on that hardware, and the
   round trip through the tunnel against the round trip to the relay.

5. **The adaptive draw delay** (described under Phase 4) is built here, on
   today's build, if the phone session shows more than about two holds a
   minute. It is page code only, so it does not wait for the room server.
   The phone session is then repeated.

**Where the page is served for these sessions.** The Pages site, as today.
The owner confirmed on 2026-12-01 that the GitHub account's restriction of
late November is over and Pages is serving.

**The hosting gate.** The spike passes when, over 30 minutes with two
big-cave rooms for two running: the tick interval's p99 is at or under 25 ms
and its longest gap under 250 ms (`COOP.TICK_MAX`); elapsed time is never
zero on a tick, or a workaround makes it so; no room is reset for memory;
and a tick's CPU stays far inside the limit. If it passes, the Durable
Object is primary and the home box is fallback. If it fails, the home box is
primary, and the Durable Object shell of Phase 2 is built only if the
failure is one a room of one or a small cave avoids; otherwise Phase 2 is
dropped and the owner is told co-op depends on the home line alone. The
assistant reads the numbers and reports them; the owner rules on a
borderline result.

**The transport gate.** If the repeated phone session still shows more than
about six visible holds a minute with the adaptive delay in, the transport
question reopens with the owner before Phase 1, since neither host can carry
anything but a WebSocket. The results of both gates are written into
`docs/notes/coop.md`.

### Phase 1: the room module and the Node shell

- `frontend/build.mjs` also writes the host copy as an ES module (`frontend/dist/host.mjs`)
  that exports the host factory.
- **A second stamp, `COOP_HOST_BUILD`,** hashes only the files of the host
  copy (`01` to `06`). A room refuses a page whose host stamp differs, in
  place of comparing `COOP_BUILD`, so a change to the renderer or the HUD
  does not shut pages out of rooms until the servers are redeployed.
- **One deploy script** publishes the Worker and tells the home box to fetch
  the new module and restart when its rooms are empty. Without it the three
  places drift apart. The Node
  tests in `frontend/tests/lib/coop.mjs` load that module in place of pulling
  `COOP_HOST_SRC` out of the page.
- **A room module** (`rooms/room.js`, no platform calls) wraps one host:
  seats, the tick loop, sending, limits. Its shell gives it `now()`, a timer
  and `send(seat, bytes)`. It ticks at 60 a second with real elapsed time
  capped at `COOP.TICK_MAX`, as the Worker does today, and stops the timer
  whenever no seat is connected.
- **Seats.** A room has seats 1 and 2. The page that made the room takes
  seat 1 and leads trips, as the host's page does today (`coopLeads`). On
  joining, a seat gets a random token that the page keeps in
  `sessionStorage`. A socket that says hello with a held seat's token takes
  that seat back; the room answers with the usual join, and when epoch and
  seed match the page skips the rebuild and takes the enemy list as a
  `reset`.
- **Resume is for a page that is still loaded.** A page that was reloaded
  (a phone often reloads a tab it had put away) takes its seat back by the
  token but has lost its own player, so it enters as a join does today:
  full health at the entrance, score at zero, and no record for a dungeon
  whose boss it was not in for. Restoring a player across a reload is not
  in this build.
- **The leader.** Today's party rules stand. Only seat 1 starts a trip, and
  the leader's Exit closes the room for both. While seat 1 is dropped and
  held, the friend plays on in the dungeon. If seat 1's hold runs out, the
  room closes and the friend gets today's "host left" message. Leadership
  does not pass to seat 2.
- **Holding a seat.** A dropped seat is held for 2 minutes. Its player is
  away after `COOP.AWAY` as now, so enemies ignore it. For the Warden's seal
  rule, where an away player blocks a wipe until its socket closes, a held
  seat counts as closed after 10 s. When both seats are empty the room keeps
  its dungeon for the hold time and then closes.
- **Limits.** The relay's limits carry over: frame size, the token bucket per
  socket, the origin allow-list, the per-address rate limits. A room closes
  after 3 hours whatever its state.
- **The Node shell** (`rooms/node.mjs`, with `ws`): `POST /new` and
  `GET /room/CODE` as the relay has them, many rooms in one process, a
  health line for an outside monitor. It runs on the home box as a service
  behind a Cloudflare Tunnel, as an unprivileged user in a container with no
  access to the home network.

### Phase 2: the Durable Object shell

- A room class in the relay's Worker wraps the same room module. It replaces
  the relaying class; the address and the room-code flow stay as they are.
- It ticks with `setInterval` and clears it when the room empties so the
  object can hibernate. An alarm is used only for seat expiry and room
  closing.
- **The spending ceiling**, kept in a small coordinator object: a cap on
  rooms open at once and a daily room-hour budget. Over either, `POST /new`
  answers that the server is full, and the page tries the fallback.
- **Request floods.** The caps bound duration, not requests. Before the
  Worker goes on the Paid plan it moves onto the owner's domain with a
  Cloudflare rate-limiting rule in front of `POST /new` and the socket
  upgrade, as `relay/README.md` already says to do.
- Deploys go out at quiet hours until a checkpoint exists, since a deploy
  ends live rooms.

### Phase 3: the page

- **Both players are clients.** The leader's page connects by the same
  socket link the friend uses today. A release build no longer carries the
  host copy or the Worker host. A dev build keeps the in-page host for the
  lag dial and the dev menu's own co-op run.
- **Placement.** The page holds a primary and a fallback room address. It
  asks the primary for a room; on a refusal or no answer within 3 s it asks
  the fallback. The friend's link or code names the server the room is on.
- **Reconnecting.** A drop no longer ends co-op. The page keeps its world and
  its own player, shows "Reconnecting", reopens the socket with backoff and
  says hello with its seat token. It gives up after the 2 minute hold and
  ends co-op with today's "lost" message.
- **Noticing a dead socket.** 2 s without a snapshot, the page becoming
  visible again or the browser's `online` event each start a reconnect at
  once, without waiting for a close. "Waiting for the room" still shows
  after `COOP.WAIT`.
- **Screen wake lock** while in a dungeon, released on leaving it.

### Phase 4: smoothness

- **Adaptive draw delay.** `COOP.DELAY` becomes a per-page value: two
  snapshot intervals plus a margin from the measured arrival jitter, never
  under 100 ms, and capped so that delay plus half the round trip stays at
  or under the 200 ms the owner judged. It moves through the time-stretch
  the client already has. The lag dial gains a readout of it.
- **A connection mark on the HUD**: the round trip in two colour steps, an
  "unstable" mark when holds pass a few in 10 s, and the "Reconnecting"
  line. The partner is drawn faded while away, as now.
- **A frozen puppet must not hit twice or hit late.** What a stall does to a
  swing that is mid-act on screen is tested and fixed here.
- **Send rates** are set from Phase 0's numbers: 30 snapshots a second if
  holds are common (outgoing frames are free on both hosts), and 20 client
  states a second in place of 30 on the Durable Object, where incoming
  frames are billed.

### What solo needs from the backend project

Solo is not built here. This design asks the backend project for three
things, so that "solo needs a live connection" has one meaning:

- The API issues a run ticket and the seed when a solo run starts.
- The page sends a heartbeat (time, kills, the boss's health) every 30 s and
  the result at the end.
- A run plays on through a short loss of the API and sends its queued
  heartbeats after, so a weak connection does not end a healthy run.

Until the API exists, solo plays as it does today. The same API later signs
room tickets, which replace bare room codes as the way into a room.

## What changes for players

- The room's leader now sees enemies and the partner about 100 ms late, as
  the friend does today. Before, the host saw its own dungeon with no delay.
  The owner judged this delay as the client on the lag rig; it has not been
  judged as the leader with a human partner.
- A page alone in a room it opened is a server room of one, with the same
  delay. Solo outside a room is unchanged.
- If the leader is gone for more than the hold time, the room closes for the
  friend. Today it closes at once.
- Hiding a tab, locking a phone or a short drop no longer ends anything.
- A room server restart ends the dungeon, and the room starts it again from
  its seed.

## Testing

- The existing Node co-op tests (`coop-wire`, `coop-host`, `coop-warden`,
  `coop-caves`, `coop-healer`) run against `frontend/dist/host.mjs`.
- New Node tests on the room module with a fake clock: a seat resumed by
  token within the hold, a seat lost after it, the timer stopped when empty
  and started on a join, the Warden's seal with a held seat, the 3 hour
  close.
- `coop-relay`'s pattern (`wrangler dev` and two sockets) for the Durable
  Object shell, and the same script against the Node shell.
- `coop-e2e`, t27, t28 and t29 with both pages as clients, plus a dropped
  socket mid-fight on each page.
- `t26-build` checks that a release page carries no host copy and that the
  module and the page carry the same stamp.
- The lag dial stays the tool for feel. The adaptive delay is checked on it
  at 2% and 5% loss.
- Nothing here replaces the owner's sessions in Phase 0, repeated on the new
  rooms after Phase 3.

## The owner's part

- Run the Phase 0 sessions, with a second person and a phone on mobile data.
- Describe the home box (CPU, memory, the line's upload speed, whether it has
  a public address) and give it a tunnel.
- A domain, about $11 a year, for the tunnel's hostname and for the
  rate-limiting rule in front of the Worker.
- Workers Paid, about $5 a month, unless the spike shows the Free plan runs a
  room.

## Left to the builder

- The exact file layout under `rooms/`, and whether the relay's folder is
  renamed.
- The hello and resume frames' bytes, within the wire's existing versioning.
- The numbers marked as first guesses: the 2 minute hold, the 10 s seal
  rule, the 3 hour close, the room and room-hour caps, the delay's margin
  rule.
- How the coordinator object counts room-hours.

## Open risks

- Three busy rooms may share one 128 MB isolate, at about 58 MB a room. The
  spike measures it; the first thing to shrink is the 7 MB mesh the host
  keeps only for its checksum.
- Whether a Durable Object's clock advances on a timer-only tick is not
  documented.
- The home line's uptime is unknown until it has been monitored for a month.
- Real loss on phone networks is unknown until the Phase 0 session.
- The generators use maths functions that may round differently across
  devices, so a phone and a laptop may disagree on a world's checksum. With
  rooms on a server the comparison is between each page and the server; it
  must be tested on a real phone in Phase 0.
- The page and the room servers deploy separately, so after a change to
  files `01` to `06` they can briefly carry different host stamps. A page
  with another stamp is refused with a message, as now. Serving the page
  from the same Worker, which is the backend project's plan, removes this
  for the Durable Object; the home box still follows by the deploy script.
