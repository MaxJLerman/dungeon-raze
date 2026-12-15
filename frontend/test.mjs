import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
// set PLAYWRIGHT_MODULE to a full path if playwright is not resolvable from here
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const ROOT = fileURLToPath(new URL(".", import.meta.url));
// modes: "title" stays on the main menu, "hub" plays solo and stays in the
// hall, "smoke" plays solo and then enters a cave.
const mode = process.argv[2] || "smoke";
fs.mkdirSync(ROOT + "shots", { recursive: true });
// The page is served from frontend/dist/ over http on a free port of 127.0.0.1, so that
// it can fetch files beside it (a page on file: cannot). FILE=1 opens it from
// file: as before. FIGS (blocks unless set) is the `figs` parameter of the
// address: rigged, blocks, or default for none (docs/notes/characters.md).
// Every page is opened with jump=0, which turns off the jump of a plain build,
// unless JUMP is set (docs/notes/height.md).
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
};
let assetHits = 0;
const useFile = !!process.env.FILE;
const server = useFile
  ? null
  : http.createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname.startsWith("/assets/")) assetHits++;
      // a path that will not decode (a stray %) is a bad request, never a throw in the handler
      let rel;
      try {
        rel = path.normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
      } catch {
        res.writeHead(400, { "content-type": "text/plain" });
        res.end("bad request");
        return;
      }
      const file = path.join(ROOT, "dist", rel || "index.html");
      if (!file.startsWith(path.join(ROOT, "dist") + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end("not found");
        return;
      }
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
if (server) await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = server ? "http://127.0.0.1:" + server.address().port : null;
const figs = process.env.FIGS || "blocks";
const b = await chromium.launch({
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
  ],
});
// DEVICE=<id from frontend/tests/devices.mjs> emulates a phone or tablet with touch
let dev = null,
  p;
if (process.env.DEVICE) {
  dev = (await import("./tests/devices.mjs")).default.find(
    (d) => d.id === process.env.DEVICE,
  );
  if (!dev) throw new Error("unknown DEVICE " + process.env.DEVICE);
  const ctx = await b.newContext({
    viewport: { width: dev.w, height: dev.h },
    deviceScaleFactor: dev.dpr,
    isMobile: true,
    hasTouch: true,
  });
  p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await p.exposeFunction("__touch", (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints }),
  );
  await p.exposeFunction("__viewport", (w, h) =>
    p.setViewportSize({ width: w, height: h }),
  );
  await p.addInitScript((ins) => {
    window.__fakeInsets = ins;
  }, dev.ins);
} else {
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.exposeFunction("__mouse", (x, y) => p.mouse.move(x, y));
  // a real click there, and a real press of a key (Playwright's name for it)
  await p.exposeFunction("__click", (x, y) => p.mouse.click(x, y));
  await p.exposeFunction("__key", (k) => p.keyboard.press(k));
  // the left button pressed there and held, and let go there: a click whose
  // press and release are apart in time
  await p.exposeFunction("__mouseDown", async (x, y) => {
    await p.mouse.move(x, y);
    await p.mouse.down();
  });
  await p.exposeFunction("__mouseUp", async (x, y) => {
    await p.mouse.move(x, y);
    await p.mouse.up();
  });
  // the mouse moved there and the wheel turned dy pixels (down for positive)
  await p.exposeFunction("__wheel", async (x, y, dy) => {
    await p.mouse.move(x, y);
    await p.mouse.wheel(0, dy);
  });
}
const errs = [];
p.on("console", (m) => {
  if (m.type() === "error" && !/ERR_|Failed to load resource/.test(m.text()))
    errs.push(m.text());
});
p.on("pageerror", (e) =>
  errs.push(
    "PAGEERROR " +
      e.message +
      "\n" +
      (e.stack || "").split("\n").slice(0, 4).join("\n"),
  ),
);
// requests for anything but the page's own files are refused
await p.route("**/*", (r) => {
  const u = r.request().url();
  return u.startsWith("file:") || (origin && u.startsWith(origin + "/"))
    ? r.continue()
    : r.abort();
});
// how many requests the page has made for a path under /assets/
await p.exposeFunction("__assetHits", () => assetHits);
const query = new URLSearchParams();
if (!useFile && figs !== "default") query.set("figs", figs);
if (!process.env.JUMP) query.set("jump", "0");
await p.goto(
  (useFile ? "file://" + ROOT + "dist" : origin) +
    "/index.html" +
    (query.size ? "?" + query : ""),
);
await p.waitForTimeout(1500);
const shot = (n) =>
  p.screenshot({ path: `${ROOT}shots/${dev ? dev.id + "-" : ""}${n}.png` });
await shot("title");
// From the main menu into play, as the mode says: Play solo on the main menu, then Enter
// the hall on the class screen (a phone taps; a mouse click would count as a mouse and turn
// touch mode off), then, for smoke, a cave
const start = async () => {
  for (const b of ["#btnSolo", "#btnPlay"]) {
    if (dev) await p.tap(b);
    else await p.click(b);
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(300);
  if (mode === "smoke")
    await p.evaluate(() => {
      if (DF.enterCave) DF.enterCave("cave");
    });
};
if (mode !== "title") {
  await start();
  const info = await p.evaluate(() => {
    const { G } = DF;
    return {
      state: G.state,
      noLock: G.noLock,
      tris: G.world.pos.length / 9,
      enemies: G.enemies.length,
      lights: G.world.lights.length,
      shrines: G.world.shrines.length,
      edges: G.world.edges.length,
      path: G.world.path,
      draws: DF.R.stats.draws,
    };
  });
  console.log(JSON.stringify(info));
  await shot("play0");
}
let failed = 0;
if (process.env.SCRIPT) {
  const steps = (await import(process.env.SCRIPT)).default;
  for (const s of steps) {
    // a step that loads the page again, as a player who closed it and came back (what the
    // page keeps in localStorage and sessionStorage stays), and starts play as the run began
    if (s.reload) {
      await p.reload();
      await p.waitForTimeout(1500);
      if (mode !== "title") await start();
    }
    if (s.eval) {
      let r;
      try {
        r = await p.evaluate(s.eval);
      } catch (e) {
        r = { pass: false, threw: e.message.split("\n")[0] };
      }
      if (r !== undefined && !s.after) console.log(s.name || "eval", JSON.stringify(r));
      // a step may hand its result to node, to print or save it
      if (s.after) await s.after(r);
      // a step that reports a pass at all must report true
      if (r && typeof r === "object" && "pass" in r && r.pass !== true) {
        console.log("FAIL " + (s.name || "eval"));
        failed++;
      }
    }
    if (s.wait) await p.waitForTimeout(s.wait);
    if (s.shot) await shot(s.shot);
  }
}
console.log(errs.length ? "ERRORS:\n" + errs.join("\n") : "no errors");
console.log(failed || errs.length ? failed + " failed" : "all passed");
if (failed || errs.length) process.exitCode = 1;
await b.close();
if (server) server.close();
