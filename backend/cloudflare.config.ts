import { env } from "node:process";
import { defineConfig, bindings } from "cf/config";
import type { LevelWithSilent } from "pino";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

const LOG_LEVELS = [
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "silent",
] as const satisfies readonly LevelWithSilent[];

type TLogLevel = (typeof LOG_LEVELS)[number];

/**
 * Read from the shell at dev or deploy time: `LOG_LEVEL=trace npm run dev`
 */
const logLevel = (mode: string | undefined): TLogLevel => {
  const fromShell = env.LOG_LEVEL;

  if (fromShell === undefined) return mode === "production" ? "info" : "debug";

  if (!(LOG_LEVELS as readonly string[]).includes(fromShell)) {
    throw new Error(
      `LOG_LEVEL must be one of ${LOG_LEVELS.join(", ")}, got "${fromShell}"`,
    );
  }

  return fromShell as TLogLevel;
};

export default defineConfig(({ mode }) => ({
  worker: {
    name: "backend",
    compatibilityDate: "2026-12-08",
    entrypoint,
    env: {
      MODE: bindings.text(mode === "production" ? "production" : "development"),
      LOG_LEVEL: bindings.text<TLogLevel>(logLevel(mode)),
    },
  },
}));
