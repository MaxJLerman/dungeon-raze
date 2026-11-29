import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { makeApp } from "./app";

// node-postgres: one Client per request, as Cloudflare's Hyperdrive docs show.
// Counts round trips (client.query calls) so the response can report them.
export default makeApp(async (env, hd) => {
  const client = new Client({ connectionString: hd.connectionString });
  await client.connect();
  const counted = { n: 0, sql: [] as string[] };
  const q = client.query.bind(client) as any;
  (client as any).query = (...a: any[]) => { counted.n++; counted.sql.push(String(a[0]?.text ?? a[0]).slice(0, 60)); return q(...a); };
  return { db: drizzle({ client }), counted, close: async () => { if (env.PG_END !== "0") await client.end(); } };
});
