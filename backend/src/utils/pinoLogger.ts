/// <reference types="vite/client" />
import type { Context } from "hono";
import { pinoLogger as logger } from "hono-pino";
import pino from "pino";
import type { IBindings } from "@/types/bindings.js";

const rootLogger = import.meta.env.DEV
  ? pino((await import("pino-pretty")).default())
  : pino();

export const pinoLogger = () => {
  return logger({
    //? c.env exists only inside a request. hono-pino keeps the first logger this returns, which is fine as LOG_LEVEL is fixed per deploy.
    pino: (c: Context<IBindings>) =>
      rootLogger.child({}, { level: c.env.LOG_LEVEL }),
    http: {
      reqId: () => crypto.randomUUID(),
    },
  });
};
