import { Hono } from "hono";
import { sql, and, eq, desc, asc } from "drizzle-orm";
import { createAuth, linkLog } from "./auth";
import { runs, bestScores } from "./db/schema";
import { boardKeys, isoWeekKey } from "./boards";

export type Env = {
  HYPERDRIVE: Hyperdrive;          // cached: leaderboard reads
  HYPERDRIVE_NOCACHE: Hyperdrive;  // uncached: auth, writes
  PG_END?: string;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  MIGRATE_ON_LINK?: string;
  COOKIE_CACHE?: string;
};
export type DbHandle = { db: any; close: () => Promise<void>; counted?: { n: number; sql: string[] } };
type Vars = { db: any; auth: ReturnType<typeof createAuth> };

// Move a guest's game rows to the account it is being linked into, before Better Auth
// deletes the guest (which would cascade-delete them).
export async function migrateGuest(db: any, fromId: string, toId: string) {
  await db.transaction(async (tx: any) => {
    await tx.update(runs).set({ userId: toId }).where(eq(runs.userId, fromId));
    await tx.execute(sql`
      insert into best_scores (ruleset_id, board_key, user_id, score, reached_at, run_id)
      select ruleset_id, board_key, ${toId}, score, reached_at, run_id from best_scores where user_id = ${fromId}
      on conflict (ruleset_id, board_key, user_id) do update
        set score = excluded.score, reached_at = excluded.reached_at, run_id = excluded.run_id
        where excluded.score > best_scores.score`);
    await tx.delete(bestScores).where(eq(bestScores.userId, fromId));
  });
}

export function makeApp(open: (env: Env, hd: Hyperdrive) => Promise<DbHandle>) {
  const app = new Hono<{ Bindings: Env; Variables: Vars }>();

  app.use("/api/*", async (c, next) => {
    // Board reads may be served from Hyperdrive's cache; everything else goes uncached.
    const cached = c.req.method === "GET" && c.req.path.startsWith("/api/boards/");
    const h = await open(c.env, cached ? c.env.HYPERDRIVE : c.env.HYPERDRIVE_NOCACHE);
    c.set("db", h.db);
    c.set("auth", createAuth(c.env, h.db, {
      onLink: c.env.MIGRATE_ON_LINK === "0" ? undefined
        : ({ anonymousUser, newUser }) => migrateGuest(h.db, anonymousUser.user.id, newUser.user.id),
    }));
    try { await next(); } finally { c.executionCtx.waitUntil(h.close()); }
    if (h.counted) {
      console.log(`[db] ${c.req.method} ${c.req.path} queries=${h.counted.n} :: ${h.counted.sql.join(" | ")}`);
      try { c.res.headers.set("x-db-queries", String(h.counted.n)); }
      catch { c.res = new Response(c.res.body, c.res); c.res.headers.set("x-db-queries", String(h.counted.n)); }
    }
  });

  app.all("/api/auth/*", (c) => c.get("auth").handler(c.req.raw));

  app.get("/api/me", async (c) => {
    const s = await c.get("auth").api.getSession({ headers: c.req.raw.headers });
    return c.json(s ?? { session: null });
  });

  app.get("/api/debug/link-log", (c) => c.json(linkLog));
  app.get("/api/debug/hd", (c) => c.json([c.env.HYPERDRIVE, c.env.HYPERDRIVE_NOCACHE].map((h) => ({ host: h.host, port: h.port, user: h.user, database: h.database }))));

  // Run submit: one transaction = insert run + conditional upsert on three boards.
  app.post("/api/runs", async (c) => {
    const s = await c.get("auth").api.getSession({ headers: c.req.raw.headers });
    if (!s) return c.json({ error: "unauthorized" }, 401);
    const body = await c.req.json<{ score: number; rulesetId?: number; at?: string; failAfterRun?: boolean }>();
    const at = body.at ? new Date(body.at) : new Date();
    const rulesetId = body.rulesetId ?? 1;
    const db = c.get("db");
    try {
      const out = await db.transaction(async (tx: any) => {
        const [run] = await tx.insert(runs).values({ userId: s.user.id, rulesetId, score: body.score, createdAt: at }).returning();
        if (body.failAfterRun) throw new Error("forced rollback after run insert");
        const written = await tx.insert(bestScores)
          .values(boardKeys(at).map((k) => ({ rulesetId, boardKey: k, userId: s.user.id, score: body.score, reachedAt: at, runId: run.id })))
          .onConflictDoUpdate({
            target: [bestScores.rulesetId, bestScores.boardKey, bestScores.userId],
            set: { score: sql`excluded.score`, reachedAt: sql`excluded.reached_at`, runId: sql`excluded.run_id` },
            setWhere: sql`excluded.score > ${bestScores.score}`,
          })
          .returning({ boardKey: bestScores.boardKey, score: bestScores.score });
        return { runId: run.id, boardsWritten: written };
      });
      return c.json(out);
    } catch (e: any) {
      return c.json({ error: String(e?.message ?? e) }, 500);
    }
  });

  app.get("/api/boards/:key/top", async (c) => {
    const rows = await c.get("db").select({ userId: bestScores.userId, score: bestScores.score, reachedAt: bestScores.reachedAt })
      .from(bestScores)
      .where(and(eq(bestScores.rulesetId, Number(c.req.query("ruleset") ?? 1)), eq(bestScores.boardKey, c.req.param("key"))))
      .orderBy(desc(bestScores.score), asc(bestScores.reachedAt))
      .limit(Number(c.req.query("n") ?? 10));
    return c.json(rows);
  });

  app.get("/api/boards/:key/rank/:userId", async (c) => {
    const r = await c.get("db").execute(sql`
      select b.score, b.reached_at, 1 + (
        select count(*) from best_scores o
        where o.ruleset_id = b.ruleset_id and o.board_key = b.board_key
          and (o.score > b.score or (o.score = b.score and o.reached_at < b.reached_at))
      ) as rank
      from best_scores b
      where b.ruleset_id = ${Number(c.req.query("ruleset") ?? 1)} and b.board_key = ${c.req.param("key")} and b.user_id = ${c.req.param("userId")}`);
    return c.json(r.rows ?? r);
  });

  // ISO week keys: JS (Worker) vs Postgres to_char, for given dates.
  app.get("/api/debug/weekkeys", async (c) => {
    const dates = (c.req.query("d") ?? "").split(",").filter(Boolean);
    const out = [];
    for (const d of dates) {
      const r = await c.get("db").execute(sql`select to_char(${d}::timestamptz at time zone 'UTC', 'IYYY-"W"IW') as k`);
      const sqlKey = "w:" + (r.rows ?? r)[0].k;
      out.push({ d, js: isoWeekKey(new Date(d)), sql: sqlKey, match: isoWeekKey(new Date(d)) === sqlKey });
    }
    return c.json(out);
  });

  return app;
}
