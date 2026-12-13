import { createApp } from "@/lib/createApp";
import { configureOpenAPI } from "./lib/configureOpenApi";

const app = createApp();

configureOpenAPI(app);

export default app;
