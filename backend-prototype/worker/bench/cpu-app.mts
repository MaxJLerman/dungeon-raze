// Local Node CPU of whole Hono requests through the real app (pg driver), Hyperdrive replaced by a plain object.
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { makeApp } from "../src/app";
const URL = "postgres://postgres:protopw@127.0.0.1:54329/proto";
const app = makeApp(async (env, hd) => { const c = new Client({ connectionString: hd.connectionString }); await c.connect(); return { db: drizzle({ client: c }), close: () => c.end() }; });
const hd = { connectionString: URL } as any;
const waits: Promise<any>[] = [];
const ctx = { waitUntil: (p: Promise<any>) => waits.push(p), passThroughOnException() {} } as any;
const env = (cc: string) => ({ HYPERDRIVE: hd, HYPERDRIVE_NOCACHE: hd, BETTER_AUTH_SECRET: "bench-secret-0123456789abcdef0123456789abcdef", BETTER_AUTH_URL: "http://localhost:8787", COOKIE_CACHE: cc, RATE_LIMIT: "0" });
const H = "http://localhost:8787";
async function req(e: any, path: string, init: RequestInit = {}) { const r = await app.fetch(new Request(H + path, init), e, ctx); await r.arrayBuffer(); await Promise.all(waits.splice(0)); return r; }
const stats = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const q = (p: number) => s[Math.floor(p * (s.length - 1))]; return `median ${q(0.5).toFixed(2)}  p90 ${q(0.9).toFixed(2)}  max ${s[s.length - 1].toFixed(2)}`; };
async function bench(label: string, f: () => Promise<any>, n = 60) {
  await f(); const cpu: number[] = [];
  for (let i = 0; i < n; i++) { const c0 = process.cpuUsage(); await f(); const c = process.cpuUsage(c0); cpu.push((c.user + c.system) / 1000); }
  console.log(`${label.padEnd(52)} CPU ms ${stats(cpu)}`);
}
for (const cc of ["0", "1"]) {
  const e = env(cc);
  const s = await req(e, "/api/auth/sign-in/anonymous", { method: "POST", headers: { origin: H, "content-type": "application/json" }, body: "{}" });
  const cookie = s.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  console.log(`--- cookie cache ${cc === "1" ? "ON" : "OFF"}`);
  await bench("POST /api/runs (session + tx: insert run, upsert 3)", () => req(e, "/api/runs", { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ score: Math.floor(Math.random() * 1e6) }) }));
  await bench("GET /api/me", () => req(e, "/api/me", { headers: { cookie } }));
}
await bench("GET /api/boards/all/top?n=10 (no auth)", () => req(env("0"), "/api/boards/all/top?n=10"));
await bench("GET /api/boards/all/top?n=100 (no auth)", () => req(env("0"), "/api/boards/all/top?n=100"));
process.exit(0);
