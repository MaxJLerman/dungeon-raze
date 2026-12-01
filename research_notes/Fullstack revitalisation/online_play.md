# Online play: where the simulation runs, the transport, smoothness and robustness

Research notes, written 2026-12-01 against commit `2d7d30c`. Nothing in the repo was changed and nothing was deployed. Web pages were read on 2026-12-01 through a fetch tool that summarises the page, so a figure that money depends on should be rechecked on the linked page.

Every claim carries one of four marks:

- **(S)** read on a source page today, numbered in the list at the end.
- **(R)** read in the repo (file named).
- **(M)** measured here today in Node, script in section 9.
- **(I)** my inference or arithmetic from the above. Assumptions are stated beside it.

The authority model is taken as settled (each page owns its player and judges hits on itself, the host owns enemies, own hits show at once). Nothing here reopens it. This file builds on `research_notes/Multiplayer and engine options/browser_networking_stack.md` and `coop_action_netcode_models.md` and does not repeat them.

**The owner's constraints, as updated during this research (2026-12-01):**

- Rooms are capped at **2 players**, strictly co-op. Every figure below is for 2 players in a room, or 1 for a solo run.
- **Solo play needs a live connection too**; a server that runs or supervises solo runs is acceptable, and working offline is not required.
- The budget is **about £10 to £15 a month, £20 at most**, thought of as a subscription. Dollar prices are converted at an assumed £1 = $1.30, which was not looked up.
- The owner has **Linux hardware at home that can run all the time**; it is evaluated as a host in section 3.5.
- The **single-file page and the no-dependency rule are retired**: a build step, npm packages and separately served assets are allowed (section 3.9).

## 1. Short answer

- **(I) Recommendation.** Cloudflare stays the front door for everything: the page, the API, accounts, a room directory and room tickets. **Co-op rooms leave the player's browser and run on a server. Solo stays simulated on the player's machine and is supervised by the API** (a server-issued ticket and seed, timed heartbeats, checks at the end). The room server is written once around the existing host copy with two thin shells, a Node process and a Durable Object, because the host copy already loads in both.
- **(I) Where the rooms run: the Durable Object first, the home box second.** The object has the better uptime and sits near the players, and £15 a month buys about 2,500 two-player room-hours. The home box behind a Cloudflare Tunnel is the staging server from day one and the fallback: it has no platform unknowns, costs nothing more, and cannot run up a bill. **If the one or two day Durable Object spike fails on memory, timers, the clock or the CPU limit, the home box becomes the primary and the object the fallback.**
- **(I) Keep the single WebSocket.** The network never delays the player's own character in this model, so what loss costs is a short freeze of enemies and the partner, about one round trip to the nearest Cloudflare location per lost packet. Neither a Durable Object, a Cloudflare Tunnel nor Tailscale Funnel can carry anything else; only a forwarded port at home or a rented server can.
- **(I) The documented limits that matter most:** the 128 MB memory cap is per isolate and an isolate can hold several room objects, against a measured 58 MB per big-cave room; a ticking room never hibernates, so it is billed 128 MB of duration every second, about $0.0058 an hour; `eval` and `new Function` are refused in Workers, which is how the host copy is loaded today; a deploy or runtime update resets a live object with no shutdown hook; Cloudflare "may restart servers, which terminates WebSockets connections", so resume is needed on every path; and nothing caps Durable Object spending.
- **Evidence is thin** on real mobile loss rates (no usable dataset was found), on whether a Web Worker's timers keep running in a hidden tab, on iOS Safari's behaviour, on tick timing inside a Durable Object, and on the owner's own home line. Section 8 lists what only a test can settle.

## 2. What the repo and a measurement say about the host copy

| Fact | Value | Mark |
| --- | --- | --- |
| Host step, big cave 99, two players (one at the start, one five rooms on), 3,600 steps | mean 0.333 ms, p50 0.310, p99 0.588, max 2.41 ms | (M); the notes say about 0.35 ms (R, `docs/notes/coop.md`) |
| Host step, big cave 99, both players in the boss chamber | mean 0.297 ms, p99 0.415, max 2.00 ms | (M) |
| Host step, small cave 99, one player (a solo run) | mean 0.026 ms, p99 0.09 to 0.11, max 0.7 to 1.7 ms | (M) |
| CPU per room-second at 60 steps a second | about 20 ms for a big cave for two (2% of one M4 Pro core), about 1.6 ms for a solo small cave | (I) from the rows above |
| Earlier audit, heavier fights | 0.19 ms a step in the cave with 32 to 47 enemies awake, 0.67 ms in the sewer with 93 to 109 awake | (R, `reports/Multiplayer and engine options.md`) |
| Host build of a big cave | 89 ms here; 60 to 120 ms in the notes | (M), (R) |
| Host source size | 757,377 characters | (M) |
| Memory held by one live big-cave room for two | about 45 MB of JavaScript heap plus about 13 MB of typed arrays, so about 58 MB (mean over 10 rooms, after forced collection) | (M) |
| Memory held by one live small-cave room | about 21 MB of heap | (M) |
| Snapshot size, two players | 48 to 200 bytes in quiet spots (1 to 9 enemies in range); the lag rig's largest was 612 bytes | (M); (R, same report) |
| Bytes sent to each client, two players | 1.0 to 6.3 kB/s in quiet spots at 20 snapshots a second; the lag rig found 5.0 to 12.0 kB/s at the most crowded spots (14 to 31 enemies in range) | (M); (R) |
| Bytes a client sends | a 23-byte state 30 times a second, 0.7 kB/s, plus events | (R, `coop.md`) |
| Largest world arrays the host keeps | `pos` 7.05 MB (Float32Array), `col` 2.35 MB | (M) |

Caveats (I): the measurement's players stood still and few enemies were awake (1 to 9), so a real fight costs more; the audit's 0.67 ms sewer figure is the better upper guide. The machine is an Apple M4 Pro under Node 22.13.1; a cloud vCPU or an older home machine is slower per thread by a factor I assume to be 2 to 4 and did not measure. `dist/index.html` was the build of 2026-11-30 13:26, a few commits behind `2d7d30c` (the later commits touch the grove, not the cave host).

**Superseded: sizing at 5 players.** Before the cap was set at 2, a run with five scripted players was measured: the host took five joins, a step cost 0.30 to 0.36 ms, a snapshot 181 to 770 bytes and each client 3.6 to 15 kB/s. Rooms are capped at 2, so nothing below uses these figures.

Other repo facts used below:

- **(R)** The host is ticked from `setInterval` at 60 a second with real elapsed time from `performance.now()`, never more than 0.25 s a call; snapshots go out every third step; a page sends its state 30 times a second (`src/06d_coophost.js` `worker()`, `src/06c_coopwire.js` `COOP`).
- **(R)** The host copy is evaluated from the string `COOP_HOST_SRC` with `new Function` on the page, in the Worker and in Node (`docs/notes/coop.md`, `tests/lib/coop.mjs`). It already runs in plain Node, where every co-op host test runs it.
- **(R)** The client draws at a fixed `COOP.DELAY` of 100 ms behind its estimate of host time, which is its own clock plus the largest offset of any snapshot in the last 0.6 s. The drawn time speeds up or slows down between 0.5 and 2 times to follow, and jumps when more than 0.6 s off. With no later snapshot a puppet holds at the earlier one; there is no extrapolation (`src/07c_coopclient.js` `coopAt`, `coopFrame`, `coopEnemies`).
- **(R)** The protocol leans on one ordered stream: "the host sends `held` before the snapshot that acks the report, the link keeps their order, and a page applies events before it moves the puppets" (`docs/notes/coop.md`). An unreliable snapshot channel beside a reliable event channel would break that.
- **(R)** The lag rig already models TCP: a "lost" frame arrives ping + 60 ms later and order is kept, so later frames wait behind it (`src/06c_coopwire.js` `coopFakePair`). The dial opens at ping 100, jitter 8, loss 2% (`src/dev/20_lagdial.js` `LAG_START`). So the owner's Gate 1 verdict was reached on a link with head-of-line stalls of the right shape, unless the loss slider was moved to 0, which the record does not say.
- **(R)** The relay ends the room the moment the host's socket closes, and the host's Worker does not reconnect (`relay/worker.js` `leave`, Known problems in `coop.md`).
- **(R)** A page keeps its own player through any link failure: health, position, score and class are the page's. Only the world description and the enemy list come from the host. This makes resuming a seat cheap in this model (I).

## 3. Where the simulation should run

### 3.1 The options

- **(a) Today's player-hosted Worker plus relay, hardened.** Add a held seat for the host and a reconnecting Worker socket, a resume token for the friend, and later host migration.
- **(b) The host copy inside the room's Durable Object.** Both pages become plain clients over a WebSocket; the object ticks the host and sends snapshots.
- **(c) The host copy on a rented server**: Cloudflare Containers, Fly.io Machines, a VPS, or a session host.
- **(d) Solo simulated locally and supervised by the server**, with co-op on a server. This is a choice about solo and combines with (b), (c), (e) or (f); section 3.7.
- **(e) The host copy on the owner's home Linux box**, reached through a tunnel or a forwarded port.
- **(f) Mixed: Cloudflare as front door and API, rooms on the home box, the Durable Object as the other place rooms can run.**

### 3.2 Comparison

Costs are for a room of two. "24/7" means rooms running all month (730 hours each), the worst case. A month whose peak is that number usually bills a quarter to a third of it (I, assumed shape).

| | (a) player host + relay, hardened | (b) simulation in the Durable Object | (c) rented server | (e) home box |
| --- | --- | --- | --- | --- |
| Added latency (I) | Host's own page: none (it talks to its Worker by `postMessage`). Friend: its last mile, Cloudflare's backbone, and the host's last mile | Each player: its own last mile plus the hop to the object. The friend loses the host's last mile and the host's upload jitter. The host gains its own round trip | Each player: full round trip to the server's region. One region means 100 ms or more from another continent | Each player: its own last mile, Cloudflare's network, and the home line's last mile. About the friend's path in (a), now for both. Far players pay the distance to the owner's house |
| Where rooms sit | The object sits near the host, who calls `POST /new` (R); the simulation is in the host's browser | "Instantiated in a data center close to where the initial get() request is made", does not move afterwards, takes a best-effort `locationHint` from 11 regions (S1) | Fly.io: about 17 regions (R, earlier notes). Hetzner: Germany, Finland, Ashburn, Hillsboro, Singapore (S2). Edgegap: 615+ locations (S3) | One place, the owner's home. `cloudflared` holds four connections to at least two nearby data centres (S44) |
| Tick loop limits | A hidden tab stops `requestAnimationFrame` and throttles page timers to once a second, once a minute after 5 minutes (S5). Whether a Worker's timers escape this is unverified in every browser | No documented tick rate. `setInterval` works but prevents hibernation (S6). CPU: 30 s per invocation, reset by every incoming message (S7). Memory: 128 MB per isolate, and an isolate "can host multiple Durable Objects" (S8, S9). Clock only advances on I/O (S10). No `eval` or `new Function` (S11) | None from the platform. Fly.io shared vCPUs are held to 6.25% of a core once a burst balance is spent (S12) | None. A plain Node process, which is how the host tests already run (R) |
| Transports it can carry | WebSocket (through the relay); WebRTC between the two browsers | WebSocket only (S30, S31) | WebSocket; WebRTC and WebTransport where UDP is open (section 4.2) | Through a tunnel: WebSocket only. Through a forwarded port: all three |
| Cost per room-hour (I, from S13) | $0.0074 on the paid plan: 10,800 requests ($0.0016) plus duration ($0.0058), since 50 frames a second never let the object hibernate | $0.0077: 12,600 requests ($0.0019) plus duration ($0.0058). Outgoing snapshots are free. A solo room of one: $0.0067 | Fly.io performance-1x packed with about 10 rooms: about $0.006, but $33 a month whether used or not. Hetzner packed: about €0.001 to 0.002. Containers: about $0.012 to 0.015. Edgegap: about $0.023 | Nothing per hour. Electricity for a box that is already on, and a domain at about $11 a year (R, Hono report) |
| Free allowance (I, from S13) | About 9 room-hours a day (R, `relay/README.md`) | About 8 room-hours a day (requests bind: 100,000 a day against 12,600 an hour) | Fly.io: $5 of usage a month on a personal Free plan (S14). Edgegap: 1.5 vCPU trial (S3). Containers: none (S15) | Cloudflare Tunnel works with the free plan's proxy; WebSockets are "supported on all Cloudflare plans" (S46) |
| Inside £10, £15, £20 a month (I) | About 1,750, 2,650 and 3,500 room-hours | About 1,700, 2,550 and 3,400 room-hours | Fly.io performance-1x is about £25, over the cap. Hetzner CPX22 is €17 to €20, about £15 to £17, and was not orderable today. Fly.io shared machines one per room are about $0.005 an hour, like (b) | Always inside it. Limited by the line: about 40 to 90 rooms on an 18 Mbit/s upload (section 3.5) |
| 100 rooms, 24/7 (I) | about $540 a month | about $560 | Fly.io about $410; Hetzner about €100; Containers about $900 to 1,100; Edgegap about $1,700 | Beyond a typical home upload; this is where a rented server takes over |
| 1,000 rooms, 24/7 (I) | about $5,400 | about $5,600 | Fly.io about $4,100; Hetzner about €800; Containers about $9,000 to 11,000; Edgegap about $17,000 | Not possible |
| A player's tab is hidden | Friend hidden: marked away after 2 s, play goes on (R). Host hidden: the Worker may keep ticking, unverified; if the browser freezes or suspends the page, the dungeon stops for the friend, who is dropped after 10 s (R) | That player is away; the room and the other player go on | Same as (b) | Same as (b) |
| A connection drops | Friend: "lost", may join again as a new player (R). Host: the room ends at once (R) | Seat held by token; the room lives on. A deploy or runtime update resets the object: "WebSocket connections are terminated automatically", no shutdown hook (S16) | Seat held; the room dies only with the process or machine | Seat held. A power cut, an ISP fault, a router restart or an update on the box ends every room at once |
| Bill risk | Free plan fails closed (R) | Usage-billed with no cap that covers Durable Objects (R, Hono report). A cap on rooms has to be built | Fixed monthly, or usage for per-session hosts | None: the cost is fixed |
| Cheating on boards | Host can do anything; each page reports its own score (R). Boards stay "lower trust" | The server owns enemies, kills, the boss's death and the clock, so a co-op clear and its time are server-witnessed. A page still owns its health and position, so god mode and speed remain (I) | Same as (b) | Same as (b) |
| New work (I) | Host seat hold and reconnect S to M, friend resume M, host migration L; still fails for an iPhone host or a closed lid | Room class that drives `host.start/recv/tick/send`, the host copy built as a module, both pages on the socket link, resume tokens: about 2 to 4 weeks after a spike | The same driver in Node plus a deployment, TLS, regions and monitoring | The same Node driver (about a day to stand up with `ws`, since the host already runs in Node), a tunnel, a service unit, tickets, a health beat |

### 3.3 The Durable Object limits in detail

- **CPU.** "Each incoming HTTP request or WebSocket message resets the remaining available CPU time to 30 seconds", default 30 s, configurable to 5 minutes; an object that uses more than 30 s of compute between incoming requests has "a heightened chance" of being evicted and reset (S7). **(I)** A big room uses about 20 ms of CPU per second here, perhaps 40 to 80 ms on Cloudflare, and two pages send 60 messages a second, so the budget is never near. The risk case is a room that keeps ticking with nobody sending: stop the timer when no player is present.
- **CPU on the Free plan is not settled.** The Workers limits page gives 10 ms per HTTP request on Free and lists no separate figure for a Durable Object (S8); the Durable Objects page gives 30 s (S7). A host build takes 60 to 120 ms (R). **(I)** Assume Workers Paid ($5, about £4 a month) is needed until the spike shows otherwise.
- **Memory.** "Each isolate can consume up to 128 MB of memory, including the JavaScript heap and WebAssembly allocations"; when exceeded, in-flight requests finish and new ones go to a new isolate (S8). "Memory is measured per isolate (which can host multiple Durable Objects), not per object" (S9). **(I)** Two big-cave rooms at 58 MB each fit one isolate and a third does not. Whether Cloudflare would put three busy rooms of one class in one isolate is not documented, so this is the limit most likely to bite and the first thing to shrink: the host keeps a 7 MB mesh it only needs for the checksum, and about 45 MB of heap whose owners were not profiled.
- **Duration billing.** Duration is wall-clock time at a 128 MB allocation whatever is used; it accrues while the object is active or "idle in memory but cannot hibernate"; "Billable Duration (GB-s) charges do not accrue during hibernation" (S13, S6). `setTimeout` and `setInterval` prevent hibernation (S6, S16). **(I)** A ticking room is 0.128 GB x 3,600 s = 460.8 GB-s an hour = $0.00576 at $12.50 per million GB-s. Clear the interval when the room empties and it hibernates after 10 s (S16).
- **Requests.** Incoming WebSocket messages are billed 20 to 1; outgoing messages and protocol pings are free (S13). **(I)** So snapshots cost nothing at any rate, and the only lever is how often pages send: 30 states a second from two pages plus about 10 events is 12,600 requests an hour; at 20 states a second it is 9,000.
- **Alarms against timers.** One alarm per object, at-least-once, retried with backoff, time given in milliseconds; the page says nothing about how promptly an alarm fires (S17). Each `setAlarm()` is billed as one row written and each alarm run as a request (S13). **(I)** Ticking at 20 a second by alarm would be 72,000 rows and 72,000 requests an hour, about $0.08 a room-hour on Paid and the Free plan's daily row allowance in 83 minutes. Tick with `setInterval`; keep the alarm for seat expiry and room cleanup. Cloudflare's own rules page says to "avoid waking up every Durable Object on short intervals (seconds)" with alarms (S18).
- **Clock.** `performance.now()` and `Date.now()` "only advance or increment after I/O occurs" in production and advance freely in local dev (S10). **(I)** The driver computes each tick's elapsed time from `performance.now()`. With 60 or more incoming messages a second the clock will move, but whether a timer firing alone counts as I/O is not stated. A room where both players stall could see zero elapsed time. The spike must log it.
- **Loading the code.** `eval()` and `new Function` are not allowed (S11). **(I)** With the single-file rule retired this is simple: the build emits the host copy as a module that the Worker and the Node server both import, in the same build so `COOP_BUILD` matches. If the room class lives in the same Worker that serves the page (the Hono plan), page and host deploy together.
- **Deploys.** No shutdown hook; on shutdown WebSockets are terminated; a `deferred` update strategy lets an object hibernate first and resets it at `max_delay` if still active, best effort (S16). **(I)** A deploy during play ends live rooms unless the room checkpoints. The durable state is small (seed, epoch, enemy health and dead list, boss phase, seal), so a checkpoint to the object's SQLite every few seconds and a rebuild in the constructor is feasible, combined with client resume. Deploy at quiet hours until that exists.
- **Other.** Soft limit of 1,000 requests a second per object (S7); a 60 Hz tick is not mentioned anywhere in the docs. A 2026 third-party write-up runs world shards at 20 to 30 Hz in Durable Objects (R, earlier notes). No measured tick-jitter figure was found (one search).
- **Spend.** The Workers Paid spending limit does not cover Durable Objects (R, Hono report). **(I)** For a budget held like a subscription, a cap must be built: a ceiling on rooms open at once, a maximum room lifetime, rooms only for a signed-in guest, and a daily room-hour budget after which new rooms go to the home box or are refused.

### 3.4 Rented servers

- **Cloudflare Containers.** Workers Paid only. $0.000020 per vCPU-second on active usage, $0.0000025 per GiB-second on provisioned memory; instance types from 1/16 vCPU and 256 MiB to 4 vCPU and 12 GiB (S15, S19). "A Container can only be accessed through its Durable Object"; raw TCP can arrive through Spectrum; UDP is not mentioned; cold starts "can often be in the 1-3 second range" (S4). **(I)** It still needs the object in front, cannot take UDP, and costs more per room than the object alone.
- **Fly.io.** shared-cpu-1x $2.19 (256 MB), $3.69 (512 MB), $6.70 (1 GB) a month; performance-1x 2 GB $33; billed by the second while running; egress $0.02 per GB in North America and Europe; dedicated IPv4 $2 a month; $5 of usage a month on a personal Free plan (S14). A shared vCPU has a baseline of "5ms per 80ms period", 6.25%, with a burst balance of 5 s capped at 500 s, then it is throttled (S12). **(I)** One big room needs perhaps 4 to 8% of a cloud vCPU, so a shared vCPU sustains about one room, and a packed server needs a performance vCPU, which is over the £20 cap. Inbound UDP works with a dedicated IPv4; "QUIC isn't explicitly supported through Fly.io UDP services right now" (S20).
- **Hetzner.** Regular Performance: CPX22 (2 vCPU, 4 GB) €19.99 in Germany and €16.99 in Helsinki with 20 TB of traffic; US plans from €17.99 with 1 TB; Singapore from €7.99 with 0.5 TB; extra traffic €1.00 per TB in the EU and US. **Every plan on the page was marked "currently unavailable" today**, and the Cost-Optimized line likewise (S2, S21). Prices are well above those in the November notes. **(I)** At the edge of the budget and not orderable.
- **Edgegap.** $0.00115 per vCPU per minute, egress $0.10 per GB, 615+ locations, a 24-hour limit per container, free trial of 1.5 vCPU (S3). Whether it terminates TLS for `wss` was not on the page.
- **Gone or changed.** Rivet's pricing page sells actor nodes and does not mention game servers (S22). Hathora closed in 2026 (R, earlier notes). Colyseus Cloud was not rechecked.
- **(I) Against this budget** the rented servers lose to the home box (the same Node process at no monthly cost) until the game outgrows a home line, and to the Durable Object on placement and upkeep.

### 3.5 The home box

**How players reach it.**

| | Cloudflare Tunnel | Tailscale Funnel | Forwarded port and dynamic DNS |
| --- | --- | --- | --- |
| How it works | `cloudflared` on the box makes "an outbound-only connection"; "Cloudflare Tunnel does not use an inbound listener on your origin" (S41). Four connections "to four different servers spread across at least two distinct data centers" (S44), on outbound port 7844 over UDP (QUIC) or TCP (HTTP/2) (S45) | A Funnel relay opens a TCP proxy over Tailscale to the box and "cannot decrypt data sent over this proxy"; the box ends TLS (S47) | The router forwards a port to the box; a DNS name follows the home address |
| WebSocket | "Yes. Cloudflare Tunnel has full support for Websockets" (S43). HTTP and HTTPS services reach plain browsers (S42) | Not stated on the page; it is TLS over a TCP proxy, so `wss` should pass (I) | Yes, with a certificate the box renews itself |
| WebRTC data channels, WebTransport | No. Published services are HTTP, HTTPS and client-side TCP kinds; UDP is not listed and non-HTTP services "require installing cloudflared on the client" (S42) | No. "Funnel only works over TLS-encrypted connections", on ports 443, 8443 and 10000 only (S47) | Yes to both, on a forwarded UDP port. The only home route to an unreliable transport |
| Behind carrier-grade NAT | Works, since nothing comes in (I, from S41) | Works (I) | Does not work. Several UK full-fibre providers put home customers behind it, and Sky uses a shared-port scheme (S49, a comparison site and forum posts, not checked with the providers) |
| Home address exposed | No: one can "block all inbound traffic" (S41) | No | Yes, to every player, and so to a flood aimed at the home line |
| Hostname | A name on the owner's domain, so it can sit beside the page's origin. A domain is needed for this and for the WAF rule (R, Hono report) | Only "DNS names in your tailnet's domain (`tailnet-name.ts.net`)" (S47), so cross-site from the page | Any name |
| Limits | No connection cap or idle figure is published; a quiet WebSocket is closed after "a period of time"; Cloudflare "may restart servers, which terminates WebSockets connections" (S46). The Free plan's terms restrict video and large files, which this is not (S43) | "Non-configurable bandwidth limits", no figures; "currently in beta" (S47) | The line's own |
| Cost | Free with a free-plan zone (I; the pages read do not state a price) | "Available for all plans" (S47) | Free; a public address costs extra at some providers (S49) |
| Verdict (I) | The default route | Good for a private test with friends; not a front door, for the beta label, the unstated bandwidth cap and the foreign hostname | Only if the phone test shows the transport must change, and only on a line with a public address |

**Latency a tunnel adds.** No source gives a figure. **(I)** The path is the player's last mile, Cloudflare's network between the player's location and the one holding the tunnel, and the home line's last mile both ways. Against a Durable Object this adds the home last mile and two proxy hops; for players in the same country that is perhaps 10 to 25 ms of round trip. It is the same shape as the friend's path today, and far inside the 200 ms the owner judged fine. For a player on another continent the whole distance to the house is added, which a Durable Object placed near that player would avoid. Loss or bufferbloat on the home upload reaches every room at once. Measure it: section 7, session 9.

**Home upload against rooms of two.** **(I)** A room sends each player 5 to 12 kB/s at crowded moments (R), so 10 to 24 kB/s of payload and, with framing, about 0.10 to 0.22 Mbit/s up; a solo room of one is half that. It receives about 0.04 Mbit/s. **(S48)** The median upload of the largest UK providers in the first half of 2026 was 25.5 Mbit/s (Thinkbroadband speed tests, medians): Zen 48.8, Virgin Media 35, EE 27, Vodafone 25.9, BT 18.3, Sky 17.9, Plusnet 17.5, TalkTalk 13.6. **(I)** Using half of an 18 Mbit/s upload leaves room for about 40 rooms at the crowded figure and about 90 at the typical one. The line is not the limit at the scale this budget implies; its steadiness is. A big upload from another device in the house will add delay to every room unless the router shapes traffic.

**CPU and memory.** **(I)** A big room for two costs about 20 ms of CPU a second on an M4 Pro (M). On a machine four times slower that is 8% of a core, so a four-core box carries a few dozen rooms. At 58 MB a room, 8 GB holds over a hundred. The owner's hardware was not described, so run the script in section 9 on it.

**Uptime.** **(I)** A home line has no service level. Rooms end on a power cut, an ISP fault or maintenance window, a router restart, an address change mid-session (a tunnel reconnects; a forwarded port waits for DNS), a kernel or package update, and a crash of the process. No figure for the owner's line exists; a month of an outside monitor would give one. Run the server and `cloudflared` as services that restart, and have the box send a health beat to the API every few seconds.

**Security exposure.** **(I)** With a tunnel there is no open port and the address stays hidden (S41), and Cloudflare's rate limiting sits in front. What remains is the game server itself, which parses frames from strangers on a machine inside the home network. Run it as an unprivileged user in a container with no access to the rest of the network, keep the relay's limits (frame size, a token bucket per socket, a cap on rooms; R, `relay/worker.js`), accept a socket only with a short-lived ticket signed by the API, and keep the box patched. With a forwarded port, add the flood risk to the home line and the certificate upkeep.

**On a home outage.** **(I)** Every room on the box ends. Pages show "Reconnecting" and keep their own players. What happens next depends on section 3.6: with a fallback, the directory hands out a new room elsewhere and the dungeon starts again (or resumes from a checkpoint if one was stored off the box); without one, co-op is unavailable until the box returns. Solo is untouched if it is supervised by the API and not by the box.

### 3.6 The mixed setup

**(I)** The pieces fit because the host copy runs unchanged in Node and in a Worker (R).

1. **Cloudflare is the front door**: the page and API from one Worker (the Hono plan), accounts, boards, and a small room directory.
2. **A page asks the API for a room.** The API picks where it runs and answers with a `wss` address and a ticket: a short-lived token signed with a secret the API and the room servers share, naming the account, the room and the seat. A ticket works across hostnames, where the session cookie would not, since it is host-only (R, Hono report).
3. **Room servers are interchangeable.** The Durable Object class and the home Node process wrap the same host module and speak the same wire. The home box reports health and load to the API; the object needs no report.
4. **Placement rule.** One of the two is primary and the other takes rooms when the primary is unhealthy or over its budget: the object over a daily room-hour budget, or the box when its health beat stops or its room count is at the line's limit.
5. **Results** go from the room server to the API (a signed call), which is what makes a co-op clear server-witnessed.

Costs of the mix (I): two shells to keep working and test, a shared secret on the home box, and one more thing that can be wrong at 9 pm. Benefits: the bill is capped by construction, an outage of either place is survivable, and the box is a staging server with real network paths from the first day.

### 3.7 Solo, now that it may need the server

The owner has said solo needs a connection and that server-run or server-supervised solo is acceptable. Three ways, in order of trust gained:

| | Supervised local run | Room of one on the server | Room of one, home box |
| --- | --- | --- | --- |
| Where enemies are simulated | The player's page, as today | A room server; the page is a client | The home box |
| Feel (I) | Zero staleness; a network hitch cannot touch a fight | Enemies drawn 100 ms plus half the round trip late, and they hitch on loss. Inside what the owner judged fine for co-op, but worse than solo is today | The same, plus the home last mile |
| What the server can vouch for (I) | The start time, the seed it issued, a heartbeat trail (kills and boss health over time), a continuous session, the checks the Hono report lists. Not the fight itself | Every enemy's death, the boss's death, the time. Not the player's own health or position | The same |
| Cost per solo hour (I) | A few API requests: at one heartbeat every 30 s, 120 an hour, against 100,000 Worker requests a day | $0.0067 in a Durable Object (6,300 requests plus duration). £15 a month buys about 2,900 solo hours | Nothing |
| If the server is down (I) | Play can continue and queue its heartbeats for a grace period | No play | No play |

**(I) Pick the supervised local run for ordinary solo play.** It is the smoothest, costs nearly nothing, and keeps solo alive through a room-server outage. Because the room server will exist anyway, a **room of one** is then nearly free to offer as a "verified" run for the boards, and on the home box it costs nothing. Full replay of a local run stays impossible while combat uses unseeded `Math.random` and a variable step (R, Hono report).

### 3.8 What the budget buys

At £1 = $1.30 (assumed): £10 is $13, £15 is $19.50, £20 is $26.

- **(I) Workers Paid** is $5, about £4, and includes 1 million Durable Object requests (79 two-player room-hours) and 400,000 GB-s (868 room-hours of duration). Past those a two-player room-hour costs $0.0019, then $0.0077.
- **(I) Two-player room-hours a month:** about 1,700 at £10, 2,550 at £15, 3,400 at £20. That is 57, 85 and 113 room-hours a day. Ten friends playing co-op two hours a day in pairs use about 10.
- **(I) If solo also ran as rooms of one in the object:** about 2,900 solo hours at £15, with no co-op.
- **(I) Home box:** no monthly cost beyond the domain, about $11 a year.
- **(I) Rented always-on servers** that can pack rooms start at about £15 to £25 and are either not orderable today (Hetzner) or over the cap (Fly.io performance-1x).
- **(I) The risk to a subscription-style budget** is not ordinary play but an uncapped bill from abuse. The home box cannot overspend; the Durable Object needs the caps in section 3.3.

### 3.9 What retiring the single-file and no-dependency rules changes

- **(I) The host copy becomes a real module** from the build, imported by the Durable Object and the Node server. This removes the `new Function` problem (S11) and lets the same file be tested in Node as now.
- **(I) Once rooms run on a server, the page need not carry the host copy at all.** `COOP_HOST_SRC` is 757,377 characters (M) of a 1.97 MB page (R, file size). The in-page Worker host can go, or stay as a dev tool behind the lag dial.
- **(I) Server packages are allowed**: `ws` or uWebSockets.js for the home server; `node-datachannel` or `werift` if WebRTC data channels are ever wanted; a WebTransport server package likewise (R, earlier notes list them). None is needed for the recommendation.
- **(I) The room-server tests** can follow `tests/coop-relay.mjs`, which already starts `wrangler dev` (R).
- **(R)** The rule that files `01` to `06` load without a DOM still has to hold, since that is what makes the host copy run on a server at all.

## 4. Transport

### 4.1 What loss does to 20 snapshots a second over one WebSocket

- **(S23)** RACK-TLP (RFC 8985) marks a segment lost when a segment sent later has been delivered and the round trip plus a reordering window has passed; the window starts at a quarter of the minimum round trip and is zero in common cases; the tail-loss probe fires after twice the smoothed round trip; the last resort is the retransmission timeout.
- **(I)** For a thin stream of one small packet every 50 ms, a lost snapshot N is detected when the acknowledgement of N+1 returns, 50 ms + r after N was sent (r is the round trip between the two TCP ends), and its copy lands half a round trip later. N arrives about **50 ms + r late**, N+1 about r late, N+2 about r - 50 ms late. This matches the lag rig's model of ping + 60 ms (R).
- **(I)** With a 100 ms draw delay and 50 ms between snapshots the client has 50 ms of slack before it has nothing to interpolate toward. So one lost packet freezes enemies and the partner for about r, then the drawn clock runs up to twice as fast for about as long to catch up (R for the clamp):

| r, round trip to the TCP endpoint | Snapshot N arrives late by | Freeze of puppets (I) |
| --- | --- | --- |
| 20 ms | 70 ms | about 20 ms, one frame |
| 50 ms | 100 ms | about 50 ms, three frames |
| 100 ms | 150 ms | about 100 ms |
| 200 ms | 250 ms | about 200 ms |

- **(I)** How often: at 20 packets a second, a loss rate p gives 1,200 x p losses a minute in each direction: 1.2 a minute at 0.1%, 12 at 1%, 24 to 60 at the 2 to 5% Fiedler designs for (R, earlier notes).
- **(I)** Cloudflare ends the browser's TCP connection at its nearest location, so r is the player's round trip to that location, usually much shorter than the path to the other player or to the owner's house. That holds for the relay, the Durable Object and the tunnel alike. A server reached directly makes r the whole path. Not verified by measurement.
- **(I)** Through a tunnel there is a second leg, from Cloudflare to the home box, with its own loss recovery. A loss there delays that room's stream by about the home round trip. Whether rooms block each other on that leg depends on the tunnel's transport (QUIC streams would not; one HTTP/2 connection would); the pages read do not say which is the default (S45).
- **(I)** The same stall delays the page's own events going up (hits, parries) by about r + 33 ms. Guesses stand for 2 s (R), so the player sees nothing; the partner sees the enemy's reaction later.
- **(I, from memory, not re-read)** Mobile radio layers retransmit lost frames themselves, so much radio loss reaches IP as a delay spike, which hurts an unreliable transport equally. The fix for that is a larger buffer, not another transport.
- **Thin evidence.** I found no usable current dataset of loss rates on mobile networks. Two papers that hold figures (Google's QUIC paper, the 2013 LTE study) were fetched but the tool could not read the PDFs. One hobbyist test of the three transports at 15% loss on localhost reports the WebSocket suffering and gives no latency percentiles (S24). Valorant's developers say "most wired and high-quality wireless connections should have near-zero packet loss" (S25). The real numbers have to come from section 7.

### 4.2 The alternatives

| | WebSocket | WebRTC data channel, unreliable | WebTransport datagrams |
| --- | --- | --- | --- |
| Lost snapshot | Everything behind it waits about 50 ms + r | Skipped; the next one is used | Skipped |
| Draw delay needed (I) | 100 ms covers a single loss without a visible hold only when r is under about 50 ms | 100 ms covers one loss with zero margin; 150 ms, or 30 snapshots a second, gives margin (three intervals, S26) | Same |
| Browser support | Everywhere | Safari 11 on, Chrome, Firefox (R, earlier notes) | Chrome 97, Firefox 114, Safari 26.4, mobile versions the same (S27) |
| Safari and iOS, late 2026 | Yes | Yes | **Safari 26.4, released 2026-03-24**: "Safari 26.4 adds support for WebTransport", over HTTP/3 with an HTTP/2 and TCP fallback, datagrams included (S28). The compat data gives 26.4 for `WebTransport`, `datagrams` and `serverCertificateHashes`, with iOS mirroring (S27). Apple's 2026-06-07 figures: 79% of all iPhones on iOS 26 of any point release (S29). So at least a fifth of iPhones lacked it in June (I) |
| Durable Object | Yes | No. Realtime's data channels are between WebRTC endpoints; backend code only makes API calls (S30) | No. "Not currently on our priority list"; "workers does not include a quic/http3 implementation" (staff comment, 2026-03-28, S31) |
| Home box through Cloudflare Tunnel | Yes (S43) | No (S42) | No (S42) |
| Home box through Tailscale Funnel | Probably (I) | No (S47) | No (S47) |
| Home box, forwarded UDP port | Yes | Yes, with a Node WebRTC package | Yes, with a QUIC server package |
| Cloudflare Containers | Through the object | No UDP mentioned (S4) | No |
| Fly.io | Yes | Plausible: UDP with a dedicated IPv4 (S20) | QUIC "isn't explicitly supported" (S20) |
| VPS | Yes | Yes | Yes |
| Network change, Wi-Fi to mobile | Connection dies | ICE restart can recover | QUIC allows migration, but a 2024 scan found Cloudflare and Google "do not seem to support connection migration", and no source says a browser migrates a WebTransport session (S32) |
| Protocol work here (I) | None | M to L: snapshots and events on separate channels break the ordering the wire relies on (R), plus signalling, plus a server with UDP | The same, plus a WebSocket fallback for old iPhones |

### 4.3 Is a WebSocket good enough for this model

**(I) Yes, to start, and probably to finish.** Reasons, in order of weight:

1. The player's own movement, dodge, parry and block never wait on the network (R). Loss can only freeze what is already drawn 100 ms late.
2. The lag rig that the owner judged at 200 ms models the same stall at 2% loss by default (R).
3. Behind Cloudflare the stall scales with the last mile, not the whole path (I).
4. The only places that can end an unreliable transport are a forwarded port at home or a rented server, and the wire would need rework (table above).

What it costs: on a lossy phone link, enemies will hitch for 50 to 150 ms several times a minute and then run fast to catch up, which squeezes a wind-up on screen. Dodge and parry are judged on what was drawn, so it stays fair, but it reads worse. An adaptive delay (section 5) trades those hitches for a little more staleness. The owner's verdict covered round trip 200 ms plus the 100 ms delay, a staleness of 200 ms, so a player at 60 ms round trip has about 70 ms of delay to spend before leaving what was judged (I).

What would change this: the phone test in section 7 showing more than a few visible holds a minute after the adaptive delay is in. The cheapest place to try an unreliable transport is then the home box on a forwarded UDP port, if the home line has a public address.

## 5. Smoothness techniques that fit this model

Sizes are my estimates for this codebase: S is days, M about a week, L two to three weeks.

| Technique | What it does here | Effort | Notes |
| --- | --- | --- | --- |
| Round trip echo and a link log | The snapshot echoes the page's last state timestamp, giving a round trip per snapshot with no extra messages; log inter-arrival p50, p95, p99, holds (frames with no later snapshot), drawn-clock jumps | S | (I) Prerequisite for the HUD indicator, the adaptive delay and the test plan. Today the clock uses one-way offsets only and knows no round trip (R) |
| Adaptive draw delay (jitter buffer) | Make `COOP.DELAY` a per-page variable: two intervals plus a margin from measured arrival jitter (p95 to p99 over a few seconds), clamped to about 100 to 250 ms, moved slowly by the time-stretch that already exists | S to M | (S26) Fiedler: about three send intervals to survive two losses, 150 ms at 30 a second, 350 ms at 10; without it "you end up hitching for 1/10th of a second each time a packet is lost". (I) Cap it so staleness stays inside the 200 ms the owner judged, and test with the lag dial |
| Extrapolation | Carry a puppet past its last snapshot | S, low value | (S26) "works well for short time periods (50-250ms or so)" for simple motion and breaks on collisions and turns. (I) Here a swing is judged against the drawn pose, so a guessed pose could land a hit the host never made. Limit it to running a puppet's state timer on through a gap of one interval while holding its place; never extrapolate into an attack's active part |
| 30 snapshots a second | Interval 33 ms, so 100 ms is three intervals, or the delay can drop to about 67 ms | S | (I) Costs 50% more bytes. Free on a Durable Object, where outgoing messages are not billed (S13), and on the home box |
| Fewer client states | 20 a second in place of 30 | S | (I) Cuts billed requests by about 30% in a Durable Object. The partner is drawn 100 ms late either way |
| Delta-compressed snapshots | Send changes against the previous snapshot | M | (I) On an ordered reliable stream the previous snapshot is always the baseline, so no acks are needed. Bandwidth is not the constraint today (up to 12 kB/s, about 43 MB an hour of mobile data). Low priority; fixing "dead enemies stay in every snapshot" (R) is the cheap part |
| Clock sync | Keep the windowed fastest-snapshot estimate; add the echo for round trip | S | (R) The window fix came from play. (I) The interpolation needs only relative time, so NTP-style offset maths is not required |
| Input to screen | The local player is not networked, so this is the browser's own chain: event, next animation frame, render, compositor, display | S to try | (S33) Chrome's `desynchronized: true` canvas hint skips compositor queueing for 2D and WebGL, can tear on some devices, gives no measured figure. (I) No primary measurement of browser game latency was found; measure with a 240 frames a second phone camera before and after |
| Frame pacing at 120 Hz | The frame loop steps `update` with the real frame time, capped at 50 ms, in two halves above 22 ms (R, `src/09_main.js`) | S for snapping the step to the display's rate; M to L for a fixed 60 Hz step with drawn interpolation | (I) On a 120 Hz screen the simulation runs 120 smaller steps a second, so timing differs slightly from a 60 Hz screen and CPU doubles. (S34) Safari holds `requestAnimationFrame` near 60 by default on 120 Hz devices unless the user turns off a feature flag; the WebKit bug is still open (last changed 2026-05-19); comments there report 30 a second in Low Power Mode. (I) A fixed step is also the first requirement for any later server replay of solo runs |
| Garbage collection | Keep collections out of the frame | Measure first (S), then S to M | (S35) V8's scavenger cost follows survivors, not allocations; marking and sweeping are concurrent. (R) Each snapshot decodes into one object per entity and each puppet keeps up to 40 of them, so they survive scavenges and get promoted. (I) A few hundred small objects a second is light, but record frame-time p99 and long frames; if they show, hold puppet history in typed-array rings. Safari's collector was not looked at |

## 6. Connection robustness

- **Resume into a live room.** (I) On join the room issues a random seat token (or the API's ticket carries the seat); the page keeps it in `sessionStorage`. On a drop the page does not leave co-op: it shows "Reconnecting", keeps its world and its own player, reopens the socket with backoff and says hello with the token. The room re-seats the same pid and answers with the usual join; when epoch and seed match, the page skips the rebuild and takes the enemy list as a `reset`. Effort M on the page, S to M in the room. Today a friend who drops joins again as a new player from zero (R).
- **It is needed on every Cloudflare path.** (S46) Cloudflare "may restart servers, which terminates WebSockets connections" when it releases code. That applies to today's relay, a Durable Object room and a tunnel to the home box alike.
- **How long to hold a seat.** (S36) Colyseus recommends about 30 s for fast-paced games and 5 minutes for turn-based, with a manual mode for long app switches; its default seat reservation is 15 s. Photon forum posts show 60 s to 5 minutes (search summary only). (I) Here an away player is already ignored by enemies after 2 s (R), so a held seat costs the other player nothing: hold for 2 minutes, and for the whole room in a room of friends. One rule needs a look: while the Warden's seal stands, an away player blocks a wipe until its socket closes (R), so a held seat must count as closed for that rule after a short time.
- **Finding a dead socket.** (S37, a developer post, secondary) On Android a WebSocket can stall without `onclose` or `onerror` after backgrounding or a network switch. (I) The snapshot stream is already a 20 a second heartbeat: treat 1.5 to 2 s of silence, a `visibilitychange` back to visible, or an `online` event as a reason to reconnect at once without waiting for a close. Today the page waits 10 s (`COOP.GONE`) and then gives up (R).
- **Wi-Fi to mobile data.** (I) A TCP connection is tied to the address, so the WebSocket dies or stalls. With the rule above the gap is detection (1.5 to 2 s) plus a new handshake, during which the player's own character keeps working. QUIC migration would not save this today (S32).
- **Hidden tabs, by browser.**
  - Chrome desktop (S5, S38): no animation frames while hidden; page timers once a second, once a minute after 5 minutes unless the page played sound in the last 30 s or holds an open `RTCDataChannel`. With Energy Saver on (Chrome 133 on), a hidden, silent, CPU-heavy page is frozen after 5 minutes; exemptions are conferencing (including an open data channel), device APIs and some locks. WebSockets are not an exemption. Neither page says whether a dedicated Worker is throttled or frozen with its page.
  - Chrome Android: a Blink intent says background tabs are suspended after 5 minutes (search summary only, not read).
  - iOS Safari: no Apple statement found. A WebKit bug of 2026-02-17 (still open) reports the socket closing with 1006 after 10 or more seconds in the background on iOS 26, and a new socket then hanging until reload; the reporter saw the hang only with `ws://` to a LAN address (S39). (I) Treat an iPhone that leaves the page as disconnected and resume on return; never let a phone be the only copy of a room.
  - (S40) The Screen Wake Lock API is Baseline since March 2025 and is released when the page is hidden. (I) Take it while in a dungeon so a phone played with a controller does not dim and lock mid-fight. S.
- **If the simulation stays on a player's machine.** (I) The host must be able to drop and come back: the relay holds seat 1 for a grace period and the Worker reconnects with a host token (S to M in `relay/worker.js` and the driver). True host migration means the friend's page starting a host from what it knows and the roles swapping; the earlier notes record how badly that has gone for larger studios (R). A server-run room removes the need.
- **If the room server goes away** (a home outage, an object reset). (I) The page keeps its player and shows "Reconnecting"; after the hold time it asks the API for a room again. Without a checkpoint the dungeon restarts from its seed with the enemies back; with a checkpoint stored off the server (the dead list and the boss's state, a few hundred bytes every few seconds) it resumes. Build resume first and the checkpoint later.
- **Supervised solo through a blip.** (I) Let a solo run play on through a short loss of the API and send its queued heartbeats after, or a weak connection will end solo runs that nothing else was wrong with.
- **Showing quality and degrading.** (S25) Valorant shows four indicators, each with a warning and a critical level: High Average Ping, Low Client FPS, Low Server FPS, Network Problem. EA's FIFA 21 notes are reported to use yellow at 60 ms and red at 125 ms of ping, and yellow at 4 and red at 5 packets lost in 3 s (search summary; the page returned 404, so low confidence). Rocket League's page refused the fetch (403) and was not read. (I) For DungeonRaze: a small ping figure with two colour steps; an "unstable" mark when holds pass a few in 10 s; "Waiting for the room" after 1 s as now; a "Reconnecting" line with a count; the partner drawn faded when away, as now. What a stall does to a swing that is mid-act on screen was not read in the code and should be tested: a frozen puppet must not hit twice or hit late.

## 7. What to measure first

One or two sessions on today's deployed build, before any hosting decision. The first step is a link log (section 5, first row) that a page can copy out as JSON; without it the sessions give impressions only.

**Record per session, per page, per 10 s window:** round trip p50 and p95; snapshot inter-arrival p50, p95, p99 and max; holds per minute and their lengths; drawn-clock jumps; time spent on "Waiting for the host"; `bufferedAmount` peaks; frame time p50, p99 and frames over 25 ms; disconnects and seconds to recover; the browser, device, network type, and the Cloudflare location each page reaches.

| # | Session | What it answers | Read as |
| --- | --- | --- | --- |
| 1 | Two computers, two homes, same country, 20 minutes through a boss | Baseline for the relay path | Round trip under 80 ms and no holds expected. If not, the relay path itself is at fault |
| 2 | Friend on a phone on mobile data (not Wi-Fi), host on a computer, 20 minutes, some of it moving or with weak signal | Whether TCP stalls are visible on a real mobile link | Under about 2 holds a minute, each under 100 ms: WebSocket is fine. More: build the adaptive delay and repeat. Still more than about 6 a minute: an unreliable transport is worth its cost |
| 3 | Same, phone as host (iPhone Safari, then Android Chrome) | Whether a phone can host at all | Expect failure on lock or app switch. A failure confirms rooms must leave the browser |
| 4 | Far region: one player through another continent (a friend abroad, or a browser on a rented machine there) | Staleness at distance and where the object sits | Round trip under 200 ms is inside what the owner judged. Note which side the object is near |
| 5 | Host hides the tab for 10 s, 1 minute and 6 minutes, on Chrome with Energy Saver off and on, Safari on a Mac, Firefox; the friend watches | Whether the Worker keeps the dungeon alive | Any browser where enemies stop for the friend confirms the same |
| 6 | Phone switches Wi-Fi to mobile data mid-fight; aeroplane mode for 5 s; screen locked for 5 s and 30 s | Time to notice and what the player sees | Today: expect "lost" after 10 s and a fresh join. This sets the target for resume |
| 7 | Loss on a real path: macOS Network Link Conditioner on one machine at 1%, 2% and 5% loss, and a 100 ms delay profile | The real stall per loss against section 4.1's table | Compare holds per minute with 1,200 x p, and hold length with r |
| 8 | Durable Object spike (one or two days, a throwaway Worker): the host copy as a module in a room object, two real pages | The unknowns of (b) | Tick interval p50, p99 and max under `setInterval(16)`; whether elapsed time reads zero on timer-only ticks; isolate memory with one, two and three big rooms; CPU time per tick from the dashboard; whether Free runs it or the build needs Paid; what a deploy does to a live room |
| 9 | Home box (a day): the host copy under Node with `ws`, behind a Cloudflare Tunnel on a test hostname; the section 9 script on that hardware; two real pages, one on mobile data | Whether the home box is good enough to be primary or fallback | Step time and memory on the real hardware; round trip through the tunnel against the same pages' round trip to the deployed relay; upload speed and its steadiness at the busiest hour of the house; whether the line has a public address (compare the router's WAN address with what an outside site reports) |
| 10 | Home line, a month in the background: an outside monitor pinging the tunnel hostname every minute | The line's real uptime | Count and length of outages; anything worse than a few short ones a month argues for the object as primary |

**Decision rule (I).** Sessions 3 and 5 confirm that rooms must leave the player's machine. Sessions 2 and 7 decide whether the transport must change. Sessions 8, 9 and 10 decide which of the object and the home box is primary.

## 8. What remains unknown until tested

- Real loss and jitter on the owner's and friends' mobile networks, and so how often a hold happens.
- Whether a Worker's `setInterval` keeps 60 a second in a hidden tab on Chrome, Safari and Firefox, and what Energy Saver does to it.
- Whether Safari and Firefox can host at all (a Blob Worker's WebSocket origin, already listed in `coop.md`).
- iOS Safari: how soon the socket dies in the background and whether `wss` reconnects cleanly afterwards.
- Inside a Durable Object: tick jitter, the clock on timer-only ticks, the CPU limit on the Free plan, whether busy rooms share an isolate, and behaviour on deploy.
- The home box: its CPU speed, the line's upload and steadiness, its uptime, whether it has a public address, and the round trip a tunnel adds.
- The tunnel's default transport to Cloudflare and whether rooms can block each other on it.
- The real per-thread speed of Cloudflare's CPUs against the M4 Pro figures here.
- The round trip from players to their Cloudflare location, which sets the stall length.
- Whether the owner still finds 200 ms of staleness fine with a human partner in place of the scripted one, and whether it is acceptable for solo as a room of one.

## 9. The measurement script

Run from a scratch folder with `node --expose-gc`, read-only against `dist/index.html` through `tests/lib/coop.mjs`. It was not added to the repo. In outline:

```js
import { loadHost, fakeClient } from "<repo>/tests/lib/coop.mjs";
const h = loadHost(); h.start({ hub: true });
const a = fakeClient(h, 1, "fighter"), b = fakeClient(h, 2, "mage");
const send0 = h.send; let bytes = { 1: 0, 2: 0 };
h.send = (to, buf) => { bytes[to] += buf.byteLength; send0(to, buf); };
a.ev("travel", "cave", 99);                       // big cave for two
const w = h.G.world, times = new Float64Array(3600);
for (let i = 0; i < 3600; i++) {
  if (i % 2 === 0) { a.at(w.spawn.x, w.spawn.z); b.at(w.nodes[w.path[5]].x, w.nodes[w.path[5]].z); }
  const t0 = performance.now(); h.tick(1 / 60); times[i] = performance.now() - t0;
}
// then: sort times for mean, p50, p99, max; bytes / 60 for bytes a second;
// gc(); process.memoryUsage() before and after building 10 more rooms for memory per room.
```

Output of the run (Node 22.13.1, arm64, Apple M4 Pro):

```
load ms 9.6  hall build ms 44.5
solo small cave, at start        | step ms mean 0.026 p50 0.023 p99 0.094 max 1.690 | to pid1 960 B/s
solo small cave, in boss chamber | step ms mean 0.026 p50 0.022 p99 0.106 max 0.690 | to pid1 2100 B/s
two, big cave, start + 5 rooms   | enemies 188 | build 89 ms | step ms mean 0.333 p50 0.310 p99 0.588 max 2.407 | 6106 and 6327 B/s
two, big cave, boss chamber      | step ms mean 0.297 p50 0.285 p99 0.415 max 1.999 | 2860 B/s each
two, big cave, together at start | snapshot 124 bytes | 2480 B/s each
two, big cave, spread on the path| snapshot 200 bytes | 4009 and 4015 B/s
10 more big-cave rooms: heapUsed +446.9 MB (44.7 a room), arrayBuffers +131.1 MB (13.1 a room), rss +601 MB
```

## 10. Cost arithmetic (I, from the prices in S13, S14, S15, S2, S3)

- Durable Object duration: 0.128 GB x 3,600 s = 460.8 GB-s a room-hour x $12.50 per million = $0.00576.
- Requests, two players in the object: (2 x 30 states + about 10 events) a second = 252,000 messages an hour / 20 = 12,600 requests x $0.15 per million = $0.00189.
- Requests, a solo room of one: (30 + about 5) a second = 126,000 an hour / 20 = 6,300 requests = $0.00095. With duration, $0.0067 an hour.
- Requests, today's relay: 10,800 an hour (R, `relay/README.md`) = $0.00162.
- Free plan a day: 100,000 requests / 12,600 = 7.9 room-hours; 13,000 GB-s / 460.8 = 28.2 room-hours. The request bucket is per account, shared by every room.
- Workers Paid, $5 a month: 1 million requests cover 79 room-hours and 400,000 GB-s cover 868. Cost of H two-player room-hours past the $5: (H - 79) x $0.00189 + (H - 868) x $0.00576. With $8, $14.50 and $21 to spend past the $5 (budgets of £10, £15, £20 at $1.30): H is about 1,720, 2,570 and 3,420.
- Solo rooms of one at £15: (H - 159) x $0.00095 + (H - 868) x $0.00576 = $14.50 gives about 2,930 hours.
- 24/7: 100 rooms = 73,000 room-hours x $0.00765 = about $560; 1,000 rooms about $5,600.
- Rooms per vCPU: 20 ms of CPU a second on the M4 Pro, times an assumed 2.5 for a cloud vCPU, is 5%; with half the core kept spare, about 10 big rooms per dedicated vCPU. Memory at 58 MB a room allows 34 in 2 GB.
- Fly.io performance-1x: $33 / 730 h / 10 rooms = $0.0045 a room-hour when full, plus egress of 2 x 8 kB/s = 57.6 MB an hour x $0.02 per GB = $0.0012. 100 rooms: 10 machines $330 + 4.2 TB $84. 1,000 rooms: ten times that.
- Hetzner: a 2 vCPU CPX22 at €17 to €20 holds about 20 rooms; 100 rooms about 5 machines; 1,000 rooms about 7 CPX62 (16 vCPU, €110.99 in Helsinki).
- Containers: standard-2 (1 vCPU, 6 GiB) is $0.054 an hour for memory plus about $0.036 for half a vCPU of active CPU, shared by about 10 rooms, plus the fronting object's duration.
- Edgegap: 0.25 vCPU x $0.069 an hour = $0.017, plus 0.058 GB x $0.10 = $0.006.
- Alarm ticking at 20 a second: 72,000 rows x $1.00 per million + 72,000 requests x $0.15 per million = $0.083 a room-hour.
- Home upload per room of two: 2 x (5 to 12 kB/s) of snapshots plus about 2.5 kB/s of framing = 12.5 to 26.5 kB/s = 0.10 to 0.21 Mbit/s. Half of 18.3 Mbit/s is 9.15 Mbit/s, so about 43 to 91 rooms.
- Supervised solo: one heartbeat every 30 s is 120 Worker requests an hour; 100,000 a day allows about 830 solo hours a day before the API's other calls.

## Sources

Read on 2026-12-01.

- S1. Durable Objects, data location: https://developers.cloudflare.com/durable-objects/reference/data-location/
- S2. Hetzner Cloud: https://www.hetzner.com/cloud/
- S3. Edgegap pricing: https://edgegap.com/pricing
- S4. Cloudflare Containers, architecture: https://developers.cloudflare.com/containers/platform-details/architecture/ and overview https://developers.cloudflare.com/containers/
- S5. Chrome, timer throttling in Chrome 88: https://developer.chrome.com/blog/timer-throttling-in-chrome-88
- S6. Durable Objects, WebSockets best practices: https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- S7. Durable Objects limits: https://developers.cloudflare.com/durable-objects/platform/limits/
- S8. Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- S9. Durable Objects, in-memory state: https://developers.cloudflare.com/durable-objects/reference/in-memory-state/
- S10. Workers, Performance and timers: https://developers.cloudflare.com/workers/runtime-apis/performance/
- S11. Workers, web standards: https://developers.cloudflare.com/workers/runtime-apis/web-standards/
- S12. Fly.io, CPU performance: https://docs.fly.io/machines/cpu-performance
- S13. Durable Objects pricing: https://developers.cloudflare.com/durable-objects/platform/pricing/
- S14. Fly.io pricing: https://docs.fly.io/about/pricing/
- S15. Cloudflare Containers pricing: https://developers.cloudflare.com/containers/pricing/
- S16. Durable Object lifecycle: https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/
- S17. Durable Objects alarms: https://developers.cloudflare.com/durable-objects/api/alarms/
- S18. Rules of Durable Objects: https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/
- S19. Cloudflare Containers limits: https://developers.cloudflare.com/containers/platform-details/limits/
- S20. Fly.io, UDP and TCP: https://docs.fly.io/networking/udp-and-tcp
- S21. Hetzner Regular Performance plans: https://www.hetzner.com/cloud/regular-performance
- S22. Rivet pricing: https://www.rivet.dev/pricing
- S23. RFC 8985, RACK-TLP: https://www.rfc-editor.org/rfc/rfc8985.html
- S24. Sh3b0/realtime-web (search summary, not opened): https://github.com/Sh3b0/realtime-web
- S25. Valorant, game and network instability basics (2021-12-02): https://playvalorant.com/en-gb/news/game-updates/valorant-game-and-network-instability-basics/
- S26. Gaffer on Games, Snapshot Interpolation: https://gafferongames.com/post/snapshot_interpolation/
- S27. MDN browser-compat-data, WebTransport: https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/WebTransport.json
- S28. WebKit blog, Safari 26.4 (2026-03-24): https://webkit.org/blog/17862/webkit-features-for-safari-26-4/
- S29. Apple's iOS 26 adoption figures as reported (search summary): https://www.macrumors.com/2026/06/09/ios-26-adoption-stats-wwdc/
- S30. Cloudflare Realtime, DataChannels: https://developers.cloudflare.com/realtime/sfu/datachannels/
- S31. workerd issue 6451, WebTransport: https://github.com/cloudflare/workerd/issues/6451
- S32. An Analysis of QUIC Connection Migration in the Wild: https://arxiv.org/html/2410.06066v1
- S33. Chrome, low-latency canvas: https://developer.chrome.com/blog/desynchronized
- S34. WebKit bug 173434, 120 Hz requestAnimationFrame: https://bugs.webkit.org/show_bug.cgi?id=173434
- S35. V8, Trash talk: https://v8.dev/blog/trash-talk
- S36. Colyseus, reconnection and rooms: https://docs.colyseus.io/room/reconnection and https://docs.colyseus.io/room
- S37. "WebSockets can stall without disconnecting" (developer post): https://dev.to/jitchakraborty/websockets-can-stall-without-disconnecting-and-its-worse-on-android-3n6e
- S38. Chrome, freezing on Energy Saver (2025-01-20): https://developer.chrome.com/blog/freezing-on-energy-saver and Page Lifecycle API https://developer.chrome.com/docs/web-platform/page-lifecycle-api
- S39. WebKit bug 308073, WebSocket after background resume: https://bugs.webkit.org/show_bug.cgi?id=308073
- S40. MDN, Screen Wake Lock API: https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API
- S41. Cloudflare Tunnel overview: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/
- S42. Cloudflare Tunnel, protocols for published applications: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/protocols/
- S43. Cloudflare Tunnel FAQ: https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/
- S44. Cloudflare Tunnel availability: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-availability/
- S45. Cloudflare Tunnel with a firewall: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/
- S46. Cloudflare, WebSockets: https://developers.cloudflare.com/network/websockets/
- S47. Tailscale Funnel: https://tailscale.com/kb/1223/funnel
- S48. ISPreview, H1 2026 UK broadband speeds: https://www.ispreview.co.uk/index.php/2026/06/h1-2026-study-names-top-uk-fastest-mobile-and-home-broadband-isps.html
- S49. CGNAT by provider in the UK (search summary, not opened): https://broadbandswitch.uk/insights/cgnat-by-provider-uk/

Not read: Rocket League's connection quality page (HTTP 403), EA's FIFA 21 responsiveness notes (404), Apple's Safari 26.4 release notes (empty body), Google's QUIC paper and the 2013 LTE study (PDFs the tool could not read). No current Ofcom figure for home upload speeds was found. Eighteen web searches were used.
