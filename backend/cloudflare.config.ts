import { existsSync } from "node:fs";
import { env, loadEnvFile } from "node:process";
import { URL } from "node:url";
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
 * Read from the shell at dev or deploy time: `LOG_LEVEL=trace npm run dev`,
 * or in development from .env (see DOT_ENV)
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

/**
 * The Cloudflare Vite plugin fills only `bindings.secret()` values from .env;
 * a text binding such as LOG_LEVEL is computed here, so this file reads .env
 * itself. Only in development, so a level meant for this machine cannot ship
 * in a build or deploy. A variable set in the shell still wins.
 */
const DOT_ENV = new URL(".env", import.meta.url);

export default defineConfig(({ mode }) => {
  if (mode === "development" && existsSync(DOT_ENV)) loadEnvFile(DOT_ENV);

  return {
    worker: {
      name: "backend",
      compatibilityDate: "2026-12-08",
      entrypoint,
      env: {
        MODE: bindings.text(
          mode === "production" ? "production" : "development",
        ),
        LOG_LEVEL: bindings.text<TLogLevel>(logLevel(mode)),
      },
    },
  };
});
