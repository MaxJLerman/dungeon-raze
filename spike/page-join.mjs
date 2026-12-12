// A real page joins a room on the room server as its friend. Throwaway
// (spike/README.md).
// Run, with the server up and a room waiting (load.mjs --leader-only prints
// its code):
//   node spike/page-join.mjs --code CODE [--relay ws://127.0.0.1:8790] [--port 8791] [--shot out.png]
// It serves frontend/dist/ on localhost:PORT, as frontend/tests/coop-e2e.mjs does, opens the
// page in headless Chromium, points co-op at the room server
// (DF.coopRelay), joins by the code from the room screen as a player would
// and presses Start. It prints what the page did: the room screen's line if
// it refused, else its pid, the world it is in, its enemies and how many
// of them moved over three seconds. Exits 1 if it did not get into the
// big cave with enemies moving.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const opt = (name, dflt) => {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 ? process.argv[i + 1] : dflt;
};
const CODE = opt("code", ""),
  RELAY = opt("relay", "ws://127.0.0.1:8790"),
  PORT = Number(opt("port", 8791)),
  SHOT = opt("shot", "");
if (!/^[A-HJKMNP-Z2-9]{6}$/.test(CODE)) throw new Error("--code wants a room code");
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "frontend", "dist");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, fn, ms = 30000) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting for " + what);
    await sleep(200);
  }
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://localhost"),
    f = path.join(DIST, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname.slice(1)));
  if (!f.startsWith(DIST + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
    res.writeHead(404);
    return res.end("not found");
  }
  res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const errs = [];
let ok = false;
try {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  // this machine only (the fonts are left out)
  await ctx.route("**/*", (r) =>
    /^(http|ws):\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(r.request().url()) ? r.continue() : r.abort(),
  );
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push("PAGEERROR " + e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text());
  });
  // a plain build's jump is off here unless JUMP is set, as in frontend/test.mjs
  await p.goto("http://localhost:" + PORT + "/" + (process.env.JUMP ? "" : "?jump=0"));
  await p.waitForFunction(() => window.DF && DF.G && DF.G.world, null, { timeout: 30000 });
  await p.evaluate((relay) => {
    DF.coopRelay(relay);
    DF.G.noLock = true;
  }, RELAY);
  await p.click("#btnCoop");
  await p.fill("#coopCode", CODE);
  await p.click("#coopJoin");
  const msg = () =>
    p.evaluate(() => {
      const el = document.getElementById("coopMsg");
      return el && !el.hidden ? el.textContent : "";
    });
  // the Start button opens once the join is in and the leader has started
  await until(
    "Start, or a refusal",
    async () => (await msg()) || p.evaluate(() => !document.getElementById("coopEnter").disabled),
  );
  const refused = await msg();
  if (refused) throw new Error("the page refused: " + refused);
  await p.click("#coopEnter");
  await until("the page in the cave", () =>
    p.evaluate(() => DF.G.state === "play" && DF.G.zone === "cave" && !DF.G.trans && !!DF.net() && DF.net().live),
  );
  const look = () =>
    p.evaluate(() => ({
      pid: DF.CC.pid,
      zone: DF.G.zone,
      big: DF.G.world.big === true,
      seed: DF.G.seed,
      enemies: DF.G.enemies.length,
      mates: DF.net().mates.map((m) => ({ pid: m.pid, cls: m.clsId, away: !!m.away })),
      at: DF.G.enemies.map((e) => [e.x, e.z, e.dead ? 1 : 0]),
      wait: !document.getElementById("coopWait").hidden,
    }));
  const a = await look();
  await sleep(3000);
  const b = await look();
  const moved = a.at.filter((q, i) => Math.hypot(q[0] - b.at[i][0], q[1] - b.at[i][1]) > 0.1).length;
  const dead = b.at.filter((q) => q[2]).length;
  if (SHOT) await p.screenshot({ path: SHOT });
  console.log(
    `page: pid ${b.pid}, zone ${b.zone}, big cave ${b.big}, seed ${b.seed}, enemies ${b.enemies}` +
      `, ${moved} moved in 3 s, ${dead} dead, mates ${JSON.stringify(b.mates)}, waiting for host ${b.wait}`,
  );
  ok = b.pid === 2 && b.zone === "cave" && b.big && moved > 0;
} catch (e) {
  console.log("FAIL " + e.message);
} finally {
  if (errs.length) console.log("page errors:\n  " + errs.join("\n  "));
  await browser.close();
  server.closeAllConnections();
  server.close();
}
console.log(
  ok ? "PASS the page joined the big cave as player 2 and enemies moved" : "FAIL the page did not join as expected",
);
process.exitCode = ok ? 0 : 1;
