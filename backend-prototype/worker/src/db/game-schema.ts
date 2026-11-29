import { pgTable, text, integer, timestamp, uuid, primaryKey, index } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export const runs = pgTable("runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  rulesetId: integer("ruleset_id").notNull(),
  score: integer("score").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bestScores = pgTable("best_scores", {
  rulesetId: integer("ruleset_id").notNull(),
  boardKey: text("board_key").notNull(),            // 'w:2026-W48' | 'y:2026' | 'all'
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  score: integer("score").notNull(),
  reachedAt: timestamp("reached_at", { withTimezone: true }).notNull(),
  runId: uuid("run_id"),
}, (t) => [
  primaryKey({ columns: [t.rulesetId, t.boardKey, t.userId] }),
  index("best_scores_rank_idx").on(t.rulesetId, t.boardKey, t.score.desc(), t.reachedAt),
]);
