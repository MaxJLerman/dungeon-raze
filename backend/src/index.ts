import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "./middleware/notFound";
import { onErrorHandler } from "./middleware/onError";

const app = new OpenAPIHono<{ Bindings: Env }>();

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.notFound(notFoundHandler);
app.onError(onErrorHandler);

export default app;
