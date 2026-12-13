import { createApp } from "@/lib/createApp";
import { configureOpenAPI } from "./lib/configureOpenApi";
import { baseRouter } from "@/routes/index.route";

const app = createApp();

const routes = [baseRouter];

configureOpenAPI(app);

routes.forEach((route) => {
  app.route("/", route);
});

export default app;
