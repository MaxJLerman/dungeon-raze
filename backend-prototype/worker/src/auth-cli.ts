// Only for `npx auth generate`: a static instance the CLI can import.
import { drizzle } from "drizzle-orm/node-postgres";
import { createAuth } from "./auth";
export const auth = createAuth(
  { BETTER_AUTH_SECRET: "cli-only-secret-0123456789abcdef0123456789", BETTER_AUTH_URL: "http://localhost:8787" },
  drizzle("postgres://postgres:protopw@127.0.0.1:54329/proto"),
);
