import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "./middleware/notFound";
import { onErrorHandler } from "./middleware/onError";
import { pinoLogger } from "./middleware/pinoLogger";

const app = new OpenAPIHono<{ Bindings: Env }>();

app.use(pinoLogger());

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.notFound(notFoundHandler);
app.onError(onErrorHandler);

export default app;
