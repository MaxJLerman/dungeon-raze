import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { makeApp } from "./app";

// UNSUPPORTED per Cloudflare docs (drizzle postgres-js forces prepare:false). Postgres.js: per request, small max, no type fetch (Hyperdrive guidance).
export default makeApp(async (env, hd) => {
  const client = postgres(hd.connectionString, { max: 5, fetch_types: false });
  return { db: drizzle({ client }), close: () => client.end() };
});
