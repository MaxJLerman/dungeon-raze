# The backend: setup runbook

How to create the database, the hosting and the deploys for the accounts,
run records and leaderboards backend, from nothing, on free plans and with no
custom domain. The design and its evidence are in
`reports/Hono Neon backend architecture.md`; the local experiment it cites is
`backend-prototype/`. This file is the order of work and the exact commands.

**Status (2026-11-30): nothing here exists yet.** No Neon project, no
Hyperdrive config, no API Worker and no `api/` folder. Parts 1 to 3 can be
done today. Part 4 needs the stage 1 API code. Part 5 needs the stage 2 game
changes. Part 7 needs a custom domain, which the owner has deferred.

Each step ends with a **Check**. A fact marked *(docs)* was read on the
vendor's page on 2026-11-29 or 2026-11-30 (sources at the end), *(local)* was
tested on this Mac, and **Unsettled** means no page settles it: the step says
how to find out.

## What exists at the end

| Thing | Name | Where |
| --- | --- | --- |
| Neon project | `dungeon-raze`, Postgres 17 | neon.com console |
| Branches | `production` (the root) and `dev` | Neon project |
| Database | `neondb` | both branches |
| Roles | `neondb_owner` (owns the schema, runs migrations), `hyperdrive_api` (read and write rows only), `backup_ro` (read only) | both branches |
| Hyperdrive configs | `dr-prod-fresh`, `dr-prod-cached`, `dr-staging-fresh`, `dr-staging-cached` | Cloudflare account |
| API Worker, production | `dungeon-raze` | `https://dungeon-raze.dungeon-raze.workers.dev` |
| API Worker, staging | `dungeon-raze-staging` | `https://dungeon-raze-staging.dungeon-raze.workers.dev` |
| Relay | `dungeon-raze-relay`, unchanged but for one allowed origin | as today |
| Local secrets | `~/.config/dungeon-raze/` | the owner's Mac, never the repo |
| Backups | `~/Backups/dungeon-raze/`, nightly at 04:00 | the owner's Mac |

`dungeon-raze` is the account's workers.dev subdomain already, as the relay's
address shows (`README.md`). A Worker's address is
`<worker name>.<subdomain>.workers.dev`, and a Wrangler environment named
`staging` deploys as `<name>-staging`.

## Part 0: before you start

1. Tools on the Mac. Node 22 (`node -v`). Postgres.app with version 17, which
   gives `psql` and `pg_dump` 17 in
   `/Applications/Postgres.app/Contents/Versions/17/bin`. `openssl`.
2. Sign Wrangler in to the Cloudflare account the relay lives on:

       cd relay && npx wrangler login && npx wrangler whoami

   **Check:** `whoami` names the account that owns `dungeon-raze-relay`.
3. Commands below use `$PSQL`. Set it in each new shell:

       PSQL=/Applications/Postgres.app/Contents/Versions/17/bin/psql

4. A folder for secrets, outside the repo:

       mkdir -p ~/.config/dungeon-raze && chmod 700 ~/.config/dungeon-raze

5. Passwords. Every password and secret below is made with this, which gives
   44 characters of `A-Z a-z 0-9 - _`. That is 264 bits, far over Neon's
   minimum of 60, and safe in a connection string without escaping:

       openssl rand -base64 33 | tr '+/' '-_'

## Part 1: Neon

**Why Postgres 17, not Neon's default of 18** *(docs: "Postgres 18 is the
default version for new projects")*: the Mac's `pg_dump` is 17, and
`pg_dump` cannot dump a server of a newer major version. The prototype also
ran on 17. If 18 is wanted, install Postgres.app 18 first and use its
`bin` folder everywhere below.

1. Sign up at neon.com. *(docs: "The Free plan is permanent (not a trial);
   no credit card required.")*
2. **New Project.** Project name `dungeon-raze`. Region: the AWS region
   nearest most players; treat it as permanent. Under **Services**, expand
   the Postgres database and pick version **17**. Create.
   *(docs: the form asks for name and region, "the cloud provider is part of
   the region", and the version sits under Services.)*
   The project starts with a root branch called `production`, a database
   `neondb` and an owner role `neondb_owner` *(docs)*.
3. **Connect** (button on the project page). Select branch `production`,
   database `neondb`, role `neondb_owner`. Turn **Connection pooling** off:
   the host must not contain `-pooler` *(docs; Hyperdrive, migrations and
   `pg_dump` all need the direct string)*. Note the host (`ep-…neon.tech`)
   and the password.
4. Generate two passwords (Part 0, step 5) and write
   `~/.config/dungeon-raze/neon.env`:

       NEON_HOST_PROD=ep-xxxx.<region>.aws.neon.tech
       NEON_HOST_DEV=            # filled in at step 8
       OWNER_PW=<neondb_owner's password from step 3>
       API_PW=<new>
       BACKUP_PW=<new>
       NEON_OWNER_PROD="postgresql://neondb_owner:${OWNER_PW}@${NEON_HOST_PROD}/neondb?sslmode=require"
       NEON_API_PROD="postgresql://hyperdrive_api:${API_PW}@${NEON_HOST_PROD}/neondb?sslmode=require"
       NEON_BACKUP_PROD="postgresql://backup_ro:${BACKUP_PW}@${NEON_HOST_PROD}/neondb?sslmode=require"
       NEON_OWNER_DEV="postgresql://neondb_owner:${OWNER_PW}@${NEON_HOST_DEV}/neondb?sslmode=require"
       NEON_API_DEV="postgresql://hyperdrive_api:${API_PW}@${NEON_HOST_DEV}/neondb?sslmode=require"

   then `chmod 600 ~/.config/dungeon-raze/neon.env`. In a shell, load it with
   `source ~/.config/dungeon-raze/neon.env` (zsh expands the `${…}`).
   Neon's own strings also carry `&channel_binding=require`; it is left out
   here because Neon documents it breaking one driver locally, and
   `sslmode=require` keeps TLS.

   **Check:** `/Applications/Postgres.app/Contents/Versions/17/bin/psql "$NEON_OWNER_PROD" -c 'select version()'`
   prints PostgreSQL 17.
5. Create the two roles **with SQL, not the console**. Roles made in the
   console or API are added to `neon_superuser`; roles made with SQL get only
   basic public-schema privileges *(docs)*, which is what least privilege
   wants. Run as `neondb_owner`, with the passwords from `neon.env`:

       source ~/.config/dungeon-raze/neon.env
       PSQL=/Applications/Postgres.app/Contents/Versions/17/bin/psql
       $PSQL "$NEON_OWNER_PROD" -v ON_ERROR_STOP=1 -v api_pw="$API_PW" -v backup_pw="$BACKUP_PW" <<'SQL'
       CREATE ROLE hyperdrive_api LOGIN PASSWORD :'api_pw';
       CREATE ROLE backup_ro LOGIN PASSWORD :'backup_pw';
       GRANT CONNECT ON DATABASE neondb TO hyperdrive_api, backup_ro;
       GRANT USAGE ON SCHEMA public TO hyperdrive_api, backup_ro;
       ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
         GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hyperdrive_api;
       ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
         GRANT USAGE, SELECT ON SEQUENCES TO hyperdrive_api;
       ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
         GRANT SELECT ON TABLES TO backup_ro;
       ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
         GRANT SELECT ON SEQUENCES TO backup_ro;
       SQL

   The default privileges cover every table and sequence `neondb_owner`
   creates later, so migrations need no grants of their own, except for
   Drizzle's own schema (Part 4, step 3).

   *(local: on Postgres 17 with a non-superuser owner, `hyperdrive_api` could
   insert, update and delete in tables made afterwards, including identity
   and serial columns, and was refused `CREATE TABLE` ("permission denied for
   schema public"), `TRUNCATE` and the `drizzle` schema. `backup_ro` was
   refused `INSERT`. Not yet run on Neon; the Check is the test.)*

   *(local: passing the passwords with `-v` and `:'api_pw'` worked, and the
   role logged in with a password made as in Part 0.)*

   **Check:** `$PSQL "$NEON_API_PROD" -c 'select current_user'` prints
   `hyperdrive_api`, and `$PSQL "$NEON_API_PROD" -c 'create table t (x int)'`
   fails with permission denied.
6. Compute size. Open the `production` branch's compute settings and try to
   set both the minimum and the maximum to 0.25 CU. **Unsettled** whether
   Free allows pinning the maximum. Pinning stretches the 100 CU-hours a
   month to about 400 awake hours *(docs: 100 CU-hours per project)*. Note
   what the console allowed.
7. Before the first risky change to `production`, take the one manual
   snapshot Free allows *(docs: 6 hours of restore, 1 manual snapshot, no
   scheduled backups)*.
8. **The `dev` branch**, made after step 5 so it copies the roles: a branch
   "will have the same Postgres roles and passwords as the parent branch"
   *(docs)*. **Branches → New branch.** Parent `production`, name `dev`, data:
   current. **Turn auto-delete off**: a new branch is set to delete itself
   after 1 day by default *(docs)*. Create.
   Then **Connect** with branch `dev` selected, pooling off, and put its host
   in `NEON_HOST_DEV`. **Unsettled** whether a console-made branch always gets
   its own compute host; if the host matches production's, stop and check
   the branch's computes before going on.

   **Check:** `$PSQL "$NEON_API_DEV" -c 'select current_user'` prints
   `hyperdrive_api`.

## Part 2: Hyperdrive

Two configs per environment, both on the direct string with the
`hyperdrive_api` role. The cached one serves only public top-N board reads;
the other carries every auth query, every write and a player's own rank,
because cached reads are never invalidated by writes *(docs: caching is on
by default, 60 s max age plus 15 s stale-while-revalidate)*. The flags below
were read from `wrangler hyperdrive create --help` (Wrangler 4.168).

    cd relay    # any folder where npx finds Wrangler
    source ~/.config/dungeon-raze/neon.env
    npx wrangler hyperdrive create dr-prod-fresh     --connection-string="$NEON_API_PROD" --caching-disabled
    npx wrangler hyperdrive create dr-prod-cached    --connection-string="$NEON_API_PROD"
    npx wrangler hyperdrive create dr-staging-fresh  --connection-string="$NEON_API_DEV"  --caching-disabled
    npx wrangler hyperdrive create dr-staging-cached --connection-string="$NEON_API_DEV"

Each prints an `id`. Record the four ids; they go in `api/wrangler.jsonc`
(Part 3) and are not secret. Free allows 10 configs per account and about 20
origin connections each *(docs)*. These use 4 configs, and each branch's pair
can hold about 40 of the 112 connections a 0.25 CU compute allows *(docs: 112,
7 reserved)*.

**Check:** `npx wrangler hyperdrive list` shows the four, with the Neon hosts
and no `-pooler`.

## Part 3: the `api/` folder

Stage 1 of the plan writes the API code; this part is only its setup. The
code follows `backend-prototype/worker/` with these differences, because the
prototype was never meant to be reachable:

- No fake Google provider. The prototype's `verifyIdToken: async () => true`
  would let anyone sign in as anyone.
- No `emailAndPassword` (40 ms of CPU per sign-up locally, against the free
  plan's 10 ms), no `magicLink`, no `linkLog`, no `x-db-queries` header.
- `trustedOrigins` and `BETTER_AUTH_URL` are the deployed address, not
  `localhost`.
- `onLinkAccount` moves the guest's rows; `/link-social` is answered with 404
  (the report, "Guests upgrade by a typed code").

1. Pin the versions the prototype ran: `hono 4.13.23`, `better-auth 1.7.29`,
   `drizzle-orm 0.45.4`, `pg 8.23.1`, and as dev dependencies
   `wrangler 4.169.1`, `drizzle-kit 0.31.11`, `@types/pg`, `typescript`.
   Use `drizzle-orm/node-postgres`, never Postgres.js: Cloudflare lists
   Drizzle with Postgres.js over Hyperdrive as not supported *(docs)*.
2. `api/.gitignore`: `node_modules/`, `.wrangler/`, `.dev.vars`, `.env`.
3. `api/wrangler.jsonc`, with the four ids from Part 2:

   ```jsonc
   {
     "$schema": "./node_modules/wrangler/config-schema.json",
     "name": "dungeon-raze",
     "main": "src/index.ts",
     "compatibility_date": "2026-11-30",
     "compatibility_flags": ["nodejs_compat"],
     "workers_dev": true,
     "preview_urls": false,
     // the built page; build it first with node ../build.mjs --release
     "assets": { "directory": "../dist", "binding": "ASSETS", "run_worker_first": ["/api/*"] },
     // nothing about a player is stored in Cloudflare's logs, as with the relay;
     // wrangler tail still streams live
     "observability": { "enabled": false },
     "triggers": { "crons": ["0 3 * * *"] },
     "hyperdrive": [
       { "binding": "HYPERDRIVE", "id": "<dr-prod-cached id>",
         "localConnectionString": "postgres://postgres:localpw@127.0.0.1:54329/dungeon_raze" },
       { "binding": "HYPERDRIVE_FRESH", "id": "<dr-prod-fresh id>",
         "localConnectionString": "postgres://postgres:localpw@127.0.0.1:54329/dungeon_raze" }
     ],
     "vars": { "BETTER_AUTH_URL": "https://dungeon-raze.dungeon-raze.workers.dev", "RULESET": "1" },
     "secrets": { "required": ["BETTER_AUTH_SECRET"] },
     "env": {
       "staging": {
         "hyperdrive": [
           { "binding": "HYPERDRIVE", "id": "<dr-staging-cached id>",
             "localConnectionString": "postgres://postgres:localpw@127.0.0.1:54329/dungeon_raze" },
           { "binding": "HYPERDRIVE_FRESH", "id": "<dr-staging-fresh id>",
             "localConnectionString": "postgres://postgres:localpw@127.0.0.1:54329/dungeon_raze" }
         ],
         "vars": { "BETTER_AUTH_URL": "https://dungeon-raze-staging.dungeon-raze.workers.dev", "RULESET": "1" },
         "secrets": { "required": ["BETTER_AUTH_SECRET"] }
       }
     }
   }
   ```

   Why each key:
   - `hyperdrive`, `vars` and `secrets` are **not inherited** by a named
     environment and must be repeated in `staging` (Wrangler's schema says so
     for each). `assets`, `triggers`, `observability` and the compatibility
     keys are inherited.
   - `run_worker_first: ["/api/*"]` sends only API paths to the Worker. Asset
     requests are free and unlimited and spend none of the 100,000 requests a
     day *(docs)*.
   - `observability.enabled: false` is the only setting documented to keep no
     logs; it "defaults to `true` for all new Workers" *(docs)*.
     `logs.invocation_logs: false` alone drops the per-request log and
     **unsettled** whether `console.log` lines are still kept.
   - `secrets.required`: Cloudflare's page says a deploy fails with "an error
     listing which secrets need to be set". Wrangler 4.168's own schema only
     mentions type generation and local warnings. Part 4, step 4 tests it.
   - `localConnectionString` is for `wrangler dev` against a local Postgres
     only; the password is a local throwaway. Wrangler refuses a local string
     without a password *(local)*.
4. `api/package.json` scripts:

   ```json
   "scripts": {
     "dev": "wrangler dev",
     "types": "wrangler types",
     "typecheck": "tsc --noEmit",
     "db:generate": "drizzle-kit generate",
     "deploy:staging": "node ../build.mjs --release && wrangler deploy --minify --env staging",
     "deploy:prod": "node ../build.mjs --release && wrangler deploy --minify"
   }
   ```

5. `api/drizzle.config.ts` reads the owner string from the environment and
   never from the repo:

   ```ts
   import { defineConfig } from "drizzle-kit";
   export default defineConfig({
     dialect: "postgresql",
     schema: "./src/db/schema.ts",
     out: "./drizzle",
     dbCredentials: { url: process.env.DATABASE_URL! },
   });
   ```

6. Local development, as the prototype ran it *(local)*: a throwaway Postgres
   17 on port 54329 with a password, on TCP only (the Mac's socket path is
   too long for Postgres):

       PG=/Applications/Postgres.app/Contents/Versions/17/bin
       mkdir -p ~/.local/share/dungeon-raze-pg && cd ~/.local/share/dungeon-raze-pg
       echo localpw > pw && $PG/initdb -D data -U postgres --auth=scram-sha-256 --pwfile=pw
       $PG/pg_ctl -D data -o "-p 54329 -k ''" -l pg.log start
       PGPASSWORD=localpw $PG/createdb -h 127.0.0.1 -p 54329 -U postgres dungeon_raze

   `api/.dev.vars`: `BETTER_AUTH_SECRET=<any long string>`. Then in `api/`:
   `DATABASE_URL=postgres://postgres:localpw@127.0.0.1:54329/dungeon_raze npx drizzle-kit migrate`
   and `npm run dev`. Hyperdrive's caching and pooling do not run locally
   *(docs)*, so the cached/fresh split is only seen on staging.

## Part 4: staging, and the checks only a deploy can make

1. Schema: generate Better Auth's tables with the CLI, which is now the
   `auth` package (`@better-auth/cli` stopped at 1.4.22) *(local)*:

       npx auth@1.7.29 generate --config src/auth-cli.ts --output src/db/auth-schema.ts
       npm run db:generate

   Commit the SQL in `api/drizzle/`.
2. Migrate the `dev` branch, as `neondb_owner` over the direct string (Neon
   warns that a pooled string "can lead to errors" in migrations *(docs)*):

       source ~/.config/dungeon-raze/neon.env
       DATABASE_URL="$NEON_OWNER_DEV" npx drizzle-kit migrate

3. Give `backup_ro` Drizzle's own schema, which `migrate` creates as
   `drizzle.__drizzle_migrations`. Without it `pg_dump` fails on
   `LOCK TABLE … drizzle.__drizzle_migrations` *(local)*. Once per branch:

       $PSQL "$NEON_OWNER_DEV" -c "GRANT USAGE ON SCHEMA drizzle TO backup_ro" \
         -c "GRANT SELECT ON ALL TABLES IN SCHEMA drizzle TO backup_ro" \
         -c "GRANT SELECT ON ALL SEQUENCES IN SCHEMA drizzle TO backup_ro"

4. Secrets for staging, in a file outside the repo that the first deploy
   uploads (`wrangler deploy --secrets-file`, which accepts `.env` format and
   never deletes a secret it omits):

       echo "BETTER_AUTH_SECRET=$(openssl rand -base64 33 | tr '+/' '-_')" > ~/.config/dungeon-raze/staging.secrets.env
       chmod 600 ~/.config/dungeon-raze/staging.secrets.env

   First test `secrets.required`: run `npm run deploy:staging` **without**
   the file. Either it fails naming `BETTER_AUTH_SECRET` (the key works) or
   it deploys (it does not; then the Worker must refuse requests when the
   secret is missing). Then deploy for real:

       node ../build.mjs --release && npx wrangler deploy --minify --env staging \
         --secrets-file ~/.config/dungeon-raze/staging.secrets.env

   Later changes to one secret: `npx wrangler secret put NAME --env staging`.

   **Check:** `curl -i https://dungeon-raze-staging.dungeon-raze.workers.dev/`
   returns the game page, and
   `curl -i -X POST https://dungeon-raze-staging.dungeon-raze.workers.dev/api/auth/sign-in/anonymous -H 'Origin: https://dungeon-raze-staging.dungeon-raze.workers.dev' -H 'Content-Type: application/json' -d '{}'`
   returns 200 with a `Set-Cookie` whose name starts `__Secure-` and carries
   `Secure; HttpOnly; SameSite=Lax`. (Over http the prototype saw no `Secure`;
   the https form is not yet seen.)
5. Run the deploy checks against staging and write each result into this
   file. Each costs minutes. The reasons are in the report's table "Fourteen
   facts that only a deploy can settle".
   - **CPU.** 100 each of guest sign-in, run submit, board top-100 and
     session read. Read CPU time per invocation in the dashboard (Workers →
     `dungeon-raze-staging` → Metrics). Pass: none near 10 ms, no error 1102.
     Local medians were 1.6 to 3 ms in Node *(local)*.
   - **Neon cold start.** Wait until the Neon console shows the `dev` compute
     idle (5 minutes after the last query), then time one authenticated
     `GET`; repeat warm. Ten times over a day.
   - **Does Hyperdrive keep Neon awake?** After a burst, note the last
     request time and when Neon shows the compute suspended. About 5 minutes
     means no; 10 or more means yes, and CU-hours follow Hyperdrive's idle
     timeout instead of traffic.
   - **Do cached reads wake Neon?** Read a board, wait for the compute to
     suspend, read the same board within 75 s of the first read, see whether
     the compute woke.
   - **What Hyperdrive counts as a query.** Send exactly 100 board top-10
     requests; read the count on the Hyperdrive config's dashboard page.
   - **One-statement run submit.** Confirm the CTE submit is one query in that
     count and leaves the right rows.
   - **Rate Limiting binding on Free.** No Cloudflare page says either way.
     Deploy a separate 10-line Worker with
     `"ratelimits": [{ "name": "RL", "namespace_id": "1001", "simple": { "limit": 5, "period": 60 } }]`,
     curl it 30 times, record whether the deploy succeeds and whether
     `limit()` ever returns `success: false`. Then `npx wrangler delete` it.
   - **Safari.** On an iPhone, open the staging address, make a guest, reload,
     check the session is still there.
   - **`onLinkAccount` failing** (local, no deploy needed): make the row move
     throw, upgrade a guest, check the guest and its runs still exist.
6. Logs while testing: `npx wrangler tail --env staging` streams live even
   with observability off.

## Part 5: production

Only after Part 4 passes and the stage 2 game changes are merged. Those
changes include three edits that must ship in the same release, or co-op
breaks for the new address (the report, "One Worker, one origin"):
`coopCheck` and `COOP_PAGES` in `frontend/src/08e_coopui.js`, and the relay's
`ALLOWED_ORIGINS`.

1. Snapshot `production` (Part 1, step 7).
2. Migrate it and give `backup_ro` the `drizzle` schema, as Part 4, steps 2
   and 3, with `NEON_OWNER_PROD`.
3. `~/.config/dungeon-raze/prod.secrets.env` with its own
   `BETTER_AUTH_SECRET` (a new value; never reuse staging's), `chmod 600`, then
   in `api/`:

       node ../build.mjs --release && npx wrangler deploy --minify \
         --secrets-file ~/.config/dungeon-raze/prod.secrets.env

4. The relay: add `https://dungeon-raze.dungeon-raze.workers.dev` to
   `ALLOWED_ORIGINS` in `relay/wrangler.toml` (comma separated), then
   `cd relay && npx wrangler deploy`.
5. **Check:** the Part 4, step 4 curls against
   `https://dungeon-raze.dungeon-raze.workers.dev`, then host a co-op room
   from that address and join it from a second browser.

Every later release is `npm run deploy:prod` in `api/`, after
`DATABASE_URL="$NEON_OWNER_PROD" npx drizzle-kit migrate` if the schema
changed. Migrations are written expand-then-contract (add first, remove in a
later release), because a Worker rollback does not undo the schema *(docs)*.

## Part 6: running it

- **Rollback.** `npx wrangler versions list`, then
  `npx wrangler rollback <version-id>`. It covers the last 100 versions within
  30 days and never rolls back data or the schema *(docs)*.
- **The nightly cron** (`0 3 * * *`, UTC) is the account's first of 5 free
  cron triggers. It counts as a request and has the same 10 ms of CPU
  *(docs)*. It deletes guests past their retention, expired sessions,
  expired verification rows and old rate-limit rows. Removing the `crons`
  key does not stop a trigger; "Commenting out the `crons` key will not
  disable a Cron Trigger" *(docs)*. Set it to `[]` and deploy.
- **Backups.** Neon Free keeps only 6 hours of restore *(docs)*, so the Mac
  dumps `production` every night. `~/.config/dungeon-raze/backup.sh`:

  ```sh
  #!/bin/zsh
  set -euo pipefail
  source ~/.config/dungeon-raze/neon.env
  OUT=~/Backups/dungeon-raze; mkdir -p $OUT/daily $OUT/weekly
  F=$OUT/daily/dungeon-raze-$(date -u +%Y-%m-%d).dump
  /Applications/Postgres.app/Contents/Versions/17/bin/pg_dump -Fc -f "$F" "$NEON_BACKUP_PROD"
  if [[ $(date -u +%u) == 7 ]]; then cp "$F" $OUT/weekly/; fi
  # keep the newest 14 daily and 8 weekly; (N) makes an empty folder safe
  old=($OUT/daily/*.dump(N.om[15,-1]));  (( ${#old} )) && rm -- $old
  old=($OUT/weekly/*.dump(N.om[9,-1]));  (( ${#old} )) && rm -- $old
  exit 0
  ```

  `chmod 700` it. *(local: the pruning lines kept exactly the 14 and 8
  newest files of 20 and 12, and passed on empty folders.)* `~/Library/LaunchAgents/com.dungeon-raze.backup.plist`:

  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
  <plist version="1.0"><dict>
    <key>Label</key><string>com.dungeon-raze.backup</string>
    <key>ProgramArguments</key><array>
      <string>/bin/zsh</string><string>-c</string><string>~/.config/dungeon-raze/backup.sh</string>
    </array>
    <key>StartCalendarInterval</key><dict>
      <key>Hour</key><integer>4</integer><key>Minute</key><integer>0</integer>
    </dict>
    <key>StandardOutPath</key><string>/tmp/dungeon-raze-backup.log</string>
    <key>StandardErrorPath</key><string>/tmp/dungeon-raze-backup.log</string>
  </dict></plist>
  ```

  Load it with `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.dungeon-raze.backup.plist`
  and run it once now with `launchctl kickstart gui/$(id -u)/com.dungeon-raze.backup`.
  If the Mac is asleep at 04:00, launchd runs the job when it wakes
  (`man launchd.plist`); if it is off, that night is missed.
  `backup_ro` is enough for a full dump once it has the `drizzle` schema
  *(local)*. Each dump counts against Neon's 5 GB a month of egress *(docs)*.
  An off-machine copy is not set up here: R2 is the tidy place, but it is the
  one service that bills past its free tier *(docs)*.

  **Check:** a `.dump` file in `~/Backups/dungeon-raze/daily/` after the
  kickstart, and nothing in `/tmp/dungeon-raze-backup.log` but output.
- **Restore drill, monthly,** into the local Postgres:

      PG=/Applications/Postgres.app/Contents/Versions/17/bin
      PGPASSWORD=localpw $PG/createdb -h 127.0.0.1 -p 54329 -U postgres restore_test
      PGPASSWORD=localpw $PG/pg_restore --no-owner --no-privileges -h 127.0.0.1 -p 54329 -U postgres -d restore_test <file>.dump

  then count the rows of `runs` and `"user"`. *(local: a `backup_ro` dump
  restored this way with its rows and its migrations table.)*
- **What runs out first, and how it fails.** Neon's 100 CU-hours a month,
  then the compute is suspended until the next month and data is kept.
  Hyperdrive's 100,000 queries a day and Workers' 100,000 requests a day
  reset at 00:00 UTC; past them queries error and `/api/*` gets 429 while the
  page keeps loading *(docs; one page says 1027)*. Nothing on these free
  plans bills; the game must treat any failure as offline and keep its
  records locally.

## Part 7: later, needs a decision or a domain

- **Email sign-in codes (Resend).** Not possible for players without a
  domain. Without a verified domain Resend sends only from `resend.dev`,
  which "can only send emails to the email address associated with your
  Resend account", and a sending domain must be "a domain you own (i.e., not
  a shared or public domain)" *(docs)*. This waits for the domain.
- **Google.** **Unsettled** for workers.dev: no Google page names it, and the
  Branding page says "Add your Authorized Domains before you add your
  redirect or origin URIs". With only `openid`, `email` and `profile`, the
  Testing status's 7-day expiry does not apply *(docs)*. A search summary of
  the same page says the 100 test-user list does not apply either; the page
  as read did not show that sentence. Production apps need a homepage
  "hosted on a verified domain you own" *(docs)*.
  Test: create a web client in Google Auth Platform with redirect
  `https://dungeon-raze-staging.dungeon-raze.workers.dev/api/auth/callback/google`
  and record whether the console accepts it.
- **Discord.** Developer Portal → the app → **OAuth2** → **Redirects**, add
  `https://<worker address>/api/auth/callback/discord` exactly (URIs must
  match exactly, trailing slash included) *(docs)*. **Unsettled** whether
  workers.dev is accepted; the test is adding it. Secrets
  `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` with `wrangler secret put`.
- **Turnstile** (guards guest creation; the owner has not yet agreed to its
  third-party script). Dashboard → Turnstile → Add widget, hostname the
  Worker's address. Free allows 20 widgets and 10 hostnames each *(docs)*.
  **Unsettled** whether a workers.dev hostname is accepted; it meets the
  stated rules (a full hostname, no wildcard, scheme, port or path). Secret
  `TURNSTILE_SECRET_KEY`; the site key goes in `vars`.
- **The domain itself** unlocks all four above, plus Cloudflare's free WAF
  rate-limiting rule and control of the browser integrity check, which
  workers.dev cannot turn off. Moving to it later means a Custom Domain on the
  Worker, new `BETTER_AUTH_URL` and redirect URIs, and the relay's
  `ALLOWED_ORIGINS` once more. Sessions are cookies on the old host, so
  players signed in on workers.dev sign in again.

## Notes from `backend/` as built

`backend/` is a Hono app on the `cf` CLI (no Wrangler), not the `api/` folder
the parts above describe. Found on 2026-12-12, all *(local)*:

- **`Env` comes from `cloudflare.config.ts` through
  `.cloudflare/types/index.d.ts`, whose import of it has no file extension.**
  Under `"moduleResolution": "NodeNext"` with `"type": "module"` that import
  fails, `skipLibCheck` hides the error, and `Env` becomes `any`: every
  `c.env.X` compiles, typo or not, and autocomplete offers nothing. Keep
  `"module": "ESNext"` and `"moduleResolution": "Bundler"` in
  `backend/tsconfig.json`. To check, hover a binding such as `c.env.MODE`: it
  must show its values, not `any`.
- **`LOG_LEVEL` is a text binding read from the shell** when the config is
  evaluated: `LOG_LEVEL=trace npm run dev`, `LOG_LEVEL=warn npm run deploy`.
  Unset, it is `debug` in development and `info` in production, and any value
  that is not a pino level fails the build. It is fixed per deploy, so
  changing production's level means deploying again. In development the
  config also reads `backend/.env` itself (`loadEnvFile`), the shell winning.
- **The Vite plugin fills only `bindings.secret()` from `.env` and
  `.dev.vars`.** Its docs say "variables and secrets", but miniflare's
  `resolveLocalBindings` (5.20261208.1) passes every other binding through
  untouched, and copies only `CLOUDFLARE_*` names into `process.env`, so
  neither a text binding nor the config sees the rest. That is why the config
  loads `.env` for `LOG_LEVEL`. Secrets such as database credentials take the
  built-in route: declare `bindings.secret()` and put the local value in
  `.env` (ignored for secrets once a `.dev.vars` exists). A secret is never
  written into the build. A Hyperdrive binding reads its local connection
  string from `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_<NAME>`.
- **hono-pino ignores a logger passed beside a function.** With
  `pino: (c) => ({ level })` it builds its own default `pino()` as the root, so
  `rootLogger` (pretty in dev) goes unused. `backend/src/utils/pinoLogger.ts`
  returns `rootLogger.child({}, { level: c.env.LOG_LEVEL })` instead; hono-pino
  keeps the first logger that returns (0.10.3).

## Taking it all down

`npx wrangler delete` in `api/` and again with `--env staging`;
`npx wrangler hyperdrive delete <id>` for each of the four;
`launchctl bootout gui/$(id -u)/com.dungeon-raze.backup`; delete the Neon
project in its settings. Take a last `pg_dump` first.

## Sources

Read on 2026-11-29 and 2026-11-30. The research notes beside the report hold
the quotes: `research_notes/Hono Neon backend architecture/runbook_checks.md`
for this file, and the other notes there for the rest.

- Neon: [signing up](https://neon.com/docs/get-started/signing-up),
  [projects](https://neon.com/docs/manage/projects),
  [Postgres versions](https://neon.com/docs/postgresql/postgres-version-support),
  [roles](https://neon.com/docs/manage/roles),
  [database access](https://neon.com/docs/manage/database-access),
  [connect](https://neon.com/docs/connect/connect-from-any-app),
  [branches](https://neon.com/docs/manage/branches),
  [plans](https://neon.com/docs/introduction/plans),
  [backups](https://neon.com/docs/manage/backups),
  [Drizzle migrations](https://neon.com/docs/guides/drizzle-migrations),
  [connection pooling](https://neon.com/docs/connect/connection-pooling)
- Cloudflare: [Hyperdrive + Neon](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/),
  [Hyperdrive caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/),
  [Hyperdrive limits](https://developers.cloudflare.com/hyperdrive/platform/limits/),
  [Hyperdrive local development](https://developers.cloudflare.com/hyperdrive/configuration/local-development/),
  [Drizzle with Hyperdrive](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/drizzle-orm/),
  [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/),
  [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/),
  [Static Assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/),
  [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/),
  [Rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/),
  [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/),
  [Turnstile hostnames](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/),
  [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- Resend: [domains](https://resend.com/docs/dashboard/domains/introduction),
  [the resend.dev test domain](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
- Google: [OAuth web server apps](https://developers.google.com/identity/protocols/oauth2/web-server),
  [branding and verification](https://support.google.com/cloud/answer/15549049),
  [Testing status](https://support.google.com/cloud/answer/15549945)
- Discord: [OAuth2](https://docs.discord.com/developers/topics/oauth2)
- Wrangler 4.168 itself: `wrangler hyperdrive create --help`,
  `wrangler deploy --help`, and `node_modules/wrangler/config-schema.json`
  for which keys environments inherit.
