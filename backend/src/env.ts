import { env as workerEnv } from "cloudflare:workers";
import { z } from "zod";

const envSchema = z.object({
  LOG_LEVEL: z.enum([
    "fatal",
    "error",
    "warn",
    "info",
    "debug",
    "trace",
    "silent",
  ]),
});

//? Check only: read values from c.env, which stays current when a secret changes.
envSchema.parse(workerEnv);
