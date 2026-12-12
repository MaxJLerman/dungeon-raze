import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "./middleware/notFound";

const app = new OpenAPIHono<{ Bindings: Env }>();

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.notFound(notFoundHandler);

export default app;
