// The dev menu is in the local build and nowhere in the release build; the jump
// is in both, with its menu and tuning in the local build only (the two pages
// are opened for the jump); the co-op build stamp; and the host copy names nothing of the client's or the
// screen's files but what is on a short list.
// Run with: node frontend/tests/t26-build.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "raze-build-"));
// each build in a folder of its own: it writes host.mjs beside its page
const devDir = path.join(tmp, "dev"),
  relDir = path.join(tmp, "release");
const devOut = path.join(devDir, "dev.html"),
  relOut = path.join(relDir, "release.html");
const build = (...args) =>
  execFileSync("node", ["build.mjs", ...args], { cwd: ROOT, stdio: "pipe" });

let failed = 0;
const check = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) failed++;
};

// The host copy is files 01 to 04 and 06 (not 05, the figures). Anything it
// calls from a later file (05, or 07 on: the figures, the client, drawing, the
// HUD, input, the screens) is not there in a Worker or in Node, so a call that
// can run on the host throws. These are the names it may hold all the same,
// each with why it never runs there.
// A new one fails the test until it is guarded and listed.
const HOST_MAY_NAME = {
  coopEnd: "enterHub and enterBlocks call it only when NET.client, never true on the host",
};
// Source with comments, strings, regular expressions and object keys taken
// out, so only code is searched.
function codeOnly(src) {
  let out = "",
    prev = "",
    i = 0;
  while (i < src.length) {
    const c = src[i],
      d = src[i + 1];
    if (c === "/" && d === "/") {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (c === "/" && d === "*") {
      const e = src.indexOf("*/", i + 2);
      i = e < 0 ? src.length : e + 2;
      out += " ";
    } else if (c === '"' || c === "'" || c === "`") {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++;
      i++;
      out += '""';
      prev = '"';
    } else if (c === "/" && (prev === "" || "(,=:[!&|?{};".includes(prev))) {
      let cls = false;
      for (i++; i < src.length && (src[i] !== "/" || cls); i++) {
        if (src[i] === "\\") i++;
        else if (src[i] === "[") cls = true;
        else if (src[i] === "]") cls = false;
      }
      i++;
      while (/[a-z]/.test(src[i] || "")) i++;
      out += "R";
      prev = "R";
    } else {
      out += c;
      if (!/\s/.test(c)) prev = c;
      i++;
    }
  }
  return out.replace(/([{,]\s*)[A-Za-z_$][\w$]*\s*:/g, "$1K:");
}

// The names a source's top-level statements declare: each function, and every
// declarator of each const, let or var statement (`const A = 1,\n  B = 2;`
// declares B too), taken from code only so strings and comments cannot
// confuse it. A statement ends at the first `;` outside any bracket; its
// declarators are split on the commas outside any bracket. A destructuring
// declarator gives every name inside its pattern.
function topNames(src) {
  const code = codeOnly(src),
    names = [];
  for (const m of code.matchAll(/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/gm)) names.push(m[1]);
  for (const m of code.matchAll(/^(?:const|let|var)\s+/gm)) {
    let depth = 0,
      from = m.index + m[0].length;
    const parts = [];
    for (let i = from; i < code.length; i++) {
      const c = code[i];
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      else if (depth === 0 && (c === "," || c === ";")) {
        parts.push(code.slice(from, i));
        from = i + 1;
        if (c === ";") break;
      }
    }
    for (const part of parts) {
      const d = part.trim();
      if (/^[{[]/.test(d)) {
        const pat = d.slice(0, d.search(/[}\]]\s*=/) + 1 || d.length);
        for (const n of pat.matchAll(/(?:^|[{,[]\s*)(?:[\w$]+\s*:\s*)?([A-Za-z_$][\w$]*)/g)) names.push(n[1]);
      } else {
        const n = d.match(/^[A-Za-z_$][\w$]*/);
        if (n) names.push(n[0]);
      }
    }
  }
  return names;
}

try {
  build("--out", devOut);
  build("--release", "--out", relOut);
  const dev = fs.readFileSync(devOut, "utf8"),
    rel = fs.readFileSync(relOut, "utf8");
  check("the dev build has the dev file", dev.includes("function devHost"));
  check("the release build has no devHost", !rel.includes("devHost"));
  check("the release build has no dev screen", !rel.includes("scr-dev"));
  check("the dev build has the lag dial", dev.includes("lagDial"));
  check("the release build has no lag dial", !rel.includes("lagDial") && !rel.includes("devCoop"));
  check("the dev build has the big cave button", dev.includes("devBigCave") && dev.includes("Big cave (co-op size)"));
  check("the release build has no big cave button", !rel.includes("devBigCave") && !rel.includes("Big cave (co-op size)"));
  check("the dev build has the frame test", dev.includes("devFrameTest"));
  check("the release build has no frame test", !rel.includes("devFrameTest"));
  check("the dev build has the Warden for two row", dev.includes("devWardenTwo") && dev.includes("data-dev-w2"));
  check("the release build has no Warden for two row", !rel.includes("devWarden") && !rel.includes("data-dev-w2"));
  check("both builds have the jump's switch", dev.includes("function setJump") && rel.includes("function setJump"));
  check("only the dev build has the jump's menu", dev.includes("devJump") && !rel.includes("devJump") && !rel.includes("devCourse"));
  check("the dev build has the jump's and the moves' tuning", dev.includes("devTune") && dev.includes("dungeon-raze.jumptune") && dev.includes("dungeon-raze.movetune"));
  check("the release build has no trace of the jump's or the moves' tuning", !rel.includes("devTune") && !rel.includes("jumptune") && !rel.includes("JUMP_TUNE") && !rel.includes("JUMP_BASE") && !rel.includes("movetune") && !rel.includes("MOVE_TUNE") && !rel.includes("MOVE_BASE"));
  check("the release build keeps the inert seam", rel.includes("let DEV = null"));
  check("the release build carries the co-op host copy", rel.includes("const COOP_HOST_SRC = "));
  check(
    "the release host copy has no devHost",
    (() => {
      const m = rel.match(/^const COOP_HOST_SRC = (".*");$/m);
      return !!m && !JSON.parse(m[1]).includes("devHost");
    })(),
  );
  // the co-op build stamp: the same in both builds of the same sources, in
  // the page and in its host copy, and another when a core source changes
  const stamp = (html) => {
    const m = html.match(/^const COOP_BUILD = "([0-9a-f]{8})";$/m),
      h = html.match(/^const COOP_HOST_SRC = (".*");$/m),
      hm = h && JSON.parse(h[1]).match(/^const COOP_BUILD = "([0-9a-f]{8})";$/m);
    return m && hm && m[1] === hm[1] ? m[1] : null;
  };
  const sd = stamp(dev),
    sr = stamp(rel);
  check("both builds carry one co-op build stamp, in the page and its host copy", !!sd && !!sr);
  check("the dev and release builds carry the same stamp", !!sd && sd === sr);
  // the host copy as a module, written beside the page: the Node server and
  // the Durable Object cannot evaluate a string, so they import this
  const mod = await import(pathToFileURL(path.join(relDir, "host.mjs")).href + "?" + Date.now()).catch(() => ({}));
  check("the build writes the host module", typeof mod.makeHost === "function");
  check("the module's stamp is the page's", !!sd && mod.build === sd && mod.makeHost().build === sd);
  check(
    "a dev and a release build write the same host module",
    fs.readFileSync(path.join(devDir, "host.mjs"), "utf8") === fs.readFileSync(path.join(relDir, "host.mjs"), "utf8"),
  );
  // the host copy holds no figure file, and a room's enemies and players have no figure
  // (read as code: a comment that names EPOSE cannot fail it, a use of it does)
  const hostMod = codeOnly(fs.readFileSync(path.join(relDir, "host.mjs"), "utf8"));
  const names = (code) => !/function\s+makeFigure\b/.test(code) && !/(^|[^\w$.])EPOSE(?![\w$])/.test(code);
  check("the host copy holds no figure file", names(hostMod));
  check(
    "that check reads code, not comments",
    names(codeOnly(hostMod + "\n// EPOSE, function makeFigure\n/* EPOSE */")) && !names(codeOnly(hostMod + "\nEPOSE.x;")),
  );
  const { fakeClient } = await import("./lib/coop.mjs");
  const room = mod.makeHost();
  room.start({ hub: true });
  fakeClient(room, 1, "fighter").ev("travel", "cave", 99);
  for (let i = 0; i < 120; i++) room.tick(1 / 60);
  check(
    "a room's enemies and players have no figure",
    room.G.enemies.length > 0 &&
      room.G.enemies.every((e) => e.fig === null && e.def.sc > 0) &&
      [...room.S.px.values()].every((p) => p.fig === null),
  );
  // the release page, opened with a save a jump build wrote: the jump with its
  // keys, and with jump=0 today's keys and no jump anywhere a player can reach
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"],
  });
  try {
    const KEY = "dungeon-raze.v2";
    const open = async (file, save, query = "") => {
      const ctx = await browser.newContext();
      await ctx.route("**/*", (r) => (r.request().url().startsWith("file:") ? r.continue() : r.abort()));
      if (save) await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, save]);
      const p = await ctx.newPage();
      await p.goto(pathToFileURL(file).href + query);
      await p.waitForFunction(() => window.DF && DF.G.world);
      return p;
    };
    const jp = await open(devOut, null);
    const save = await jp.evaluate((k) => {
      DF.setBind("jump", "KeyX");
      DF.setPadBind("jump", "P:12");
      return DF.jumpBuild() && localStorage.getItem(k);
    }, KEY);
    const jump = JSON.parse(save || "{}");
    check(
      "a page of a plain build has the jump on, and its save holds the jump's keys",
      !!jump.j && jump.j.jump === "KeyX" && jump.j.dodge === "KeyC" && jump.p.jump === "P:12",
    );
    const look = (k) => {
      DF.show("title");
      DF.openMenu("controls");
      const binds = document.getElementById("binds").textContent,
        dodge = document.querySelector('#binds [data-act="dodge"]').textContent;
      DF.saveOpt();
      return {
        build: DF.jumpBuild(),
        on: DF.jumpOn(),
        key: DF.BIND.dodge,
        inBinds: "jump" in DF.BIND || "jump" in DF.DEFAULT_BINDS || "jump" in DF.PAD_BIND || "jump" in DF.DEFAULT_PAD,
        listed: DF.ACTIONS.some(([a]) => a === "jump"),
        text: /jump/i.test(binds),
        dodge,
        layout: DF.padLayout(),
        jumpKey: DF.BIND.jump,
        padJump: DF.PAD_BIND.jump,
        saved: Object.keys(JSON.parse(localStorage.getItem(k))).join(),
      };
    };
    const asToday = (r) =>
      r.build === false && r.on === false && r.key === "Space" && !r.inBinds && !r.listed && !r.text && r.dodge === "Space" && r.layout === "shoulder";
    const live = await (await open(relOut, save)).evaluate(look, KEY);
    check(
      "the release page opens with the jump on and reads that save's keys: " + JSON.stringify(live),
      live.build === true && live.on === true && live.key === "KeyC" && live.jumpKey === "KeyX" && live.padJump === "P:12" && live.listed && live.text,
    );
    const got = await (await open(relOut, save, "?jump=0")).evaluate(look, KEY);
    check("with jump=0 the release page reads that save as today's keys, with no jump: " + JSON.stringify(got), asToday(got));
    const plain = await (await open(relOut, null, "?jump=0")).evaluate(look, KEY);
    check("a release page's own save holds nothing new: " + plain.saved, asToday(plain) && plain.saved === "b,p,pc,pv,o,u,c");
  } finally {
    await browser.close();
  }
  // a scratch copy of the sources outside the repository, built as they are
  // and then with one byte of a core file changed, and with a dev file changed
  const copy = path.join(tmp, "copy");
  fs.mkdirSync(copy);
  for (const f of ["build.mjs", "index.tpl.html"]) fs.copyFileSync(path.join(ROOT, f), path.join(copy, f));
  fs.cpSync(path.join(ROOT, "src"), path.join(copy, "src"), { recursive: true });
  const scratch = (name) => {
    const out = path.join(tmp, name + ".html");
    execFileSync("node", ["build.mjs", "--out", out], { cwd: copy, stdio: "pipe" });
    return stamp(fs.readFileSync(out, "utf8"));
  };
  const same = scratch("same");
  const core = path.join(copy, "src", "06_game.js"),
    src0 = fs.readFileSync(core, "utf8");
  fs.writeFileSync(core, src0.replace(/\n$/, "") + " \n");
  const changed = scratch("changed");
  fs.writeFileSync(core, src0);
  const devFile = path.join(copy, "src", "dev", fs.readdirSync(path.join(copy, "src", "dev")).filter((f) => f.endsWith(".js")).sort()[0]);
  fs.appendFileSync(devFile, "\n");
  const devChanged = scratch("devchanged");
  check("a copy of the same sources carries the same stamp", !!same && same === sd);
  check("one changed byte in a core source changes the stamp", !!changed && changed !== sd);
  check("a change to a dev file does not change the stamp", !!devChanged && devChanged === sd);
  // the host copy names no later file's top-level function or constant but
  // those listed, unless it declares that name itself (a local, or a stub)
  const hostCode = codeOnly(JSON.parse(rel.match(/^const COOP_HOST_SRC = (".*");$/m)[1]));
  const later = new Set();
  for (const f of fs.readdirSync(path.join(ROOT, "src")).filter((f) => /^0[57-9].*\.js$/.test(f))) {
    for (const n of topNames(fs.readFileSync(path.join(ROOT, "src", f), "utf8"))) later.add(n);
  }
  const esc = (n) => n.replace(/\$/g, "\\$");
  const declared = (n) => new RegExp("(?:const|let|var|function|,)\\s*" + esc(n) + "\\s*[=(,;]|[(,]\\s*" + esc(n) + "\\s*[,)]").test(hostCode);
  const used = [...later].filter((n) => new RegExp("(^|[^\\w$.])" + esc(n) + "(?![\\w$])").test(hostCode) && !declared(n));
  const unlisted = used.filter((n) => !Object.hasOwn(HOST_MAY_NAME, n)),
    stale = Object.keys(HOST_MAY_NAME).filter((n) => !used.includes(n));
  check(
    "the scan found the later files' names (" + later.size + ")",
    later.size > 300 && later.has("coopEnd") && later.has("show"),
  );
  // a second declarator of one statement is found: CROC_LIP and EEL_STEP
  // are the second and later of a const in 05b, and a probe says why
  const two = topNames("const A = 1,\n  B = [2, 3],\n  C = () => { x; y; };\nlet D = 4;\nfunction F() { const Z = 1, Y = 2; }\n");
  check("the scan finds CROC_LIP and EEL_STEP", later.has("CROC_LIP") && later.has("EEL_STEP"));
  check("the scan takes every declarator of a statement", ["A", "B", "C", "D", "F"].every((n) => two.includes(n)) && !two.includes("Z") && !two.includes("Y"));
  check("the host copy names nothing of the later files but its list" + (unlisted.length ? ": " + unlisted.join(", ") : ""), unlisted.length === 0);
  check("every name on the list is still named" + (stale.length ? " (stale: " + stale.join(", ") + ")" : ""), stale.length === 0);
  // every source is one function scope, so of two functions of one name the later
  // wins without a word: each name is declared once across all of them
  const where = new Map();
  for (const dir of ["src", "src/dev"])
    for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(".js")))
      for (const n of topNames(fs.readFileSync(path.join(ROOT, dir, f), "utf8"))) where.set(n, [...(where.get(n) || []), f]);
  const twice = [...where].filter(([, files]) => files.length > 1).map(([n, files]) => n + " in " + files.join(" and "));
  check("each name is declared once across the sources (" + where.size + ")" + (twice.length ? ": " + twice.join(", ") : ""), where.size > 1000 && twice.length === 0);
  // the scan itself: an unguarded call put into a copy of 06_game.js is found
  const probe = codeOnly(JSON.parse(rel.match(/^const COOP_HOST_SRC = (".*");$/m)[1]) + "\nfunction zz() { coopHud(); }\n");
  check("the scan finds a call it is not told of", new RegExp("(^|[^\\w$.])coopHud(?![\\w$])").test(probe) && !/coopHud/.test(hostCode));
  // frontend/assets/ is copied beside the page: frontend/dist/assets/manifest.json is there
  // exactly when frontend/assets/manifest.json is, after either build
  const haveManifest = fs.existsSync(path.join(ROOT, "assets/manifest.json"));
  for (const [what, dir] of [["dev", devDir], ["release", relDir]])
    check(
      "the " + what + " build copies assets/manifest.json exactly when it exists",
      fs.existsSync(path.join(dir, "assets/manifest.json")) === haveManifest,
    );
  // the build removes no folder it did not make: in a folder of its own, beside --out, a file
  // that is not the game's survives a build, a file a previous copy's manifest named is removed,
  // and the game's files are copied in next to the survivor
  if (haveManifest) {
    const own = path.join(tmp, "foreign"),
      oa = path.join(own, "assets");
    fs.mkdirSync(oa, { recursive: true });
    fs.writeFileSync(path.join(oa, "mine.txt"), "not the game's");
    fs.writeFileSync(path.join(oa, "manifest.json"), JSON.stringify({ v: 1, bodies: { old: { file: "old.00000000.glb" } }, clips: {} }));
    fs.writeFileSync(path.join(oa, "old.00000000.glb"), "stale");
    build("--out", path.join(own, "page.html"));
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/manifest.json"), "utf8")),
      files = [...Object.values(man.bodies), ...Object.values(man.clips)].map((e) => e.file);
    check(
      "a file beside --out that the game did not put there survives a build, and the game's files are copied next to it",
      fs.existsSync(path.join(oa, "mine.txt")) &&
        files.every((f) => fs.existsSync(path.join(oa, f))) &&
        fs.readFileSync(path.join(oa, "manifest.json"), "utf8") === fs.readFileSync(path.join(ROOT, "assets/manifest.json"), "utf8"),
    );
    check("a file the previous copy's manifest named is removed", !fs.existsSync(path.join(oa, "old.00000000.glb")));
    // --out at the root of a copy of the repository: its assets/ is the build's source, and stays
    // whole; a dotfile in it is never copied to another target
    const repo = path.join(tmp, "repo");
    fs.mkdirSync(repo);
    for (const f of ["build.mjs", "index.tpl.html"]) fs.copyFileSync(path.join(ROOT, f), path.join(repo, f));
    for (const d of ["src", "assets"]) fs.cpSync(path.join(ROOT, d), path.join(repo, d), { recursive: true });
    fs.writeFileSync(path.join(repo, "assets", ".DS_Store"), "finder");
    const list = (d) => fs.readdirSync(d).sort().map((f) => f + ":" + fs.readFileSync(path.join(d, f)).toString("base64"));
    const before = list(path.join(repo, "assets"));
    execFileSync("node", ["build.mjs", "--out", "index.html"], { cwd: repo, stdio: "pipe" });
    check(
      "--out at the root of a copy of the repository leaves that copy's assets/ whole",
      fs.existsSync(path.join(repo, "index.html")) && JSON.stringify(list(path.join(repo, "assets"))) === JSON.stringify(before),
    );
    execFileSync("node", ["build.mjs", "--out", path.join(tmp, "fromcopy", "page.html")], { cwd: repo, stdio: "pipe" });
    check(
      "a dotfile in assets/ is not copied beside the page",
      fs.existsSync(path.join(tmp, "fromcopy", "assets", "manifest.json")) &&
        !fs.existsSync(path.join(tmp, "fromcopy", "assets", ".DS_Store")),
    );
    // the same folder spelt in another case is still the source (a case-insensitive disk, as
    // macOS's is by default): the build knows it by its device and inode, not its spelling
    const probe = path.join(tmp, "caseprobe");
    fs.writeFileSync(probe, "");
    if (fs.existsSync(path.join(tmp, "CASEPROBE"))) {
      execFileSync("node", ["build.mjs", "--out", path.join(tmp, "REPO", "index.html")], { cwd: repo, stdio: "pipe" });
      check(
        "--out at the copy's root spelt in another case leaves that copy's assets/ whole",
        JSON.stringify(list(path.join(repo, "assets"))) === JSON.stringify(before),
      );
    } else console.log("skipped: case-sensitive filesystem");
    // a previous manifest that names a path, a parent, an encoded parent or a folder removes
    // nothing of them: only a regular file directly inside the target's assets/ is removed
    const odd = path.join(tmp, "odd"),
      oda = path.join(odd, "assets");
    fs.mkdirSync(path.join(oda, "sub"), { recursive: true });
    fs.mkdirSync(path.join(oda, "a"));
    fs.writeFileSync(path.join(oda, "a", "b"), "keep");
    fs.writeFileSync(path.join(oda, "sub", "x"), "keep");
    fs.writeFileSync(path.join(odd, "keep.txt"), "keep");
    const names = ["%2e%2e", "..", ".", "a/b", "sub", "a\\b", "%2e%2e/keep.txt"];
    fs.writeFileSync(
      path.join(oda, "manifest.json"),
      JSON.stringify({ v: 1, bodies: Object.fromEntries(names.map((f, i) => ["b" + i, { file: f }])), clips: {} }),
    );
    let oddOk = true;
    try {
      build("--out", path.join(odd, "page.html"));
    } catch {
      oddOk = false;
    }
    check(
      "a previous manifest naming %2e%2e, .., a/b or a folder removes none of them and the build exits 0",
      oddOk &&
        fs.readFileSync(path.join(oda, "a", "b"), "utf8") === "keep" &&
        fs.readFileSync(path.join(oda, "sub", "x"), "utf8") === "keep" &&
        fs.readFileSync(path.join(odd, "keep.txt"), "utf8") === "keep" &&
        fs.existsSync(path.join(oda, "manifest.json")) &&
        fs.existsSync(path.join(odd, "page.html")),
    );
    // an assets beside --out that is a file, not a folder: the build stops before it writes the page
    const flat = path.join(tmp, "flat");
    fs.mkdirSync(flat);
    fs.writeFileSync(path.join(flat, "assets"), "a file");
    let flatErr = "";
    try {
      build("--out", path.join(flat, "page.html"));
    } catch (e) {
      flatErr = String(e.stderr || "");
    }
    check(
      "an assets beside --out that is not a folder stops the build, with a message, before the page is written",
      /is not a folder/.test(flatErr) && !fs.existsSync(path.join(flat, "page.html")) &&
        fs.readFileSync(path.join(flat, "assets"), "utf8") === "a file",
    );
  }
  const start = Date.now() - 1000;
  build();
  check("a plain build also writes dist/host.mjs", fs.statSync(path.join(ROOT, "dist/host.mjs")).mtimeMs >= start);
  check(
    "a plain build copies assets/manifest.json to dist/ exactly when it exists",
    fs.existsSync(path.join(ROOT, "dist/assets/manifest.json")) === haveManifest,
  );
  check(
    "a plain build still writes dist/index.html",
    fs.statSync(path.join(ROOT, "dist/index.html")).mtimeMs >= start,
  );
} catch (e) {
  check("the builds ran: " + e.message.split("\n")[0], false);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? failed + " failed" : "all passed");
if (failed) process.exitCode = 1;
