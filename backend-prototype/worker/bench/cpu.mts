// Local CPU timing on this Mac, in Node (not workerd, not Cloudflare).
// Per op: new pg Client + drizzle + betterAuth instance + handler call, as the Worker does.
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { scrypt, randomBytes } from "node:crypto";
import { scryptAsync } from "@noble/hashes/scrypt.js";
import { createAuth } from "../src/auth";

const URL = "postgres://postgres:protopw@127.0.0.1:54329/proto";
const H = "http://localhost:8787";
const N = Number(process.env.N ?? 60);
const env = (cc: boolean) => ({ BETTER_AUTH_SECRET: "bench-secret-0123456789abcdef0123456789abcdef", BETTER_AUTH_URL: H, COOKIE_CACHE: cc ? "1" : "0", RATE_LIMIT: "0" });

function cpuMs(f: () => Promise<any>) {
  return async () => { const c0 = process.cpuUsage(); const t0 = performance.now(); const r = await f(); const c = process.cpuUsage(c0); return { cpu: (c.user + c.system) / 1000, wall: performance.now() - t0, r }; };
}
const stats = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return `median ${q(0.5).toFixed(2)}  p90 ${q(0.9).toFixed(2)}  max ${s[s.length - 1].toFixed(2)}`; };

async function withDb<T>(fn: (db: any) => Promise<T>) { const c = new Client({ connectionString: URL }); await c.connect(); try { return await fn(drizzle({ client: c })); } finally { await c.end(); } }
const post = (path: string, body: any, headers: Record<string, string> = {}) =>
  new Request(H + path, { method: "POST", headers: { origin: H, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

async function run(label: string, op: () => Promise<any>, n = N) {
  const first = await cpuMs(op)();
  const cpu: number[] = [], wall: number[] = [];
  for (let i = 0; i < n; i++) { const m = await cpuMs(op)(); cpu.push(m.cpu); wall.push(m.wall); }
  console.log(`${label.padEnd(58)} first ${first.cpu.toFixed(2)} | CPU ms ${stats(cpu)} | wall ms ${stats(wall)}`);
}

// A guest made up front, for session reads
const guest = await withDb(async (db) => {
  const res = await createAuth(env(true), db).handler(post("/api/auth/sign-in/anonymous", {}));
  return { cookie: res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "), token: res.headers.get("set-auth-token")! };
});
const tokenOnlyCookie = guest.cookie.split("; ").filter((c) => c.startsWith("better-auth.session_token")).join("; ");

// 0: instance construction only (no I/O)
const fakeDb = drizzle(URL);
await run("createAuth() only (betterAuth + drizzleAdapter + 4 plugins)", async () => createAuth(env(false), fakeDb));
await run("createAuth() + first auth.api call to force init ($context)", async () => { const a = createAuth(env(false), fakeDb); await (a as any).$context; });
// pg connect cost on its own
await run("pg Client connect + end (local TCP, scram-sha-256)", async () => withDb(async () => 0));
// a: anonymous sign-in
await run("anon sign-in: connect + createAuth + handler", () => withDb((db) => createAuth(env(false), db).handler(post("/api/auth/sign-in/anonymous", {}))));
// b: session read
await run("get-session, cookie cache OFF: connect + createAuth + api", () => withDb((db) => createAuth(env(false), db).api.getSession({ headers: new Headers({ cookie: tokenOnlyCookie }) })));
await run("get-session, cookie cache ON (compact) cookie: createAuth + api", () => withDb((db) => createAuth(env(true), db).api.getSession({ headers: new Headers({ cookie: guest.cookie }) })));
await run("get-session, bearer header: connect + createAuth + api", () => withDb((db) => createAuth(env(false), db).api.getSession({ headers: new Headers({ authorization: "Bearer " + guest.token }) })));
// c: email+password sign-up (scrypt N=16384 r=16 p=1 dkLen=64)
let k = 0;
await run("sign-up email+password: connect + createAuth + handler", () => withDb((db) => createAuth(env(false), db).handler(post("/api/auth/sign-up/email", { email: `bench${Date.now()}-${k++}@example.test`, password: "correct horse battery", name: "b" }))), 20);
// raw scrypt with Better Auth's parameters
const salt = randomBytes(16).toString("hex");
await run("raw node:crypto scrypt N=16384 r=16 p=1 dkLen=64", () => new Promise((res, rej) => scrypt("correct horse battery", salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }, (e, k) => (e ? rej(e) : res(k)))), 20);
await run("raw @noble/hashes scryptAsync (pure JS fallback)", () => scryptAsync("correct horse battery", salt, { N: 16384, r: 16, p: 1, dkLen: 64 }), 10);
process.exit(0);
