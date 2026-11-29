# Prototype: Hono + Better Auth + Drizzle on Workers (wrangler dev) against Postgres through a Hyperdrive binding

All evidence here comes from code run on 2026-11-29, on this Mac (Apple Silicon, macOS 25.5, Node 22.13.1), against a throwaway Postgres 17.6 cluster (Postgres.app) on 127.0.0.1:54329. Nothing was deployed. No Cloudflare or Neon account was used. No web searches were made: the sources are the prototype's own logs and outputs, plus the installed packages' code in `node_modules`.

Prototype root (left in place): `/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype` (below: `$ROOT`). The Worker is in `$ROOT/worker`, run logs are `$ROOT/wrangler-*.log`, SQL and EXPLAIN output are in `$ROOT/sql/`, and Node timings are `$ROOT/bench-*.txt`. Links below use full paths.

**Limits of local evidence.** `wrangler dev` runs workerd locally. It enforces no CPU limit. Its Hyperdrive binding is a local pass-through to Postgres: it has no pooler and no query cache, and it does not show production Hyperdrive behaviour such as transaction-mode pooling or prepared statements. CPU figures are Node on this Mac, not Cloudflare.

## 1. Does the stack build and run in wrangler dev through a local Hyperdrive binding?

### Takeaway
Yes. Hono 4.13.23, better-auth 1.7.29, drizzle-orm 0.45.4 and pg 8.23.1 run in `wrangler dev` (wrangler 4.169.1, workerd 1.20261127.1) with `nodejs_compat` and compatibility date 2026-11-27. They read and write Postgres through a Hyperdrive binding set by `localConnectionString`. Four setup problems came up and all were fixed: the local connection string needs a password, the Better Auth CLI moved to a new package, the guest-cookie host must match `baseURL`, and macOS limits the length of the Postgres socket path.

### Cited Findings
- **Versions installed** (from `npm ls` and the packages' `package.json`): hono 4.13.23, better-auth 1.7.29, auth (the Better Auth CLI) 1.7.29, @better-auth/core 1.7.29, @better-auth/drizzle-adapter 1.7.29, drizzle-orm 0.45.4, drizzle-kit 0.31.11, pg 8.23.1, postgres (Postgres.js) 4.1.1, wrangler 4.169.1, workerd 1.20261127.1, miniflare 5.20261127.1-beta, zod 4.6.7, kysely 0.28.20 (pulled in by better-auth), @noble/hashes 2.4.0, @cloudflare/workers-types 5.20261129.1, tsx 4.23.15, typescript 7.0.2 — [package.json](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/package.json)
- **Error 1, the CLI.** `@better-auth/cli` installs at 1.4.22 and npm marks it `deprecated = 'Package no longer supported…'`. It is out of step with better-auth 1.7.29. In 1.7 the CLI is the npm package `auth` (`description: 'The CLI for Better Auth'`, bins `auth` and `better-auth`). better-auth's own warning text says "Generate one with `npx auth secret`". Fix: `npm i -D auth@1.7.29`, then `npx auth generate --config src/auth-cli.ts --output src/db/auth-schema.ts --yes` printed "Schema was overwritten successfully!" — [create-context.mjs line 44](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/better-auth/dist/context/create-context.mjs)
- The CLI needs a static `auth` export. A small `src/auth-cli.ts` called the same per-request factory with a throwaway db. It generated tables `user` (with `is_anonymous`), `session`, `account` and `verification`. With `rateLimit.storage: "database"` it also generated `rate_limit` (id, key unique, count integer, last_request bigint). The email OTP plugin needed no extra table. Better Auth's generated tables use `timestamp` **without** time zone; the game tables were written with `timestamptz` — [auth-schema.ts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/src/db/auth-schema.ts)
- `npx drizzle-kit generate --name init` reported "6 tables" and wrote `drizzle/0000_init.sql`. `npx drizzle-kit migrate` reported "migrations applied successfully!". A second migration, `0001_ratelimit.sql`, added `rate_limit` — [drizzle/](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/drizzle)
- **Error 2, Hyperdrive local.** `wrangler dev` refused to start with `postgres://postgres@127.0.0.1:54329/proto`: `"message": "You must provide a password - e.g. 'user:password@database.example.com:port/databasename'"`, path `workers/0/hyperdrives/HYPERDRIVE`. Fix: give the role a password and switch `pg_hba.conf` host lines to `scram-sha-256` (as Neon uses), then use `postgres://postgres:protopw@127.0.0.1:54329/proto` — [wrangler-pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pg.log)
- Inside the Worker, the local binding shows `{"host":"7a79a42a97c5f2377a03cc6ffd2d1b91.hyperdrive.local","port":5432,"user":"postgres","database":"proto"}`. That is a local shim host, not the real database host. Two bindings (`HYPERDRIVE` and `HYPERDRIVE_NOCACHE`, each with its own `localConnectionString`) were both listed as "Hyperdrive Config local" and both worked — [wrangler-2bind.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-2bind.log)
- **Error 3, environment.** Postgres could not start with its Unix socket in the scratch folder: "Unix-domain socket path … is too long (maximum 103 bytes)". Fix: start with `-c unix_socket_directories='' -c listen_addresses=127.0.0.1` (TCP only) — [pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/pg.log)
- **Error 4, host mismatch** (detail in section 2). The magic link is built from `baseURL` (`http://localhost:8787`). A guest made on `127.0.0.1:8787` did not carry its cookie to the link, so no linking happened.
- **Postgres.js** (`drizzle-orm/postgres-js` with `postgres({max:5, fetch_types:false})`) also worked in `wrangler dev`: sign-in, linking, transactions, rollback and concurrent upserts. In drizzle-orm 0.45.4 the postgres-js session passes `prepare: name !== void 0`, so every unnamed query runs with `prepare: false`. Cloudflare's Drizzle page lists this combination as unsupported over Hyperdrive (coordinator's note, drizzle issue #6096). Local success proves nothing about production, because the local shim has no pooler — [wrangler-pgjs.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pgjs.log), [drizzle-orm/postgres-js/session.js prepareQuery](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/drizzle-orm/postgres-js/session.js)
- Result shapes differ between drivers: `db.execute(sql…)` returns `{rows}` with pg and a plain array with Postgres.js. The prototype handles both with `r.rows ?? r` — [app.ts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/src/app.ts)

### Key source files (abridged; full files under `$ROOT/worker`)

`wrangler.jsonc`
```jsonc
{
  "name": "dr-proto", "main": "src/index-pg.ts",
  "compatibility_date": "2026-11-27", "compatibility_flags": ["nodejs_compat"],
  "hyperdrive": [
    { "binding": "HYPERDRIVE", "id": "000…0",          // cached: leaderboard reads
      "localConnectionString": "postgres://postgres:protopw@127.0.0.1:54329/proto" },
    { "binding": "HYPERDRIVE_NOCACHE", "id": "111…1",  // uncached: auth, writes
      "localConnectionString": "postgres://postgres:protopw@127.0.0.1:54329/proto" }
  ],
  "vars": { "BETTER_AUTH_URL": "http://localhost:8787" }   // BETTER_AUTH_SECRET in .dev.vars
}
```

`src/index-pg.ts` (main path: pg, one Client per request)
```ts
export default makeApp(async (env, hd) => {
  const client = new Client({ connectionString: hd.connectionString });
  await client.connect();
  // (prototype also wraps client.query to count round trips -> x-db-queries header)
  return { db: drizzle({ client }), close: async () => { if (env.PG_END !== "0") await client.end(); } };
});
```

`src/auth.ts` (built per request)
```ts
import { betterAuth } from "better-auth/minimal";   // no Kysely in the bundle
export function createAuth(env, db, opts = {}) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL, secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: true },
    trustedOrigins: ["http://localhost:8787"],
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    session: { cookieCache: { enabled: env.COOKIE_CACHE === "1", maxAge: 300, strategy: "compact" } },
    rateLimit: { enabled: env.RATE_LIMIT !== "0", storage: "database", window: 60, max: 100 },
    socialProviders: { google: { clientId: "fake-client-id", clientSecret: "fake",   // PROTO ONLY
      verifyIdToken: async () => true,
      getUserInfo: async (t) => { const [sub, email] = String(t.idToken).split("|");
        return { user: { id: sub, email, emailVerified: true, name: "G " + sub }, data: { sub, email, email_verified: true } }; } } },
    account: { accountLinking: { enabled: true, trustedProviders: ["google"], allowDifferentEmails: true } },
    plugins: [
      anonymous({ onLinkAccount: async ({ anonymousUser, newUser }) => { console.log("[onLinkAccount]", …); await opts.onLink?.({ anonymousUser, newUser }); } }),
      magicLink({ sendMagicLink: async ({ email, url }) => console.log(`[magic-link] to=${email} url=${url}`) }),
      emailOTP({ sendVerificationOTP: async ({ email, otp, type }) => console.log(`[email-otp] … otp=${otp}`) }),
      bearer(),
    ],
  });
}
```

`src/app.ts` (Hono; abridged)
```ts
app.use("/api/*", async (c, next) => {
  const cached = c.req.method === "GET" && c.req.path.startsWith("/api/boards/");
  const h = await open(c.env, cached ? c.env.HYPERDRIVE : c.env.HYPERDRIVE_NOCACHE);
  c.set("db", h.db);
  c.set("auth", createAuth(c.env, h.db, { onLink: c.env.MIGRATE_ON_LINK === "0" ? undefined
    : ({ anonymousUser, newUser }) => migrateGuest(h.db, anonymousUser.user.id, newUser.user.id) }));
  try { await next(); } finally { c.executionCtx.waitUntil(h.close()); }
});
app.all("/api/auth/*", (c) => c.get("auth").handler(c.req.raw));

// guest -> account: move rows before Better Auth deletes the guest (FK cascade)
export async function migrateGuest(db, fromId, toId) {
  await db.transaction(async (tx) => {
    await tx.update(runs).set({ userId: toId }).where(eq(runs.userId, fromId));
    await tx.execute(sql`insert into best_scores (ruleset_id, board_key, user_id, score, reached_at, run_id)
      select ruleset_id, board_key, ${toId}, score, reached_at, run_id from best_scores where user_id = ${fromId}
      on conflict (ruleset_id, board_key, user_id) do update set score = excluded.score,
        reached_at = excluded.reached_at, run_id = excluded.run_id where excluded.score > best_scores.score`);
    await tx.delete(bestScores).where(eq(bestScores.userId, fromId));
  });
}

// run submit: one transaction
const out = await db.transaction(async (tx) => {
  const [run] = await tx.insert(runs).values({ userId, rulesetId, score, createdAt: at }).returning();
  const written = await tx.insert(bestScores)
    .values(boardKeys(at).map((k) => ({ rulesetId, boardKey: k, userId, score, reachedAt: at, runId: run.id })))
    .onConflictDoUpdate({ target: [bestScores.rulesetId, bestScores.boardKey, bestScores.userId],
      set: { score: sql`excluded.score`, reachedAt: sql`excluded.reached_at`, runId: sql`excluded.run_id` },
      setWhere: sql`excluded.score > ${bestScores.score}` })
    .returning({ boardKey: bestScores.boardKey, score: bestScores.score });
  return { runId: run.id, boardsWritten: written };
});
```

`src/db/game-schema.ts`
```ts
export const runs = pgTable("runs", { id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  rulesetId: integer("ruleset_id").notNull(), score: integer("score").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow() });
export const bestScores = pgTable("best_scores", {
  rulesetId: integer("ruleset_id").notNull(), boardKey: text("board_key").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  score: integer("score").notNull(), reachedAt: timestamp("reached_at", { withTimezone: true }).notNull(),
  runId: uuid("run_id"),
}, (t) => [primaryKey({ columns: [t.rulesetId, t.boardKey, t.userId] }),
  index("best_scores_rank_idx").on(t.rulesetId, t.boardKey, t.score.desc(), t.reachedAt)]); // see section 6: emits DESC NULLS LAST
```

`src/boards.ts`
```ts
export function isoWeekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dow);   // Thursday of this ISO week
  const isoYear = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(isoYear, 0, 1)) / 86400000 + 1) / 7);
  return `w:${isoYear}-W${String(week).padStart(2, "0")}`;
}
export const boardKeys = (d: Date) => [isoWeekKey(d), `y:${d.getUTCFullYear()}`, "all"];
```

### Inferences
- The `localConnectionString` approach is enough for local development. Since it needs a password, a local Postgres for this project should run with password auth (scram), not `trust`.
- Docs and tutorials that name `@better-auth/cli` are stale for 1.7. Pin `auth` to the same version as `better-auth`.

### Gaps
- `tsc` type-checking was not run (the code ran through esbuild/wrangler and tsx only), so type errors in the prototype were not checked.
- How pg and Postgres.js behave against real Hyperdrive (pooling, prepared statements, caching) cannot be tested locally.

## 2. Better Auth flows: guest, session, upgrade (magic link, email OTP, Google), cookies and linking

### Takeaway
A guest made with `POST /api/auth/sign-in/anonymous` gets a session by cookie and by bearer token. Upgrading by magic link, email OTP or Google sign-in fires `onLinkAccount` only when the guest's session (cookie or `Authorization: Bearer`) comes with the verify request. The account always gets a **different user id**, and Better Auth then **deletes the guest**. The foreign-key cascade deletes the guest's runs and scores unless `onLinkAccount` moves them first. That was shown both ways. `/link-social` is different: it keeps the same user id, but leaves `isAnonymous = true` and the placeholder email. A later `/delete-anonymous-user` then deleted that Google-linked user and its scores.

### Cited Findings
- **Guest sign-in** (`curl -i -c jar.txt -X POST …/api/auth/sign-in/anonymous -H 'Origin: http://localhost:8787' -d '{}'`) returned 200 with `Set-Cookie: better-auth.session_token=<token>.<hmac>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax`, a `set-auth-token: <token>.<hmac>` header and `access-control-expose-headers: set-auth-token`. The body was `{"token":…,"user":{"name":"Anonymous","email":"js4zw1eit32l1nktq2sm1wbnxrrhpio7@anonymous.placeholder.invalid","isAnonymous":true,"id":"aiuf6IelHOfXjIMZ35YXPzZ2ZhHuRZnk",…}}`. There was no `Secure` attribute, because `baseURL` was http (https was not tested). The session lasts 7 days (`expiresAt` = created + 7 d) — [anon.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/curl/anon.txt)
- **Session read** works by cookie, and by `Authorization: Bearer <set-auth-token value>` with no cookie (bearer plugin). Both return the same session and user — [wrangler-pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pg.log)
- **Origin checks.** A request with no `Origin` header was accepted (200, from curl). `Origin: https://evil.example` got `403 {"message":"Invalid origin","code":"INVALID_ORIGIN"}`. A second anonymous sign-in while already a guest got `{"code":"ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY"}` — [wrangler-pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pg.log)
- **Magic link, failed case.** The guest was made on `127.0.0.1`. The logged link was `http://localhost:8787/api/auth/magic-link/verify?token=…&callbackURL=%2Fdone`. Following it gave `302 Location: http://localhost:8787/done` and a new session cookie. `onLinkAccount` did **not** fire. A new user `player1@example.test` (`email_verified = t`) was created, and the guest and its 3 runs and 3 best rows stayed where they were. Cause: the cookie belonged to another host. A link opened in another browser or device behaves the same way, since it also carries no guest cookie.
- **Magic link, working case** (same host for everything): `[onLinkAccount] {"from":"8KzYa6Mp…","to":"oRILYzlv…"}`. After it, `/api/me` showed the new user (`email: player2@example.test, emailVerified: true, name: ""`), the guest user row was gone, and the guest's 2 runs and best rows (1200 on all three boards) now belonged to the new user id — [wrangler-pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pg.log)
- **Bearer-only upgrade.** A guest that only ever used `Authorization: Bearer` requested the link and then called the verify URL with that header. That also linked it: `onLinkAccount` fired, `302`, `set-auth-token` carried the new session, and the guest was deleted. A link clicked in an email carries no header, so this works only if the client calls verify itself — [flow.sh](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/curl/flow.sh)
- **Linking into an existing account** (the email already had a user) fired `onLinkAccount` with `to` = the existing user id. The merge kept the higher score per board: the account's 2000 stayed when the guest brought 100, and the guest's runs were moved — [wrangler-pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pg.log)
- **Without moving rows** (`--var MIGRATE_ON_LINK:0`): `onLinkAccount` fired and the guest was deleted. Afterwards "guest rows left: 0", "player3 best rows: 0", "runs of guest: 0". The guest's 3333 score was lost to `ON DELETE CASCADE` — [wrangler-nomig.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-nomig.log)
- The reason is in the plugin code. Its after-hook runs on paths starting with `/sign-in`, `/sign-up`, `/callback`, `/magic-link/verify`, `/email-otp/verify-email`, `/one-tap/callback`, `/passkey/verify-authentication`, `/phone-number/verify` and `/verify-email`. It calls `onLinkAccount` and then `internalAdapter.deleteUser(anonymous id)` unless `disableDeleteAnonymousUser`, the same user, or the new session is also anonymous — [anonymous/index.mjs](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/better-auth/dist/plugins/anonymous/index.mjs)
- **Email OTP upgrade.** A guest with 2 runs (best 777) called `POST /api/auth/email-otp/send-verification-otp {"email":"otp1@example.test","type":"sign-in"}`, which returned `{"success":true}` and logged `otp=019985`. Then `POST /api/auth/sign-in/email-otp {"email":…,"otp":"019985"}` returned 200 with the new session cookies. `onLinkAccount` fired, the guest was deleted, and `otp1@example.test` now owned 2 runs and 777 on all three boards — [wrangler-cc1.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-cc1.log)
- **Google ID-token sign-in as a guest** (`POST /api/auth/sign-in/social {"provider":"google","idToken":{"token":…}}`, with `verifyIdToken` faked to true) returned 200 and fired `onLinkAccount`. The session became the new user (`isAnonymous=false`), the guest was deleted and its 321 score moved. The first attempt failed with `401 FAILED_TO_GET_USER_INFO` because the fake `getUserInfo` returned `data: {}`: the account key comes from the raw profile (`data.sub`) in `resolveOAuthAccountKeyForAPI`, which turns any resolver failure into that one error — [account-key.mjs](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/better-auth/dist/oauth2/account-key.mjs)
- **`/link-social` as a guest.** By default it returned `401 {"code":"LINKING_DIFFERENT_EMAILS_NOT_ALLOWED"}`, because the guest's placeholder email differs from the Google email. With `account.accountLinking.allowDifferentEmails: true` it returned `200 {"url":"","status":true,"redirect":false}`. The user id stayed the same, rows stayed in place (654 on all boards), `account` gained `google | g-sub-3 | <same id>`, and `onLinkAccount` fired 0 times. **The user stayed `is_anonymous = t` with the placeholder email.** A later Google sign-in from a fresh cookie jar returned the same user with `isAnonymous=true` — [wrangler-cc1.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-cc1.log)
- **A danger from that state.** As that Google-signed-in but still `isAnonymous` user, `POST /api/auth/delete-anonymous-user` returned `{"success":true}`. Afterwards "user exists=0" and "google account rows=0": the user, its Google link and (by cascade) its scores were deleted.
- **IP address.** With `advanced.ipAddress.ipAddressHeaders: ["cf-connecting-ip"]` (option path in 1.7.29: `BetterAuthAdvancedOptions.ipAddress.ipAddressHeaders`, next to `disableIpTracking`) and a `cf-connecting-ip: 203.0.113.7` header, the session stored `ipAddress=203.0.113.7` and the rate-limit key was `203.0.113.7|/sign-in/anonymous`. Without the header, the key was `127.0.0.1|/get-session`, and the session's `ipAddress` was `""` in the earlier runs that had no option set — [init-options.d.mts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/@better-auth/core/dist/types/init-options.d.mts)
- Mounting with `app.all("/api/auth/*", c => auth.handler(c.req.raw))` served every flow above (GET verify and POST endpoints) — [app.ts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/src/app.ts)
- Email and password sign-up worked in workerd (`200`, 36–42 ms wall time in the wrangler log). In this build the bundle imports `node:crypto`, because `@better-auth/utils/password` maps the `workerd` export condition to `password.node.mjs`, which uses `node:crypto` scrypt with N=16384, r=16, p=1, dkLen=64 — [@better-auth/utils package.json exports](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/@better-auth/utils/package.json)

### Inferences
- In this design the guest's game rows must be moved inside `onLinkAccount`: re-point `runs` and merge `best_scores`, keeping the higher score. Otherwise the cascade wipes them. The other choice is `disableDeleteAnonymousUser: true` with a cleanup job.
- Email OTP fits a game better than magic link. The code is typed into the game, which already holds the guest session (cookie or bearer), so the link always works. A magic link opened in a different browser, a mail app's web view or another device carries no guest session: it makes or signs in a separate user and leaves the guest unlinked.
- If `/link-social` is used to keep the same id, the app must set `isAnonymous = false` itself and should turn off or guard `/delete-anonymous-user`. Otherwise a linked player can delete their own account through the guest-only endpoint. Using `/sign-in/social` instead goes through `onLinkAccount` and the id change, like the email paths.
- The game page and the API should share one site (or the client should use bearer tokens). The verify host comes from `baseURL`, and the guest cookie is `SameSite=Lax` and host-only.

### Gaps
- No real Google or Discord OAuth redirect flow was run: there are no accounts, and none could be made. The Google tests used the ID-token path with a faked verifier. Discord has no ID-token path in this test, so the redirect callback (`/callback/discord`) and whether the guest cookie survives that cross-site redirect are untested.
- From reading the code only: generic-OAuth callbacks live at `/oauth2/callback/...`, which is not in the anonymous plugin's path list, so `onLinkAccount` would probably not fire for them. Not run.
- Cookie attributes over https (`Secure`, `__Secure-` prefix) were not checked.
- I did not look into where the `127.0.0.1` fallback IP comes from when `cf-connecting-ip` is missing.

## 3. Bundle size against the Workers limits

### Takeaway
The final prototype (pg, `better-auth/minimal`, anonymous, magic link, email OTP, bearer, Google, database rate limit) bundles to **1679 KiB uncompressed / 338 KiB gzip**, or **813 KiB / 238 KiB with `--minify`**. That is about 11% of the older 3 MB compressed figure, and about 2.6% of the 64 MiB uncompressed limit the coordinator reports for Workers Free. Importing `better-auth/minimal` instead of `better-auth` drops Kysely and saves about 100 KiB gzip. The choice of driver changes the size by about 11 KiB gzip.

### Cited Findings
- `npx wrangler deploy --dry-run --outdir <dir> src/index-<driver>.ts` printed a "Total Upload" line for each build (sizes in KiB, uncompressed / gzip):

| Build | pg | Postgres.js |
|---|---|---|
| `better-auth` main entry | 2317.60 / 431.57 | 2316.72 / 442.73 |
| main entry, `--minify` | 1017.04 / 285.36 | 1028.42 / 296.29 |
| `better-auth/minimal` | 1640.11 / 331.39 | 1637.94 / 342.28 |
| minimal, `--minify` | 789.54 / 232.89 | 800.71 / 243.69 |
| final (minimal + email OTP + Google + rate limit) | 1679.42 / 338.12 | — |
| final, `--minify` | 812.89 / 237.91 | — |

  ([dist-final-pg](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/dist-final-pg), [dist-pg](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/dist-pg)). Measured separately, `gzip -9` of `dist-pg/index-pg.js` gave 2,373,219 bytes raw and 437,851 bytes gzip.
- An esbuild metafile of the main-entry build (minified bytes per package): better-auth 206,125; **kysely 177,787**; @better-auth/core 134,806; zod 100,726; drizzle-orm 85,603; pg 47,560; jose 44,540; @better-auth/kysely-adapter 25,013; hono 20,444; better-call 19,135; @better-auth/drizzle-adapter 14,997. Kysely and its adapter are bundled even though only the Drizzle adapter is used.
- `better-auth/minimal` is documented in the source as "Better Auth initializer for minimal mode (without Kysely)". After switching, `grep -c kysely` on the bundle gave 0. The CLI still generated the same schema, and the guest upgrade flow still worked (`onLinkAccount` fired, rows moved; [wrangler-minimal.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-minimal.log)) — [auth/minimal.mjs](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/better-auth/dist/auth/minimal.mjs)
- Evaluating the final bundle's top level in Node (`import()` of the built file) took about 30.5 ms of CPU unminified and about 28 ms minified, in 3 runs each (local Node, not workerd).

### Inferences
- Size is not a constraint for this stack on either limit. Use `better-auth/minimal` and `--minify`.

### Gaps
- Cloudflare's startup-time limit for global scope was not looked up (no web search), and workerd's own startup time was not measured. The Node figure of about 30 ms is only a hint.

## 4. CPU per request (local Node on this Mac, not Cloudflare)

### Takeaway
Building the pg Client, the Drizzle instance and the Better Auth instance per request is cheap. Creating the auth instance takes a **median of about 0.13 ms** of CPU. Whole guest sign-in, session read, run submit and board read requests come to a **median of 1.5 to 3 ms (p90 3.4 to 5.6 ms)**, under the 10 ms free-plan figure. **Email and password sign-up is about 40 ms of CPU**, almost all of it scrypt (about 36 ms alone): roughly 4 times the 10 ms figure. The pure-JS scrypt fallback is worse, at about 64 ms.

### Cited Findings
- Method: `process.cpuUsage()` before and after each operation. This counts CPU in all of Node's threads (scrypt runs in the libuv pool) but not Postgres, which is a separate process. Each operation was run once cold, then 60 times (20 for sign-up and node:crypto scrypt, 10 for noble). Each run made a new pg `Client` (TCP, scram-sha-256 login), a new Drizzle instance and a new `createAuth(...)`, then called `auth.handler(Request)` or `auth.api.getSession`. Rate limit was off so the loop would not get 429s. Results from [bench-cpu-1.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/bench-cpu-1.txt) (script: [cpu.mts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/bench/cpu.mts)), command `N=60 npx tsx bench/cpu.mts`:

| Operation (local Node) | first | CPU median | p90 | max |
|---|---|---|---|---|
| `createAuth()` only (betterAuth + drizzleAdapter + plugins) | 0.64 | **0.13** | 0.44 | 3.37 |
| `createAuth()` + await `$context` (forces init) | 0.23 | 0.15 | 0.98 | 6.70 |
| pg Client connect + end (local TCP, scram) | 7.99 | 1.10 | 1.80 | 4.34 |
| (a) anonymous sign-in: connect + createAuth + handler | 4.90 | **2.96** | 5.55 | 7.54 |
| (b) get-session, cookie cache off | 3.12 | **1.90** | 4.57 | 8.47 |
| (b) get-session, cookie cache on (compact cookie) | 3.49 | 1.58 | 3.46 | 6.03 |
| (b) get-session, bearer header | 2.79 | 1.79 | 4.40 | 6.74 |
| (c) sign-up email+password (scrypt) | 45.46 | **40.11** | 45.21 | 51.15 |
| raw `node:crypto` scrypt N=16384 r=16 p=1 dkLen=64 | 36.57 | 35.74 | 37.92 | 38.19 |
| raw `@noble/hashes` scryptAsync (pure JS fallback) | 86.87 | 64.37 | 71.64 | 71.64 |

  All values are ms.
- Whole Hono requests through the real `makeApp` (pg, a new client per request), from [bench-cpu-app.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/bench-cpu-app.txt), CPU median / p90 / max in ms: `POST /api/runs` (session plus transaction) 2.77 / 5.53 / 7.91 with cookie cache off and 2.12 / 4.32 / 5.91 with it on; `GET /api/me` 2.18 / 4.87 / 7.05 off and 1.56 / 3.94 / 6.07 on; `GET /api/boards/all/top?n=10` 1.73 / 3.43 / 8.77; `?n=100` 1.83 / 3.86 / 9.93.
- A fresh Node process importing the TypeScript sources through tsx spent about 395 to 421 ms of CPU. Most of that is tsx compiling TypeScript on the fly, so it is not representative. Evaluating the built bundle took about 28 to 31 ms (section 3) — [bench-cold.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/bench-cold.txt)
- Wall times in `wrangler dev` agree: anonymous sign-in 5–6 ms, email sign-up 36–42 ms (`[wrangler:info] POST /api/auth/sign-up/email 200 OK (42ms)`). The local observability API's root spans showed 4, 5, 5 ms and 34, 36, 41 ms — [wrangler-minimal.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-minimal.log)

### Inferences
- Building the auth instance per request (as Cloudflare advises against a module-scope pool) costs well under 1 ms. It is not a reason to share instances across requests.
- About 1.1 ms of each request here is the local pg connect, including the client side of scram. Against Hyperdrive the Worker logs in to Hyperdrive's edge, and that cost may differ. A cookie-cache hit could skip connecting at all if the client were opened lazily (not built).
- Email and password sign-up would probably go over 10 ms CPU on the free plan if workerd's scrypt costs about the same as Node's. For guests, magic link, OTP and Google this does not matter, since they never hash a password. Leaving email and password out (or moving to the paid plan) avoids it.

### Gaps
- No measurement on Cloudflare itself (that needs a deploy). workerd's `node:crypto` scrypt may cost more or less than Node's, and local `wrangler dev` does not report CPU time per request.
- p90 and max values are noisy (GC, a laptop under other load).

## 5. Database queries per request, cookie cache and rate limit (for the Hyperdrive query quota)

### Takeaway
Without the cookie cache, each authenticated request spends **2 queries** on its session (session row plus user row). With `session.cookieCache` (`strategy: "compact"`), cookie requests spend **0**, but **bearer requests still spend 2**. Database rate limiting adds **2 to 3 queries to every HTTP call to `/api/auth/*`**. A run submit costs 6 queries (4 with the cookie cache).

### Cited Findings
- The pg `Client.query` was wrapped to count round trips, and the count came back in an `x-db-queries` header (also logged as `[db] … queries=N :: <sql heads>`). Run with `./qcount.sh` against `wrangler dev` started with `--var COOKIE_CACHE:0` and then `:1` — [qcount.sh](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/curl/qcount.sh), [wrangler-cc0.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-cc0.log), [wrangler-cc1.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-cc1.log)

| Request | cache off | cache on |
|---|---|---|
| `POST /api/auth/sign-in/anonymous` | 4 (rate_limit select, rate_limit insert, user insert, session insert) | 4 |
| `GET /api/me` (server-side `auth.api.getSession`), bearer | 2 | **2** |
| `GET /api/me`, cookie | 2 | **0** |
| `GET /api/auth/get-session` (HTTP handler), cookie | 4 (2 of them rate limit) | 2 (rate limit only) |
| `POST /api/runs` (session + begin, insert run, upsert, commit) | 6 | 4 |
| `GET /api/boards/all/top` (no auth) | 1 | 1 |

- Later, an anonymous sign-in logged 5 queries: rate_limit select, update, `delete from "rate_limit" where last_request < …` (cleanup), user insert, session insert. `sign-in/social` logged 3 rate-limit queries before its own work.
- With the cache on, the cookie jar held `better-auth.session_token` (79 characters) and `better-auth.session_data` (956 characters). The cache is a cookie, so a client that sends only `Authorization: Bearer` gets no benefit.
- Rate-limit rows seen: `203.0.113.7|/sign-in/anonymous | 2`, `127.0.0.1|/get-session | 2`. Server-side `auth.api.*` calls (as in `/api/me`) made no rate-limit queries. `rateLimit.enabled` must be set explicitly, since the option's doc says it is enabled only in production by default — [init-options.d.mts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/node_modules/@better-auth/core/dist/types/init-options.d.mts)

### Inferences
- For the 100k-a-day Hyperdrive query quota the coordinator mentions: a cookie-based browser client with the cookie cache on spends about 4 queries per run submit and 0 per session check. A bearer client spends 2 more on every authenticated call. Database rate limiting is the costliest part of the auth endpoints, so a Workers rate-limit binding or KV (secondary storage) may serve better. That idea was not tested.
- While the cookie cache is fresh, a revoked or upgraded session keeps showing its old data for up to `maxAge` (300 s here). The guest-to-account flows above set new cookies, so they were not affected.

### Gaps
- Queries per request through real Hyperdrive with caching (which may count differently against the quota) cannot be measured locally.
- The `jwe`/`jwt` cookie cache strategies and the size of their cookies were not measured.

## 6. Leaderboard design in Postgres (best per player per board, no reset job)

### Takeaway
The design works. One row per (ruleset, board_key, user) holds the best score. A conditional upsert (`ON CONFLICT … DO UPDATE … WHERE excluded.score > best_scores.score`, Drizzle `setWhere`) writes only on a higher score. Week keys computed in JS match Postgres `to_char(… at time zone 'UTC','IYYY-"W"IW')` on every one of 49,805 samples from 2000 to 2040. One trap was found and fixed: Drizzle's `score.desc()` builds the index as `DESC NULLS LAST`, so a plain `ORDER BY score DESC` cannot use it. Top-10 took **9.2 ms** with a seq scan, and **0.04 ms** with an index scan after the fix. "My rank" is a count of the players above you: **5–7 ms** for a mid-table player on a 120k-player board.

### Cited Findings
- **Upsert in wrangler dev.** A guest submitted 500, 300, 900. `boardsWritten` came back as 3 boards at 500, then `[]` for 300, then 3 boards at 900. Drizzle's SQL: `insert into "best_scores" (...) values ($1..$5, default), (...), (...) on conflict ("ruleset_id","board_key","user_id") do update set "score" = excluded.score, "reached_at" = excluded.reached_at, "run_id" = excluded.run_id where excluded.score > "best_scores"."score" returning "board_key"` — [bench-weekkeys.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/bench-weekkeys.txt)
- **Concurrency.** 30 parallel `POST /api/runs` from one user with random scores (max sent 98197) left 30 runs and best = 98197 on all three boards — [scores.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/curl/scores.txt)
- **Seed** ([seed.out](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/sql/seed.out)): 120,000 users. best_scores rows: `all` 120,015, `y:2026` 60,014, `w:2026-W48` 20,014 (200,045 in all). Scores of a third of the users were rounded to the nearest 1000 to make ties, then `vacuum analyze`. Sizes: heap 15 MB, rank index 13 MB, primary key 14 MB. Inserts took 0.1–0.65 s per batch.
- **EXPLAIN ANALYZE**, Postgres 17.6 locally, warm cache ([explain.out](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/sql/explain.out), [explain2.out](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/sql/explain2.out), [explain3.out](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/sql/explain3.out)):

| Query | Plan | Time |
|---|---|---|
| top 10 `all`, `ORDER BY score DESC, reached_at` (index `score DESC NULLS LAST` from Drizzle) | Parallel Seq Scan + top-N heapsort, 2027 buffers | **9.241 ms** |
| top 100 week board, same | Bitmap scan + sort | 2.515 ms |
| top 10, query says `score DESC NULLS LAST` (fix A) | Index Scan `best_scores_rank_idx`, 14 buffers | **0.040 ms** |
| top 10, index rebuilt as `score DESC` (fix B) | Index Scan | 0.026 ms |
| page at offset 5000 (fix B) | Index Scan over 5010 rows | 1.356 ms |
| my rank, correlated `count(*)` with OR tie-break, mid player (81,775 above) | Index Only Scan, Heap Fetches 0 | 7.023 ms |
| my rank, bottom player (119,981 above) | Index Only Scan, aggregate 6.7 ms | 14.283 ms total (includes the test's own lookup of the bottom player) |
| my rank, two counts with my score and time passed as parameters (`score > s` plus `score = s AND reached_at < t`) | two Index Only Scans | 5.291 ms |
| my rank with `rank() over (...)` | Seq Scan + external merge sort, 4368 kB on disk | 45.870 ms |
| 5 players just above me, OR predicate | Bitmap scan of 81,775 rows | 13.1 ms |
| 5 players just above me, two index ranges with parameters (`UNION ALL`) | two Index Scan Backward | **0.041 ms** |
| conditional upsert, 3 boards, lower score | Conflict Filter removed 3, nothing written | 0.050 ms |
| conditional upsert, 3 boards, higher score | 3 rows updated | 0.077 ms |

- All three rank methods agreed: `rank_two_counts 81776 | rank_or 81776 | rank_window 81776`.
- The generated DDL: `CREATE INDEX "best_scores_rank_idx" ON "best_scores" USING btree ("ruleset_id","board_key","score" DESC NULLS LAST,"reached_at")` — [0000_init.sql](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/drizzle/0000_init.sql)
- **Week keys** ([weekkeys.mts](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/worker/bench/weekkeys.mts), output in [bench-weekkeys.txt](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/bench-weekkeys.txt)): "samples 49805, JS vs SQL(UTC) mismatches 0". The same query without `at time zone 'UTC'`, in a session set to Europe/London, gave **171 mismatches**. 230 samples fell where the ISO week-year differs from the calendar year.
- Boundary keys from the Worker's `boardKeys()`: 2026-12-28 → `w:2026-W53 y:2026`; 2026-12-31T23:59:59Z → `w:2026-W53 y:2026`; **2027-01-01 → `w:2026-W53 y:2027`**; 2027-01-03T23:59:59Z → `w:2026-W53 y:2027`; 2027-01-04 → `w:2027-W01 y:2027`; 2021-01-01 → `w:2020-W53 y:2021`. The Worker endpoint `/api/debug/weekkeys` returned `match: true` for 2026-12-31, 2027-01-01, 2027-01-03 and 2027-01-04 under both drivers. A run submitted with `at: 2027-01-01T10:00:00Z` wrote `w:2026-W53`, `y:2027` and `all` — [wrangler-pgjs.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pgjs.log)

### Inferences
- In Drizzle, either write the index as `t.score.desc().nullsFirst()`, or write every leaderboard `ORDER BY` as `desc(score)` plus `NULLS LAST`. Then check with EXPLAIN that it shows an Index Scan. It is easy to get wrong without noticing.
- The cost of "my rank" grows with the number of players above you: about 5–7 ms of database time at 80–120k (not Worker CPU). That is fine at this scale. At millions of players a weekly board stays small, while the all-time board would need a rank cache or approximate ranks.
- Compute board keys in the Worker and pass them in as parameters, not `now()` in SQL. Every SQL computation must say `at time zone 'UTC'`, or the result follows the session time zone. This also suits Hyperdrive's rule (per the coordinator) that queries calling `NOW()` are not cached.
- Yearly boards by calendar year and weekly boards by ISO year disagree for up to 3 days around New Year: a 1 January run goes to last year's week 53 and this year's year board. Decide whether yearly boards should use the ISO year (`IYYY`) instead.

### Gaps
- Timings are from a local, fully cached Postgres. Neon's compute and cold starts would add latency, but query plans should be the same.
- Removing the guest's rows in a merge, and very large ruleset counts, were not scale-tested.

## 7. Transactions and connections through the local Hyperdrive binding

### Takeaway
Drizzle transactions work through the local binding with both drivers: a run insert plus three board upserts commit together, and an error thrown inside rolls back the run insert as well. With one pg `Client` per request, connections are closed whether or not `client.end()` is called. workerd appears to close a request's sockets when the request ends.

### Cited Findings
- **Rollback.** `POST /api/runs {"score":5000,"failAfterRun":true}` throws after the run insert inside `db.transaction`. It returned `{"error":"forced rollback after run insert"}`. Afterwards `select count(*) from runs` was still 3 and best stayed 900, not 5000 (pg). The same was seen with Postgres.js: 30 runs counted after 1 forced rollback and 30 good submits — [wrangler-pg.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pg.log), [wrangler-pgjs.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-pgjs.log)
- A transaction's queries on the wire were `begin | insert into "runs" … | insert into "best_scores" … | commit` on one connection — [wrangler-cc0.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-cc0.log)
- The guest-to-account move (`migrateGuest`: an update, an `insert … select … on conflict … where`, and a delete in one transaction) ran inside the `onLinkAccount` hook, on the same request's client, in every upgrade test.
- **Connections.** With `client.end()` in `waitUntil`, 50 concurrent board GETs left 0 server connections in `pg_stat_activity` afterwards. With `--var PG_END:0` (no `end()`), 100 concurrent GETs peaked at **27** server connections in samples taken during the burst, and **0** two seconds after. 50 GETs left 0 after 2 s and 0 after 20 s more. All requests returned 200 — [wrangler-noend.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-noend.log)
- **Two bindings.** Board GETs used `HYPERDRIVE` (meant to be cached) and everything else used `HYPERDRIVE_NOCACHE`. Both connected and served requests locally — [wrangler-2bind.log](/Users/maxlerman/Documents/Research/.research/dungeon-raze/backend-prototype/wrangler-2bind.log)

### Inferences
- Interactive transactions through Hyperdrive look usable for the run submit. In production Hyperdrive pools in transaction mode, which should keep a transaction on one connection. That rests on Cloudflare's docs (other researchers), not on this test.
- Leaving out `client.end()`, as current Cloudflare examples do, did not leak connections locally.

### Gaps
- No caching, pooling or real-latency behaviour could be seen locally, so the benefit of splitting the bindings is untested.
- Behaviour when Postgres is unreachable (Neon cold start, timeouts) was not tested.

Cleanup: Postgres was stopped with `pg_ctl -D $ROOT/pgdata stop` ("server stopped"), and no wrangler or workerd processes were left running. The prototype folder, its data directory and its logs are still in place.
