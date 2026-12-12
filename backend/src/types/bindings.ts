import type { PinoLogger } from "hono-pino";

export interface IBindings {
  Variables: {
    logger: PinoLogger;
  };
}
