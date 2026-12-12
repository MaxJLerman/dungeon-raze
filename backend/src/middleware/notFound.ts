import type { NotFoundHandler } from "hono";
import { NOT_FOUND as NOT_FOUND_MESSAGE } from "@/lib/httpStatusPhrases.js";
import { NOT_FOUND } from "@/lib/httpStatusCodes.js";

export const notFoundHandler: NotFoundHandler = (c) => {
  return c.json(
    {
      message: `${NOT_FOUND_MESSAGE} - ${c.req.path}`,
    },
    NOT_FOUND,
  );
};
