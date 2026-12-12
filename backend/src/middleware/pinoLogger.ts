/// <reference types="vite/client" />
import { pinoLogger as logger } from "hono-pino";
import pino from "pino";

const rootLogger = import.meta.env.DEV
  ? pino((await import("pino-pretty")).default())
  : pino();

export const pinoLogger = () => {
  return logger({
    pino: rootLogger,
    http: {
      reqId: () => crypto.randomUUID(),
    },
  });
};
