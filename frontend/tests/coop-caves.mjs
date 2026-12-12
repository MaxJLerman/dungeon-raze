// Two browsers must build the same cave from a seed, and the same co-op hall.
// This builds seeds 1 to 40 of the cave, seeds 1 to 10 for two (the big
// cave) and the co-op hall (a room's first world) in Node and in Chromium,
// Firefox and WebKit, and compares a checksum of each world's vertex
// positions (coopWorldSum).
// Fails only if Node throws or Chromium differs from Node. A difference in
// Firefox or WebKit, or one that will not launch, is printed as a finding.
// Run with: node frontend/build.mjs && node frontend/tests/coop-caves.mjs
// Set PLAYWRIGHT_MODULE to a full path if playwright is not resolvable from here.
import { loadHost, hostSource } from "./lib/coop.mjs";

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1),
  BIG = Array.from({ length: 10 }, (_, i) => i + 1);
let fail = false;

// Node
const host = loadHost();
const ref = {};
for (const s of SEEDS) {
  host.start({ seed: s, gate: "cave" });
  ref[s] = host.sum(host.G.world);
}
const refBig = {};
for (const s of BIG) {
  host.start({ seed: s, gate: "cave", two: true });
  if (!host.G.world.big) throw new Error("seed " + s + " for two is not the big cave");
  refBig[s] = host.sum(host.G.world);
}
host.start({ hub: true });
const refHub = host.sum(host.G.world);
console.log("node     " + SEEDS.length + " caves, " + BIG.length + " big caves and the co-op hall built");

// The same code, run inside a page. Takes the host source and the seeds.
const inPage = ({ src, seeds, big }) => {
  const h = new Function("localStorage", "document", "window", "navigator", src)();
  const out = { big: {} };
  for (const s of seeds) {
    h.start({ seed: s, gate: "cave" });
    out[s] = h.sum(h.G.world);
  }
  for (const s of big) {
    h.start({ seed: s, gate: "cave", two: true });
    out.big[s] = h.G.world.big ? h.sum(h.G.world) : "small";
  }
  h.start({ hub: true });
  out.hub = h.sum(h.G.world);
  return out;
};

const pw = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const src = hostSource();
const findings = [];
for (const name of ["chromium", "firefox", "webkit"]) {
  let br;
  try {
    br = await pw[name].launch();
    const page = await br.newPage();
    await page.goto("about:blank");
    const got = await page.evaluate(inPage, { src, seeds: SEEDS, big: BIG });
    const bad = SEEDS.filter((s) => got[s] !== ref[s]);
    const line =
      name.padEnd(8) + " " + (SEEDS.length - bad.length) + "/" + SEEDS.length + " match";
    console.log(line);
    if (bad.length) {
      const msg = name + " differs on seeds " + bad.join(", ");
      console.log("FINDING " + msg);
      findings.push(msg);
      if (name === "chromium") fail = true;
    }
    const badBig = BIG.filter((s) => got.big[s] !== refBig[s]);
    console.log(name.padEnd(8) + " " + (BIG.length - badBig.length) + "/" + BIG.length + " big caves match");
    if (badBig.length) {
      const msg = name + " differs on big caves " + badBig.join(", ");
      console.log("FINDING " + msg);
      findings.push(msg);
      if (name === "chromium") fail = true;
    }
    const hub = got.hub === refHub;
    console.log(name.padEnd(8) + " co-op hall " + (hub ? "matches" : "differs"));
    if (!hub) {
      const msg = name + " differs on the co-op hall";
      console.log("FINDING " + msg);
      findings.push(msg);
      if (name === "chromium") fail = true;
    }
  } catch (e) {
    const msg = name + " could not run: " + (e && e.message ? e.message.split("\n")[0] : e);
    console.log(name.padEnd(8) + " " + (name === "chromium" ? "FAIL " : "FINDING ") + msg);
    findings.push(msg);
    if (name === "chromium") fail = true;
  } finally {
    if (br) await br.close();
  }
}
console.log(findings.length ? findings.length + " finding(s)" : "all engines agree with Node");
if (fail) process.exitCode = 1;
