import type { ErrorHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { INTERNAL_SERVER_ERROR, OK } from "@/lib/httpStatusCodes.js";

export const onErrorHandler: ErrorHandler<{ Bindings: Env }> = (err, c) => {
  const currentStatus =
    "status" in err ? err.status : c.newResponse(null).status;

  const statusCode =
    currentStatus !== OK
      ? (currentStatus as ContentfulStatusCode)
      : INTERNAL_SERVER_ERROR;

  return c.json(
    {
      message: err.message,
      stack: c.env.MODE === "production" ? undefined : err.stack,
    },
    statusCode,
  );
};
