// The asset step (tools/assets/README.md, docs/notes/characters.md "The asset step").
//   node tools/assets/build.mjs [--raw <dir>] [--check]
// Reads the raw packs (default vendor/packs/), only the files sources.json
// lists, and writes assets/: one glTF binary per body, manifest.json and
// CREDITS.md. With --check it builds in memory, writes nothing, and exits 1
// naming each committed file that would change.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { BODIES } from "./recipes.mjs";
import { gltfDoc, glbDoc } from "./lib/gltf.mjs";
import { FINGER, houseSkeleton, rebind, rebindError, fistPose, restWorld } from "./lib/skeleton.mjs";
import { readParts, mergeBody, foldFingers, weld, boundary, simplify } from "./lib/body.mjs";
import { decode, uvBox, cut, recolour, fit, pack, webp } from "./lib/texture.mjs";
import { writeGlb } from "./lib/write.mjs";
import { mul, xform, rotOf, qangle } from "./lib/mat.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUT = ROOT + "assets/";
const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const RAW = path.resolve(args.includes("--raw") ? args[args.indexOf("--raw") + 1] : ROOT + "vendor/packs");
// The simplifier (README, "Choices"): the first pass stops at 5% of the body's
// size; UVs weigh in so the texture does not slide.
const SIMPLIFY = { error: 0.05, uvWeight: 0.5 };

const sources = JSON.parse(fs.readFileSync(ROOT + "tools/assets/sources.json", "utf8"));
const listed = new Set(sources.map((s) => s.path));
const open = (rel) => {
  if (!listed.has(rel)) throw new Error("asset step: " + rel + " is not listed in tools/assets/sources.json");
  return fs.readFileSync(path.join(RAW, rel));
};
const docs = {};
const doc = (name) => {
  if (docs[name]) return docs[name];
  const rel = sources.find((s) => path.basename(s.path) === name + ".gltf");
  if (!rel) throw new Error("asset step: no source " + name + ".gltf in sources.json");
  const dir = path.posix.dirname(rel.path);
  const d = gltfDoc(name, JSON.parse(open(rel.path)), (uri) => open(dir + "/" + uri));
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
  const key = [g.doc, g.image, box.x, box.y, box.w, box.h, hue === undefined ? "" : hue].join("|");
  if (cuts.has(key)) return cuts.get(key);
  const img = cut(await source(g), box);
  if (hue !== undefined) {
    const r = recolour(img, hue);
    say(`hue ${g.image}: cloth at ${r.peak.toFixed(0)} deg moved to ${hue}, ${(r.moved * 100).toFixed(1)}% of its pixels`);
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
    const img = await cutImage(g, box, recipe.hue && g === cloth ? recipe.hue.to : undefined);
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
  return { file, bytes, entry: { file, bytes: bytes.length, joints: body.sk.names.length, hip: +pelvis.toFixed(4), lods } };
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
const manifest = { v: 1, joints: house.names, bodies: Object.fromEntries(Object.keys(BODIES).map((n, i) => [n, made[i].entry])), clips: {} };
const packs = [...new Map(sources.map((s) => [s.pack, s])).values()];
const credits = "# Credits\n\nThe models and textures in this folder are made by `tools/assets/build.mjs` from these packs. " +
  "Each is CC0 1.0 (public domain): no credit is required, and their authors ask for one.\n\n" +
  packs.map((s) => `- ${s.pack}, ${s.licence}, ${s.from}`).join("\n") + "\n";
const out = new Map([["manifest.json", Buffer.from(JSON.stringify(manifest, null, 2) + "\n")], ["CREDITS.md", Buffer.from(credits)]]);
for (const m of made) out.set(m.file, Buffer.from(m.bytes));

for (const l of log) console.log(l);
const have = fs.existsSync(OUT) ? fs.readdirSync(OUT) : [];
const stale = have.filter((f) => !out.has(f));
if (CHECK) {
  const changed = [...out.keys()].filter((f) => !have.includes(f) || !fs.readFileSync(OUT + f).equals(out.get(f)));
  for (const f of changed) console.log("would change: assets/" + f);
  for (const f of stale) console.log("would delete: assets/" + f);
  if (changed.length || stale.length) process.exit(1);
  console.log("assets/ is up to date");
} else {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [f, b] of out) fs.writeFileSync(OUT + f, b);
  for (const f of stale) fs.rmSync(OUT + f);
  console.log("wrote assets/: " + [...out.keys()].join(", ") + (stale.length ? "; deleted " + stale.join(", ") : ""));
}
