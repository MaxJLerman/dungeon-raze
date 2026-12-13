import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "@/middlewares/notFound.js";
import { onErrorHandler } from "@/middlewares/onError.js";
import { pinoLogger } from "@/utils/pinoLogger.js";
import type { IBindings } from "@/types/bindings.js";
import { serveEmojiFavicon } from "@/middlewares/serveEmojiFavicon.js";

export const createApp = () => {
  const app = new OpenAPIHono<IBindings>({
    strict: false,
  });

  app.use(serveEmojiFavicon("🥷"));
  app.use(pinoLogger());

  app.notFound(notFoundHandler);
  app.onError(onErrorHandler);

  return app;
};
