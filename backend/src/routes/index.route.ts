import { createRouter } from "@/lib/createApp";
import { createRoute, z } from "@hono/zod-openapi";

const router = createRouter().openapi(
  createRoute({
    method: "get",
    path: "/",
    responses: {
      200: {
        content: {
          "application/json": {
            schema: z.object({
              message: z.string(),
            }),
          },
        },
        description: "Dungeon Raze API index",
      },
    },
  }),
  (c) => {
    return c.json({
      message: "Welcome to the Dungeon Raze API",
    });
  },
);

export { router as baseRouter };
