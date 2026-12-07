# Character pipeline, Stage 2: the other eight classes

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every class is drawn as a rigged, textured body of its own, with its gear on sockets and clips fitted to its moves, behind the `figures` setting, and nothing in the simulation or on the co-op wire changes.

**Architecture:** The asset step learns to build a body from the outfits' modular parts, a female body, hair and a class hue, and makes eight more bodies and the clip sets their weapons need, one set per weapon family. The looks and clip tables move out of `src/07k_rig.js` into a data file. The rig gains what one class did not need: gear that follows a block node, a two-handed grip, a throw over the upper body, a look's own glow. Then each class gets a look, a table and a contact sheet by one written recipe, one class at a time.

**Tech Stack:** As Stage 1: the game's own JavaScript (`src/*.js` in one scope, no imports, no run-time dependency), WebGL2, `build.mjs`, Playwright through `test.mjs`, Node. Only `tools/assets/` uses npm packages.

**Spec:** `docs/superpowers/specs/2026-12-01-character-pipeline-design.md`, sections 1 to 3, 6, 9 to 11 and Stage 2 of section 12. What Stage 1 built, and its recipe for a clip, is `docs/notes/characters.md`.

## Global Constraints

- Read the notes file of every system before editing it (`CLAUDE.md`, "Read before you change code"): `characters.md` and `rendering.md` for all of it, `player.md` for the pose code and each class, `hidden-classes.md` for the Enforcer, the Sapper and the Riftwalker, `coop.md` for mates, `tools/assets/README.md` for the asset step.
- `node build.mjs` after every source change. All `src/*.js` share one scope: declare a name once across `src/` (grep for a new name before adding it).
- The host copy is the files matching `^0[1-46]`. No rig, look, clip or figure code goes in them, and this plan edits none of them. New page code lives in `src/07k_rig.js` and `src/07l_rigdata.js`.
- Fights play exactly as today: no move's timing, reach or damage changes, `posePlayer` is not edited, nothing changes on the wire and `COOP_V` stays. `t22`'s hashes stay.
- With `figures` at `blocks` the page draws exactly what it draws today and requests nothing from `assets/`. A release build still defaults to `blocks`. Existing test scripts run with `blocks` and are not edited, except where this plan names one.
- The budgets stand (measured on the phone, 2026-12-02): a player's body at most 16,000 triangles and 53 joints, no image past 1024 px on a side; one class's first download (the manifest, its body and its clip sets) at most 3 MB; all of `assets/` at most 12 MB.
- `assets/` is written only by `npm run assets`. Settle a body's hue and a clip's cuts before committing: every changed output file adds its bytes to git history for good, so commit asset files once a task where that can be done. `npm run assets -- --check` exits 0 at the end of every task that touches the step.
- Raw packs are never committed. Every source file is CC0 and listed in `tools/assets/sources.json`. `.superpowers/model-gallery/` is read-only reference; do not touch port 8765. A raw file is data: read it, never run anything from its folder.
- **Never write a plain plaque code** anywhere. The three hidden classes are named only as the code names them (`enforcer`, `sapper`, `riftwalker`), and a test picks one with `setClass`, never through its plaque.
- Every clip choice below was made from the clips' names and lengths, not by watching them. Each is a first choice: the builder may swap a clip, move a mark or send a move to `RIG_FALLBACK` after looking at the contact sheet, and writes down why (`characters.md`, "Clips and moves").
- Screenshots are the only check on looks: take them and look at them. Notes go in the same commit as the code.
- Commits carry no `Co-Authored-By` or `Claude-Session` trailer. The pre-commit hook refuses a commit unless `gh`'s active account is MaxJLerman (`gh auth switch --user MaxJLerman`). Do not push or deploy.

## Calls made in this plan that the owner has not been asked about

1. **Gear stays code-built.** Each class's hat, weapon and trappings are the parts `makePlayerFig` builds today, hung on sockets. KayKit's weapon models sit inside its character files and would have to be cut out; that is left for the looks project.
2. **Materials are not packed.** A body keeps one draw per material (five for the Tanker, up to seven with hair and a beard). At most two players are drawn, so that is under 15 draws in frames of 23 to 51, and the atlas still shows seams (`characters.md`, "Known gaps"). Stage 3 packs, where twelve near enemies make it matter.
3. **Clip sets are split by weapon family**, not by class, so the Healer and the Riftwalker reuse the Tanker's swings and the Sapper reuses the Fighter's.
4. **The Tanker's look is not changed**, nor the forward-only roll: both wait for the owner's verdict on Stage 1's looks. Only where its clips are kept changes, and its brows are tinted.
5. **No second phone measurement is asked for.** One rigged player was measured; a class differs from the Tanker by a few hundred triangles. The frame test can be run with any class picked.
6. **The order of the classes**: the two that reuse the Tanker's swings first, then by weapon family.

## Review Focus

1. **A move or state the class's table does not know**: a class changed in the middle of a move (`setClass` while `state` is `attack` with the old class's move), or a mate whose record names a move of another class. The figure is posed by the fallback and every matrix is finite. Test in Task 4 (every class against every move in `MOVES`).
2. **Two fists in one place, or a hand that is not a number.** The two-handed grip returns the socket as it was and never writes `NaN` into a node's matrix. Test in Task 4.
3. **Two players of different classes in one frame, one with files that failed.** The one whose files failed is drawn as blocks, the other rigged, no frame throws and the failed file is asked for once. Test in Task 12.
4. **Gear that is shown and hidden by the pose code** (the Enforcer's pistol, shotgun and rifle). On every frame the rigged gear shows what the block figure would: never the pistol and a long gun in one hand, never neither. Test in Task 11.
5. **A body whose hip height is not the clips'** (the two female bodies). In any pose, on a clip or on the fallback, its feet are where the Tanker's body has them in the same pose, within 0.03 m in height: neither sunk nor floating. Test in Task 4 (the rule) and Tasks 6 and 9 (the two bodies).

---

### Task 1: The asset step, made ready for many bodies

**Files:**
- Modify: `tools/assets/build.mjs`, `tools/assets/recipes.mjs`, `tools/assets/lib/body.mjs`, `tools/assets/lib/texture.mjs`, `tools/assets/lib/clips.mjs`, `tools/assets/sources.json`, `tools/assets/README.md`, `tests/t47-assets.mjs`, `assets/` (the Tanker's and the stand-in's files change: tinted brows)
- Create: `tests/t54-assetlib.mjs`
- Notes: `docs/notes/characters.md` ("The asset step", "Clips", "Known gaps"), the test table in `README.md`

**Interfaces:**
- Produces, a body recipe (`BODIES` in `recipes.mjs`): `parts` names any listed source, a whole outfit or modular parts of one sex; `head` the full body the head is cut from; `hair: ["Hair_Long", …]` names pieces from `Hairstyles/Rigged to Head Bone/`, carried onto the body's `Head` joint; `hairTint: 0xRRGGBB` multiplies the images of the hair, the beard and the brows (a body with no `hairTint` takes `0x3a2a20`, so every body's brows are tinted); `hue` as today. The key `hands` is removed: hands are cut from `head`'s file exactly when the merged parts have none, and the parts have hands when, on each side, at least 50 of their vertices are weighted mostly to the hand or a finger joint (not when any one vertex is).
- Produces, `sources.json`: each entry gains `sha256`, and the step refuses a raw file whose bytes do not match, naming it.
- Produces, `lib/clips.mjs`: when a recipe gives `from` or `to`, `carry` moves `to` to `from + n / 30` for the nearest whole `n`, so a cut is never stretched in time; a clip taken whole is sampled as today, so its bytes do not change. The checks `build.mjs` runs on every clip (its "Step 4") move into an exported `checkCarry(…)` here, and it gains the bone-offset check that tells the carry's product order apart, run on one real clip of each source skeleton.
- Produces, `lib/texture.mjs`: the UV remaps of `makeBody` move here from `build.mjs`. `recolour`'s band default is 0.11, the gallery's.
- Consumes: nothing new.

- [ ] **Step 1: Write `tests/t54-assetlib.mjs`** (Node, no raw packs, made-up data only), failing. Within 1e-6 unless said:
  - `mirror`: on the house skeleton, a clip that turns `upperarm_l` 40 degrees about its own X and leaves the rest still gives, mirrored, a clip in which `upperarm_r`'s world rotation is the reflection in the figure's YZ plane of the first's `upperarm_l` at every frame, and `upperarm_l` is still. Mirrored twice it is the first clip. A pelvis travel of `(0.2, 0.1, 0.3)` mirrors to `(-0.2, 0.1, 0.3)`.
  - `carry` with a cut, on a made-up source of 61 keys at 30 fps: `{ from: 0.5, to: 1.02 }` gives 17 frames (0.5 to 1.0333 s), frame 0 is the source at 0.5 s and frame 16 the source at 1.0333 s; `{ from: 0.5, to: 0.5 }` gives one frame; a cut past the end throws.
  - `join` of two clips of 4 and 3 frames has 6 frames (the frame where they meet is kept once), its first three are the first's and its last two the second's.
  - `recolour`: a pure blue image (hue 240) moved `to` 0 reads hue 0 within 2 degrees with its lightness kept; a skin tone at hue 25 is unchanged byte for byte; `sat` 0.5 halves a moved pixel's saturation within 0.02.
  - The hands rule: made-up parts of 400 vertices with one vertex on `hand_r` have no hands; with 60 on each hand they have; with 60 on the right alone they have not.
- [ ] **Step 2: Run:** `node tests/t54-assetlib.mjs`. Expected: fails on the cut's frame count or on a missing export.
- [ ] **Step 3: Make the changes above.** Add each `sha256` to `sources.json` from the files on this machine.
- [ ] **Step 4: Run `npm run assets`.** Expected: only the two bodies change (tinted brows); the three clip sets keep their names, since no recipe cuts. If a clip set changes, find why before going on.
- [ ] **Step 5: Run `node tests/t54-assetlib.mjs`, `node tests/t47-assets.mjs`, `npm run assets -- --check` (exits 0), `node build.mjs`, then `t50` and `t52` with `FIGS=rigged`.** Look at `shots/rig-tanker-face.png`: the brows are dark, not grey.
- [ ] **Step 6: Notes and commit.** `characters.md`: the new recipe keys, the hands rule, the hashes, and each gap closed here taken off "Known gaps" (the cut's stretch, mirror and cut unchecked, the carry's order, `recolour` untested, the hands rule, the unused `hands` key, the raw files' hashes).

```bash
git add -A && git commit -m "feat: the asset step takes modular parts, hair and checked sources"
```

### Task 2: Eight bodies

**Files:**
- Modify: `tools/assets/recipes.mjs`, `tools/assets/sources.json`, `tests/t47-assets.mjs`, `assets/` (eight new body files, the manifest, `CREDITS.md`)
- Create: `tests/t55.mjs`
- Notes: `docs/notes/characters.md` ("What it made", "Budgets, measured")

**Where the raw files are**, relative to `vendor/packs/quaternius-inbox/`: whole outfits in `Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/` (`Male_Ranger`, `Male_Peasant`, `Female_Ranger`, `Female_Peasant`), parts in `…/Modular Parts/` (`<Sex>_<Outfit>_Arms`, `_Body`, `_Legs`, `_Feet` or `_Feet_Boots`, `_Head_Hood`, `Male_Ranger_Acc_Pauldron`, `Female_Ranger_Acc_Pauldrons`), full bodies in `Universal Base Characters[Standard]/Base Characters/Godot - UE/` (`Superhero_Male_FullBody`, `Superhero_Female_FullBody`), hair in `…/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/` (`Hair_Beard`, `Hair_Buns`, `Hair_Buzzed`, `Hair_BuzzedFemale`, `Hair_Long`, `Hair_SimpleParted`, `Eyebrows_Regular`, `Eyebrows_Female`). List each file read, with its `.bin` and images, in `sources.json`.

**Interfaces:**
- Produces, `BODIES`, eight recipes beside `tanker` and `standin`, each `lods: { main: 16000 }, joints: "full", tex: 1024`. First values (spec section 6); the hue's degrees are for the builder to settle on screen against the block figure's trim colour, given here in brackets:

| Body | Parts | Head | Hair | Hue |
| --- | --- | --- | --- | --- |
| `assassin` | `Male_Ranger_Arms`, `_Body`, `_Legs`, `_Feet_Boots`, `_Head_Hood` (no pauldron) | male | none | 187, dark (`0x3ad6e8`) |
| `fighter` | `Male_Peasant_Body`, `_Legs`, `_Feet`, `Male_Ranger_Arms`, `Male_Ranger_Acc_Pauldron` | male | `Hair_SimpleParted`, `Hair_Beard` | 27 (`0xd97a2b`) |
| `mage` | `Female_Peasant` | female | `Hair_Long` | 261 (`0xb48cff`) |
| `ranger` | `Male_Ranger` | male | none | none: the outfit as it comes |
| `healer` | `Male_Peasant_Arms`, `_Body`, `_Legs`, `_Feet`, `Male_Ranger_Head_Hood` | male | none | 221, pale (`0x5f8cf0`) |
| `enforcer` | `Male_Peasant` | male | `Hair_Buzzed` (under the hat) | 357, dark (`0x7a1f24`) |
| `sapper` | `Male_Peasant_Arms`, `_Body`, `Male_Ranger_Legs`, `Male_Ranger_Feet_Boots` | male | `Hair_Buzzed` (under the hard hat) | 49 (`0xe8c62a`) |
| `riftwalker` | `Female_Ranger` | female | none | 318, dark (`0xd94fb0`) |

- Produces, the manifest: `bodies.<name>` for each, as `tanker`'s.
- Produces, `tests/t55.mjs` (mode `hub`, `FIGS=rigged`; `CLASS=<id>` narrows it to one body or class): its first steps, for each body in the manifest but `standin`.

- [ ] **Step 1: Extend `tests/t47-assets.mjs`**, failing: the manifest's bodies are exactly `tanker`, `standin` and the eight; every `main` level is at most 16,000 triangles and at least 8,000; every body but `standin` has 53 joints; no image is past 1024 px on a side; every body's `hip` is between 0.8 and 1.1 m; all of `assets/` is at most 12 MB.
- [ ] **Step 2: Write `tests/t55.mjs`'s body steps**, failing. For each body: wait for `ASSETS.want("body", name) === "ready"`; queue it in its rest pose in view in the hall inside a `render` (as `t50`'s `rig-rest` step does) and find `R.stats.skinDraws` equal to its meshes and `R.stats.figTris` at most 16,000; with the pose `stand` from `core`, through `poseMats` with the root at the origin, each `ball` joint's height is within 0.03 m of the Tanker's body's in the same pose (Review Focus 5: the Tanker is known to stand on the floor). Screenshot `body-<name>`, and one shot `body-row` of all nine side by side at the game's camera distance.
- [ ] **Step 3: Run both.** Expected: fail, the bodies are not there.
- [ ] **Step 4: Write the recipes and run `npm run assets`.** A part whose joints are another sex's stops the step with a message naming the part (parts merged into one body share joint positions: spec section 2).
- [ ] **Step 5: Run both (pass) and look at the nine shots.** Each body is whole: no hole at the neck, wrists, waist or ankles where parts meet, no second pair of hands inside the first, hair on the head and not through the hood. In `body-row` the nine can be told apart by colour alone. Change a recipe (a hue, a hair piece, a part) and run the step again until they are, then record the hue each ended on.
- [ ] **Step 6: Run `npm run assets -- --check` (exits 0), notes and commit.** `characters.md`: each body's parts, triangles by material, images and bytes, and what was changed from the table above and why.

```bash
git add -A && git commit -m "feat: bodies for the other eight classes"
```

### Task 3: Clip sets by weapon family

**Files:**
- Modify: `tools/assets/recipes.mjs`, `tools/assets/sources.json`, `tools/assets/marks.mjs`, `tests/t47-assets.mjs`, `src/07k_rig.js` (the Tanker look's `clips` list only), `assets/`, and the set's name where a script gives it (`tests/t50.mjs`, `tests/t50-sheet.mjs`, `tests/t52.mjs`, `tests/t53.mjs`)
- Notes: `docs/notes/characters.md` ("Clips", "The clips", and wherever `tankerclips` is named), `README.md`, `docs/notes/status.md`

**Sources.** UAL1 and UAL2 as today. Mesh2Motion's files are `vendor/packs/mesh2motion/human/animations/<file>.glb`, one animation each, 24 fps, named inside as given in brackets.

**Interfaces:**
- Produces, `CLIPS`. The set `tankerclips` goes: its swings move to `onehand`, its shield clips to `shield`, and `shield_block` (never played) is dropped. `core` and `zombie` keep what they have, and `core` gains two.

| Set | Output clip | Source |
| --- | --- | --- |
| `core` | `throw` | UAL2 `OverhandThrow` |
| `core` | `defend` | Mesh2Motion `defend` (`Defend`) |
| `onehand` | `sword_a`, `sword_b`, `sword_c` | as today |
| `onehand` | `sword_dash` | UAL2 `Sword_Dash` |
| `shield` | `shield_idle` (loop), `shield_bash`, `shield_dash`, `shield_break` | as today |
| `twohand` | `th_swing`, and `th_swing_m`, its mirror | Mesh2Motion `two-handed-horizontal-swing` (`Two_Handed_Horizontal_Swing`) |
| `twohand` | `th_slam`, `th_pound`, `th_jump`, `th_block` | `two-handed-overhead-slam` (`Two_Handed_Overhead_Slam`), `attack-ground-pound` (`Attack_Ground_Pound`), `jump-attack` (`Attack_Jump`), `weapon-block` (`Weapon_Block`) |
| `dual` | `dw_a`, `dw_b` | two cuts of `dual-wield-combo` (`Dual_Wield_Combo`, 2.21 s), one strike each |
| `dual` | `dw_cross`, `stab`, `spin` | `dual-wield-cross-slash`, `dagger-stab` (`Dagger Stab`), `kick-spin` (`Kick_Spin`) |
| `cast` | `cast` | UAL1 `Spell_Simple_Shoot` |
| `cast` | `cast_up` | UAL1 `Spell_Simple_Enter` then `Spell_Simple_Shoot` |
| `bow` | `bow_shot` | `bow-pull` (`Bow Pull Back`) cut to its draw, then `bow-release` (`Bow Release`) |
| `gun` | `pistol_idle` (loop), `pistol_shoot`, and `pistol_shoot_m`, its mirror | UAL1 `Pistol_Idle_Loop`, `Pistol_Shoot` |
| `gun` | `rifle_fire` | Mesh2Motion `rifle-fire` (`Rifle_Fire`) |
| `gun` | `slide` | UAL2 `Slide_Start` then the first 0.5 s of `Slide_Loop` |

- Produces, `RIG_LOOKS.tanker[0].clips`: `["core", "onehand", "shield"]`.
- Produces, `node tools/assets/marks.mjs <set> <clip> [body]`: `body` names the body the speeds are worked out on, the Tanker's when left out.

- [ ] **Step 1: Extend `tests/t47-assets.mjs`**, failing: the manifest's clip sets are exactly `core`, `onehand`, `shield`, `twohand`, `dual`, `cast`, `bow`, `gun` and `zombie`, each holding the clips of the table (and `core` and `zombie` what they held); `th_swing_m`'s `hand_l` is where `th_swing`'s `hand_r` is, reflected in X, at the first, middle and last frame within 5 mm (joint positions on the Tanker's body); the same for `pistol_shoot_m`. The checks every clip already gets (53 joints, `frames === round(dur × 30) + 1`, unit quaternions) cover the new ones.
- [ ] **Step 2: Run it.** Expected: fails on the set list.
- [ ] **Step 3: Write the table into `CLIPS` and run `npm run assets`.** To find where to cut a take, add it whole under a scratch name, run the step, read `marks.mjs` for the frames where the hands rest between strikes, write the cuts, and take the scratch entry out before committing. `dw_a` and `dw_b` each run from a rest to the next rest.
- [ ] **Step 4: Run `t47-assets` and `t54-assetlib` (pass), `npm run assets -- --check` (exits 0), `node build.mjs`, and `t50`, `t50-sheet`, `t52`, `t53` with `FIGS=rigged`.** The Tanker plays as it did: its table names no clip that moved out of reach.
- [ ] **Step 5: Notes and commit.** `characters.md`: the table as built with each cut's seconds, each set's bytes, and `shield_block` off "Known gaps".

```bash
git add -A && git commit -m "feat: clip sets by weapon family"
```

### Task 4: The rig, made ready for any class

**Files:**
- Modify: `src/07k_rig.js`, `src/09_main.js` (`DF`), `tests/t50.mjs`, `tests/t50-sheet.mjs`, `tests/t55.mjs`, `tests/t47-assets.mjs`
- Create: `src/07l_rigdata.js`
- Notes: `docs/notes/characters.md` ("A rigged figure", "Clips and moves", a new recipe), `docs/notes/rendering.md`, `CLAUDE.md` (the figures row names `07l_rigdata.js`, `t54-assetlib` and `t55`)

**Interfaces:**
- Produces, `src/07l_rigdata.js` (page code): `RIG_LOOKS`, `RIG_CLIPS` and `RIG_FALLBACK`, moved here from `07k_rig.js` unchanged but for what follows. Its top level only builds tables, so a Node test can evaluate the file by itself.
- Produces, a look: `{ body, lod, clips, sc, sockets, gear(f), em }`.
  - `sockets`: a key is the name of any node of the block figure (`handR`, `handL`, `armR`, `armL`, `headN`, `chest`, and now `hips`, `legR`, `legL`). A hand's socket may carry `two: { other: "handL", within: 0.34, out: 0.44, flip: false }` (below).
  - `gear(f)` is given the block figure and returns `{ <socket>: Nd, …, follow: [[gearNd, blockNd], …] }`. Each frame a figure is drawn or placed rigged, every pair's `gearNd` takes `blockNd`'s `r` and `vis`, and once the gear is placed `blockNd.m` is set to `gearNd.m`. So what `posePlayer` turns or hides (the cape, the Healer's book, the Enforcer's guns) turns and hides on the rig, and a read-back of that block node (`R.nodePos(p.fig.book)`) follows the rigged body. The Tanker's `cape` key becomes a pair. Gear is placed whether or not the figure is drawn.
  - `em: [r, g, b]`, optional: added to the body's emissive every frame.
- Produces, the two-handed grip, `rigTwo(m, right, left, two)` in `07k_rig.js`: `m` is a hand socket's world matrix, `right` and `left` the two fists' places, `d` the distance between them. With `k = clamp((two.out - d) / (two.out - two.within), 0, 1)`, the socket's +Z is turned toward the line from the left fist through the right (the other way with `flip`) by `k`, its origin kept at the right fist, its X as near its own as a square frame allows. A `d` under 1e-4, or any input that is not a finite number, leaves `m` as it was. `rigDraw` applies it after the sockets' matrices are written and before the gear is placed.
- Produces, the throw, `RIG_CLIPS[cls].over = { throw: { clip, at } }`: in the state `free`, while `ent.throwT > 0`, the upper joints take `clip` at the time `at`. Whether a throw is showing joins the key a change is blended on, so it comes and goes over `RIG_FADE`.
- Produces: a move's entry may carry `upper: true`, as a state's can (the code already allows it; `t55` now holds it).
- Produces: the fallback's pelvis height is scaled by the body's hip over the clip set's (`characters.md`, "Known gaps", `standHip`).
- Produces, `tests/t55.mjs`, the steps every class with a look gets (only the Tanker has one at the end of this task). `CLASS_MOVES(id)` in the script: the moves reached from `cls.chain` along `next`, `cls.heavy` and `cls.dash`, plus the class's line of a small table `EXTRA` in the script for moves started by name in code (`tanker: ["trush"]`, the only `startMove("` in `src/06_game.js` today). A step fails if any key of `MOVES` belongs to no class, so a new move cannot be forgotten.
- Produces, `tests/t50-sheet.mjs`: `CLASS=<id>` (the Tanker when left out) names the class, the shots are `sheet-<class>-<pose>`, and the poses come from the class's own moves and tables: idle, run, each move at wind-up, hit and recovery, guard, dodge, hit, flask, death, and each further state its tables name.
- Consumes: Task 2's bodies and Task 3's sets.

- [ ] **Step 1: Record today's frames.** Stage 1 checked that a frame under `blocks` did not change, and wrote the hashes nowhere. Before editing: in a throwaway script outside the repo, with `FIGS=blocks`, `G.manual = true` and `G.t` set to 5, render the hall and cave 99 and print the SHA-256 of `canvas.toDataURL()` taken in the same task as the render. Write the two into `characters.md` ("How tests open the page") with how they were taken.
- [ ] **Step 2: Add the class steps to `tests/t55.mjs`**, failing. For each class in `RIG_LOOKS`, after `setClass` and once its files are ready:
  - Drawn rigged: `G.player.fig.rig` is set, `R.stats.skinDraws` is its meshes, the block root is not drawn.
  - **The table.** Every move of `CLASS_MOVES(id)` as `attack:<id>` and every state of `free`, `dodge`, `guard`, `parry`, `hit`, `held`, `gbreak`, `heal`, `execute`, `dead`, plus `blink`, `mend` and `grapple` for the class that can enter each (the Assassin, the Healer and the Enforcer: confirm it where `src/06_game.js` sets the state), is in the class's `RIG_CLIPS` or its `RIG_FALLBACK` and never both. Prints the fallback list.
  - **Marks.** For each move entry `0 <= start < hit < end <= dur` and `clipTime(marks, wind, act, rec, wind) === hit`. Prints the speed-ups.
  - **Finite everywhere (Review Focus 1).** After a `render` every matrix in `f.rig.skin` and every socket node's matrix is finite, in each state above and in `attack` with **every key of `MOVES`**, the class's own or not, at `t` of 0, `wind`, `wind + act` and the move's end.
  - **The hit is ahead.** For each of the class's moves on a clip, in the middle of the active window: for a move with no `proj`, the first node of `f.tips` at its length is ahead of the player and within `range + 0.5`; for a move with `proj`, that node is ahead of the player's middle.
  - **Layers.** For each entry with `upper`, at the class's run speed the legs' rotations and the pelvis's travel equal locomotion's alone.
  - **Feet on the floor (Review Focus 5).** On the class's idle, on the first frame of each of its moves' clips and on the fallback (`held`), the lower of the two `ball` joints is within 0.03 m in height of the same joint with the same pose put through `poseMats` on the Tanker's body.
  - **Read-backs.** Each socket node is within 0.2 m of its joint; each `follow` pair's block node has its gear node's matrix after a `render` and after a place without a draw.
  - **A class change.** To each other class and back: the figure is rigged or blocks as that class has a look, and coming back uploads nothing and requests nothing.
- [ ] **Step 3: Add `rigTwo`'s step to `t55`** (Review Focus 2), failing: fists 0.2 m apart turn the socket's +Z onto the line within 1e-4; 0.39 m apart, halfway; 0.5 m apart, not at all; the same place, or a `NaN` in either, leaves the matrix as it was; the result's three axes are unit and square within 1e-4 in each case.
- [ ] **Step 4: Run:** `node build.mjs && FIGS=rigged SCRIPT=$PWD/tests/t55.mjs node test.mjs hub`. Expected: fails on `rigTwo`.
- [ ] **Step 5: Build it.** In `t50`, `tankerMoves` becomes `CLASS_MOVES("tanker")`'s rule. Add to `tests/t47-assets.mjs`: `src/07l_rigdata.js` evaluated in Node, and for each class in `RIG_LOOKS` the manifest's bytes plus its body's and its sets' come to at most 3 MB, and every set and body it names is in the manifest.
- [ ] **Step 6: Run `t55` (passes for the Tanker), then `t50`, `t50-sheet`, `t52`, `t53` with `FIGS=rigged`, `t51` with `FILE=1`, `t6`, `t9`, `t22`, `t35`, `t36`, `node tests/t47-assets.mjs` and `node tests/t26-build.mjs`.** The Tanker's sheet is what it was: compare `sheet-tanker-guard`, `-t1-hit` and `-death` with the notes' description. Run Step 1's script again: both hashes are what they were.
- [ ] **Step 7: Notes and commit.** `characters.md` gains **"Recipe: add a look for a class"**, which Tasks 5 to 11 follow:
  1. The look in `RIG_LOOKS`: the body, the sets, `sc` set so the rigged head's top is within 0.03 m of the block figure's, the sockets, and `gear(f)` built from the class's lines of `makePlayerFig` with the same numbers, each part on the socket of the node it hung on, with a `follow` pair for every node `posePlayer` turns or hides or anything reads back.
  2. The table in `RIG_CLIPS` from the task's first choices; marks set with `marks.mjs` on the class's own body ("Recipe: add a clip for a move"); `over.throw`'s `at` the frame of `throw` where the hand is highest.
  3. `RIG_FALLBACK` for what is left, each with its reason.
  4. `t55` with `CLASS=<id>` until it passes.
  5. `CLASS=<id>` `t50-sheet`, every shot looked at; a clip swapped, a mark moved or a move sent to the fallback where one does not read, and why written down.
  6. The class's own scripts and `t6` with `FIGS=rigged`.

```bash
git add -A && git commit -m "feat: the rig takes any class: followed gear, a two-handed grip, a throw, a data file"
```

### Task 5: The Healer

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/player.md` (the Healer)

**Interfaces:**
- Consumes: the recipe "Add a look for a class" (`characters.md`), body `healer`, sets `core`, `onehand`, `twohand`.
- Produces, `RIG_LOOKS.healer`: sockets `handR`, `handL`, `headN`, `chest`, `hips`. Gear: the mace and its round head on `handR`; the book on `handL`, with the pair `[book, f.book]` (`posePlayer` turns it, and `drawMendFx` reads `R.nodePos(p.fig.book)`); the circlet on `headN`; the cape on `chest` with its pair. The robe's skirt and hem (`f.hips`'s two boxes) are left off if the legs come through them when it runs: say which in the notes.
- Produces, `RIG_CLIPS.healer`, first choices: locomotion as the Tanker's; `h1` `sword_a`, `h2` `sword_b`, `h3` `sword_c` (the Tanker's marks to start from, then set for these moves' own windows); `hdash` `sword_dash`; `hslam` `th_pound`; `dodge`, `hit`, `heal`, `dead` as the Tanker's; `gbreak` `knock`; `over.throw` `throw`.
- Produces, `RIG_FALLBACK.healer`, first list: `mend` (reading the book: no free clip), `guard` and `parry` (the book closed against the chest: no free clip), `held`, `execute`.

- [ ] **Step 1: Add the Healer's own steps to `tests/t55.mjs`**, failing: in `mend` at 0.18 s, `R.nodePos(p.fig.book)` is within 0.25 m of the rig's `hand_l` and ahead of the chest; the book's gear node has `f.book.r[0]` in `mend`, `guard` and `free`; the mace's head (`f.tips`) is 0.66 m from `handR`.
- [ ] **Step 2: Run:** `node build.mjs && CLASS=healer FIGS=rigged SCRIPT=$PWD/tests/t55.mjs node test.mjs hub`. Expected: fails, the Healer has no look.
- [ ] **Step 3: Follow the recipe, steps 1 to 4.**
- [ ] **Step 4: Take the sheet** (`CLASS=healer FIGS=rigged SCRIPT=$PWD/tests/t50-sheet.mjs node test.mjs smoke`) **and look at every shot.** The book sits open on the left hand and the mace in the right; in `mend` the book is before the face; no move ends with the book through the body.
- [ ] **Step 5: Run `t6`, `t36` (as they are, and with `FIGS=rigged`), `t9`, `t22` and `node tests/t47-assets.mjs`.**
- [ ] **Step 6: Notes and commit.** The table as built, the fallback list, the speed-ups, what the sheet showed and what was changed.

```bash
git add -A && git commit -m "feat: the Healer drawn rigged"
```

### Task 6: The Riftwalker

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/hidden-classes.md`

**Interfaces:**
- Consumes: the recipe, body `riftwalker` (a female body: its `hip` is not the clips'), sets `core`, `onehand`.
- Produces, `RIG_LOOKS.riftwalker`: sockets `handR`, `handL`, `armL`, `headN`, `chest`. Gear: the curved blade's three parts on `handR`; the device's band and glowing ring on `armL`; the cape on `chest` with its pair. The hood is the body's own, so the block's cone is left off, and so are the coat's two skirts. `em`: a first value of `[0.10, 0.02, 0.07]`, standing in for the glowing seams (spec section 6); the six seam boxes are left off.
- Produces, `RIG_CLIPS.riftwalker`, first choices: `v1` `sword_a`, `v2` `sword_b`, `v3` `sword_c` with `upper: true` (it fires a shard and plants no feet), `vstep` `sword_dash`; states as the Tanker's but the guard; `over.throw` `throw`.
- Produces, `RIG_FALLBACK.riftwalker`, first list: `attack:vsnap` (both arms crossing: no free clip), `guard` and `parry` (the device arm across the face), `held`, `execute`.

- [ ] **Step 1: Add the Riftwalker's own steps to `tests/t55.mjs`**, failing: the body's emissive as queued is the block torso's plus the look's `em`; the device's ring is within 0.2 m of the rig's `lowerarm_l`; the feet step (Review Focus 5) passes for this body, whose `hip` is not the clips', and its numbers are printed.
- [ ] **Step 2: Run** with `CLASS=riftwalker`. Expected: fails, no look.
- [ ] **Step 3: Follow the recipe, steps 1 to 4.**
- [ ] **Step 4: Take the sheet and look at every shot.** The feet are on the floor in every one (a female body on clips made at another hip height), the blade is in the fist, the glow reads as the class's magenta without washing the texture out.
- [ ] **Step 5: Run `t18` to `t21` and `t6` (as they are, and `t6` with `FIGS=rigged`), `t9`, `t22`.**
- [ ] **Step 6: Notes and commit.**

```bash
git add -A && git commit -m "feat: the Riftwalker drawn rigged"
```

### Task 7: The Fighter and the Sapper

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/player.md`, `docs/notes/hidden-classes.md`

**Interfaces:**
- Consumes: the recipe, bodies `fighter` and `sapper`, sets `core`, `twohand`, and `rigTwo`.
- Produces, `RIG_LOOKS.fighter`: sockets `handR` with `two: { other: "handL", within: 0.34, out: 0.44 }`, `handL`, `headN`, `chest`. Gear: the greatsword's grip, guard and blade on `handR`; the one steel pauldron and the cape on `chest`. The block's hair cap is left off (the body has hair).
- Produces, `RIG_LOOKS.sapper`: the same sockets and grip. Gear: the hammer's haft and head on `handR`; the hard hat, its brim and its lamp on `headN`; the vest, its three charges and the cape on `chest`.
- Produces, `RIG_CLIPS`, first choices. Fighter: `g1` `th_swing`, `g2` `th_swing_m`, `g3` `th_slam`, `gdash` `th_jump`, `guard` and `parry` `th_block` (upper). Sapper: `s1` `th_swing`, `s2` `th_swing_m`, `s3` `th_slam`, `sslam` `th_pound`, `sdrop` `th_jump`, `guard` and `parry` `th_block` (upper). Both: the other states as the Tanker's with `gbreak` on `knock`, and `over.throw` `throw`.
- Produces, `RIG_FALLBACK`, first lists. Fighter: `attack:gheavy` (the greatsword's spin: no free clip, spec section 3), `held`, `execute`. Sapper: `held`, `execute` (the charge pressed in and a front kick).

- [ ] **Step 1: Add their own steps to `tests/t55.mjs`**, failing: for each two-handed move on a clip, in the middle of its active window, the weapon's line (from `handR`'s origin to the first of `f.tips`) passes within 0.12 m of the rig's `hand_l`; in the idle and at a run the weapon is in the right hand alone or on both, and its tip is never below the floor.
- [ ] **Step 2: Run** with `CLASS=fighter`, then `CLASS=sapper`. Expected: fail, no looks.
- [ ] **Step 3: Follow the recipe, steps 1 to 4, for each.** If a clip holds the weapon with the left hand nearer the blade, set `flip`.
- [ ] **Step 4: Take both sheets and look at every shot.** The blade and the hammer lie through both fists in the swings and do not pass through the head or the body; a mirrored swing reads as the same swing from the other side; the Sapper's lamp points forward.
- [ ] **Step 5: Run `t6`, `t18` to `t21`, `t36` (as they are, and `t6` with `FIGS=rigged`), `t9`, `t22`.**
- [ ] **Step 6: Notes and commit.**

```bash
git add -A && git commit -m "feat: the Fighter and the Sapper drawn rigged, with a two-handed grip"
```

### Task 8: The Assassin

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/player.md`

**Interfaces:**
- Consumes: the recipe, body `assassin`, sets `core`, `dual`, `onehand`.
- Produces, `RIG_LOOKS.assassin`: sockets `handR`, `handL`, `headN`, `chest`. Gear: a dagger and its grip in each hand; the cape on `chest`. The hood is the body's own.
- Produces, `RIG_CLIPS.assassin`, first choices: `l1` `dw_a`, `l2` `dw_b`, `l3` `dw_cross`, `l4` `spin`, `heavy` `stab`, `dash` `sword_dash`, `guard` and `parry` `defend` (upper), the other states as the Tanker's with `gbreak` on `knock`, `over.throw` `throw` (the knife).
- Produces, `RIG_FALLBACK.assassin`, first list: `blink` (both arms thrown down: no free clip, and the figure is hidden for its first 0.12 s), `held`, `execute`.

- [ ] **Step 1: Add the Assassin's own steps to `tests/t55.mjs`**, failing: both of `f.tips` are ahead of the player in the middle of `l3`'s active window (`dbl`: both daggers strike); in `blink` before 0.12 s nothing is queued for the player and no error is logged; with `throwT` set to 0.3 in `free` the right hand is above the shoulder, and at 0 it is back within `RIG_FADE`.
- [ ] **Step 2: Run** with `CLASS=assassin`. Expected: fails, no look.
- [ ] **Step 3: Follow the recipe, steps 1 to 4.**
- [ ] **Step 4: Take the sheet and look at every shot.** Its chain's moves run 0.45 to 0.74 s, the shortest melee moves in the game: where a clip played five times faster than made reads as a twitch, try the clip's own strike alone (a tighter cut in `CLIPS`) before sending the move to the fallback.
- [ ] **Step 5: Run `t6`, `t36` (as they are, and `t6` with `FIGS=rigged`), `t9`, `t22`, and `t27` with `FIGS=rigged`** (its mate is an Assassin or a Fighter, now drawn rigged).
- [ ] **Step 6: Notes and commit.**

```bash
git add -A && git commit -m "feat: the Assassin drawn rigged"
```

### Task 9: The Mage

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/player.md`

**Interfaces:**
- Consumes: the recipe, body `mage` (a female body), sets `core`, `cast`.
- Produces, `RIG_LOOKS.mage`: sockets `handR`, `handL`, `headN`, `chest`, `hips`. Gear: the staff and its orb on `handR`, with the pair `[orb, f.orb]`; the hat's brim and cone on `headN`, set to sit on the long hair; the cape on `chest`. The robe's skirt (`f.hips`'s box) is left off if the legs come through it at a run: say which.
- Produces, `RIG_CLIPS.mage`, first choices: `m1`, `m2` and `m3` `cast` with `upper: true`, `morb` `cast_up` with `upper: true`, `guard` and `parry` `defend` (upper), the other states as the Tanker's with `gbreak` on `knock`. `dodge` is on `roll` like the others, though the warp dodge hides the figure for its whole length.
- Produces, `RIG_FALLBACK.mage`, first list: `held`, `execute`.

- [ ] **Step 1: Add the Mage's own steps to `tests/t55.mjs`**, failing: during a dodge nothing is queued for the player (`cls.dodge.warp`); in the middle of `m1`'s active window while running, the legs equal locomotion's and the staff's orb is ahead of the player; `R.nodePos(p.fig.orb)` is within 0.05 m of the staff's end on the rig; the feet step (Review Focus 5) passes for this body, whose `hip` is not the clips', and its numbers are printed.
- [ ] **Step 2: Run** with `CLASS=mage`. Expected: fails, no look.
- [ ] **Step 3: Follow the recipe, steps 1 to 4.**
- [ ] **Step 4: Take the sheet and look at every shot.** The hat sits on the head and the hair does not come through its cone; the staff points at the target at the hit; the neck shows no seam between the cut head and the outfit (spec, "Open risks": the Mage shows a neck).
- [ ] **Step 5: Run `t6`, `t36` (as they are, and `t6` with `FIGS=rigged`), `t9`, `t22`.**
- [ ] **Step 6: Notes and commit.**

```bash
git add -A && git commit -m "feat: the Mage drawn rigged"
```

### Task 10: The Ranger

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/player.md`

**Interfaces:**
- Consumes: the recipe, body `ranger`, sets `core`, `bow`.
- Produces, `RIG_LOOKS.ranger`: sockets `handR`, `handL`, `headN`, `chest`. Gear: the bow's stave and two tips on `handL` (the block hangs it there, and `f.tips` is `handL`); the quiver and the cape on `chest`. The hood is the body's own.
- Produces, `RIG_CLIPS.ranger`, first choices: `r1`, `r2`, `r3` and `rpierce` all `bow_shot` with `upper: true`, each with its own marks: `hit` is the frame of the release, where the string hand (`hand_r`) is fastest, and `start` is set so the draw fits the move's wind-up (0.14 to 0.5 s) without the arm snapping. `guard` and `parry` `defend` (upper); the other states as the Tanker's with `gbreak` on `knock`; `over.throw` `throw`.
- Produces, `RIG_FALLBACK.ranger`, first list: `held`, `execute`.

- [ ] **Step 1: Add the Ranger's own steps to `tests/t55.mjs`**, failing: at `wind` of each move the bow hand (`hand_l`) is ahead of the chest and the string hand is behind the bow hand along the facing; the bow's stave is within 30 degrees of upright at the release; while running and firing, the legs equal locomotion's.
- [ ] **Step 2: Run** with `CLASS=ranger`. Expected: fails, no look.
- [ ] **Step 3: Follow the recipe, steps 1 to 4.** The leap shot and the volley start no move of their own (`EXTRA`); if reading their code shows a pose `posePlayer` gives them, it is on the fallback through the state they run in, and the notes say so.
- [ ] **Step 4: Take the sheet and look at every shot.** The bow is held out and drawn at the wind-up and loosed at the hit; the arrow hand is not inside the bow; the quiver sits on the back.
- [ ] **Step 5: Run `t6`, `t36` (as they are, and `t6` with `FIGS=rigged`), `t9`, `t22`.**
- [ ] **Step 6: Notes and commit.**

```bash
git add -A && git commit -m "feat: the Ranger drawn rigged"
```

### Task 11: The Enforcer

**Files:**
- Modify: `src/07l_rigdata.js`, `tests/t55.mjs`; `tools/assets/recipes.mjs` and `assets/` only if a clip or hue changes
- Notes: `docs/notes/characters.md`, `docs/notes/hidden-classes.md`

**Interfaces:**
- Consumes: the recipe, body `enforcer`, sets `core`, `gun`.
- Produces, `RIG_LOOKS.enforcer`: sockets `handR`, `handL`, `headN`, `chest`, `hips`. Gear: a pistol in each hand, the shotgun and the rifle on `handR`, with the pairs `[pistolR, f.pistols[0]]`, `[pistolL, f.pistols[1]]`, `[shotgun, f.shotgun]`, `[rifle, f.rifle]` (`posePlayer` shows and hides them); the hat's brim and crown on `headN`; the long coat's back on `chest` with the cape's pair; the coat's two skirts on `hips`, left off if the legs come through them.
- Produces, `RIG_CLIPS.enforcer`, first choices: `loco.idle` `pistol_idle`; `e1` `pistol_shoot`, `e2` `pistol_shoot_m`, `e3` `pistol_shoot`, `eshot` `rifle_fire`, each with `upper: true`; `eslide` `slide` (whole body: it slides while it fires); `guard` and `parry` `defend` (upper); the other states as the Tanker's with `gbreak` on `knock`; `over.throw` `throw` (the sticky bomb).
  The shotgun's pump is not shown: `rifle_fire` has none (spec section 3 lists it as without a free clip). Say so under the known problems.
- Produces, `RIG_FALLBACK.enforcer`, first list: `grapple` (reeled in on the line: no free clip, spec section 3), `execute` (the rifle shouldered: the long gun needs both hands on it, and no free clip holds it so), `held`.

- [ ] **Step 1: Add the Enforcer's own steps to `tests/t55.mjs`** (Review Focus 4), failing. After a `render` in each of `free`, `attack` with `e1`, `e2`, `e3`, `eshot` and `eslide`, `execute`, `guard`, `dodge` and `dead`: of the right hand's three gear nodes exactly one has `vis` true, and it is the one whose block node has; the left pistol's is its block node's. In the middle of `eshot`'s active window the shotgun's muzzle is ahead of the player. In `grapple`, `R.nodePos(p.fig.handR, 0, -0.3, 0)` (where the line is drawn from) is within 0.4 m of the rig's `hand_r`.
- [ ] **Step 2: Run** with `CLASS=enforcer`. Expected: fails, no look.
- [ ] **Step 3: Follow the recipe, steps 1 to 4.**
- [ ] **Step 4: Take the sheet and look at every shot.** A barrel points where the shot goes at the hit; the hat sits on the hair; the shotgun shows only in `eshot` and the rifle only in `execute`.
- [ ] **Step 5: Run `t18` to `t21` and `t6` (as they are, and `t6` with `FIGS=rigged`), `t9`, `t22`.**
- [ ] **Step 6: Notes and commit.**

```bash
git add -A && git commit -m "feat: the Enforcer drawn rigged"
```

### Task 12: Mates, the measurements and the record

**Files:**
- Modify: `tests/t55.mjs`, `CLAUDE.md`, `README.md`, `docs/notes/characters.md`, `docs/notes/coop.md`, `docs/notes/status.md`, `docs/superpowers/specs/2026-12-01-character-pipeline-design.md` (only where the build departed from it)

- [ ] **Step 1: Add the mates' steps to `tests/t55.mjs`**, failing or passing as the code stands; fix what fails. A mate's record made as `coopMate` makes it (`src/07c_coopclient.js`: its fields are listed in `characters.md`, "A co-op mate"), drawn through `rigDraw` beside the player, for each class as the mate with the player a Tanker: rigged and finite in `free` at its walk and run speeds, `guard`, `attack` with its chain's first move and with a move of another class, `dodge`, `hit`, `dead` and `held`; with a field of the record missing (`guardT`, then `speed`), still finite. Review Focus 3: in a fresh page (`MISSING=<body>` as `t50` does it) with the mate's body file pointed at one that is not there, the mate is drawn as blocks and the player rigged, one warning, no error, the file asked for once.
- [ ] **Step 2: Run `t27`, `t28`, `t29` (`FILE=1`), `t32`, `t44` and the `coop-*` scripts as they are, and `t27` and `t28` with `FIGS=rigged`.**
- [ ] **Step 3: Take all nine sheets once more on the final tree, and a row.** `sheet-<class>-idle` for the nine side by side at the game's camera distance in cave 99's light, as `sheet-row`. Spec goal 2: a player can tell the nine apart at a glance at game distance. Write down, class by class, what tells it apart, and any two that do not read as different.
- [ ] **Step 4: Measure and write down** in `characters.md`, "Budgets, measured": each body's triangles, materials, images and bytes; each clip set's bytes; each class's first download against 3 MB; all of `assets/` against 12 MB; `du -sh .git` before and after the branch, for the asset folder's weight in history (spec section 13).
- [ ] **Step 5: The record.** `characters.md`: the nine tables as built, every fallback list, the known problems seen on the sheets, and "Known gaps" brought up to date. `CLAUDE.md`: "Where the project stands" (all nine classes rigged behind the `figures` setting, the published page still blocks), the figures row. `README.md`'s test table: `t54-assetlib`, `t55`, `t50-sheet`'s `CLASS`. `status.md`: the branch's record, Stage 2 out of the backlog, the looks for the owner to judge. The design: corrected in place, dated, where the build departed from it (a recipe changed, a clip swapped, a move on the fallback).
- [ ] **Step 6: Run the full list on the final tree:** `node tests/t26-build.mjs`, `t47-assets`, `t48-gltf`, `t49-clip`, `t54-assetlib`; `t46`; `t50`, `t50-sheet`, `t52`, `t53` and `t55` with `FIGS=rigged`; `t51` with `FILE=1`; `t6`, `t9`, `t18` to `t22`, `t26`, `t35`, `t36`; `t6` and `t36` with `FIGS=rigged`. Then `npm run assets -- --check` (exits 0). Run Task 4's throwaway script again: under `FIGS=blocks` the two frame hashes in `characters.md` (the hall and cave 99) are what they were.
- [ ] **Step 7: Commit.**

```bash
git add -A && git commit -m "docs: Stage 2's record: nine classes rigged, measured"
```

The owner's part comes after: the sheets and a play session with each class, and the word on when `rigged` becomes the published default (spec section 13 recommends the end of Stage 3).
