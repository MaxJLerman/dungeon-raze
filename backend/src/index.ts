import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "./middlewares/notFound.ts";
import { onErrorHandler } from "./middlewares/onError.ts";
import { pinoLogger } from "./utils/pinoLogger.ts";

const app = new OpenAPIHono<{ Bindings: Env }>();

app.use(pinoLogger());

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.notFound(notFoundHandler);
app.onError(onErrorHandler);

export default app;
