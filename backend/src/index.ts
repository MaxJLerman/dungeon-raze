import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "./middleware/notFound.js";
import { onErrorHandler } from "./middleware/onError.js";
import { pinoLogger } from "./middleware/pinoLogger.js";

const app = new OpenAPIHono<{ Bindings: Env }>();

app.use(pinoLogger());

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.notFound(notFoundHandler);
app.onError(onErrorHandler);

export default app;
