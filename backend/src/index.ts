import "./env.js";
import { OpenAPIHono } from "@hono/zod-openapi";
import { notFoundHandler } from "./middlewares/notFound.js";
import { onErrorHandler } from "./middlewares/onError.js";
import { pinoLogger } from "./utils/pinoLogger.js";
import type { IBindings } from "./types/bindings.js";

const app = new OpenAPIHono<IBindings>();

app.use(pinoLogger());

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.notFound(notFoundHandler);
app.onError(onErrorHandler);

export default app;
