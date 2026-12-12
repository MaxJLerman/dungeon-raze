import type { PinoLogger } from "hono-pino";

export interface IBindings {
  Bindings: Env;
  Variables: {
    logger: PinoLogger;
  };
}
