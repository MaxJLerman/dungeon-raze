# Backend prototype (throwaway)

A local experiment from 2026-11-29 that checked whether Hono, Better Auth,
Drizzle and node-postgres run on Cloudflare Workers (`wrangler dev`) through a
Hyperdrive binding to Postgres, and timed the leaderboard queries. It is
evidence for `reports/Hono Neon backend architecture.md`, not the backend
itself. The results, commands and measurements are in
`research_notes/Hono Neon backend architecture/prototype_results.md`.

Nothing here is part of the game build. Nothing was deployed.

- `worker/`: the Worker. `src/index-pg.ts` is the main entry
  (`src/index-postgresjs.ts` is the Postgres.js variant, unsupported over
  Hyperdrive), `src/auth.ts` the Better Auth setup, `src/boards.ts` the
  leaderboard code, `drizzle/` the generated migrations, `bench/` the local
  CPU and week-key measurements.
- `sql/`: the 200,000-row seed and the `EXPLAIN ANALYZE` runs.
- `curl/`: the request flows used to test guests, upgrades and runs.
- `*.log`, `bench-*.txt`: raw output from the runs.

## Run it again

These steps were written after the fact and have not been run as written.

Left out of the copy, all regenerable: `worker/node_modules`, the
`worker/dist-*` bundles, `worker/.wrangler` and the Postgres data folder.

    # a throwaway Postgres on port 54329 (password protopw), from Postgres.app
    PG=/Applications/Postgres.app/Contents/Versions/latest/bin
    echo protopw > /tmp/pw && $PG/initdb -D pgdata -U postgres --auth=scram-sha-256 --pwfile=/tmp/pw
    $PG/pg_ctl -D pgdata -o "-p 54329 -k ''" -l pg.log start
    ./q -c 'select 1' || PGPASSWORD=protopw $PG/createdb -h 127.0.0.1 -p 54329 -U postgres proto

    cd worker && npm install
    echo 'BETTER_AUTH_SECRET=any-long-random-string' > .dev.vars
    npx drizzle-kit migrate
    npx wrangler dev

    # when done
    $PG/pg_ctl -D ../pgdata stop

`.dev.vars` and the Postgres password are local throwaways; `.gitignore`
keeps `.dev.vars` out of git.
