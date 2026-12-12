// What the asset step makes (frontend/tools/assets/README.md, docs/notes/characters.md).
// A body: `parts` are outfit files merged onto the house skeleton; `head` and
// `hands` name the full body they are cut from; `lods` the triangle budget of
// each level of detail; `joints` "full" (53) or "nofingers" (23); `tex` the
// largest side of an image; `hue` how the cloth is recoloured (`recolour` in
// lib/texture.mjs: `to` the degrees it moves to, `reach`, `keep`, `sat`, `light`);
// `atlas` packs the images into one. `like` copies another recipe first.
export const BODIES = {
  tanker:  { parts: ["Male_Ranger"], head: "Superhero_Male_FullBody", hands: "Superhero_Male_FullBody",
             lods: { main: 16000 }, joints: "full", tex: 1024, hue: { to: 42, reach: 55, keep: 0.25, sat: 1.5, light: 1.25 } },
  standin: { like: "tanker", lods: { near: 3000, far: 800 }, joints: "nofingers", tex: 512, atlas: true },
};

// A clip: `set` is the file it goes in, `name` what the game calls it. `parts`
// play one after another (a strike, then its recovery): `file` is the source
// file (its name without the extension), `clip` the animation in it, `from` and
// `to` cut it (seconds). `mirror` swaps left and right; `loop` marks a cycle,
// whose last frame is made its first. `wrap` marks a loop whose source stops
// one step short of its first key (Mesh2Motion's): it is sampled over that
// step too, so it ends on its first key and needs no closing. `made: "stand"` is made, not read: one
// frame, the house bind pose with the arms and legs hanging straight down.
const UAL1 = "UAL1_Standard", UAL2 = "UAL2_Standard";
const one = (set, name, file, clip, more = {}) => ({ set, name, parts: [{ file, clip }], ...more });
export const CLIPS = [
  { set: "core", name: "stand", made: "stand", parts: [] },
  one("core", "idle", UAL1, "Idle_Loop", { loop: true }),
  one("core", "walk", UAL1, "Walk_Loop", { loop: true }),
  one("core", "jog", UAL1, "Jog_Fwd_Loop", { loop: true }),
  one("core", "sprint", UAL1, "Sprint_Loop", { loop: true }),
  one("core", "strafe_l", "strafe-left", "Strafe_left", { loop: true, wrap: true }),
  one("core", "strafe_r", "strafe-right", "Strafe_right", { loop: true, wrap: true }),
  one("core", "back", "walk-backwards", "Walk_Backwards", { loop: true, wrap: true }),
  one("core", "roll", UAL1, "Roll"),
  one("core", "hit", UAL1, "Hit_Chest"),
  one("core", "knock", UAL2, "Hit_Knockback"),
  one("core", "death", UAL1, "Death01"),
  one("core", "consume", UAL2, "Consume"),
  one("core", "jump_start", UAL1, "Jump_Start"),
  one("core", "jump_loop", UAL1, "Jump_Loop", { loop: true }),
  one("core", "jump_land", UAL1, "Jump_Land"),
  { set: "tankerclips", name: "sword_a", parts: [{ file: UAL2, clip: "Sword_Regular_A" }, { file: UAL2, clip: "Sword_Regular_A_Rec" }] },
  { set: "tankerclips", name: "sword_b", parts: [{ file: UAL2, clip: "Sword_Regular_B" }, { file: UAL2, clip: "Sword_Regular_B_Rec" }] },
  one("tankerclips", "sword_c", UAL2, "Sword_Regular_C"),
  one("tankerclips", "shield_idle", UAL2, "Idle_Shield_Loop", { loop: true }),
  one("tankerclips", "shield_block", UAL2, "Sword_Block"),
  one("tankerclips", "shield_bash", UAL2, "Shield_OneShot"),
  one("tankerclips", "shield_dash", UAL2, "Shield_Dash"),
  one("tankerclips", "shield_break", UAL2, "Idle_Shield_Break"),
  one("zombie", "z_idle", UAL2, "Zombie_Idle_Loop", { loop: true }),
  one("zombie", "z_walk", UAL2, "Zombie_Walk_Fwd_Loop", { loop: true }),
];
