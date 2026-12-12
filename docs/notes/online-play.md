# Online play, Phase 0 (`07g_linklog.js`, `frontend/tools/host-bench.mjs`, `spike/`)

Co-op rooms are moving from the host player's page to a server. The design is
`docs/superpowers/specs/2026-12-01-online-play-design.md` (the spec below) and
the research behind it is `research_notes/Fullstack revitalisation/online_play.md`
(the research notes; "notes 7" is its section 7). Phase 0 measures before
anything is built. This file is the sheet the owner follows to take those
measurements, and the place their results are written.

What was built for Phase 0, and where its detail lives:

- **The link log** (`frontend/src/07g_linklog.js`, fed by `07c`, copied out by two
  buttons in `08e`). Every co-op page keeps 10 s windows of round trip,
  snapshot gaps, holds and frame time. `coop.md`, "The link log".
- **The host module** (`frontend/dist/host.mjs`, written by every build) and its bench
  (`frontend/tools/host-bench.mjs`). `coop.md`, "The host copy".
- **The room spike** (`spike/`, throwaway): one room driver, a Node shell, a
  Durable Object shell, scripted players and a load script that prints the
  hosting gate's marks. `spike/README.md`.

## What Phase 0 is for

To choose where co-op rooms run, and whether one WebSocket is good enough,
from measurements on real networks rather than from the lag rig alone. Two
gates decide it. Both are copied from the spec.

**The hosting gate.** The spike passes when, over 30 minutes with two
big-cave rooms for two running:

- the tick interval's p99 is at or under 25 ms and its longest gap under
  250 ms (`COOP.TICK_MAX`);
- elapsed time is never zero on a tick, or a workaround makes it so;
- no room is reset for memory;
- and a tick's CPU stays far inside the limit.

If it passes, the Durable Object is primary and the home box is fallback. If
it fails, the home box is primary, and the Durable Object shell of Phase 2 is
built only if the failure is one a room of one or a small cave avoids;
otherwise Phase 2 is dropped and the owner is told co-op depends on the home
line alone. The assistant reads the numbers and reports them; the owner rules
on a borderline result.

**The transport gate.** If the repeated phone session still shows more than
about six visible holds a minute with the adaptive delay in, the transport
question reopens with the owner before Phase 1, since neither host can carry
anything but a WebSocket.

The results of both gates go in **Results** below, and, once decided, into
`coop.md` as well, as the spec asks.

## The owner's sessions

**First, the link log must be on the public site.** The sessions use the
game as published at https://maxjlerman.github.io/dungeon-raze/, and the
link log reaches that site only when branch `feat/online-phase0` is merged
to `main` (a push to `main` publishes the page, about a minute later). To
check it is there: start a co-op room and open the pause screen; it has a
**Copy connection log** button. Both players must reload the page after the
merge, so that both run the same build (a host refuses a page of another
build and says so).

You need a second person for every session, and a phone with mobile data for
sessions 2 and 4. Each session is about 20 minutes plus setting up.

### Every session: starting a room

The host:

1. Opens https://maxjlerman.github.io/dungeon-raze/ (reload it if it was
   already open).
2. Presses **Play online**, then **Host a room**, and sends the friend the
   code or the invite link (**Copy code** or **Copy invite link**).
3. Chooses a class and presses **Start**, which enters the hall.

The friend:

1. Opens the invite link, or opens the site, presses **Play online**, types
   the code and presses **Join with a code**.
2. Chooses a class and presses **Enter the hall** (or **Enter the dungeon**
   if the host is already in a cave).

The host then walks down E's corridor and into the cave's arch, which takes
both players into the big cave for two.

### Every session: writing it down

Everything below goes in `reports/online-sessions/`, a folder in the
repository that git ignores: the files stay on your machine and are never
committed, as they describe a second person's device, browser and network.
What gets committed is the **Results** tables at the end of this file, which
the assistant fills in from them.

Before you start, make a text file
`reports/online-sessions/<date>-<n>-notes.txt` (the date as `2026-12-05`,
`<n>` the session's number below) and put in it:

- for each player: the device, the browser, and the network (home Wi-Fi,
  mobile data, which provider);
- the clock time you started;
- the clock time of anything the session asks you to do (hiding the tab,
  switching network), and of anything odd either of you saw: enemies
  freezing or jumping, "Waiting for the host", the partner vanishing, the
  room ending.

Check this on the day: opening
https://dungeon-raze-relay.dungeon-raze.workers.dev/cdn-cgi/trace may show a
`colo=` line, which names the Cloudflare location that player reaches. If it
shows a page with that line, write the line down for each player; if not,
skip it.

### Every session: copying the logs

**Both players copy their own log**, the host's and the friend's. The
friend's log is the one that carries the round trip: the host's page talks
to its own dungeon without the network, so its round trip reads empty
(`null`) or a stray small number, which is expected. (The round trip reads up
to one step of the host's, about 17 ms, short, 8 on average: the host counts
how long it held a state in whole steps. On the host's own page that leaves
nothing; on the friend's it is small against a network's.)

- **During the run** (best, as it holds everything): open the pause screen
  (Esc on a computer, the Pause button at the top right on a phone, Menu or
  Options on a pad) and press **Copy connection log**. It reads "Copied".
  Co-op does not pause the dungeon, so do it back in the hall or once a
  fight is over.
- **After leaving the room**: on the main menu press **Play online**; the
  last button on that screen is **Copy last connection log**. It copies the
  last **three** rooms that browser played in, oldest first. Each is saved
  every 10 seconds and again when the room ends (left, lost or ended by the
  host), so a room that ended holds everything; only a tab closed in the
  middle of a room loses up to its last 10 seconds. A room that ends before
  anything arrived from the dungeon (a mistyped code, a full room, Host a
  room and then Back at once) is not saved and pushes nothing out; a fourth room
  that played pushes out the oldest. A private window may not keep it at
  all, so copy from the pause screen there.
- If a button reads "Copy failed", the browser refused the clipboard. Try
  once more; if it still fails, write that down.

**Where to paste it.** The log is one long line of JSON (from the room
screen, a list of up to three logs; paste it as it is, and the assistant
picks the session's by its start time and your notes' clock times). Paste
it into `reports/online-sessions/<date>-<n>-<host|friend>.json`, for
example `reports/online-sessions/2026-12-05-2-friend.json`. From a phone,
paste it into an email or message to yourself and save it on the computer. A session
done in several parts (a second browser, a second try) adds a letter:
`2026-12-05-3b-host.json`. The log holds timings, the build and the
browser's own description of itself (its user agent), nothing else.

### Session 1: two computers in two homes, 20 minutes, through a boss

The baseline for the relay path (notes 7, session 1).

- Host: on a computer at home. Friend: on a computer in another home in the
  same country.
- Play the big cave together through to the Warden and fight it, for at
  least 20 minutes in all.
- Both copy their logs at the end, in the hall or from the pause screen.

Expected: the friend's round trip under 80 ms and no holds. If not, the relay
path itself is at fault.

### Session 2: a phone on mobile data as the friend, 20 minutes

Whether TCP stalls show on a real mobile link (notes 7, session 2). **This
session decides the transport gate.**

- Host: on a computer on home Wi-Fi. Friend: on a phone with **Wi-Fi
  turned off**, on mobile data.
- If the phone, on joining or on entering the cave, shows "This browser
  built a different cave from the host's", that is a finding in itself (the
  design asks for the cave's check to be tried on a real phone): write down
  the phone's model and its browser, with the version if you can find it,
  and the clock time. The room cannot go on from there; try the session
  again on another phone or browser if there is one.
- Play for 20 minutes. Spend some of it moving about (walking, on a bus) or
  where the signal is weak, and write down when.
- Both copy their logs at the end. The friend's is the one that counts.

How it is read (notes 7): **under about 2 holds a minute, each under
100 ms, the WebSocket is fine.** More than that: the adaptive draw delay is
built (spec, Phase 0 step 5) and this session is repeated with it. **Still
over about 6 a minute** with the delay in: the transport question reopens
before Phase 1.

### Session 3: the host hides its tab for 10 s, 1 minute and 6 minutes

Whether the dungeon in the host's page keeps running when the page is hidden
(notes 7, session 5).

- Host: on a computer, in Chrome. Friend: anywhere, on a computer is easiest.
- Go into the cave and stand near enemies. The host then switches to another
  tab (so the game's tab is hidden, not just behind another window) for
  10 seconds, comes back, waits a minute, hides it for 1 minute, comes back,
  waits a minute, and hides it for 6 minutes. The host writes down the clock
  time of each hide and return.
- The friend keeps watching the enemies and writes down, for each hide:
  whether the enemies stopped, whether "Waiting for the host" showed, and
  whether the room ended.
- Both copy their logs after the last return (or, if the room ended, from
  **Copy last connection log**).
- If there is time, repeat it as 3b, 3c and so on: Chrome with Energy Saver
  on (check on the day where Chrome's settings keep it), Safari on a Mac,
  Firefox. Each is its own room and its own files.

Expected: any browser where the enemies stop for the friend confirms that
rooms must leave the player's page.

### Session 4: a phone switches from Wi-Fi to mobile data mid-fight

What a network change does today, which sets the target for resume (notes 7,
session 6).

- Host: on a computer. Friend: on a phone, on Wi-Fi, with mobile data on.
- As in session 2: if the phone shows "This browser built a different cave
  from the host's", write down its model and browser; that is a finding.
- In a fight in the cave, the friend turns Wi-Fi off. Write down the clock
  time, how long until the phone showed anything, and what it showed.
- Expected today: the friend's room ends ("lost") after about 10 seconds
  (`COOP.GONE`) and the friend has to join again as a new player.
- **Before joining again**, the friend copies **Copy last connection log**
  from the Play online screen and pastes it as `<date>-4-friend.json`. The
  phone keeps the last three rooms, so a copy made after the next join
  still holds this one, but copying first is the simplest way not to lose
  it.
- If there is time, the same again as 4b, 4c and so on, each with its log
  copied before the next join: aeroplane mode for 5 seconds, then the screen
  locked for 5 seconds and for 30 seconds.
- The host copies its log at the end.

## The Durable Object run

The spike's room in a Cloudflare Durable Object, run by the owner against
Cloudflare for real. Local `wrangler dev` (as in `spike/README.md`) only
proves the code loads: it advances its clock freely and enforces no limits.
This run is the hosting gate's main evidence. Allow about two hours and a
half.

**Before you start.**

- The deployed spike has no origin check and no rate limit: anyone who
  finds its address can open rooms on it, and every room draws on the same
  account's daily free allowance as the live relay. So it is deleted the
  same day (step 7), as the tunnel is stopped on the home box day.
- Do it on a day with no co-op session. The Free plan's daily allowance is
  per account, so this run shares it with the relay, and it resets at 00:00
  UTC (`relay/README.md`, What it costs). By that page's counting (incoming
  messages billed 20 to 1), a room of two scripted players sends 60 frames a
  second, about 5,400 Durable Object requests in 30 minutes; the whole run
  below is about 32,000 of the Free plan's 100,000 a day.
- A computer that stays awake: on a Mac, put `caffeinate -i` in front of each
  `node spike/load.mjs` command below.
- From the repository root, on `main` after the merge:

      git pull
      npm install
      node frontend/build.mjs

  `node frontend/build.mjs` is needed: the spike imports `frontend/dist/host.mjs`, and `frontend/dist/`
  is not committed.

**1. Deploy it.**

    cd spike/do
    npx wrangler login
    npx wrangler deploy --name dr-room-spike
    cd ../..

`wrangler login` opens a browser to sign in to Cloudflare, as for the relay;
skip it if Wrangler says you are signed in. The deploy prints the Worker's
address, `https://dr-room-spike.<subdomain>.workers.dev` (the relay's is
`dungeon-raze-relay.dungeon-raze.workers.dev`, so `<subdomain>` is probably
`dungeon-raze`). Write down whether the deploy succeeded on the Free plan,
and copy any message about the plan or about Durable Objects word for word.

Make a folder for the output: `mkdir -p reports/online-sessions`. Below,
`ADDR` stands for the address the deploy printed.

**Watch its log during every run below.** In a second terminal, at the
repository root:

    npx wrangler tail dr-room-spike | tee reports/online-sessions/<date>-do-tail.txt

It streams each request and any error the Worker throws, live, until you
stop it with Ctrl+C (the spike stores no logs; `tail` still streams). Leave
it running through steps 2 to 6. Check this on the day: that it starts (it
needs the login of step 1), and whether Cloudflare counts it against
anything. Anything it shows in red, or any line with "exception", is worth
keeping; the file keeps it.

**2. One room for 10 minutes** (for the memory of one room on the
dashboard):

    node spike/load.mjs --url ADDR --rooms 1 --minutes 10 | tee reports/online-sessions/<date>-do-1room.txt

**3. The gate's run: two rooms for 30 minutes.**

    node spike/load.mjs --url ADDR --rooms 2 --minutes 30 | tee reports/online-sessions/<date>-do-2rooms.txt

It prints a line per room every 10 seconds, then the four marks and a
line, `load valid: PASS` or `FAIL`. A `FAIL` there means the load was not the
one meant, so the marks above it do not count; keep the output either way.
A poll that gets no answer within 5 seconds (Wi-Fi drops one now and then)
is counted, not taken as a reset: the `load valid` line ends with `failed
polls N of M`, and the run still stands unless more than a quarter of a
room's polls failed.

Last come lines headed **By the load's own clock (not marks of the
gate)**: for each scripted player the time between snapshots arriving
(p50, p99, max), and for each room the ticks a second between polls, both
timed by your computer, not by Cloudflare. **Read the third mark first**,
`ticks that found no time passed` (the `zero` of the lines). If it is not
0, the room found its own clock standing still, so the tick
interval marks above (`gap`) measure Cloudflare's clock, not the timer, and
these lines are the ones to trust. Ticks a second steady between polls
and near this Mac's figures (Node about 58, local `wrangler dev` about 53)
mean the timer ran. Snapshot gaps are the second check: on this Mac their
p50 and p99 were 52 and 54 ms in Node and 55 and 60 ms under local
`wrangler dev`, while their max reached 130 to 200 ms now and then in both,
with the ticks steady, so a single max of that size is not a stall; a p99
well above 60 ms, or ticks a second that drop, is. Write both down either
way. The snapshot gaps include the network's own delays, so they are an
upper bound on the timer's.

**4. A real page in the room.** As on the home box day (its step 5), on a
computer with Chrome, so that the link log goes once through a real Durable
Object. About 1,800 Durable Object requests (a scripted leader and a page,
each sending 30 frames a second, for 10 minutes).

1. In a terminal at the repository root:
   `node spike/load.mjs --url ADDR --rooms 1 --minutes 10 --leader-only | tee reports/online-sessions/<date>-do-page-leader.txt`.
   It prints `room 1: code XXXXXX`.
2. Open https://maxjlerman.github.io/dungeon-raze/, open Chrome's developer
   console (View, then Developer, then JavaScript Console), and type
   `DF.coopRelay("wss://dr-room-spike.<subdomain>.workers.dev")` with the
   deploy's address, `wss://` in place of `https://`. Press Enter.
3. **Play online**, type the code, **Join with a code**, choose a class and
   enter. The scripted leader takes you into the big cave; play there for
   5 minutes.
4. Copy the log from the pause screen into
   `reports/online-sessions/<date>-do-page-friend.json`, then reload the
   page (which puts the relay back).

**5. Three rooms for 30 minutes**, the same as step 3 with `--rooms 3` into
`<date>-do-3rooms.txt`. Three busy rooms may not fit one isolate's 128 MB
(spec, Open risks); if so, rooms vanish and the "no room reset" mark fails,
which is the answer.

**6. A deploy during a run.** Start one room for 5 minutes:

    node spike/load.mjs --url ADDR --rooms 1 --minutes 5 | tee reports/online-sessions/<date>-do-deploy.txt

About 2 minutes in, in a third terminal at the repository root, run
`cd spike/do && npx wrangler deploy --name dr-room-spike`. Check this on
the day: if Wrangler says there was nothing to deploy, add a blank line to the end of
`spike/do/worker.js`, deploy again, and undo the blank line afterwards.
Write down the clock time of the deploy. The load's output will show what
happened to the live room: sockets closed early (with their close codes), the
room "gone from the server", or nothing.

**7. Take it down.** Stop the `tail` of step 1 with Ctrl+C, then, at the
repository root:

    npx wrangler delete dr-room-spike

The Worker's name is spelled out so that the command cannot act on another
Worker, such as the live relay, if it is run from the wrong folder. Check
this on the day that it asks you to confirm and names `dr-room-spike` in
the question (answer no if it names anything else), and that
`dr-room-spike` is gone from the dashboard afterwards.

**What cannot be read from inside, and where to look instead.**

- **CPU per tick.** The room times each tick with `performance.now()`
  (`step` in the load's lines), but on Cloudflare that clock only moves
  after I/O (notes 3.3), so expect `step` to read 0 there; even under local
  `wrangler dev` it moves in whole milliseconds. The real figure is the CPU
  time Cloudflare records for the Worker. Before step 7, open the Cloudflare
  dashboard, Workers & Pages, then `dr-room-spike`, and screenshot every
  graph of CPU time you can find (check on the day where they are, and
  whether the Durable Object has its own). Save them in
  `reports/online-sessions/`.
- **Isolate memory.** A Worker cannot read its own memory, so the load says
  "the server reports no memory". Look in the same place for any memory
  figure (check on the day whether there is one). If there is none, the
  memory answer is indirect: rooms that run 30 minutes without vanishing fit.
- **Whether it ran on the Free plan.** The answer is whether steps 1 to 5
  ran. The Free plan's CPU limit for a Durable Object is not settled in
  Cloudflare's own pages (notes 3.3), and building the big cave takes about
  110 ms in one message, so a failure on Free is possible. **If it does not
  run on Free, stop and write down what failed.** Moving to Workers Paid
  (about $5 a month) is your decision, and the design puts the domain and a
  rate-limiting rule first: the Paid plan has no spending cap, and the relay
  on the same account would become billable as well (`relay/README.md`,
  Abuse).

## The home box day

The same room server under Node on the owner's home Linux box, reached
through Cloudflare. Allow a day: most of it is waiting for the busiest hour
of the house.

**On the box, once.** It needs Node 22 (this Mac ran 22.13.1; install it the
way you prefer), git, and the repository (`MaxJLerman/dungeon-raze` on
GitHub, cloned the way you clone it on the Mac). Then, in it:

    npm install
    node frontend/build.mjs

Build from the same commit the Pages site was published from (`main` after
the merge), so that a real page joining the box has the same build stamp.

**1. The bench** (the step time and memory on this hardware, notes 9):

    mkdir -p reports/online-sessions
    node --expose-gc frontend/tools/host-bench.mjs | tee reports/online-sessions/<date>-homebox-bench.txt
    lscpu >> reports/online-sessions/<date>-homebox-bench.txt
    free -h >> reports/online-sessions/<date>-homebox-bench.txt

**2. The room server**, in its own terminal on the box (it listens on port
8790 on the box itself only, 127.0.0.1, not on the home network, until you
stop it with Ctrl+C; the tunnel below runs on the same box, so that is all
it needs):

    node spike/node-server.mjs

**3. A quick tunnel**, in a second terminal on the box. Install `cloudflared`
first (check on the day how Cloudflare says to install it on your Linux).
Then:

    cloudflared tunnel --url http://127.0.0.1:8790

It prints a throwaway `https://<random words>.trycloudflare.com` address. It
needs no domain and no Cloudflare account, and the address changes every
time it starts. Anyone who has the address can open rooms on the box while
it runs, and the spike server has no rate limits, so stop both (Ctrl+C) when
the day is done. A named tunnel on your own domain comes later, when the box
serves real rooms: it waits for the domain (you are still choosing the
game's name), and so does the rate-limiting rule the design wants in front
of the Worker before the Workers Paid plan.

Below, `TUNNEL` stands for that address.

**4. The load through the tunnel, from another network.** On another
computer that is **not** on the home network (a laptop tethered to a phone's
mobile data, or at a friend's house), with the repository built as above:

    node spike/load.mjs --url TUNNEL --rooms 2 --minutes 30 | tee reports/online-sessions/<date>-homebox-2rooms.txt

On mobile data this uses about 50 MB (two rooms at about 12 kB a second).
Run it at the busiest hour of the house if you can, and write down what else
was using the line. Cloudflare says its tunnels carry WebSockets (notes
3.5); whether a quick tunnel does is checked by this step itself, since the
load stops with `load valid: FAIL` if its sockets cannot get through.

**5. A real page through the tunnel, for the round trip.** Still on the
other network, on a computer with Chrome:

1. In a terminal there:
   `node spike/load.mjs --url TUNNEL --rooms 1 --minutes 10 --leader-only`.
   It prints `room 1: code XXXXXX`.
2. Open https://maxjlerman.github.io/dungeon-raze/, open Chrome's developer
   console (View, then Developer, then JavaScript Console), and type
   `DF.coopRelay("wss://<random words>.trycloudflare.com")` with the
   tunnel's address, `wss://` in place of `https://`. Press Enter.
3. **Play online**, type the code, **Join with a code**, choose a class and
   enter. The scripted leader takes you into the big cave; play there for
   5 minutes.
4. Copy the log from the pause screen into
   `reports/online-sessions/<date>-homebox-tunnel-friend.json`.
5. Reload the page (which puts the relay back), and on the same computer and
   network join a normal room hosted by someone else, through the relay, for
   5 minutes. Copy that log into `<date>-homebox-relay-friend.json`. The two
   round trips are compared.

A phone cannot do step 5 yet: the page has no way to point a phone at
another server without a console.

**The four facts to write down** (in `<date>-homebox-notes.txt`):

1. **CPU and memory**: the bench's output and the `lscpu` and `free -h`
   lines (step 1).
2. **Upload speed at the busiest hour**: run a speed test on the box three
   times at the house's busiest hour, and write down each upload figure.
   How steady it is matters as much as how fast.
3. **Whether the line has a public address**: the WAN address on the
   router's own status page, against the address a "what is my IP" site
   shows from the box. The same means a public address; different means the
   provider shares one (carrier-grade NAT), which a tunnel works through but
   a forwarded port does not (notes 3.5).
4. **The round trip through the tunnel against the relay's**: the two logs
   of step 5.

## Results

The assistant fills these in from the files in `reports/online-sessions/`.

### The hosting gate

| Measure | Pass mark | Durable Object, 2 rooms, 30 min | Durable Object, 3 rooms, 30 min | Home box via tunnel, 2 rooms, 30 min |
| --- | --- | --- | --- | --- |
| Tick interval p99 | at or under 25 ms | | | |
| Longest tick interval | under 250 ms | | | |
| Ticks with no time passed | 0, or a workaround | | | |
| No room reset | none | | | |
| CPU per tick | far inside the limit | | | |
| Memory | no reset for memory | | | |
| `load valid` (and failed polls) | PASS | | | |
| Snapshot arrival gap p99, max (the load's clock) | (read when `zero` is not 0) | | | |
| Ticks a second between polls (the load's clock) | (read when `zero` is not 0) | | | |
| Ran on the Free plan | (a finding) | | (n/a) | (n/a) |
| A deploy during a run | (a finding) | | (n/a) | (n/a) |
| A real page as the friend: round trip p50, p95; holds a minute | (a finding) | (DO step 4) | (n/a) | (home box step 5) |

**First data, not the gate's.** Both runs were on this Mac (Apple M4 Pro,
Node 22.13.1, build `d78cbdb8`) for 2 minutes, not 30; the full output is in
`spike/README.md`.

| Measure | Node shell, 2 rooms, 2 min | Durable Object under local `wrangler dev`, 2 rooms, 2 min |
| --- | --- | --- |
| Tick interval p50, p99 | 17.4 ms, 18.9 ms | 19 ms, 21 ms (whole ms) |
| Longest tick interval | 114 ms (the big cave built on travel) | 111 ms (the same) |
| Ticks with no time passed | 0 | 0 (local dev's clock runs freely) |
| No room reset | none | none |
| Sent per room | about 12 kB/s | about 12 kB/s |
| Host step | p99 about 1 ms in the run; 1.8 ms p99 in `frontend/tools/host-bench.mjs` | whole ms only: p99 1 to 3 ms |
| Memory | 44.8 MB of heap per big-cave room (`frontend/tools/host-bench.mjs`; after `feat/figures-off-host` a room measured 41.7 MB); the server about 240 MB resident with two | not readable from inside |
| `load valid` | PASS | PASS |

**Found on the way, for Phase 1:**

- In one Node process shared by several rooms, one room's cave build (about
  110 ms, on `travel`) stalls every other room's tick for as long. The Node
  shell of Phase 1 needs the build off the shared thread, or few rooms per
  process.
- In workerd `performance.now()` moves in whole milliseconds even locally, so
  a room there cannot time its own tick; CPU per tick has to come from the
  dashboard.
- Under local `wrangler dev`, `setInterval(fn, 1000 / 60)` fires about every
  19 ms (about 53 ticks a second; Node about 17.4 ms). The host steps by
  real elapsed time, so its world still runs 60 steps a second.

### The transport gate (the sessions)

| Session | Date | Host: device, browser, network | Friend: device, browser, network | Friend's round trip p50, p95 | Holds a minute | Longest hold | What was seen |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1, two homes | | | | | | | |
| 2, phone on mobile data | | | | | | | |
| 2 again, with the adaptive delay (if built) | | | | | | | |
| 3, host's tab hidden | | | | | | | |
| 4, Wi-Fi to mobile data | | | | | | | |

**The phone's cave.** Whether a phone built the same cave as the host
(the spec's open risk; "This browser built a different cave from the
host's" if not).

| Session | Phone model | Browser and version | Same cave as the host? |
| --- | --- | --- | --- |
| 2 | | | |
| 4 | | | |

### The home box

| Fact | Result |
| --- | --- |
| CPU and memory | |
| Host step and memory per room (bench) | |
| Upload at the busiest hour (three tests) | |
| Public address (WAN against "what is my IP") | |
| Round trip p50, p95: tunnel against relay | |
