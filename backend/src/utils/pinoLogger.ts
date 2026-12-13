/// <reference types="vite/client" />
import { pinoLogger as logger } from "hono-pino";
import pino from "pino";

const rootLogger = import.meta.env.DEV
  ? pino({ level: "debug" }, (await import("pino-pretty")).default())
  : pino({ level: "info" });

export const pinoLogger = () => {
  return logger({
    pino: rootLogger,
    http: {
      reqId: () => crypto.randomUUID(),
    },
  });
};
