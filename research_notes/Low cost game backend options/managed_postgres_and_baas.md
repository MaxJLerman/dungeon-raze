# Managed Postgres hosts and Postgres-based BaaS for a solo indie game backend

Research date: 2026-11-29. Prices are USD and were read from each provider's live pricing page on 2026-11-29 unless a different date is given. Most pricing pages show no date of their own; where a page did show one it is noted.

Workload assumed for the cost estimates (an assumption, not a sourced fact): each player plays about 5 runs a day, each run writes one record of about 1 KB, and each player loads a leaderboard about 10 times a day. That gives about 15 database operations per daily player per day: about 450k operations a month at 1,000 daily players and about 22.5M at 50,000. Keeping every run record grows storage by about 1.8 GB a year at 1,000 daily players and about 90 GB a year at 50,000 (before indexes). Keeping only best scores plus recent runs makes storage negligible. Monthly active users (MAU) are assumed at 3 to 5 times daily players: about 3k to 5k MAU at 1,000 daily players, about 150k to 250k MAU at 50,000.

## Q1. Cost of each option at (a) zero/hobby traffic, (b) ~1,000 daily players, (c) ~50,000 daily players

### Takeaway
At hobby and 1,000-daily-player scale almost every option is $0 to $25 a month. The gap opens at 50,000 daily players: per-MAU auth billing makes Supabase climb into the hundreds of dollars (about $0.00325 per MAU over 100k), while Neon (auth free up to 1M MAU on its paid plan), Nhost (no per-user auth fee) and plain Postgres hosts stay roughly $25 to $100. Database compute and storage are cheap for this workload on every platform.

### Cited Findings

**Supabase** (BaaS: Postgres + auth + REST + edge functions + storage + realtime)
- Free: $0, 2 active projects, 500 MB database, 5 GB egress (+5 GB cached egress), 50,000 MAU, 500,000 edge function invocations, 1 GB file storage; projects pause after 1 week of inactivity. — [Supabase pricing](https://supabase.com/pricing)
- Pro: from $25/month, includes one project and $10/month of compute credits (enough for one Micro instance); extra projects from $10/month. — [Supabase pricing](https://supabase.com/pricing)
- Compute (billed hourly): Micro $10/month (1 GB RAM, shared), Small $15/month (2 GB), Medium $60/month (4 GB). — [Supabase pricing](https://supabase.com/pricing)
- Pro overages: MAU $0.00325 each beyond 100,000; egress $0.09/GB beyond 250 GB; database disk $0.125/GB beyond 8 GB per project; edge functions $2 per million beyond 2 million; realtime $10 per 1,000 peak concurrent connections beyond 500 and $2.50 per million messages beyond 5 million. — [Supabase pricing](https://supabase.com/pricing)
- Spend cap is on by default on Pro; turning it off allows usage beyond plan limits. — [Supabase pricing](https://supabase.com/pricing)

**Neon** (serverless Postgres, now owned by Databricks; adds managed auth, Data API, functions). Pricing page last updated 2026-11-04.
- Free: $0 permanent, 100 CU-hours per project per month, autoscaling up to 2 CU (8 GB RAM), 1 GB storage per project and 20 GB account total, 100 projects, 10 branches per project, 5 GB egress per project, scale to zero after 5 minutes (cannot be disabled), Neon Auth up to 60k MAU per project, 6-hour history window, 5 GB object storage per project. — [Neon pricing](https://neon.com/pricing)
- Launch: pay as you go with no minimum, $0.106 per CU-hour, storage $0.35/GB-month, 500 GB egress per project then $0.10/GB, scale to zero after 5 min (can be disabled), Neon Auth up to 1M MAU per project, up to 7 days history, instant restore $0.20/GB-month. — [Neon pricing](https://neon.com/pricing)
- Scale: $0.222 per CU-hour, same storage and egress prices, 1,000 projects, configurable scale to zero, up to 30 days history, private network transfer $0.01/GB. — [Neon pricing](https://neon.com/pricing)
- Neon Functions: $0.10 (Launch) or $0.12 (Scale) per active Capacity-Hour, $0.025/$0.03 waiting, $0.60 per million invocations; Free includes 10 active and 400 waiting Capacity-Hours and 1M invocations per project. — [Neon pricing](https://neon.com/pricing)
- Free plan storage was raised from 0.5 GB to 1 GB per project, applied automatically to existing projects. — [Neon changelog / Lakebase FAQ, via search](https://neon.com/docs/introduction/neon-and-lakebase) (a June 2026 third-party audit still quoted 0.5 GB per project: [dev.to audit, 2026-06-30](https://dev.to/alicespark/im-an-ai-and-i-audited-every-free-postgres-tier-several-arent-free-anymore-nb8), so the increase likely came between July and November 2026)

**Nhost** (open-source BaaS: Postgres + Hasura GraphQL + auth + storage + functions)
- Starter (free): 1 project active at a time, 1 GB database, 1 GB storage, 5 GB egress, 10 functions, 1 GB-hour execution, 10 s max execution; paused after 1 week of inactivity. — [Nhost pricing](https://nhost.io/pricing)
- Pro: from $25/month with $15 compute credits, 10 GB database, 50 GB storage, 50 GB egress, 50 functions, 10 GB-hours execution, 7-day backups; PITR from $100. — [Nhost pricing](https://nhost.io/pricing)
- Overages: database $0.20/GB, storage $0.05/GB beyond 50 GB, egress $0.10/GB beyond 50 GB, execution $0.18/GB-hour; Nhost says it never stops a project for exceeding limits but charges the excess. Compute add-ons: shared $15/vCPU/month, dedicated $50/vCPU/month, 2 GB RAM per vCPU. Team plan $599/month. — [Nhost pricing](https://nhost.io/pricing)
- Auth: "unlimited total users" (no MAU line item on the pricing page). — [Nhost pricing](https://nhost.io/pricing)

**Prisma Postgres** (managed Postgres billed per operation; no auth)
- Free $0 (no card): 200k operations/month, 2 GB storage, 50 databases, 10 pooled + 10 direct connections, no backups, hard $0 spend limit. — [Prisma pricing (full view)](https://prisma.io/pricing?view=full)
- Starter $10: 1M ops, 10 GB, $8 per extra 1M ops, $2/GB. Pro $49: 10M ops, 50 GB, $2 per extra 1M ops, $1.50/GB, 500 pooled / 50 direct connections. Business $129: 50M ops, 100 GB, $1 per 1M ops, $1/GB. — [Prisma pricing (full view)](https://prisma.io/pricing?view=full)
- Unlimited data transfer with no egress fees on all plans; an operation is one create/read/update/delete, a join counts as one. Spend limits block queries at 100% (no data deleted). — [Prisma pricing (full view)](https://prisma.io/pricing?view=full)

**PlanetScale Postgres** (plain managed Postgres; can be created and billed from the Cloudflare dashboard)
- PS-5 (1/16 vCPU, 512 MiB): $5/month single node or $15/month 3-node HA; PS-10 (1/8 vCPU, 1 GiB) $10 single (arm64); PS-20 $17; PS-40 $28; PS-80 $50 (AWS us-east-1, price snapshot dated 2026-11-29). Extra storage, backups and egress billed separately at rates not shown in the table. No free tier. — [PlanetScale pricing](https://planetscale.com/pricing)
- PlanetScale removed its free Hobby tier in 2024. — [dev.to audit, 2026-06-30](https://dev.to/alicespark/im-an-ai-and-i-audited-every-free-postgres-tier-several-arent-free-anymore-nb8)
- Cloudflare's Hyperdrive pricing page says PlanetScale Postgres and MySQL databases can be created from the Cloudflare dashboard and paid through the Cloudflare account. — [Hyperdrive pricing, modified 2026-06-18](https://developers.cloudflare.com/hyperdrive/platform/pricing/)

**Xata** (Postgres with copy-on-write branching)
- No hosted free tier; Xata Cloud has a free trial (no card); the open-source version is free to self-host. — [Xata pricing](https://xata.io/pricing)
- Instances: micro (1 GB) $9/month ($0.012/h), small (2 GB) $18, medium (4 GB) $35, large (8 GB, 2 vCPU) $70; storage $0.28/GB-month; scale to zero on all plans with about 1 s wake on Cloud. — [Xata pricing](https://xata.io/pricing)

**Aiven for PostgreSQL**
- Free: $0, 1 dedicated VM, 1 CPU, 1 GB RAM, 1 GB storage, no connection pooling, no choice of cloud or region; no time limit, but services unused for "an extended period" may be shut down. — [Aiven pricing](https://aiven.io/pricing?product=pg)
- Hobbyist from $12/month ($0.02/h): 1 CPU, 1 GB RAM, 8 GB storage. Startup from $75/month with 99.99% SLA. — [Aiven pricing](https://aiven.io/pricing?product=pg)

**Render Postgres**
- Free: 256 MB RAM, 100 connections, 1 GB fixed storage, expires 30 days after creation, 14-day grace period then deleted with all data; no backups, no connection pooling, one free database per workspace. — [Render pricing](https://render.com/pricing); [Render free docs](https://render.com/docs/free); [Render changelog: 30 days, previously 90 (2024-05-20)](https://render.com/changelog/free-postgresql-instances-now-expire-after-30-days-previously-90)
- Paid: 0.1c-256mb $6/month, 0.5c-1g $19, 1c-2g $40, 1c-4g $55, 2c-4g $75, 2c-8g $100; storage $0.30/GB. Workspace: Hobby $0 + compute, Pro $25 + compute. — [Render pricing](https://render.com/pricing)

**Railway** (run Postgres as a service, billed per second of use)
- Free Trial: one-time $5 credit for 30 days (deployments stop after). Free plan: $1/month of usage credit, does not expire. Hobby $5/month incl. $5 usage. Pro $20/month incl. $20 usage. — [Railway pricing](https://railway.com/pricing)
- Usage: about $20 per vCPU-month, $10 per GB RAM-month, $0.15 per GB volume-month, egress $0.05/GB. — [Railway pricing](https://railway.com/pricing)

**Crunchy Bridge** (managed Postgres; Crunchy Data now owned by Snowflake)
- Hobby-0 (2 cores, 0.5 GB) $9/month, Hobby-1 (1 GB) $18, Hobby-2 (2 GB) $35, Hobby-4/Standard-4 (4 GB) $70; storage $0.10/GB-month; prices include backups and connection pooling. The headline says "from $10/mo" while the table says $9. — [Crunchy Data pricing](https://www.crunchydata.com/pricing)

**AWS RDS / Aurora**
- Since 2025-07-15 new AWS accounts get $100 credits at sign-up plus up to $100 more from onboarding tasks; the Free plan lasts the earlier of 6 months from account opening or exhausting the credits and cannot be extended. Accounts opened before 2025-07-15 keep the legacy 12-month free RDS instances. — [AWS What's New, 2025-07-16](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan); [AWS Free Tier FAQs](https://aws.amazon.com/free/faqs/); [RDS free tier page](https://aws.amazon.com/rds/free)

**Google Cloud SQL**
- No always-free Cloud SQL tier was found. The cheapest Postgres instance, db-f1-micro (shared core, 0.6 GB RAM), is about $0.0105/hour (about $8/month) in us-central1 before storage (about $0.17/GB-month SSD), backups and egress; shared-core instances are not covered by the Cloud SQL SLA. — [Bytebase db-f1-micro (third party, indicative)](https://www.bytebase.com/dbcost/cloudsql/instance/db-f1-micro/); Firebase says Cloud SQL "starts as low as $9.37/month" — [Firebase SQL Connect pricing](https://firebase.google.com/docs/sql-connect/pricing). Google's own pricing page did not render in the fetch tool, so these are not confirmed from Google's table.

**Cloudflare Hyperdrive** (connection pooler and query cache from Workers to any external Postgres; not a database)
- Workers Free: 100,000 database queries per day (reset 00:00 UTC; over the limit queries error), 10 configs, about 20 origin connections per config. Workers Paid: unlimited queries, 100 configs, up to 1,500 origin connections. No charge for pooling, caching or egress. 60 s max query; 50 MB cache limit per response. — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/); [Hyperdrive limits](https://developers.cloudflare.com/hyperdrive/platform/limits/)

**Others noted**
- Koyeb advertises 1 GB free Postgres with scale to zero but the real cap is 5 active compute-hours a month; Tembo left managed Postgres in 2025; Fly.io's free allowance is gone; Timescale/Tiger Cloud is a 30-day trial only; Vercel Postgres is now a Neon integration. — [dev.to audit, 2026-06-30](https://dev.to/alicespark/im-an-ai-and-i-audited-every-free-postgres-tier-several-arent-free-anymore-nb8) (single secondary source)

### Inferences
Estimated monthly cost for this game under the workload assumptions above (my arithmetic from the cited prices, not provider quotes):

| Option | (a) hobby | (b) ~1,000 daily (3-5k MAU, ~450k ops, 1-3 GB) | (c) ~50,000 daily (150-250k MAU, ~22.5M ops, 10-90 GB) | Auth included |
| --- | --- | --- | --- | --- |
| Supabase | $0 (pauses if a week idle) | $0 fits the Free quotas; $25 Pro to avoid pausing and get backups | $25 + compute (Small nets +$5, Medium nets +$50) + MAU overage $162-$487 (50k-150k MAU over 100k) = roughly $200-$560 | Yes, but billed per MAU over 100k |
| Neon | $0 | $0 if compute sleeps enough; otherwise Launch about $20 (a 0.25 CU compute awake all month = 182 CU-h x $0.106 = $19.40, plus pennies of storage) | Launch, about 1 CU awake all month = 730 x $0.106 = $77 + 10-90 GB x $0.35 = $4-$32, so about $80-$110 | Yes, up to 1M MAU at no extra charge on Launch |
| Nhost | $0 (pauses if a week idle) | $25 Pro | $25 Pro + some compute add-on ($15-$50) + database overage $0.20/GB, so about $40-$100 | Yes, no per-user fee |
| Prisma Postgres + separate auth | $0 | $10 Starter (1M ops) | Pro $49 + 12.5M x $2 = $74 | No |
| PlanetScale Postgres (via Cloudflare billing) + separate auth | $5 | $5-$10 | $17-$50 plus storage/egress | No |
| Railway | about $1-$5 | $5 Hobby probably covers an idle-ish small Postgres | $20-$50 | No |
| Render | Free expires in 30 days; $6 | $6-$19 | $40-$100 + $0.30/GB | No |
| Crunchy Bridge | $9 | $9-$18 | $35-$70 + $0.10/GB | No |
| Xata | trial, then $9 | $9 | $18-$70 | No |
| Aiven | $0 (1 GB, may power off when idle) | $12 Hobbyist | $75 Startup | No |
| AWS RDS / Cloud SQL | credits for 6 months / about $8+ | about $15-$30 | $50-$150 | No (Cognito / Firebase Auth separate) |

- The single biggest cost driver at 50,000 daily players is auth billed per MAU, not the database. Supabase's 100k included MAU is enough at 1,000 daily players but not at 50,000 if anonymous guests count as MAU (see Gaps).
- Hyperdrive is free to add on Workers Free for up to 100k queries a day; at 1,000 daily players (about 15k queries a day) that fits; at 50,000 (about 750k a day) it needs Workers Paid. Workers Paid pricing itself was not researched here.
- For the database alone, the workload is small: even 50,000 daily players is about 9 writes per second on average, which a 1-2 GB RAM instance handles. Leaderboards with weekly/yearly/all-time windows are a few indexed queries; none of the providers needs a large instance for them.

### Gaps
- Neon's minimum compute size (believed to be 0.25 CU) was not confirmed on a fetched page; the Launch estimates assume it.
- Supabase's page does not say whether anonymous users count toward MAU billing (the anonymous sign-ins doc is silent). This decides whether the Supabase 50k-daily estimate is closer to $80 or $500.
- PlanetScale's included storage per PS-5 cluster and its storage/egress rates were not shown.
- Google Cloud SQL prices come from a third-party mirror and a Firebase page, not Google's own table.
- Workers Paid plan price was outside this scope.

## Q2. Free-tier traps: pausing, cold starts, caps, egress, connection limits, expiry, deletion

### Takeaway
The traps that matter for a hobby game are: Supabase and Nhost free projects pause after a week with no activity; Render's free database is deleted after 30 days plus a 14-day grace; AWS's free plan now ends at 6 months; Aiven may power off idle free services; Neon's free compute always scales to zero after 5 minutes (a cold start on the first query) and has a 100 CU-hour monthly cap. Neon and Prisma free tiers do not pause or expire.

### Cited Findings
- Supabase Free projects pause after 1 week of inactivity. — [Supabase pricing](https://supabase.com/pricing)
- Supabase's pausing doc: "low user database activity over a 7-day period" triggers pausing; "a few user requests per day over the past week is typically enough" to avoid it; an email warns about a week before; a paused project can be restored within 1 year of the pause, back to its previous state; paid projects cannot be paused for inactivity. — [Supabase project pausing](https://supabase.com/docs/guides/platform/project-pausing). Conflict: a 2024-06-24 changelog says paused Free projects are restorable for 90 days — [Supabase changelog](https://supabase.com/changelog/27497-paused-free-plan-projects-are-restorable-for-90-days); the current doc fetched today says 1 year.
- A Supabase community thread reports table data lost after restoring a paused Free project (single user report). — [GitHub discussion #39271](https://github.com/orgs/supabase/discussions/39271)
- Nhost free project "paused after 1 week of inactivity"; only one free project active at a time. — [Nhost pricing](https://nhost.io/pricing)
- Neon Free: scale to zero after 5 minutes, cannot be turned off; 100 CU-hours per project per month; 5 GB egress per project; suspended compute accrues no CU-hours. — [Neon pricing](https://neon.com/pricing)
- At the storage limit, writes fail on Neon Free. — [dev.to audit, 2026-06-30](https://dev.to/alicespark/im-an-ai-and-i-audited-every-free-postgres-tier-several-arent-free-anymore-nb8)
- Xata's scale-to-zero wake is about 1 s on Cloud and about 10 s self-hosted. — [Xata pricing](https://xata.io/pricing)
- Render Free Postgres expires 30 days after creation (was 90 days before 2024-05-20), then a 14-day grace period before deletion of the database and all data; no backups. — [Render free docs](https://render.com/docs/free); [Render changelog](https://render.com/changelog/free-postgresql-instances-now-expire-after-30-days-previously-90)
- Aiven free has no time limit but services unused for an extended period may be shut down; region not selectable. — [Aiven pricing](https://aiven.io/pricing?product=pg)
- AWS Free plan (accounts from 2025-07-15) ends at the earlier of 6 months or exhausted credits. — [AWS Free Tier FAQs](https://aws.amazon.com/free/faqs/)
- Railway's Free Trial stops deployments after 30 days; the ongoing Free plan gives only $1/month. — [Railway pricing](https://railway.com/pricing)
- Prisma Postgres Free has a hard $0 spend limit (no surprise bills; queries are blocked at the limit), 200k ops/month, 10 pooled connections, no backups. — [Prisma pricing (full view)](https://prisma.io/pricing?view=full)
- Hyperdrive on Workers Free errors once 100,000 queries a day are used, until 00:00 UTC. — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/)
- Supabase anonymous sign-ins: Supabase strongly recommends invisible CAPTCHA or Cloudflare Turnstile because bad actors can inflate the database; default limit 30 anonymous sign-ins per hour per IP. — [Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous)
- Render's free database has no managed connection pooling; Aiven free has no connection pooling. — [Render free docs](https://render.com/docs/free); [Aiven pricing](https://aiven.io/pricing?product=pg)

### Inferences
- For a game that may go weeks with no players during development, Supabase/Nhost pausing is the most likely to bite: the leaderboard would be unreachable until the owner resumes it by hand. A scheduled ping (for example a Cloudflare Worker cron) would likely keep it awake, but that sits against the spirit of the free tier.
- Neon's 5-minute scale to zero means the first leaderboard load after a quiet spell pays a wake-up delay; the 100 CU-hour cap is only reached if traffic keeps the compute awake more than roughly 400 hours a month at the smallest size.
- Render free and AWS's free plan are unsuitable for anything that must persist between builds.
- Anonymous guest accounts let anyone create rows without signing in; pairing them with Turnstile (already a Cloudflare product) and per-user row limits in RLS is the guard.

### Gaps
- Neon's documented cold-start time after scale to zero was not found on the pages fetched.
- Nhost's exact inactivity rule and restore window were not found.
- Aiven's "extended period" is not quantified on its page.

## Q3. Auth, row-level security and server-side functions in one bill; can a static page call them safely?

### Takeaway
Supabase, Nhost and now Neon bundle auth, RLS-backed APIs and functions so a static GitHub Pages page can talk to the backend directly with a public key and a user JWT. Supabase and Nhost support anonymous users that can later be linked to email or OAuth; Neon's managed auth does not offer anonymous sign-in. Plain Postgres hosts (Prisma, PlanetScale, Render, Railway, Crunchy, Xata, Aiven, RDS, Cloud SQL) need a server in front, which here could be the existing Cloudflare Worker. None of the BaaS options offer Steam login natively.

### Cited Findings
- Supabase anonymous sign-ins: `signInAnonymously()` creates a user that acts like a permanent one but loses access on sign-out, cleared browser data or another device; convert by `updateUser()` with email (then password) or `linkIdentity()` for OAuth such as Google; manual linking must be enabled; anonymous users use the `authenticated` role and RLS must check the `is_anonymous` JWT claim, preferably with restrictive policies. — [Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous)
- Supabase social providers include Apple, Discord, Google, Twitch, GitHub, Facebook, Twitter, Azure and others (19 listed); unlisted providers can be added through Custom OAuth/OIDC. — [Supabase social login](https://supabase.com/docs/guides/auth/social-login)
- Steam only supports OpenID 2.0, which exposes no OAuth 2.0/OIDC endpoints, so it cannot be plugged into Supabase's custom OIDC providers without an OIDC proxy; a GitHub issue requesting native Steam support is open. — [Ory Steam docs](https://www.ory.com/docs/integrates-with/social-sign-in/steam); [Supabase custom OAuth/OIDC providers](https://supabase.com/docs/guides/auth/custom-oauth-providers); [supabase/auth issue #451](https://www.github.com/supabase/auth/issues/451)
- Supabase Free includes 50,000 MAU and 500,000 edge function invocations; Pro 100,000 MAU and 2M invocations. — [Supabase pricing](https://supabase.com/pricing)
- Neon Auth ("Managed Better Auth") stores users and sessions in the project's Postgres under the `neon_auth` schema and is RLS-compatible (doc updated 2026-09-29). — [Neon Auth overview](https://neon.com/docs/auth/overview)
- Neon Auth OAuth providers: Google, GitHub, Vercel, Microsoft, Apple, Discord; only Google has shared dev credentials (not for production); Apple needs an HTTPS redirect (doc updated 2026-11-13). — [Neon OAuth setup](https://neon.com/docs/auth/guides/setup-oauth)
- Neon Auth supported plugins: Admin, Email OTP, JWT, Magic Link, OAuth Provider, Organization (partial), Open API, Phone Number (updated 2026-11-02); anonymous is not on the list. — [Neon Auth plugins](https://neon.com/docs/auth/guides/plugins)
- Neon's own agent skill file says managed auth does not include Better Auth's anonymous plugin; using it requires self-managed Better Auth on a Neon Function or another host. Better Auth's anonymous plugin itself supports linking to a new account via an `onLinkAccount` callback. — [Neon Auth skill file](https://neon.com/.well-known/agent-skills/neon-auth/SKILL.md); [Better Auth anonymous plugin](https://better-auth.com/docs/plugins/anonymous)
- Neon Data API exposes Postgres as a REST endpoint (`/rest/v1`, PostgREST-style), secured by JWT and RLS; the `@neon/neon-js` client runs in the browser and injects the Neon Auth JWT; Neon warns that the Data API has no permission layer of its own, so a missing RLS policy exposes the table to anyone with the URL; tokens expire after about 15 minutes; not supported with IP Allow or Private Networking or on Postgres 19 yet (doc updated 2026-11-11). — [Neon Data API](https://neon.com/docs/data-api/get-started)
- Nhost Auth: anonymous sign-in, then `deanonymizeUser` (email-password or magic link) or `POST /user/deanonymize` and `/user/deanonymize/sms` to convert. — [Nhost anonymous sign-in](https://docs.nhost.io/products/auth/sign-in-anonymous); [Nhost deanonymize reference](https://docs.nhost.io/reference/auth/post-user-deanonymize)
- Nhost Auth features: social OAuth providers, WebAuthn, email/password, magic link, 2FA, custom SMTP; unlimited users. — [Nhost pricing](https://nhost.io/pricing)
- Prisma Postgres plans list no auth; Prisma's pricing page compares itself against "Neon + Vercel" and Supabase Pro at about 50k MAU. — [Prisma pricing](https://www.prisma.io/pricing)

### Inferences
- The owner's needs (log in on phone and desktop, persistent records, leaderboards) fit Supabase or Nhost most directly: play as an anonymous guest, then link Google/Discord/Apple or a magic-link email to carry the account across devices, all from the static page with the anon key and RLS.
- Neon can do the same from the browser (Neon Auth + Data API + RLS) except for anonymous guests; the game would either require sign-in before scores are saved, keep guest scores locally until sign-in, or run self-managed Better Auth (for example in the existing Cloudflare Worker).
- Leaderboard integrity: with direct browser writes, any player can write any score their RLS policy allows. Score validation (rate limits, plausible ranges, signed run summaries) is best done in a server-side function (Supabase Edge Function, Nhost function, Neon Function, or the Cloudflare Worker), with RLS denying direct inserts to the score tables. This is a design inference, not a provider statement.
- A Steam release would need Steam login through a custom OpenID 2.0 bridge on any of these platforms (the Cloudflare Worker could host it).

### Gaps
- Whether Neon Auth email magic-link works without a custom SMTP provider on the Free plan was not checked.
- Nhost's list of OAuth providers (Discord, Apple) was not individually confirmed.
- Supabase's free-tier auth email sending limits (built-in SMTP) were not checked.

## Q4. Calling the database from a Cloudflare Worker

### Takeaway
All options can be reached from a Worker. Plain Postgres hosts go through Hyperdrive (free tier: 100k queries/day) with `pg` or `postgres.js`; Neon also has an HTTP/WebSocket serverless driver; Supabase, Neon (Data API) and Nhost (GraphQL) expose HTTP APIs that a Worker can call with `fetch`; PlanetScale Postgres can even be created and billed inside the Cloudflare dashboard.

### Cited Findings
- Hyperdrive supports node-postgres (`pg@8.16.3`+, recommended), Postgres.js (`3.4.5`+), Drizzle, Kysely, rust-postgres; Hyperdrive runs transaction pooling and Postgres.js must not set `prepare: false` or queries can hang. — [Hyperdrive connect to Postgres](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/)
- Hyperdrive limits and pricing: see Q1 (100k queries/day free; 10 configs and ~20 origin connections free; 100 configs and up to 1,500 on Paid; no egress charge). — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/); [Hyperdrive limits](https://developers.cloudflare.com/hyperdrive/platform/limits/)
- Neon serverless driver (`@neondatabase/serverless`) queries over HTTP (each query a fetch, fastest for single queries) or WebSockets (`Pool`/`Client` for sessions and interactive transactions); in Cloudflare Workers a WebSocket connection cannot outlive one request, so connect, use and close within the handler (doc updated 2026-11-18). — [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver)
- Neon Data API is plain HTTPS REST at `/rest/v1` with a JWT. — [Neon Data API](https://neon.com/docs/data-api/get-started)
- PlanetScale Postgres can be created from the Cloudflare dashboard and paid through Cloudflare. — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/)

### Inferences
- Since the co-op relay already runs on a Worker with a Durable Object, the cheapest architecture with plain Postgres is: Worker validates and writes scores, Hyperdrive pools to the database, and the static page talks only to the Worker. A BaaS lets the page skip the Worker for reads and account flows.
- Supabase's REST API (PostgREST) is plain HTTPS, so `supabase-js` or `fetch` from a Worker works without Hyperdrive; Supabase's direct Postgres connection can also sit behind Hyperdrive. This is general knowledge, not confirmed on a fetched page today.

### Gaps
- Cloudflare's per-provider Hyperdrive guides (Supabase, Neon, RDS, etc.) were not individually fetched.
- Workers Paid price and CPU-time limits were outside scope.

## Q5. Lock-in: plain Postgres you can pg_dump and move? Open source / self-hostable?

### Takeaway
Every option is real Postgres underneath, so table data can be dumped and moved. Lock-in sits in the extras: Supabase's `auth` schema and APIs, Nhost's Hasura GraphQL and auth, Neon Auth's `neon_auth` schema, and Prisma's per-operation model. Supabase, Nhost and Xata are open source and self-hostable; Neon's storage engine is open source too (not researched today).

### Cited Findings
- Neon Auth keeps users, sessions and OAuth configuration in the project's own Postgres under `neon_auth`, so auth data travels with a dump. — [Neon Auth overview](https://neon.com/docs/auth/overview)
- Supabase publishes self-hosting docs (for example custom OAuth providers on self-hosted Supabase). — [Supabase self-hosted custom OAuth providers](https://supabase.com/docs/guides/self-hosting/self-hosted-custom-oauth-providers)
- Xata's open-source version is free to self-host; Cloud plans use a "Xatastor" storage engine the page does not explain. — [Xata pricing](https://xata.io/pricing)
- Nhost advertises infrastructure-as-code and a free open-source tier of its stack (Postgres, Hasura, auth, storage). — [Nhost pricing](https://nhost.io/pricing)
- Prisma Postgres offers direct (non-pooled) connections on all plans (10 on Free, 50 on Pro), which allows standard Postgres tools. — [Prisma pricing (full view)](https://prisma.io/pricing?view=full)

### Inferences
- For a game whose data is a few tables (players, runs, scores), migration between any two of these is a `pg_dump`/`pg_restore` plus re-pointing the client. The costly part to move is auth: user identities, OAuth links and password hashes live in vendor-specific schemas (Supabase `auth`, Neon `neon_auth`, Nhost `auth`), and OAuth apps' redirect URLs must be re-registered.
- Writing game logic as SQL functions and RLS policies keeps it portable across Postgres hosts; writing it against Hasura GraphQL (Nhost) or vendor SDKs ties it more closely.

### Gaps
- Supabase and Nhost licence terms and the current self-hosting feature gaps (for example which dashboard features are missing self-hosted) were not checked.
- Whether Neon allows a logical-replication export out was not checked.

## Q6. Recent (2025-2026) pricing changes, acquisitions, shutdowns, incidents

### Takeaway
Consolidation is the theme: Databricks bought Neon (May 2025, about $1B) and Neon cut compute prices afterwards; Snowflake bought Crunchy Data (June 2025, about $250M); Tembo left managed Postgres; AWS replaced its 12-month free tier with a 6-month credit plan; Render shortened free databases to 30 days. Supabase had several multi-hour regional outages in 2026; Neon had a 5.5-hour us-east-1 start-up outage in May 2025.

### Cited Findings
- Databricks announced it would acquire Neon on 2025-05-14; reported price about $1B. — [Databricks press release](https://databricks.com/company/newsroom/press-releases/databricks-agrees-acquire-neon-help-developers-deliver-ai-systems); [The Stack](https://www.thestack.technology/databricks-just-bought-a-baby-postgres-provider-for-1-billion/)
- After the deal Neon's compute prices fell 15-25%: Launch from $0.14 to about $0.106 per CU-hour, Scale from $0.26 to about $0.222; Vantage attributes this to Databricks' AWS discounts (its inference). — [Vantage](https://www.vantage.sh/blog/neon-acquisition-new-pricing)
- Neon's architecture now underpins Databricks "Lakebase Postgres" (GA on AWS early February 2026, Azure 2026-03-03); Neon says existing setups will not break, the Free plan stays and Neon keeps billing directly. — [Neon and Lakebase](https://neon.com/docs/introduction/neon-and-lakebase); [Neon Databricks FAQ](https://neon.tech/databricks-faq); [InfoQ, 2026-02](https://www.infoq.com/news/2026/02/databricks-lakebase-postgresql)
- Neon May 2025: on two occasions customers in AWS us-east-1 could not create or start inactive databases for a total of 5.5 hours (running databases unaffected); cause was IP allocation in Kubernetes and a control-plane query plan change; Neon published an apology and recap. — [Neon postmortem](https://neon.com/blog/postmortem-delayed-start-compute-operations); [Neon apology and recap](https://neon.com/blog/an-apology-and-a-recap-on-may-june-stability)
- Supabase 2026-02-12: all services in us-east-2 down about 3h42m, caused by a deployment enabling a regional AWS networking feature; Supabase admitted slow communication. — [Supabase incident postmortem](https://supabase.com/blog/supabase-incident-on-february-12-2026)
- Other Supabase 2026 incidents from third-party trackers: about 8 hours of failing project actions across four regions on 2026-07-17, a roughly 1-day "unresponsive projects" incident in September, project lifecycle failures in all regions for 1h16m on 2026-10-21; Uptime Robot counts 13 incidents in 2026. — [UptimeRobot Supabase 2026](https://uptimerobot.com/is-it-down/supabase/2026/); [IsDown Supabase history](https://isdown.app/status/supabase/outage-history) (third-party, durations may differ from Supabase's records)
- Snowflake announced the Crunchy Data acquisition on 2025-06-02 (reported about $250M) and is folding it into "Snowflake Postgres"; it said it would support existing Crunchy customers. No notice about Crunchy Bridge's future was found. — [Snowflake press release](https://snowflake.com/en/news/press-releases/snowflake-acquires-crunchy-data-to-bring-enterprise-ready-postgres-offering-to-the-ai-data-cloud/); [TechCrunch](https://www.techcrunch.com/2025/06/02/snowflake-to-acquire-database-startup-crunchy-data/)
- AWS Free Tier change effective 2025-07-15 (credits + 6-month Free plan). — [AWS What's New](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan)
- Render free Postgres expiry cut from 90 to 30 days on 2024-05-20. — [Render changelog](https://render.com/changelog/free-postgresql-instances-now-expire-after-30-days-previously-90)
- Tembo exited managed Postgres in 2025; PlanetScale ended its free tier in 2024; Railway ended its recurring free tier in 2023. — [dev.to audit, 2026-06-30](https://dev.to/alicespark/im-an-ai-and-i-audited-every-free-postgres-tier-several-arent-free-anymore-nb8)
- Neon added Neon Auth (Managed Better Auth), a Data API, Functions and object storage to its plans (pricing page 2026-11-04), which makes it a BaaS competitor to Supabase rather than only a database. — [Neon pricing](https://neon.com/pricing)
- Supabase's paused-project restore window: 90 days per a 2024-06-24 changelog, 1 year per the current doc. — [Supabase changelog](https://supabase.com/changelog/27497-paused-free-plan-projects-are-restorable-for-90-days); [Supabase project pausing](https://supabase.com/docs/guides/platform/project-pausing)

### Inferences
- Neon's ownership by Databricks has so far meant lower prices and more features for small users, but its focus is now enterprise "Lakebase"; free-tier terms could change later. Nothing found says they will.
- Both Supabase and Neon have had multi-hour regional outages; for a hobby game neither record is disqualifying, but the game should treat the backend as optional (play continues, scores queue locally and sync later).

### Gaps
- No primary Neon announcement of the post-acquisition price cut was found (only Vantage's analysis).
- Nhost, Prisma Postgres and Xata incident histories were not researched.
- Whether Snowflake will keep Crunchy Bridge's Hobby plans is unknown.
