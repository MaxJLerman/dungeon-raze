# The room spike (throwaway)

A measuring rig, not a product. Today the co-op simulation (the host copy)
runs in a Web Worker on the room leader's page and the friend reaches it
through the relay. Phase 0 of the online-play design
(`docs/superpowers/specs/2026-12-01-online-play-design.md`) asks whether that
simulation can run on a server instead, and sets a **hosting gate** for it.
This folder holds a minimal room server in Node around the host module
(`frontend/dist/host.mjs`), scripted players to load it, and a script that prints the
gate's marks, and `do/` wraps the same room driver (`room.mjs`) in a
Cloudflare Durable Object. The owner's runs of both against real networks
are in `docs/notes/online-play.md`.

Nothing here ships to players or is tested: nothing in `frontend/src/`, `frontend/tests/` or
`relay/` imports from it, and it can be deleted once Phase 0 is decided.

## The files

- `room.mjs`: one room. `makeRoom({ makeHost, now, every, cancel })` starts a
  host in the hall and returns `{ open(send), message(pid, data), close(pid),
  stats() }`. It knows nothing of sockets or Node. A seat joins by its own
  hello, as a page does; the host is ticked 60 times a second with real
  elapsed time (held to 0.25 s) while a seat is open. `stats()` is
  `{ born, ticks, zero, gap, step, sent, bad, seats }`: `gap` the tick
  interval and `step` the time `host.tick` took, each `[p50, p99, max]` in ms
  over the last 36,000 ticks (10 minutes), `zero` the ticks that found no
  time passed, `sent` bytes handed to the seats, `bad` the frames that made
  `host.recv` throw, `born` the wall clock the room was made at. Such a frame
  costs only its seat: `message` frees the seat and returns `false`, and the
  shell closes that socket 1011. (`host.recv` already drops a frame that does
  not decode inside its own `try`, so this is for anything that gets past
  it; unguarded, it would end every room of a Node process.) `host.tick` is
  not guarded.
- `node-server.mjs`: the room server on port 8790. `POST /new` gives
  `{ code }`, `GET /room/CODE` upgrades (seat 1, then seat 2, a third is
  closed 4001, an unknown code 4004), `GET /stats` gives
  `{ build, rooms: { CODE: stats }, mem }`. Binary frames only (1003) of at
  most 16,384 bytes (4009), as the relay has them, and a frame that makes the
  host throw closes its socket 1011; no origin check and no rate limits. It
  listens on 127.0.0.1 only, so nothing else on the network reaches it; a
  tunnel on the same machine needs nothing more. `--host 0.0.0.0` would open
  it to every interface (`--port` changes the port).
- `do/worker.js` and `do/wrangler.toml`: the room server as a Cloudflare
  Worker (`dr-room-spike`) with one Durable Object (`SpikeRoom`, binding
  `SPIKE`) per room, named by its code. The same routes and close codes as
  the Node shell, but `GET /stats` answers 404 and each room answers
  `GET /stats/CODE` with `{ build, rooms: { CODE: stats }, mem: null,
  sockFull }` (below).
- `sock-client.mjs`: `sockClient(url, cls)`, the tests' `fakeClient` over a
  WebSocket: it says hello, resolves on the join, and has `at`, `ev`,
  `arrive`, `close()` and `closed`, and `gaps`, the time between one
  snapshot's arrival and the next by the load's own `performance.now()`.
- `load.mjs`: the load and the gate's marks (below). Where `/stats` answers
  404 it asks `/stats/CODE` for each room it made, and where the server
  reports no memory it says so once. Every request gives up after 5 s.
- `page-join.mjs`: a real page (headless Chromium, `frontend/dist/` served on
  localhost:8791) joins a waiting room by its code as a player would.

## Running it

Build first (`frontend/dist/` is not committed): `npm install && node frontend/build.mjs`.

The gate's run, two rooms for 30 minutes (two terminals):

    node spike/node-server.mjs
    node spike/load.mjs --url http://127.0.0.1:8790 --rooms 2 --minutes 30

Each room gets a leader and a friend. They meet in the hall, as rooms do
today; once the friend has joined, the leader travels to the cave from seed
99, which, with two in, is the big cave for two (188 enemies). 30 times a
second the leader says it stands at the cave's start and the friend in the
fifth room along the cave's path, where it draws a fight (the start has about
one enemy in range). Every 10 s it prints a line per room from `/stats`, and
the server's memory.

A real page as the friend:

    node spike/node-server.mjs
    node spike/load.mjs --rooms 1 --minutes 5 --leader-only    # prints the room's code
    node spike/page-join.mjs --code CODE [--shot out.png]

`--leader-only` leaves seat 2 free; the leader waits in the hall until a page
has joined it, then travels, and in the cave it stands in the fifth room so
that the fight it draws reaches the page at the start (a snapshot carries
every enemy that is awake, wherever it is). By hand instead of
`page-join.mjs`: serve `frontend/dist/` on localhost, open it, run
`DF.coopRelay("ws://127.0.0.1:8790")` in the console, then Play online, the
code, Join and Start.

The Durable Object, locally (no Cloudflare account; this only proves that
the code loads and runs in workerd, as its clock runs freely and nothing is
limited):

    node frontend/build.mjs
    cd spike/do && WRANGLER_SEND_METRICS=false npx wrangler dev --port 8791 --ip 127.0.0.1
    node spike/load.mjs --url http://127.0.0.1:8791 --rooms 2 --minutes 2     # in a second terminal, at the root

A real page against it: `page-join.mjs` serves `frontend/dist/` on 8791 by default,
so give it another port, `--relay ws://127.0.0.1:8791 --port 8792`.
Deploying it is the owner's step, in `docs/notes/online-play.md`.

## The gate's marks

Printed at the end of `load.mjs`, each PASS or FAIL, from the server's stats
(not what the clients saw); the process exits 1 if any fails:

- the tick interval's p99 at or under 25 ms (the worst of the polls whose
  10-minute window was full, or the last poll's in a shorter run, since an
  early poll's few ticks make its p99 its max);
- the longest tick interval under 250 ms (`COOP.TICK_MAX`), the longest any
  poll saw;
- `zero` is 0: no tick found the elapsed time zero;
- no room reset: no player's socket closed before the end, and every poll
  that answered found each room on the server with the `born` it started
  with.

A poll that fails (no answer in 5 s, or an answer other than 200) says
nothing of the room: it is counted, its line says so (`poll failed (...);
failed polls 1 of 2`), and the next poll asks again. A room is gone only when
a 200 answer lacks it. (The Durable Object shell answers a room it no longer
holds with 200 and `rooms: {}`, so a non-200 there is never a reset.)

After the four, a line of its own that is not a mark of the gate says
whether the marks were taken under the load meant, `load valid: PASS` or
`FAIL` with the reasons; a FAIL there also exits 1, so a gate result from the
wrong load never reads as a pass:

- after the travel, every player the script owns (both, or the leader alone
  with `--leader-only`) must be told it is in big cave 99 for two (the world
  description's kind, gate, seed, `n` 2 and its sum equal to the cave a local
  host builds) within 15 s, or the run stops there with the FAIL and no marks;
- at the end each must still be in that cave (the same epoch: no trip back
  to the hall), its last snapshot must carry enemies, and its `held` must be
  under 255 ms (its states were still reaching the host; the states carry a
  stamp for this);
- every poll that answered, after the first, must find the room's `sent` and
  each player's snapshot count risen;
- no more than a quarter of each room's polls may have failed. The line ends
  with the count either way, `failed polls 0 of 14`.

Last come lines measured by the load's own clock, not the server's, headed
`By the load's own clock (not marks of the gate)`. They are for a server
whose clock is in question: a Durable Object's moves only after I/O
(research notes 3.3), so its `gap` and `zero` may describe its clock and not
its timer.

- Per scripted player, `snapshot arrival gap ms p50, p99, max`: the time
  between one snapshot's arrival and the next over the run (from the moment
  every room was in the cave), and the time from the last snapshot to the
  end, which counts in the max, so a stall still running at the end shows.
  The host sends a snapshot every 3 steps, about every 50 ms (52 in Node,
  55 under local `wrangler dev`, where the timer is slower), so a stall of
  the room's timer shows as a long gap. So do the network's own delays and
  this process's, so these are an upper bound on the timer's. On this Mac
  (2026-12-01, 1-minute runs) p50 and p99 were 51.8 and 54 ms in Node and
  54.9 and 60 ms under local `wrangler dev`, and the max now and then
  reached 130 to 200 ms in both while the server's tick intervals and the
  ticks a second stayed steady: a single long gap is not by itself a stall.
- Per room, `ticks a second between polls min, p50, max`: the room's `ticks`
  risen between two polls that answered, over the seconds between them by
  this clock. The timer asks for 60; Node gives about 57.7 and local
  `wrangler dev` about 53.4. A timer that stalls, or a room that stops
  ticking, reads lower here whatever the server's clock says. Each poll's
  line shows it too, as `ticks 594 (+57.6/s)`.

The spec's other questions (CPU per tick, memory per room) are in the lines:
`step` is the CPU a tick takes, and the server's `rss` and `heapUsed`.

## Where the server differs from the relay and the brief

- The room is the host, so there is no pid byte and none of the relay's own
  frames (`[0, 1, 2]`, `[0, 2, 2]`, `[0, 2]`): each seat's frames go to the
  host as they are and come back as they are. A friend's page
  (`coopSocketLink`) reads that unchanged: it strips nothing, and ignores
  `[0, 1]` anyway.
- Seat 1 is whoever comes first, and only pid 1 may `travel`. Today the
  first socket in a relay room is always the leader's Worker; here a page
  that joins by code before the leader would be pid 1 and lead.
- When pid 1 leaves, the room goes on (the host forgets that player and tells
  the other `peer` with `null`); the relay ends the room when the host's
  socket goes. A room here ends when its last seat closes, or when no socket
  has taken its code within 10 minutes.
- The brief said the page's own hello makes the host join it: so it does.
  `host.recv` hears only a `hello` from a pid not joined, and joins it when
  its version and build match; today both pages send one (the leader's
  through its Worker link as pid 1). The routes and framing the brief gave
  from memory match `relay/worker.js`.
- A seat's snapshots are dropped while its socket has more than 8,192 bytes
  queued (`COOP.SOCK_FULL`), as the Worker driver drops them for the friend.
  In the Durable Object this needs the socket's `bufferedAmount`; `sockFull`
  in `/stats/CODE` says whether the last socket accepted had a number there
  (it did under local `wrangler dev`).
- Node's `setInterval(fn, 1000 / 60)` fires about every 17.4 ms, not 16.7
  (about 57.5 ticks a second). The host steps by real elapsed time, so its
  world still runs 60 steps a second; a tick now and then takes two steps.

## Where the Durable Object shell differs from the Node shell

- `GET /stats` answers 404, since each room is its own object and nothing
  lists them (the design's coordinator object is Phase 2). `load.mjs` asks
  each of its rooms instead.
- `mem` is `null`: a Worker cannot read its isolate's memory. The memory and
  CPU questions are answered from the Cloudflare dashboard
  (`docs/notes/online-play.md`).
- A room lives in the object's memory only; nothing is stored. A code whose
  object Cloudflare evicts before its first socket answers 4004 (the Node
  shell keeps a code 10 minutes). `/new` builds the room as the Node shell
  does, and a code already holding a room is not issued again: its object
  answers `/init` with 409 and another code is drawn, up to eight times.
  Any other answer from the object is passed on as it is, so a failure
  there is not retried eight times.
- Sockets are accepted with `accept()`, not the hibernation API, since a
  ticking room never hibernates. The timer is `setInterval`, passed to
  `makeRoom` as it is, with `performance.now()` for the clock. A send that
  throws counts as dropped.
- The host module needed no change: Wrangler's bundler took
  `../../dist/host.mjs` and `../room.mjs` as they are, and workerd ran the
  host, the hall's build and the big cave's build with no error.

## What a real page did (2026-12-01)

`page-join.mjs` against a `--leader-only` room: the unmodified page (this
build, `d78cbdb8`) joined by code from the room screen, was told the leader
had started, and on Start entered **the big cave for two as player 2** (seed
99, 188 enemies, the mate the leader's fighter, not away). Ten enemies moved
in three seconds and the page never showed "Waiting for the host". The page
refused nothing and logged no errors. Its screenshot showed the mage in the
cave's first room with a husk in front of it and the score line with the
ally's.

A first try had the leader at the cave's start beside the page: the page got
in, but no enemy moved in three seconds, as the start has only one enemy
within range and it was idle. Hence the leader stands in the fifth room in
`--leader-only`.

## First run (this Mac), 2026-12-01

Apple M4 Pro, 14 cores, 24 GB, macOS 26.5.1, Node 22.13.1, build `d78cbdb8`.

    npm install && node frontend/build.mjs && (node spike/node-server.mjs & echo $! > SCRATCH/dr-spike.pid) && sleep 1 && \
      node spike/load.mjs --url http://127.0.0.1:8790 --rooms 2 --minutes 2; kill $(cat SCRATCH/dr-spike.pid)

```
room server on port 8790, build d78cbdb8
2 room(s) travelled to big cave 99; running 2 min
[1s] YCENES seats 1,2 ticks 15 zero 0 | gap ms p50 17.64 p99 110.26 max 110.26 | step ms p50 0.62 p99 7.98 max 7.98 | sent 14.4 kB (+0.0 kB/s) | enemies in snaps 6/15
[1s] GKJJSS seats 1,2 ticks 7 zero 0 | gap ms p50 16.41 p99 113.99 max 113.99 | step ms p50 0.04 p99 7.41 max 7.41 | sent 12.1 kB (+0.0 kB/s) | enemies in snaps 1/1
[1s] server rss 325 MB heapUsed 199 MB
[11s] YCENES seats 1,2 ticks 591 zero 0 | gap ms p50 17.4 p99 18.88 max 110.26 | step ms p50 0.54 p99 2.05 max 7.98 | sent 135.0 kB (+12.1 kB/s) | enemies in snaps 15/15
[11s] GKJJSS seats 1,2 ticks 583 zero 0 | gap ms p50 17.31 p99 19.08 max 113.99 | step ms p50 0.45 p99 1.51 max 7.41 | sent 132.4 kB (+12.0 kB/s) | enemies in snaps 15/15
[11s] server rss 236 MB heapUsed 112 MB
[21s] YCENES seats 1,2 ticks 1168 zero 0 | gap ms p50 17.38 p99 18.65 max 110.26 | step ms p50 0.53 p99 1.18 max 7.98 | sent 259.6 kB (+12.5 kB/s) | enemies in snaps 15/15
[21s] GKJJSS seats 1,2 ticks 1160 zero 0 | gap ms p50 17.32 p99 18.91 max 113.99 | step ms p50 0.44 p99 0.94 max 7.41 | sent 257.1 kB (+12.5 kB/s) | enemies in snaps 15/15
[21s] server rss 237 MB heapUsed 109 MB
[31s] YCENES seats 1,2 ticks 1744 zero 0 | gap ms p50 17.38 p99 18.78 max 110.26 | step ms p50 0.52 p99 1.07 max 7.98 | sent 384.6 kB (+12.5 kB/s) | enemies in snaps 15/15
[31s] GKJJSS seats 1,2 ticks 1736 zero 0 | gap ms p50 17.32 p99 18.94 max 113.99 | step ms p50 0.43 p99 0.89 max 7.41 | sent 382.0 kB (+12.5 kB/s) | enemies in snaps 15/15
[31s] server rss 237 MB heapUsed 109 MB
[41s] YCENES seats 1,2 ticks 2321 zero 0 | gap ms p50 17.37 p99 18.89 max 110.26 | step ms p50 0.51 p99 1.06 max 7.98 | sent 509.3 kB (+12.5 kB/s) | enemies in snaps 15/15
[41s] GKJJSS seats 1,2 ticks 2313 zero 0 | gap ms p50 17.3 p99 18.95 max 113.99 | step ms p50 0.43 p99 0.89 max 7.41 | sent 506.8 kB (+12.5 kB/s) | enemies in snaps 15/15
[41s] server rss 238 MB heapUsed 103 MB
[51s] YCENES seats 1,2 ticks 2896 zero 0 | gap ms p50 17.38 p99 18.89 max 110.26 | step ms p50 0.51 p99 1.04 max 7.98 | sent 634.1 kB (+12.5 kB/s) | enemies in snaps 15/15
[51s] GKJJSS seats 1,2 ticks 2888 zero 0 | gap ms p50 17.31 p99 18.95 max 113.99 | step ms p50 0.43 p99 0.89 max 7.41 | sent 631.7 kB (+12.5 kB/s) | enemies in snaps 15/15
[51s] server rss 238 MB heapUsed 110 MB
[61s] YCENES seats 1,2 ticks 3473 zero 0 | gap ms p50 17.38 p99 18.78 max 110.26 | step ms p50 0.51 p99 1.03 max 7.98 | sent 758.9 kB (+12.5 kB/s) | enemies in snaps 15/15
[61s] GKJJSS seats 1,2 ticks 3465 zero 0 | gap ms p50 17.31 p99 18.95 max 113.99 | step ms p50 0.43 p99 0.89 max 7.41 | sent 753.4 kB (+12.2 kB/s) | enemies in snaps 14/15
[61s] server rss 238 MB heapUsed 104 MB
[71s] YCENES seats 1,2 ticks 4049 zero 0 | gap ms p50 17.38 p99 18.76 max 110.26 | step ms p50 0.51 p99 1.01 max 7.98 | sent 881.4 kB (+12.2 kB/s) | enemies in snaps 14/15
[71s] GKJJSS seats 1,2 ticks 4041 zero 0 | gap ms p50 17.32 p99 18.93 max 113.99 | step ms p50 0.43 p99 0.88 max 7.41 | sent 874.6 kB (+12.1 kB/s) | enemies in snaps 14/15
[71s] server rss 238 MB heapUsed 107 MB
[81s] YCENES seats 1,2 ticks 4625 zero 0 | gap ms p50 17.39 p99 18.88 max 110.26 | step ms p50 0.51 p99 1.01 max 7.98 | sent 1002.4 kB (+12.1 kB/s) | enemies in snaps 14/15
[81s] GKJJSS seats 1,2 ticks 4617 zero 0 | gap ms p50 17.33 p99 18.94 max 113.99 | step ms p50 0.43 p99 0.88 max 7.41 | sent 995.6 kB (+12.1 kB/s) | enemies in snaps 14/15
[81s] server rss 238 MB heapUsed 115 MB
[91s] YCENES seats 1,2 ticks 5202 zero 0 | gap ms p50 17.38 p99 18.88 max 110.26 | step ms p50 0.5 p99 1.01 max 7.98 | sent 1123.5 kB (+12.1 kB/s) | enemies in snaps 14/15
[91s] GKJJSS seats 1,2 ticks 5194 zero 0 | gap ms p50 17.32 p99 18.94 max 113.99 | step ms p50 0.42 p99 0.88 max 7.41 | sent 1116.6 kB (+12.1 kB/s) | enemies in snaps 14/15
[91s] server rss 238 MB heapUsed 113 MB
[101s] YCENES seats 1,2 ticks 5779 zero 0 | gap ms p50 17.38 p99 18.77 max 110.26 | step ms p50 0.5 p99 1.01 max 7.98 | sent 1244.6 kB (+12.1 kB/s) | enemies in snaps 14/15
[101s] GKJJSS seats 1,2 ticks 5771 zero 0 | gap ms p50 17.32 p99 18.91 max 113.99 | step ms p50 0.43 p99 0.88 max 7.41 | sent 1237.8 kB (+12.1 kB/s) | enemies in snaps 14/15
[101s] server rss 238 MB heapUsed 107 MB
[111s] YCENES seats 1,2 ticks 6357 zero 0 | gap ms p50 17.37 p99 18.79 max 110.26 | step ms p50 0.5 p99 1.01 max 7.98 | sent 1366.3 kB (+12.2 kB/s) | enemies in snaps 14/15
[111s] GKJJSS seats 1,2 ticks 6348 zero 0 | gap ms p50 17.31 p99 18.91 max 113.99 | step ms p50 0.43 p99 0.88 max 7.41 | sent 1358.7 kB (+12.1 kB/s) | enemies in snaps 14/15
[111s] server rss 214 MB heapUsed 103 MB
[120s] YCENES seats 1,2 ticks 6900 zero 0 | gap ms p50 17.37 p99 18.76 max 110.26 | step ms p50 0.5 p99 1.01 max 7.98 | sent 1480.1 kB (+12.1 kB/s) | enemies in snaps 14/15
[120s] GKJJSS seats 1,2 ticks 6892 zero 0 | gap ms p50 17.3 p99 18.91 max 113.99 | step ms p50 0.43 p99 0.89 max 7.41 | sent 1473.3 kB (+12.1 kB/s) | enemies in snaps 14/15
[120s] server rss 223 MB heapUsed 107 MB

The hosting gate, 2 min, 2 room(s):
  PASS tick interval p99 18.91 ms (at or under 25)
  PASS longest tick interval 113.99 ms (under 250)
  PASS ticks that found no time passed: 0 (0)
  PASS no room reset
```

Reading it:

- Four PASS marks. This is two minutes, not the gate's thirty. (This run
  predates the `load valid` line; a one-minute run after it was added printed
  the same four PASS marks and `load valid: PASS`.)
- The longest interval (110 and 114 ms) is in the first second: building the
  big cave for two on `travel`, which runs inside `host.recv` and holds the
  room's next tick. In Node every room shares one thread, so one room's
  build also holds every other room's tick; the two rooms here were built
  one after the other. After that the longest interval is under 20 ms.
- `sent` is about 12 kB a second a room for two players, so about 6 kB a
  second each, as `frontend/tools/host-bench.mjs` measured. A snapshot carries only
  the enemies within 45 m or awake: 14 or 15 of the 188 here, not all.
- A tick's CPU (`step`) is about 0.5 ms at p50 and 1 ms at p99 once the
  fight has settled; the 7 to 8 ms max is the first ticks after the build.
- The server with two big-cave rooms holds about 240 MB resident and
  110 MB of heap; the first poll's 325 MB is the builds' garbage.

## The Durable Object under local `wrangler dev` (this Mac), 2026-12-01

**These marks only prove the code runs in the Workers runtime. They are not
the gate's:** local `wrangler dev` advances its clock freely and enforces no
limits, so `zero`, the CPU limit and memory are not tested here. The gate's
run is on Cloudflare (`docs/notes/online-play.md`).

Wrangler 4.168.0, the same machine and build (`d78cbdb8`) as above.
`wrangler dev` was started as `frontend/tests/lib/relay.mjs` starts the relay (its own
process group, a clean `--persist-to` directory, metrics off) and stopped
with its group after.

    cd spike/do && npx wrangler dev --port 8791 --ip 127.0.0.1 --persist-to SCRATCH/do-state
    node spike/load.mjs --url http://127.0.0.1:8791 --rooms 2 --minutes 2

```
2 room(s) travelled to big cave 99; running 2 min
[1s] ZJ7K92 seats 1,2 ticks 13 zero 0 | gap ms p50 20 p99 110 max 110 | step ms p50 2 p99 6 max 6 | sent 14.3 kB (+0.0 kB/s) | enemies in snaps 6/15
[1s] HBB2MN seats 1,2 ticks 6 zero 0 | gap ms p50 20 p99 111 max 111 | step ms p50 0 p99 5 max 5 | sent 12.1 kB (+0.0 kB/s) | enemies in snaps 1/1
[1s] the server reports no memory (a Durable Object cannot read its own)
[11s] ZJ7K92 seats 1,2 ticks 542 zero 0 | gap ms p50 19 p99 22 max 110 | step ms p50 1 p99 3 max 6 | sent 134.6 kB (+12.0 kB/s) | enemies in snaps 15/15
[11s] HBB2MN seats 1,2 ticks 535 zero 0 | gap ms p50 19 p99 22 max 111 | step ms p50 0 p99 3 max 5 | sent 130.8 kB (+11.9 kB/s) | enemies in snaps 15/15
[21s] ZJ7K92 seats 1,2 ticks 1077 zero 0 | gap ms p50 19 p99 21 max 110 | step ms p50 0 p99 3 max 6 | sent 259.1 kB (+12.4 kB/s) | enemies in snaps 15/15
[21s] HBB2MN seats 1,2 ticks 1070 zero 0 | gap ms p50 19 p99 21 max 111 | step ms p50 0 p99 2 max 5 | sent 255.7 kB (+12.5 kB/s) | enemies in snaps 15/15
...
[111s] ZJ7K92 seats 1,2 ticks 5896 zero 0 | gap ms p50 19 p99 21 max 110 | step ms p50 0 p99 1 max 6 | sent 1353.0 kB (+11.7 kB/s) | enemies in snaps 13/15
[111s] HBB2MN seats 1,2 ticks 5890 zero 0 | gap ms p50 19 p99 21 max 111 | step ms p50 0 p99 1 max 5 | sent 1359.9 kB (+12.1 kB/s) | enemies in snaps 14/15
[120s] ZJ7K92 seats 1,2 ticks 6400 zero 0 | gap ms p50 19 p99 21 max 110 | step ms p50 0 p99 1 max 6 | sent 1464.1 kB (+11.8 kB/s) | enemies in snaps 13/15
[120s] HBB2MN seats 1,2 ticks 6393 zero 0 | gap ms p50 19 p99 20 max 111 | step ms p50 0 p99 1 max 5 | sent 1473.7 kB (+12.1 kB/s) | enemies in snaps 14/15

The hosting gate, 2 min, 2 room(s):
  PASS tick interval p99 21 ms (at or under 25)
  PASS longest tick interval 111 ms (under 250)
  PASS ticks that found no time passed: 0 (0)
  PASS no room reset
  load valid: PASS (big cave 99 for two, players playing, snapshots flowing)
```

(The lines from 31 s to 101 s are left out; they read as those around them.)

Reading it:

- It runs: the host module loads in workerd, `POST /new` builds the hall
  (35 ms for the request), the travel builds the big cave for two in the
  object, and both rooms send about 12 kB a second, as in Node.
- Every time is a whole number of milliseconds: workerd's
  `performance.now()` moves in 1 ms steps even locally. So `step` reads 0
  or 1 ms once the fight settles and cannot measure a tick's CPU here; on
  Cloudflare the clock moves only after I/O (research notes 3.3), so expect
  it to read 0 there.
- `setInterval(fn, 1000 / 60)` fired about every 19 ms (6,400 ticks in 2
  minutes, about 53 a second; Node fires about every 17.4 ms). The host steps
  by real elapsed time, so the world still runs 60 steps a second.
- The longest interval (110 and 111 ms) is the big cave's build on `travel`,
  as in Node.

A real page against it, the same day: a `--leader-only` room for one minute
on the local object, and `page-join.mjs --relay ws://127.0.0.1:8791 --port
8792`. The page joined by code as player 2, entered the big cave (seed 99,
188 enemies, the mate the leader's fighter, not away), saw 10 enemies move in
3 seconds and never showed "Waiting for the host"; its screenshot showed the
mage in the cave with a husk ahead. The leader's own marks were four PASS and
`load valid: PASS`, and `/stats/CODE` gave `sockFull: true`.
