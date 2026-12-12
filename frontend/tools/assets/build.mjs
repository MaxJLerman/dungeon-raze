// The asset step (frontend/tools/assets/README.md, docs/notes/characters.md "The asset step").
//   node frontend/tools/assets/build.mjs [--raw <dir>] [--check]
// Reads the raw packs (default frontend/vendor/packs/), only the files sources.json
// lists, and writes frontend/assets/: one glTF binary per body and per clip set,
// manifest.json and CREDITS.md. With --check it builds in memory, writes
// nothing, and exits 1 naming each committed file that would change.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { BODIES, CLIPS } from "./recipes.mjs";
import { gltfDoc, glbDoc } from "./lib/gltf.mjs";
import { FINGER, houseSkeleton, rebind, rebindError, fistPose, restWorld } from "./lib/skeleton.mjs";
import { readParts, mergeBody, foldFingers, weld, boundary, simplify } from "./lib/body.mjs";
import { decode, uvBox, cut, recolour, fit, pack, webp } from "./lib/texture.mjs";
import { writeGlb, writeClips } from "./lib/write.mjs";
import { mul, xform, rotOf, qangle, qmul, qconj, qrot, sub } from "./lib/mat.mjs";
import { FPS, sourceRig, houseRig, carry, join, mirror, closeLoop, stand } from "./lib/clips.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUT = ROOT + "assets/";
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const rawAt = args.indexOf("--raw");
if (rawAt >= 0 && (!args[rawAt + 1] || args[rawAt + 1].startsWith("--"))) {
  console.error("asset step: --raw needs a folder: node frontend/tools/assets/build.mjs --raw <dir> (frontend/tools/assets/README.md)");
  process.exit(2);
}
const RAW = path.resolve(rawAt >= 0 ? args[rawAt + 1] : ROOT + "vendor/packs");
// The simplifier (README, "Choices"): the first pass stops at 5% of the body's
// size; UVs weigh in so the texture does not slide.
const SIMPLIFY = { error: 0.05, uvWeight: 0.5 };

const sources = JSON.parse(fs.readFileSync(ROOT + "tools/assets/sources.json", "utf8"));
const listed = new Set(sources.map((s) => s.path));
const open = (rel) => {
  if (!listed.has(rel)) throw new Error("asset step: " + rel + " is not listed in frontend/tools/assets/sources.json");
  const at = path.join(RAW, rel);
  if (!fs.existsSync(at))
    throw new Error("asset step: " + at + " is missing: download the raw packs as frontend/tools/assets/README.md says, or pass --raw <dir>");
  return fs.readFileSync(at);
};
const docs = {};
// a source by its file name without the extension: a .gltf (with its .bin) or a .glb
const doc = (name) => {
  if (docs[name]) return docs[name];
  const rel = sources.find((s) => path.basename(s.path) === name + ".gltf" || path.basename(s.path) === name + ".glb");
  if (!rel) throw new Error("asset step: no source " + name + ".gltf or .glb in sources.json");
  const dir = path.posix.dirname(rel.path);
  const d = rel.path.endsWith(".glb") ? glbDoc(name, open(rel.path)) : gltfDoc(name, JSON.parse(open(rel.path)), (uri) => open(dir + "/" + uri));
  d.dir = dir;
  return (docs[name] = d);
};

const log = [];
const say = (s) => log.push(s);

const house = houseSkeleton(doc("Male_Ranger"));

// Step 4's check, run every time: the rebind moves no vertex and leaves every
// joint on the house orientation.
for (const name of [...new Set(Object.values(BODIES).flatMap((r) => [...(r.parts || []), r.head, r.hands]).filter(Boolean))]) {
  const d = doc(name), rb = rebind(d, house), e = rebindError(readParts(d), rb, house);
  const worst = (keep) => e.before.find(([n]) => keep(n)) || ["-", 0];
  const off = [(n) => /^thumb/.test(n), (n) => FINGER.test(n) && !/^thumb/.test(n), (n) => !FINGER.test(n)].map(worst);
  say(`rebind ${name}: vertices move at most ${(e.move * 1000).toExponential(1)} mm, joints ${e.turn.toExponential(1)} deg off the house; ` +
    `before, the most off: ${off.map(([n, a]) => n + " " + a.toFixed(2)).join(", ")} deg`);
  if (e.move > 1e-4 || e.turn > 0.01) throw new Error("asset step: the rebind of " + name + " is off");
}

const decoded = new Map(), cuts = new Map(); // each source image decoded once, each cut made once
const source = async (g) => {
  const key = g.doc + "/" + g.image;
  if (!decoded.has(key)) decoded.set(key, await decode(open(doc(g.doc).dir + "/" + g.image)));
  return decoded.get(key);
};
async function cutImage(g, box, hue) {
  const key = [g.doc, g.image, box.x, box.y, box.w, box.h, hue === undefined ? "" : JSON.stringify(hue)].join("|");
  if (cuts.has(key)) return cuts.get(key);
  const img = cut(await source(g), box);
  if (hue !== undefined) {
    const r = recolour(img, hue.to, hue.reach, hue.keep, hue.sat, hue.light);
    say(`hue ${g.image}: cloth at ${r.peak.toFixed(0)} deg moved to ${hue.to}, ${(r.moved * 100).toFixed(1)}% of its pixels`);
  }
  cuts.set(key, img);
  return img;
}

async function makeBody(name) {
  const { like, ...own } = BODIES[name], recipe = like ? { ...BODIES[like], ...own } : own;
  const body = mergeBody(recipe, Object.fromEntries([...recipe.parts, recipe.head, recipe.hands].filter(Boolean).map((n) => [n, doc(n)])), house);
  if (recipe.joints === "nofingers") foldFingers(body, fistPose(body.sk));
  const tris = (gs) => gs.reduce((s, g) => s + g.index.length / 3, 0);

  // images: each cut to what its UVs reach, the UVs moved onto the cut
  const partDocs = new Set(recipe.parts);
  const cloth = body.groups.filter((g) => partDocs.has(g.doc)).sort((a, b) => b.index.length - a.index.length)[0];
  const fitted = [];
  for (const g of body.groups) {
    const src = await source(g), box = uvBox(g.verts.flatMap((v) => v.uv), src.w, src.h);
    const img = await cutImage(g, box, recipe.hue && g === cloth ? recipe.hue : undefined);
    for (const v of g.verts) v.uv = [(v.uv[0] * src.w - box.x) / box.w, (v.uv[1] * src.h - box.y) / box.h];
    fitted.push(await fit(img, recipe.tex));
  }
  // with an atlas the groups stay apart until simplified, so no collapse crosses from one image to another
  let materials, pics;
  if (recipe.atlas) {
    const { img, at } = pack(fitted);
    body.groups.forEach((g, i) => {
      for (const v of g.verts) v.uv = [(at[i].x + v.uv[0] * at[i].w) / img.w, (at[i].y + v.uv[1] * at[i].h) / img.h];
      g.mi = 0;
    });
    materials = [{ name: "atlas", image: 0 }];
    pics = [await webp(img)];
    say(`${name}: atlas ${img.w} x ${img.h} of ${fitted.map((c) => c.w + "x" + c.h).join(", ")}`);
  } else {
    body.groups.forEach((g, i) => (g.mi = i));
    materials = body.groups.map((g, i) => ({ name: g.material, image: i }));
    pics = await Promise.all(fitted.map(webp));
    say(`${name}: images ${body.groups.map((g, i) => g.material + " " + fitted[i].w + "x" + fitted[i].h).join(", ")}`);
  }

  weld(body);
  const before = boundary(body.groups);
  const meshes = [], lods = {};
  for (const [lod, budget] of Object.entries(recipe.lods)) {
    const s = await simplify(body.groups, budget, SIMPLIFY);
    const after = boundary(s.groups, before.verts);
    say(`${name} ${lod}: ${tris(body.groups)} -> ${s.tris} triangles (budget ${budget}), error ${s.err.toFixed(4)} in ${s.passes} pass(es), ` +
      `${s.smeared} spanning UV islands, ${s.mixed} across materials dropped; boundary edges ${before.edges} -> ${after.edges}, ${after.fresh} new`);
    lods[lod] = s.tris;
    if (recipe.atlas) {
      const one = { name: lod, material: 0, verts: [], index: [] };
      for (const g of s.groups) one.index.push(...g.index.map((i) => i + one.verts.length)), one.verts.push(...g.verts);
      meshes.push(one);
    } else for (const g of s.groups) meshes.push({ name: lod + ":" + g.material, material: g.mi, verts: g.verts, index: g.index });
  }
  const { bytes, step } = writeGlb({ sk: body.sk, meshes, materials, images: pics });
  const err = quantError(bytes, meshes, house);
  const pelvis = body.sk.bind[body.sk.names.indexOf("pelvis")].t[1];
  say(`${name}: ${bytes.length} bytes; positions within ${(err.worst * 1000).toFixed(4)} mm of the source after quantising ` +
    `(step ${step.map((x) => (x * 1000).toFixed(4)).join(" ")} mm); box ${err.lo.map((x) => x.toFixed(3)).join(" ")} to ` +
    `${err.hi.map((x) => x.toFixed(3)).join(" ")} m; joints within ${err.turn.toExponential(1)} deg of the house; hip ${pelvis.toFixed(4)} m` + (body.handsFromParts ? "; hands from the outfit" : ""));
  if (err.worst > Math.hypot(...step)) throw new Error("asset step: " + name + " moved more than a quantisation step");
  if (err.turn > 0.01) throw new Error("asset step: " + name + " has a joint off the house orientation");
  const file = name + "." + crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8) + ".glb";
  return { file, bytes, sk: body.sk, entry: { file, bytes: bytes.length, joints: body.sk.names.length, hip: +pelvis.toFixed(4), lods } };
}

// The written file read back: each vertex skinned at rest with the file's own
// nodes and inverse bind matrices, against the position it was given; and each
// joint's rest rotation from the file's nodes against the house's.
function quantError(bytes, meshes, house) {
  const d = glbDoc("out", bytes), j = d.json;
  const sk = { parent: j.skins[0].joints.map(() => -1), local: [] };
  j.skins[0].joints.forEach((n, h) => {
    sk.local[h] = { t: j.nodes[n].translation, r: j.nodes[n].rotation };
    (j.nodes[n].children || []).forEach((c) => (sk.parent[c] = h));
  });
  const ibm = d.acc(j.skins[0].inverseBindMatrices).data;
  const world = restWorld(sk), skin = world.map((m, h) => mul(m, ibm.subarray(h * 16, h * 16 + 16)));
  let worst = 0, turn = 0;
  j.skins[0].joints.forEach((n, h) => (turn = Math.max(turn, qangle(rotOf(world[h]), house.bindWorld[house.names.indexOf(j.nodes[n].name)].r))));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], o = [0, 0, 0];
  j.meshes.forEach((m, mi) => {
    const a = m.primitives[0].attributes, P = d.acc(a.POSITION).data, J = d.acc(a.JOINTS_0).data, W = d.acc(a.WEIGHTS_0).data;
    meshes[mi].verts.forEach((v, i) => {
      const q = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        if (!W[i * 4 + k]) continue;
        xform(skin[J[i * 4 + k]], P[i * 3], P[i * 3 + 1], P[i * 3 + 2], o, 0);
        for (let c = 0; c < 3; c++) q[c] += W[i * 4 + k] * o[c];
      }
      worst = Math.max(worst, Math.hypot(q[0] - v.p[0], q[1] - v.p[1], q[2] - v.p[2]));
      for (let c = 0; c < 3; c++) (lo[c] = Math.min(lo[c], q[c])), (hi[c] = Math.max(hi[c], q[c]));
    });
  });
  return { worst, turn, lo, hi };
}

const made = [];
for (const name of Object.keys(BODIES)) made.push(await makeBody(name));

// ---- clips, carried onto the Tanker's skeleton (docs/notes/characters.md, "Clips") ----
const tankerSk = made[Object.keys(BODIES).indexOf("tanker")].sk;
const target = houseRig(house, tankerSk, fistPose(tankerSk));
const rigs = {};
const rig = (name) => (rigs[name] ||= sourceRig(doc(name)));

// Step 4's check, run every time: a made-up clip holding each source in its own
// bind pose (from its inverse bind matrices) carries to the house bind pose. Left
// without the bind correction, the same clip is off by the sources' differences.
const CHECKED = [...new Set([...CLIPS.flatMap((c) => c.parts.map((p) => p.file)), "Female_Ranger"])];
for (const name of CHECKED) {
  const r = rig(name);
  r.clips.set("(bind)", {
    dur: 0,
    at: () => r.bind.map((b, i) => {
      const p = r.parent[i];
      if (p < 0) return { r: b.r, t: b.t };
      return { r: qmul(qconj(r.bind[p].r), b.r), t: qrot(qconj(r.bind[p].r), sub(b.t, r.bind[p].t)) };
    }),
  });
  // the worst joint's local rotation against the house's bind, and its world rotation
  const off = (c) => {
    const local = ["-", 0], world = ["-", 0], W = [];
    target.names.forEach((n, h) => {
      const q = Array.from(c.rot.subarray(h * 4, h * 4 + 4)), p = target.parent[h];
      W[h] = p < 0 ? q : qmul(W[p], q);
      if (FINGER.test(n)) return; // fingers hold the fist, whatever the source
      const a = qangle(q, target.local[h].r), b = qangle(W[h], target.bindWorld[h].r);
      if (a > local[1]) (local[0] = n), (local[1] = a);
      if (b > world[1]) (world[0] = n), (world[1] = b);
    });
    return { local, world };
  };
  const right = carry(r, "(bind)", target), ok = off(right), wrong = off(carry(r, "(bind)", target, { bind: false }));
  const travel = Math.hypot(...sub(Array.from(right.hip), target.local[target.pelvis].t));
  r.clips.delete("(bind)");
  const deg = (w, d) => (d ? w[1].toFixed(2) : w[1].toExponential(1)) + " deg (" + w[0] + ")";
  say(`carry ${name}: its bind pose lands within ${deg(ok.local)} of the house's locally, ${deg(ok.world)} in the world, the pelvis within ` +
    `${(travel * 1000).toExponential(1)} mm; without the bind correction, ${deg(wrong.local, 1)} locally, ${deg(wrong.world, 1)} in the world; hip ${r.hip.toFixed(4)} m`);
  if (ok.local[1] > 0.01 || ok.world[1] > 0.01 || travel > 1e-6) throw new Error("asset step: the carry of " + name + "'s bind pose is off");
}

const clipSets = {};
for (const c of CLIPS) {
  let clip;
  if (c.made === "stand") clip = stand(target);
  else {
    if (c.wrap && (!c.loop || c.parts.length !== 1)) throw new Error("asset step: " + c.name + " wraps but is not a loop of one part");
    const parts = c.parts.map((p) => {
      const r = rig(p.file);
      if (c.wrap) {
        // the last key must be one ordinary step before the first comes again
        const src = r.clips.get(p.clip), w = src.wrapGap(src.dur + src.step);
        say(`clip ${c.set}/${c.name}: wraps, ${p.clip} sampled over ${src.dur.toFixed(4)} s and one ${src.step.toFixed(4)} s step more`);
        if (w.ratio > 1) throw new Error("asset step: " + c.name + " is marked wrap, but " + w.what + " is not one ordinary step");
      }
      return carry(r, p.clip, target, { from: p.from, to: p.to, wrap: !!c.wrap });
    });
    clip = parts.length > 1 ? join(parts) : parts[0];
    if (clip.seams) say(`clip ${c.set}/${c.name}: parts joined ${clip.seams.slice(1).map((k) => (k ? "on a shared frame" : "a frame apart")).join(", ")}`);
  }
  if (c.mirror) clip = mirror(clip, target);
  if (c.loop) {
    const g = closeLoop(clip, target.names.length);
    say(`clip ${c.set}/${c.name}: loop closed, its last frame was ${g.turn.toFixed(3)} deg${g.turn >= 0.001 ? " (" + target.names[g.worst] + ")" : ""} ` +
      `(${g.comp.toExponential(1)} in a component) and ${(g.move * 1000).toFixed(2)} mm from its first, spread over ${g.over} frames`);
    if (c.wrap && (g.comp > 1e-3 || g.move > 1e-3)) throw new Error("asset step: " + c.name + " wraps but still needed spreading to close");
  }
  (clipSets[c.set] ||= []).push({ name: c.name, loop: !!c.loop, ...clip });
}
const madeClips = Object.entries(clipSets).map(([set, clips]) => {
  const bytes = writeClips(tankerSk, clips);
  const file = set + "." + crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8) + ".glb";
  const dur = clips.reduce((s, c) => s + (c.frames - 1) / FPS, 0);
  say(`${set}: ${bytes.length} bytes, ${clips.length} clips, ${dur.toFixed(2)} s`);
  return { set, file, bytes, entry: { file, bytes: bytes.length, hip: +target.hip.toFixed(4),
    clips: Object.fromEntries(clips.map((c) => [c.name, { dur: +((c.frames - 1) / FPS).toFixed(4), frames: c.frames, loop: c.loop }])) } };
});

const manifest = { v: 1, joints: house.names, bodies: Object.fromEntries(Object.keys(BODIES).map((n, i) => [n, made[i].entry])),
  clips: Object.fromEntries(madeClips.map((m) => [m.set, m.entry])) };
const packs = [...new Map(sources.map((s) => [s.pack, s])).values()];
const credits = "# Credits\n\nThe models and textures in this folder are made by `frontend/tools/assets/build.mjs` from these packs. " +
  "Each is CC0 1.0 (public domain): no credit is required, and their authors ask for one.\n\n" +
  packs.map((s) => `- ${s.pack}, ${s.licence}, ${s.from}`).join("\n") + "\n";
const out = new Map([["manifest.json", Buffer.from(JSON.stringify(manifest, null, 2) + "\n")], ["CREDITS.md", Buffer.from(credits)]]);
for (const m of [...made, ...madeClips]) out.set(m.file, Buffer.from(m.bytes));

for (const l of log) console.log(l);
// dotfiles (a Finder .DS_Store, git-ignored) are not the step's: never stale, never deleted
const have = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter((f) => !f.startsWith(".")) : [];
const stale = have.filter((f) => !out.has(f));
if (CHECK) {
  const changed = [...out.keys()].filter((f) => !have.includes(f) || !fs.readFileSync(OUT + f).equals(out.get(f)));
  for (const f of changed) console.log("would change: frontend/assets/" + f);
  for (const f of stale) console.log("would delete: frontend/assets/" + f);
  if (changed.length || stale.length) process.exit(1);
  console.log("frontend/assets/ is up to date");
} else {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [f, b] of out) fs.writeFileSync(OUT + f, b);
  for (const f of stale) fs.rmSync(OUT + f);
  console.log("wrote frontend/assets/: " + [...out.keys()].join(", ") + (stale.length ? "; deleted " + stale.join(", ") : ""));
}
