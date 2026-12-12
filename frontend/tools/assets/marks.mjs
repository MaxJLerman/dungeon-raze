// The hands' speed through a committed clip, to set hit marks by
// (docs/notes/characters.md, "Clips").
//   node frontend/tools/assets/marks.mjs <set> <clip>
// Reads only frontend/assets/ (the manifest, the clip set and the Tanker's body) with the
// game's own reader, poses the Tanker's skeleton by each frame, and prints the
// speed in m/s of hand_r and hand_l at each frame (from the frames either side;
// the first and last from their one neighbour). Needs no raw packs.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { trs, mul } from "./lib/mat.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const src = (f) => fs.readFileSync(ROOT + "src/" + f, "utf8");
const { gltfParse } = new Function(src("01_math.js") + "\n" + src("07i_gltf.js") + "\nreturn { gltfParse };")();
const [set, name] = process.argv.slice(2);
const man = JSON.parse(fs.readFileSync(ROOT + "assets/manifest.json", "utf8"));
if (!man.clips[set] || !man.clips[set].clips[name]) {
  console.error("usage: node frontend/tools/assets/marks.mjs <set> <clip>; sets and clips: " +
    Object.entries(man.clips).map(([s, c]) => s + " (" + Object.keys(c.clips).join(", ") + ")").join("; "));
  process.exit(1);
}
const read = (file) => {
  const b = fs.readFileSync(ROOT + "assets/" + file);
  return gltfParse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const body = read(man.bodies.tanker.file), clip = read(man.clips[set].file).clips[name];
const nj = body.joints.length, pelvis = body.joints.findIndex((j) => j.name === "pelvis");

// the world position of each named joint at frame f: the body's rest offsets, the clip's rotations, the pelvis moved by hip
const at = (f, names) => {
  const w = [];
  body.joints.forEach((j, i) => {
    const t = i === pelvis && clip.hip ? j.t.map((x, k) => x + clip.hip[f * 3 + k]) : j.t;
    const l = trs(t, Array.from(clip.rot.subarray((f * nj + i) * 4, (f * nj + i) * 4 + 4)));
    w[i] = j.parent < 0 ? l : mul(w[j.parent], l);
  });
  return names.map((n) => {
    const m = w[body.joints.findIndex((j) => j.name === n)];
    return [m[12], m[13], m[14]];
  });
};
const hands = Array.from({ length: clip.frames }, (_, f) => at(f, ["hand_r", "hand_l"]));
const speed = (f, k) => {
  const a = Math.max(0, f - 1), b = Math.min(clip.frames - 1, f + 1);
  if (a === b) return 0;
  const p = hands[a][k], q = hands[b][k];
  return (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * clip.fps) / (b - a);
};
console.log(`${set}/${name}: ${clip.frames} frames at ${clip.fps} fps, ${clip.dur.toFixed(4)} s, on the Tanker's body`);
console.log("frame  time    hand_r  hand_l (m/s)");
for (let f = 0; f < clip.frames; f++)
  console.log(String(f).padStart(5) + "  " + (f / clip.fps).toFixed(3) + "  " + speed(f, 0).toFixed(2).padStart(6) + "  " + speed(f, 1).toFixed(2).padStart(6));
