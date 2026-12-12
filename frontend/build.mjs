import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
// node frontend/build.mjs [--release] [--out <file>]
// --release leaves out frontend/src/dev/ (the dev menu), as the published page must.
const argv = process.argv.slice(2),
  release = argv.includes("--release"),
  outAt = argv.indexOf("--out"),
  out =
    outAt >= 0 && argv[outAt + 1]
      ? new URL(argv[outAt + 1], "file://" + process.cwd() + "/")
      : new URL("./dist/index.html", import.meta.url);
const list = (d) =>
  fs.existsSync(d)
    ? fs
        .readdirSync(d)
        .filter((f) => f.endsWith(".js"))
        .sort()
        .map((f) => new URL(f, d))
    : [];
const files = [
  ...list(new URL("./src/", import.meta.url)),
  ...(release ? [] : list(new URL("./src/dev/", import.meta.url))),
];
const read = (f) => fs.readFileSync(f, "utf8"),
  base = (f) => f.pathname.split("/").pop();
// The co-op build stamp: 8 hex characters of a hash of the core sources
// (frontend/src/*.js in order, not frontend/src/dev/), so a dev build and a release build of
// the same sources carry the same one, and any change to the game's own code
// gives another. A co-op host refuses a friend's page with a different stamp.
const core = list(new URL("./src/", import.meta.url));
const stamp = crypto
  .createHash("sha256")
  .update(core.map((f) => base(f) + "\n" + read(f)).join("\n"))
  .digest("hex")
  .slice(0, 8);
const BUILD = "const COOP_BUILD = " + JSON.stringify(stamp) + ";\n";
// The co-op host is a second copy of the simulation: files 01 to 04 and 06
// (not 05, the figures, which only the page draws), which need no browser, a
// few stand-ins for what later files declare, and the
// source ends by returning COOP_HOST. Every build carries it as a string,
// COOP_HOST_SRC, which a Worker or a Node test evaluates. COOP_HEADLESS comes
// first because 06c reads it with typeof, which a const declared later would
// make a ReferenceError.
const HOST_HEAD = "const COOP_HEADLESS = true;\n" + BUILD;
const HOST_STUBS = `
const PAD = { rumble() {}, move: { x: 0, y: 0, mag: 0 }, active: false, sprint: false, fam: "xb" },
  TOUCH = { move: { x: 0, y: 0, mag: 0 }, on: false },
  RM = false;
function padName() { return ""; }
R.setWorld = () => {};
`;
const hostSrc =
  "'use strict';\n" +
  HOST_HEAD +
  files
    .filter((f) => /^0[1-46]/.test(base(f)))
    .map(read)
    .join("\n") +
  HOST_STUBS +
  "\nreturn COOP_HOST;";
const js =
  "(() => {\n'use strict';\n" +
  "const COOP_HOST_SRC = " +
  JSON.stringify(hostSrc).replace(/</g, "\\u003c") +
  ";\n" +
  BUILD +
  files.map(read).join("\n") +
  "\n})();";
const tpl = fs.readFileSync(
  new URL("./index.tpl.html", import.meta.url),
  "utf8",
);
// The model files' folders: frontend/assets/ is copied beside the page (below). An
// assets beside the page that is not a folder stops the build here, before
// anything is written.
// (no trailing slash: stat of "file/" fails, and a file must be seen as one)
const assetsFrom = path.join(fileURLToPath(new URL(".", import.meta.url)), "assets"),
  assetsTo = path.join(fileURLToPath(new URL(".", out)), "assets");
const statOf = (p) => {
  try {
    return fs.statSync(p, { bigint: true });
  } catch {
    return null;
  }
};
const toSt = statOf(assetsTo),
  fromSt = statOf(assetsFrom);
if (toSt && !toSt.isDirectory()) {
  console.error("build: " + assetsTo + " is not a folder, so the model files cannot be copied there; nothing was written");
  process.exit(1);
}
fs.mkdirSync(new URL(".", out), { recursive: true });
fs.writeFileSync(
  out,
  tpl.replace("/*__JS__*/", () => js),
);
// The same host copy as an ES module, beside the page, for the Node server
// and the Durable Object, which cannot evaluate a string. makeHost() is what
// coopMakeHost() is: the four browser names are parameters passed nothing.
fs.writeFileSync(
  new URL("./host.mjs", out),
  "export const build = " +
    JSON.stringify(stamp) +
    ";\nexport function makeHost(localStorage, document, window, navigator) {\n" +
    hostSrc +
    "\n}\n",
);
// The model files, when there are any: frontend/assets/ is copied beside the page, so
// that a dev server and Pages serve it. The build never removes a folder: it
// removes only what a previous copy put there (the files its manifest.json
// names, the manifest and CREDITS.md), so stale hashed files go and anything
// else in the folder stays. A build with no frontend/assets/ leaves no manifest there,
// so a stale copy is never served. When the target's assets/ is the source
// itself (--out at the repository's root, however it is spelt: another case,
// a link, a firmlink), nothing is removed or copied: the two are compared by
// device and inode, and by real path when the target is not there yet.
// Dotfiles (a Finder .DS_Store) are never copied.
const realOf = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return null;
  }
};
const sameAssets =
  toSt && fromSt
    ? toSt.dev === fromSt.dev && toSt.ino === fromSt.ino
    : realOf(assetsTo) !== null && realOf(assetsTo) === realOf(assetsFrom);
if (!sameAssets) {
  const was = path.join(assetsTo, "manifest.json");
  if (fs.existsSync(was)) {
    let named = [];
    try {
      const m = JSON.parse(read(was));
      named = [...Object.values(m.bodies || {}), ...Object.values(m.clips || {})].map((e) => e && e.file);
    } catch {
      /* a manifest that will not parse names nothing */
    }
    // Only a regular file directly inside the target's assets/ is ever removed:
    // a name with a slash, a backslash or a percent sign, or "." or "..", is
    // skipped, and so is anything there that is not a regular file (a folder,
    // a link), quietly.
    for (const f of [...named, "manifest.json", "CREDITS.md"]) {
      if (typeof f !== "string" || !f || /[/\\%]/.test(f) || f === "." || f === "..") continue;
      const at = path.join(assetsTo, f);
      let st = null;
      try {
        st = fs.lstatSync(at);
      } catch {
        continue;
      }
      if (st.isFile()) fs.rmSync(at);
    }
  }
  if (fromSt) {
    fs.mkdirSync(assetsTo, { recursive: true });
    for (const f of fs.readdirSync(assetsFrom))
      if (!f.startsWith(".")) fs.cpSync(path.join(assetsFrom, f), path.join(assetsTo, f), { recursive: true });
  }
}
console.log(
  "built",
  files.length,
  "files,",
  (js.length / 1024).toFixed(1),
  "KiB js" + (release ? " (release)" : "") + ", co-op build " + stamp,
);
