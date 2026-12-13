import { defineConfig, bindings } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => ({
  worker: {
    name: "backend",
    compatibilityDate: "2026-12-08",
    entrypoint,
    env: {
      MODE: bindings.text(mode === "production" ? "production" : "development"),
    },
  },
}));
