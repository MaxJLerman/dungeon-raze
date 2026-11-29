// Fresh process: CPU to import the modules and serve the first request (local Node, this Mac).
const c0 = process.cpuUsage(); const t0 = performance.now();
const { createAuth } = await import("../src/auth");
const { Client } = await import("pg"); const { drizzle } = await import("drizzle-orm/node-postgres");
const c1 = process.cpuUsage(c0); const t1 = performance.now();
const cl = new Client({ connectionString: "postgres://postgres:protopw@127.0.0.1:54329/proto" }); await cl.connect();
const a = createAuth({ BETTER_AUTH_SECRET: "bench-secret-0123456789abcdef0123456789abcdef", BETTER_AUTH_URL: "http://localhost:8787", RATE_LIMIT: "0" }, drizzle({ client: cl }));
const r = await a.handler(new Request("http://localhost:8787/api/auth/sign-in/anonymous", { method: "POST", headers: { origin: "http://localhost:8787", "content-type": "application/json" }, body: "{}" }));
const c2 = process.cpuUsage(c0); await cl.end();
console.log(`import modules: CPU ${((c1.user + c1.system) / 1000).toFixed(1)} ms wall ${(t1 - t0).toFixed(1)} ms | + first anon sign-in (status ${r.status}): cumulative CPU ${((c2.user + c2.system) / 1000).toFixed(1)} ms`);
