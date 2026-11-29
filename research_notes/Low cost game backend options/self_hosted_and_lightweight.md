# Self-hosted and lightweight backend setups (own small server or cheap app host, API plus Postgres)

Research date: 2026-11-29. Currency: EUR converted at **1.15 USD/EUR**. I assumed that rate and did not check it against a live source. One source (findstack, Sep 2026) used 1.08. Treat every USD figure from EUR as approximate. Prices exclude VAT unless stated.

Scope note: this file covers VPS boxes, app platforms, self-hostable kits, ops burden and the Postgres vs D1/Durable Objects trade-off. Managed BaaS platforms (Supabase hosted, Neon, PlayFab and so on) are presumably covered by other researchers. They appear here only where they bear on self-hosting.

---

## 1. Cheap VPS prices (late 2026) and what size box is needed

### Takeaway
Hetzner is no longer the obvious cheap pick. It raised prices twice in 2026 (1 April for everyone, 15 June for new orders and rescales). Its cheapest "Cost-Optimized" CX/CAX lines have shown "Currently not available" since about June. Its US boxes now cost roughly the same as DigitalOcean's. A 1 vCPU / 2 GB box ($6 to $12/month) is plenty for Postgres plus a small API at ~1,000 daily players. A 2 to 4 vCPU / 4 to 8 GB box (~$20 to $48/month) is comfortable at ~50,000 daily players, if leaderboard reads are cached. Oracle's Always Free ARM box (2 OCPU / 12 GB) is free, but it comes with real reclamation and capacity risk.

### Cited Findings

**Hetzner**
- First 2026 rise: effective 1 April 2026 for **both new orders and existing products**, across cloud, dedicated, storage and load balancers — [Hetzner press statement](https://www.hetzner.com/pressroom/statement-price-adjustment); reported as "up to 37%" — [Tom's Hardware](https://www.tomshardware.com/tech-industry/hetzner-to-raise-prices-by-up-to-37-percent-from-april-1); German press put the average cloud server rise at about 32% — [heise](https://heise.de/-11185981). Hetzner blamed component (memory) prices — [DatacenterDynamics](https://www.datacenterdynamics.com/en/news/german-cloud-firm-hetzner-hikes-prices-by-up-to-50-percent-due-to-drastic-component-price-increases).
- Second rise: effective 15 June 2026. It applies to new orders and cloud instance rescales, not to existing servers. Headlines said "up to 200%" — [heise](https://heise.de/-11333037). Some instance families rose more than 2.5x — [search summary of DEV Community / findstack coverage](https://dev.to/devopsdaily/hetzner-doubled-its-prices-again-the-ai-memory-crunch-is-why-64b).
- Cost-Optimized (CX, CAX) plans were shown as "Currently not available", re-checked 17 Aug 2026. A Hetzner status notice "Limited availability of cloud instances" has been open since 26 June. Before the change, CX23 (4 GB) was €5.99, CX33 (8 GB) €8.99 and CAX21 (8 GB ARM) €10.99. Buyers are now pushed to CPX22 at €19.99 and CPX32 at €35.99 — [findstack, Sep 16 2026](https://findstack.com/resources/hetzner-price-increase-2026). On 2026-11-29 Hetzner's own cloud page still shows Cost-Optimized from €5.99 marked "Currently not available". Regular Performance starts at €5.49 and General Purpose (dedicated vCPU) at €36.99 — [Hetzner Cloud](https://www.hetzner.com/cloud).
- Current Regular Performance (CPX) prices, monthly excl. VAT. All plans have 20 TB traffic in the EU — [Hetzner Regular Performance page](https://www.hetzner.com/cloud/regular-performance):
  - CPX02 1 vCPU / 1 GB / 20 GB: €5.49 Helsinki (~$6.31), €6.49 FSN/NBG (~$7.46)
  - CPX12 1 vCPU / 2 GB / 40 GB: €9.99 HEL (~$11.49), €11.99 FSN/NBG (~$13.79)
  - CPX22 2 vCPU / 4 GB / 80 GB: €16.99 HEL (~$19.54), €19.99 NBG (~$22.99)
  - CPX32 4 vCPU / 8 GB / 160 GB: €30.49 HEL (~$35.06), €35.99 NBG (~$41.39)
  - **US (Ashburn, Hillsboro):** CPX11 2 vCPU / 2 GB / 40 GB / 1 TB: €17.99 (~$20.69). CPX21 3 vCPU / 4 GB / 2 TB: €32.49 (~$37.36). CPX31 4 vCPU / 8 GB: €62.99 (~$72.44). Traffic overage costs €1/TB.
  - The fetched page showed "This product is currently unavailable. Please check back later." on every plan's Create button. That may be a static-page artefact rather than real stock. Verify in the console.
- IPv4 costs €0.50/month (~$0.58) on top of the plan — [findstack quoting Hetzner docs](https://findstack.com/resources/hetzner-price-increase-2026).

**DigitalOcean** (official page, fetched 2026-11-29) — [DO Droplet pricing](https://www.digitalocean.com/pricing/droplets)
- Basic Regular: 512 MiB / 1 vCPU / 10 GiB / 500 GiB transfer **$4**. 1 GiB / 25 GiB / 1 TB **$6**. 2 GiB / 1 vCPU / 50 GiB / 2 TB **$12**. 4 GiB / 2 vCPU / 80 GiB / 4 TB **$24**. 8 GiB / 4 vCPU / 160 GiB / 5 TB **$48**.
- Backups: 20% of the Droplet price for weekly, 30% for daily, or usage-based from $0.01/GiB-month. Snapshots $0.06/GB-month — same page.
- DO Managed PostgreSQL starts at **$15/month** (1 vCPU, 1 GiB, 10 GB, single node) — [Bytebase comparison, Nov 2026](https://www.bytebase.com/blog/postgres-hosting-options-pricing-comparison/). DO's own pricing doc was "last verified 17 Jun 2025" — [DO docs](https://docs.digitalocean.com/products/databases/postgresql/details/pricing/).

**Vultr, Linode/Akamai, OVH** (official pages refused or redirected. These figures are secondhand.)
- Vultr: the official pricing page returned 403 to automated fetch. A 4 GB Regular plan at $20/month (as of 9 Nov 2026) and an entry price of $2.50 (IPv6-only, page dated Sep 2026) come from third-party summaries — [tech-insider DO vs Vultr, Sep 2026](https://tech-insider.org/digitalocean-vs-vultr-vs-aws-lightsail-2026/); [VPS Benchmarks](https://www.vpsbenchmarks.com/compare/docean_vs_linode_vs_vultr). Not verified.
- Linode/Akamai: the official page redirects to an Akamai overview with no plan prices. It gives only a 1 GB VM example at $0.0075/hr (~$5.48/month) — [Akamai Cloud pricing](https://www.akamai.com/cloud/pricing). Third parties say 2 GB and 4 GB shared plans cost $12 and $24, matching DO — [SSD Nodes](https://www.ssdnodes.com/learn/lang/ms/digitalocean-alternatives). Conflicting figure: a "Nanode 2GB $7" in another table — [TechPlained](https://www.techplained.com/cheapest-vps-providers).
- OVHcloud: repricing took effect 1 April 2026. OVH says cloud price rises for 2026 to 2028 deployments average 9 to 11% — [OVHcloud repricing](https://us.ovhcloud.com/lp/new-services-repricing/). VPS-1 (4 vCore / 8 GB / 75 GB) is listed at €6.49 (~$7.46) and marked deprecated — [VPS Benchmarks](https://www.vpsbenchmarks.com/hosters/ovhcloud/plans/vps-1). Another tracker says VPS-1 rose ~30% to about $6.46 in March 2026. A third (Valebyte, 3 Nov 2026) lists VPS-1 as 2 vCore / 4 GB at ~$5.04 and VPS-2 (4 vCore / 8 GB) at ~$9.52 — [Valebyte](https://valebyte.com/en/providers/ovh/). OVH has announced a new "VPS 2027" range — [OVH blog](https://blog.ovhcloud.com/vps-2027/). **Specs and prices conflict.** OVH still looks like the cheapest RAM per dollar if the figures hold.

**Oracle Cloud Always Free** — [Oracle Always Free resources (no page date; ©2026)](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)
- Ampere A1 (ARM): 1,500 OCPU-hours and 9,000 GB-hours a month, which equals **2 OCPU / 12 GB** as one VM or two 1-OCPU VMs. Also 2 AMD micro VMs (1/8 OCPU, 1 GB, 50 Mbps). Plus 200 GB block storage, 10 TB/month egress, and 2 Autonomous DBs (Oracle, not Postgres) and 1 MySQL HeatWave. **No free PostgreSQL service is listed.**
- Idle reclamation applies when, over 7 days, the 95th-percentile CPU is below 20% **and** network is below 20% **and** memory is below 20% (memory applies to A1 only) — same page.
- User reports describe instances stopped while active, an instance that "disappeared" with nothing in the audit log, and a stop for "Abusive Activity". These are forum anecdotes behind Oracle's registration wall — [Oracle community search results](https://community.oracle.com/CustomerConnect/discussion/680560/oci-wants-to-reclaim-my-idle-always-free-instances-but-they-are-not-idle); [instance disappeared](https://community.oracle.com/CustomerConnect/discussion/766551/an-instance-of-always-free-suddenly-disappeared-without-a-trace). "Out of host capacity" errors on A1 creation are acknowledged in Oracle's own docs (same resourceref page). Free compute must sit in the home region.

**Throughput reference points for sizing**
- Postgres on 2 vCPU / 4 GB (Huawei RDS spec table): ~372 TPS / 7,439 QPS on an unstated workload — [Huawei Cloud](https://support.huaweicloud.com/en-us/pwp-rds/rds_03_0004.html). A tuned 2 vCPU / 8 GB Postgres reached ~1,706 read-write pgbench TPS — [dev.to bare-metal series](https://dev.to/ionehouten/bare-metal-vs-aws-rds-a-deep-dive-into-numa-aware-tuning-and-postgresql-performance-part-2-2daa). A VPS pgbench blog got ~1,285 TPS — [simononline, Jan 2026](https://simononline.azurewebsites.net/2026/01/26/2026-02-11-pgbench). All of these are loose comparisons.
- A PocketBase (SQLite) site served about 3M requests a month on one small server — [PocketBase discussion #4506](https://github.com/pocketbase/pocketbase/discussions/4506).

### Inferences
- Load estimate, my arithmetic, not sourced. Assume ~10 runs per player per day, each writing one score row and a run record. 1,000 DAU then gives ~10k–20k writes/day, under 1 write/s on average. 50,000 DAU gives ~0.5–1M writes/day, ~6–12/s on average and perhaps 50–100/s at peak. Both sit far below the ~370–1,700 TPS that a 2 vCPU Postgres manages in the figures above. The real load at 50k DAU is leaderboard *reads*. Those should be cached for a few seconds, or served as precomputed top-N lists.
- Sizing: at **~1,000 DAU** a 1 vCPU / 1–2 GB box is enough: Hetzner CPX02 or CPX12 in the EU, a $6–$12 DO droplet, or Oracle free. At **~50,000 DAU** a 2–4 vCPU / 4–8 GB box is comfortable: Hetzner CPX22/CPX32 (EU ~$20–$41), DO $24–$48, OVH ~$7–$10 if its numbers hold. Add an offsite backup and a second small box or a managed DB for safety.
- With Hetzner's US prices (~$21 for 2 GB) and its stock problems, DO ($12 for 2 GB) or OVH may now be cheaper and more reliable for a US-centric Steam audience. Hetzner EU is still competitive for European players.
- Oracle Always Free is fine for a staging box or a hobby leaderboard. It is risky as the sole home of player accounts unless offsite backups run daily. A busy game will not trip the idle rule, but the abuse/termination anecdotes and capacity limits remain.

### Gaps
- No verified official prices for Vultr, Linode/Akamai or OVH (403s, redirects, conflicting trackers).
- Whether Hetzner CPX is truly out of stock or only shows that label on a static fetch.
- No pgbench result found on a like-for-like 1–2 vCPU VPS with a leaderboard-shaped workload.

---

## 2. App platforms: Fly.io, Railway, Render, Koyeb, Northflank, Cloud Run, Deno Deploy

### Takeaway
The cheapest always-on "API + Postgres" on a PaaS is about $5–$25/month. Free tiers either sleep (Render, Railway free), expire (Render free Postgres after 30 days), or vanished (Koyeb). Fly's old unmanaged Postgres is deprecated. Its Managed Postgres now has a **$4 Developer plan** (256 MB), but the next step is $38. Deno Deploy is shutting down, so rule it out.

### Cited Findings
**Fly.io** — [fly.io/pricing.md, fetched 2026-11-29](https://fly.io/pricing.md)
- Machines (iad): shared-cpu-1x 256 MB **$2.19**, shared-cpu-2x 512 MB $4.39, shared-cpu-4x 1 GB $8.78 per month. Volumes cost $0.15/GB-month, billed on provisioned size. Egress is $0.02/GB in NA/EU. A dedicated IPv4 is $2/month. Shared IPv4 and Anycast IPv6 are free. "No minimum spend."
- Free plan: $1 starter credit with no card. With a card, **$5 of usage per month**, covering Machines, volumes, bandwidth and **one Developer Managed Postgres**. Limit of 3 Machines and 1 user. The free plan was announced 2026-11-23. Memory rose to $6/GB-month on 2026-10-01. Once usage passes $5, the whole month bills at standard rates — [agentdeals hosting tracker (compiled Apr 2026, vendor records to 2026-11-29)](https://agentdeals.dev/hosting-pricing); [Fly 2026 pricing update](https://fly.io/pricing-update/).
- Managed Postgres plans per month: **Developer** shared-1x / 256 MB **$4** (up to 5 GB storage). **Basic** shared-2x / 1 GB **$38**. Starter 2 GB $72. Launch 8 GB $282. Storage $0.28/GB — [fly.io/pricing.md](https://fly.io/pricing.md).
- MPG inter-region private network traffic has been billed since Feb 2026 — [Fly community](https://community.fly.io/t/we-are-going-to-start-charging-for-mpg-inter-region-private-network-usage-from-febuary-2026/26561). Managed Postgres v2, rebuilt on Fly Machines, entered beta on 2026-05-19 — [Fly changelog](https://fly.io/changelog/managed-postgres-v2-beta.md).
- **Unmanaged ("Legacy") Fly Postgres is deprecated** in favour of `fly mpg`. Fly staff: expect "a less and less smooth ride". Migration is by pg_dump, and support was always the user's job — [Fly community: Future of Legacy Postgres](https://community.fly.io/t/future-of-legacy-postgres/24609). Legacy images still got a PostgreSQL 18.7 update on 2026-11-16 (same forum, per search summary).

**Railway** — Hobby **$5/month minimum, including $5 of usage**. Pro $20/month minimum. Egress $0.05/GB. The free plan is a 30-day trial with $5, then $1/month; free services sleep after 5–10 min idle — [agentdeals](https://agentdeals.dev/hosting-pricing). A real Hobby invoice for one always-on worker plus Postgres came to $21.08 — [search summary of dev.to comparison](https://dev.to/selfhost/railway-vs-render-pricing-reliability-the-2026-verdict-2fpp). Hobby reportedly now needs a card before deploying (same summary).

**Render** — Free web services sleep after 15 min, take ~1 min to spin up, include 5 GB bandwidth and are "not for production". **Free Postgres expires after 30 days.** The Starter instance is $7/month — [agentdeals](https://agentdeals.dev/hosting-pricing). Paid Postgres with 1 GB RAM is about $19/month — [search summary of price tracker](https://agentdeals.dev/hosting-pricing). Render repriced on 1 Aug 2026 — [Render article](https://render.com/articles/managed-postgresql-pricing-2026).

**Koyeb** — No free tier for new users since 2026-02-26. Pro costs **$29/month plus compute** ($10 compute included) and needs a card — [agentdeals](https://agentdeals.dev/hosting-pricing).

**Northflank** — Sandbox: 2 services, 2 jobs, 1 database and up to $20/month of resources. Not for production; its card requirement is unclear. Pay-as-you-go starts at $2.70/month (0.1 vCPU / 256 MB). Always on — [agentdeals](https://agentdeals.dev/hosting-pricing). No concrete Northflank Postgres price found.

**Google Cloud Run** — Always Free each month: 2M requests, 180k vCPU-s, 360k GiB-s and 1 GB NA egress. Needs a billing account. Scales to zero with cold starts — [agentdeals](https://agentdeals.dev/hosting-pricing). It holds no Postgres. Cloud SQL is extra; its price was not researched here.

**Deno Deploy** — Cloudflare acquired Deno. On 2026-10-09 Deno said Deploy runs **six more months, then shuts down** (≈ April 2027, an estimate from secondary sources). Free users get no migration help — [tech-insider](https://tech-insider.org/deno-team-joins-cloudflare-deploy-shutdown-2026/); [Deno migration guide](https://docs.deno.com/deploy/migration_guide/). Its free tier was cut in Aug 2026 — [agentdeals](https://agentdeals.dev/hosting-pricing).

### Inferences
- The cheapest always-on PaaS route with real Postgres is **Fly: a $2.19 Machine plus the $4 Developer MPG, about $6.20/month, likely inside the $5 credit or just above it**. 256 MB of Postgres RAM is tight, though, and the next step is $38. Railway Hobby (~$5–$21) is the simplest next option.
- A $6–$12 VPS gives 4–8x the RAM of any PaaS at the same money. The PaaS premium buys managed backups, TLS and deploys.

### Gaps
- Exact Northflank and Railway Postgres resource prices. Render's post-Aug-2026 Postgres tiers from the official page. Cloud SQL's minimum.

---

## 3. Self-hostable backend kits and DIY stacks

### Takeaway
Full Supabase self-hosted needs **4 GB RAM minimum, 8 GB recommended**, which is too heavy for a $6 box and overkill for accounts plus leaderboards. PocketBase is tiny and fine at this scale, but it is SQLite, not Postgres. The leanest Postgres route is a small Node/Bun/Hono API with Postgres on one VPS. Alternatively, extend the existing Cloudflare Worker and reach an external Postgres through **Hyperdrive, which is on the Workers Free plan at 100k queries/day**. Among self-hosted Heroku-style tools, Dokku is the lightest (~1 GB box) and Coolify wants 2 GB or more.

### Cited Findings
- **Supabase self-hosted:** minimum 4 GB RAM / 2 cores / 40 GB SSD, recommended 8 GB+ / 4 cores / 80 GB+. Optional services (Realtime, Storage, imgproxy, Edge Runtime) can be removed to cut needs. The stack is Studio, an API gateway, Auth (GoTrue), PostgREST, Realtime, Storage, postgres-meta, Postgres, Edge Runtime and Supavisor. The docs give no backup guidance. Snapshots ship about monthly, image-tag compatibility is "not guaranteed", and TLS, SMTP, secrets and server ops are on you — [Supabase self-hosting docs](https://supabase.com/docs/guides/self-hosting/docker). A stripped Railway template runs a reduced 7-service stack in about 1.5 GB — [search summary, Railway template](https://railway.com/deploy/supabase-lite.md). One self-hoster called upgrades "a gamble" and pins image versions — [dev.to](https://dev.to/lambopoewert/moved-from-hosted-supabase-to-self-hosted-on-a-single-vps-heres-what-i-learned-after-weeks-in-2om1).
- **PocketBase:** a single Go process with SQLite and no built-in horizontal clustering. Writes are serialised (one writer) — [search summaries of Encore and a sizing doc](https://encore.dev/articles/pocketbase-alternatives); [sizing doc](https://raw.githubusercontent.com/pylonsync/pylon/HEAD/docs/ops/SIZING.md). A real deployment reports about 3M requests a month on PocketBase and calls it production-ready "for small to medium sized projects" — [PocketBase #4506](https://github.com/pocketbase/pocketbase/discussions/4506). A vendor claims SQLite hits a hard limit past ~10,000 concurrent connections or multiple servers. Unverified.
- **Cloudflare Hyperdrive:** included in **both the Free and Paid** Workers plans. The free plan allows 100,000 queries/day; paid is unlimited, with pooling and caching at no extra charge (page modified 2026-06-18) — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/).
- **Coolify / Dokku / CapRover:** by Coolify's own comparison, CapRover and Dokku document a 1 GB minimum and Coolify and Dokploy 2 GB — [Coolify compare page](https://coolify.io/compare/coolify-vs-dokploy-vs-caprover-vs-dokku-vs-kamal). Idle overhead estimates: Dokku under 50–256 MB, CapRover 200–500 MB, Coolify 400–900 MB, with 4 GB often recommended — [Contabo](https://contabo.com/blog/coolify-vs-caprover/); [dev.to pickuma](https://dev.to/pickuma/coolify-vs-dokku-vs-caprover-self-host-paas-compared-in-2026-b0d). These are rough, vendor/affiliate-sourced figures.
- Appwrite, Nhost, Hasura and PostgREST alone: **not researched in this pass** (see Gaps).

### Inferences
- For this game (accounts, scores, run records, three leaderboard windows) a full BaaS kit is mostly unused weight. A roughly 300-line Hono/Bun or Node API on one VPS covers it: register/login (or OAuth/Steam ticket), submit score, get leaderboard. It runs in under 100 MB beside Postgres on a 1–2 GB box.
- **Worker + Hyperdrive + external Postgres** keeps everything in JS and on the Cloudflare account the relay already uses. The Worker holds the API and auth, and Postgres lives on a VPS or a managed host. The free 100k queries/day covers ~1,000 DAU easily. At 50,000 DAU it would likely need Workers Paid, which is widely reported at $5/month but was not verified in this pass.
- Weekly, yearly and all-time boards need nothing exotic in either SQL engine. Use one `scores` table with `(board, period_start, score DESC)` indexes, or a materialised top-N per period, reset by a cron/scheduled job or by deriving `period_start` from the timestamp.

### Gaps
- Resource needs and pricing of Appwrite, Nhost and Hasura self-hosted, and PostgREST's footprint (not fetched; budget limit).
- No benchmark of PocketBase on leaderboard-style write bursts.

---

## 4. Ops burden for one person: what realistically breaks

### Takeaway
The work is small but never zero. You need automated offsite backups that have been **restored at least once**, OS and Postgres patching, TLS renewal, disk-full and OOM alerts, and a plan for major Postgres upgrades. The common failures are not hacks. They are backups that never worked or covered only part of the data, retention that deleted the good copies, disks filling up, and upgrades that break containers. Offsite storage is cheap: B2 at about $6–$7/TB and R2 at $0.015/GB, both with 10 GB free.

### Cited Findings
- Backup failures solo developers report: backups covered one database but not the other six stateful services. Tests passed against throwaway containers but four problems surfaced on real data. Retention "would then happily keep [a bad backup] and delete older, good ones" — [buildwithmatija](https://www.buildwithmatija.com/blog/self-hosted-backups-postgres-garage-verified-restore); [dev.to "lost the cluster"](https://dev.to/codenificient/i-lost-the-cluster-six-weeks-dark-and-the-rebuild-that-followed-2ami). The three bars: automatic, stored somewhere the primary vendor cannot touch, and restored at least once — [dev.to indie SaaS backups](https://dev.to/chalom_ellezam_5989bce65e/your-indie-saas-has-zero-working-postgres-backups-heres-the-20-minute-fix-and-the-drill-you-need-2hpj). "The only backup that works is the one you have tested" — [RamNode pgBackRest guide](https://ramnode.com/guides/series/postgres-superstack/pgbackrest). A developer lost a production DB overnight and built a backup tool afterwards — [HackerNoon](https://hackernoon.com/i-lost-my-production-database-overnightheres-the-tool-i-built-so-you-dont).
- Offsite storage prices (third-party, Oct–Nov 2026): Backblaze B2 storage at $0.00695/GB-month ($6.95/TB), up from $6/TB in March 2026 according to one source; others still quote $6/TB. Egress ~$0.01/GB, free through Cloudflare (Bandwidth Alliance) — [Upstash, Oct 2026](https://upstash.com/blog/backblaze-b2-pricing-explained-2026). Cloudflare R2 Standard costs $0.015/GB-month, Infrequent Access $0.01, with free egress. Both have about 10 GB free — [devtoolpicks](https://devtoolpicks.com/blog/cloudflare-r2-vs-aws-s3-vs-backblaze-b2-indie-hackers-2026).
- Host-level backups: DO weekly backups cost +20% of the Droplet and daily +30% — [DO pricing](https://www.digitalocean.com/pricing/droplets). Oracle Always Free includes 5 volume backups — [Oracle](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm).
- Supabase self-host leaves TLS, SMTP, secrets and backups to the operator — [Supabase docs](https://supabase.com/docs/guides/self-hosting/docker). Fly Legacy Postgres was "always intended to be managed by the user" — [Fly community](https://community.fly.io/t/future-of-legacy-postgres/24609).
- Self-hosted apps "dying at 3 am" (OOM, disk, restarts) is a common write-up theme — [dev.to alanwest](https://dev.to/alanwest/why-your-self-hosted-app-keeps-dying-at-3-am-and-how-to-fix-it-5dba). The article was not read in full.

### Inferences
- A minimal one-person setup:
  - Nightly `pg_dump` (gzip, encrypted) to R2 or B2 by cron, plus a monthly scripted restore into a scratch container. At this data size (MBs to low GBs) it costs nothing within free tiers.
  - Add WAL-G or pgBackRest only when losing a day of scores becomes unacceptable.
  - Unattended-upgrades for OS security patches. Caddy for automatic TLS. Firewall with only 80/443/SSH open, SSH by key, Postgres never exposed publicly.
  - A free uptime check, plus a disk-usage alert.
  - Major Postgres version upgrades (pg_upgrade or dump/restore) about once a year.
- DDoS: putting the API behind Cloudflare's free proxy, or on the Worker itself, covers most of it. A bare VPS IP for the API is the weak point. The project already uses Cloudflare, so this is close to free.
- What realistically breaks, in order: an untested or partial backup, a full disk (logs, WAL, Docker images), OOM on a 1 GB box running too many containers (Supabase or Coolify), a failed upgrade, then the provider itself (Oracle reclamation, Hetzner stock, account suspension). Being hacked through an exposed Postgres or default passwords ranks lower and is avoidable.

### Gaps
- No Hacker News thread surfaced in search, and no per-hour estimate of monthly ops time from a solo dev. WAL-G and pgBackRest setup specifics were not fetched.

---

## 5. Is Postgres even the right choice vs Cloudflare D1 or Durable Objects storage?

### Takeaway
At this scale, D1 or Durable Objects SQLite would do the job for **$0 (free plan) to about $5/month**. They need no server to patch or back up, and they sit inside the Cloudflare account and JS codebase the relay already uses. Postgres's real advantages are portability (any host, standard tooling, easy migration to managed Postgres later), richer SQL and analytics, and no per-database size ceiling. Postgres is a sound choice, not a necessary one. A hybrid also works: Worker API plus Hyperdrive to a Postgres the owner controls.

### Cited Findings
- **D1 pricing** (page modified 2026-10-30): the free plan gives 5M rows read/day, 100k rows written/day, 5 GB total and 10 databases. Paid includes 25B rows read and 50M rows written per month, then $0.001 per M reads and $1.00 per M writes. Storage: 5 GB included, then $0.75/GB-month — [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
- **Durable Objects SQLite storage** (page modified 2026-11-13): the free plan gives 5M rows read/day, 100k written/day, 5 GB stored, 100k requests/day and 13,000 GB-s/day. Over a free limit, operations fail with errors. Paid: 1M requests/month included then $0.15/M; storage 5 GB-month then **$0.20/GB-month**. Storage billing began around 7 Jan 2026 — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).
- **Hyperdrive** lets a Worker use an external Postgres, free up to 100k queries/day — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/).
- SQLite is single-writer. That limits write scaling on one node, which matters for PocketBase on a VPS — [sizing doc](https://raw.githubusercontent.com/pylonsync/pylon/HEAD/docs/ops/SIZING.md). D1 is also one SQLite database per DB, so the same single-writer model applies per database. My inference; D1 internals were not fetched.
- DIY Postgres vs managed: DigitalOcean managed Postgres starts at $15 and Fly MPG at $4 (256 MB) or $38 (1 GB). A self-hosted Postgres on a $6–$12 VPS gives more resources but you own the backups — [DO/Bytebase](https://www.bytebase.com/blog/postgres-hosting-options-pricing-comparison/); [Fly](https://fly.io/pricing.md).

### Inferences
- Write budget check, my arithmetic: at 1,000 DAU × ~20 writes/day = 20k writes/day, well inside D1's free 100k/day. At 50,000 DAU, ~1M writes/day (~30M/month) exceeds the free daily cap but fits D1 Paid's 50M/month included rows. That comes to roughly $5/month total, assuming Workers Paid is $5 (not verified here). Index updates may count as extra rows written, which could double the write count. Unverified.
- Honest trade-off for the owner:
  - **D1/DO pros:** no server, no patching, built-in replication and Cloudflare's backups (D1 Time Travel, not verified here), the same platform and language as the relay, a free tier that covers launch, and no egress or DDoS worries.
  - **D1/DO cons:** vendor lock-in, SQLite dialect, the free plan hard-fails at its limits rather than slowing down, per-database size limits (not verified in this pass), and weaker tooling for ad-hoc analytics.
  - **Postgres pros:** standard, portable, scales vertically a long way, and has rich window functions (rank queries for leaderboards). It also gives a clean path to any managed Postgres if the Steam release takes off.
  - **Postgres cons:** someone runs it, or pays $4–$38+/month for a managed one.
- A balanced recommendation the writer could use: keep the API on the existing Worker. Put data in Postgres (a VPS or Fly MPG) through Hyperdrive if the owner wants Postgres for portability. Or put it in D1 if the lowest cost and lowest ops matter most. The schema is simple enough that moving D1 to Postgres later is a dump-and-load job.

### Gaps
- D1 max database size, D1 Time Travel retention and whether index writes count as rows written were not fetched this pass. The Workers Paid $5/month base price was not verified on an official page here.
- No source compared D1 and Postgres for game leaderboards specifically.
