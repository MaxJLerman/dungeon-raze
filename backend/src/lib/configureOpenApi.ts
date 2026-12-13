import type { TOpenAPI } from "@/types/openApi";
import packageJSON from "../../package.json" with { type: "json" };

export const configureOpenAPI = (app: TOpenAPI) => {
  app.doc("/doc", {
    openapi: "3.0.0",
    info: {
      title: "Dungeon Raze API",
      description: "API documentation for Dungeon Raze",
      version: packageJSON.version,
    },
  });
};
