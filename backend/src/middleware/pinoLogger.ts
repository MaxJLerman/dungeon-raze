import { pinoLogger as logger } from "hono-pino";
import pino from "pino";
import pretty from "pino-pretty";

const prodLogger = pino();
const devLogger = pino(pretty());

export const pinoLogger = () => {
  return logger({
    pino: (c) => (c.env.MODE === "production" ? prodLogger : devLogger),
    http: {
      reqId: () => crypto.randomUUID(),
    },
  });
};
