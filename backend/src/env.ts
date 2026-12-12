import { env as workerEnv } from "cloudflare:workers";
import { z, ZodError } from "zod";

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

try {
  //? Check only: read values from c.env, which stays current when a secret changes.
  envSchema.parse(workerEnv);
} catch (err) {
  const error = err as ZodError;
  console.error("❌ Invalid ENVs:");
  console.error(z.treeifyError(error));
  throw err;
}
