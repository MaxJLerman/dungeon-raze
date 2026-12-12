# The asset step

Makes the game's model files in `frontend/assets/` from raw downloaded packs. Run by
hand, not by `frontend/build.mjs`; the output is committed, because CI cannot download
the packs. What it makes and how the game reads it is in
`docs/notes/characters.md`, "The asset step".

```bash
npm run assets                 # writes frontend/assets/ (and deletes a file the manifest no longer names)
npm run assets -- --check      # builds in memory; exits 1 naming each committed file that would change
npm run assets -- --raw <dir>  # reads the packs from <dir> instead of frontend/vendor/packs/
node frontend/tools/assets/marks.mjs <set> <clip>   # the hands' speed in a committed clip, frame by frame
```

A raw file that is missing stops the step with its path and a pointer to
"Filling `frontend/vendor/packs` on a fresh machine" below. Dotfiles in `frontend/assets/` (a
Finder `.DS_Store`) are not the step's: it never counts them as stale or
deletes them, `t47` ignores them and `frontend/build.mjs` does not copy them.

The raw packs are data. The step parses their JSON and copies numbers and
pixels out of their files; it never runs anything in them. It reads only files
listed in `sources.json` and stops on any other.

## Files

| File | What it does |
| --- | --- |
| `frontend/build.mjs` | The command: reads the sources, makes each body and each clip set of `recipes.mjs`, checks what it wrote and the carry, writes `frontend/assets/` or compares with it. Prints the measured numbers. |
| `recipes.mjs` | `BODIES`: what each body is made of and its budgets. `CLIPS`: each clip, its set and its source. |
| `marks.mjs` | The hands' speed through a committed clip, for setting hit marks. Reads only `frontend/assets/`. |
| `sources.json` | Every raw file read, its pack, licence and where it came from. `frontend/assets/CREDITS.md` is written from it. |
| `lib/gltf.mjs` | Reads a source `.gltf` with its `.bin`, or a `.glb` (a source, or what was written, read back), decoding `EXT_meshopt_compression`. |
| `lib/mat.mjs` | 4x4 matrices and quaternions. |
| `lib/skeleton.mjs` | The house skeleton, the rebind and its check, the stand-in's fist. |
| `lib/body.mjs` | Merging parts onto one skeleton, cutting a head or hands by joint weight, folding the fingers, welding, simplifying, counting boundary edges. |
| `lib/texture.mjs` | Decoding, cutting an image to the part its UVs use, the hue, resizing, packing an atlas, WebP. |
| `lib/clips.mjs` | The carry onto the house skeleton, the joiner, the mirror, closing a loop, and `stand`. |
| `lib/write.mjs` | The glTF binary of a body, with the quantisation, and of a clip set. |

`lib/gltf.mjs` and `lib/mat.mjs` are not in the plan's list of files: reading a
source and the matrix code are each used by three of the others.

## Choices, and why

- **Packages: `meshoptimizer` (1.3.0) and `sharp` (0.35.5), pinned.**
  meshoptimizer is the simplifier glTF tools use and is plain JavaScript and
  WebAssembly. sharp decodes the PNGs, resizes and writes WebP (libwebp).
  **glTF-Transform is not used.** It was first passed over because its writer
  (4.5.1) puts every vertex attribute in a buffer view with a `byteStride`,
  which `gltfParse` then refused. The reader now reads a stride, but the step
  keeps its own reader and writer: about 200 lines, with every byte (layout,
  key order, padding) under the step's control, which keeps it deterministic.
  That has been checked on one machine and one Node version only (macOS,
  Node 22.13.1): a second `--check` after a write exits 0 there. Another
  platform's `sharp` or libwebp may encode an image differently.
- **Positions are normalised `UNSIGNED_SHORT`, padded to 8 bytes a vertex**
  (`byteStride: 8`), over the box of every vertex in the file, one box for all
  of a file's meshes because a skin has one set of inverse bind matrices. The
  box's offset and scale go into the inverse bind matrices, since a skinned
  mesh's node transform is not applied. glTF wants every vertex attribute
  element to start on a multiple of 4 bytes: three shorts tightly packed (6
  bytes) would not, so the pad. UVs are normalised `UNSIGNED_SHORT`, joints
  `UNSIGNED_BYTE`, weights normalised `UNSIGNED_BYTE` summing to exactly 255,
  each 4 bytes an element and tightly packed. Every buffer view starts on a
  multiple of 4, so every accessor (inverse bind matrices and indices too)
  starts on a multiple of its component's size. `frontend/tests/t47-assets.mjs` checks
  these rules on the committed files.
- **Each image is cut to the part its UVs reach**, with a margin of 1/64 of the
  image, before it is resized, so the head cut from a full body gets the
  pixels of the 1024 px image and not a quarter of them. UVs past 0 to 1 (the
  eyes reach 1.215) read the image as repeating, as the sampler did, so the
  cut repeats it and every UV ends inside 0 to 1.
- **The hue moves only the cloth**: the image of the parts' material with the
  most triangles (`MI_Ranger` for the Ranger). Skin images are not given to the
  rule: its peak in them is the reddish shadow at 5 degrees, just below the
  warm band it protects (8 to 50), so it could only do harm. Measured on these
  two skins it would move under 0.01% of their pixels.
  **Judged on screen in Task 7.** The gallery's rule moved only hues within 40
  degrees of the one peak (95, the jacket's yellow-green), by one amount. The
  Ranger's second green, the trousers and sleeves at about 120 to 145 degrees
  and very dark, stayed green, and at `to: 45` the jacket read olive-gold; in
  the hall, with the helm, shield and cape over the jacket, the Tanker read as
  green. `recolour` now takes `reach` (degrees from the peak, 40 by default),
  `keep` (how much of each hue's distance from the peak it keeps, 1 by
  default) and `sat` and `light` (multipliers, 1 by default), so the defaults
  are the gallery's rule. The Tanker's recipe is `{ to: 42, reach: 55, keep:
  0.25, sat: 1.5, light: 1.25 }`: the whole cloth (47.4% of its image's pixels;
  the leather is inside the protected warm band) is drawn together onto gold,
  a little brighter and more saturated, and reads as mustard gold on the
  jacket and hood and dark olive brown on the trousers and sleeves. The pale
  grey eyebrows (the pack's hair image is grey, made to be tinted) are left
  for the stage that shows bare heads.
- **The simplifier.** The whole body (every material, every part) is welded
  and then simplified as one mesh, so the budget covers the body and a seam
  between materials is a seam, not a border. meshoptimizer keeps UV seams whole
  by itself (a vertex on a seam moves only along it), so nothing is locked.
  The first pass keeps seams and prunes small loose pieces (buckles, rivets)
  up to an error of 5% of the body's size; UVs weigh 0.5. The Ranger is about
  a hundred separate pieces and this pass stops near 3,750 triangles with no
  pruning and near 1,900 with it, so a level below that takes a second pass
  that may collapse across UV seams inside one image, never across a border
  between images (those vertices are protected). That pass leaves triangles
  spanning two UV islands, which smear the texture; the step prints how many.
- **The fist.** The palm faces (finger) x (thumb) on the left hand and the
  reverse on the right, and each finger joint bends about (its bone) x (palm),
  by 40, 55 and 35 degrees, the thumb 15, 25 and 20 (`FIST` in
  `lib/skeleton.mjs`, guesses). `fistPose` gives the posed local rotations, so
  a clip can hold the same fist.
- **WebP at quality 85, effort 6**, sharp on one thread with its cache off, so
  the same pixels give the same bytes.

- **Clip sets keep one rotation channel per joint, fingers included**, though
  the fingers hold one pose: `gltfParse` needs every channel of a clip on one
  input, and a finger held by its node's rest instead would make the file's
  nodes differ from its bind. Rotations are normalised `SHORT`, which halves
  them (under 0.01 degrees off); all of it in `FLOAT` would still fit the
  budget. The pelvis's translation is `FLOAT`. The clip writer is in
  `lib/write.mjs`, beside the body's, sharing the container code.
- **Mesh2Motion's clips are read through meshoptimizer's decoder** (the package
  already pinned for the simplifier): each compressed buffer view is decoded
  into its fallback buffer and then read as any other.
- **Loops.** Mesh2Motion's three loops stop one ordinary 1/24 s step short of
  their first key (their wrap gap of 5 to 7 degrees at the calf sits between
  the steps either side), so their recipes say `wrap: true`: they are sampled
  over that step too, 31 frames over exactly 1.0 s, and end on their first key.
  The step stops if a `wrap` clip's gap is not an ordinary step, or if it would
  still need spreading. The libraries' loops are closed, or (`idle`,
  `shield_idle`, `jog`, `sprint`, `z_idle`) have a real gap of under 1.3
  degrees, which is spread over the last six frames. The numbers are printed
  every run and in `characters.md`, "Clips".

## Filling `frontend/vendor/packs` on a fresh machine

The packs need a person to download them (itch.io), so they are not fetched by
script. Download the four Quaternius packs named in `sources.json` (Modular
Character Outfits - Fantasy, Universal Base Characters, Universal Animation
Library and Universal Animation Library 2, Standard, the free versions) from
quaternius.com, unzip each into `frontend/vendor/packs/quaternius-inbox/` under the
folder names the paths in `sources.json` use, put the three Mesh2Motion clips
it names (from github.com/Mesh2Motion/mesh2motion-app, CC0, its licence file
`LICENSE-CC0.MD`) under `frontend/vendor/packs/mesh2motion/human/animations/`, and run
`npm run assets -- --check`. On the owner's machine
`frontend/vendor/packs` is a link to the model gallery's folder:

```bash
mkdir -p vendor && ln -s ../.superpowers/model-gallery/assets frontend/vendor/packs
```
