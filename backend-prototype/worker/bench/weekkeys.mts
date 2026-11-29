// Compare the Worker's JS board keys with Postgres to_char, for every hour-ish sample 2000..2040 (UTC).
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { isoWeekKey, boardKeys } from "../src/boards";
import { bestScores } from "../src/db/game-schema";
const c = new Client({ connectionString: "postgres://postgres:protopw@127.0.0.1:54329/proto" }); await c.connect();
await c.query("set timezone = 'Europe/London'"); // a non-UTC session, to prove 'at time zone UTC' matters
const r = await c.query(`select extract(epoch from t)*1000 as ms, to_char(t at time zone 'UTC', 'IYYY-"W"IW') as w, to_char(t at time zone 'UTC','YYYY') as y,
  to_char(t, 'IYYY-"W"IW') as w_session_tz
  from generate_series('2000-01-01T00:00:00Z'::timestamptz, '2040-12-31T23:59:59Z'::timestamptz, interval '7 hours 13 minutes') t`);
let bad = 0, badTz = 0, split = 0;
for (const row of r.rows) {
  const d = new Date(Number(row.ms));
  if (isoWeekKey(d) !== "w:" + row.w || `y:${d.getUTCFullYear()}` !== "y:" + row.y) { if (bad++ < 5) console.log("MISMATCH", d.toISOString(), isoWeekKey(d), row.w); }
  if ("w:" + row.w_session_tz !== isoWeekKey(d)) badTz++;
  if (isoWeekKey(d).slice(2, 6) !== String(d.getUTCFullYear())) split++;
}
console.log(`samples ${r.rows.length}, JS vs SQL(UTC) mismatches ${bad}; vs SQL without 'at time zone UTC' in a London session: ${badTz} mismatches; samples where ISO week-year != calendar year: ${split}`);
for (const s of ["2026-12-28T00:00:00Z","2026-12-31T23:59:59Z","2027-01-01T00:00:00Z","2027-01-03T23:59:59Z","2027-01-04T00:00:00Z","2020-12-31T12:00:00Z","2021-01-01T00:00:00Z"]) console.log(s, boardKeys(new Date(s)).join(" "));
const db = drizzle({ client: c });
const q = db.insert(bestScores).values(boardKeys(new Date("2026-11-29T12:00:00Z")).map((k) => ({ rulesetId: 1, boardKey: k, userId: "u1", score: 10, reachedAt: new Date() })))
  .onConflictDoUpdate({ target: [bestScores.rulesetId, bestScores.boardKey, bestScores.userId], set: { score: sql`excluded.score`, reachedAt: sql`excluded.reached_at`, runId: sql`excluded.run_id` }, setWhere: sql`excluded.score > ${bestScores.score}` })
  .returning({ boardKey: bestScores.boardKey }).toSQL();
console.log("drizzle upsert SQL:", q.sql);
await c.end();
