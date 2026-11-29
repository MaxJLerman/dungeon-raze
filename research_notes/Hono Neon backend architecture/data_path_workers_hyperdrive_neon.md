# Data path: Hono on Cloudflare Workers, Drizzle, Hyperdrive, Neon Postgres (free plans)

All pages were fetched on 2026-11-29. Each citation gives the page's own last-modified date where the page showed one. Sources older than 2025 are flagged. "Inference" means my reasoning from the cited facts, not something a source states.

## 1. Hyperdrive vs Neon's serverless driver from a Worker, and which Drizzle driver works

### Takeaway
Cloudflare and Neon both recommend Hyperdrive with a standard TCP driver over Neon's serverless driver when the code runs on Workers. With Drizzle the supported combination is `drizzle-orm/node-postgres` with `pg` >= 8.16.3. Cloudflare says Drizzle with Postgres.js over Hyperdrive "is not currently supported". `drizzle-orm/neon-http` works without Hyperdrive, but it throws on `db.transaction()`.

### Cited Findings
- Cloudflare's Neon page tells you to use "a driver like node-postgres (pg) or Postgres.js to connect directly to the underlying database instead of the" Neon serverless driver, and says "Hyperdrive is optimized for database access for Workers." (page dated 2026-04-21) — [Cloudflare: Hyperdrive + Neon](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/)
- Neon's own Workers guide says "Hyperdrive is the recommended approach". With Hyperdrive it says to use native drivers (node-postgres or Postgres.js) "instead of the Neon serverless driver". Its serverless-driver alternative example uses `Client` from `@neondatabase/serverless` with the pooled `DATABASE_URL`. (2026-11-16) — [Neon: Use Neon with Cloudflare Workers](https://neon.com/docs/guides/cloudflare-workers)
- The two cannot be combined: "Hyperdrive relies on TCP connections between the client and the database", while the serverless driver "uses WebSockets or HTTP". Neon also says it does not recommend putting Neon's pooler behind Hyperdrive. (Neon blog, published 2024-12-26, updated 2025-02-27; **older than 2025 at first publication**) — [Neon blog: Hyperdrive + Neon FAQ](https://neon.com/blog/hyperdrive-neon-faq)
- Cloudflare's Drizzle page says to "Use node-postgres with Drizzle ORM when connecting through Hyperdrive". It also says: "Pairing Drizzle ORM with the Postgres.js driver over Hyperdrive is not currently supported." It gives no reason. It pins no versions (`npm i drizzle-orm pg dotenv`, `-D drizzle-kit tsx @types/pg @types/node`). (2026-10-01) — [Cloudflare: Drizzle ORM with Hyperdrive](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/drizzle-orm/)
- A likely reason, from primary evidence: open drizzle-orm issue #6096 (opened 2026-08-04, last updated 2026-10-06) reports that Drizzle's postgres-js adapter calls `client.unsafe(query, params)`, which Postgres.js treats as `prepare: false` whatever the client setting. It notes that "Postgres.js queries using `prepare: false` may not be cacheable" by Hyperdrive. A comment on rc5 reports that a proposed fix throws inside every transaction. — [drizzle-orm #6096](https://github.com/drizzle-team/drizzle-orm/issues/6096)
- Cloudflare's Postgres.js page says to avoid `prepare: false` because it "can cause queries to hang or fail intermittently". The minimum Postgres.js version is 3.4.5. (2026-10-01) — [Cloudflare: Postgres.js with Hyperdrive](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/postgres-js/)
- "The minimum version of `node-postgres` required for Hyperdrive is `8.16.3`." (2026-04-21) — [Cloudflare: node-postgres with Hyperdrive](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/node-postgres/)
- Neon's serverless driver has two modes. Over HTTP, `neon()` is "the fastest option for single queries" and for non-interactive transactions through `sql.transaction()`. Over WebSockets, `Pool` and `Client` give interactive transactions and sessions. In edge runtimes, "WebSocket connections can't outlive a single request", so they must be created, used and closed within one handler. The page publishes no benchmark numbers and pins no package version. (2026-11-18) — [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver)
- Drizzle's Neon page covers `neon-http`, `neon-serverless` (WebSockets) and node-postgres or Postgres.js for serverful use. Its install lines use `drizzle-orm@rc` and `drizzle-kit@rc`. — [Drizzle: connect Neon](https://orm.drizzle.team/docs/connect-neon)
- Drizzle's source shows `neon-http` cannot run transactions: `transaction()` does `throw new Error('No transactions support in neon-http driver')`. Its `batch()` instead runs the queries through the Neon client's non-interactive `client.transaction(...)`. — [drizzle-orm source, neon-http/session.ts](https://github.com/drizzle-team/drizzle-orm/blob/main/drizzle-orm/src/neon-http/session.ts) (read with `gh api` on 2026-11-29)
- Drizzle's release state on 2026-11-29: the latest stable is `0.45.4` (2026-10-08) and `drizzle-kit@0.31.11` (2026-09-21). The 1.0 line is still a prerelease, `v1.0.0-rc.6` (2026-11-20). — [drizzle-orm releases](https://github.com/drizzle-team/drizzle-orm/releases)
- **Measured latency.** Neither vendor publishes a head-to-head figure for Hyperdrive vs Neon's serverless driver.
  - Cloudflare's April 2025 post measured one set of queries: 1,200 ms connecting directly, 500 ms through Hyperdrive and 320 ms with Hyperdrive caching. A new connection needs "a bare minimum of 5 round trips". Cache hits cut query latency "from 20-70 ms to an average of around 4 ms". (2025-04-08) — [Cloudflare blog: Pools across the sea](https://blog.cloudflare.com/how-hyperdrive-speeds-up-database-access)
  - Neon's FAQ reports "~9x faster queries with Hyperdrive" for a global SELECT test. (Dec 2024 / Feb 2025) — [Neon blog: Hyperdrive + Neon FAQ](https://neon.com/blog/hyperdrive-neon-faq)
  - Hyperdrive now places "a single global `Endpoint` for each Hyperdrive" in the eligible data centre closest to the origin database. — [Cloudflare blog: Pools across the sea](https://blog.cloudflare.com/how-hyperdrive-speeds-up-database-access)

### Inferences
- Recommended stack: `drizzle-orm` 0.45.x stable with `drizzle-orm/node-postgres`, `pg` >= 8.16.3 and `@types/pg`, through Hyperdrive. Do not use the 1.0 RC that Drizzle's docs install by default unless the owner accepts a prerelease.
- `neon-http` without Hyperdrive is the fallback if the Hyperdrive daily query cap ever bites. The costs are no `db.transaction()` (only `db.batch()`), no edge cache, and every query is an HTTP fetch.
- On Workers Free each fetch counts against the 50 subrequests per invocation (section 7). This is my reading of Cloudflare's definition of a subrequest; no page says it about the Neon driver.

### Gaps
- No source gives a measured head-to-head of Hyperdrive vs `neon-http` from a Worker. The 9x figure and the 1,200/500/320 ms figures compare Hyperdrive with a direct TCP connection, not with Neon's driver.
- Cloudflare gives no official reason for the Postgres.js "not supported" line. Issue #6096 is the only primary evidence I found.

## 2. Hyperdrive on the Workers Free plan: limits, overage, which Neon string, transaction-mode consequences, Drizzle transactions

### Takeaway
The Free plan allows 100,000 Hyperdrive queries a day, counted whether cached or not, and resetting at 00:00 UTC. Past that, queries fail with an error. Each configuration gets about 20 origin connections, and an account up to 10 configurations. Give Hyperdrive Neon's **direct** (non-pooler) string. The pool works in transaction mode: SQL-level PREPARE/DEALLOCATE, session advisory locks and LISTEN/NOTIFY are unsupported. Protocol-level prepared statements (pg, postgres.js) and `SET` are supported. Interactive transactions on one `pg` client work but hold a pooled connection for their whole length.

### Cited Findings
- Free plan: "100,000 / day" database queries. "If you exceed any one of these limits, further operations of that type will fail with an error." "All limits reset daily at 00:00 UTC." Every query counts, "whether cached or uncached, whether query or mutation". (2026-06-18) — [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/)
- Hyperdrive limits (2026-11-27):
  - Configured databases per account: Free 10, Paid 100.
  - Origin database connections per configuration: Free "About 20", Paid "Up to 1,500". Connection counts may briefly exceed these during failover.
  - Initial connection timeout 15 s. Idle connection timeout 10 min.
  - Maximum statement duration 60 s ("Queries exceeding the maximum duration are terminated").
  - Maximum cached response size 50 MB.
  - Hyperdrive does not cap client connections from Workers.

  — [Hyperdrive limits](https://developers.cloudflare.com/hyperdrive/platform/limits/)
- Changelog: Hyperdrive came to the Workers Free plan on 2025-04-08. The number of origin connections became configurable on 2025-07-03, with a minimum of 5. On 2026-11-11 Paid limits rose to 100 configurations and 1,500 connections per configuration (from 25 and 100); that entry gives no Free values. — [Hyperdrive changelog](https://developers.cloudflare.com/changelog/product/hyperdrive/)
- Connection string: Cloudflare says to "uncheck the connection pooling" box in Neon and copy the direct string. It suggests a dedicated role such as `hyperdrive-user`. — [Cloudflare: Hyperdrive + Neon](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/). Neon agrees: "Turn **Connection pooling** off. Hyperdrive manages connection pooling, so you need the direct connection string." (2026-11-16) — [Neon: Cloudflare Hyperdrive guide](https://neon.com/docs/guides/cloudflare-hyperdrive)
- Pooling mode (2026-08-20):
  - "The Hyperdrive connection pooler operates in transaction mode."
  - `SET` is supported. Named prepared statements are supported "as implemented in the `postgres.js` and `node-postgres` drivers".
  - Session-level advisory locks are unsupported, because "A session-level lock can remain held by a pooled connection after your client disconnects".
  - `SET` inside BEGIN/COMMIT takes effect, and the connection is reset when it returns to the pool.
  - "It is not recommended to wrap multiple database operations with a single transaction", because a transaction blocks reuse of its connection.
  - `max_size` is "a soft limit". "All configurations have a minimum of 5 connections."

  — [Hyperdrive connection pooling](https://developers.cloudflare.com/hyperdrive/concepts/connection-pooling/)
- Unsupported features list (2026-11-03):
  - SQL-level PREPARE, DISCARD, DEALLOCATE and EXECUTE.
  - Session advisory locks; use transaction-level locks inside an explicit transaction instead.
  - `LISTEN` and `NOTIFY`.
  - "Any modification to per-session state not explicitly documented as supported elsewhere."
  - The page says "Neon currently runs Postgres 15.x". Neon itself offers newer versions, so this line looks out of date.

  — [Hyperdrive supported databases and features](https://developers.cloudflare.com/hyperdrive/reference/supported-databases-and-features/)
- Transactions hurt throughput: "Having query traffic written as transactions can limit performance", because the connection is held for the duration. "Failed to acquire a connection from the pool" usually means long-held connections have exhausted the pool. (2026-07-05) — [Hyperdrive troubleshooting](https://developers.cloudflare.com/hyperdrive/observability/troubleshooting/)
- For comparison, Neon's own PgBouncer also runs in transaction mode. It does not support SET/RESET, LISTEN/NOTIFY, WITH HOLD cursors, SQL PREPARE/DEALLOCATE, temp tables with PRESERVE/DELETE ROWS, LOAD or session advisory locks. Protocol-level prepared statements are supported. (2026-11-26) — [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

### Inferences
- **The daily caps stack.** Workers Free also caps the Worker at 100,000 requests a day (section 7), and every API request that reaches the database spends at least one Hyperdrive query. A Drizzle transaction probably spends one each for BEGIN and COMMIT as well (see Gaps).
  - At under 1,000 players this is very comfortable. As an example, 1,000 players × 20 API calls × 3 queries comes to 60,000 a day.
  - Two habits still matter: batch reads into single queries, and avoid transactions when one `INSERT ... RETURNING` or a CTE will do.
- Drizzle's `db.transaction()` on `drizzle-orm/node-postgres` sends BEGIN/COMMIT on one `pg` Client over one Hyperdrive connection, which transaction mode is built for. Keep transactions short. A run-record write plus a leaderboard upsert is fine.
- Do not use `pg_advisory_lock` for anything like a "one submit at a time" guard. Use `pg_advisory_xact_lock` inside a transaction, or a unique constraint.
- Connection budget: two configurations (cached and uncached, see section 3) come to about 40 origin connections. A 0.25 CU Neon compute allows 112, of which 7 are reserved (section 5), so 40 fits.

### Gaps
- No Cloudflare page says whether connection setup, BEGIN/COMMIT or a protocol-level Parse/Bind each count as a "query" toward the 100,000 a day.
- No page gives the exact error string a Worker sees once the Hyperdrive daily cap is reached.
- I found no GitHub issue reporting Drizzle `db.transaction()` failing through Hyperdrive with node-postgres. Cloudflare's pages document transactions as supported, not as tested with Drizzle.
- Temp tables are not mentioned on Hyperdrive's pages. The "per-session state" clause implies they are unsafe.

## 3. Hyperdrive query caching: defaults, what is cached, disabling, read-after-write

### Takeaway
Caching is **on by default**, with `max_age` 60 s (settable up to 1 h) and `stale_while_revalidate` 15 s. Read-only queries are cached. Writes, and queries that call STABLE or VOLATILE functions such as `NOW()` and `RANDOM()`, are not. There is no per-query switch: Cloudflare says to bind a second Hyperdrive configuration created with `--caching-disabled`, and to use it for auth, sessions and reads right after a write. Hyperdrive never invalidates a cached entry on write.

### Cited Findings
- "Query caching is enabled by default." Default `max_age` is 60 s (maximum 1 h). Default `stale_while_revalidate` is 15 s. (2026-07-05) — [Hyperdrive query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/)
- What is cached:
  - "Hyperdrive caches eligible read-only query responses and does not cache writes."
  - INSERT, UPSERT and CREATE TABLE are not cached. Nor is any query calling a STABLE or VOLATILE function (`NOW()`, `CURRENT_DATE`, `RANDOM()`); compute such values in the app and pass them as parameters.
  - Detection is by text, so a function name inside a SQL comment also makes a query uncacheable.

  — [Hyperdrive query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/)
- STABLE functions became uncacheable on 2026-02-23. Before that only VOLATILE ones were excluded. — [Hyperdrive changelog](https://developers.cloudflare.com/changelog/product/hyperdrive/)
- To disable caching: `npx wrangler hyperdrive create <name> --connection-string="..." --caching-disabled`, or `npx wrangler hyperdrive update <ID> --caching-disabled`. The page offers no per-query control; it suggests a second binding such as `HYPERDRIVE_CACHE_DISABLED` and counting connections across both configurations. — [Hyperdrive query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/)
- Read-after-write: "Hyperdrive does not purge or invalidate cached read query results when your application writes to your database." Cloudflare says to use a cache-disabled configuration for "authentication, sessions, permissions, billing, admin settings, and reads right after a write". Caching suits reads that tolerate brief staleness. — [Hyperdrive query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/)
- Driver settings can stop caching: Postgres.js with `prepare: false` is not cacheable. — [Hyperdrive troubleshooting](https://developers.cloudflare.com/hyperdrive/observability/troubleshooting/). Drizzle's postgres-js adapter forces that, which is one more reason to use `pg` — [drizzle-orm #6096](https://github.com/drizzle-team/drizzle-orm/issues/6096)

### Inferences
- **Recommended setup.** Use two bindings in `wrangler.jsonc`:
  - `HYPERDRIVE` (cached, perhaps with `max_age` 60 s or less) for public leaderboard reads: weekly, yearly and all-time top N.
  - `HYPERDRIVE_FRESH` (`--caching-disabled`) for:
    - every Better Auth query (sessions, accounts, verification);
    - run-record writes;
    - a player's own "my rank / my best" read straight after submitting a score;
    - anything inside a transaction.

  Two Drizzle instances, one per binding, keep this explicit in code.
- Without that split, the risks are concrete:
  - A session-validity read could return a revoked session for up to 75 s (60 s `max_age` plus 15 s stale-while-revalidate).
  - A player who submits a score and then reloads the board could see the old board.
- Do not put `NOW()` or `date_trunc('week', now())` in leaderboard SQL if it is meant to be cached. Compute the week or year start in the Worker and pass it as a parameter, or the query silently stops being cached.
- Cached queries still spend the daily quota, so caching saves latency and database load, not Hyperdrive quota. To save Worker requests and quota as well, put the leaderboard response in the Workers Cache API or KV. That is hosting territory, left to the hosting researcher.

### Gaps
- No page says whether reads inside an explicit BEGIN/COMMIT are cached.
- No page shows how to set `max_age` or `stale_while_revalidate` (the exact flags) in the fetched text. The CLI reference was not fetched.

## 4. Per-request client lifecycle in a Worker; nodejs_compat and compatibility date

### Takeaway
Create a new `pg` `Client` for each request with `env.HYPERDRIVE.connectionString`, `await client.connect()`, then wrap it with `drizzle(client)`. Cloudflare's current examples do not call `client.end()` or `ctx.waitUntil`. Its April 2025 blog and changelog samples do call `ctx.waitUntil(connection.end())`. The `nodejs_compat` flag is required. The docs set `compatibility_date` to "today's date" and state no minimum.

### Cited Findings
- The node-postgres example creates the `Client` inside `fetch`. Its comment reads "Create a new client instance for each request. Hyperdrive maintains the" underlying pool, "so creating a new client is fast". It never calls `client.end()` or uses `ctx.waitUntil`. It does not discuss `Pool`. (2026-04-21) — [Cloudflare: node-postgres](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/node-postgres/)
- The Drizzle example follows the same pattern: `new Client({ connectionString: env.HYPERDRIVE.connectionString })`, `await client.connect()`, `drizzle(client)`, and the comment "Create a new client instance for each request." `ctx` is declared but unused, and there is no `end()`. (2026-10-01) — [Cloudflare: Drizzle ORM](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/drizzle-orm/)
- Older samples do close connections: `ctx.waitUntil(sql.end());` in the 2025-04-08 blog post — [Cloudflare blog](https://blog.cloudflare.com/how-hyperdrive-speeds-up-database-access); `ctx.waitUntil(connection.end());` in the 2025-04-08 and 2026-08-07 changelog code — [Hyperdrive changelog](https://developers.cloudflare.com/changelog/product/hyperdrive/)
- For Postgres.js, Cloudflare's example sets `max: 5` "due to Workers' limits on concurrent external connections" and `fetch_types: false` (saves a round trip when no array types are used). — [Cloudflare: Postgres.js](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/postgres-js/)
- The config needs `compatibility_flags: ["nodejs_compat"]`, commented "required for database drivers to function". `compatibility_date` is shown as "2026-11-29", with "Set this to today's date". No minimum date is given. — [Cloudflare: node-postgres](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/node-postgres/), [Cloudflare: Hyperdrive + Neon](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/)
- Neon's serverless driver, by contrast, must have its WebSocket `Pool` or `Client` created and closed within one request in edge runtimes. — [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver)

### Inferences
- In Hono: a middleware creates the `Client`, connects it, builds `drizzle(client)` (two instances if there are two bindings) and stores them with `c.set('db', ...)`. After `await next()` it calls `c.executionCtx.waitUntil(client.end())`.
  - Calling `end()` through `waitUntil` follows Cloudflare's own older samples and costs nothing in response time.
  - The current docs neither require nor forbid it. Treat it as optional but harmless.
- Never put a `pg` Client or Pool at module scope. A Worker isolate serves many requests and I/O objects cannot be shared across requests. Every vendor example above creates per request.
- Connect lazily, only on routes that touch the database, so static or health routes cost no Hyperdrive query and no connect time.

### Gaps
- No current Cloudflare page says outright whether `client.end()` should or should not be called with Hyperdrive. The change between the 2025 samples and the current examples is unexplained.
- Hono-specific Hyperdrive guidance was not found on Cloudflare's pages; the middleware pattern above is my inference.

## 5. Neon Free plan now: limits, scale to zero, cold start, connections, restore window, overage, ownership

### Takeaway
Neon Free (plans page dated 2026-11-24):

| Item | Free plan |
| --- | --- |
| Price | $0 |
| Projects | 100 |
| Storage | 1 GB per project (20 GB per account), raised from 0.5 GB in October 2026 |
| Compute | 100 CU-hours per project per month |
| Autoscaling | up to 2 CU |
| Branches | 10 per project |
| Egress | 5 GB per project per month |
| Restore window | 6 hours (1 GB of change history) |
| Scale to zero | after 5 min, cannot be disabled |

Cold start is "a few hundred milliseconds" per Neon's docs. When compute runs out, the compute is suspended until the next billing period; data is not deleted. Neon is now part of Databricks.

### Cited Findings
- Plans page (2026-11-24):
  - Free: 100 projects; "1 GB/project, 20 GB account total"; "100 CU-hours/project" per month; "Up to 2 CU (8 GB RAM)"; scale to zero "After 5 min".
  - Scale to zero: "Scale to zero is always enabled" and it "can't be disabled" on Free.
  - 10 branches per project, counting the root.
  - "5 GB per project per month" egress.
  - Restore: "up to 6 hours", with "1 GB of change history per project".
  - At the compute limit, "your compute is suspended until the next billing period or until you upgrade". At the storage limit, writes are blocked but the compute stays up. "None of these limits delete your data."

  — [Neon plans](https://neon.com/docs/introduction/plans)
- Pricing page (2026-11-04) shows the same Free line: $0; 100 projects; 100 CU-hours per project; 1 GB per project; 10 branches; 5 GB egress; "6 hours (1 GB limit)" restore; scale to zero after 5 min; Community support. It describes Neon as part of a backend platform "from Databricks". — [Neon pricing](https://neon.com/pricing)
- The storage rise: "The Neon Free plan now gives you 1 GB of database storage per project, up from 0.5 GB. Existing projects pick up the new limit automatically." The entry itself shows no date. A third-party pricing tracker dates it to 2026-10-05; that date is not confirmed by Neon. — [Neon changelog 2026-10-02](https://neon.com/docs/changelog/2026-10-02)
- Scale to zero: the compute "automatically scales to zero after 5 minutes" and "reactivates automatically within a few hundred milliseconds". "For Neon Free plan users, this setting is fixed." (2026-11-04) — [Neon scale to zero](https://neon.com/docs/introduction/scale-to-zero)
- Inactivity is defined by queries: "If there are no active queries for 5 minutes". Idle-in-transaction connections count as active. "Only the truly inactive connections are closed". On suspend, session state is lost: temp tables, prepared statements, advisory locks and LISTEN subscriptions. (2026-09-16) — [Neon compute lifecycle](https://neon.com/docs/introduction/compute-lifecycle)
- On cold starts: "activating a Neon compute from an idle state typically takes a few hundred milliseconds", plus network distance. Neon suggests longer connect timeouts and retries with exponential backoff and jitter. (2026-11-20) — [Neon connection latency](https://neon.com/docs/connect/connection-latency)
- Other cold-start figures, weaker sources:
  - Neon's "Cold starts just got hot" post reports about 500 ms, down from 3 to 6 s. I saw it only through a search summary and an aggregator copy, and its date is likely pre-2025 (**flag**). — [Neon blog: cold starts just got hot](https://neon.com/blog/cold-starts-just-got-hot)
  - An independent DEV Community review reports a median of 1.8 s, p95 2.6 s and a worst case of 3.1 s over 200 samples. Third party; not verified by fetch. — [DEV Community review](https://dev.to/pickuma/neon-review-serverless-postgres-that-separates-storage-and-compute-4ck3)
- Max connections: 0.25 CU (1 GB) allows 112 `max_connections`, 0.5 CU 225, 1 CU 450 and 2 CU 901. "Seven connections are reserved for the Neon superuser account." Neon's PgBouncer allows `max_client_conn=10000` and `default_pool_size=0.9 * max_connections`. The pooled string adds `-pooler` to the endpoint ID. (2026-11-26) — [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
- Ownership: Databricks agreed in May 2025 to acquire Neon for about $1 billion; TechTarget reported it as subject to closing conditions. — [TechTarget](https://www.techtarget.com/searchdatamanagement/news/366623864/Databricks-adds-Postgres-database-with-1B-Neon-acquisition). Neon's pricing page now says "from Databricks". — [Neon pricing](https://neon.com/pricing)

### Inferences
- **CU-hour budget.** At the 0.25 CU floor, 100 CU-hours is 400 hours of awake compute a month. A month has about 730 hours, so a database that never sleeps would run out late in the month.
  - Scale to zero is what keeps this inside Free.
  - Autoscaling to 2 CU burns 2 CU-hours an hour, so set the compute's maximum to 0.25 (or 0.5) CU to stretch the hours. This assumes Free allows setting the maximum; not confirmed.
- **Hyperdrive's idle pool should not keep Neon awake.** Neon counts only active queries, and Hyperdrive drops idle origin connections after 10 min. Neon's docs never mention Hyperdrive, though, so verify in Neon's monitoring after launch.
  - A search-engine summary claimed that Neon's Hasura page lists Hyperdrive as keeping computes awake. I fetched that page and it does not; it only links to the Hyperdrive guide.
- **A game with sparse traffic will hit cold starts.** The first request after 5 quiet minutes pays a few hundred ms or more, inside Hyperdrive's 15 s initial connection timeout. Cached leaderboard reads served from Hyperdrive's cache may not wake Neon at all.
- **The 6-hour restore window is short.** A scheduled `pg_dump` (over the direct string) to somewhere else is the only real backup on Free. That is the ops researcher's area.
- Storage: 1 GB is ample for accounts and run records at under 1,000 players.

### Gaps
- The plans page mentions no inactivity-deletion policy for idle Free projects. I found no source either way.
- I found no announcement confirming when the Databricks deal closed.
- No CU-hour change was found for 2026.
- The original date of the "cold starts just got hot" post was not confirmed.
- Whether Free allows capping the autoscaling maximum at 0.25 CU was not checked.

## 6. Migrations, Neon branching for dev, local development with wrangler dev

### Takeaway
Run `drizzle-kit generate` then `drizzle-kit migrate` (or `push` while prototyping) from the developer machine, against Neon's **direct** (non-pooler) string, never through Hyperdrive. For local work, point `wrangler dev` at a local Postgres with `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_<BINDING>`, which overrides `localConnectionString` in the Wrangler config. Locally, Hyperdrive's pooling and caching are bypassed. `wrangler dev --remote` uses the deployed Hyperdrive and touches production data. A Neon branch (10 per project on Free) can serve as a dev or staging database.

### Cited Findings
- Drizzle's migration options:
  - `drizzle-kit push` is "the best approach for rapid prototyping".
  - `drizzle-kit generate` writes SQL migration files from schema diffs, and `drizzle-kit migrate` applies those not yet applied, reading the history from the database.
  - Runtime `migrate(db)` from `drizzle-orm/node-postgres/migrator` is also offered, for serverless deploy steps.

  — [Drizzle migrations](https://orm.drizzle.team/docs/migrations)
- Neon: "we recommend using a direct (non-pooled) connection when performing migrations", and "using a pooled connection string for migrations can lead to errors". Neon's example applies migrations with a script using `drizzle-orm/neon-http/migrator`. (2026-11-18) — [Neon: Drizzle migrations](https://neon.com/docs/guides/drizzle-migrations)
- Neon's pooling page also recommends direct connections for schema migrations, `pg_dump`/`pg_restore` (which rely on `SET`) and `CREATE INDEX CONCURRENTLY`. — [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
- Local development (2026-04-21):
  - The variable format is `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_<BINDING_NAME>`. `localConnectionString` can go in the Wrangler config instead, and "the environment variable takes precedence".
  - With a local string, "Hyperdrive's connection pooling and query caching do not take effect".
  - `wrangler dev --remote` runs on Cloudflare with the deployed Hyperdrive, and "any database writes or side effects will affect your production data".
  - TLS must be stated where needed (for example `sslmode=require`).

  — [Hyperdrive local development](https://developers.cloudflare.com/hyperdrive/configuration/local-development/)
- Since 2025-12-04, `wrangler dev` can connect directly to remote and TLS databases through `localConnectionString`, without `--remote`. — [Hyperdrive changelog](https://developers.cloudflare.com/changelog/product/hyperdrive/)
- Related workers-sdk issues:
  - #10124 "Hyperdrive local does not seem to support SSL", closed 2025-07-29, before the December 2025 change.
  - #15520 remote Hyperdrive bindings under `getPlatformProxy()` never re-seed credentials, closed 2026-09-05.

  — [workers-sdk #10124](https://github.com/cloudflare/workers-sdk/issues/10124), [workers-sdk #15520](https://github.com/cloudflare/workers-sdk/issues/15520)
- Neon's guide warns, for Postgres.js 4, to remove `channel_binding=require` from `DATABASE_URL` in `.dev.vars` or `wrangler dev` fails with `CONNECTION_CLOSED`. It also notes that the local string's `sslmode=disable` can make Postgres.js reject connections. (2026-11-16) — [Neon: Cloudflare Hyperdrive guide](https://neon.com/docs/guides/cloudflare-hyperdrive)
- Free allows 10 branches per project, counting the root. — [Neon plans](https://neon.com/docs/introduction/plans)

### Inferences
- **Suggested flow:**
  1. Keep `DATABASE_URL_DIRECT` (Neon direct string, with `sslmode=require`) in a local `.env` read only by `drizzle.config.ts`.
  2. Run `drizzle-kit generate` and commit the SQL.
  3. Run `drizzle-kit migrate` from the dev machine, or from CI later, first against a Neon `dev` branch and then against `main`.
  4. Do not run migrations inside the Worker. They would spend Hyperdrive quota and fight the transaction-mode pool and the 60 s statement cap.
- For day-to-day work use a local Docker Postgres via `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgres://...localhost...` (and the same for the second binding). The caching split (section 3) then cannot be tested locally. Test it on a deployed preview pointed at a Neon dev branch with its own Hyperdrive configurations; Free allows 10.
- Neon's warning about `channel_binding=require` is written for Postgres.js. It is not shown to affect `pg`, but stripping it from local strings is harmless.

### Gaps
- Neon's branching docs were not fetched, so details of branch reset or copy-from-parent are not sourced here.
- I found no source saying whether `drizzle-kit` itself needs anything special for Neon beyond the direct URL.

## 7. Workers Free plan limits relevant to the API

### Takeaway
Workers Free (limits page dated 2026-11-25):

| Limit | Workers Free |
| --- | --- |
| Requests | 100,000 a day, reset at midnight UTC, Error 1027 when exceeded |
| CPU time | 10 ms per HTTP request |
| Memory | 128 MB per isolate |
| Subrequests | 50 per invocation (1,000 to internal services) |
| Simultaneous outgoing connections | 6 |
| Worker size | 64 MiB uncompressed, no compressed limit |
| Startup time | 1 s |
| Workers per account | 100 |
| Environment variables | 64 per Worker, 5 KB each |

Static-asset requests are "free and unlimited". The limits page does not say whether they count toward the 100,000. With `run_worker_first`, Free users over the limit get 429s.

### Cited Findings
- From the limits page (2026-11-25):
  - "a daily request limit of 100,000 requests, resetting at midnight UTC". When exceeded, Error 1027, shown or bypassed depending on the route's fail-open or fail-closed mode.
  - CPU "10 ms" per HTTP request. Memory "up to 128 MB" per isolate.
  - "Subrequests per invocation | 50 | 10,000 (up to 10M)" (Free, Paid). "Subrequests to internal services | 1,000".
  - "6" simultaneous outgoing connections waiting for headers.
  - "Worker size (uncompressed) | 64 MiB | 64 MiB". "There is no compressed size limit. Only the uncompressed bundle size counts." The gzip figure "is shown for reference but is not a limit".
  - Startup "1 second". 100 Workers per account. 64 environment variables of 5 KB each.

  — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- A subrequest is defined as a request made "using the Fetch API or to Cloudflare services like R2, KV, or D1"; Hyperdrive is not listed. — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Static assets (2026-11-12): "Requests to static assets are free and unlimited". "Requests to the Worker script ... are billed according to Workers pricing". With `run_worker_first`, Free users who exceed their limits "will receive a 429 (Too Many Requests) response instead of falling back to static asset serving". — [Static assets billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)

### Inferences
- **The size limit has changed.** Older versions of the limits page listed a compressed size limit for Free, 3 MB as I recall; no current source confirms that number. The current page says 64 MiB uncompressed and no compressed limit. Hono + Drizzle + `pg` + Better Auth fits easily either way.
- **10 ms CPU is the tightest Free limit for this API.** Time spent awaiting the database does not count as CPU, but these do: JSON work, Drizzle query building, `pg` protocol parsing and especially Better Auth's password hashing.
  - Password hashing (scrypt or argon2) can exceed 10 ms. Flag this for the Better Auth researcher.
- **Leaderboard queries** should return small top-N pages so row parsing stays inside the CPU budget.
- **Static assets.** If the game page is served as static assets by a separate Worker or Pages, those hits are free. Only API calls spend the 100,000 Worker requests and the 100,000 Hyperdrive queries.
- **Connections per request.** Keep at most one or two `pg` connections per request (one per binding), well under the limit of 6 simultaneous outgoing connections.

### Gaps
- No page says whether a Hyperdrive TCP connection counts against the 50 subrequests or the 6 simultaneous connections.
- No page states plainly whether static-asset requests count toward the 100,000 daily Worker requests. "Free and unlimited" implies they do not.
- When the compressed size limit was dropped was not found in a changelog.
